// Exercise the optimized release and then the real Pages URL, never a family account.
const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const live = process.argv.includes('--live');
const base = live ? 'https://miazou1991.github.io/homework-island-demo/' : 'http://127.0.0.1:8190/';
const build = name => fs.readFileSync('build/pages/'+name);
const wait = ms => new Promise(resolve=>setTimeout(resolve,ms));
const version = /journal\.css\?v=([\d-]+)/.exec(build('child.html').toString())[1];
async function verifyFiles(browser) {
 const api = await browser.newContext({serviceWorkers:'block'});
 try {
  for (const name of ['child.html','parent.html','manifest.json','upgrade.js','app.js','journal.css','island-sw.js','our-island.html','our-island.css']) {
   const path = name + (/\.(js|css)$/.test(name) && name!=='island-sw.js' ? '?v='+version : '');
   const expected = build(name);
   const deadline = Date.now()+(live?150000:10000);
   while (true) {
    const r=await api.request.get(base+path,{headers:{'Cache-Control':'no-cache'},timeout:20000});
    if(r.ok() && expected.equals(await r.body()))break;
    if(Date.now()>=deadline)throw Error('Release mismatch '+path+' status '+r.status());
    await wait(5000);
   }
   console.log('MATCH',base+path);
  }
 } finally {await api.close()}
}
async function check(browser,width,height){
 const mobile=width<600;
 const ctx=await browser.newContext({viewport:{width,height},isMobile:mobile,hasTouch:mobile,timezoneId:'Asia/Shanghai',serviceWorkers:'block'});
 try{
  const errors=[];
  await ctx.route('**/*',route=>{
   const request=route.request();
   if(request.url().startsWith(base)&&request.method()==='GET')return route.continue();
   errors.push(request.method()+' '+new URL(request.url()).origin);
   return route.abort();
  });
  const page=await ctx.newPage();
  page.setDefaultTimeout(15000);
  page.on('pageerror',e=>errors.push(e.message));
  const l=s=>page.locator(s),press=s=>mobile?l(s).tap():l(s).click();
  if(width===390||!mobile){
   await page.goto(base);
   for(const entry of ['child','parent']){
    await page.goto(base+entry+'.html');
    await l('dialog[open] form input[type=password]').waitFor();
    assert.equal(await l('dialog[open] form input[type=email]').count(),1);
    console.log('PASS signed-out entry',entry,width);
   }
  }
  // Preview mode is isolated by the app and uses the deployed child renderer.
  await page.goto(base+'child.html?preview=1&design=original');
  await l('#island-loader').waitFor({state:'detached'});
  assert.equal(await l('.journal-row').count(),3);
  assert.equal(await l('#journal [data-up=all-tasks]').count(),0);
  await page.evaluate(()=>{
   if(!ISLAND_REFERENCE_PREVIEW || window.IslandSync)throw Error('Expected isolated preview');
   const d=getData();
   const sample=d.homework.find(h=>!h.done);
   for(let i=4;i<=10;i++)d.homework.push({...sample,id:'review_'+i,content:'练习第 '+i+' 页'});
   saveData(d);
  });
  await page.reload();
  await l('#island-loader').waitFor({state:'detached'});
  await page.evaluate(()=>document.fonts.ready);
  const home='.up-nav [data-up=today]',plan='.up-nav [data-up=plan]',all='#journal [data-up=all-tasks]';
  const progress=()=>l('.journal-count').innerText();
  assert.match(await progress(),/2\s*\/\s*10/);
  assert.equal(await l('.journal-row').count(),3);
  async function shot(name){
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   await page.screenshot({path:'/tmp/journal-pages-'+width+'-'+name+'.png'});
  }
  await shot('home');
  await press(plan);await press('[data-member=dad]');await press('[data-up=plan-range]');
  await press(home);await press(all);
  assert.equal(await l(plan).getAttribute('aria-current'),'page');
  assert.equal(await l('.cp-calendar .cp-day[aria-current=date][aria-pressed=true]').count(),1);
  assert.equal(await l('[data-member=all]').getAttribute('aria-pressed'),'true');
  assert.equal(await l('.cp-item[data-up=task]').count(),10);
  await shot('plan');
  const item='.cp-item[data-id=review_4]';
  await press(item);await press('#up-dialog [data-up=complete]');await press('#up-dialog .up-close');
  await press(home);assert.match(await progress(),/3\s*\/\s*10/);
  await press(all);await press(item);await press('#up-dialog [data-up=undo]');
  await press(home);assert.match(await progress(),/2\s*\/\s*10/);
  await press('.up-nav [data-up=island]');
  const world=page.frameLocator('#upgrade-root iframe');
  await world.locator('#world').waitFor();
  await world.locator('#loading').waitFor({state:'hidden'});
  assert.equal(await world.locator('header h1').innerText(),'我的小岛');
  const map=world.locator('#mapToggle');
  if(mobile)await map.tap();else await map.click();
  await world.getByRole('button',{name:'继续漫步'}).waitFor();
  await press(home);await l('#journal').waitFor();
  assert.deepEqual(errors,[]);
  console.log('PASS',base,width,'3/10, Today to Schedule, filter reset, completion/undo, island map; isolated GET only');
 } finally {await ctx.close()}
}
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try{
  await verifyFiles(browser);
  if(!live)await require('./entry-cleanup.cjs')(browser);
  await require('./planner.cjs')(browser,base,true);
  for(const [width,height] of [[390,844],[320,640],[375,812],[430,932],[1280,900]])await check(browser,width,height);
 } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
