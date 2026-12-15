/* Faint rising chart behind the title, and a particle Optimus Gen 2.
   The figure is a point cloud of that robot's front silhouette:
   rounded helmet, horizontal visor left empty, shoulder caps,
   segmented abdomen, slim arms and hands, thin separated legs.
   No Tesla mark. */
(function () {
  var CYCLE = 14000;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var mobile = window.matchMedia('(max-width: 720px)').matches;
  var chart = document.getElementById('hero-chart');
  var bot = document.getElementById('optimus');
  if (!chart && !bot) return;

  function resize(canvas) {
    var parent = canvas.parentElement;
    var w = Math.max(1, parent.clientWidth);
    var h = Math.max(1, parent.clientHeight);
    var dpr = Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 2);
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
    var n = mobile ? 10 : 16;
    ctx.lineWidth = 1;
    for (var i = 0; i < n; i++) {
      var depth = i / (n - 1);
      var scale = 0.28 + (1 - depth) * 0.85;
      var ground = horizon + (h * 0.78 - horizon) * Math.pow(1 - depth, 0.85);
      var x = vanishX + (i - (n - 1) / 2) * 22 * scale;
      var rise = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(time * 0.00035 + i * 0.55));
      var body = (16 + rise * 46 + (1 - depth) * 10) * scale;
      var alpha = (0.045 + (1 - depth) * 0.07) * (0.85 + 0.15 * Math.sin(time * 0.0008));
      var bw = Math.max(1.2, 5.5 * scale);
      ctx.fillStyle = 'rgba(120, 214, 168, ' + alpha.toFixed(3) + ')';
      ctx.fillRect(x, ground - body, bw, body);
      ctx.fillRect(x + bw * 0.4, ground - body - 7 * scale, Math.max(1, bw * 0.2), body + 12 * scale);
    }
    ctx.beginPath();
    for (var j = 0; j < n; j++) {
      var d2 = j / (n - 1);
      var sc = 0.28 + (1 - d2) * 0.85;
      var gy = horizon + (h * 0.62 - horizon) * Math.pow(1 - d2, 0.85);
      var xx = vanishX + (j - (n - 1) / 2) * 22 * sc;
      var wave = Math.sin(time * 0.0003 + j * 0.6) * 10 * sc;
      if (j === 0) ctx.moveTo(xx, gy - 24 * sc + wave);
      else ctx.lineTo(xx, gy - 24 * sc + wave);
    }
    ctx.strokeStyle = 'rgba(150, 230, 190, 0.12)';
    ctx.stroke();
  }

  function capsule(ctx, x1, y1, x2, y2, r) {
    var ang = Math.atan2(y2 - y1, x2 - x1);
    ctx.beginPath();
    ctx.arc(x1, y1, r, ang + Math.PI / 2, ang - Math.PI / 2, true);
    ctx.arc(x2, y2, r, ang - Math.PI / 2, ang + Math.PI / 2, true);
    ctx.closePath();
    ctx.fill();
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
    ctx.fill();
  }

  /* Front view, viewBox 200×460. Visor is cut out so the face stays dark. */
  function paintMask(ctx) {
    ctx.clearRect(0, 0, 200, 460);
    ctx.fillStyle = '#fff';
    /* Rounded helmet, wider than it is tall. */
    ctx.beginPath();
    ctx.ellipse(100, 46, 34, 28, 0, 0, Math.PI * 2);
    ctx.fill();
    roundRect(ctx, 91, 70, 18, 16, 7);
    /* Shoulder caps sit outside the chest. */
    ctx.beginPath();
    ctx.arc(48, 108, 22, 0, Math.PI * 2);
    ctx.arc(152, 108, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(58, 98);
    ctx.quadraticCurveTo(100, 88, 142, 98);
    ctx.lineTo(150, 158);
    ctx.quadraticCurveTo(100, 172, 50, 158);
    ctx.closePath();
    ctx.fill();
    /* Three abdomen bands, then a pelvis. Gaps stay empty. */
    roundRect(ctx, 70, 166, 60, 13, 5);
    roundRect(ctx, 74, 184, 52, 12, 5);
    roundRect(ctx, 78, 201, 44, 11, 5);
    roundRect(ctx, 68, 218, 64, 16, 7);
    function side(sign) {
      var s = sign;
      capsule(ctx, 100 + s * 58, 122, 100 + s * 70, 188, 8);
      capsule(ctx, 100 + s * 70, 188, 100 + s * 76, 248, 6.5);
      ctx.beginPath();
      ctx.ellipse(100 + s * 80, 258, 10, 11, s * -0.2, 0, Math.PI * 2);
      ctx.fill();
      capsule(ctx, 100 + s * 70, 256, 100 + s * 60, 270, 2.3);
      for (var f = 0; f < 4; f++) {
        var spread = (f - 1.5) * 5;
        capsule(ctx, 100 + s * (78 + spread * 0.25), 268, 100 + s * (78 + spread), 300, 1.7);
      }
      capsule(ctx, 100 + s * 18, 240, 100 + s * 20, 330, 13);
      capsule(ctx, 100 + s * 20, 330, 100 + s * 22, 396, 9);
      ctx.beginPath();
      ctx.ellipse(100 + s * 24, 406, 16, 7, s * 0.08, 0, Math.PI * 2);
      ctx.fill();
    }
    side(-1);
    side(1);
    /* Wide visor slot: the black face. */
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.ellipse(100, 50, 24, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
  }

  function sampleTargets(limit) {
    var mask = document.createElement('canvas');
    mask.width = 200;
    mask.height = 460;
    var g = mask.getContext('2d', { willReadFrequently: true });
    paintMask(g);
    var img = g.getImageData(0, 0, 200, 460).data;
    var all = [];
    var step = 2;
    for (var y = 0; y < 460; y += step) {
      for (var x = 0; x < 200; x += step) {
        if (img[(y * 200 + x) * 4 + 3] > 140) all.push({ x: (x + 1.5) / 200, y: (y + 1.5) / 460 });
      }
    }
    if (all.length <= limit) return all;
    var out = [];
    var stride = all.length / limit;
    for (var i = 0; i < limit; i++) out.push(all[Math.floor(i * stride)]);
    return out;
  }

  var chartView = chart ? resize(chart) : null;
  var botView = bot ? resize(bot) : null;
  var count = mobile ? 900 : 3200;
  var targets = bot ? sampleTargets(count) : [];
  var parts = targets.map(function (t) {
    var ang = Math.random() * Math.PI * 2;
    var rad = 0.15 + Math.random() * 0.85;
    return {
      tx: t.x,
      ty: t.y,
      sx: 0.5 + Math.cos(ang) * rad * 0.55,
      sy: 0.5 + Math.sin(ang) * rad * 0.48
    };
  });
  var running = true;
  var raf = 0;
  var seekPhase = null;

  function ease(t) {
    return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  }

  function phaseOf(now) {
    if (seekPhase != null) return seekPhase;
    if (reduce) return 0.52;
    var u = (now % CYCLE) / CYCLE;
    if (u < 0.46) return ease(u / 0.46) * 0.5;
    if (u < 0.62) return 0.5;
    return 0.5 + ease((u - 0.62) / 0.38) * 0.5;
  }

  function layoutFigure(w, h) {
    var figH = h * (mobile ? 0.92 : 0.9);
    var figW = figH * (200 / 460);
    if (figW > w * 0.86) {
      figW = w * 0.86;
      figH = figW * (460 / 200);
    }
    return { x: (w - figW) / 2, y: (h - figH) / 2, w: figW, h: figH };
  }

  function drawBot(ctx, w, h, now) {
    ctx.clearRect(0, 0, w, h);
    var p = reduce ? 0.5 : phaseOf(now);
    var gather = p <= 0.5 ? p / 0.5 : 1 - (p - 0.5) / 0.5;
    var box = layoutFigure(w, h);
    ctx.globalCompositeOperation = 'lighter';
    var glow = mobile ? 0.55 : 0.82;
    for (var i = 0; i < parts.length; i++) {
      var pt = parts[i];
      var x = pt.sx + (pt.tx - pt.sx) * gather;
      var y = pt.sy + (pt.ty - pt.sy) * gather;
      var px = box.x + x * box.w;
      var py = box.y + y * box.h;
      ctx.fillStyle = 'rgba(150, 235, 190, ' + glow + ')';
      ctx.fillRect(px, py, mobile ? 1.6 : 1.8, mobile ? 1.6 : 1.8);
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  function frame(now) {
    if (!running && seekPhase == null) return;
    if (chartView && chart && chart.offsetParent !== null) drawChart(chartView.ctx, chartView.w, chartView.h, now || 0);
    if (botView) drawBot(botView.ctx, botView.w, botView.h, now || 0);
    if (!reduce && running) raf = requestAnimationFrame(frame);
  }

  function onResize() {
    mobile = window.matchMedia('(max-width: 720px)').matches;
    if (chart) chartView = resize(chart);
    if (bot) botView = resize(bot);
    if (reduce) frame(0);
  }

  window.addEventListener('resize', onResize);
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      running = false;
      cancelAnimationFrame(raf);
    } else if (!reduce) {
      running = true;
      raf = requestAnimationFrame(frame);
    }
  });

  if (bot && 'IntersectionObserver' in window) {
    var seen = true;
    var io = new IntersectionObserver(function (entries) {
      seen = entries.some(function (e) { return e.isIntersecting; });
      if (!seen) {
        running = false;
        cancelAnimationFrame(raf);
      } else if (!document.hidden && !reduce) {
        running = true;
        raf = requestAnimationFrame(frame);
      }
    }, { threshold: 0.05 });
    io.observe(bot);
  }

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
    seek: function (phase) {
      seekPhase = phase;
      running = false;
      cancelAnimationFrame(raf);
      onResize();
      frame(0);
    },
    play: function () {
      seekPhase = null;
      if (!reduce) {
        running = true;
        raf = requestAnimationFrame(frame);
      }
    }
  };

  onResize();
  if (reduce) frame(0);
  else raf = requestAnimationFrame(frame);
})();
