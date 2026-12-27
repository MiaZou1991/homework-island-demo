// The only records exercised here are fixtures in a fresh isolated preview.
const assert = require('node:assert/strict');
module.exports = async function checkPlanner(browser,base,packed) {
 const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,timezoneId:'Asia/Shanghai',serviceWorkers:'block'});
 try {
  const errors=[];
  await ctx.route('**/*',r=>{
   const req=r.request();
   if(req.method()==='GET'&&req.url().startsWith(base))return r.continue();
   errors.push('unexpected request '+req.method());return r.abort();
  });
  const p=await ctx.newPage();
  p.setDefaultTimeout(12000);
  p.on('pageerror',err=>errors.push(err.message));
  const l=s=>p.locator(s),tap=s=>l(s).tap();
  const load=async entry=>{
   await p.goto(base+entry+'.html?preview=1&design=original');
   await l('#island-loader').waitFor({state:'detached'});
   assert.ok(await p.evaluate(()=>ISLAND_REFERENCE_PREVIEW&&!window.IslandSync));
  };
  async function review(name) {
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),name);
   if(packed)return;
   await p.evaluate(()=>document.fonts.ready);
   const jpg=await p.screenshot({type:'jpeg',quality:77,scale:'css',animations:'disabled'});
   for(const part of jpg.toString('base64').match(/.{1,4096}/g))console.log('planner-'+name+' '+part);
  }
  await p.clock.setFixedTime(new Date('2026-12-28T07:30:00+08:00'));
  const cdp=await ctx.newCDPSession(p);
  await cdp.send('Emulation.setSafeAreaInsetsOverride',{insets:{top:59,bottom:34,left:0,right:0}});
  await load('child');
  await p.evaluate(()=>{
   const d=getData();d.homework=[];d.classes=[];d.events=[];saveData(d);
  });
  await load('child');
  assert.equal(await l('#journal .tf-reminder').count(),0);
  assert.ok((await l('#journal .tf-top').boundingBox()).y>=59);
  assert.equal(await l('meta[name=theme-color]').getAttribute('content'),'#4cace1');
  await review('rest');
  const start=Date.now();
  await tap('.journal-quick[data-up=mate-picker]');
  await l('.island-mate-grid').waitFor();
  const portraits=await l('.island-mate-tile img').evaluateAll(imgs=>Promise.all(imgs.map(async i=>{
   await i.decode();return {embedded:i.src.startsWith('data:image/webp;base64,'),ok:i.naturalWidth>0&&i.getBoundingClientRect().width>0};
  })));
  assert.equal(portraits.length,17);
  assert.ok(portraits.every(i=>i.ok&&(!packed||i.embedded)));
  console.log('PASS all portraits decoded',Date.now()-start,'ms including tap, embedded:',packed);
  await review('mates');
  await tap('#up-dialog .up-close');
  await p.evaluate(()=>{
   const d=getData(),date=todayStr();
   d.events=['科学','英语','阅读','美术','音乐','数学','体育'].map((title,i)=>{
    const start=String(8+i).padStart(2,'0')+':10';
    return {title,date,start,end:start.slice(0,2)+':50',id:'term1-'+date+'-'+start+'-'+i,owner:'child',checklist:[]};
   });
   d.events.push({title:'散步',start:'17:30',date,id:'walk',owner:'parent',members:['all'],checklist:[]});
   saveData(d);
  });
  await load('child');
  assert.match(await l('.journal-course-copy').innerText(),/科学/);
  await tap('#journal .tf-reminder');await l('#up-event-content').waitFor();await tap('#up-dialog .up-close');
  await tap('.up-nav [data-up=plan]');
  assert.ok((await l('.cp-title').boundingBox()).y>=59);
  assert.equal(await l('.cp-day:not(.outside)').count(),7);
  assert.equal(await l('.cp-item').count(),8);
  assert.match(await l('.cp-date-nav').innerText(),/1月3日/);
  const sand=await l('.phone>.up-nav').evaluate(n=>getComputedStyle(n,'::before').backgroundPosition);
  assert.ok(sand.includes('-32px'),'Sand must protect icons from scrolling text: '+sand);
  await review('week');
  await cdp.send('Emulation.setSafeAreaInsetsOverride',{insets:{top:0,bottom:0,left:0,right:0}});
  await p.setViewportSize({width:320,height:651});
  await review('compact');
  await p.setViewportSize({width:390,height:844});
  await cdp.send('Emulation.setSafeAreaInsetsOverride',{insets:{top:59,bottom:34,left:0,right:0}});
  await tap('.cp-day[data-date="2027-01-01"]');
  assert.equal(await l('.cp-item').count(),0);
  await tap('.cp-title [data-up=reset-day]');
  await tap('[data-up=plan-range]');await review('month');
  await load('parent');
  await tap('.up-nav [data-up=plan]');
  await tap('.up-filters [data-filter=class]');
  assert.equal(await l('.up-row.lesson').count(),7);
  assert.match(await l('.parent-dates').innerText(),/1月3日/);
  assert.ok((await l('.up-brand').boundingBox()).y>=59);
  await review('parent');
  await l('.lesson').first().tap();await l('#up-dialog [data-up=edit-event]').waitFor();await tap('#up-dialog .up-close');
  await tap('.up-filters [data-filter=event]');
  assert.equal(await l('.up-row').count(),1);
  await tap('.up-filters [data-filter=homework]');
  assert.match(await l('.up-empty').innerText(),/当天没有作业/);
  await tap('.up-empty [data-filter=all]');
  assert.equal(await l('.up-row').count(),8);
  await tap('.up-day[data-date="2027-01-01"]');await tap('[data-up=range]');
  assert.equal(await l('.monthly .up-day').count(),31);
  await tap('[data-up=reset-day]');await tap('[data-up=range]');
  assert.equal(await l('.up-row').count(),8);
  assert.deepEqual(errors,[]);
  console.log('PASS safe area 59/34, term lessons 7 + regular event 1, empty day, cross-year week and month, both modes GET only',base);
 } finally {await ctx.close()}
};
