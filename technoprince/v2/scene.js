/* 01 · Призма Горизонта — gravitational singularity.
   Time-based animation, no flicker. Canvas never blocks vertical scroll. */
(function () {
  var canvas = document.getElementById('singularity');
  if (!canvas) return;

  var ctx = canvas.getContext('2d', { alpha: false });
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var running = true;
  var raf = 0;
  var pulse = 0;
  var tiltX = 0;
  var tiltY = 0;
  var state = {
    disk: 1,
    gold: 0.28,
    cyan: 0.72,
    speed: 1,
    glow: 0.55
  };

  var STATES = {
    analysis: { disk: 1.05, gold: 0.22, cyan: 0.8, speed: 1.05, glow: 0.62 },
    search: { disk: 1.12, gold: 0.18, cyan: 0.92, speed: 1.25, glow: 0.7 },
    data: { disk: 0.96, gold: 0.34, cyan: 0.64, speed: 0.9, glow: 0.5 },
    learn: { disk: 1.0, gold: 0.46, cyan: 0.58, speed: 0.82, glow: 0.48 },
    auto: { disk: 1.08, gold: 0.2, cyan: 0.86, speed: 1.15, glow: 0.66 },
    wait: { disk: 0.88, gold: 0.16, cyan: 0.5, speed: 0.55, glow: 0.36 },
    symbiosis: { disk: 1.1, gold: 0.4, cyan: 0.78, speed: 1.0, glow: 0.74 }
  };

  function resize() {
    var css = Math.max(240, Math.min(canvas.clientWidth || 320, 420));
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(css * dpr);
    canvas.height = Math.round(css * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return css;
  }

  var size = resize();

  function lerp(a, b, t) { return a + (b - a) * t; }

  function setState(name) {
    var next = STATES[name] || STATES.analysis;
    state.target = next;
  }

  function touch() {
    pulse = 1;
  }

  function drawDisk(cx, cy, rx, ry, rot, color, width, alpha) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.strokeStyle = color;
    ctx.globalAlpha = alpha;
    ctx.lineWidth = width;
    ctx.stroke();
    ctx.restore();
  }

  function drawHalfDisk(cx, cy, rx, ry, rot, front) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.beginPath();
    if (front) ctx.ellipse(0, 0, rx, ry, 0, 0.08, Math.PI - 0.08);
    else ctx.ellipse(0, 0, rx, ry, 0, Math.PI + 0.08, Math.PI * 2 - 0.08);
    ctx.strokeStyle = front ? 'rgba(155, 231, 255, 0.95)' : 'rgba(90, 150, 230, 0.45)';
    ctx.lineWidth = front ? 2.2 : 1.4;
    ctx.stroke();
    ctx.restore();
  }

  function frame(now) {
    if (!running) return;
    var t = (now || 0) * 0.001;
    if (state.target) {
      state.disk = lerp(state.disk, state.target.disk, 0.06);
      state.gold = lerp(state.gold, state.target.gold, 0.06);
      state.cyan = lerp(state.cyan, state.target.cyan, 0.06);
      state.speed = lerp(state.speed, state.target.speed, 0.06);
      state.glow = lerp(state.glow, state.target.glow, 0.06);
    }
    pulse *= 0.94;

    var w = size;
    var h = size;
    var cx = w * 0.5 + tiltX * 8;
    var cy = h * 0.5 + tiltY * 6;
    var core = w * 0.145;
    var rot = -0.38 + Math.sin(t * 0.15) * 0.015;

    ctx.fillStyle = '#07090D';
    ctx.fillRect(0, 0, w, h);

    var glow = ctx.createRadialGradient(cx, cy, core * 0.4, cx, cy, w * 0.48);
    glow.addColorStop(0, 'rgba(80, 150, 255, ' + (0.16 + state.glow * 0.12 + pulse * 0.1).toFixed(3) + ')');
    glow.addColorStop(0.45, 'rgba(40, 80, 140, 0.08)');
    glow.addColorStop(1, 'rgba(7, 9, 13, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    var spin = reduce ? 0 : t * 0.35 * state.speed;
    for (var i = 0; i < 42; i++) {
      var a = spin + i * 0.42;
      var rad = w * (0.28 + (i % 7) * 0.018) * state.disk;
      var x = cx + Math.cos(a) * rad;
      var y = cy + Math.sin(a) * rad * 0.34;
      ctx.fillStyle = i % 5 === 0 ? 'rgba(228, 201, 138, 0.55)' : 'rgba(126, 182, 255, 0.35)';
      ctx.fillRect(x, y, 1.2, 1.2);
    }

    drawHalfDisk(cx, cy, w * 0.40 * state.disk, w * 0.125 * state.disk, rot, false);
    drawDisk(cx, cy, w * 0.36 * state.disk, w * 0.108 * state.disk, rot, 'rgba(126,182,255,0.55)', 1.4, 0.7);
    drawDisk(cx, cy, w * 0.32 * state.disk, w * 0.092 * state.disk, rot, 'rgba(155,231,255,' + state.cyan.toFixed(2) + ')', 1.6, 0.8);
    drawDisk(cx, cy, w * 0.275 * state.disk, w * 0.078 * state.disk, rot, 'rgba(228,201,138,' + state.gold.toFixed(2) + ')', 1.1, 0.7);

    ctx.beginPath();
    ctx.arc(cx, cy, core, 0, Math.PI * 2);
    ctx.fillStyle = '#000';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(cx, cy, core + 2.2 + pulse * 2.4, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(244, 247, 250, ' + (0.82 + pulse * 0.18).toFixed(3) + ')';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, core + 6.5, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(126, 182, 255, ' + (0.28 + state.glow * 0.25).toFixed(3) + ')';
    ctx.lineWidth = 3.2;
    ctx.stroke();

    drawHalfDisk(cx, cy, w * 0.40 * state.disk, w * 0.125 * state.disk, rot, true);
    drawDisk(cx, cy, w * 0.345 * state.disk, w * 0.10 * state.disk, rot, 'rgba(155,231,255,0.9)', 1.8, 0.95);
    drawDisk(cx, cy, w * 0.30 * state.disk, w * 0.084 * state.disk, rot, 'rgba(228,201,138,0.55)', 1.2, 0.75);

    if (!reduce) raf = requestAnimationFrame(frame);
  }

  function onResize() {
    size = resize();
    if (reduce) frame(0);
  }

  canvas.style.touchAction = 'pan-y';
  canvas.addEventListener('pointerdown', function () { touch(); }, { passive: true });

  var stage = document.getElementById('singularity-stage');
  if (stage) {
    stage.addEventListener('pointermove', function (event) {
      if (event.pointerType === 'touch') return;
      var rect = stage.getBoundingClientRect();
      tiltX = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
      tiltY = ((event.clientY - rect.top) / rect.height - 0.5) * 2;
    }, { passive: true });
    stage.addEventListener('pointerleave', function () { tiltX = 0; tiltY = 0; }, { passive: true });
  }

  var tap = document.getElementById('touch-singularity');
  if (tap) tap.addEventListener('click', touch);

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      running = false;
      cancelAnimationFrame(raf);
    } else if (!reduce) {
      running = true;
      raf = requestAnimationFrame(frame);
    }
  });

  window.addEventListener('resize', onResize);
  window.TPSingularity = { setState: setState, touch: touch, ready: true };
  setState('analysis');
  onResize();
  if (reduce) frame(0);
  else raf = requestAnimationFrame(frame);
})();
