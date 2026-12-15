/* Soft full-screen light behind the page, and a faint chart behind the title.
   The field is a slow iridescent plate texture: no particles, no hard lines. */
(function () {
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var mobile = window.matchMedia('(max-width: 720px)').matches;
  var chart = document.getElementById('hero-chart');
  var field = document.getElementById('aurora');
  if (!chart && !field) return;

  function resize(canvas, full) {
    var w = full ? Math.max(1, canvas.clientWidth || window.innerWidth) : Math.max(1, canvas.parentElement.clientWidth);
    var h = full ? Math.max(1, canvas.clientHeight || window.innerHeight) : Math.max(1, canvas.parentElement.clientHeight);
    var dpr = Math.min(window.devicePixelRatio || 1, mobile ? 1.25 : 1.5);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    var ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx: ctx, w: w, h: h };
  }

  function drawChart(ctx, w, h, time) {
    ctx.clearRect(0, 0, w, h);
    var vanishX = w * 0.62;
    var horizon = h * 0.28;
    var n = mobile ? 8 : 12;
    ctx.lineWidth = 1;
    for (var i = 0; i < n; i++) {
      var depth = i / (n - 1);
      var scale = 0.28 + (1 - depth) * 0.85;
      var ground = horizon + (h * 0.78 - horizon) * Math.pow(1 - depth, 0.85);
      var x = vanishX + (i - (n - 1) / 2) * 22 * scale;
      var rise = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(time * 0.00022 + i * 0.55));
      var body = (16 + rise * 40 + (1 - depth) * 8) * scale;
      var alpha = (0.028 + (1 - depth) * 0.04) * (0.9 + 0.1 * Math.sin(time * 0.0004));
      var bw = Math.max(1.1, 4.5 * scale);
      ctx.fillStyle = 'rgba(110, 190, 160, ' + alpha.toFixed(3) + ')';
      ctx.fillRect(x, ground - body, bw, body);
      ctx.fillRect(x + bw * 0.4, ground - body - 6 * scale, Math.max(1, bw * 0.18), body + 10 * scale);
    }
    ctx.beginPath();
    for (var j = 0; j < n; j++) {
      var d2 = j / (n - 1);
      var sc = 0.28 + (1 - d2) * 0.85;
      var gy = horizon + (h * 0.62 - horizon) * Math.pow(1 - d2, 0.85);
      var xx = vanishX + (j - (n - 1) / 2) * 22 * sc;
      var wave = Math.sin(time * 0.00018 + j * 0.6) * 8 * sc;
      if (j === 0) ctx.moveTo(xx, gy - 20 * sc + wave);
      else ctx.lineTo(xx, gy - 20 * sc + wave);
    }
    ctx.strokeStyle = 'rgba(140, 210, 180, 0.07)';
    ctx.stroke();
  }

  /* Soft hex plates, baked once. Edges fade out so the tile has no hard seams. */
  function makePlates() {
    var r = 22;
    var horiz = Math.sqrt(3) * r;
    var vert = 1.5 * r;
    var cols = 7;
    var rows = 8;
    var tile = document.createElement('canvas');
    tile.width = Math.round(cols * horiz);
    tile.height = Math.round(rows * vert);
    var g = tile.getContext('2d');
    function hex(x, y) {
      g.beginPath();
      for (var i = 0; i < 6; i++) {
        var a = Math.PI / 6 + i * Math.PI / 3;
        var px = x + Math.cos(a) * r * 0.92;
        var py = y + Math.sin(a) * r * 0.92;
        if (i === 0) g.moveTo(px, py);
        else g.lineTo(px, py);
      }
      g.closePath();
      var glow = g.createRadialGradient(x - 3, y - 4, r * 0.05, x, y, r * 1.05);
      glow.addColorStop(0, 'rgba(186, 214, 204, 0.055)');
      glow.addColorStop(0.45, 'rgba(120, 160, 150, 0.02)');
      glow.addColorStop(1, 'rgba(8, 14, 12, 0)');
      g.fillStyle = glow;
      g.fill();
    }
    for (var row = -1; row <= rows; row++) {
      for (var col = -1; col <= cols; col++) {
        var x = col * horiz + (row % 2 ? horiz / 2 : 0);
        var y = row * vert;
        hex(x, y);
      }
    }
    return tile;
  }

  var plates = makePlates();
  var chartView = chart ? resize(chart, false) : null;
  var fieldView = field ? resize(field, true) : null;
  var running = true;
  var raf = 0;
  var seekTime = null;

  var lights = [
    { x: 0.18, y: 0.22, rx: 0.07, ry: 0.05, color: '16, 72, 62', alpha: 0.16, phase: 0.2 },
    { x: 0.78, y: 0.18, rx: 0.05, ry: 0.04, color: '18, 88, 96', alpha: 0.11, phase: 1.4 },
    { x: 0.62, y: 0.72, rx: 0.06, ry: 0.05, color: '28, 54, 78', alpha: 0.09, phase: 2.3 },
    { x: 0.28, y: 0.78, rx: 0.05, ry: 0.045, color: '46, 42, 82', alpha: 0.06, phase: 3.1 }
  ];

  function clock(now) {
    if (seekTime != null) return seekTime;
    if (reduce) return 0;
    return now || 0;
  }

  function drawField(ctx, w, h, time) {
    ctx.clearRect(0, 0, w, h);
    var driftX = Math.sin(time * 0.00005) * 10;
    var driftY = Math.cos(time * 0.00004) * 8;
    var tw = plates.width;
    var th = plates.height;
    var startX = ((driftX % tw) + tw) % tw - tw;
    var startY = ((driftY % th) + th) % th - th;
    ctx.globalAlpha = mobile ? 0.85 : 1;
    for (var y = startY; y < h; y += th) {
      for (var x = startX; x < w; x += tw) ctx.drawImage(plates, x, y);
    }
    ctx.globalAlpha = 1;

    for (var i = 0; i < lights.length; i++) {
      var L = lights[i];
      var px = (L.x + Math.sin(time * 0.00007 + L.phase) * L.rx) * w;
      var py = (L.y + Math.cos(time * 0.000055 + L.phase) * L.ry) * h;
      var rad = Math.max(w, h) * (0.42 + 0.04 * Math.sin(time * 0.00004 + L.phase));
      var grd = ctx.createRadialGradient(px, py, 0, px, py, rad);
      grd.addColorStop(0, 'rgba(' + L.color + ', ' + L.alpha + ')');
      grd.addColorStop(1, 'rgba(' + L.color + ', 0)');
      ctx.fillStyle = grd;
      ctx.fillRect(0, 0, w, h);
    }

    var span = w + h;
    var shift = (time * 0.018) % (span * 2);
    var sheen = ctx.createLinearGradient(-h + shift, 0, shift, h);
    sheen.addColorStop(0, 'rgba(0, 0, 0, 0)');
    sheen.addColorStop(0.38, 'rgba(36, 110, 102, 0.045)');
    sheen.addColorStop(0.5, 'rgba(70, 150, 160, 0.05)');
    sheen.addColorStop(0.58, 'rgba(88, 70, 130, 0.035)');
    sheen.addColorStop(0.72, 'rgba(30, 90, 80, 0.03)');
    sheen.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, w, h);
  }

  function frame(now) {
    if (!running && seekTime == null) return;
    var t = clock(now || 0);
    if (chartView && chart && chart.offsetParent !== null) drawChart(chartView.ctx, chartView.w, chartView.h, t);
    if (fieldView) drawField(fieldView.ctx, fieldView.w, fieldView.h, t);
    if (!reduce && running) raf = requestAnimationFrame(frame);
  }

  function onResize() {
    mobile = window.matchMedia('(max-width: 720px)').matches;
    if (chart) chartView = resize(chart, false);
    if (field) fieldView = resize(field, true);
    if (reduce || seekTime != null) frame(0);
  }

  window.addEventListener('resize', onResize);
  if (window.visualViewport) window.visualViewport.addEventListener('resize', onResize);
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      running = false;
      cancelAnimationFrame(raf);
    } else if (!reduce && seekTime == null) {
      running = true;
      raf = requestAnimationFrame(frame);
    }
  });

  document.addEventListener('pointerdown', function (event) {
    var host = event.target.closest('.btn, .copy, summary, .card, .step');
    if (!host) return;
    if (!reduce && navigator.vibrate) {
      try { navigator.vibrate(8); } catch (err) { /* some browsers throw if blocked */ }
    }
    if (reduce) return;
    var rect = host.getBoundingClientRect();
    var dot = document.createElement('span');
    dot.className = 'ripple';
    dot.style.left = (event.clientX - rect.left) + 'px';
    dot.style.top = (event.clientY - rect.top) + 'px';
    if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
    host.appendChild(dot);
    setTimeout(function () { dot.remove(); }, 600);
  });

  window.TPScene = {
    seek: function (ms) {
      seekTime = ms;
      running = false;
      cancelAnimationFrame(raf);
      onResize();
      frame(0);
    },
    play: function () {
      seekTime = null;
      if (!reduce) {
        running = true;
        raf = requestAnimationFrame(frame);
      }
    },
    ready: true
  };

  onResize();
  if (reduce) frame(0);
  else raf = requestAnimationFrame(frame);
})();
