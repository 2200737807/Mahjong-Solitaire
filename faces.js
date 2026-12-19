/* 麻将牌面 SVG 生成器：34 种标准牌面，纯矢量、可无损缩放 */
(function (root) {
  var CN = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
  var DOT_POS = {
    1: [[50, 70]],
    2: [[34, 44], [66, 96]],
    3: [[26, 36], [50, 70], [74, 104]],
    4: [[33, 45], [67, 45], [33, 95], [67, 95]],
    5: [[30, 40], [70, 40], [50, 70], [30, 100], [70, 100]],
    6: [[33, 28], [67, 28], [33, 70], [67, 70], [33, 112], [67, 112]],
    7: [[30, 26], [50, 26], [70, 26], [35, 72], [65, 72], [35, 110], [65, 110]],
    8: [[32, 24], [68, 24], [32, 56], [68, 56], [32, 88], [68, 88], [32, 120], [68, 120]],
    9: [[26, 26], [50, 26], [74, 26], [26, 70], [50, 70], [74, 70], [26, 114], [50, 114], [74, 114]]
  };
  var STICK_POS = {
    1: [[50, 70]],
    2: [[36, 46], [64, 94]],
    3: [[28, 34], [50, 70], [72, 106]],
    4: [[35, 42], [65, 42], [35, 98], [65, 98]],
    5: [[30, 38], [70, 38], [50, 70], [30, 102], [70, 102]],
    6: [[33, 30], [67, 30], [33, 70], [67, 70], [33, 110], [67, 110]],
    7: [[30, 24], [50, 24], [70, 24], [35, 72], [65, 72], [35, 110], [65, 110]],
    8: [[32, 22], [68, 22], [32, 54], [68, 54], [32, 86], [68, 86], [32, 118], [68, 118]],
    9: [[26, 24], [50, 24], [74, 24], [26, 70], [50, 70], [74, 70], [26, 116], [50, 116], [74, 116]]
  };
  var DOT_COLORS = ['#1f6f9e', '#b3272d', '#1f7a4d'];

  function dot(n) {
    var pos = DOT_POS[n], r = n <= 4 ? 13 : (n <= 6 ? 11 : 9);
    return pos.map(function (p, i) {
      var c = DOT_COLORS[i % 3];
      return '<g><circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + r + '" fill="#f4f0e4" stroke="' + c + '" stroke-width="4"/>' +
        '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + (r * 0.42) + '" fill="' + c + '"/></g>';
    }).join('');
  }

  function stick(n) {
    var pos = STICK_POS[n], w = n <= 4 ? 14 : 11, h = n <= 4 ? 34 : 28;
    return pos.map(function (p) {
      var x = p[0] - w / 2, y = p[1] - h / 2;
      var seg = '<line x1="' + (x + 2) + '" y1="' + (p[1] - 4) + '" x2="' + (x + w - 2) + '" y2="' + (p[1] - 4) + '" stroke="#0f5c39" stroke-width="2.5"/>' +
        '<line x1="' + (x + 2) + '" y1="' + (p[1] + 5) + '" x2="' + (x + w - 2) + '" y2="' + (p[1] + 5) + '" stroke="#0f5c39" stroke-width="2.5"/>';
      if (n === 1) {
        return '<g><path d="M' + (p[0] - 20) + ' ' + (p[1] + 6) + ' Q' + (p[0] - 6) + ' ' + (p[1] - 26) + ' ' + p[0] + ' ' + (p[1] - 30) +
          ' Q' + (p[0] + 6) + ' ' + (p[1] - 26) + ' ' + (p[0] + 20) + ' ' + (p[1] + 6) + ' Z" fill="#1f7a4d"/>' +
          '<rect x="' + x + '" y="' + (y + 6) + '" width="' + w + '" height="' + (h - 6) + '" rx="5" fill="#2b9e63" stroke="#0f5c39" stroke-width="2"/>' + seg + '</g>';
      }
      return '<g><rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="5" fill="#2b9e63" stroke="#0f5c39" stroke-width="2"/>' + seg + '</g>';
    }).join('');
  }

  var HONOR = { E: '東', S: '南', W: '西', N: '北', C: '中', F: '發', B: '白' };

  function face(type) {
    var inner = '';
    if (type[0] === 'w') {
      var n = +type[1];
      inner = '<text x="50" y="60" text-anchor="middle" font-size="48" font-weight="700" fill="#16324a">' + CN[n] + '</text>' +
        '<text x="50" y="120" text-anchor="middle" font-size="46" font-weight="700" fill="#b3272d">萬</text>';
    } else if (type[0] === 't') {
      inner = dot(+type[1]);
    } else if (type[0] === 's') {
      inner = stick(+type[1]);
    } else if (type === 'B') {
      inner = '<rect x="18" y="18" width="64" height="104" rx="4" fill="none" stroke="#2a5d86" stroke-width="6"/>' +
        '<rect x="27" y="27" width="46" height="86" rx="2" fill="none" stroke="#2a5d86" stroke-width="2.5"/>';
    } else {
      var col = type === 'C' ? '#b3272d' : (type === 'F' ? '#1f7a4d' : '#16324a');
      inner = '<text x="50" y="100" text-anchor="middle" font-size="68" font-weight="700" fill="' + col + '">' + HONOR[type] + '</text>';
    }
    return '<svg viewBox="0 0 100 140" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">' +
      '<text x="0" y="0" font-size="1" style="font-family:serif"> </text>' + inner + '</svg>';
  }

  root.TileFaces = { face: face, CN: CN };
})(typeof self !== 'undefined' ? self : this);
