const puppeteer=require('puppeteer-core');
const EDGE='/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge';
(async()=>{
 const b=await puppeteer.launch({executablePath:EDGE,headless:'new',args:['--no-sandbox']});
 const p=await b.newPage();
 await p.setViewport({width:1200,height:900});
 await p.goto('http://localhost:8765/index.html',{waitUntil:'networkidle0'});
 const r=await p.evaluate(()=>{
   // i=63 是被左右夹的红中
   const el=document.querySelector('.tile[data-i="63"]');
   el.click();
   return {
     reason:el.dataset.reason,
     toast:document.querySelector('#toast').textContent,
     toastShown:document.querySelector('#toast').classList.contains('show'),
     blockersFlashing:document.querySelectorAll('.tile.blocker-hl').length
   };
 });
 console.log(JSON.stringify(r));
 await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
