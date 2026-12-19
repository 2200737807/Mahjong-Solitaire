/* 麻将连连看 —— 共享规则内核（Node.js / 浏览器通用 UMD） */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.MJCore = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  // 34 种标准牌面：万(w) 筒(t) 条(s) 各 1-9，风 E/S/W/N，箭 C/F/B
  var TILE_TYPES = [];
  for (var i = 1; i <= 9; i++) TILE_TYPES.push('w' + i);
  for (var i = 1; i <= 9; i++) TILE_TYPES.push('t' + i);
  for (var i = 1; i <= 9; i++) TILE_TYPES.push('s' + i);
  TILE_TYPES.push('E', 'S', 'W', 'N', 'C', 'F', 'B');

  // 每张牌占 [x, x+2) × [y, y+2)，坐标单位为「半格」
  function overlap(a1, a2, b1, b2) { return a1 < b2 && b1 < a2; }

  /**
   * 判断牌 i 在 alive 集合中是否为「可选（free）」牌。
   * 规则：上方无任何重叠牌；且同层左、右至少有一侧没有紧邻牌。
   */
  function isFree2(tiles, alive, i) {
    var a = tiles[i];
    var left = false, right = false, covered = false;
    var arr = (alive instanceof Set) ? alive : new Set(alive);
    arr.forEach(function (j) {
      if (j === i) return;
      var b = tiles[j];
      if (b.z > a.z &&
          overlap(a.x, a.x + 2, b.x, b.x + 2) &&
          overlap(a.y, a.y + 2, b.y, b.y + 2)) covered = true;
      if (b.z === a.z && overlap(a.y, a.y + 2, b.y, b.y + 2)) {
        if (b.x === a.x - 2) left = true;
        if (b.x === a.x + 2) right = true;
      }
    });
    return !covered && !(left && right);
  }

  function availablePairs(tiles, alive) {
    var arr = (alive instanceof Set) ? Array.from(alive) : alive.slice();
    var free = arr.filter(function (i) { return isFree2(tiles, alive, i); });
    var pairs = [];
    for (var p = 0; p < free.length; p++) {
      for (var q = p + 1; q < free.length; q++) {
        if (tiles[free[p]].t === tiles[free[q]].t) pairs.push([free[p], free[q]]);
      }
    }
    return pairs;
  }

  return {
    TILE_TYPES: TILE_TYPES,
    overlap: overlap,
    isFree: isFree2,
    availablePairs: availablePairs
  };
});
