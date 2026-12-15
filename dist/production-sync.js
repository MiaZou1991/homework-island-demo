/* Authenticated single-family sync for the production Pages entry points. */
(() => {
  'use strict';
  if (typeof ISLAND_PREVIEW !== 'undefined' && ISLAND_PREVIEW) return;
  const sessionKey = 'kaixin-production-session-parent';
  const keyFor = id => 'kaixin_production_v2:' + id;
  if ('serviceWorker' in navigator)
    navigator.serviceWorker.register('./island-sw.js', { updateViaCache: 'none' }).catch(() => {});
  const mode = document.body.dataset.mode;
  let memorySnapshot, snapshotRevision;
  getData = () => memorySnapshot ? { ...createDefaultData(), ...JSON.parse(JSON.stringify(memorySnapshot)) } : createDefaultData();
  let client, user, role = 'parent', revision, pending, activeSync, blocked = false, gate;
  let storageKey = 'kaixin_production_locked';
  let status = { current: 'unknown', message: '正在核对云端记录' };
  activeStorageKey = () => storageKey;

  function getStatus() {
    return { ...status, offline: navigator.onLine === false, blocked, hasPending: Boolean(pending) };
  }

  function notifyStatus() {
    if (user) {
      let note = document.getElementById('island-network-note');
      if (!note) {
        note = document.createElement('button');
        note.id = 'island-network-note';
        note.style.cssText = 'position:fixed;top:env(safe-area-inset-top,0px);left:50%;transform:translateX(-50%);background:#fff3ce;color:#59452c;padding:5px 12px;font-size:13px;border-radius:16px;white-space:nowrap;z-index:9000';
        note.onclick = () => blocked ? openPanel() : sync();
        document.body.append(note);
      }
      note.hidden = !blocked && navigator.onLine && status.current === 'synced';
      note.style.display = note.hidden ? 'none' : 'block';
      note.textContent = blocked ? '同步冲突 · 点此处理' : pending ? '本机已保存 · 待同步' :
        navigator.onLine ? '本机记录 · 正在核对' : '离线 · 显示本机记录';
    }
    window.dispatchEvent(new CustomEvent('island-sync-state', { detail: getStatus() }));
  }

  function report(current, message) {
    status = {
      current, message,
      cloudRecord: Number.isSafeInteger(revision) ? 'yes' : 'unknown',
      lastCheckedAt: current === 'synced' ? Date.now() : status.lastCheckedAt
    };
    notifyStatus();
  }

  async function rpc(name, args = {}, connection = client) {
    const { data, error } = await connection.rpc('kaixin_production_' + name, args);
    if (error) {
      if (!error.code) throw new Error('cloud_unreachable');
      throw error;
    }
    if (!data?.ok) throw Object.assign(new Error(data?.error || 'server_error'), { code: data?.error });
    return data;
  }

  function remember(next) {
    const key = storageKey + ':pending';
    if (next) {
      const serialized = JSON.stringify(next);
      try { localStorage.setItem(key, serialized); }
      catch (error) {
        if (error.name !== 'QuotaExceededError') throw error;
        // The cloud snapshot is already in memory. Reclaim only its old read cache.
        localStorage.removeItem(storageKey);
        localStorage.setItem(key, serialized);
      }
    } else localStorage.removeItem(key);
    pending = next;
  }

  function readPending() {
    return JSON.parse(localStorage.getItem(storageKey + ':pending') || 'null');
  }

  async function readCloud(connection = client, expectedRole = role) {
    const remote = await rpc('load', {}, connection);
    if (remote.role !== expectedRole || !Number.isSafeInteger(remote.revision) || !Array.isArray(remote.payload?.homework))
      throw new Error('role_or_data_invalid');
    return remote;
  }

  // The legacy editors read back the flat payload immediately after save.
  // A draft is always paired with its original cloud revision in :pending.
  function cache(payload, version) {
    try {
      localStorage.setItem(storageKey, JSON.stringify({ ...payload, _islandRevision: version }));
    } catch (_) {
      try { localStorage.removeItem(storageKey); } catch (_) {}
    }
  }

  function savedView() {
    try {
      const session = JSON.parse(localStorage.getItem(sessionKey));
      const id = session?.user?.id;
      if (!id || !session.refresh_token) return;
      const key = keyFor(id);
      const draft = JSON.parse(localStorage.getItem(key + ':pending'));
      const { _islandRevision, ...payload } = JSON.parse(localStorage.getItem(key)) || {};
      const remote = draft ? { revision: draft.base, payload: draft.payload } : { revision: _islandRevision, payload };
      if (Number.isSafeInteger(remote.revision) && Array.isArray(remote.payload?.homework))
        return { id, remote };
    } catch (_) { /* A missing or invalid snapshot requires an online load. */ }
  }

  function apply(remote) {
    if (snapshotRevision !== remote.revision) cache(remote.payload, remote.revision);
    const changed = snapshotRevision !== remote.revision || Boolean(pending?.payload);
    memorySnapshot = remote.payload;
    snapshotRevision = revision = remote.revision;
    if (changed) {
      refreshCurrentView();
      if (mode === 'parent') window.dispatchEvent(new Event('island-family-data-updated'));
    }
  }

  let publishing = false;
  function sync() {
    if (publishing) return Promise.resolve();
    if (activeSync) return activeSync;
    if (!user || blocked || document.hidden || navigator.onLine === false) return Promise.resolve();
    const previous = pending;
    activeSync = performSync().finally(() => {
      activeSync = undefined;
      if (pending && pending !== previous && !blocked) sync();
    });
    return activeSync;
  }

  const sorted = value => JSON.stringify(value, (_, item) =>
        item && typeof item === 'object' && !Array.isArray(item)
          ? Object.fromEntries(Object.keys(item).sort().map(key => [key, item[key]])) : item);

  async function performSync() {
    try {
      const operation = pending;
      if (operation) {
        // A different tab may have persisted a newer edit since this one was opened.
        if (JSON.stringify(readPending()) !== JSON.stringify(operation))
          throw Object.assign(new Error('conflict'), {code:'conflict'});
        const args = { p_expected_revision: operation.base };
        let result;
        try {
          result = await rpc('save', { ...args, p_payload: operation.payload });
        } catch (error) {
          if (error.code !== 'conflict') throw error;
          // The previous upload may already have committed before the network dropped.
          result = await readCloud();
          if (sorted(result.payload) !== sorted(operation.payload)) throw error;
        }
        if (JSON.stringify(readPending()) !== JSON.stringify(pending))
          throw Object.assign(new Error('conflict'), {code:'conflict'});
        if (!Number.isSafeInteger(result.revision)) throw new Error('invalid_revision');
        revision = result.revision;
        if (pending === operation) {
          cache(operation.payload, revision);
          remember(null);
        }
        else remember({ ...pending, base: revision });
      }
      const remote = await readCloud();
      if (!pending) {
        apply(remote);
        report('synced', '云端数据已同步');
      }
    } catch (error) {
      if (['conflict', 'review_required', 'not_found_or_duplicate'].includes(error.code)) {
        blocked = true;
        report('pending', '云端记录已变化，本机修改已保留。请在同步状态中处理');
        showToast(status.message);
      } else if (['unauthorized', 'unavailable_or_unauthorized'].includes(error.code) || error.message === 'role_or_data_invalid') {
        localStorage.removeItem(storageKey);
        sessionStorage.setItem('island-reauth', '1');
        location.reload();
      } else {
        report(pending ? 'pending' : 'unknown', pending ? '本机修改待上传，联网后重试' : '暂时无法核对云端记录');
      }
    }
  }

  async function signOutParent() {
    if (mode !== 'parent' || !user) return;
    if (pending || readPending())
      throw new Error('pending_changes');
    localStorage.removeItem(storageKey);
    const { error } = await client.auth.signOut({ scope: 'local' });
    if (error) throw error;
  }

  function openPanel() {
    if (!pending || !blocked) {
      showToast(status.message);
      return;
    }
    const backup = new Blob([JSON.stringify(pending, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(backup);
    const link = Object.assign(document.createElement('a'), { href: url, download: '开心岛待同步修改.json' });
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    if (confirm('已请求下载本机修改。确认保存后，是否重新读取云端记录？')) {
      if (JSON.stringify(readPending()) !== JSON.stringify(pending)) {
        location.reload();
        return;
      }
      localStorage.removeItem(storageKey);
      remember(null);
      blocked = false;
      sync();
    }
  }

  // Only append the new item. Never upload an old whole-family snapshot
  // after image decoding, polling or a concurrent save on another device.
  async function publishHomework(list, item) {
    if (!user || mode !== 'parent' || !['homework', 'recurringTasks'].includes(list))
      throw Error('login_required');
    while (activeSync) await activeSync;
    if (blocked || publishing) throw Error('conflict');
    let localDraft;
    try { localDraft = readPending(); }
    catch (error) {
      if (error.name !== 'SecurityError' || pending) throw error;
      localDraft = null;
    }
    if (JSON.stringify(localDraft) !== JSON.stringify(pending || null))
      throw Error('conflict');

    if (memorySnapshot?.[list]?.some(entry => entry.id === item.id))
      return pending ? 'queued' : 'cloud';
    const append = payload => ({ ...payload, [list]: [...(payload[list] || []), item] });
    if (pending || !navigator.onLine)
      return saveData(append(getData())) ? 'queued' : false;

    publishing = true;
    let base = revision;
    let payload = append(getData());
    try {
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          const result = await rpc('save', { p_expected_revision: base, p_payload: payload });
          if (!Number.isSafeInteger(result.revision)) throw Error('invalid_revision');
          revision = result.revision;
          break;
        } catch (error) {
          // An interrupted response may mean the server already accepted it.
          const remote = await readCloud();
          const existing = remote.payload[list]?.find(entry => entry.id === item.id);
          if (existing) {
            payload = remote.payload;
            revision = remote.revision;
            break;
          }
          if (error.code !== 'conflict' || attempt) throw error;
          base = remote.revision;
          payload = append(remote.payload);
        }
      }
      // No browser write is required for an acknowledged cloud commit.
      memorySnapshot = payload;
      snapshotRevision = revision;
      cache(payload, revision);
      report('synced', '云端数据已同步');
      window.dispatchEvent(new Event('island-family-data-updated'));
      return 'cloud';
    } finally {
      publishing = false;
    }
  }

  saveData = data => {
    if (publishing) { showToast('作业正在上传，请稍后再操作'); return false; }
    if (!user || role !== 'parent' || !Number.isSafeInteger(revision)) return false;
    const payload = JSON.parse(JSON.stringify(data));
    try {
      if (JSON.stringify(readPending()) !== JSON.stringify(pending || null)) {
        showToast('其他页面有修改，请重新打开后再编辑');
        return false;
      }
      remember({ base: pending?.base ?? revision, payload });
    } catch (_) {
      showToast('本机无法保存待同步修改，本次未保存');
      return false;
    }
    cache(payload, null);
    memorySnapshot = payload;
    snapshotRevision = undefined;
    report('pending', blocked ? '本机修改已保留，请处理同步冲突' : '本机已保存，等待同步');
    sync();
    return true;
  };

  const viewKey = 'kaixin:last-view';
  function switchView() {
    if (mode === 'parent' && localStorage.getItem(viewKey) === 'child') {
      const number = () => 10 + Math.floor(Math.random() * 90);
      const a = number(), b = number();
      gate.innerHTML = `<form><h2>进入家长端</h2>
        <label style="font-size:24px">${a} + ${b} = <input required inputmode="numeric" autocomplete="off" maxlength="3" style="width:80px;padding:8px"></label>
        <p role="status"></p><button class="up-primary">进入家长端</button>
        <a href="./child.html">返回儿童端</a></form>`;
      return new Promise(resolve => {
        gate.querySelector('form').onsubmit = event => {
          event.preventDefault();
          const input = gate.querySelector('input');
          if (Number(input.value) !== a + b) {
            gate.querySelector('p').textContent = '再算一次吧';
            input.select();
            return;
          }
          localStorage.setItem(viewKey, mode);
          resolve();
        };
      });
    }
    localStorage.setItem(viewKey, mode);
  }

  async function enter(connection = client, expectedRole = 'parent', cached) {
    let identity = cached && { id: cached.id };
    let remote = cached?.remote;
    if (!cached) {
      const { data, error } = await connection.auth.getUser();
      if (error) throw error;
      if (!data?.user) throw new Error('login_required');
      identity = data.user;
      remote = await readCloud(connection, expectedRole);
      sessionStorage.removeItem('island-reauth');
    }
    await switchView();
    storageKey = keyFor(identity.id);
    try { pending = readPending(); }
    catch (error) {
      if (error instanceof SyntaxError) throw new Error('pending_cache_invalid');
    }
    // A page may close after the write commits but before its response arrives.
    if (pending && remote.revision > pending.base) {
      if (sorted(pending.payload) === sorted(remote.payload)) remember(null);
    }
    if (!pending) apply(remote);
    else {
      if (pending.payload) memorySnapshot = pending.payload;
      else apply(remote);
      revision = remote.revision;
      refreshCurrentView();
      if (mode === 'parent') window.dispatchEvent(new Event('island-family-data-updated'));
      report('pending', '正在核对本机待同步修改');
    }
    if (!pending) report(cached ? 'unknown' : 'synced', cached ? '已打开本机记录，等待联网核对' : '云端数据已同步');
    client = connection;
    role = expectedRole;
    user = identity;
    notifyStatus();
    gate.close();
    gate.remove();
    window.dispatchEvent(new Event('island-ready'));
    sync();
    setInterval(sync, 10000);
    window.addEventListener('pageshow', event => {
      if (event.persisted) location.reload();
    });
    window.addEventListener('storage', event => {
      if (event.key === sessionKey && !event.newValue) location.reload();
      if (mode === 'parent' && event.key === viewKey && event.newValue === 'child') location.reload();
    });
    connection.auth.onAuthStateChange(event => {
      if (event === 'SIGNED_OUT') {
        localStorage.removeItem(storageKey);
        setTimeout(() => location.reload(), 0);
      }
    });
    window.addEventListener('offline', notifyStatus);
    window.addEventListener('online', () => { notifyStatus(); sync(); });
    window.addEventListener('focus', sync);
    document.addEventListener('visibilitychange', sync);
  }

  function explainEntry(error) {
    const code = error?.code || error?.message;
    if (error?.name === 'SecurityError') return '浏览器无法使用本机存储，请允许此网站保存数据。';
    if (code === 'cloud_unreachable') return '网页已打开，家庭数据暂时连不上。请重新连接。';
    if (error?.name === 'AuthRetryableFetchError') return '网页已打开，登录服务暂时连不上。请重新连接。';
    if (code === 'invalid_credentials') return '邮箱或密码不正确，可点「忘记密码」重新设置。';
    if (code === 'email_not_confirmed') return '邮箱尚未验证，请先完成邮箱验证。';
    if (needsEntryForm(error) && !['unauthorized', 'unavailable_or_unauthorized'].includes(code))
      return '请用家长账号登录，这台设备会记住登录。';
    if (['unauthorized', 'unavailable_or_unauthorized'].includes(code))
      return '这个账号未绑定家长权限，请核对登录邮箱。';
    if (code === 'pending_cache_invalid') return '本机待同步记录无法读取。原记录已保留，请联系协助处理。';
    if (code === 'role_or_data_invalid') return '身份已验证，但此入口或云端数据格式不匹配。';
    return '暂时无法读取家庭记录，请点「重新连接」重试。';
  }

  async function start() {
    if (gate) return;
    gate = document.createElement('dialog');
    gate.style.cssText = 'max-width:360px;width:90%;padding:24px;border:0;border-radius:20px;background:#fffaf0;color:#50442c';
    gate.innerHTML = '<h2 tabindex="-1" autofocus>开心岛</h2><p role="status">正在同步家庭数据…</p>'
      + '<button type="button">重新连接</button>';
    gate.addEventListener('cancel', event => event.preventDefault());
    document.body.append(gate);
    gate.showModal();
    gate.querySelector('button').className = 'up-secondary';
    const message = gate.querySelector('[role="status"]');
    gate.querySelector('button').onclick = () => location.reload();
    if (!window.supabase?.createClient) {
      try {
        await new Promise((resolve, reject) => {
          const script = document.createElement('script');
          script.src = './supabase-2.119.0.js';
          const timeout = setTimeout(reject, 12000);
          script.onload = () => { clearTimeout(timeout); resolve(); };
          script.onerror = reject;
          document.head.append(script);
        });
      } catch (_) { /* The reconnect action remains available. */ }
    }
    if (!window.supabase?.createClient) { message.textContent = '登录服务加载失败，请重新连接'; return; }
    try {
      client = window.supabase.createClient('https://syqcpfjudjniripzcjdq.supabase.co', 'sb_publishable_01AzYHAiAZYmahNkiYWeog_Y5y6Emax', {
        global: { fetch: async (url, options = {}) => {
          const controller = new AbortController();
          const abort = () => controller.abort();
          if (options.signal?.aborted) abort();
          options.signal?.addEventListener('abort', abort);
          const timeout = setTimeout(abort, 12000);
          try { return await fetch(url, { ...options, signal: controller.signal }); }
          finally { clearTimeout(timeout); options.signal?.removeEventListener('abort', abort); }
        } },
        auth: { storageKey: sessionKey, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false }
      });
      const cached = sessionStorage.getItem('island-reauth') ? undefined : savedView();
      await enter(client, 'parent', cached);
    }
    catch (error) {
      message.textContent = explainEntry(error);
      if (needsEntryForm(error)) addEntryForm(message);
    }
  }

  function needsEntryForm(error) {
    const code = error?.code || error?.message;
    return error?.name === 'AuthSessionMissingError'
      || ['login_required', 'session_not_found', 'session_expired', 'refresh_token_not_found',
          'refresh_token_already_used', 'unavailable_or_unauthorized', 'unauthorized'].includes(code);
  }

  function addEntryForm(message) {
    const form = document.createElement('form');
    form.innerHTML = '<label>家长邮箱 <input type="email" name="email" autocomplete="username" required></label><br><br>'
      + '<label>密码 <input type="password" name="password" autocomplete="current-password" required></label><br><a href="./parent-password.html">忘记密码</a><br><br>';
    form.insertAdjacentHTML('beforeend', '<button class="up-primary" type="submit">进入开心岛</button>');
    form.querySelectorAll('input').forEach(input => {
      input.style.cssText = 'display:block;box-sizing:border-box;width:100%;font-size:16px;padding:10px';
    });
    message.after(form);
    form.onsubmit = async event => {
      event.preventDefault();
      const button = form.querySelector('button[type="submit"]');
      button.disabled = true;
      try {
          const { error } = await client.auth.signInWithPassword({
            email: form.elements.email.value.trim(), password: form.elements.password.value
          });
          form.elements.password.value = '';
          if (error) throw error;
        await enter();
      } catch (error) { message.textContent = explainEntry(error); }
      finally { button.disabled = false; }
    };

  }

  window.IslandSync = {
    isProduction: true, publishHomework, start, pull: sync, schedulePush() {}, getStatus, getCode: () => '', openPanel, signOutParent
  };
})();
