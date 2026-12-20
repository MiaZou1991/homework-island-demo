/* Exercise the real production client against an isolated in-memory RPC fixture.
   No live household identity, browser credential or Supabase writes. */
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '../dist');
for (const name of ['cloud-sync.js','family-access.js','realtime-signal.js'])
  assert.equal(fs.existsSync(path.join(root,name)), false);
const production = fs.readFileSync(path.join(root,'production-sync.js'),'utf8');
assert.doesNotMatch(production,/family_load|family_save|kaixin_sync_signal|schedulePush|getCode/);
const url='http://127.0.0.1:8189/';
(async()=>{
 const browser=await chromium.launch(process.env.CHROME_PATH ? {executablePath:process.env.CHROME_PATH} : {channel:'chrome'});
 try {
  for (const width of [1280,390]) {
   const context=await browser.newContext({viewport:{width,height:900},serviceWorkers:'block'});
   await context.route('https://**',r=>r.abort());
   let remote={revision:8,payload:{homework:[],events:[],points:37,materials:{wood:3},rewardsUnlocked:['🐻'],customUnknown:{keep:1},demoGrowth:{version:1,construction:13,buildings:[],room:{},receipts:{},archives:[],pointDebt:0}}};
   let unavailable=false, writes=0;
   await context.exposeFunction('fixture', (name,args)=>{
    assert.ok(['kaixin_production_load','kaixin_production_save'].includes(name),name);
    if(unavailable)return {error:{code:'timeout'}};
    if(name.endsWith('_save')){
     if(args.p_expected_revision!==remote.revision)return {data:{ok:false,error:'conflict'}};
     remote={revision:remote.revision+1,payload:structuredClone(args.p_payload)};writes++;
    }
    return {data:{...remote,ok:true,role:'parent'}};
   });
   await context.addInitScript(()=>{
    window.supabase={createClient:()=>({auth:{getUser:async()=>({data:{user:{id:'isolated-fixture'}}}),onAuthStateChange(){}},rpc:window.fixture})};
    // Simulates the existing persisted auth session, without any usable credentials.
    localStorage.setItem('kaixin-production-session-parent',JSON.stringify({user:{id:'isolated-fixture'},refresh_token:'fixture-only'}));
   });
   const page=await context.newPage();page.setDefaultTimeout(8000);
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto(url+'parent.html');
   await page.waitForFunction(()=>window.IslandSync?.getStatus().current==='synced');
   assert.equal(await page.evaluate(()=>getData().points),37);
   await page.locator('.up-nav [data-up="family"]').click();
   await page.locator('[data-up="family-settings"]').click();
   await page.getByRole('heading',{name:'家庭设置'}).waitFor();
   assert.equal(await page.locator('[data-up="family-code"]').count(),0);
   assert.equal(await page.getByText('家庭码',{exact:false}).count(),0);
   await page.locator('[data-up="sync-now"]').click();
   await page.waitForFunction(()=>IslandSync.getStatus().current==='synced');
   await page.goto(url+"child.html");
   await page.waitForFunction(()=>IslandSync.getStatus().current==="synced");
   // Test a genuine offline event and persistent draft. The real client queues it.
   await context.setOffline(true);
   await page.waitForFunction(()=>!navigator.onLine);
   await page.locator('.up-nav [data-up="plan"]').click();
   await page.locator('[data-up="add-menu"]').click();
   await page.locator('#fs-sentence').fill('下午三点读书');
   await page.locator('#island-event-form button[type="submit"]').click();
   await page.waitForFunction(()=>IslandSync.getStatus().hasPending);
   assert.equal(writes,0);
   assert.equal(await page.evaluate(()=>getData().events.length),1);
   unavailable=true;
   await context.setOffline(false);
   await page.reload();
   await page.waitForFunction(()=>IslandSync.getStatus().hasPending);
   assert.equal(await page.evaluate(()=>getData().events.length),1);
   unavailable=false;
   await page.evaluate(()=>IslandSync.pull());
   await page.waitForFunction(()=>IslandSync.getStatus().current==='synced');
   assert.equal(writes,1);
   assert.equal(remote.payload.events.length,1);
   assert.equal(remote.payload.points,37);
   assert.deepEqual(remote.payload.customUnknown,{keep:1});
   assert.equal(remote.payload.materials.wood,3);
   // Child/parent switch uses the existing authorized session and arithmetic gate.
   await page.goto(url+'child.html');
   await page.waitForFunction(()=>IslandSync.getStatus().current==='synced');
   assert.equal(await page.locator('.up-nav [data-up]').count(),3);
   await page.locator('.up-nav [data-up="plan"]').click();
   await page.getByRole('heading',{name:'小岛日程'}).waitFor();
   await page.goto(url+'parent.html');
   const gate=page.getByRole('dialog').filter({hasText:'进入家长端'});
   await gate.waitFor();
   const equation=await gate.locator('label').innerText();
   const [,a,b]=equation.match(/(\d+)\s*\+\s*(\d+)/);
   await gate.locator('input').fill(String(Number(a)+Number(b)));
   await gate.getByRole('button',{name:'进入家长端'}).click();
   await page.waitForFunction(()=>IslandSync.getStatus().current==='synced');
   assert.equal(await page.evaluate(()=>getData().events.length),1);
   assert.equal(writes,1,'reload and switch must not duplicate upload');
   assert.deepEqual(errors,[]);
   console.log('PASS',width,'family settings, offline event, reload, reconnect, role switch, growth preserved');
   await context.close();
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
