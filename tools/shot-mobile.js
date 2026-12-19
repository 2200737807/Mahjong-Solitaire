const puppeteer = require('puppeteer-core');
const EDGE='/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge';
(async()=>{
 const b=await puppeteer.launch({executablePath:EDGE,headless:'new',args:['--no-sandbox']});
 const p=await b.newPage();
 await p.setViewport({width:390,height:844,deviceScaleFactor:2,isMobile:true,hasTouch:true});
 await p.goto('http://localhost:8765/index.html',{waitUntil:'networkidle0'});
 await new Promise(r=>setTimeout(r,400));
 const m=await p.evaluate(()=>({
   docW:document.documentElement.scrollWidth, winW:window.innerWidth,
   bodyH:document.body.scrollHeight, winH:window.innerHeight,
   boardW:document.querySelector('.board-wrap').getBoundingClientRect().width,
   stageScrollW:document.querySelector('.stage').scrollWidth,
   stageClientW:document.querySelector('.stage').clientWidth,
   tileW:getComputedStyle(document.querySelector('.tile')).width
 }));
 console.log(JSON.stringify(m));
 await p.screenshot({path:'shot-mobile.png'});
 await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
