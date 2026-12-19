const puppeteer = require('puppeteer-core');
const EDGE = '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge';
const URL = 'http://localhost:8765/index.html';

(async () => {
  const browser = await puppeteer.launch({ executablePath: EDGE, headless: 'new', args: ['--no-sandbox'] });
  const page = await browser.newPage();
  await page.setViewport({ width: 1200, height: 800, deviceScaleFactor: 2 });
  const errors = [];
  page.on('pageerror', e => errors.push('PAGEERROR: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('CONSOLE: ' + m.text()); });

  await page.goto(URL, { waitUntil: 'networkidle0' });
  await new Promise(r => setTimeout(r, 500));

  const initial = await page.evaluate(() => ({
    level: document.querySelector('#v-level').textContent,
    tiles: document.querySelector('#v-tiles').textContent,
    pairs: document.querySelector('#v-pairs').textContent,
    tileEls: document.querySelectorAll('.tile').length,
    blocked: document.querySelectorAll('.tile.blocked').length,
    levels: window.LEVELS.length,
    types: window.TILE_TYPES.length
  }));
  console.log('INITIAL', JSON.stringify(initial));

  await page.screenshot({ path: 'shot-initial.png' });

  // 找一对可消的牌并点击消除
  const pair = await page.evaluate(() => {
    const tiles = window.__dbg ? null : null;
    // 通过点击 free 未 blocked 的牌，找同图案两张
    const els = Array.from(document.querySelectorAll('.tile:not(.blocked)'));
    for (let i = 0; i < els.length; i++) {
      for (let j = i + 1; j < els.length; j++) {
        const a = els[i].querySelector('img') && els[i].querySelector('img').getAttribute('src');
        const b = els[j].querySelector('img') && els[j].querySelector('img').getAttribute('src');
        if (a && a === b) return [els[i].dataset.i, els[j].dataset.i];
      }
    }
    return null;
  });
  console.log('PAIR', JSON.stringify(pair));
  if (pair) {
    await page.evaluate((p) => {
      document.querySelector('.tile[data-i="' + p[0] + '"]').click();
      document.querySelector('.tile[data-i="' + p[1] + '"]').click();
    }, pair);
    await new Promise(r => setTimeout(r, 500));
    const after = await page.evaluate(() => ({
      tiles: document.querySelector('#v-tiles').textContent,
      pairs: document.querySelector('#v-pairs').textContent,
      tileEls: document.querySelectorAll('.tile').length
    }));
    console.log('AFTER_REMOVE', JSON.stringify(after));
  }

  // 测试提示
  await page.evaluate(() => document.querySelector('#btn-hint').click());
  await new Promise(r => setTimeout(r, 200));
  const hints = await page.evaluate(() => document.querySelectorAll('.tile.hint').length);
  console.log('HINTS', hints);

  // 测试大牌模式
  await page.evaluate(() => document.querySelector('#btn-big').click());
  await new Promise(r => setTimeout(r, 300));
  const big = await page.evaluate(() => ({
    hasBig: document.querySelector('.app').classList.contains('big'),
    tileW: getComputedStyle(document.querySelector('.tile')).width
  }));
  console.log('BIGMODE', JSON.stringify(big));
  await page.screenshot({ path: 'shot-big.png' });

  // 测试暂停
  await page.evaluate(() => document.querySelector('#btn-pause').click());
  await new Promise(r => setTimeout(r, 200));
  const paused = await page.evaluate(() => document.querySelector('#overlay').classList.contains('show') && /已暂停/.test(document.querySelector('#modal').textContent));
  console.log('PAUSED', paused);
  if (paused) { await page.evaluate(() => document.querySelector('[data-act="resume"]').click()); await new Promise(r => setTimeout(r, 100)); }

  // 测试选局
  await page.evaluate(() => document.querySelector('#btn-levels').click());
  await new Promise(r => setTimeout(r, 200));
  const lv = await page.evaluate(() => ({
    total: document.querySelectorAll('.lv').length,
    enabled: document.querySelectorAll('.lv:not(:disabled)').length
  }));
  console.log('LEVELSELECT', JSON.stringify(lv));

  // 刷新测试进度存储
  await page.reload({ waitUntil: 'networkidle0' });
  await new Promise(r => setTimeout(r, 400));
  const afterReload = await page.evaluate(() => ({
    tiles: document.querySelector('#v-tiles').textContent,
    big: document.querySelector('.app').classList.contains('big'),
    saved: !!localStorage.getItem('mahjong-solitaire-v1')
  }));
  console.log('AFTER_RELOAD', JSON.stringify(afterReload));

  console.log('ERRORS', JSON.stringify(errors));
  await browser.close();
})().catch(e => { console.error('FATAL', e); process.exit(1); });
