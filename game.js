/* 麻将连连看 · 游戏主逻辑 */
(function () {
  'use strict';
  var Core = window.MJCore, Faces = window.TileFaces;
  var LEVELS = window.LEVELS;
  var SAVE_KEY = 'mahjong-solitaire-v1';

  var $ = function (s) { return document.querySelector(s); };
  var app = $('.app'), board = $('#board'), wrap = $('#board-wrap');
  var elLevel = $('#v-level'), elTiles = $('#v-tiles'), elPairs = $('#v-pairs'), elTime = $('#v-time');
  if (!elPairs) elPairs = { textContent: '' };
  var overlay = $('#overlay'), modal = $('#modal'), toastEl = $('#toast');
  var btnHint = $('#btn-hint'), btnPause = $('#btn-pause'), btnRestart = $('#btn-restart'),
      btnBig = $('#btn-big'), btnLevels = $('#btn-levels');

  var state = {
    level: 0,
    tiles: [],       // {x,y,z,t,el}
    alive: new Set(),
    selected: null,
    paused: false,
    busy: false,
    elapsed: 0,
    timer: null,
    hintTimer: null,
    save: loadSave()
  };

  function loadSave() {
    try {
      var s = JSON.parse(localStorage.getItem(SAVE_KEY));
      if (s && typeof s === 'object') {
        s.unlocked = Math.max(0, Math.min(99, s.unlocked | 0));
        s.times = s.times || {};
        s.big = !!s.big;
        return s;
      }
    } catch (e) {}
    return { unlocked: 0, times: {}, big: false, session: null };
  }
  function persist() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(state.save)); } catch (e) {}
  }

  function fmt(sec) {
    sec = Math.max(0, sec | 0);
    var m = Math.floor(sec / 60), s = sec % 60;
    return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
  }

  function cssPx(name) {
    return parseFloat(getComputedStyle(app).getPropertyValue(name)) || 0;
  }

  function updateStats() {
    elLevel.textContent = String(state.level + 1).padStart(3, '0') + '/100';
    elTiles.textContent = state.alive.size;
    elPairs.textContent = Math.floor(state.alive.size / 2);
    elTime.textContent = fmt(state.elapsed);
  }

  function render() {
    board.innerHTML = '';
    var halfX = cssPx('--half-x'), halfY = cssPx('--half-y');
    var tw = cssPx('--tile-w'), th = cssPx('--tile-h');
    var padX = 16, padTop = 28;
    var maxX = 0, maxY = 0;
    // 严格按布局坐标定位：上层牌半格错位压在下层四张牌交界处（视觉与判定一致）
    var LX = 0, LY = 0;
    state.tiles.forEach(function (t) {
      maxX = Math.max(maxX, t.x * halfX - t.z * LX + tw);
      maxY = Math.max(maxY, t.y * halfY - t.z * LY + th);
    });
    board.style.width = (maxX + padX * 2) + 'px';
    board.style.height = (maxY + padTop + padX) + 'px';

    state.tiles.forEach(function (t, i) {
      if (!state.alive.has(i)) return;
      var el = document.createElement('div');
      el.className = 'tile';
      el.style.width = tw + 'px';
      el.style.height = th + 'px';
      el.style.left = (padX + t.x * halfX - t.z * LX) + 'px';
      el.style.top = (padTop + t.y * halfY - t.z * LY) + 'px';
      el.style.zIndex = String(t.z * 10000 + t.y * 100 + t.x);
      var face = document.createElement('div');
      face.className = 'face';
      face.innerHTML = Faces.face(Core.TILE_TYPES[t.t]);
      el.appendChild(face);
      el.dataset.i = String(i);
      el.addEventListener('click', onTileClick);
      t.el = el;
      board.appendChild(el);
    });
    refreshFree();
    updateStats();
    fitBoard();
  }

  // 移动端：牌桌过宽时整体缩放适配，避免横向滚动
  function fitBoard() {
    var stage = $('.stage'), wrapEl = $('#board-wrap');
    if (!stage || !wrapEl) return;
    wrapEl.style.transform = 'none';
    var availW = stage.clientWidth - 8;
    var availH = stage.clientHeight - 8;
    var w = wrapEl.offsetWidth, h = wrapEl.offsetHeight;
    var scale = 1;
    if (w > availW) scale = availW / w;
    if (h * scale > availH) scale = Math.min(scale, availH / h);
    if (scale < 1) {
      wrapEl.style.transform = 'scale(' + scale + ')';
      wrapEl.style.transformOrigin = 'center center';
    }
  }

  // 返回不可选原因：'' 可选 / 'covered' 上方被压 / 'sandwiched' 左右被夹
  function blockReason(i) {
    var t = state.tiles[i];
    var covered = false, L = false, R = false;
    state.alive.forEach(function (j) {
      if (j === i) return;
      var o = state.tiles[j];
      if (o.z > t.z && Core.overlap(t.x, t.x + 2, o.x, o.x + 2) && Core.overlap(t.y, t.y + 2, o.y, o.y + 2)) covered = true;
      if (o.z === t.z && Core.overlap(t.y, t.y + 2, o.y, o.y + 2)) {
        if (o.x === t.x - 2) L = true;
        if (o.x === t.x + 2) R = true;
      }
    });
    if (covered) return 'covered';
    if (L && R) return 'sandwiched';
    return '';
  }

  function refreshFree() {
    state.tiles.forEach(function (t, i) {
      if (!t.el || !state.alive.has(i)) return;
      var reason = blockReason(i);
      t.el.classList.toggle('blocked', !!reason);
      t.el.classList.toggle('free', !reason);
      t.el.dataset.reason = reason;
    });
  }

  // 点击不可选牌时，闪一下挡住它的牌，直观说明「谁压着它」
  var blockerTimer = null;
  function highlightBlockers(i, reason) {
    clearTimeout(blockerTimer);
    document.querySelectorAll('.tile.blocker-hl').forEach(function (e) { e.classList.remove('blocker-hl'); });
    var t = state.tiles[i], ids = [];
    state.alive.forEach(function (j) {
      if (j === i) return;
      var o = state.tiles[j];
      if (reason === 'covered') {
        if (o.z > t.z && Core.overlap(t.x, t.x + 2, o.x, o.x + 2) && Core.overlap(t.y, t.y + 2, o.y, o.y + 2)) ids.push(j);
      } else if (reason === 'sandwiched') {
        if (o.z === t.z && Core.overlap(t.y, t.y + 2, o.y, o.y + 2) && (o.x === t.x - 2 || o.x === t.x + 2)) ids.push(j);
      }
    });
    ids.forEach(function (j) { if (state.tiles[j].el) state.tiles[j].el.classList.add('blocker-hl'); });
    blockerTimer = setTimeout(function () {
      document.querySelectorAll('.tile.blocker-hl').forEach(function (e) { e.classList.remove('blocker-hl'); });
    }, 1400);
  }

  function onTileClick(e) {
    if (state.paused || state.busy) return;
    var el = e.currentTarget, i = +el.dataset.i;
    if (!state.alive.has(i)) return;
    if (!Core.isFree(state.tiles, state.alive, i)) {
      el.classList.add('wrong');
      setTimeout(function () { el.classList.remove('wrong'); }, 260);
      var reason = blockReason(i);
      // 高亮阻挡它的牌：被压 -> 上层牌；被夹 -> 左右相邻牌
      highlightBlockers(i, reason);
      toast(reason === 'covered' ? '这张牌上面被压住了，先消掉上面的牌' : '这张牌左右都被夹住，先消掉旁边的牌');
      return;
    }
    if (state.selected === i) {
      el.classList.remove('selected');
      state.selected = null;
      return;
    }
    if (state.selected === null) {
      state.selected = i;
      el.classList.add('selected');
      return;
    }
    var a = state.selected, ta = state.tiles[a], tb = state.tiles[i];
    if (ta.t === tb.t) {
      clearHint();
      state.busy = true;
      ta.el.classList.remove('selected');
      tb.el.classList.remove('selected');
      state.selected = null;
      ta.el.classList.add('pop');
      tb.el.classList.add('pop');
      var elA = ta.el, elB = tb.el;
      setTimeout(function () {
        state.alive.delete(a); state.alive.delete(i);
        if (elA.parentNode) elA.parentNode.removeChild(elA);
        if (elB.parentNode) elB.parentNode.removeChild(elB);
        state.busy = false;
        refreshFree();
        updateStats();
        saveSession();
        if (state.alive.size === 0) win();
      }, 210);
    } else {
      el.classList.add('wrong');
      setTimeout(function () { el.classList.remove('wrong'); }, 260);
      state.tiles[a].el.classList.remove('selected');
      state.selected = i;
      el.classList.add('selected');
    }
  }

  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { toastEl.classList.remove('show'); }, 1800);
  }

  function clearHint() {
    clearTimeout(state.hintTimer);
    state.tiles.forEach(function (t) { if (t.el) t.el.classList.remove('hint'); });
  }

  function doHint() {
    if (state.paused || state.busy) return;
    var pairs = Core.availablePairs(state.tiles, state.alive);
    if (!pairs.length) { toast('当前没有可消的配对'); return; }
    clearHint();
    var p = pairs[Math.floor(Math.random() * pairs.length)];
    state.tiles[p[0]].el.classList.add('hint');
    state.tiles[p[1]].el.classList.add('hint');
    state.hintTimer = setTimeout(clearHint, 2600);
  }

  function startTimer() {
    clearInterval(state.timer);
    state.timer = setInterval(function () {
      if (!state.paused) { state.elapsed++; updateStats(); }
    }, 1000);
  }

  function saveSession() {
    state.save.session = {
      level: state.level,
      alive: Array.from(state.alive),
      elapsed: state.elapsed
    };
    persist();
  }
  function clearSession() {
    state.save.session = null;
    persist();
  }

  function loadLevel(idx, fresh) {
    clearHint();
    state.level = idx;
    state.selected = null;
    state.busy = false;
    state.paused = false;
    var def = LEVELS[idx];
    state.tiles = def.d.map(function (d) { return { x: d[0], y: d[1], z: d[2], t: d[3], el: null }; });
    state.alive = new Set(state.tiles.map(function (_, i) { return i; }));

    var sess = (!fresh && state.save.session && state.save.session.level === idx) ? state.save.session : null;
    if (sess) {
      var keep = new Set(sess.alive);
      state.tiles.forEach(function (_, i) { if (!keep.has(i)) state.alive.delete(i); });
      state.elapsed = sess.elapsed || 0;
    } else {
      state.elapsed = 0;
      saveSession();
    }
    hideOverlay();
    render();
    startTimer();
  }

  function win() {
    clearInterval(state.timer);
    var sec = state.elapsed;
    var key = String(state.level);
    var prev = state.save.times[key];
    if (!prev || sec < prev) state.save.times[key] = sec;
    if (state.level + 1 > state.save.unlocked) state.save.unlocked = Math.min(99, state.level + 1);
    clearSession();
    state.save.session = null;
    persist();
    var last = state.level === 99;
    modal.innerHTML =
      '<h2>' + (last ? '全部通关' : '过关') + '</h2>' +
      '<p>' + (last ? '一百局全部清空，牌桌已净。' : '第 ' + (state.level + 1) + ' 局清空完成') + '</p>' +
      '<div class="big-time">' + fmt(sec) + '</div>' +
      (prev ? '<p>历史最佳 ' + fmt(Math.min(prev, sec)) + '</p>' : '') +
      '<div class="row">' +
      (last ? '' : '<button class="btn primary" data-act="next">下一局</button>') +
      '<button class="btn" data-act="replay">再玩一次</button>' +
      '<button class="btn" data-act="levels">选局</button></div>';
    showOverlay();
  }

  function showOverlay() { overlay.classList.add('show'); }
  function hideOverlay() { overlay.classList.remove('show'); }

  function togglePause() {
    if (state.busy || state.alive.size === 0) return;
    state.paused = !state.paused;
    btnPause.textContent = state.paused ? '继续' : '暂停';
    btnPause.classList.toggle('on', state.paused);
    if (state.paused) {
      modal.innerHTML =
        '<h2>已暂停</h2>' +
        '<p>牌桌已封存，进度保留在本机。</p>' +
        '<div class="big-time">' + fmt(state.elapsed) + '</div>' +
        '<div class="row">' +
        '<button class="btn primary" data-act="resume">继续游戏</button>' +
        '<button class="btn" data-act="restart">重来本局</button>' +
        '<button class="btn" data-act="levels">选局</button></div>';
      showOverlay();
    } else {
      hideOverlay();
    }
  }

  function openLevels() {
    clearHint();
    state.paused = true;
    btnPause.textContent = '暂停';
    btnPause.classList.remove('on');
    var html = '<h2>选择牌局</h2><p>牌数由 72 张逐局递增至 120 张，难度平缓上升。</p><div class="levels-grid">';
    for (var i = 0; i < 100; i++) {
      var locked = i > state.save.unlocked;
      var cls = 'lv' + (state.save.times[String(i)] ? ' cleared' : '') + (i === state.level ? ' current' : '');
      html += '<button class="' + cls + '" data-lv="' + i + '"' + (locked ? ' disabled' : '') + '>' + (i + 1) + '</button>';
    }
    html += '</div><div class="hint-text">金色为已通关 · 点亮边框为当前局 · 灰色为未解锁</div>' +
      '<div class="row" style="margin-top:16px"><button class="btn" data-act="close">返回</button></div>';
    modal.innerHTML = html;
    showOverlay();
  }

  overlay.addEventListener('click', function (e) {
    var lv = e.target.closest('[data-lv]');
    if (lv && !lv.disabled) { loadLevel(+lv.dataset.lv, true); return; }
    var btn = e.target.closest('[data-act]');
    if (!btn) return;
    var act = btn.dataset.act;
    if (act === 'next') loadLevel(state.level + 1, true);
    else if (act === 'replay' || act === 'restart') { state.paused = false; btnPause.textContent = '暂停'; btnPause.classList.remove('on'); loadLevel(state.level, true); }
    else if (act === 'resume') togglePause();
    else if (act === 'levels') openLevels();
    else if (act === 'close') {
      if (state.alive.size === 0) { hideOverlay(); openLevels(); }
      else if (state.elapsed >= 0 && state.save.session) { state.paused = false; hideOverlay(); }
      else hideOverlay();
    }
  });

  btnHint.addEventListener('click', doHint);
  btnPause.addEventListener('click', togglePause);
  btnRestart.addEventListener('click', function () {
    state.paused = false; btnPause.textContent = '暂停'; btnPause.classList.remove('on');
    loadLevel(state.level, true); toast('本局已重来');
  });
  btnLevels.addEventListener('click', openLevels);
  btnBig.addEventListener('click', function () {
    state.save.big = !state.save.big;
    app.classList.toggle('big', state.save.big);
    btnBig.classList.toggle('on', state.save.big);
    persist();
    render();
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'h' || e.key === 'H') doHint();
    if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') togglePause();
  });
  window.addEventListener('resize', fitBoard);

  if (state.save.big) { app.classList.add('big'); btnBig.classList.add('on'); }
  var sess = state.save.session;
  var start = (sess && typeof sess.level === 'number') ? sess.level : 0;
  loadLevel(Math.min(start, state.save.unlocked), false);
})();
