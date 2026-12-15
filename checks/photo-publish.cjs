const {chromium}=require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch(process.env.CHROME_PATH ? {executablePath:process.env.CHROME_PATH} : {channel:'chrome'});
 try {
  let remote={revision:2,payload:{homework:[],points:0}}, fail=false, lost=false;
  async function open(mode){
   const page=await browser.newPage({viewport:{width:390,height:844}});
   page.setDefaultTimeout(4000);
   await page.route('https://**',r=>r.abort());
   await page.exposeFunction('fixture',(name,args)=>{
    if(fail) return {error:{code:'unreachable'}};
    if(name.endsWith('_save')){
     if(args.p_expected_revision!==remote.revision)return {data:{ok:false,error:'conflict'}};
     remote={revision:remote.revision+1,payload:args.p_payload};
     if(lost){lost=false;fail=true;return {error:{code:'timeout'}};}
    }
    return {data:{...remote,ok:true,role:'parent'}};
   });
   await page.addInitScript(()=>{
    window.supabase={createClient:()=>({auth:{getUser:async()=>({data:{user:{id:'fixture'}}}),onAuthStateChange(){}},rpc:window.fixture})};
    const write=Storage.prototype.setItem;
    Storage.prototype.setItem=function(k,v){
     if(k.startsWith('kaixin_production_v2:') && document.body?.dataset.mode==='parent')
      throw new DOMException('full','QuotaExceededError');
     return write.call(this,k,v);
    };
   });
   await page.goto('http://127.0.0.1:8189/'+mode+'.html');
   await page.waitForFunction(()=>window.IslandSync?.getStatus().current==='synced');
   return page;
  }
  const p=await open('parent');
  const photo=await p.screenshot({type:'jpeg'});
  async function fill(content,count){
   await p.click('[data-up="publish"]');
   await p.fill('#manual-content',content);
   await p.setInputFiles('#manual-attachments',Array.from({length:count},(_,i)=>({name:i+'.jpg',mimeType:'image/jpeg',buffer:photo})));
  }
  const submit=async()=>{await p.click('#btn-publish-hw');await p.waitForFunction(()=>!manualPublishInFlight)};
  await fill('photo-one',1);
  await submit();
  assert.equal(remote.payload.homework.length,1);
  const child=await open('child');
  assert.equal(await child.evaluate(()=>getData().homework[0].attachments[0].url.startsWith('data:image/jpeg')),true);
  await child.locator('[data-up="task"]').first().click();
  await child.waitForFunction(()=>document.querySelector('.hw-thumb')?.naturalWidth>0);
  console.log('PASS parent quota failure, cloud commit, child photo rendered');
  await fill('photo-three',3);
  fail=true;await submit();
  assert.equal(await p.inputValue('#manual-content'),'photo-three');
  assert.equal(await p.locator('#manual-attachments').evaluate(x=>x.files.length),3);
  fail=false;lost=true;await submit();fail=false;await p.evaluate(()=>IslandSync.pull());await submit();
  assert.equal(remote.payload.homework.length,2);
  assert.equal(remote.payload.homework[1].attachments.length,3);
  console.log('PASS draft retained, three photos, response lost and retry without duplicates');
 }finally{await browser.close()}
})()
