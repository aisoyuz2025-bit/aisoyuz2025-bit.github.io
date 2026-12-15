/* Soft armor field, a few faint logo outlines, and slow chart traces.
   Everything stays dim so the page text remains solid. */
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
    drawMarks(ctx, w, h, time);
    drawTraces(ctx, w, h, time);
  }

  function strokeGlow(ctx, color, alpha, width) {
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(' + color + ', ' + (alpha * 0.35).toFixed(3) + ')';
    ctx.lineWidth = width + 2.2;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(' + color + ', ' + alpha.toFixed(3) + ')';
    ctx.lineWidth = width;
    ctx.stroke();
  }

  function markBtc(ctx, s) {
    ctx.beginPath();
    ctx.arc(0, 0, s, 0, Math.PI * 2);
    ctx.moveTo(-s * 0.12, -s * 0.55);
    ctx.lineTo(-s * 0.12, s * 0.55);
    ctx.moveTo(-s * 0.28, -s * 0.34);
    ctx.lineTo(s * 0.05, -s * 0.34);
    ctx.arc(s * 0.05, -s * 0.16, s * 0.18, -Math.PI / 2, Math.PI / 2);
    ctx.lineTo(-s * 0.28, s * 0.02);
    ctx.moveTo(-s * 0.28, s * 0.02);
    ctx.lineTo(s * 0.08, s * 0.02);
    ctx.arc(s * 0.08, s * 0.24, s * 0.22, -Math.PI / 2, Math.PI / 2);
    ctx.lineTo(-s * 0.28, s * 0.46);
  }

  function markEth(ctx, s) {
    ctx.beginPath();
    ctx.moveTo(0, -s);
    ctx.lineTo(s * 0.58, -s * 0.08);
    ctx.lineTo(0, s);
    ctx.lineTo(-s * 0.58, -s * 0.08);
    ctx.closePath();
    ctx.moveTo(-s * 0.58, -s * 0.08);
    ctx.lineTo(s * 0.58, -s * 0.08);
    ctx.moveTo(0, -s);
    ctx.lineTo(0, s * 0.15);
  }

  function markSol(ctx, s) {
    ctx.beginPath();
    for (var i = 0; i < 3; i++) {
      var y = (i - 1) * s * 0.42;
      ctx.moveTo(-s * 0.7, y - s * 0.08);
      ctx.lineTo(s * 0.55, y - s * 0.22);
      ctx.lineTo(s * 0.7, y + s * 0.08);
      ctx.lineTo(-s * 0.55, y + s * 0.22);
      ctx.closePath();
    }
  }

  function markBnb(ctx, s) {
    ctx.beginPath();
    ctx.moveTo(0, -s);
    ctx.lineTo(s * 0.72, 0);
    ctx.lineTo(0, s);
    ctx.lineTo(-s * 0.72, 0);
    ctx.closePath();
    ctx.moveTo(0, -s * 0.42);
    ctx.lineTo(s * 0.3, 0);
    ctx.lineTo(0, s * 0.42);
    ctx.lineTo(-s * 0.3, 0);
    ctx.closePath();
  }

  function markXrp(ctx, s) {
    ctx.beginPath();
    ctx.moveTo(-s * 0.72, -s * 0.55);
    ctx.lineTo(s * 0.15, s * 0.2);
    ctx.moveTo(s * 0.72, -s * 0.55);
    ctx.lineTo(-s * 0.15, s * 0.2);
    ctx.moveTo(-s * 0.2, s * 0.15);
    ctx.quadraticCurveTo(0, s * 0.85, s * 0.2, s * 0.15);
  }

  function markTon(ctx, s) {
    ctx.beginPath();
    ctx.moveTo(-s * 0.15, -s * 0.75);
    ctx.lineTo(s * 0.8, s * 0.05);
    ctx.lineTo(-s * 0.35, s * 0.45);
    ctx.lineTo(-s * 0.05, s * 0.05);
    ctx.closePath();
  }

  var marks = [
    { draw: markBtc, x: 0.84, y: 0.16, depth: 0.9, phase: 0.4, color: '156, 232, 206' },
    { draw: markEth, x: 0.06, y: 0.86, depth: 0.48, phase: 1.6, color: '126, 214, 224' },
    { draw: markSol, x: 0.92, y: 0.7, depth: 0.7, phase: 2.4, color: '168, 226, 196' },
    { draw: markBnb, x: 0.05, y: 0.28, depth: 0.32, phase: 0.8, color: '146, 206, 214' },
    { draw: markXrp, x: 0.94, y: 0.48, depth: 0.4, phase: 3.1, color: '176, 196, 228' },
    { draw: markTon, x: 0.16, y: 0.94, depth: 0.5, phase: 2.0, color: '140, 220, 204' }
  ];

  function drawMarks(ctx, w, h, time) {
    var dim = mobile ? 0.72 : 1;
    for (var i = 0; i < marks.length; i++) {
      var m = marks[i];
      var depth = m.depth;
      var dx = Math.sin(time * 0.00006 * (0.55 + depth) + m.phase) * 36 * depth;
      var dy = Math.cos(time * 0.000045 * (0.55 + depth) + m.phase) * 22 * depth;
      var x = m.x * w + dx;
      var y = m.y * h + dy * 0.65;
      var size = (mobile ? 15 : 20) + depth * (mobile ? 10 : 16);
      var alpha = (0.07 + depth * 0.07) * dim;
      ctx.save();
      ctx.translate(x, y);
      m.draw(ctx, size);
      strokeGlow(ctx, m.color, alpha, mobile ? 1.05 : 1.25);
      ctx.restore();
    }
  }

  function drawTraces(ctx, w, h, time) {
    var dim = mobile ? 0.8 : 1;
    var traces = [
      { y: 0.3, depth: 0.35, phase: 0.2, alpha: 0.07 },
      { y: 0.58, depth: 0.7, phase: 1.3, alpha: 0.055 },
      { y: 0.84, depth: 0.45, phase: 2.2, alpha: 0.06 }
    ];
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    for (var t = 0; t < traces.length; t++) {
      var tr = traces[t];
      var speed = 8 + tr.depth * 10;
      var x0 = ((time * 0.004 * speed + tr.phase * 180) % (w + 220)) - 160;
      var y = tr.y * h + Math.sin(time * 0.00004 + tr.phase) * 10 * tr.depth;
      var alpha = tr.alpha * dim;
      ctx.beginPath();
      for (var i = 0; i < 9; i++) {
        var xx = x0 + i * 28 * (0.7 + tr.depth);
        var yy = y + Math.sin(i * 0.9 + tr.phase) * (10 + tr.depth * 8);
        if (i === 0) ctx.moveTo(xx, yy);
        else ctx.lineTo(xx, yy);
      }
      ctx.strokeStyle = 'rgba(150, 220, 196, ' + alpha.toFixed(3) + ')';
      ctx.lineWidth = 1;
      ctx.stroke();
      if (t !== 1) continue;
      var bodies = [16, -10, 20, -6, 12, 18];
      var cursor = x0 + 20;
      for (var c = 0; c < bodies.length; c++) {
        var body = bodies[c] * (0.65 + tr.depth * 0.4);
        var top = y + Math.min(0, body);
        var bh = Math.max(2, Math.abs(body));
        ctx.strokeStyle = 'rgba(140, 214, 190, ' + (alpha * 0.9).toFixed(3) + ')';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(cursor + 2.5, top - 5);
        ctx.lineTo(cursor + 2.5, top + bh + 5);
        ctx.stroke();
        ctx.strokeRect(cursor, top, 5, bh);
        cursor += 14;
      }
    }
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
