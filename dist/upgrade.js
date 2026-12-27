/* Presentation and growth layer on the exported application's real domain functions. */
(()=>{
const mode=document.body.dataset.mode,child=mode==='child';
// Set before DOMContentLoaded so app.js can skip building the hidden legacy UI.
window.__ISLAND_UPGRADE_LOADED__=true;
const calendarPreview=child&&new URLSearchParams(location.search).get('view')==='calendar';
const ui={route:calendarPreview?'plan':'today',date:todayStr(),range:child?(calendarPreview&&new URLSearchParams(location.search).get('calendarView')==='month'?'month':'day'):'week',planType:'all',familyMember:'all',project:'garden',roomEdit:false,selectedItem:'shell',remove:false,active:null,showDone:false,legacy:null};
const projects=[{id:'garden',name:'小岛花园',cost:20,desc:'在家门前种一片花，留一张可以歇脚的长椅。'},{id:'dock',name:'海边码头',cost:30,desc:'顺着石板路走到海边，给小船留一个停靠的地方。'},{id:'library',name:'森林书屋',cost:40,desc:'在树林里，建一间属于所有伙伴的阅读小屋。'}];
const cast=Object.fromEntries(DemoCore.companions.map(m=>[m.emoji,[m.id,m.name,m.line,m.src]]));
// Older defaults and imported family backups use different emoji for these four companions.
Object.assign(cast,{'🦊':cast['🐺'],'🦉':cast['🐦'],'🦁':cast['🐯'],'🦄':cast['🐴']});
const roomSlots=DemoCore.roomSlots;
const e=escapeHtml,attr=v=>e(String(v)).replace(/'/g,'&#39;');
const image=(name,cls='',alt='')=>`<img class="${cls}" src="assets/characters/${name==='house'?'logo_house':'icon_'+name}.png" alt="${alt}" loading="lazy" decoding="async">`;
const button=(text,action,cls='up-button',extra='')=>`<button type="button" class="${cls}" data-up="${action}" ${extra}>${text}</button>`;
let root,nav,header,ready=false;
function data(){const d=DemoCore.ensure(getData());d.familyEdition='kaixin-v1';d.pointsEnabled=true;return d;}
function companion(d){const owned=d.rewardsUnlocked||['🐻'];const emo=owned.includes(d.todayMate)?d.todayMate:owned[0];const c=cast[emo];const item=(d.rewardItems||[]).find(x=>x.type==='mate'&&x.emoji===emo);return {emoji:emo,name:item?.name||c?.[1]||'我的伙伴',line:c?.[2]||'今天也和你一起加油。',src:c?c[3]:null};}
function buddy(d,cls='up-buddy'){const b=companion(d);return b.src?`<img class="${cls}" src="${b.src}" alt="${e(b.name)}" loading="lazy" decoding="async" fetchpriority="${ui.route==='today'?'high':'auto'}">`:`<span class="${cls} up-emoji-buddy" role="img" aria-label="${e(b.name)}">${e(b.name.slice(0,1))}</span>`;}
function sceneBuddy(d,kind){return `<span class="up-scene-buddy ${kind}" aria-hidden="true">${buddy(d,'up-scene-character')}</span>`;}
function companionStrip(d){const b=companion(d);return `<div class="up-companion-strip">${buddy(d)}<div><b>${e(b.name)}陪我写作业</b><small>${e(b.line)}</small></div>${button('更换伙伴','mate-picker','up-link','aria-label="选择陪写伙伴"')}</div>`;}
function matePicker(task=null){if(child){childMatePicker(task);return;}ui.mateReturnTask=task;modal(`<div class="up-eyebrow">一起写作业的小岛伙伴</div><h1>今天想和谁一起？</h1><p class="up-muted">认识新伙伴后，就可以邀请它陪你完成今天的任务，不需要积分。</p>${mateCards(data(),true)}`);}
function earnedPreview(d,h){return Number(h.points)||0;}
function dayItems(d,day=ui.date){return buildDayTimeline(d,new Date(day+'T12:00:00')).items;}
/* School imports are dated events. Only group them for display. Keep the
   original key, detail view, checklist, permissions and editing scope. */
function termLesson(v){return /^term\d+-\d{4}-\d{2}-\d{2}-\d{1,2}:\d{2}-\d+$/.test(v.id);}
function category(it){return it.kind==='event'&&termLesson(it.ev)?'class':it.kind;}
function monthDay(day){return (+day.slice(5,7))+'月'+(+day.slice(-2))+'日';}
const matePortraits={};
function nextProject(d){return projects.find(p=>!d.demoGrowth.buildings.includes(p.id));}
function stage(d){return projects.filter(p=>d.demoGrowth.buildings.includes(p.id)).length;}
function scene(d,cls=''){return `<img class="up-scene-image ${cls}" src="assets/island-stage-${stage(d)}.png" alt="${stage(d)===0?'等待建设的海岛':`已完成 ${stage(d)} 处建设的海岛`}" fetchpriority="${ui.route==='island'?'high':'auto'}" loading="lazy" decoding="async">`;}
function dateLabel(day){const dt=new Date(day+'T12:00:00');return `${dt.getMonth()+1} 月 ${dt.getDate()} 日 · ${['周日','周一','周二','周三','周四','周五','周六'][dt.getDay()]}`;}
function row(it){let title,sub,icon,tag='',act;if(it.kind==='homework'){let h=it.hw;title=h.content;sub=h.subject+(h.duration?' · 预计 '+h.duration+' 分钟':'');icon=(h.subject||'作').slice(0,1);tag=h.pendingApproval?'待确认':it.done?'已完成':'待完成';act='task';}else if(it.kind==='class'){title=it.cls.name;sub=(it.cls.start||'')+' · '+(it.cls.place||'固定课程');icon='课';act='class';tag='课程提醒';}else{title=it.ev.title;sub=(it.ev.start||'时间自定')+' · '+(it.ev.owner==='child'?'自己安排的':'家长安排');icon='自';act='event';tag='日程提醒';}return `<button type="button" class="up-row ${it.done?'is-done':''}" data-up="${act}" data-id="${attr(it.id)}"><span class="up-subject">${child?(it.kind==='homework'?(hdSubject(it.hw.subject)||todayIcon('homework')):todayIcon(it.kind==='class'?'course':'calendar')):e(icon)}</span><span class="up-row-main"><b>${e(title)}</b><small>${e(sub)}</small></span><span class="up-row-state">${e(tag)}</span><span class="up-chevron">›</span></button>`;}
function dailyCard(d){
 const entry=d.journalEntries.find(x=>x.date===todayStr()),mood=DemoCore.journalMoods.find(m=>m.id===entry?.mood),b=companion(d);
 const speech=entry?'带着今天的心情，一起完成下一件事吧！':'我来陪你写作业啦，先给今天选一个心情吧！';
 const moodNote=entry?entry.text||mood?.name||'已经留下今天的小记号':'给今天留点小记忆';
 return `<section class="up-postcard" aria-label="今天的心情与陪写伙伴"><div class="up-postcard-title">来自小岛的今日来信 <span aria-hidden="true">✉</span></div><div class="up-postcard-message">${buddy(d,'up-postcard-buddy')}<div class="up-postcard-note"><b>${e(b.name)}说：</b><p>${speech}</p></div></div><div class="up-postcard-actions"><div class="up-postcard-action mood"><button type="button" class="up-postcard-main" data-up="journal-edit"><b>${mood?.emoji||'😊'} ${entry?'我的今日心情':'记下心情'}</b><small>${e(moodNote)}</small></button>${button('以前的小记录 ›','journal','up-postcard-history')}</div><button type="button" class="up-postcard-action mate" data-up="mate-picker" aria-label="更换陪写伙伴"><b>🐾 更换伙伴</b><small>${e(b.name)}陪我写作业 ›</small></button></div></section>`;
}
function moodFace(id){
 const allowed=['happy','calm','excited','tired','sad','angry'];
 return `<img class="island-mood-face" src="assets/hd/moods/${allowed.includes(id)?id:'happy'}.svg" alt="" aria-hidden="true" decoding="async">`;
}
function childJournalEditor(j){modal(`<h1>记心情</h1><p class="island-dialog-question">${j.day===todayStr()?'今天的心情怎么样？':'那天的心情怎么样？'}</p><div class="up-moods" role="group" aria-label="今天的心情">${DemoCore.journalMoods.map(m=>button(`${moodFace(m.id)}<small>${e(m.name)}</small>`,'journal-mood','up-mood',`data-mood="${m.id}" aria-pressed="${j.mood===m.id}" aria-label="${e(m.name)}"`)).join('')}</div><div class="island-journal-note"><label class="up-journal-label" for="up-journal-text">想记录一下今天发生的事情吗？</label><textarea id="up-journal-text" class="up-journal-text" rows="3" maxlength="500" placeholder="今天有什么开心的事，或一点小烦恼……">${e(j.text)}</textarea><div class="up-journal-count"><span id="up-journal-count">${j.text.length}</span> / 500 字 · 可不填</div></div><p id="up-journal-error" class="up-journal-error" role="status"></p>${button('保存','journal-save','up-primary island-save')}${button('看看以前的小记录 ›','journal','up-link')}`,'island-mood-dialog');}
// Companion identity stays on stable IDs, while historical storage continues to use emoji.
function isMateOwned(d,m){return (d.rewardsUnlocked||[]).some(emoji=>cast[emoji]?.[0]===m.id);}
function childMatePicker(task=null,tab='all'){
 ui.mateReturnTask=task;ui.mateTab=tab;
 const d=data(),active=companion(d);
 const items=DemoCore.companions.filter(m=>tab==='all'||isMateOwned(d,m));
 const tiles=items.map(m=>{
  const owned=isMateOwned(d,m),selected=cast[active.emoji]?.[0]===m.id;
  const status=selected?'陪伴中':owned?'请来陪伴':'尚未相遇';
  return button(`<img src="${attr(matePortraits[m.id]||m.src)}" alt="" loading="eager"><b>${e(m.name)}</b><small>${status}</small>${selected?'<span class="island-mate-check" aria-hidden="true">✓</span>':''}`,
    'choose-mate','island-mate-tile',
    `data-id="${attr(m.id)}" data-picker="true" aria-label="${attr(m.name)}，${selected?'正在陪伴':owned?'选择陪伴':'认识并邀请'}" aria-pressed="${selected}" ${selected?'disabled':''}`);
 }).join('');
 modal(`<h1>陪伴伙伴</h1><div class="island-mate-tabs" role="group" aria-label="伙伴列表">
 ${button('伙伴图鉴','mate-tab','',`data-tab="all" aria-pressed="${tab==='all'}"`)}
 ${button('我的伙伴','mate-tab','',`data-tab="owned" aria-pressed="${tab==='owned'}"`)}
 </div><p class="island-mate-hint">${tab==='all'?'认识新伙伴，邀请它陪伴你吧！不需要积分。':'选一位已经认识的伙伴，一起完成今天的任务吧！'}</p>
 <div class="island-mate-grid">${tiles||'<p class="island-mate-empty">还没有认识的伙伴，去图鉴看看吧。</p>'}</div>
 <div class="island-current-mate">${buddy(d)}<div><b>当前陪伴：${e(active.name)}</b><p>${e(active.line)}</p></div></div>`,
 'island-companion-dialog');
}
function journalEditor(day=todayStr(),draft=null){const d=data(),entry=d.journalEntries.find(x=>x.date===day);ui.journalDraft=draft||{day,mood:entry?.mood||'',text:entry?.text||''};const j=ui.journalDraft;if(child){childJournalEditor(j);return;}modal(`<div class="up-eyebrow">${e(j.day)} · 小岛日记</div><h1>${j.day===todayStr()?'给今天留一小段':'补一段那天的小记录'}</h1><p class="up-muted">每一种心情都可以被记住，只选心情或写几句话都可以。</p><div class="up-moods" role="group" aria-label="今天的心情">${DemoCore.journalMoods.map(m=>button(`<span aria-hidden="true">${m.emoji}</span><small>${m.name}</small>`,'journal-mood','up-mood',`data-mood="${m.id}" aria-pressed="${j.mood===m.id}" aria-label="${m.name}"`)).join('')}</div><label class="up-journal-label" for="up-journal-text">想记住的小事<span>（可选）</span></label><textarea id="up-journal-text" class="up-journal-text" rows="4" maxlength="500" placeholder="比如：今天和朋友一起玩了，或者有一点小烦恼……">${e(j.text)}</textarea><div class="up-journal-count"><span id="up-journal-count">${j.text.length}</span> / 500 字</div><p id="up-journal-error" class="up-journal-error" role="status"></p>${button('保存这段小记录','journal-save','up-primary')}${button('翻翻以前的小记录','journal','up-link')}`);}
function journal(d){const entries=[...d.journalEntries].sort((a,b)=>b.date.localeCompare(a.date));return `<div class="up-eyebrow">不只有作业，也记住自己的每一天</div><div class="up-heading"><h1>小岛日记</h1>${button('写今天','journal-edit','up-chip')}</div><p class="up-muted">${entries.length?'已经留下 '+entries.length+' 天的小记忆。':'开心、平静，或一点小烦恼，都可以写在这里。'}</p><div class="up-journal-history">${entries.map(j=>{const m=DemoCore.journalMoods.find(x=>x.id===j.mood);return `<article class="up-journal-entry"><div class="up-heading"><time datetime="${attr(j.date)}">${e(j.date)}${m?' · '+m.emoji+' '+m.name:''}</time>${button('编辑','journal-edit','up-link',`data-date="${attr(j.date)}" aria-label="编辑 ${attr(j.date)} 的记录"`)}</div>${j.text?`<p>${e(j.text)}</p>`:'<p class="up-muted">给这一天留了一个心情小记号。</p>'}</article>`;}).join('')||`<div class="up-empty"><h2>这一页，等你写下第一句话。</h2>${button('记下今天的心情','journal-edit','up-primary')}</div>`}</div>${d.kidMood?`<div class="up-project"><small>以前的心情签名 · 已保留</small><p class="up-journal-old">${e(d.kidMood)}</p></div>`:''}${button('回到今天','today','up-secondary')}`;}
function section(title,right=''){return `<div class="up-section"><h2>${title}</h2>${right}</div>`;}
function completedHomework(d){
 const records=[...(d.homework||[]),...(d.demoGrowth?.archives||[])].filter(h=>h.done&&h.completedAt);
 return [...new Map(records.map(h=>[h.id,h])).values()].sort((a,b)=>String(b.completedAt).localeCompare(String(a.completedAt)));
}
function subjectGroups(items){
 const groups=new Map();
 for(const h of items){const subject=h.subject||'其他';if(!groups.has(subject))groups.set(subject,[]);groups.get(subject).push(h);}
 const order=['语文','数学','英语'];
 return [...groups].sort(([a],[b])=>{const ai=order.indexOf(a),bi=order.indexOf(b);return (ai<0?order.length:ai)-(bi<0?order.length:bi)||a.localeCompare(b,'zh-CN');});
}
function subjectRecords(items){return items.map(h=>`<div class="up-subject-record"><span class="up-review-mark" aria-hidden="true">✓</span><div><b>${e(h.content||h.subject||'已完成作业')}</b><small>${e(dateStr(h.completedAt))}</small></div></div>`).join('');}
function recentReview(d){
 const groups=subjectGroups(completedHomework(d).slice(0,6));
 return `<section class="up-recent-review">${section('近期学习回顾',button('查看完整回顾 ›','report','up-link'))}${groups.length?`<div class="up-review-groups">${groups.map(([subject,items])=>`<section class="up-subject-group"><div class="up-subject-head"><span class="up-subject-icon" aria-hidden="true">${e(subject.slice(0,1))}</span><h3>${e(subject)}</h3><small>${items.length} 项</small></div><div class="up-subject-list">${subjectRecords(items)}</div></section>`).join('')}</div>`:'<p class="up-muted">完成作业后，这里会按学科留下最近的学习记录。</p>'}</section>`;
}
function report(d){
 const w=weekSummary(d),completed=completedHomework(d),groups=subjectGroups(completed);
 const month=todayStr().slice(0,7),monthItems=completed.filter(h=>dateStr(h.completedAt).slice(0,7)===month),monthPoints=monthItems.reduce((sum,h)=>sum+(Number(h.earnedPoints??h.points)||0),0);
 return `<div class="up-eyebrow">每一点努力，都值得被记住</div><h1>学习回顾</h1><p class="up-muted">按学科看看完成的作业，也回顾这一周的学习节奏。</p><div class="up-report-stats"><div><b>${w.doneWeek.length}</b><small>本周完成</small></div><div><b>${w.rate}%</b><small>本周完成率</small></div><div><b>${w.ptsWeek}</b><small>本周积分</small></div></div>${section('这一周')}<div class="up-report-week">${w.days.map((day,i)=>`<div><span>${['日','一','二','三','四','五','六'][day.getDay()]}</span><b>${w.counts[i]}</b><small>${day.getMonth()+1}/${day.getDate()}</small></div>`).join('')}</div>${section('本月')}<p class="up-report-month">完成 <b>${monthItems.length}</b> 项 · 获得 <b>${monthPoints}</b> 积分</p>${section('按学科回顾',`<span class="up-muted">共 ${completed.length} 项</span>`)}<div class="up-subject-archive">${groups.map(([subject,items],i)=>`<details class="up-subject-group" ${i===0?'open':''}><summary class="up-subject-head"><span class="up-subject-icon" aria-hidden="true">${e(subject.slice(0,1))}</span><strong>${e(subject)}</strong><small>${items.length} 项</small><span class="up-subject-chevron" aria-hidden="true">⌄</span></summary><div class="up-subject-list">${subjectRecords(items)}</div></details>`).join('')||'<p class="up-muted">完成作业后，学习记录会按学科出现在这里。</p>'}</div>${!child?button('归档 30 天前的记录','archive','up-secondary'):''}`;
}
function parentToday(d,head,open,done){
 const pending=(d.homework||[]).filter(h=>h.pendingApproval);
 const toFulfill=(d.redemptions||[]).filter(r=>!r.fulfilled&&r.type==='prize');
 const requests=pending.map(h=>row({kind:'homework',id:h.id,hw:h,done:false})).join('')+toFulfill.map(r=>`<div class="up-row"><span class="up-subject">礼</span><span class="up-row-main"><b>${e(r.name)}</b><small>孩子期待和你约个时间</small></span>${button('记录兑现','fulfill','up-chip',`data-id="${attr(r.id)}"`)}</div>`).join('');
 return `${head}<div class="up-parent-actions">${button('＋ 发布作业','publish','up-primary')}${button('＋ 添加课程或日程','add-class-event','up-secondary')}</div>${button('📷 截图／文字录入作业','ocr','up-link up-import-link')}${pending.length||toFulfill.length?`<details class="up-inbox" open><summary>需要你看一看 · ${pending.length+toFulfill.length} 项</summary>${requests}</details>`:''}${section('今日安排',button('查看计划 ›','plan','up-link'))}<div class="up-today-list">${open.map(row).join('')||'<p class="up-empty-line">今天暂时没有待办。</p>'}${done.length?`<details class="up-done"><summary>已完成 ${done.length} 件</summary>${done.map(row).join('')}</details>`:''}</div>${recentReview(d)}`;
}
function hdIcon(kind){const paths={clipboard:'<rect x="7" y="5" width="18" height="24" rx="3" fill="#ffe3a1"/><rect x="12" y="2" width="9" height="7" rx="2" fill="#32b8ef"/><path d="M12 14h10M12 19h10M12 24h7" stroke="#6b9c40" stroke-width="2.5"/>',calendar:'<rect x="4" y="6" width="25" height="23" rx="5" fill="#ffc071"/><path d="M4 14h25M11 3v7M23 3v7" stroke="#c17b36" stroke-width="3"/><path d="M10 20h3m5 0h3m-11 5h3m5 0h3" stroke="#fffaf0" stroke-width="3"/>',house:'<path d="M3 16L16 4l13 12" fill="none" stroke="#65c83e" stroke-width="6" stroke-linecap="round"/><path d="M7 16v13h19V16" fill="#ffd283"/><path d="M13 29v-9h7v9" fill="#ae662a"/>',bag:'<rect x="6" y="10" width="21" height="21" rx="6" fill="#159fe7"/><path d="M11 11V8c0-7 12-7 12 0v3" stroke="#ffca42" stroke-width="3" fill="none"/><rect x="10" y="20" width="13" height="8" rx="2" fill="#ffc333"/>'};return `<svg viewBox="0 0 34 34" aria-hidden="true">${paths[kind]||paths.clipboard}</svg>`;}
function hdArt(name,cls=''){return `<img class="${cls}" src="assets/hd/ui/${name}.png" alt="" aria-hidden="true" loading="lazy" decoding="async">`;}
function hdSubject(subject){const names={语文:'subject-chinese',数学:'subject-math',英语:'subject-english',音乐:'subject-music',科学:'subject-science',美术:'subject-art',体育:'subject-sports'};return names[subject]?`<img class="hd-subject-art" src="assets/hd/subjects-v12/${names[subject].replace("subject-","")}.png" alt="" aria-hidden="true">`:null;}
function todayIcon(kind){
 if(['mood','companions','homework','course'].includes(kind))return `<img class="tf-icon tf-generated-icon" src="assets/hd/today-icons/${kind}-v1.webp" alt="" aria-hidden="true" decoding="async">`;
 const utilityCell={bag:0,star:1,flowers:2};
 if(kind in utilityCell)return `<span class="tf-icon tf-library-utility" style="--tf-cell:${utilityCell[kind]}" aria-hidden="true"></span>`;
 const tabCell={house:0,clipboard:1,calendar:2};
 if(kind in tabCell)return `<span class="tf-icon tf-library-tab" style="--tf-cell:${tabCell[kind]}" aria-hidden="true"></span>`;
 const shapes={
 house:'<path d="M7 30 32 8l25 22" fill="none" stroke="#269d25" stroke-width="12" stroke-linecap="round"/><path d="M13 28h38v29H13z" fill="url(#tf-gold)" stroke="#b9762e" stroke-width="2"/><path d="M27 57V39a7 7 0 0 1 14 0v18" fill="#af641e"/><circle cx="36" cy="46" r="2" fill="#ffe593"/><path d="M7 26 32 6l25 20" fill="none" stroke="#87e33d" stroke-width="6" stroke-linecap="round"/>',
 clipboard:'<g transform="rotate(7 32 32)"><rect x="12" y="10" width="41" height="48" rx="7" fill="#ab6428"/><rect x="16" y="13" width="33" height="40" rx="4" fill="#fff9d5" stroke="#e8b961" stroke-width="2"/><rect x="24" y="5" width="18" height="12" rx="4" fill="url(#tf-blue)" stroke="#168cc4" stroke-width="2"/><path d="m23 26 3 3 5-6m-8 15 3 3 5-6M35 27h9M35 39h9" fill="none" stroke="#6fb941" stroke-width="3" stroke-linecap="round"/></g>',
 calendar:'<rect x="9" y="14" width="47" height="43" rx="9" fill="url(#tf-gold)" stroke="#d78830" stroke-width="2"/><rect x="13" y="25" width="39" height="27" rx="5" fill="#fff6da"/><path d="M21 8v13M44 8v13" stroke="#9d5a25" stroke-width="6" stroke-linecap="round"/><path d="M21 8v10M44 8v10" stroke="#ffd15e" stroke-width="3" stroke-linecap="round"/><path d="M21 33h5m10 0h5M21 43h5m10 0h5" stroke="#d7833d" stroke-width="5" stroke-linecap="round"/>',
 bag:'<path d="M23 15V9c0-8 20-8 20 0v6" fill="none" stroke="#ffbe22" stroke-width="5"/><rect x="9" y="18" width="46" height="40" rx="12" fill="url(#tf-blue)" stroke="#0b76b5" stroke-width="2"/><path d="M13 29c0-14 38-14 38 0" fill="none" stroke="#78dcff" stroke-width="3"/><rect x="18" y="36" width="29" height="18" rx="6" fill="#ffcc39" stroke="#e8a11b" stroke-width="2"/><path d="M20 42h25M28 42v5" stroke="#ffed8e" stroke-width="2"/><path d="m31 24 2 4 5 1-4 3 1 5-4-3-4 3 1-5-4-3 5-1z" fill="#ffdf36"/>',
 book:'<path d="M8 13q14-5 24 4 11-9 24-4v39q-14-4-24 3-11-7-24-3z" fill="#ff7c9b" stroke="#d84976" stroke-width="2"/><path d="M13 17q10-2 16 3v27q-8-4-16-3zm38 0q-10-2-16 3v27q8-4 16-3z" fill="#fff3da"/><path d="M17 25h8m-8 7h8m-8 7h8m13-14h9m-9 7h9m-9 7h9" stroke="#f2b0a0" stroke-width="2"/>',
 star:'<path d="m32 5 8 17 19 3-14 13 3 20-16-10-17 10 4-20L5 25l19-3z" fill="url(#tf-gold)" stroke="#e5a026" stroke-width="2"/><path d="m31 14 5 11 12 2" fill="none" stroke="#fff3b2" stroke-width="3" stroke-linecap="round"/>',
 swim:'<ellipse cx="32" cy="49" rx="28" ry="9" fill="#a5ebfb"/><path d="M10 38q3-18 22-18t23 18q-8 11-21 3-13 9-24-3" fill="url(#tf-blue)" stroke="#1b90d0" stroke-width="2"/><path d="M6 48q8-5 16 0t16 0 18 0M12 56q8-5 16 0t16 0" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/><rect x="19" y="24" width="12" height="8" rx="4" fill="#defaff" stroke="#eab44e" stroke-width="2"/><rect x="34" y="24" width="12" height="8" rx="4" fill="#defaff" stroke="#eab44e" stroke-width="2"/>',
 goggles:'<path d="M10 29q-9-7-6 11m50-11q9-7 6 11M28 34h8" fill="none" stroke="#e775c4" stroke-width="5"/><rect x="7" y="25" width="23" height="21" rx="9" fill="#75dafa" stroke="#ae77e8" stroke-width="5"/><rect x="34" y="25" width="23" height="21" rx="9" fill="#75dafa" stroke="#ae77e8" stroke-width="5"/><path d="m13 30 9 9m18-9 9 9" stroke="#d7f9ff" stroke-width="3"/>',
 towel:'<path d="M16 10h33v45H16z" fill="#ffe8a9" stroke="#e5bb60" stroke-width="2"/><path d="M16 18h33M16 44h33" stroke="#6ecbd7" stroke-width="7"/><path d="M20 55v5m8-5v5m8-5v5m8-5v5" stroke="#e9bf62" stroke-width="2"/>'
 };return `<svg class="tf-icon" viewBox="0 0 64 64" aria-hidden="true"><defs><linearGradient id="tf-gold" x2="0" y2="1"><stop stop-color="#ffe89a"/><stop offset="1" stop-color="#f6b839"/></linearGradient><linearGradient id="tf-blue" x2="0" y2="1"><stop stop-color="#4bd4ff"/><stop offset="1" stop-color="#168cdf"/></linearGradient></defs>${shapes[kind]||shapes.clipboard}</svg>`;
}
function todayBringArt(name){const assets={'水杯':'item-bottle','泳衣':'item-swimsuit','泳帽':'item-swim-cap','作业本':'item-workbook','教科书':'item-textbook','教材':'item-textbook','围棋':'item-go','国际象棋':'item-chess','彩笔':'item-markers','铅笔':'item-pencil','橡皮':'item-eraser'};return assets[name]?hdArt(assets[name]):todayIcon(/泳镜/.test(name)?'goggles':/毛巾/.test(name)?'towel':'bag');}
/* Display-only: numbered substeps of a homework description. The source text
   remains untouched in storage and in task details / accessibility labels. */
function tfHomeworkParts(raw){
 const text=String(raw||'').trim();
 const marks=[...text.matchAll(/(?:[1-9]\uFE0F?\u20E3|[①-⑨]|(?:^|[\s，,;；])\d[.．、])/g)];
 if(marks.length<2||marks.length>6||marks[0].index>32)return null;
 const intro=text.slice(0,marks[0].index).trim().replace(/[：:，,、\s]+$/,'');
 const steps=marks.map((m,i)=>{
  const value=text.slice(m.index+m[0].length,i+1<marks.length?marks[i+1].index:text.length).trim().replace(/^[.．、：:\s]+/,'');
  const labeled=value.match(/^([^：:]{1,9})[：:]\s*(.+)$/);
  return {name:labeled?labeled[1].trim():'步骤'+(i+1),detail:labeled?labeled[2].trim():value};
 });
 if(steps.some(s=>!s.detail))return null;
 return {intro,steps};
}
function hdToday(d){
 const day=todayStr(),all=dayItems(d,day),tasks=all.filter(x=>x.kind==='homework'),complete=tasks.filter(x=>x.done).length,classes=all.filter(x=>category(x)==='class'),packing=classes.find(x=>IslandReminders.status(x,day)!=='已结束')||classes[0],pack=packing&&IslandReminders.details(packing);
 // Keep short lists stable. For longer days, surface work the child can do next.
 const priority = it => it.done ? 2 : it.hw.pendingApproval ? 1 : 0;
 const visible = tasks.length <= 3 ? tasks : [...tasks].sort((a,b)=>priority(a)-priority(b)).slice(0,3);
 const homework=visible.map(it=>{const parts=tfHomeworkParts(it.hw.content);const detail=parts?`<div class="tf-task-steps" aria-label="练习步骤">${parts.steps.map((step,i)=>`<div class="tf-step"><span class="tf-step-head"><span class="tf-step-num">${i+1}</span>${e(step.name)}</span><small class="tf-step-detail">${e(step.detail)}</small></div>`).join('')}</div>`:'';return `<div class="journal-row ${it.done?'is-done':''} ${parts?'has-steps':''}"><button class="tf-task-main journal-main" data-up="task" data-id="${attr(it.id)}" aria-label="${attr(it.hw.subject||'作业')}：${attr(it.hw.content)}"><span class="journal-subject" data-subject="${attr(it.hw.subject)}">${hdSubject(it.hw.subject)||e((it.hw.subject||'作业').slice(0,1))}</span><span><b>${e(it.hw.subject||'作业')}</b><small>${e(it.hw.content)}</small></span></button>${it.hw.pendingApproval?'<span class="tf-pending">待确认</span>':button(it.done?'✓':'',it.done?'undo':'complete','journal-check',`data-id="${attr(it.id)}" aria-label="${it.done?'撤销完成':'完成'}${attr(it.hw.content)}" aria-pressed="${it.done}"`)}${detail}</div>`;}).join('');
 const courseBring=FamilySchedule.packingItems(packing?[packing]:[]);
 const reference=typeof ISLAND_REFERENCE_PREVIEW!=='undefined'&&ISLAND_REFERENCE_PREVIEW;
 return `<div id="journal" class="tf-today"><section class="tf-hero" aria-label="今日任务小岛">${reference?'<div class="tf-status" aria-hidden="true"><span>9:41</span><span>▂▃▅ ▰</span></div>':''}<header class="tf-top"><a class="tf-brand" href="${ISLAND_PREVIEW?'child.html?preview=1'+(reference?'&design=original':''):'child.html'}" aria-label="开心岛首页"><img class="tf-wordmark" src="assets/brand/kaixin-logo-final.webp" alt="开心岛"></a>${ISLAND_PREVIEW?'':'<a href="./parent.html" style="position:relative;z-index:4;pointer-events:auto;background:#fff9ebdf;border-radius:20px;color:#64482c;padding:7px 10px;font-size:14px;white-space:nowrap">家长端 ›</a>'}</header><button type="button" class="journal-mate" data-up="mate-picker" aria-label="更换陪伴伙伴，当前${attr(companion(d).name)}">${buddy(d,"tf-companion-art")}</button></section>
 <div class="journal-panels"><div class="journal-paper${tasks.length?'':' journal-rest'}"><section class="journal-card journal-homework" aria-label="今日作业"><div class="journal-card-head"><h1>今日作业</h1>${tasks.length?`<span class="journal-count">完成 ${complete} / ${tasks.length}</span>`:''}${tasks.length>3?button('查看全部 ›','all-tasks','journal-all'):''}</div><div class="journal-task-list">${homework||'<p class="tf-empty">今天没有作业，去岛上玩吧！</p>'}</div><div class="journal-quick-actions">${button(todayIcon('mood')+'<b>记心情</b><span>›</span>','journal-edit','journal-quick','aria-label="记心情"')}${button(todayIcon('companions')+'<b>陪伴伙伴</b><span>›</span>','mate-picker','journal-quick','aria-label="陪伴伙伴"')}</div></section></div>
 ${packing?`<button class="tf-reminder ${courseBring.length?'':'journal-course-only'}" data-up="${packing.kind}" data-id="${attr(packing.id)}" aria-label="${attr(pack.start)} ${attr(pack.name)} ${courseBring.length?'携带提醒':'课程提醒'}"><span class="journal-course-icon">${todayIcon('course')}</span><span class="journal-course-copy"><time>${e(pack.start||'待定')}</time><b>${e(pack.name)}</b></span>${courseBring.length?`<span class="journal-reminder-divider"></span><span class="journal-bring-icon" aria-hidden="true"><img class="tf-backpack-art" src="assets/hd/course/backpack.webp" alt=""></span><span class="journal-bring-copy"><b>记得携带</b><small>${e(courseBring.join(' · '))}</small></span>`:''}<span class="journal-chevron" aria-hidden="true">›</span></button>`:''}</div></div>`;
}
function today(d){
 if(child)return hdToday(d);
 const items=dayItems(d,todayStr()),done=items.filter(x=>x.done),open=items.filter(x=>!x.done),next=items.find(x=>x.kind==='homework'&&!x.done&&!x.hw.pendingApproval),unread=(d.homework||[]).find(h=>h.rewardUnseen&&h.done);
 const date=`<div class="up-eyebrow up-child-date">${dateLabel(todayStr())}</div>`;
 const head=`<h1>${child?'慢慢来，一件一件做。':'今天，一起轻松一点。'}</h1><p class="up-muted">${child?'今天已完成':(d.kidName||'孩子')+'的今日进度 · 已完成'} ${done.length} / ${items.length} 件</p>${unread&&child?button('✦ 家长确认了作业，看看这次收获 ›','receipt','up-notice',`data-id="${attr(unread.id)}"`):''}<div class="up-progress" aria-label="已完成 ${done.length} 件，共 ${items.length} 件">${items.map((_,i)=>`<i class="${i<done.length?'filled':''}"></i>`).join('')}</div>`;
  if(!child)return parentToday(d,date+head,open,done);
 const homework=`${next?`<div class="up-focus"><div class="up-focus-label">${image('sprout')} 接下来做</div><h2>${e(next.hw.content)}</h2><p>${e(next.hw.subject)} · ${next.hw.duration||20} 分钟左右 · +${earnedPreview(d,next.hw)} 积分</p>${button((ui.active===next.id?'继续这件事':'开始这件事')+' <span>→</span>','task','up-primary',`data-id="${attr(next.id)}"`)}</div>`:`<div class="up-focus up-focus-clear"><h2>${open.some(x=>x.hw?.pendingApproval)?'作业已提交，等家长看一看。':items.length?'今天的努力，已经留下了。':'今天还没有安排。'}</h2><p>${items.length?'留一点时间给自己，也去看看小岛吧。':'可以给自己安排一件喜欢的事。'}</p></div>`}${section('今天剩下的事',button('查看计划 ›','plan','up-link'))}${open.filter(x=>x.id!==next?.id).map(row).join('')||'<p class="up-empty-line">暂时没有其他待办。</p>'}${done.length?`<details class="up-done"><summary>已完成 ${done.length} 件</summary>${done.map(row).join('')}</details>`:''}${button('＋ 添加自己想做的事','add-menu','up-add')}`;
 return `${date}${dailyCard(d)}<div class="up-child-progress">${head}</div><section class="up-homework-zone">${section('作业区')}${homework}</section>`;
}
function fishingBuddy(d){const ids=['bear','rabbit','fox','cat','dog','panda','owl','squirrel','lion','unicorn'],current=cast[companion(d).emoji]?.[0],index=ids.indexOf(current);return index<0?buddy(d,'cp-buddy-art'):`<span class="cp-fishing-art" style="--fishing-index:${index%5};--fishing-sheet:url('assets/hd/family-calendar/fishing/companions-${index<5?'a':'b'}.png')" role="img" aria-label="${attr(companion(d).name)}在钓鱼"></span>`;}
function childPlan(d){
 const anchor=new Date(ui.date+'T12:00:00'),month=ui.range==='month',today=todayStr(),y=anchor.getFullYear(),m=anchor.getMonth();
 const start=new Date(y,m,1);start.setDate(start.getDate()-((start.getDay()+6)%7));
 const week=new Date(anchor);week.setDate(week.getDate()-((week.getDay()+6)%7));
 const dates=Array.from({length:month?Math.ceil((((new Date(y,m,1).getDay()+6)%7)+new Date(y,m+1,0).getDate())/7)*7:7},(_,i)=>{const x=new Date(month?start:week);x.setDate(x.getDate()+i);return dateStr(x)});
 const items=dayItems(d).filter(x=>FamilySchedule.visible(x,ui.familyMember));
 const cells=dates.map((day,i)=>`<button type="button" class="cp-day ${day===ui.date?'selected':''} ${month&&day.slice(0,7)!==ui.date.slice(0,7)?'outside':''}" data-up="day" data-date="${day}" aria-label="${attr(dateLabel(day))}" aria-pressed="${day===ui.date}" ${day===today?'aria-current="date"':''}>${month?'':`<small>周${['一','二','三','四','五','六','日'][i%7]}</small>`}<span>${+day.slice(-2)}</span></button>`).join('');
 const cards=items.map(it=>{
  const hw=it.kind==='homework',course=category(it)==='class',item=it.hw||it.cls||it.ev;
  const title=hw?item.content:it.kind==='class'?item.name:item.title;
  const time=hw?'作业':item.start||'时间未定';
  const people=FamilySchedule.members(item).map(x=>FamilySchedule.labels[x]).join(' · ');
  const sub=hw?item.subject:course?item.place||'':people;
  const art=hw?hdSubject(item.subject)||todayIcon('homework'):(course&&hdSubject(title))||`<img src="${FamilySchedule.art(title)}" alt="">`;
  return `<button class="cp-item" data-up="${hw?'task':it.kind}" data-id="${attr(it.id)}">
    <span class="cp-item-time">${e(time)}</span><span class="cp-item-art">${art}</span>
    <span class="cp-item-copy"><b>${e(title)}</b>${sub||hw?`<small>${e(sub)}${hw?` · <span class="cp-hw-state ${it.done?'done':item.pendingApproval?'pending':'open'}">${it.done?'已完成':item.pendingApproval?'待确认':'未完成'}</span>`:''}</small>`:''}</span>
    <span class="cp-item-arrow" aria-hidden="true">›</span></button>`;
 }).join('');
 const bring=FamilySchedule.packingItems(items);
 const packing=bring.map(name=>`<div><img src="assets/hd/ui/${({'泳帽':'item-swim-cap','泳衣':'item-swimsuit','水杯':'item-bottle','水壶':'item-bottle','绘本':'item-textbook','画笔':'item-markers'})[name]||'backpack'}.png" alt=""><span>${e(name)}</span></div>`).join('');
 return `<div class="cp-page"><header class="cp-header"><div class="cp-status" aria-hidden="true"><span>9:41</span><span>▂▃▅ ▰</span></div></header><div class="cp-title"><h1>小岛日程</h1>${ui.date!==today?button('回今天','reset-day','cp-return'):''}<button type="button" data-up="plan-range" data-range="${month?'day':'month'}" aria-label="切换到${month?'周':'月'}视图">${month?'周视图':'月视图'} ›</button></div><section class="cp-week" aria-label="日历"><div class="cp-date-nav">${button('‹','prev','',`aria-label="${month?'上个月':'上一周'}"`)}<strong>${month?`${y}年${m+1}月`:dates[0].slice(0,7)!==dates[6].slice(0,7)?monthDay(dates[0])+' – '+monthDay(dates[6]):dateLabel(ui.date)}</strong>${button('›','next','',`aria-label="${month?'下个月':'下一周'}"`)}</div><div class="cp-calendar ${month?'monthly':'daily'}">${month?['一','二','三','四','五','六','日'].map(n=>`<span class="cp-month-weekday">周${n}</span>`).join(''):''}${cells}</div><div class="cp-filters" aria-label="家庭成员">${Object.entries(FamilySchedule.labels).map(([id,label])=>button(label,'family-filter','',`data-member="${id}" aria-pressed="${ui.familyMember===id}"`)).join('')}</div></section><section class="cp-paper" aria-label="当天安排"><div class="cp-agenda-head"><h2>${ui.date===today?'今天的安排':monthDay(ui.date)} <span class="cp-count">${items.length}项</span></h2>${button('＋ 记一件事','add-menu','cp-add')}</div><div class="cp-agenda">${cards||'<div class="cp-empty"><img src="assets/characters/icon_book.png" alt=""><b>这一天还没有安排</b><p>给喜欢的事情留一点时间吧</p></div>'}</div></section>${bring.length?`<section class="cp-paper cp-packing" aria-label="携带物品提醒"><h2><img src="assets/hd/course/backpack.webp" alt="">出门记得带 <span class="cp-packing-count">${bring.length}件</span></h2><div class="cp-packing-list">${packing}</div></section>`:''}<section class="cp-seaside" aria-label="日历陪伴伙伴"><button type="button" class="cp-buddy-button" data-up="mate-picker" aria-label="更换陪伴伙伴，当前${attr(companion(d).name)}">${buddy(d,'cp-buddy-art')}<span>${e(companion(d).name)} · 换伙伴 ›</span></button><div class="cp-buddy-message"><span>${e(companion(d).name)}今天也陪着你！<br>一起把计划完成吧！</span></div></section></div>`;
}
function plan(d){if(child)return childPlan(d);let anchor=new Date(ui.date+'T12:00:00'),dates=[];if(ui.range==='month'){const y=anchor.getFullYear(),m=anchor.getMonth();for(let i=1;i<=new Date(y,m+1,0).getDate();i++)dates.push(`${y}-${String(m+1).padStart(2,'0')}-${String(i).padStart(2,'0')}`);}else{const start=new Date(anchor);start.setDate(start.getDate()-((start.getDay()+6)%7));for(let i=0;i<7;i++){let x=new Date(start);x.setDate(x.getDate()+i);dates.push(`${x.getFullYear()}-${String(x.getMonth()+1).padStart(2,'0')}-${String(x.getDate()).padStart(2,'0')}`);}}
 const types={all:'全部',homework:'作业',class:'课程',event:'日程'};
 const matches=x=>ui.planType==='all'||category(x)===ui.planType;
 const daily=dayItems(d),items=daily.filter(matches),monthly=ui.range==='month';
 const heading=!monthly&&dates[0].slice(0,7)!==dates[6].slice(0,7)
   ?monthDay(dates[0])+' – '+monthDay(dates[6]):anchor.getFullYear()+' 年 '+(anchor.getMonth()+1)+' 月';
 const cells=dates.map(day=>{
   const marked=dayItems(d,day).some(matches);
   return `<button class="up-day ${ui.date===day?'selected':''}" data-up="day" data-date="${day}" aria-label="${dateLabel(day)}" aria-pressed="${ui.date===day}" ${day===todayStr()?'aria-current="date"':''}><span>${+day.slice(-2)}</span><small>${marked?'•':''}</small></button>`;
 }).join('');
 const filters=Object.entries(types).map(([id,label])=>button(label,'filter','up-filter',`data-filter="${id}" aria-pressed="${ui.planType===id}"`)).join('');
 const empty=ui.planType==='all'?'这一天还没有安排':'当天没有'+types[ui.planType];
 const list=items.map(it=>{
   if(category(it)!=='class')return row(it);
   const item=it.cls||it.ev;
   return `<button class="up-row lesson" data-up="${it.kind}" data-id="${attr(it.id)}"><time>${e(item.start||'待定')}</time><span class="up-row-main"><b>${e(item.name||item.title)}</b>${item.place?`<small>${e(item.place)}</small>`:''}</span><span class="up-row-state">${e(item.end?'至 '+item.end:'课程')}</span><span class="up-chevron">›</span></button>`;
 }).join('');
 return `<div class="up-heading"><h1>安排</h1>${button('＋ 添加安排','add-menu','plan-add')}</div>
 <section class="parent-dates" aria-label="日历">
 <div class="up-date-nav">${button('‹','prev','up-icon-button',`aria-label="上一${monthly?'个月':'周'}"`)}<b>${heading}</b>${button('›','next','up-icon-button',`aria-label="下一${monthly?'个月':'周'}"`)}</div>
 <div class="up-weekdays">${['一','二','三','四','五','六','日'].map(x=>`<span>${x}</span>`).join('')}</div>
 <div class="up-calendar ${monthly?'monthly':''}">${monthly?'<span></span>'.repeat((new Date(anchor.getFullYear(),anchor.getMonth(),1).getDay()+6)%7):''}${cells}</div>
 <div class="parent-range">${button(monthly?'收起月历 ↑':'展开月历 ↓','range','up-link')}${ui.date!==todayStr()?button('回今天','reset-day','up-link'):''}</div></section>
 <div class="up-section"><h2>${dateLabel(ui.date)}</h2><span>${items.length} 项</span></div>
 <div class="up-filters">${filters}</div>
 ${list||`<div class="up-empty"><p>${empty}</p>${daily.length?button('查看当天全部 '+daily.length+' 项','filter','up-link','data-filter="all"'):''}</div>`}
 <div class="up-settings-links">${button('管理周期作业','recurring','up-secondary')}${button('管理固定课表','classes','up-secondary')}${button('智能录入作业','ocr','up-secondary')}</div>`;
}
function recurring(d){
 const tasks=[...(d.recurringTasks||[])].sort((a,b)=>Number(b.active!==false)-Number(a.active!==false));
 return `<div class="up-eyebrow">固定节奏，轻松安排</div><div class="up-heading"><h1>周期作业</h1><span class="up-balance">${tasks.filter(x=>x.active!==false).length} / ${tasks.length} 启用</span></div><p class="up-muted">在发布作业时选择周期，就会在指定日期自动生成。</p>${button('＋ 发布周期作业','publish','up-primary')}${tasks.length?`<div class="up-recurring-list">${tasks.map(t=>`<article class="up-recurring-card ${t.active===false?'is-paused':''}" data-recur-id="${attr(t.id)}"><div class="up-heading"><h2>${e(t.subject||'作业')}</h2><span class="up-balance">+${Number(t.points)||0} 分</span></div><p>${e(t.content||'')}</p><small>${e(cycleText(t))}${t.active===false?' · 已暂停':''}</small><div class="up-recurring-actions">${button('编辑','recur-edit','up-chip',`data-id="${attr(t.id)}"`)}${button(t.active===false?'恢复':'暂停','recur-toggle','up-chip',`data-id="${attr(t.id)}"`)}${button('删除','recur-delete','up-chip',`data-id="${attr(t.id)}"`)}</div></article>`).join('')}</div>`:'<div class="up-empty"><h2>还没有周期作业</h2><p>发布作业时勾选周期选项，就能按天、周或月自动安排。</p></div>'}`;
}
function islandTabs(active){return `<div class="up-tabs" aria-label="小岛空间">${[['island','建设'],['mates','伙伴'],['room','房间']].map(([id,n])=>button(n,id,'up-tab',`aria-pressed="${active===id}"`)).join('')}</div>`;}
function island(d){if(child)return `<iframe title="我的小岛漫步" src="our-island.html" style="display:block;width:100%;height:max(480px,calc(100dvh - 185px));border:0;border-radius:24px" allow=""></iframe>`;const p=projects.find(x=>x.id===ui.project)||nextProject(d)||projects[0],built=d.demoGrowth.buildings.includes(p.id),next=nextProject(d),eligible=next?.id===p.id;return `<div class="up-eyebrow">你的努力，正在变成一座小岛</div><div class="up-heading"><h1>我们的岛</h1><span class="up-balance">✦ ${d.points} 积分</span></div>${islandTabs('island')}<div class="up-island-scene">${scene(d)}${sceneBuddy(d,'island')}<button class="up-hotspot house" data-up="room" aria-label="进入我的小屋">我的小屋 ›</button><button class="up-hotspot garden" data-up="project" data-project="garden">小岛花园 ${d.demoGrowth.buildings.includes('garden')?'✓':''}</button><button class="up-hotspot dock" data-up="project" data-project="dock">海边码头 ${d.demoGrowth.buildings.includes('dock')?'✓':''}</button><button class="up-hotspot library" data-up="project" data-project="library">森林书屋 ${d.demoGrowth.buildings.includes('library')?'✓':''}</button></div><p class="up-scene-caption">先种一片花，再沿着小路，慢慢建设自己的家园。</p><figure class="hd-area-preview"><img src="assets/hd/${p.id}.jpg" alt="${e(p.name)}高清场景" loading="lazy" decoding="async"><figcaption>${e(p.name)} · 场景预览</figcaption></figure><div class="up-project"><div class="up-heading"><h2>${e(p.name)}</h2><small>${built?'已经建好':p.cost+' 建设力'}</small></div><p>${e(p.desc)}</p>${built?'<div class="up-built">✓ 已成为小岛的一部分</div>':`<div class="up-meter-label"><span>现有建设力</span><span>${d.demoGrowth.construction} / ${p.cost}</span></div><div class="up-track"><i style="width:${Math.min(100,d.demoGrowth.construction/p.cost*100)}%"></i></div>${!eligible?button('先把'+(next?.name||'前一处建设')+'建好','next-project','up-secondary'):!DemoCore.homeworkProgress(d).complete?button('先完成今日作业，再建设','continue-homework','up-primary'):d.demoGrowth.construction>=p.cost?button('开始建设 '+p.name,'build','up-primary',`data-project="${p.id}"`):button('去完成作业 · 再积累 '+(p.cost-d.demoGrowth.construction)+' 建设力','today','up-primary')}`}</div><p class="up-note">每份作业首次完成增加 10 建设力。建设不会扣除积分或房间摆件。</p><div class="up-settings-links">${button('成就徽章','achieve','up-secondary')}${button('和家人的奖励约定','shop','up-secondary')}${button('学习回顾','report','up-secondary')}</div>`;}
function mateCards(d,picker=false){const b=companion(d);return `<div class="up-mate-grid">${DemoCore.companions.map(m=>{const has=isMateOwned(d,m),active=cast[b.emoji]?.[0]===m.id;return `<div class="up-mate-card"><img src="${attr(m.src)}" alt="${e(m.name)}" loading="lazy" decoding="async"><h2>${e(m.name)}</h2><small>${active?'正在陪伴':has?'已经认识':'尚未相遇'}</small>${button(active?'正在陪伴':has?'请来陪伴':'认识并邀请','choose-mate','up-secondary',`data-id="${attr(m.id)}" ${picker?'data-picker="true"':''} ${active?'disabled':''}`)}</div>`;}).join('')}</div>`;}
function mates(d){const b=companion(d);return `<div class="up-eyebrow">写作业的时候，也有人陪伴</div><div class="up-heading"><h1>小岛伙伴</h1><span class="up-balance">${d.points} 积分</span></div>${islandTabs('mates')}<div class="up-companion-intro">${buddy(d)}<div><h2>${e(b.name)}正在陪你</h2><p>${e(b.line)}</p>${button('和我去写作业','continue-homework','up-link')}</div></div>${mateCards(d)}<p class="up-note">${DemoCore.companions.length} 位小岛伙伴都有自己的形象，可以直接认识并邀请它们陪伴，不需要积分。</p>`;}
function materialArt(id){const art={wood:'nature-wood-piece',branch:'nature-tree-branch',stone:'magic-lucky-stone',leaf:'plant-four-leaf-clover',flower:'flower-cosmos',shell:'shell-scallop'};const m=MATERIALS.find(x=>x.id===id);return art[id]?`<img class="up-object-image" src="assets/hd/${art[id]}.png" alt="${e(m?.name||id)}" loading="lazy">`:`<span class="up-object-emoji">${e(m?.emoji||'★')}</span>`;}

function room(d){const g=d.demoGrowth,unlocked=DemoCore.homeworkProgress(d).complete;if(!unlocked)ui.roomEdit=false;const zone=ui.roomZone||'shelf',action=ui.roomAction||'place',visible=roomSlots.filter(s=>s.zone===zone),allUsed=Object.keys(g.room).length;return `<div class="up-eyebrow">用房间摆件，布置自己的家</div><div class="up-heading"><h1>我的房间</h1>${button(unlocked?(ui.roomEdit?'完成布置':'布置房间'):'完成作业后再布置',unlocked?'room-edit':'continue-homework','up-chip')}</div>${islandTabs('room')}<div class="up-room-scene"><img class="up-room-bg" src="assets/hd/room.jpg" alt="有三层展示架、书桌与窗边的温暖小屋" decoding="async" fetchpriority="high">${sceneBuddy(d,'room')}${roomSlots.map(s=>{const id=g.room[s.id],editing=ui.roomEdit&&s.zone===zone;return `<button class="up-room-slot ${id?'occupied':''} ${editing?'editing':''} ${ui.roomFrom===s.id?'moving':''}" style="--slot-x:${s.x}%;--slot-y:${s.y}%" data-up="room-slot" data-slot="${s.id}" aria-label="${s.name}，${id?(MATERIALS.find(m=>m.id===id)?.name||id):'空位'}" ${editing?'':'disabled'}>${id?materialArt(id):editing?'<span>＋</span>':''}</button>`;}).join('')}</div>${ui.roomEdit?`<div class="up-room-zones" aria-label="布置区域">${[['shelf','展示架',12],['desk','书桌',2],['window','窗边',1]].map(([id,name,total])=>button(name+' '+roomSlots.filter(s=>s.zone===id&&g.room[s.id]).length+'/'+total,'room-zone','up-filter',`data-zone="${id}" aria-pressed="${zone===id}"`)).join('')}</div><div class="up-room-tools">${[['place','摆放收藏'],['move','移动摆件'],['remove','收回摆件']].map(([id,name])=>button(name,'room-action','up-filter',`data-action="${id}" aria-pressed="${action===id}"`)).join('')}</div><p class="up-note">${action==='move'?(ui.roomFrom?'再点一个位置，移过去；已有物品时会交换位置。':'先点一件已摆好的收藏，再选新位置。'):action==='remove'?'点一下已摆放的物品，就能收回收藏。':'先选下方收藏，再点位置；替换后，原物品会自动收回。'}</p><div class="up-room-grid">${visible.map(s=>{const id=g.room[s.id];return button(`${id?materialArt(id):'<span class="up-position-plus">＋</span>'}<small>${s.zone==='shelf'?s.name.replace('展示架第 ','').replace(' 层 · ','层 · '):s.name}</small>`,'room-slot','up-room-place',`data-slot="${s.id}" aria-label="布置${s.name}，${id?(MATERIALS.find(m=>m.id===id)?.name||id):'空位'}" aria-pressed="${ui.roomFrom===s.id}"`);}).join('')}</div>${section('我的收藏')}<div class="up-inventory">${Object.entries(d.materials||{}).filter(([,n])=>n>0).map(([id,n])=>{const used=DemoCore.roomUsage(d,id);return `<button data-up="item" data-item="${attr(id)}" class="up-inventory-item" aria-pressed="${ui.selectedItem===id&&action==='place'}">${materialArt(id)}<span>${e(MATERIALS.find(m=>m.id===id)?.name||id)}</span><small>拥有 ${n} · 已摆 ${used}</small><small>可摆 ${Math.max(0,n-used)} 件</small></button>`;}).join('')||'<p class="up-muted">完成作业后，房间摆件会出现在这里。</p>'}</div>`:`<p class="up-scene-caption">${e(companion(d).name)}陪你，让这里一点一点变成自己的样子。</p><div class="up-project"><h2>小小收藏，也能摆满一面墙。</h2><p>展示架 3 层、12 个位置，另有 2 处书桌和 1 处窗边。已摆 ${allUsed} / 15 件；摆放不消耗收藏，已有摆件都保留。</p>${button(unlocked?'开始布置我的房间':'先完成今日作业，再布置',unlocked?'room-edit':'continue-homework','up-primary')}</div>`}`;}
function openKidNameEditor(d){modal(`<div class="up-eyebrow">家庭资料</div><h1>编辑孩子姓名</h1><p class="up-muted">这个名字会显示在家庭页和进度提示中。</p><label class="up-field"><span>儿童名字</span><input id="up-kid-name" type="text" maxlength="12" autocomplete="off" value="${attr(d.kidName||'')}" placeholder="输入孩子名字"></label>${button('保存姓名','save-kid-name','up-primary')}`);}
function familyRow(title, description, action){
 return `<button class="up-row" data-up="${action}"><span class="up-row-main"><b>${title}</b><small>${description}</small></span><span class="up-chevron" aria-hidden="true">›</span></button>`;
}
function familySyncSummary(s){
 const key=s.blocked?'conflict':s.offline?'offline':s.current||'unknown';
 const label={synced:'已与云端核对',pending:'有修改待上传',offline:'当前离线',conflict:'需要处理同步冲突',unknown:'同步状态待确认'}[key];
 const last=s.lastCheckedAt?new Intl.DateTimeFormat('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false}).format(s.lastCheckedAt):'';
 const message=key==='conflict'?'本机修改已保留。':key==='offline'?(s.hasPending?'有本机修改待上传。':'联网后会自动重新检查。'):key==='pending'?'正在等待云端确认。':key==='unknown'?'请重新检查同步。':s.message?.includes('本机存储不可用')?s.message:'';
 const source=key==='synced'?'基于最近一次核对的记录':'本机副本，可能包含尚未上传的修改';
 return {key,label,last,message,source};
}
function familySyncMarkup(state){
 return `<strong data-tone="${state.key}">${state.label}</strong>${state.last?`<span>最近核对 ${e(state.last)}</span>`:''}${state.message?`<span>${e(state.message)}</span>`:''}`;
}
function parentFamilySettings(){
 const state=familySyncSummary(window.IslandSync?.getStatus?.()||{});
 const preview=ISLAND_PREVIEW?'?preview=1':'';
 return `<h1>家庭设置</h1>
 <section class="up-family-card"><h2>儿童端与设备</h2>
 <div class="up-family-actions"><a class="up-primary" href="./child.html${preview}">切换到儿童端</a></div>
 <p>新设备用同一个家长账号登录一次，切回家长端只需答一道加法题。</p></section>
 <section class="up-family-card"><h2>数据同步与备份</h2><div class="up-family-status" data-family-sync aria-live="polite">${familySyncMarkup(state)}</div>
 <div class="up-family-actions">${button('重新检查','sync-now','up-secondary')}${button('处理同步冲突','sync-details','up-secondary',state.key==='conflict'?'':'hidden')}${button('导出备份','export','up-secondary')}</div>
 <p data-family-backup>${state.source}</p></section>
 <section class="up-family-card up-family-links"><h2>家长账号</h2>
 <div class="up-family-actions"><a class="up-secondary" href="./parent-password.html">更改密码</a>${button('退出家长账号','parent-signout','up-link',ISLAND_PREVIEW?'disabled':'')}</div></section>`;
}
function updateFamilySync(){
 const summary=root?.querySelector('[data-family-sync]');
 if(!summary)return;
 const state=familySyncSummary(window.IslandSync?.getStatus?.()||{});
 const next=familySyncMarkup(state);
 if(summary.innerHTML!==next)summary.innerHTML=next;
 root.querySelector('[data-up="sync-details"]').hidden=state.key!=='conflict';
 root.querySelector('[data-family-backup]').textContent=state.source;
}
async function exitParent(buttonElement){
 if(!window.IslandSync?.signOutParent||!confirm('退出这台设备上的家长账号？'))return;
 buttonElement.disabled=true;
 try{await window.IslandSync.signOutParent();}
 catch(error){showToast(error.message==='pending_changes'?'这台设备还有待同步的修改，请先处理再退出。':'暂时无法退出，请稍后重试');}
 finally{buttonElement.disabled=false;}
}
async function checkFamilySync(buttonElement){
 if(!window.IslandSync?.pull)return;
 buttonElement.disabled=true;
 buttonElement.textContent='正在检查…';
 try{await window.IslandSync.pull();showToast(familySyncSummary(window.IslandSync.getStatus()).label);}
 catch(_){showToast('暂时无法核对云端记录');}
 finally{buttonElement.disabled=false;buttonElement.textContent='重新检查';}
}
function family(d){
 const profile=`<div class="up-profile">${buddy(d)}<div><div class="up-profile-name"><h2>${e(d.kidName||'小岛主')}</h2>${button('编辑','profile','up-link','aria-label="编辑孩子姓名"')}</div><p>${e(d.kidMood||'一起把每一天，过成喜欢的样子。')}</p></div></div>`;
 const learning=familyRow('学习回顾','近期学习记录与日周月统计','report')+familyRow('奖励与积分管理',child?'自定义家庭奖励、兑现和加扣分':'家庭奖励、兑现和积分记录','reward');
 const extra=child
  ?familyRow('家庭云端数据',e(window.IslandSync?.getStatus?.()?.message||'同步状态尚未确认'),'cloud')
  :familyRow('家庭设置','切换视角、同步备份、家长账号','family-settings');
 return `<div class="up-eyebrow">陪伴，也有自己的节奏</div><h1>${child?'我的资料':'我们的家庭'}</h1>${profile}${learning}${extra}`;
}
function cloudPage(){
 const s=window.IslandSync?.getStatus?.()||{cloudRecord:'unknown',current:'unknown',message:'同步状态尚未确认'};
 const record=s.cloudRecord==='yes'?'有有效记录':s.cloudRecord==='no'?'暂无记录':'尚未确认';
 const current=s.current==='synced'?'已同步到当前数据':s.current==='pending'?'本机改动待上传':'尚未确认';
 return `<h1>家庭云端数据</h1><div class="up-project"><h2>${e(s.message)}</h2><dl class="up-data-stats"><dt>云端记录</dt><dd>${record}</dd><dt>当前数据</dt><dd>${current}</dd></dl></div>${button('重新检查同步','sync-now','up-secondary')}${s.current==='pending'?button('查看同步状态','sync-details','up-secondary'):''}${button('导出家庭备份','export','up-secondary')}`;
}
function modal(content,cls=''){const previous=document.getElementById('up-dialog');const opener=previous?previous._opener:document.activeElement;previous?.close();previous?.remove();const d=document.createElement('dialog');d._opener=opener;d.id='up-dialog';d.className='up-dialog '+cls;d.innerHTML=`<div class="up-dialog-header">${button('关闭','close','up-close','aria-label="关闭弹层"')}</div><div class="up-dialog-body">${content}</div>`;if(child){d.classList.add('island-dialog');const title=d.querySelector('.up-dialog-body h1');if(title){title.id='island-dialog-title';title.classList.add('island-dialog-title');d.querySelector('.up-dialog-header').prepend(title);d.setAttribute('aria-labelledby',title.id);}d.querySelector('.up-close').textContent='×';const surface=document.createElement('div');surface.className='island-dialog-surface';while(d.firstChild)surface.append(d.firstChild);surface.append(surface.querySelector('.up-close'));d.append(surface);}document.body.append(d);d.showModal();d.addEventListener('click',ev=>{if(ev.target===d)d.close();});d.addEventListener('close',()=>{d.remove();if(!document.getElementById('up-dialog')&&opener?.isConnected)opener.focus();});return d;}
function smallEventEditor(id=null){
 const item=id?data().events.find(x=>x.id===id):null;
 if(child&&item&&item.owner!=='child')return;
 const defaults={date:item?.date||ui.date,member:item?FamilySchedule.members(item)[0]:ui.familyMember||'all'};
 const recent=[...new Map([...data().events].reverse().map(x=>[x.title,x])).values()].slice(0,3);
 modal(`<h1>${item?'编辑安排':'记一件事'}</h1><form id="island-event-form"><div class="fs-date">${e(dateLabel(defaults.date))}</div><label class="fs-sr" for="fs-sentence">一句话记下安排</label><textarea id="fs-sentence" name="title" rows="2" maxlength="200" required placeholder="下午三点开心游泳，爸爸送">${e(item?.title||'')}</textarea><p class="fs-hint">一句话就能记下来</p><output id="fs-summary" aria-live="polite"></output><details class="fs-settings"><summary>更多设置 ›</summary><label>日期<input type="date" name="date" value="${attr(defaults.date)}" required></label><label>时间<input type="time" name="start" value="${attr(item?.start||'')}"></label><label>谁的安排<select name="member">${Object.entries(FamilySchedule.labels).map(([key,label])=>`<option value="${key}" ${key===defaults.member?'selected':''}>${label}</option>`).join('')}</select></label><label>出门携带<textarea name="items" rows="2" placeholder="水杯、泳帽">${e((item?.checklist||[]).map(x=>x.name).join('、'))}</textarea></label></details>${recent.length?`<div class="fs-recent"><h2>最近安排</h2><div>${recent.map((x,i)=>`<button type="button" data-recent="${i}">${e(x.title)}</button>`).join('')}</div></div>`:''}<p id="island-event-error" role="status"></p><button type="submit" class="up-primary fs-save">保存安排</button>${item?button('删除这项安排','small-event-delete','up-link',`data-id="${attr(id)}"`):''}</form>`,'family-schedule-dialog');
 const form=document.getElementById('island-event-form'),sentence=form.elements.title;let timeManual=!!item,memberManual=!!item,memberTouched=false;
 function current(){const parsed=FamilySchedule.parse(sentence.value,{date:form.elements.date.value,member:form.elements.member.value});if(timeManual)parsed.start=form.elements.start.value;if(memberManual)parsed.members=item&&!memberTouched?FamilySchedule.members(item):[form.elements.member.value];return parsed;}
 function update(){const v=current();form.querySelector('#fs-summary').textContent=(v.start||'时间未定')+' · '+v.members.map(x=>FamilySchedule.labels[x]).join(' · ');if(!timeManual)form.elements.start.value=v.start;}
 sentence.addEventListener('input',update);form.elements.start.addEventListener('input',()=>{timeManual=true;update()});form.elements.member.addEventListener('change',()=>{memberManual=true;memberTouched=true;update()});
 form.querySelectorAll('[data-recent]').forEach(b=>b.onclick=()=>{const v=recent[+b.dataset.recent];sentence.value=v.title;form.elements.start.value=v.start||'';timeManual=true;form.elements.items.value=(v.checklist||[]).map(x=>x.name).join('、');update();sentence.focus()});update();
 form.onsubmit=ev=>{ev.preventDefault();const v=current();if(!v.title.trim())return;const d=data(),old=id?d.events.find(x=>x.id===id):null;if(id&&(!old||(child&&old.owner!=='child')))return;const checklist=[...new Set(form.elements.items.value.split(/[、，,\n]/).map(x=>x.trim()).filter(Boolean))].map(name=>({name,done:old?.checklist?.find(x=>x.name===name)?.done||false}));const payload={...v,checklist};if(old)Object.assign(old,payload);else d.events.push({...payload,id:generateId(),owner:child?'child':'parent',done:false,createdAt:new Date().toISOString()});saveData(d);ui.date=v.date;document.getElementById('up-dialog').close();render();showToast('安排已经记好了');};
}
function confirmSmallEvent(id){const item=data().events.find(x=>x.id===id);if(!item||(child&&item.owner!=='child'))return;modal(`<h1>温馨提醒</h1><p class="island-dialog-question">确定删除这项安排？</p><p class="up-center">${e(item.title)}</p><div class="island-actions">${button('取消','small-event-edit','up-secondary',`data-id="${attr(id)}"`)}${button('确认删除','small-event-remove','up-danger',`data-id="${attr(id)}"`)}</div>`);}
function taskDetail(id){let d=data(),h=d.homework.find(x=>x.id===id);if(!h)return;ui.active=id;const r=d.demoGrowth.receipts['homework|'+id],b=companion(d);modal(`<div class="up-eyebrow">${e(h.subject)} · ${h.done?'已完成':h.pendingApproval?'已提交':'今日任务'}</div><h1>作业详情</h1><h2 class="island-task-title">${e(h.content)}</h2><div class="up-writing-buddy">${buddy(d)}<div><h2>${e(b.name)}陪你写作业</h2><p>${e(b.line)}</p>${child?button('更换陪写伙伴','mate-picker','up-link',`data-task="${attr(id)}"`):''}</div></div><dl class="up-data-stats"><dt>预计时间</dt><dd>${h.duration||20} 分钟</dd></dl>${attachmentsHtml(h.attachments)}${h.pendingApproval?(child?'<div class="up-notice">已经提交给家长，等爸爸妈妈看一看。</div>':`${button('确认完成','approve','up-primary',`data-id="${attr(id)}"`)}${button('请孩子再补充一下','revise','up-secondary',`data-id="${attr(id)}"`)}`):h.done?`${button('看看完成记录','receipt','up-primary',`data-id="${attr(id)}"`)}${button('撤销完成','undo','up-secondary',`data-id="${attr(id)}"`)}`:`${button(child?'我完成了':'协助标记完成','complete','up-primary',`data-id="${attr(id)}"`)}${!child?`<label class="up-review-toggle"><input type="checkbox" id="up-review-toggle" data-id="${attr(id)}" ${h.requireReview?'checked':''}>本任务需要家长确认</label>`:''}`}${!child?`${button('编辑作业','edit-task','up-secondary',`data-id="${attr(id)}"`)}${button('删除作业','delete-task','up-danger',`data-id="${attr(id)}"`)}`:''}`);}
function receiptActions(d){
 const progress=DemoCore.homeworkProgress(d);
 return button(progress.next?'继续下一个':'返回今天',progress.next?'continue-homework':'today','up-primary')+`<p class="up-center up-muted">${progress.waiting?'已经提交的作业，等待家长确认。':progress.complete?'今天的努力，已经好好记下了。':'一步一步来，按自己的节奏完成。'}</p>`;
}
function continueHomework(){const progress=DemoCore.homeworkProgress(data());navigate('today');if(progress.next)taskDetail(progress.next.id);else if(!progress.complete)showToast('作业已提交，等家长确认后再建设和布置。');}
function showReceipt(r,h){
 if(!r){modal(`<h1>这份努力已经留下了。</h1><p>这份任务的完成记录已保留。</p>${receiptActions(data())}`);return;}
 const d=data(),b=companion(d);
 const slogans=['坚持一点点，成长看得见。','认真做完一件事，就是进步。','今天的坚持，明天会发光。','一步一步来，你做到了！','每一次完成，都让小岛更美。'];
 const slogan=slogans[Math.floor(Math.random()*slogans.length)];
 modal(`<h1>我的完成时刻</h1><div class="up-celebrate">${buddy(d)}<span class="up-spark s1">✦</span><span class="up-spark s2">✧</span><span class="up-spark s3">${b.emoji==='🐶'?'♫':'✦'}</span></div><div class="up-eyebrow up-center up-receipt-slogan">${e(slogan)}</div><p class="up-center up-muted">${e(r.title||h?.content||'')}</p>${child?'':`<div class="island-current-mate"><b>作业积分 +${Number(r.points)||0}</b><small>已记录 · 当前余额 ${d.points} 积分</small></div>`}${receiptActions(d)}`,'up-success');
}
function legacy(view,keepStack=false){
 if(!keepStack){if(ui.legacy&&ui.legacy!==view)(ui.legacyStack||=[]).push(ui.legacy);else if(!ui.legacy)ui.legacyStack=[];}
 document.querySelectorAll('.up-legacy-back').forEach(x=>x.remove());ui.legacy=view;root.classList.remove('on');document.querySelectorAll('.view').forEach(v=>v.classList.remove('on'));
 const target=document.querySelector(`.view[data-view="${view}"]`);if(target)target.classList.add('on');
 if(child){if(view==='calendar'){renderChildMonth();renderChildCalendarDay();}if(view==='achieve')renderChildAchieve(data());if(view==='shop')renderShop(data());}
 else{if(view==='review')renderParentReview(data());if(view==='reward')renderParentReward(data());if(view==='settings')renderParentSettings(data());if(view==='classes')renderParentClasses(data());}
 const origin=ui.legacyStack?.length?ui.legacyStack[ui.legacyStack.length-1]:ui.route;
 const backName={today:'今天',plan:child?'计划':'安排',island:'我们的岛',family:'家庭',reward:'奖励与积分管理',review:'确认完成',classes:'固定课表'}[origin]||'上一页';
 const up=document.createElement('div');up.className='up-legacy-back';up.append(Object.assign(document.createElement('button'),{textContent:'‹ 返回'+backName,onclick:()=>ui.legacyStack?.length?legacy(ui.legacyStack.pop(),true):navigate(ui.route)}));target?.prepend(up);paintChrome();window.scrollTo({top:0,behavior:'instant'});
}
function paintChrome(d=data()){if(!ready)return;let route=ui.route;header.querySelector('.up-header-points').textContent=(ISLAND_PREVIEW?'预览 · ':'')+d.points+' 积分';nav.innerHTML=(child?[['today','今日任务','clipboard'],['plan','小岛日程','calendar'],['island','我的小岛','house']]:[['today','今天','clipboard'],['plan','安排','backpack'],['family','家庭','house']]).map(([r,n,im])=>button((child?`<span class="tf-tab-art tf-library-tab" style="--tf-cell:${im==='clipboard'?1:im==='calendar'?2:0}" aria-hidden="true"></span>`:image(im))+`<span>${n}</span>`,r,(child?'up-nav-item tf-image-tab tf-nav-'+r:'up-nav-item'),`aria-label="${n}" aria-current="${r===route||r==='family'&&route==='family-settings'||r==='today'&&route==='journal'||r==='island'&&['mates','room'].includes(route)?'page':'false'}"`)).join('');}
function topRoutes(){return child?['today','plan','island']:['today','plan','family'];}
function backLink(){const route=ui.subpageOrigin||(child?'island':'family'),name={today:'今天',plan:child?'计划':'安排',island:'我们的岛',family:'家庭'}[route]||'上一页';return button('‹ 返回'+name,'back','up-page-back',`aria-label="返回${name}"`);}
function render(){if(!ready)return;const d=data();if(!DemoCore.homeworkProgress(d).complete)ui.roomEdit=false;paintChrome(d);if(ui.legacy)return;document.querySelectorAll('.view').forEach(v=>v.classList.remove('on'));root.classList.add('on');const pages={today,plan,recurring,island,mates,room,family,'family-settings':parentFamilySettings,journal,report,cloud:cloudPage};root.dataset.route=ui.route;root.innerHTML=(topRoutes().includes(ui.route)?'':backLink())+(pages[ui.route]||today)(d);}
function navigate(route){document.getElementById('up-dialog')?.close();if(topRoutes().includes(route))ui.subpageOrigin=null;else if(topRoutes().includes(ui.route))ui.subpageOrigin=ui.route;ui.legacy=null;ui.legacyStack=[];ui.route=route;if(route==='today')ui.date=todayStr();render();window.scrollTo({top:0,behavior:'instant'});}
function after(){if(!ready)return;try{if(!child)renderParent();}catch(err){console.warn(err);}if(ui.legacy){const old=ui.legacy;document.querySelectorAll('.up-legacy-back').forEach(x=>x.remove());legacy(old,true);}else render();}
// Keep exported editing and reporting functions, replacing only settlement and navigation.
completeHomework=function(id){const d=data(),h=d.homework.find(x=>x.id===id);if(!h||h.done)return;if(child&&h.requireReview){if(!h.pendingApproval){h.pendingApproval=true;saveData(d);}after();taskDetail(id);return;}const wasPending=h.pendingApproval;const r=DemoCore.finish(d,id);if(!child&&wasPending)h.rewardUnseen=true;saveData(d);after();showReceipt(r,h);};
undoHomework=function(id){const d=data();if(DemoCore.undo(d,id)){saveData(d);after();showToast('已撤销完成，原来的成长记录仍会保留。');}};
checkinClass=function(){showToast('课程只作时间与携带提醒，无需打卡。');return false;};
refreshAfterChange=after;
const originalRedeem=doRedeem;
doRedeem=function(id){const d=data(),i=(d.rewardItems||[]).find(x=>x.id===id);if(!i||i.active===false)return;if(i.type==='mate'&&(d.rewardsUnlocked||[]).includes(i.emoji)){showToast('这个伙伴已经拥有了');return;}if(!i.repeatable&&(d.redemptions||[]).some(r=>r.itemId===id)){showToast('这个奖励已经兑换过了');return;}originalRedeem(id);if(i.type==='mate'&&data().rewardsUnlocked.includes(i.emoji)){showToast(i.name+'已经上岛，可以请它来陪你了。');if(ui.redeemFromPicker){ui.redeemFromPicker=false;matePicker(ui.mateReturnTask);}}};
const originalRedeemPrompt=redeemReward;
redeemReward=function(id){originalRedeemPrompt(id);const item=data().rewardItems.find(x=>x.id===id),c=cast[item?.emoji],host=document.querySelector('#confirm-sheet .confirm-emo');if(item?.type==='mate'&&c&&host)host.innerHTML=`<img src="${c[3]}" alt="${e(item.name)}">`;};
const originalSettings=renderParentSettings;
renderParentSettings=function(d){originalSettings(d);const s=window.IslandSync?.getStatus?.()||{cloudRecord:'unknown',current:'unknown'};const record=s.cloudRecord==='yes'?'云端有记录':s.cloudRecord==='no'?'云端暂无记录':'云端记录待确认';const current=s.current==='synced'?'当前数据已同步':s.current==='pending'?'本机改动待上传':'当前数据未确认';setText('set-sync-state',record+' · '+current);};
cleanDoneHomework=function(){const d=data(),cut=Date.now()-30*86400000,old=d.homework.filter(h=>h.done&&h.completedAt&&new Date(h.completedAt).getTime()<cut);if(!old.length){showToast('暂时没有需要归档的旧记录');return;}let ids=new Set(old.map(x=>x.id));d.demoGrowth.archives.push(...old.filter(h=>!d.demoGrowth.archives.some(x=>x.id===h.id)));d.homework=d.homework.filter(h=>!ids.has(h.id));saveData(d);after();showToast('旧记录已归档，积分、伙伴和收藏保留。');};
window.openMatePicker=function(event){event?.stopPropagation();if(ready)matePicker();};
gotoChildView=function(view){if(!ready)return;if(view==='home')navigate('today');else if(view==='calendar')navigate('plan');else if(view==='mates')navigate('mates');else if(view==='report')navigate('report');else legacy(view);};
gotoParentView=function(view){if(!ready)return;if(view==='home')navigate('today');else if(view==='settings')navigate('family');else if(view==='classes')legacy('classes');else if(view==='report')navigate('report');else legacy(view);};
window.addEventListener('storage',ev=>{if(ev.key===DEMO_KEY){generateRecurringTasks();after();}});
document.addEventListener('click',ev=>{const b=ev.target.closest('[data-up]');if(!b)return;const a=b.dataset.up,id=b.dataset.id;
 // Navigating and closing dialogs must not synchronously parse an attachment-heavy family snapshot twice.
 if(a==='mate-tab'){childMatePicker(ui.mateReturnTask,b.dataset.tab);return;}
 if(a==='mate-picker'){matePicker(b.dataset.task||null);return;}
 if(a==='close'){document.getElementById('up-dialog')?.close();return;}
 if(['today','plan','island','mates','room','family','journal','report','cloud'].includes(a)){navigate(a);return;}
 if(a==='plan-range'){ui.range=b.dataset.range==='month'?'month':'day';render();return;}if(a==='day'){ui.date=b.dataset.date;render();return;}if(a==='reset-day'){ui.date=todayStr();render();return;}if(a==='range'){ui.range=ui.range==='week'?'month':'week';render();return;}if(a==='filter'){ui.planType=b.dataset.filter;render();return;}
 if(a==='prev'||a==='next'){let x=new Date(ui.date+'T12:00:00');if(ui.range==='month')x.setMonth(x.getMonth()+(a==='next'?1:-1),1);else x.setDate(x.getDate()+(a==='next'?1:-1)*7);ui.date=dateStr(x);render();return;}
 const d=data();
 if(a==='family-filter'){ui.familyMember=b.dataset.member;render();return;}
 if(a==='small-event-edit'){smallEventEditor(id);return;}
 if(a==='small-event-delete'){confirmSmallEvent(id);return;}
 if(a==='small-event-remove'){const item=d.events.find(x=>x.id===id);if(!item||(child&&item.owner!=='child'))return;d.events=d.events.filter(x=>x.id!==id);saveData(d);document.getElementById('up-dialog').close();render();showToast('安排已删除');return;}
 if(child&&['add-menu','new-event','edit-event'].includes(a)){smallEventEditor(a==='edit-event'?id:null);return;}
 if(child&&a==='class'){const it=dayItems(d).find(x=>x.kind==='class'&&x.id===id);if(!it)return;const c=IslandReminders.details(it);modal(`<h1>课程与准备</h1><div class="island-course-hero">${todayIcon('course')}<h2>${e(c.name)}</h2><p>${e(c.start||'时间待定')}</p></div><div class="island-packing">${c.bring.map(name=>`<div><img src="assets/hd/ui/${({'泳衣':'item-swimsuit','泳帽':'item-swim-cap','水杯':'item-bottle','水壶':'item-bottle','绘本':'item-textbook','画笔':'item-markers'})[name]||'backpack'}.png" alt=""><b>${e(name)}</b></div>`).join('')||'<p>没有额外的携带物品。</p>'}</div>${button('知道了','close','up-primary')}${button('查看全部日程 ›','course-schedule','up-link')}`);return;}
 if(a==='course-schedule'){ui.familyMember='all';ui.planType='all';ui.range='day';navigate('plan');return;}
 if(a==='all-tasks'&&child){
   // “查看全部” belongs to the schedule tab, not an expanded modal on Today.
   ui.date=todayStr();
   ui.range='day';
   ui.familyMember='all';
   ui.planType='all';
   navigate('plan');
   return;
 }
 if(a==='all-tasks'){modal(`<h1>全部任务</h1>${dayItems(d,todayStr()).filter(x=>!child||FamilySchedule.visible(x,'child')).map(row).join('')}`);return;}
 if(a==='explore'){navigate('island');ui.project=b.dataset.project;render();return;}

 if(a==='continue-homework'){continueHomework();return;}
 if(child&&['build','room-edit','room-slot','room-action','room-zone','remove','item'].includes(a)&&!DemoCore.homeworkProgress(d).complete){ui.roomEdit=false;showToast('先完成今日作业，再建设小岛或布置房间。');continueHomework();return;}
 if(a==='journal-edit'){journalEditor(b.dataset.date||todayStr());return;}
 if(a==='today-mood'){const day=todayStr(),entry=d.journalEntries.find(x=>x.date===day);journalEditor(day,{day,mood:b.dataset.mood,text:entry?.text||''});return;}
 if(a==='journal-mood'){const draft=ui.journalDraft;if(!draft)return;draft.text=document.getElementById('up-journal-text').value;draft.mood=draft.mood===b.dataset.mood?'':b.dataset.mood;journalEditor(draft.day,draft);return;}
 if(a==='journal-save'){const draft=ui.journalDraft;if(!draft)return;draft.text=document.getElementById('up-journal-text').value;try{DemoCore.saveJournal(d,{day:draft.day,mood:draft.mood,text:draft.text});saveData(d);ui.journalDraft=null;document.getElementById('up-dialog')?.close();render();showToast('这段小记录，已经好好保存了。');}catch(err){document.getElementById('up-journal-error').textContent=err.message;}return;}
 if(a==='family-settings'&&!child){navigate('family-settings');return;}
 if(a==='back'){navigate(ui.subpageOrigin||(child?'island':'family'));return;}

 if(['achieve','shop','reward','classes','review'].includes(a)){document.getElementById('up-dialog')?.close();legacy(a);return;}

 if(a==='task'){taskDetail(id);return;}
 if(a==='complete'||a==='approve'){completeHomework(id);return;}
 if(a==='revise'){let h=d.homework.find(x=>x.id===id);if(h){h.pendingApproval=false;saveData(d);after();taskDetail(id);}return;}
 if(a==='undo'){undoHomework(id);document.getElementById('up-dialog')?.close();return;}
 if(a==='receipt'){let h=d.homework.find(x=>x.id===id);if(h){h.rewardUnseen=false;saveData(d);showReceipt(d.demoGrowth.receipts['homework|'+id],h);}return;}
 if(a==='class'){const c=d.classes.find(x=>x.id===id);if(c){modal(`<div class="up-eyebrow">课程与准备</div><h1>${e(c.name)}</h1><div id="up-course-content"></div>${!child?button('编辑课程','edit-class','up-secondary',`data-id="${attr(id)}"`):''}`);const it=dayItems(d).find(x=>x.kind==='class'&&x.id===id)||{cls:c,date:ui.date,checkin:classCheckin(d,id,ui.date),done:!!classCheckin(d,id,ui.date)?.done};document.getElementById('up-course-content').innerHTML=renderTlClass({...it,date:ui.date},mode);}return;}
 if(a==='event'){const v=d.events.find(x=>x.id===id);if(v){modal(`<div class="up-eyebrow">${termLesson(v)?'学期课程':v.owner==='child'?'自己安排的':'家长安排'}</div><h1>${e(v.title)}</h1><div id="up-event-content"></div>${(!child||v.owner==='child'?button('编辑日程','edit-event','up-secondary',`data-id="${attr(id)}"`):'')}`);document.getElementById('up-event-content').innerHTML=renderTlEvent({ev:v,date:v.date,done:v.done},mode);}return;}
 if(a==='parent-signout'){exitParent(b);return;}
 if(a==='sync-details'){window.IslandSync?.openPanel?.();return;}
 if(a==='sync-now'){window.IslandSync?.pull?.().catch(()=>showToast('云端暂时不可用，请稍后重试'));return;}
 if(a==='save-kid-name'){const name=(document.getElementById('up-kid-name')?.value||'').trim();if(!name){showToast('请填写孩子姓名');return;}d.kidName=name.slice(0,12);saveData(d);document.getElementById('up-dialog')?.close();after();showToast('孩子姓名已更新');return;}if(['publish','ocr','edit-task','delete-task','edit-class','edit-event','profile'].includes(a)){document.getElementById('up-dialog')?.close();if(a==='publish'||a==='ocr')openPublishSheet(a==='ocr'?'ocr':'manual');if(a==='edit-task')openHomeworkEditor(id);if(a==='delete-task')deleteHomework(id);if(a==='edit-class')openClassEditor(id);if(a==='edit-event')openEventEditor(id);if(a==='profile'){if(child)openMeEditor();else openKidNameEditor(d);return;}return;}
  if(a==='add-class-event'){modal(`<div class="up-eyebrow">安排生活与学习</div><h1>添加课程或日程</h1><p class="up-muted">每周重复的课程和临时安排，都会出现在孩子的计划里。</p>${button('＋ 每周固定课程','new-class','up-primary')}${button('＋ 一次性日程','new-event','up-secondary')}`);return;}
  if(a==='add-menu'){if(child){openEventEditor(null);$('ev-datetime').value=ui.date+'T17:30';}else modal(`<h1>想安排什么？</h1>${button('发布作业','publish','up-primary')}${button('每周固定课程','new-class','up-secondary')}${button('一次性自由日程','new-event','up-secondary')}${button('截图或文字录入','ocr','up-link')}`);return;}
 if(a==='new-class'||a==='new-event'){document.getElementById('up-dialog')?.close();if(a==='new-class')openClassEditor(null);else{openEventEditor(null);$('ev-datetime').value=ui.date+'T17:30';}return;}
 if(a==='recurring'){navigate('recurring');return;}
 if(a==='recur-edit'){openRecurEditor(id);return;}
 if(a==='recur-toggle'){toggleRecurTemplate(id);return;}
 if(a==='recur-delete'){deleteRecurTemplate(id);return;}

 if(a==='project'){ui.project=b.dataset.project;render();return;}if(a==='next-project'){ui.project=nextProject(d)?.id||'garden';render();return;}
 if(a==='build'){const p=nextProject(d);if(!p||p.id!==b.dataset.project||d.demoGrowth.construction<p.cost)return;d.demoGrowth.construction-=p.cost;d.demoGrowth.buildings.push(p.id);saveData(d);render();modal(`<div class="up-build-celebrate">${image('sprout')}</div><h1 class="up-center">${e(p.name)}，建好了！</h1><p class="up-muted up-center">每一份努力，都让小岛多了一点变化。</p><div class="up-build-preview">${scene(d)}</div>${button('回到我们的岛','island','up-primary')}`);return;}
 if(a==='choose-mate'){
   const historical=(d.rewardItems||[]).find(x=>x.id===id);
   const m=DemoCore.companions.find(x=>x.id===id||x.emoji===historical?.emoji);
   if(m){
     // A first meeting never changes points, building progress or reward history.
     if(!isMateOwned(d,m)){
       d.rewardsUnlocked=Array.isArray(d.rewardsUnlocked)?d.rewardsUnlocked:[];
       d.rewardsUnlocked.push(m.emoji);saveData(d);
     } else if(!d.rewardsUnlocked.includes(m.emoji)){
       // Keep legacy alias and add the canonical emoji for selection.
       d.rewardsUnlocked.push(m.emoji);saveData(d);
     }
     const task=ui.mateReturnTask;pickMate(m.emoji,m.name);
     if(b.dataset.picker){if(task)taskDetail(task);else{document.getElementById('up-dialog')?.close();render();}}else render();
   }
   return;
 }
 if(a==='redeem'){ui.redeemFromPicker=!!b.dataset.picker;document.getElementById('up-dialog')?.close();redeemReward(id);return;}
 if(a==='room-edit'){ui.roomEdit=!ui.roomEdit;ui.roomFrom=null;ui.roomAction='place';render();return;}
 if(a==='room-zone'){ui.roomZone=b.dataset.zone;render();return;}
 if(a==='room-action'){ui.roomAction=b.dataset.action;ui.roomFrom=null;render();return;}
 if(a==='item'){ui.selectedItem=b.dataset.item;ui.roomAction='place';ui.roomFrom=null;render();return;}
 if(a==='room-slot'){if(!ui.roomEdit)return;const slot=b.dataset.slot;let result;if(ui.roomAction==='move'){if(!ui.roomFrom){if(!d.demoGrowth.room[slot]){showToast('先选择一件已经摆好的收藏。');return;}ui.roomFrom=slot;render();return;}result=DemoCore.editRoom(d,'move',slot,ui.roomFrom);ui.roomFrom=null;}else result=DemoCore.editRoom(d,ui.roomAction==='remove'?'remove':'place',slot,ui.selectedItem);if(result.ok){saveData(d);render();}showToast(result.message);return;}
 if(a==='fulfill'){fulfillRedemption(id);after();return;}if(a==='export'){exportData();return;}if(a==='archive'){cleanDoneHomework();return;}

});
document.addEventListener('input',ev=>{if(ev.target.id==='up-journal-text'){ui.journalDraft.text=ev.target.value;document.getElementById('up-journal-count').textContent=ev.target.value.length;document.getElementById('up-journal-error').textContent='';}});
window.addEventListener('island-sync-state',()=>{if(!ready)return;if(ui.route==='family-settings'&&!ui.legacy)updateFamilySync();if(ui.route==='family'&&child&&!ui.legacy)render();if(ui.route==='cloud'&&!ui.legacy)render();if(ui.legacy==='settings'&&!child)renderParentSettings(data());});
window.addEventListener('island-family-data-updated',()=>{if(!ready)return;if(ui.legacy)legacy(ui.legacy,true);else render();});
document.addEventListener('change',ev=>{if(ev.target.id==='up-review-toggle'){const d=data(),h=d.homework.find(x=>x.id===ev.target.dataset.id);if(h){h.requireReview=ev.target.checked;saveData(d);}}});
document.addEventListener('DOMContentLoaded',()=>{
document.querySelector('.topbar').hidden=true;document.querySelector('.sky')?.remove();const phone=document.querySelector('.phone');header=document.createElement('header');header.className='up-chrome';header.innerHTML=`<a class="up-brand" href="index.html"><img src="assets/brand/kaixin-logo-final.webp" alt="开心岛"></a><span class="up-header-points"></span><a class="up-mode-switch" href="${child?'parent':'child'}.html?v=20261019r" aria-label="切换到${child?'家长':'孩子'}端">${child?'家长端':'孩子端'} ↗</a>`;phone.prepend(header);
root=document.createElement('section');root.id='upgrade-root';root.className='view on up-main';root.dataset.view='upgrade';document.querySelector('.stage').prepend(root);

if(ISLAND_PREVIEW){header.querySelector('.up-brand').href='child.html?preview=1';header.querySelector('.up-mode-switch').href=(child?'parent':'child')+'.html?preview=1';}
nav=document.createElement('nav');nav.className='up-nav';nav.setAttribute('aria-label','主要页面');document.querySelector('.tabbar').replaceWith(nav);ready=true;
const view=new URLSearchParams(location.search).get('view');if(view==='report'){ui.route=child?'island':'family';navigate('report');}else if(view==='settings')navigate('family');else if(view&&['shop','achieve','review','reward','classes'].includes(view)){ui.route=child?'island':'family';legacy(view);}else if(view==='calendar')navigate('plan');else if(view==='mates'){ui.route='island';navigate('mates');}else if(view==='publish'){navigate('today');openPublishSheet('manual');}else navigate('today');
requestAnimationFrame(()=>window.dispatchEvent(new Event('island-ready')));
const warmDialogs=()=>['panel','plaque','button-primary'].forEach(name=>{const img=new Image();img.src='assets/hd/dialogs-v3/'+name+'.webp';});
if(window.requestIdleCallback)requestIdleCallback(warmDialogs,{timeout:2000});else setTimeout(warmDialogs,1000);
});
})();

