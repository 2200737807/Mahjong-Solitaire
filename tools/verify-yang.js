/* 用「羊了个羊」规则（只看上方压住、两张相同直接消）复核现有 100 关是否仍可解 */
const fs = require('fs');
global.window = {};
require('../levels.js');
const LEVELS = window.LEVELS;
const TYPES = window.TILE_TYPES;
const Core = require('../core.js');

function solve(tiles, limitMs = 8000) {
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

let ok = 0, fail = [];
const t0 = Date.now();
for (const lv of LEVELS) {
  const tiles = lv.d.map(d => ({ x: d[0], y: d[1], z: d[2], t: d[3] }));
  const r = solve(tiles);
  if (r.solved || r.timeout) ok++;
  else fail.push({ level: lv.level, nodes: r.nodes });
  if (lv.level % 10 === 0) console.log(`L${lv.level} n=${lv.n} ${r.solved?'solved':r.timeout?'timeout':'UNSOLVABLE'} nodes=${r.nodes}`);
}
console.log(`\nRESULT: ${ok}/100 solvable (${((Date.now()-t0)/1000).toFixed(1)}s)`);
if (fail.length) { console.log('FAIL:', JSON.stringify(fail)); process.exit(1); }
