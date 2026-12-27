const assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto');
const {pathToFileURL}=require('node:url');
module.exports=async function verifyJournal(browser){
 const html=require('./journal-preview.cjs')(),file='/tmp/island-journal-review.html';
 fs.writeFileSync(file,html);
 console.log('Journal offline HTML sha256',crypto.createHash('sha256').update(html).digest('hex'));
 const failures=[];
 for(const [width,height] of [[390,844],[375,812],[320,640],[430,932]]){
  const p=await browser.newPage({viewport:{width,height},deviceScaleFactor:2,isMobile:true,hasTouch:true,timezoneId:'Asia/Shanghai',offline:true});
  p.setDefaultTimeout(6000);
  const errors=[];
  p.on('pageerror',e=>{errors.push(e.message);console.error(e.message.slice(0,250))});
  p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url().slice(0,110))});
  p.on('requestfailed',r=>{if(r.url().startsWith('file:'))errors.push(r.url().slice(0,110))});
  const l=s=>p.locator(s),tap=s=>l(s).tap(),shot=async name=>{
   await p.evaluate(async()=>{await document.fonts.ready;await Promise.all(Array.from(document.images).filter(i=>i.getBoundingClientRect().width>0&&i.getBoundingClientRect().top<innerHeight).map(i=>i.decode()))});
   await p.screenshot({path:'/tmp/companions-gallery-review-'+width+'-'+name+'.png'});
   // One compact review pair for the QA record after the short-lived PNG artifact expires.
   if(width===390){
    const thumb=await p.screenshot({type:'jpeg',quality:76,scale:'css'});
    console.log('::group::Offline review thumbnail '+name);
    for(const part of thumb.toString('base64').match(/.{1,4096}/g))console.log('review-'+name+' '+part);
    console.log('::endgroup::');
   }
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1 && Math.abs(document.querySelector('.up-nav').getBoundingClientRect().bottom-innerHeight)<2),'bounds '+name);
  };
  const home='.up-nav [data-up=today]',plan='.up-nav [data-up=plan]',all='#journal [data-up=all-tasks]',tasks='.cp-item[data-up=task]',current='.cp-calendar .cp-day[aria-current=date][aria-pressed=true]';
  try{
   for(const count of [0,3,10]){
    await p.goto('about:blank');
    await p.goto(pathToFileURL(file).href+(count===10?'':'#'+count));
    await l('#island-loader').waitFor({state:'detached',timeout:12000});
    await p.evaluate(()=>document.fonts.ready);
    assert.equal(await l('.journal-row').count(),Math.min(3,count));
    assert.equal(await l(all).count(),Number(count>3));
    assert.equal(await l('.journal-bring-copy').count(),Number(count>0));
    assert.equal(await l('.journal-course-copy').count(),1);
    const [x,y]=await p.evaluate(()=>{
     const r=document.querySelector('.journal-mate').getBoundingClientRect(),b=document.querySelector('.tf-world-main').getBoundingClientRect();
     return [(r.left+r.width*.5-b.left)/b.width,(r.top+r.height*.90-b.top)/b.width];
    });
    assert.ok(Math.abs(x-.18)<.01&&Math.abs(y-.815)<.01,'feet on dock '+width);
    if(count===0){await tap(plan);assert.equal(await l('.cp-packing').count(),0)}
    if(count===3){await tap('.journal-check[data-up=complete][data-id=sample0]');await tap('#up-dialog .up-close');assert.equal(await l('.journal-count').innerText(),'完成 2 / 3')}
   }
   await shot('home');
   assert.deepEqual(await l('.journal-main').evaluateAll(xs=>xs.map(x=>x.dataset.id)),['sample0','sample2','sample4']);
   assert.equal(await l('.journal-count').innerText(),'完成 1 / 10');
   await tap(plan);await tap('[data-member=dad]');assert.equal(await l(tasks).count(),0);
   await tap('[data-up=plan-range]');await tap('.cp-date-nav [data-up=next]');
   await tap(home);await tap(all);
   await shot('plan');
   assert.equal(await l(plan).getAttribute('aria-current'),'page');
   assert.equal(await l(current).count(),1);
   assert.equal(await l('.cp-calendar .cp-day').count(),7);
   assert.equal(await l('[data-member=all]').getAttribute('aria-pressed'),'true');
   assert.deepEqual(await l(tasks).evaluateAll(xs=>xs.map(x=>x.dataset.id)),Array.from({length:10},(_,i)=>'sample'+i));
   assert.equal(await l('.cp-hw-state.pending').count(),1);
   assert.equal(await l('.cp-hw-state.done').count(),1);
   assert.equal(await l('.cp-item[data-up=class]').count(),1);
   assert.equal(await l('.cp-item[data-up=event]').count(),1);
   const today=await l(current).getAttribute('data-date');
   await tap('.cp-date-nav [data-up=next]');
   assert.equal(Date.parse(await l('.cp-day.selected').getAttribute('data-date'))-Date.parse(today),7*86400000);
   await tap('.cp-date-nav [data-up=prev]');await tap('[data-up=plan-range]');
   assert.ok(await l('.cp-calendar.monthly .cp-day').count()>=28);
   await tap('.cp-day:not(.selected):not(.outside) >> nth=0');
   assert.equal(await l(current).count(),0);
   await tap('.cp-day[aria-current=date]');await tap('[data-up=plan-range]');
   await tap(tasks+'[data-id=sample0]');await tap('#up-dialog [data-up=complete]');await tap('#up-dialog .up-close');
   assert.equal(await l('.cp-hw-state.done').count(),2);await tap(home);
   assert.equal(await l('.journal-count').innerText(),'完成 2 / 10');
   await tap(all);await tap(tasks+'[data-id=sample0]');await tap('#up-dialog [data-up=undo]');
   assert.equal(await l('.cp-hw-state.done').count(),1);
   await tap('.cp-item[data-up=class]');assert.equal(await l('#up-dialog [data-up=complete]').count(),0);
   await tap('#up-dialog .up-close');await tap(home);
   assert.equal(await l('.journal-count').innerText(),'完成 1 / 10');
   await tap('#journal [data-up=journal-edit]');await tap('[data-mood=happy]');await l('#up-journal-text').fill('一起读了绘本');await tap('[data-up=journal-save]');
   await tap('#journal [data-up=journal-edit]');assert.equal(await l('#up-journal-text').inputValue(),'一起读了绘本');await tap('#up-dialog .up-close');
   await tap('.journal-mate');assert.equal(await l('.island-mate-tile').count(),17);
   await tap('.island-mate-tile[data-id=mouse]');await l('.journal-mate img').evaluate(i=>i.decode());
   await tap('.up-nav [data-up=island]');const world=p.frameLocator('#upgrade-root iframe');
   await world.locator('#world').waitFor();await world.locator('#loading').waitFor({state:'hidden'});
   // Chrome may ignore the first touch while a newly inserted cross-origin frame is settling.
   await world.locator('#mapToggle').evaluate(async button=>{
    await document.fonts.ready;
    await new Promise(resolve=>setTimeout(resolve,900));
   });
   if(width===390)await shot('map');
   await world.locator('#mapToggle').tap();
   await world.getByRole('button',{name:'继续漫步'}).waitFor();
   await tap(home);
   assert.deepEqual(errors,[]);
   console.log('PASS standalone journal, real 0/3/10, filters, dates, complete/undo, reminders, mood, companions, island',width);
  }catch(e){await p.screenshot({path:'/tmp/companions-gallery-review-'+width+'-failed.png'});console.error('Journal failed',width,errors.slice(0,5),e);failures.push(width)}
  finally{await p.close()}
 }
 assert.deepEqual(failures,[],'All four standalone widths must pass');
};
