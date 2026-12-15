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

  var chartView = chart ? resize(chart) : null;
  var botView = bot ? resize(bot) : null;
  var aspect = 0.35;
  var parts = [];
  var running = true;
  var raf = 0;
  var seekPhase = null;

  function ease(t) {
    return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  }

  function phaseOf(now) {
    if (seekPhase != null) return seekPhase;
    if (reduce) return 0.5;
    var u = (now % CYCLE) / CYCLE;
    if (u < 0.46) return ease(u / 0.46) * 0.5;
    if (u < 0.62) return 0.5;
    return 0.5 + ease((u - 0.62) / 0.38) * 0.5;
  }

  function layoutFigure(w, h) {
    var figH = h * 0.8;
    var figW = figH * aspect;
    if (figW > w * 0.96) {
      figW = w * 0.96;
      figH = figW / aspect;
    }
    return { x: (w - figW) / 2, y: (h - figH) / 2, w: figW, h: figH };
  }

  function drawBot(ctx, w, h, now) {
    ctx.clearRect(0, 0, w, h);
    var p = reduce ? 0.5 : phaseOf(now);
    var gather = p <= 0.5 ? p / 0.5 : 1 - (p - 0.5) / 0.5;
    if (!parts.length) return;
    var box = layoutFigure(w, h);
    var held = gather > 0.995;
    ctx.globalCompositeOperation = 'source-over';
    for (var i = 0; i < parts.length; i++) {
      var pt = parts[i];
      var x = held ? pt.tx : pt.sx + (pt.tx - pt.sx) * gather;
      var y = held ? pt.ty : pt.sy + (pt.ty - pt.sy) * gather;
      var px = box.x + x * box.w;
      var py = box.y + y * box.h;
      var edge = pt.b > 180;
      var flick = 0.88 + 0.12 * Math.sin((now || 0) * 0.002 + i * 0.41);
      if (edge) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = 'rgba(168, 255, 214, ' + (0.78 * flick).toFixed(3) + ')';
        var s = mobile ? 1.15 : 1.5;
        ctx.fillRect(px, py, s, s);
      } else {
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = 'rgba(150, 210, 176, ' + (0.18 * flick).toFixed(3) + ')';
        ctx.fillRect(px, py, 1, 1);
      }
    }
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

  function arm(list, ratio) {
    mobile = window.matchMedia('(max-width: 720px)').matches;
    var edges = [];
    var fill = [];
    for (var i = 0; i < list.length; i++) {
      if (list[i][2] > 180) edges.push(list[i]);
      else fill.push(list[i]);
    }
    var chosen = edges;
    if (mobile && fill.length > 700) {
      var stride = fill.length / 700;
      for (var j = 0; j < 700; j++) chosen.push(fill[Math.floor(j * stride)]);
    } else {
      chosen = edges.concat(fill);
    }
    aspect = ratio || 0.35;
    parts = chosen.map(function (row) {
      var ang = Math.random() * Math.PI * 2;
      var rad = 0.18 + Math.random() * 0.9;
      return {
        tx: row[0] / 1000,
        ty: row[1] / 1000,
        b: row[2],
        sx: 0.5 + Math.cos(ang) * rad * 0.62,
        sy: 0.5 + Math.sin(ang) * rad * 0.55
      };
    });
    onResize();
    if (reduce) frame(0);
    else if (!raf) raf = requestAnimationFrame(frame);
  }

  onResize();
  if (!reduce) raf = requestAnimationFrame(frame);
  if (bot) {
    fetch('optimus-points.json').then(function (res) { return res.json(); }).then(function (data) {
      arm(data.p || [], data.a);
      window.TPScene.ready = true;
    }).catch(function () { window.TPScene.ready = false; });
  }
})();
