// Local browser only. Test boot with a blocked parser, a failed dependency,
// an older active worker and a cold offline visit. No family credentials.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const http=require('node:http');
const path=require('node:path');
module.exports=async function entryCheck(browser){
 const root=path.join(__dirname,'../dist');
 const build=/const build = '([^']+)'/.exec(fs.readFileSync(path.join(root,'island-sw.js'),'utf8'))[1];
 let older=true,broken=false;
 const server=http.createServer((req,res)=>{
   const url=new URL(req.url,'http://localhost');
   const name=url.pathname.slice(1);
   if(name==='test.html')return res.writeHead(200,{'Content-Type':'text/html'}).end('<!doctype html><title>Upgrade fixture</title>');
   const file=path.resolve(root,name);
   if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return res.writeHead(404).end();
   const type={js:'text/javascript',css:'text/css',html:'text/html',json:'application/json',webp:'image/webp',png:'image/png',svg:'image/svg+xml',ttf:'font/ttf'}[name.split('.').pop()];
   res.setHeader('Content-Type',type||'application/octet-stream');
   res.setHeader('Cache-Control','no-store');
   if(name==='island-sw.js'&&older)return res.end(`
    const old='kaixin-shell-'+self.registration.scope+'previous';
    self.addEventListener('install',e=>e.waitUntil(caches.open(old).then(c=>c.put('parent.html',new Response('<nav class="tabbar">旧入口</nav>')))));
    self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
   `);
   if(name==='parent.html'&&broken)return res.end('<nav class="tabbar">旧入口</nav>');
   res.end(fs.readFileSync(file));
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const base='http://127.0.0.1:'+server.address().port+'/';
 const ctx=await browser.newContext({viewport:{width:390,height:750},isMobile:true,hasTouch:true});
 try{
  const p=await ctx.newPage();p.setDefaultTimeout(15000);
  for(const entry of ['parent','child']){
   let release;
   const hold=new Promise(resolve=>{release=resolve});
   await p.route('**/upgrade.js*',async r=>{await hold;await r.continue()},{times:1});
   await p.goto(base+entry+'.html?preview=1',{waitUntil:'commit'});
   await p.getByRole('button',{name:'重新加载小岛'}).waitFor();
   assert.equal(await p.locator('.tabbar').count(),0);
   assert.equal(await p.locator('.phone').isVisible(),false);
   release();
   await p.locator('#island-loader').waitFor({state:'detached'});
   assert.equal(await p.locator('.up-nav [data-up]').count(),3);
   assert.equal(await p.locator('#upgrade-root').isVisible(),true);
   console.log('PASS delayed script, no legacy flash, recovery',entry);
  }
  await p.route('**/production-sync.js*',r=>r.abort(),{times:1});
  await p.goto(base+'parent.html');
  await p.getByRole('button',{name:'重新加载小岛'}).waitFor();
  assert.equal(await p.locator('.phone').isVisible(),false);
  assert.equal(await p.locator('.tabbar').count(),0);
  await p.close();
  // Use a fresh tab with no Playwright interception when testing real SW requests.
  const swPage=await ctx.newPage();
  swPage.setDefaultTimeout(10000);
  swPage.on('pageerror',e=>console.log('boot error',e.message));
  swPage.on('requestfailed',r=>console.log('boot failed',r.url().split('/').pop(),r.failure()?.errorText));
  swPage.on('response',r=>{if(r.request().resourceType()==='document')console.log('entry',r.status(),r.fromServiceWorker())});
  await swPage.goto(base+'test.html');
  await swPage.evaluate(async()=>{
   await navigator.serviceWorker.register('island-sw.js',{updateViaCache:'none'});
   await navigator.serviceWorker.ready;
   localStorage.setItem('pending-test','keep');
  });
  await swPage.waitForFunction(()=>navigator.serviceWorker.controller);
  assert.ok(await swPage.evaluate(async()=> (await caches.keys()).some(k=>k.endsWith('previous'))));
  older=false;
  await swPage.evaluate(async()=>{
   const registration=await navigator.serviceWorker.ready;
   const changed=new Promise((resolve,reject)=>{navigator.serviceWorker.addEventListener('controllerchange',resolve,{once:true});setTimeout(()=>reject(Error('No controllerchange')),12000)});
   await registration.update();
   await changed;
  });
  await swPage.waitForFunction(async version=>{
   const keys=await caches.keys();
   return navigator.serviceWorker.controller?.state==="activated"&&keys.some(k=>k.endsWith(version))&&!keys.some(k=>k.endsWith('previous'));
  },build);
  await swPage.addInitScript(()=>{
   window.supabase={createClient:()=>({auth:{getUser:async()=>({data:{user:null}})}})};
  });
  async function checkGate(){
   console.log('entry state',await swPage.evaluate(()=>({
    build:document.querySelector('meta[name=island-build]')?.content,
    source:!!window.IslandSync,
    tabs:document.querySelectorAll('.up-nav [data-up]').length,
    oldTabs:document.querySelectorAll('.tabbar').length,
    status:document.querySelector('dialog[open] [role=status]')?.textContent,
    worker:navigator.serviceWorker.controller?.state
   })));
   await swPage.locator('dialog[open] input[type=password]').waitFor();
   assert.equal(await swPage.locator('.tabbar').count(),0);
  }
  await swPage.goto(base+'parent.html');
  await checkGate();
  broken=true;
  await swPage.goto(base+'parent.html?v=stale');
  await checkGate();
  broken=false;
  await ctx.setOffline(true);
  for(const entry of ['parent','child']){
   await swPage.goto(base+entry+'.html',{waitUntil:'domcontentloaded'});
   await checkGate();
   assert.equal(await swPage.locator('meta[name=island-build]').getAttribute('content'),build);
   assert.equal(await swPage.evaluate(()=>localStorage.getItem('pending-test')),'keep');
  }
  console.log('PASS failed sync script stays locked, worker upgrade, stale response, offline entry and local storage preservation');
 } finally {
   await ctx.close();
   server.close();
   server.closeAllConnections();
 }
};
