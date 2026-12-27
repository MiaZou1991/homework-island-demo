// Standalone review copy. Uses only the shipped child renderer, artwork and in-memory fixtures.
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'../dist');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const file=p=>fs.readFileSync(path.join(root,p));
const types={png:'image/png',svg:'image/svg+xml',webp:'image/webp',ttf:'font/ttf',jpg:'image/jpeg'};
function uri(p){
 p=p.split('?')[0];
 if(p.startsWith('assets/our-island-v1/')||p.endsWith('/calendar-clock.png')||p.endsWith('/coast-empty-v2.png'))p=p.replace('.png','.webp');
 if(!types[path.extname(p).slice(1)])throw Error(p);
 return 'data:'+types[path.extname(p).slice(1)]+';base64,'+file(p).toString('base64');
}
const script=js=>'<script>'+js.replace(/<\/script/gi,'<\\/script')+'</script>';
const css=p=>'<style>'+read(p).replace(/url\(['"]?(assets\/[^)'"]+)['"]?\)/g,(_,a)=>'url("'+uri(a)+'")')+'</style>';
const inline=s=>s.replace('href="index.html"','href="#journal"').replace(/<link rel="stylesheet" href="([^"?]+)[^"]*">/g,(_,p)=>css(p))
 .replace(/<link rel="(?:preload|manifest)"[^>]*>/g,'')
 .replace(/src="(assets\/[^"]+)"/g,(_,p)=>'src="'+uri(p)+'"');
function fixture(d,date,count){
 const now=new Date().toISOString(),day=date(0);
 const rows=[['语文','朗读《春天来了》'],['数学','完成练习册第 3 页'],['英语','跟读第 3 单元'],['科学','记录豆芽的高度'],['美术','画一张冬日明信片'],['音乐','练习四分音符'],['体育','跳绳两组'],['数学','口算 10 道'],['语文','预习下一课'],['英语','复习 5 个单词']];
 d.homework=rows.slice(0,count).map(([subject,content],i)=>({id:'sample'+i,subject,content,deadline:day+'T20:00:00',createdAt:now,attachments:[],duration:15,points:5,done:i===1,completedAt:i===1?now:null,requireReview:i===3,pendingApproval:i===3}));
 d.homework.push({...d.homework[0],id:'tomorrow',subject:'语文',content:'读一本绘本',createdAt:now,deadline:date(1)+'T18:00:00',done:false,attachments:[]});
 d.events=[{id:'story',title:'一起读绘本',owner:'child',members:['all'],date:day,start:'19:30',end:'19:50',checklist:[],note:'',done:false,createdAt:now}];
 if(count===0)d.classes[0].bring=[];
 return d;
}
function build(){
 const dict={};
 for(const folder of ['characters','hd/ui','hd/moods','hd/subjects-v12','hd/today-icons','hd/dialogs-v3']){
  for(const f of fs.readdirSync(path.join(root,'assets',folder)).sort()){
   if(!/\.(png|webp|svg)$/.test(f))continue;
   if(folder==='characters'&&!/(-v7\.|^icon_|^logo_house)/.test(f))continue;
   if((folder==='hd/dialogs-v3'||folder==='hd/today-icons')&&!f.endsWith('.webp'))continue;
   const p='assets/'+folder+'/'+f;dict[p]=uri(p);
  }
 }
 for(const p of ['brand/kaixin-logo-final.webp','hd/course/backpack.webp','hd/course/calendar-clock.png','hd/nature-tree-branch.png'])dict['assets/'+p]=uri('assets/'+p);
 const walk=inline(read('our-island.html')).replaceAll('我们的岛','我的小岛').replace(/<script src="our-island.js[^"]*"><\/script>/,()=>script(
  'const islandImages='+JSON.stringify(Object.fromEntries(['map','tree','girl'].map(n=>[n,uri('assets/our-island-v1/'+n+'.png')])))+';'+
  read('our-island.js').replace('`assets/our-island-v1/${name}.png`','islandImages[name]')));
 const init=`
 const previewStore={items:new Map(),getItem(k){return this.items.get(k)??null},setItem(k,v){this.items.set(k,String(v))},removeItem(k){this.items.delete(k)}};
 const previewArt=${JSON.stringify(dict)};
 const previewWalk=${JSON.stringify(walk)};
 function previewMarkup(markup){return markup.replace(/src="(assets\\/[^"]+)"/g,(_,p)=>'src="'+previewArt[p]+'"').replace('src="our-island.html"','data-walk').replace(/href="child.html[^"]*"/g,'href="#journal"')}
 `;
 let html=inline(read('child.html')).replace('<title>开心岛·小岛日历</title>','<title>开心岛 · 手账与日程</title>')
 .replace('</head>',()=>'<link rel="icon" href="data:,"><!--'+read('assets/font-candidates/chill-OFL.txt').replace(/--+/g,'—')+'-->'+script(init)+'</head>');
 html=html.replace(/<script src="([^"?]+)[^"]*"><\/script>/g,(_,p)=>{
  if(p==='production-sync.js')return '';
  let js=read(p).replace(/\b(?:localStorage|sessionStorage)\b/g,'previewStore');
  if(p==='demo-core.js')js=js.replace(/const ISLAND_(REFERENCE_)?PREVIEW=.*/g,(_,ref)=>'const ISLAND_'+(ref||'')+'PREVIEW=true;')
    .replace('return d;\n }\n function ensure',()=> 'return ('+fixture.toString()+')(d,date,({"#0":0,"#3":3,"#4":4})[location.hash]??10);\n }\n function ensure');
  if(p==='upgrade.js')js=js.replace('root.innerHTML=(topRoutes()', 'root.innerHTML=previewMarkup((topRoutes()')
   .replace('(pages[ui.route]||today)(d);','(pages[ui.route]||today)(d));const frame=root.querySelector("iframe[data-walk]");if(frame)frame.srcdoc=previewWalk;')
   .replace('d.innerHTML=`<div class="up-dialog-header">','d.innerHTML=previewMarkup(`<div class="up-dialog-header">')
   .replace('${content}</div>`;if(child)', '${content}</div>`);if(child)')
   .replaceAll('src="assets/brand/kaixin-logo-final.webp"','src="${previewArt[\'assets/brand/kaixin-logo-final.webp\']}"')
   .replace("img.src='assets/hd/dialogs-v3/'+name+'.webp'","img.src=previewArt['assets/hd/dialogs-v3/'+name+'.webp']")
   .replace("header.querySelector('.up-brand').href='child.html?preview=1'", "header.querySelector('.up-brand').href='#journal'")
   .replace("header.querySelector('.up-mode-switch').href=(child?'parent':'child')+'.html?preview=1'","header.querySelector('.up-mode-switch').remove()");
  return script(js);
 });
 if(!html.includes('const rows=')||html.includes('script src='))throw Error('preview not isolated');
 for(const [,js] of html.matchAll(/<script>([\s\S]*?)<\/script>/g))new Function(js);
 return html;
}
module.exports=build;
if(require.main===module)fs.writeFileSync(process.argv[2],build());
