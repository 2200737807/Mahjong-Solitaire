/* 麻将牌面：从排面参考图逐张抠出的 34 种透明 PNG（tiles/ 目录） */
(function (root) {
  // 牌面图由 tools/extract.py 抠图生成，2x 分辨率，透明背景。
  // 文件名与 core.js 的牌型代号一一对应：w1-9 万 / t1-9 筒 / s1-9 条 / E/S/W/N 风 / C/F/B 箭。
  function face(type) {
    return '<img src="tiles/' + type + '.png" alt="' + type + '" draggable="false">';
  }
  root.TileFaces = { face: face };
})(typeof self !== 'undefined' ? self : this);
