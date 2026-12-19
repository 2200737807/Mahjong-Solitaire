const puppeteer=require('puppeteer-core');
const EDGE='/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge';
(async()=>{
 const b=await puppeteer.launch({executablePath:EDGE,headless:'new',args:['--no-sandbox']});
 const p=await b.newPage();
 const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
 await p.setViewport({width:1200,height:900});
 await p.goto('http://localhost:8765/index.html',{waitUntil:'networkidle0'});
 const r=await p.evaluate(()=>{
   const T=window.TILE_TYPES, def=window.LEVELS[0];
   const tiles=def.d.map(d=>({x:d[0],y:d[1],z:d[2],t:d[3]}));
   const alive=new Set(); document.querySelectorAll('.tile').forEach(el=>alive.add(+el.dataset.i));
   // 之前被左右夹的红中 i=63 (pos 6,4,2, 上方无遮挡)
   const el63=document.querySelector('.tile[data-i="63"]');
   const c63=window.MJCore.isFree(tiles,alive,63);
   // 统计可点牌数
   let freeCount=0; alive.forEach(i=>{if(window.MJCore.isFree(tiles,alive,i))freeCount++});
   return { hongzhongFree:c63, hongzhongBlocked:el63.classList.contains('blocked'), freeCount, total:alive.size };
 });
 console.log(JSON.stringify(r));
 await p.screenshot({path:'shot-yang.png'});
 console.log('ERRORS',JSON.stringify(errs));
 await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
