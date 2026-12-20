/* JugoGames – "Lauf durch die 100 Tore": reine Zeichnung, keine Daten, nichts wird gespeichert oder geladen. */
(function () {
  'use strict';
  var cv = document.getElementById('gates');
  if (!cv || !cv.getContext) return;
  var ctx = cv.getContext('2d', { alpha: false });
  if (!ctx) return;
  var hudN = document.getElementById('hudN'), hudBar = document.getElementById('hudBar');
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  var W = 0, H = 0, D = 1, hz = 0, F = 0, vx = 0, bg = null, small = false;
  var SP = 5.6, GDZ = 8, GN = 8, Z0 = 6, UNIT = 0.5, GW = 1.6, LEG = 2.3;              // Tempo, Torabstand, sichtbare Tore, erstes Tor, Rasterbreite
  var PAL = [[44, 240, 255], [255, 63, 174], [154, 99, 255], [255, 201, 74], [255, 122, 69]];
  var stars = [], embers = [], lastN = -1;

  function rgba(c, a) { return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + (a < 0 ? 0 : a > 1 ? 1 : +a.toFixed(3)) + ')'; }
  function rng(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function smooth(a, b, x) { x = (x - a) / (b - a); x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); }

  function seedThings() {
    var r = rng(7), i;
    stars = []; for (i = 0; i < (small ? 90 : 170); i++) stars.push({ x: r(), y: Math.pow(r(), 1.25), s: .5 + r() * 1.5, f: .6 + r() * 2.2, p: r() * 6.28, b: .35 + r() * .65 });
    embers = []; for (i = 0; i < (small ? 22 : 44); i++) embers.push({ x: r(), p: r(), v: .035 + r() * .07, w: .5 + r() * 1.4, r: 1.2 + r() * 2.6, a: .35 + r() * .55, c: r() });
  }

  function skyline(g, hMax, fill, edge, seed, lw) {
    var r = rng(seed), x = -8 * D, base = hz + 1, tops = [];
    while (x < W + 8 * D) {
      var bw = (16 + r() * 52) * D * (.55 + W / 1500), bh = (.22 + r() * .78) * hMax * hz;
      if (r() < .16) bh *= 1.55;
      tops.push([x, base - bh, bw]); x += bw;
    }
    g.beginPath(); g.moveTo(-10, base);
    for (var i = 0; i < tops.length; i++) { g.lineTo(tops[i][0], tops[i][1]); g.lineTo(tops[i][0] + tops[i][2], tops[i][1]); }
    g.lineTo(W + 10, base); g.closePath(); g.fillStyle = fill; g.fill();
    g.beginPath(); g.moveTo(tops[0][0], base);
    for (i = 0; i < tops.length; i++) { g.lineTo(tops[i][0], tops[i][1]); g.lineTo(tops[i][0] + tops[i][2], tops[i][1]); }
    g.lineJoin = 'miter'; g.strokeStyle = edge.replace('A', '.22'); g.lineWidth = 6 * D * lw; g.stroke();
    g.strokeStyle = edge.replace('A', '.95'); g.lineWidth = 1.5 * D * lw; g.stroke();
    // erleuchtete Fenster
    g.fillStyle = edge.replace('A', '.55');
    for (i = 0; i < tops.length; i++) {
      var t = tops[i], cols = Math.max(1, Math.floor(t[2] / (7 * D))), rows = Math.floor((base - t[1]) / (11 * D));
      for (var c = 0; c < cols; c++) for (var rr = 1; rr < rows; rr++) if (r() < .075) g.fillRect(t[0] + (c + .5) * t[2] / cols - D, t[1] + rr * 11 * D, 2 * D, 3 * D);
    }
  }

  function buildBG() {
    bg = document.createElement('canvas'); bg.width = W; bg.height = H;
    var g = bg.getContext('2d'), i;
    var sk = g.createLinearGradient(0, 0, 0, hz);
    sk.addColorStop(0, '#04020c'); sk.addColorStop(.36, '#12063a'); sk.addColorStop(.66, '#4a1180'); sk.addColorStop(.87, '#c0207e'); sk.addColorStop(1, '#ff8a3d');
    g.fillStyle = sk; g.fillRect(0, 0, W, hz + 2);
    var gl = g.createRadialGradient(vx, hz, 0, vx, hz, Math.max(W * .62, H * .7));
    gl.addColorStop(0, 'rgba(255,214,110,.78)'); gl.addColorStop(.16, 'rgba(255,140,60,.42)'); gl.addColorStop(.5, 'rgba(255,50,150,.15)'); gl.addColorStop(1, 'rgba(255,50,150,0)');
    g.fillStyle = gl; g.fillRect(0, 0, W, hz + 2);
    skyline(g, .34, '#1a0842', 'rgba(255,63,174,A)', 11, 1);
    skyline(g, .21, '#0b0425', 'rgba(44,240,255,A)', 23, 1.15);
    var fl = g.createLinearGradient(0, hz, 0, H);
    fl.addColorStop(0, '#2c0b50'); fl.addColorStop(.22, '#14063a'); fl.addColorStop(1, '#06020f');
    g.fillStyle = fl; g.fillRect(0, hz, W, H - hz);
    var hg = g.createLinearGradient(0, hz - 8 * D, 0, hz + 14 * D);
    hg.addColorStop(0, 'rgba(255,200,120,0)'); hg.addColorStop(.45, 'rgba(255,184,120,.95)'); hg.addColorStop(1, 'rgba(255,60,170,0)');
    g.fillStyle = hg; g.fillRect(0, hz - 8 * D, W, 22 * D);
  }

  function resize() {
    var r = cv.getBoundingClientRect();
    small = window.innerWidth < 700;
    D = Math.min(window.devicePixelRatio || 1, small ? 2 : 1.5);
    W = Math.max(2, Math.round(r.width * D)); H = Math.max(2, Math.round(r.height * D));
    cv.width = W; cv.height = H;
    hz = Math.round(H * (W < H ? .6 : .7)); F = (H - hz) * 1.25; vx = W / 2;
    GW = Math.min(2.4, .42 * W * 2.2 / F); UNIT = small ? .36 : .5;
    seedThings(); buildBG();
  }

  function drawStars(t) {
    for (var i = 0; i < stars.length; i++) {
      var s = stars[i], a = (.4 + .6 * (.5 + .5 * Math.sin(t * s.f + s.p))) * s.b * Math.pow(1 - s.y, .6);
      ctx.fillStyle = 'rgba(255,255,255,' + a.toFixed(3) + ')';
      var z = s.s * D; ctx.fillRect(s.x * W, s.y * hz * .86, z, z);
    }
  }

  function drawGrid(s, cx) {
    var u = UNIT * F, N = Math.ceil(W / 2 / u) + 5, i;
    var gr = ctx.createLinearGradient(0, hz, 0, H);
    gr.addColorStop(0, 'rgba(255,63,174,0)'); gr.addColorStop(.18, 'rgba(255,63,174,.40)'); gr.addColorStop(1, 'rgba(255,100,205,.95)');
    ctx.strokeStyle = gr; ctx.lineWidth = Math.max(1, D * 1.15); ctx.beginPath();
    for (i = -N; i <= N; i++) { ctx.moveTo(cx, hz); ctx.lineTo(cx + i * u, H); }
    ctx.stroke();
    var M = 34, dz = 1.55, R = M * dz;
    for (var k = 0; k < M; k++) {
      var zz = (((k * dz - s) % R) + R) % R, Z = 1 + zz, y = hz + F / Z;
      var a = Math.pow(Math.max(0, 1 - zz / R), 2.1) * .95;
      ctx.strokeStyle = 'rgba(44,240,255,' + a.toFixed(3) + ')';
      ctx.lineWidth = Math.max(1, D * 2.7 / Math.pow(Z, .55));
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }
  }

  function gate(m, Z, cx) {
    var al = Math.pow(Math.max(0, 1 - Z / (GN * GDZ + 1)), .9) * smooth(1.1, 2.2, Z);
    if (al <= .004) return;
    var sc = F / Z, hw = GW * sc, hl = LEG * sc, yb = hz + sc, col = PAL[m % PAL.length], lw = Math.max(1.6 * D, .085 * sc);
    ctx.globalCompositeOperation = 'source-over';
    ctx.beginPath(); ctx.moveTo(cx - hw, yb); ctx.lineTo(cx - hw, yb - hl); ctx.arc(cx, yb - hl, hw, Math.PI, 0, false); ctx.lineTo(cx + hw, yb);
    var g = ctx.createLinearGradient(0, yb - hl - hw, 0, yb);
    g.addColorStop(0, rgba(col, 0)); g.addColorStop(.5, rgba(col, .13 * al)); g.addColorStop(1, rgba(col, .46 * al));
    ctx.fillStyle = g; ctx.fill();
    ctx.globalCompositeOperation = 'lighter'; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.strokeStyle = rgba(col, .2 * al); ctx.lineWidth = lw * 5.6; ctx.stroke();
    ctx.strokeStyle = rgba(col, .5 * al); ctx.lineWidth = lw * 2.6; ctx.stroke();
    ctx.strokeStyle = rgba(col, .95 * al); ctx.lineWidth = lw; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,' + (.85 * al).toFixed(3) + ')'; ctx.lineWidth = Math.max(1, lw * .3); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx - hw * 1.3, yb); ctx.lineTo(cx + hw * 1.3, yb);
    ctx.strokeStyle = rgba(col, .85 * al); ctx.lineWidth = lw * .8; ctx.stroke();
  }

  function drawGates(s, cx) {
    var m0 = Math.floor((s - Z0) / GDZ), list = [], k;
    for (k = 0; k <= GN + 1; k++) { var m = m0 + k; if (m < 0) continue; var Z = m * GDZ + Z0 - s + 1; if (Z > 1 && Z < GN * GDZ + 1) list.push([m, Z]); }
    list.sort(function (a, b) { return b[1] - a[1]; });
    for (k = 0; k < list.length; k++) gate(list[k][0], list[k][1], cx);
    ctx.globalCompositeOperation = 'source-over';
  }

  function drawFlash(s, cx) {
    var m = Math.floor((s - Z0) / GDZ); if (m < 0) return;
    var f = Math.exp(-((s - (m * GDZ + Z0)) / SP) * 6.2); if (f < .02) return;
    var col = PAL[m % PAL.length], y = hz - F * .45, g = ctx.createRadialGradient(cx, y, 0, cx, y, Math.max(W, H) * .65);
    g.addColorStop(0, rgba(col, .36 * f)); g.addColorStop(1, rgba(col, 0));
    ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); ctx.globalCompositeOperation = 'source-over';
  }

  function drawEmbers(t) {
    ctx.globalCompositeOperation = 'lighter';
    for (var i = 0; i < embers.length; i++) {
      var e = embers[i], p = (t * e.v + e.p) % 1, y = H - (H - hz * .9) * p, x = e.x * W + Math.sin(t * e.w + e.p * 9) * 16 * D, a = Math.sin(p * Math.PI) * e.a, r = e.r * D;
      ctx.fillStyle = 'rgba(255,' + (140 + e.c * 90 | 0) + ',70,' + a.toFixed(3) + ')'; ctx.fillRect(x - r / 2, y - r / 2, r, r);
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  function hud(s) {
    var next = Math.floor((s - Z0) / GDZ) + 1, n = (next % 100) + 1;
    if (n === lastN) return; lastN = n;
    if (hudN) hudN.textContent = (n < 10 ? '00' : n < 100 ? '0' : '') + n;
    if (hudBar) hudBar.style.width = n + '%';
  }

  function draw(t) {
    if (!bg) return;
    var s = t * SP, cx = vx + Math.sin(t * .37) * W * .012;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'source-over'; ctx.lineCap = 'butt';
    ctx.drawImage(bg, 0, 0);
    drawStars(t); drawGrid(s, cx); drawGates(s, cx); drawEmbers(t); drawFlash(s, cx); hud(s);
  }
  window.__gatesDraw = function (t) { draw(t); };
  window.__gatesStop = function () { stop(); };

  var acc = 0, last = 0, drawn = 0, raf = 0, run = false;
  function frame(now) {
    raf = 0; if (!run) return;
    raf = requestAnimationFrame(frame);
    if (now - drawn < 15) return;
    var dt = Math.min(.05, (now - last) / 1000); last = now; drawn = now; acc += dt; draw(acc);
  }
  function start() { if (run || reduce) return; run = true; last = performance.now(); drawn = 0; raf = requestAnimationFrame(frame); }
  function stop() { run = false; if (raf) cancelAnimationFrame(raf); raf = 0; }

  resize();
  if (reduce) { draw(2.6); } else { draw(acc); }
  var rt = 0;
  window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(function () { resize(); draw(reduce ? 2.6 : acc); }, 120); });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (es) { es[0].isIntersecting && !document.hidden ? start() : stop(); }, { threshold: 0.02 }).observe(cv);
  } else start();
  document.addEventListener('visibilitychange', function () { if (document.hidden) stop(); else start(); });
})();
