/* Dark silk waves in the lower half, faint grey candles above,
   and a few ice-blue wireframe marks. The hex field is gone. */
(function () {
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var mobile = window.matchMedia('(max-width: 720px)').matches;
  var chart = document.getElementById('hero-chart');
  var waves = document.getElementById('waves');
  var ink = document.getElementById('ink');
  if (!chart && !waves && !ink) return;

  var VERT = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.0,1.0);}';
  var FRAG = [
    'precision mediump float;',
    'uniform vec2 uRes;',
    'uniform float uTime;',
    'void main(){',
    '  vec2 p = gl_FragCoord.xy / uRes.xy;',
    '  float y = p.y;',
    '  float x = gl_FragCoord.x / uRes.y;',
    '  float t = uTime * 0.13;',
    '  float h = sin(x * 1.65 + t) * 0.55;',
    '  h += sin(x * 3.05 - t * 0.62 + y * 1.4) * 0.28;',
    '  h += sin(y * 2.15 + t * 0.45) * 0.18;',
    '  float dx = cos(x * 1.65 + t) * 1.65 * 0.55;',
    '  dx += cos(x * 3.05 - t * 0.62 + y * 1.4) * 3.05 * 0.28;',
    '  float dy = cos(x * 3.05 - t * 0.62 + y * 1.4) * 1.4 * 0.28;',
    '  dy += cos(y * 2.15 + t * 0.45) * 2.15 * 0.18;',
    '  vec3 n = normalize(vec3(-dx * 0.45, 1.0, -dy * 0.45));',
    '  vec3 light = normalize(vec3(0.15, 0.95, 0.2));',
    '  float ndl = clamp(dot(n, light), 0.0, 1.0);',
    '  float spec = pow(ndl, 7.0);',
    '  float dune = smoothstep(-0.7, 0.75, h);',
    '  vec3 deep = vec3(0.04, 0.041, 0.052);',
    '  vec3 metal = vec3(0.13, 0.132, 0.15);',
    '  vec3 col = mix(deep, metal, dune);',
    '  col += vec3(0.78, 0.8, 0.84) * spec * 0.72;',
    '  float mask = 1.0 - smoothstep(0.28, 0.55, y);',
    '  vec3 base = vec3(0.039, 0.043, 0.063);',
    '  gl_FragColor = vec4(mix(base, col, mask), 1.0);',
    '}'
  ].join('');

  function resize(canvas, full) {
    var w = full ? Math.max(1, canvas.clientWidth || window.innerWidth) : Math.max(1, canvas.parentElement.clientWidth);
    var h = full ? Math.max(1, canvas.clientHeight || window.innerHeight) : Math.max(1, canvas.parentElement.clientHeight);
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    return { w: w, h: h, dpr: dpr };
  }

  function compile(gl, type, src) {
    var sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) return null;
    return sh;
  }

  function bootWaves(canvas) {
    var gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false });
    if (!gl) return null;
    var vs = compile(gl, gl.VERTEX_SHADER, VERT);
    var fs = compile(gl, gl.FRAGMENT_SHADER, FRAG);
    if (!vs || !fs) return null;
    var prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
    var buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    var loc = gl.getAttribLocation(prog, 'a');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    return {
      gl: gl,
      prog: prog,
      uRes: gl.getUniformLocation(prog, 'uRes'),
      uTime: gl.getUniformLocation(prog, 'uTime')
    };
  }

  var gpu = waves ? bootWaves(waves) : null;
  var wave2d = null;
  if (waves && !gpu) wave2d = waves.getContext('2d');
  var inkCtx = ink ? ink.getContext('2d') : null;
  var chartView = chart ? resize(chart, false) : null;
  var waveSize = waves ? resize(waves, true) : null;
  var inkView = ink ? resize(ink, true) : null;
  if (inkCtx) inkCtx.setTransform(inkView.dpr, 0, 0, inkView.dpr, 0, 0);
  var running = true;
  var raf = 0;
  var seekTime = null;

  function clock(now) {
    if (seekTime != null) return seekTime;
    if (reduce) return 0;
    return now || 0;
  }

  function drawGpu(time) {
    if (!gpu || !waveSize) return;
    var gl = gpu.gl;
    gl.viewport(0, 0, waves.width, waves.height);
    gl.useProgram(gpu.prog);
    gl.uniform2f(gpu.uRes, waves.width, waves.height);
    gl.uniform1f(gpu.uTime, time * 0.001);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  function drawWaveFallback(ctx, w, h, time) {
    ctx.setTransform(waveSize.dpr, 0, 0, waveSize.dpr, 0, 0);
    ctx.fillStyle = '#0A0B10';
    ctx.fillRect(0, 0, w, h);
    var base = h * 0.62;
    ctx.lineWidth = 1.25;
    for (var i = 0; i < 7; i++) {
      var y0 = base + i * (h * 0.055);
      ctx.beginPath();
      for (var x = 0; x <= w; x += 8) {
        var y = y0
          + Math.sin(x * 0.008 + time * 0.00013 + i) * (10 + i * 2)
          + Math.sin(x * 0.017 - time * 0.00008 + i * 0.6) * 6;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      var a = 0.05 + (i / 7) * 0.12;
      ctx.strokeStyle = 'rgba(196, 200, 210, ' + a.toFixed(3) + ')';
      ctx.stroke();
    }
  }

  function drawGreyChart(ctx, w, h, time) {
    ctx.clearRect(0, 0, w, h);
    var vanishX = w * 0.62;
    var horizon = h * 0.22;
    var n = mobile ? 7 : 11;
    ctx.lineWidth = 1;
    for (var i = 0; i < n; i++) {
      var depth = i / (n - 1);
      var scale = 0.3 + (1 - depth) * 0.8;
      var ground = horizon + (h * 0.7 - horizon) * Math.pow(1 - depth, 0.85);
      var x = vanishX + (i - (n - 1) / 2) * 20 * scale;
      var rise = 0.5 + 0.5 * Math.sin(time * 0.00015 + i * 0.6);
      var body = (12 + rise * 28) * scale;
      ctx.fillStyle = 'rgba(176, 182, 194, ' + (0.035 + (1 - depth) * 0.04).toFixed(3) + ')';
      ctx.fillRect(x, ground - body, Math.max(1, 3.2 * scale), body);
    }
  }

  function strokeIce(ctx, alpha, width) {
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.shadowBlur = mobile ? 6 : 10;
    ctx.shadowColor = 'rgba(127, 216, 232, 0.9)';
    ctx.strokeStyle = 'rgba(127, 216, 232, 1)';
    ctx.globalAlpha = alpha * 0.85;
    ctx.lineWidth = width + 1.3;
    ctx.stroke();
    ctx.restore();
    ctx.save();
    ctx.globalAlpha = Math.min(0.62, alpha * 1.15);
    ctx.strokeStyle = 'rgba(236, 252, 255, 1)';
    ctx.lineWidth = Math.max(0.8, width * 0.65);
    ctx.stroke();
    ctx.restore();
  }

  function markBtc(ctx, s) {
    ctx.beginPath();
    ctx.arc(0, 0, s, 0, Math.PI * 2);
    ctx.moveTo(-s * 0.12, -s * 0.52);
    ctx.lineTo(-s * 0.12, s * 0.52);
    ctx.moveTo(-s * 0.28, -s * 0.32);
    ctx.lineTo(s * 0.04, -s * 0.32);
    ctx.arc(s * 0.04, -s * 0.14, s * 0.18, -Math.PI / 2, Math.PI / 2);
    ctx.lineTo(-s * 0.28, s * 0.04);
    ctx.moveTo(-s * 0.28, s * 0.04);
    ctx.lineTo(s * 0.08, s * 0.04);
    ctx.arc(s * 0.08, s * 0.24, s * 0.2, -Math.PI / 2, Math.PI / 2);
    ctx.lineTo(-s * 0.28, s * 0.44);
  }

  function markEth(ctx, s) {
    ctx.beginPath();
    ctx.moveTo(0, -s);
    ctx.lineTo(s * 0.56, -s * 0.06);
    ctx.lineTo(0, s);
    ctx.lineTo(-s * 0.56, -s * 0.06);
    ctx.closePath();
    ctx.moveTo(-s * 0.56, -s * 0.06);
    ctx.lineTo(s * 0.56, -s * 0.06);
  }

  function markSol(ctx, s) {
    ctx.beginPath();
    for (var i = 0; i < 3; i++) {
      var y = (i - 1) * s * 0.4;
      ctx.moveTo(-s * 0.68, y - s * 0.08);
      ctx.lineTo(s * 0.52, y - s * 0.2);
      ctx.lineTo(s * 0.68, y + s * 0.08);
      ctx.lineTo(-s * 0.52, y + s * 0.2);
      ctx.closePath();
    }
  }

  function markXrp(ctx, s) {
    ctx.beginPath();
    ctx.moveTo(-s * 0.7, -s * 0.5);
    ctx.lineTo(s * 0.12, s * 0.18);
    ctx.moveTo(s * 0.7, -s * 0.5);
    ctx.lineTo(-s * 0.12, s * 0.18);
    ctx.moveTo(-s * 0.18, s * 0.12);
    ctx.quadraticCurveTo(0, s * 0.8, s * 0.18, s * 0.12);
  }

  var marks = [
    { draw: markBtc, x: 0.08, y: 0.16, depth: 0.85, phase: 0.2 },
    { draw: markEth, x: 0.9, y: 0.24, depth: 0.55, phase: 1.4 },
    { draw: markSol, x: 0.88, y: 0.78, depth: 0.4, phase: 2.2 },
    { draw: markXrp, x: 0.1, y: 0.82, depth: 0.48, phase: 2.8 }
  ];

  function drawInk(ctx, w, h, time) {
    ctx.clearRect(0, 0, w, h);
    var groups = mobile ? 2 : 3;
    for (var g = 0; g < groups; g++) {
      var depth = 0.35 + g * 0.2;
      var x0 = ((time * 0.006 * (6 + depth * 8) + g * 240) % (w + 180)) - 120;
      var y = h * (0.12 + g * 0.1);
      var alpha = 0.07 + depth * 0.04;
      ctx.strokeStyle = 'rgba(168, 174, 186, ' + alpha.toFixed(3) + ')';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (var i = 0; i < 8; i++) {
        var xx = x0 + i * 22;
        var yy = y + Math.sin(i * 0.8 + g) * 8;
        if (i === 0) ctx.moveTo(xx, yy);
        else ctx.lineTo(xx, yy);
      }
      ctx.stroke();
      var cursor = x0;
      var levels = [14, -8, 18, -6, 11];
      for (var c = 0; c < levels.length; c++) {
        var body = levels[c] * (0.7 + depth);
        var top = y + Math.min(0, body);
        ctx.strokeRect(cursor, top, 4, Math.max(2, Math.abs(body)));
        cursor += 12;
      }
    }
    for (var m = 0; m < marks.length; m++) {
      var mk = marks[m];
      var depth = mk.depth;
      var dx = Math.sin(time * 0.000045 * (0.6 + depth) + mk.phase) * 28 * depth;
      var dy = Math.cos(time * 0.000035 * (0.6 + depth) + mk.phase) * 16 * depth;
      var pulse = reduce ? 0.45 : 0.42 + 0.12 * Math.sin(time * 0.0004 + mk.phase);
      var size = (mobile ? 16 : 22) + depth * (mobile ? 8 : 12);
      ctx.save();
      ctx.translate(mk.x * w + dx, mk.y * h + dy);
      mk.draw(ctx, size);
      strokeIce(ctx, pulse * (mobile ? 0.85 : 1), mobile ? 1 : 1.15);
      ctx.restore();
    }
  }

  function frame(now) {
    if (!running && seekTime == null) return;
    var t = clock(now || 0);
    if (chartView && chart && chart.offsetParent !== null) {
      var cctx = chart.getContext('2d');
      cctx.setTransform(chartView.dpr, 0, 0, chartView.dpr, 0, 0);
      drawGreyChart(cctx, chartView.w, chartView.h, t);
    }
    if (gpu) drawGpu(t);
    else if (wave2d && waveSize) drawWaveFallback(wave2d, waveSize.w, waveSize.h, t);
    if (inkCtx && inkView) drawInk(inkCtx, inkView.w, inkView.h, t);
    if (!reduce && running) raf = requestAnimationFrame(frame);
  }

  function onResize() {
    mobile = window.matchMedia('(max-width: 720px)').matches;
    if (chart) chartView = resize(chart, false);
    if (waves) waveSize = resize(waves, true);
    if (ink) {
      inkView = resize(ink, true);
      inkCtx.setTransform(inkView.dpr, 0, 0, inkView.dpr, 0, 0);
    }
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
