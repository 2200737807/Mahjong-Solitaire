const puppeteer = require('puppeteer-core');
const EDGE = '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge';
(async () => {
  const browser = await puppeteer.launch({ executablePath: EDGE, headless: 'new', args: ['--no-sandbox'] });
  const page = await browser.newPage();
  await page.setViewport({ width: 1200, height: 900 });
  await page.goto('http://localhost:8765/index.html', { waitUntil: 'networkidle0' });
  const diag = await page.evaluate(() => {
    // 重建 tiles 与 alive（从 DOM 的 data-i + class）
    const T = window.TILE_TYPES;
    const def = window.LEVELS[0];
    const tiles = def.d.map(d => ({ x: d[0], y: d[1], z: d[2], t: d[3] }));
    const alive = new Set();
    document.querySelectorAll('.tile').forEach(el => alive.add(+el.dataset.i));
    // 找红中 C 的牌
    const cs = [];
    tiles.forEach((t, i) => { if (alive.has(i) && T[t.t] === 'C') cs.push(i); });
    const info = cs.map(i => {
      const t = tiles[i];
      const el = document.querySelector('.tile[data-i="' + i + '"]');
      const blocked = el.classList.contains('blocked');
      // 找压在它上面的牌（z 更高且 xy 重叠）
      const onTop = [];
      alive.forEach(j => {
        if (j === i) return;
        const o = tiles[j];
        if (o.z > t.z && window.MJCore.overlap(t.x,t.x+2,o.x,o.x+2) && window.MJCore.overlap(t.y,t.y+2,o.y,o.y+2)) {
          onTop.push({ i:j, z:o.z, type:T[o.t], x:o.x, y:o.y });
        }
      });
      // 同层左右相邻
      let L=false,R=false;
      alive.forEach(j=>{ if(j===i)return; const o=tiles[j];
        if(o.z===t.z && window.MJCore.overlap(t.y,t.y+2,o.y,o.y+2)){
          if(o.x===t.x-2)L=true; if(o.x===t.x+2)R=true;
        }});
      return { i, pos:[t.x,t.y,t.z], blocked, covered:onTop.length>0, onTop, leftBlock:L, rightBlock:R,
               isFree: window.MJCore.isFree(tiles, alive, i),
               screen: el ? {left:el.style.left, top:el.style.top, z:el.style.zIndex} : null };
    });
    return info;
  });
  console.log(JSON.stringify(diag, null, 2));
  await browser.close();
})().catch(e=>{console.error(e);process.exit(1);});
