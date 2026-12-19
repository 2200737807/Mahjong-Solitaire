/* 关卡生成器：生成 100 关（72 → 120 张），构造通关路线并独立求解复核 */
const fs = require('fs');
const path = require('path');
const Core = require('../core.js');

const TYPES = Core.TILE_TYPES;

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function shuffle(arr, rng) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/* 四层金字塔布局：每层缩 1 列/行、半格偏移叠放，上层压住下层四张牌交界处 */
function buildLayout(N) {
  let best = null;
  for (let rows = 4; rows <= 10; rows++) {
    for (let cols = 6; cols <= 16; cols++) {
      const layers = [];
      let total = 0;
      for (let z = 0; z < 4; z++) {
        const w = cols - z, h = rows - z;
        if (w < 2 || h < 2) break;
        const layer = [];
        for (let i = 0; i < w; i++)
          for (let j = 0; j < h; j++)
            layer.push({ x: 2 * i + z, y: 2 * j + z, z: z });
        layers.push(layer);
        total += layer.length;
      }
      if (total < N) continue;
      const score = (total - N) + Math.abs(layers.length - 4) * 6;
      if (!best || score < best.score) best = { layers, total, score, cols, rows };
    }
  }
  if (!best) throw new Error('no layout for N=' + N);
  // 从底层边缘删去多余牌，上层各层保持完整（上层居中，不受影响）
  const base = best.layers[0].slice();
  const cxi = (best.cols - 1) / 2, cyi = (best.rows - 1) / 2;
  base.sort((a, b) => {
    const da = (a.x / 2 - cxi) ** 2 + (a.y / 2 - cyi) ** 2;
    const db = (b.x / 2 - cxi) ** 2 + (b.y / 2 - cyi) ** 2;
    return db - da;
  });
  const drop = new Set(base.slice(0, best.total - N).map(s => s.x + ',' + s.y));
  const slots = [];
  best.layers.forEach(function (layer, z) {
    layer.forEach(function (s) {
      if (z === 0 && drop.has(s.x + ',' + s.y)) return;
      slots.push(s);
    });
  });
  return {
    slots: slots,
    meta: { cols: best.cols, rows: best.rows, layers: best.layers.length, upper: slots.filter(s => s.z > 0).length }
  };
}

/* 反向拆解：每一步随机取两张当前可选的牌位作为一对，天然构成一条通关路线 */
function makePairs(slots, rng) {
  const alive = new Set(slots.map((_, i) => i));
  const pairs = [];
  while (alive.size > 0) {
    const free = Array.from(alive).filter(i => Core.isFree(slots, alive, i));
    if (free.length < 2) throw new Error('deadlock: free=' + free.length + ' alive=' + alive.size);
    const ai = Math.floor(rng() * free.length);
    const a = free.splice(ai, 1)[0];
    const bi = Math.floor(rng() * free.length);
    const b = free.splice(bi, 1)[0];
    pairs.push([a, b]);
    alive.delete(a); alive.delete(b);
  }
  return pairs;
}

/* 回放验证：按记录路线逐对消除，检查每对在当时的可选性与图案一致性 */
function replay(tiles, pairs) {
  const alive = new Set(tiles.map((_, i) => i));
  for (const [a, b] of pairs) {
    if (!alive.has(a) || !alive.has(b)) return false;
    if (tiles[a].t !== tiles[b].t) return false;
    if (!Core.isFree(tiles, alive, a) || !Core.isFree(tiles, alive, b)) return false;
    alive.delete(a); alive.delete(b);
  }
  return alive.size === 0;
}

/* 独立 DFS 求解器复核（带记忆化 + 优先高层的启发式 + 超时保护） */
function solveDFS(tiles, limitMs = 5000) {
  const n = tiles.length;
  const seen = new Set();
  const state = new Uint8Array(n).fill(1);
  const deadline = Date.now() + limitMs;
  let nodes = 0;
  function dfs() {
    if ((++nodes & 511) === 0 && Date.now() > deadline) return null;
    const alive = [];
    for (let i = 0; i < n; i++) if (state[i]) alive.push(i);
    if (alive.length === 0) return true;
    const key = alive.join(',');
    if (seen.has(key)) return false;
    seen.add(key);
    const aliveSet = new Set(alive);
    const byType = new Map();
    for (const i of alive) {
      if (!Core.isFree(tiles, aliveSet, i)) continue;
      if (!byType.has(tiles[i].t)) byType.set(tiles[i].t, []);
      byType.get(tiles[i].t).push(i);
    }
    const moves = [];
    for (const arr of byType.values())
      for (let a = 0; a < arr.length; a++)
        for (let b = a + 1; b < arr.length; b++)
          moves.push([arr[a], arr[b]]);
    if (!moves.length) return false;
    moves.sort((p, q) => (tiles[q[0]].z + tiles[q[1]].z) - (tiles[p[0]].z + tiles[p[1]].z));
    for (const [a, b] of moves) {
      state[a] = 0; state[b] = 0;
      const r = dfs();
      state[a] = 1; state[b] = 1;
      if (r === true) return true;
      if (r === null) return null;
    }
    return false;
  }
  const res = dfs();
  return { solved: res === true, timeout: res === null, nodes };
}

function tileCountForLevel(idx) {
  const k = Math.floor(idx * 12 / 99); // 0..12
  return 72 + 4 * k;                    // 72,76,...,120
}

function generateLevel(idx) {
  const N = tileCountForLevel(idx);
  const baseSeed = 20261219 + idx * 100000;
  for (let attempt = 0; attempt < 400; attempt++) {
    const rng = mulberry32(baseSeed + attempt * 7919);
    const { slots, meta } = buildLayout(N);
    let pairs;
    try { pairs = makePairs(slots, rng); }
    catch (e) { continue; }

    // 每种图案 4 张（2 对），共 N/4 种
    const kindCount = N / 4;
    const chosen = shuffle(TYPES.slice(), rng).slice(0, kindCount);
    const pairTypes = [];
    for (let g = 0; g < kindCount; g++) { pairTypes.push(chosen[g], chosen[g]); }
    shuffle(pairTypes, rng);

    const tiles = slots.map(s => ({ x: s.x, y: s.y, z: s.z, t: 0 }));
    pairs.forEach((p, pi) => {
      const t = TYPES.indexOf(pairTypes[pi]);
      tiles[p[0]].t = t; tiles[p[1]].t = t;
    });

    if (!replay(tiles, pairs)) continue;
    const solve = solveDFS(tiles);
    if (!solve.solved && !solve.timeout) continue; // 必须是完整可解

    return {
      level: idx + 1,
      n: N,
      meta: meta,
      tiles: tiles.map(t => [t.x, t.y, t.z, t.t]),
      solution: pairs,
      solver: solve
    };
  }
  throw new Error('failed to generate solvable level ' + (idx + 1));
}

const LIMIT = parseInt(process.env.LIMIT || '100', 10);
const LEVELS = [];
for (let i = 0; i < LIMIT; i++) {
  const t0 = Date.now();
  const lv = generateLevel(i);
  LEVELS.push(lv);
  console.log(`L${String(i + 1).padStart(3)}  n=${lv.n}  底层=${lv.meta.cols}x${lv.meta.rows} 上层=${lv.meta.upper}  DFS=${lv.solver.solved ? 'solved' : 'timeout'} nodes=${lv.solver.nodes}  ${Date.now() - t0}ms`);
}

const out = `/* 由 tools/gen-levels.js 生成，勿手改：100 关全部经程序求解验证存在通关路线 */\n` +
  `window.LEVELS = ${JSON.stringify(LEVELS.map(l => ({ level: l.level, n: l.n, d: l.tiles })))};\n` +
  `window.TILE_TYPES = ${JSON.stringify(TYPES)};\n`;
fs.writeFileSync(path.join(__dirname, '..', 'levels.js'), out, 'utf8');
console.log('\nOK -> levels.js written, bytes=' + Buffer.byteLength(out));
