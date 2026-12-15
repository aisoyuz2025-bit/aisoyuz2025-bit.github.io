/* Faint rising chart behind the title, and a full-screen particle Optimus.
   The figure keeps the reference proportions: tall, not stretched.
   Particles drift across the whole viewport, then ease in one by one. */
(function () {
  var CYCLE = 36000;
  var TRUE_ASPECT = 377 / 1065;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var mobile = window.matchMedia('(max-width: 720px)').matches;
  var chart = document.getElementById('hero-chart');
  var bot = document.getElementById('optimus');
  if (!chart && !bot) return;

  function resize(canvas, full) {
    var w = full ? Math.max(1, canvas.clientWidth || window.innerWidth) : Math.max(1, canvas.parentElement.clientWidth);
    var h = full ? Math.max(1, canvas.clientHeight || window.innerHeight) : Math.max(1, canvas.parentElement.clientHeight);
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

  var chartView = chart ? resize(chart, false) : null;
  var botView = bot ? resize(bot, true) : null;
  var aspect = TRUE_ASPECT;
  var parts = [];
  var pool = [];
  var running = true;
  var raf = 0;
  var seekU = null;

  function ease(t) {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    return t * t * (3 - 2 * t);
  }

  function cycleU(now) {
    if (seekU != null) return seekU;
    if (reduce) return 0.53;
    return (now % CYCLE) / CYCLE;
  }

  /* 0–0.09 drift, 0.09–0.42 gather, 0.42–0.64 hold, 0.64–0.97 disperse, then drift. */
  function arrival(u, delay) {
    var g0 = 0.09;
    var g1 = 0.42;
    var d0 = 0.64;
    var d1 = 0.97;
    if (u >= g1 && u < d0) return 1;
    if (u >= g0 && u < g1) {
      var start = g0 + delay * (g1 - g0) * 0.62;
      return ease((u - start) / (g1 - start));
    }
    if (u >= d0 && u < d1) {
      var leave = d0 + delay * (d1 - d0) * 0.5;
      return 1 - ease((u - leave) / (d1 - leave));
    }
    return 0;
  }

  function layoutFigure(w, h) {
    var bar = document.querySelector('.top');
    var topInset = bar ? bar.getBoundingClientRect().height : 64;
    var bottomInset = 10;
    var avail = Math.max(1, h - topInset - bottomInset);
    var figH = avail;
    var figW = figH * aspect;
    if (figW > w * 0.92) {
      figW = w * 0.92;
      figH = figW / aspect;
    }
    return {
      x: (w - figW) / 2,
      y: topInset + (avail - figH) / 2,
      w: figW,
      h: figH
    };
  }

  function flow(pt, now) {
    var t = (now || 0) * 0.0001;
    var x = pt.sx + Math.sin(t + pt.sy * 5.2 + pt.seed) * 0.04 + Math.sin(t * 0.55 + pt.seed) * 0.018;
    var y = pt.sy + Math.cos(t * 0.8 + pt.sx * 4.6 + pt.seed) * 0.035 + Math.cos(t * 0.42 + pt.seed * 1.4) * 0.016;
    x = x - Math.floor(x);
    y = y - Math.floor(y);
    if (x < 0) x += 1;
    if (y < 0) y += 1;
    return { x: x, y: y };
  }

  function drawBot(ctx, w, h, now) {
    ctx.clearRect(0, 0, w, h);
    if (!parts.length) return;
    var u = cycleU(now || 0);
    var box = layoutFigure(w, h);
    var held = u >= 0.42 && u < 0.64;
    var breath = held ? 0.86 + 0.14 * (0.5 + 0.5 * Math.sin((now || 0) * 0.00055)) : 1;
    var edgeAlpha = (mobile ? 0.34 : 0.46) * breath;
    var fillAlpha = (mobile ? 0.1 : 0.14) * breath;
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = 'rgba(176, 244, 208, ' + edgeAlpha.toFixed(3) + ')';
    var edgeSize = mobile ? 1.15 : 1.45;
    var drewFill = false;
    for (var i = 0; i < parts.length; i++) {
      var pt = parts[i];
      var a = reduce ? 1 : arrival(u, pt.delay);
      var homeX = (box.x + pt.tx * box.w) / w;
      var homeY = (box.y + pt.ty * box.h) / h;
      var nx;
      var ny;
      if (a >= 0.999) {
        nx = homeX;
        ny = homeY;
      } else if (a <= 0) {
        var drift = flow(pt, now);
        nx = drift.x;
        ny = drift.y;
      } else {
        var from = flow(pt, now);
        nx = from.x + (homeX - from.x) * a;
        ny = from.y + (homeY - from.y) * a;
      }
      var px = nx * w;
      var py = ny * h;
      if (pt.edge) {
        if (drewFill) {
          ctx.fillStyle = 'rgba(176, 244, 208, ' + edgeAlpha.toFixed(3) + ')';
          drewFill = false;
        }
        ctx.fillRect(px, py, edgeSize, edgeSize);
      } else {
        ctx.fillStyle = 'rgba(150, 206, 176, ' + fillAlpha.toFixed(3) + ')';
        drewFill = true;
        ctx.fillRect(px, py, 1, 1);
      }
    }
  }

  function frame(now) {
    if (!running && seekU == null) return;
    if (chartView && chart && chart.offsetParent !== null) drawChart(chartView.ctx, chartView.w, chartView.h, now || 0);
    if (botView) drawBot(botView.ctx, botView.w, botView.h, now || 0);
    if (!reduce && running) raf = requestAnimationFrame(frame);
  }

  function onResize() {
    var was = mobile;
    mobile = window.matchMedia('(max-width: 720px)').matches;
    if (chart) chartView = resize(chart, false);
    if (bot) botView = resize(bot, true);
    if (was !== mobile && pool.length) pickParts();
    if (reduce) frame(0);
  }

  window.addEventListener('resize', onResize);
  if (window.visualViewport) window.visualViewport.addEventListener('resize', onResize);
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
    seek: function (u) {
      seekU = u;
      running = false;
      cancelAnimationFrame(raf);
      onResize();
      frame(0);
    },
    play: function () {
      seekU = null;
      if (!reduce) {
        running = true;
        raf = requestAnimationFrame(frame);
      }
    }
  };

  function hash(n) {
    var x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  }

  function pickParts() {
    var edgeCap = mobile ? 4800 : pool.length;
    var edges = [];
    var fill = [];
    for (var i = 0; i < pool.length; i++) {
      if (pool[i].edge) edges.push(pool[i]);
      else fill.push(pool[i]);
    }
    var chosen = [];
    if (edges.length > edgeCap) {
      var step = edges.length / edgeCap;
      for (var j = 0; j < edgeCap; j++) chosen.push(edges[Math.floor(j * step)]);
    } else {
      chosen = edges.slice();
    }
    var fillCap = mobile ? 220 : fill.length;
    if (fill.length > fillCap) {
      var stepF = fill.length / fillCap;
      for (var k = 0; k < fillCap; k++) chosen.push(fill[Math.floor(k * stepF)]);
    } else {
      for (var n = 0; n < fill.length; n++) chosen.push(fill[n]);
    }
    parts = chosen;
  }

  function arm(list) {
    mobile = window.matchMedia('(max-width: 720px)').matches;
    aspect = TRUE_ASPECT;
    pool = [];
    for (var i = 0; i < list.length; i++) {
      var row = list[i];
      pool.push({
        tx: row[0] / 1000,
        ty: row[1] / 1000,
        edge: row[2] > 180,
        sx: hash(i * 2 + 1),
        sy: hash(i * 2 + 2),
        seed: hash(i * 3 + 4) * 6.28318,
        delay: hash(i * 5 + 8)
      });
    }
    pickParts();
    onResize();
    if (reduce) frame(0);
    else if (!raf) raf = requestAnimationFrame(frame);
  }

  onResize();
  if (!reduce) raf = requestAnimationFrame(frame);
  if (bot) {
    fetch('optimus-points.json').then(function (res) { return res.json(); }).then(function (data) {
      arm(data.p || []);
      window.TPScene.ready = true;
    }).catch(function () { window.TPScene.ready = false; });
  }
})();
