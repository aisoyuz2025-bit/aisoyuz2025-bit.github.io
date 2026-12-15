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
    var dpr = Math.min(window.devicePixelRatio || 1, mobile ? 2 : 2);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    var ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = false;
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

  var chartView = chart ? resize(chart, false) : null;
  var fieldView = field ? resize(field, true) : null;
  var running = true;
  var raf = 0;
  var seekTime = null;

  function clock(now) {
    if (seekTime != null) return seekTime;
    if (reduce) return 0;
    return now || 0;
  }

  function hexPoint(x, y, r, i) {
    var a = -Math.PI / 2 + i * Math.PI / 3;
    return { x: x + Math.cos(a) * r, y: y + Math.sin(a) * r };
  }

  function traceHex(ctx, x, y, r) {
    var p = hexPoint(x, y, r, 0);
    ctx.moveTo(p.x, p.y);
    for (var i = 1; i < 6; i++) {
      p = hexPoint(x, y, r, i);
      ctx.lineTo(p.x, p.y);
    }
    ctx.closePath();
  }

  function traceSpec(ctx, x, y, r) {
    var p = hexPoint(x, y, r, 5);
    ctx.moveTo(p.x, p.y);
    p = hexPoint(x, y, r, 0);
    ctx.lineTo(p.x, p.y);
    p = hexPoint(x, y, r, 1);
    ctx.lineTo(p.x, p.y);
  }

  function drawField(ctx, w, h, time) {
    ctx.clearRect(0, 0, w, h);
    var r = mobile ? 28 : 34;
    var horiz = Math.sqrt(3) * r;
    var vert = 1.5 * r;
    var span = w + h;
    var shift = (time * 0.016) % span;
    ctx.lineJoin = 'miter';
    ctx.lineCap = 'butt';
    ctx.beginPath();
    var specs = [];
    var row = 0;
    for (var y = -r; y < h + r; y += vert, row++) {
      var ox = row % 2 ? horiz / 2 : 0;
      for (var x = -horiz + ox; x < w + horiz; x += horiz) {
        traceHex(ctx, x, y, r * 0.96);
        var along = (x - y) - (shift - h);
        var dist = Math.abs(along);
        if (dist < 110) specs.push({ x: x, y: y, k: 1 - dist / 110 });
      }
    }
    ctx.strokeStyle = 'rgba(168, 214, 196, 0.16)';
    ctx.lineWidth = 1;
    ctx.stroke();
    if (specs.length) {
      ctx.beginPath();
      for (var s = 0; s < specs.length; s++) traceSpec(ctx, specs[s].x, specs[s].y, r * 0.96);
      ctx.strokeStyle = 'rgba(214, 255, 240, 0.28)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.beginPath();
      for (var b = 0; b < specs.length; b++) {
        if (specs[b].k > 0.62) traceSpec(ctx, specs[b].x, specs[b].y, r * 0.96);
      }
      ctx.strokeStyle = 'rgba(236, 255, 248, 0.55)';
      ctx.stroke();
    }
    drawMarks(ctx, w, h, time);
    drawTraces(ctx, w, h, time);
  }

  function strokeNeon(ctx, glow, shadow, core, alpha, width) {
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.shadowBlur = mobile ? 7 : 12;
    ctx.shadowColor = shadow;
    ctx.strokeStyle = glow;
    ctx.globalAlpha = alpha;
    ctx.lineWidth = width + 1.4;
    ctx.stroke();
    ctx.restore();
    ctx.save();
    ctx.globalAlpha = Math.min(0.55, alpha * 2.6);
    ctx.strokeStyle = core;
    ctx.lineWidth = Math.max(0.85, width * 0.7);
    ctx.stroke();
    ctx.restore();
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
    { draw: markBtc, x: 0.84, y: 0.16, depth: 0.9, phase: 0.4, glow: 'rgba(247, 147, 26, 1)', shadow: 'rgba(247, 147, 26, 0.95)', core: 'rgba(255, 236, 214, 0.95)' },
    { draw: markEth, x: 0.06, y: 0.86, depth: 0.48, phase: 1.6, glow: 'rgba(124, 92, 255, 1)', shadow: 'rgba(124, 92, 255, 0.95)', core: 'rgba(236, 232, 255, 0.95)' },
    { draw: markSol, x: 0.92, y: 0.7, depth: 0.7, phase: 2.4, sol: true, shadow: 'rgba(80, 230, 255, 0.9)', core: 'rgba(255, 250, 255, 0.95)' },
    { draw: markBnb, x: 0.05, y: 0.28, depth: 0.32, phase: 0.8, glow: 'rgba(243, 186, 47, 1)', shadow: 'rgba(243, 186, 47, 0.95)', core: 'rgba(255, 244, 214, 0.95)' },
    { draw: markXrp, x: 0.94, y: 0.48, depth: 0.4, phase: 3.1, glow: 'rgba(80, 220, 255, 1)', shadow: 'rgba(80, 220, 255, 0.95)', core: 'rgba(232, 252, 255, 0.95)' },
    { draw: markTon, x: 0.16, y: 0.94, depth: 0.5, phase: 2.0, glow: 'rgba(120, 235, 255, 1)', shadow: 'rgba(120, 235, 255, 0.95)', core: 'rgba(236, 255, 255, 0.95)' }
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
      var shimmer = reduce ? 1 : 0.84 + 0.16 * Math.sin(time * 0.0014 + m.phase);
      var alpha = (0.08 + depth * 0.08) * dim * shimmer;
      ctx.save();
      ctx.translate(x, y);
      var glow = m.glow;
      if (m.sol) {
        glow = ctx.createLinearGradient(-size, -size * 0.3, size, size * 0.3);
        glow.addColorStop(0, 'rgba(0, 245, 230, 1)');
        glow.addColorStop(1, 'rgba(230, 60, 220, 1)');
      }
      m.draw(ctx, size);
      strokeNeon(ctx, glow, m.shadow, m.core, alpha, mobile ? 1.05 : 1.15);
      var band = ((time * 0.014 + m.phase * 30) % (size * 2.6)) - size * 1.3;
      ctx.save();
      ctx.beginPath();
      ctx.rect(-size * 1.2, band, size * 2.4, 1.5);
      ctx.clip();
      m.draw(ctx, size);
      ctx.strokeStyle = m.core;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
      ctx.restore();
    }
  }

  function drawTraces(ctx, w, h, time) {
    var dim = mobile ? 0.8 : 1;
    var traces = [
      { y: 0.3, depth: 0.35, phase: 0.2, alpha: 0.084 },
      { y: 0.58, depth: 0.7, phase: 1.3, alpha: 0.066 },
      { y: 0.84, depth: 0.45, phase: 2.2, alpha: 0.072 }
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
      strokeNeon(ctx, 'rgba(0, 220, 210, 1)', 'rgba(0, 220, 210, 0.85)', 'rgba(230, 255, 252, 0.9)', alpha, 1);
      if (t !== 1) continue;
      var bodies = [16, -10, 20, -6, 12, 18];
      var cursor = x0 + 20;
      for (var c = 0; c < bodies.length; c++) {
        var body = bodies[c] * (0.65 + tr.depth * 0.4);
        var top = y + Math.min(0, body);
        var bh = Math.max(2, Math.abs(body));
        ctx.beginPath();
        ctx.moveTo(cursor + 2.5, top - 5);
        ctx.lineTo(cursor + 2.5, top + bh + 5);
        ctx.strokeStyle = 'rgba(0, 220, 210, ' + (alpha * 0.85).toFixed(3) + ')';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.beginPath();
        ctx.rect(cursor, top, 5, bh);
        strokeNeon(ctx, 'rgba(0, 220, 210, 1)', 'rgba(0, 220, 210, 0.7)', 'rgba(230, 255, 252, 0.85)', alpha * 0.9, 0.8);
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
