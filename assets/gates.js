/* GLOBRUN – «Lauf durch die 100 Tore»: reine Zeichnung im Browser. Keine Daten, nichts wird gespeichert oder geladen. */
(function () {
  'use strict';
  var cv = document.getElementById('gates');
  if (!cv || !cv.getContext) return;
  var ctx = cv.getContext('2d', { alpha: false });
  if (!ctx) return;
  var root = document.documentElement, hero = document.getElementById('hero') || cv.parentNode;
  var elN = document.getElementById('hudN'), elBar = document.getElementById('hudBar'), elW = document.getElementById('hudW'), elSkip = document.getElementById('hudSkip'), elSkipT = document.getElementById('hudSkipT');
  var reduce = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);

  var TOTAL = 100;                                   // Anzahl Tore
  var GDZ = 7, GN = 8, NEST = 4;                     // Torabstand, sichtbare Tore, Tore mit eigener Welt im Durchblick
  var W = 0, H = 0, D = 1, hz = 0, F = 0, vx = 0, UNIT = .5, GW = 2.4, LEG = 2.5, small = false;

  /* ---------- Farben ---------- */
  function hex(h) { h = h.charAt(0) === '#' ? h.slice(1) : h; if (h.length === 3) h = h.replace(/./g, '$&$&'); var n = parseInt(h, 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
  function rgb2hsl(c) {
    var r = c[0] / 255, g = c[1] / 255, b = c[2] / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), h = 0, s = 0, l = (mx + mn) / 2, d = mx - mn;
    if (d) { s = l > .5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h /= 6; }
    return [h, s, l];
  }
  function hsl2rgb(a) {
    var h = a[0], s = a[1], l = a[2];
    if (!s) { var v = Math.round(l * 255); return [v, v, v]; }
    var q = l < .5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
    function f(t) { t = ((t % 1) + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < .5 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; }
    return [Math.round(f(h + 1 / 3) * 255), Math.round(f(h) * 255), Math.round(f(h - 1 / 3) * 255)];
  }
  function shift(c, deg) { if (!deg) return c; var a = rgb2hsl(c); a[0] = ((a[0] + deg / 360) % 1 + 1) % 1; return hsl2rgb(a); }
  function mix(a, b, t) { return [Math.round(a[0] + (b[0] - a[0]) * t), Math.round(a[1] + (b[1] - a[1]) * t), Math.round(a[2] + (b[2] - a[2]) * t)]; }
  function css(c, a) { return a === undefined || a >= 1 ? 'rgb(' + c[0] + ',' + c[1] + ',' + c[2] + ')' : 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + (a < 0 ? 0 : +a.toFixed(3)) + ')'; }
  function rng(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function smooth(a, b, x) { x = (x - a) / (b - a); x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }

  /* ---------- Zeichenhilfen (für die Welt-Bilder) ---------- */
  function vgrad(g, y0, y1, stops) { var gr = g.createLinearGradient(0, y0, 0, y1); for (var i = 0; i < stops.length; i++) gr.addColorStop(stops[i][0], stops[i][1]); return gr; }
  function neon(g, fill, c, lw, a) {                    // Pfad ist gesetzt: füllen und mit Neon-Rand versehen
    a = a === undefined ? 1 : a;
    if (fill) { g.fillStyle = fill; g.fill(); }
    g.lineJoin = 'round'; g.lineCap = 'round';
    g.strokeStyle = css(c, .22 * a); g.lineWidth = 6 * D * lw; g.stroke();
    g.strokeStyle = css(c, .95 * a); g.lineWidth = 1.5 * D * lw; g.stroke();
  }
  function lineStrip(g, pts) { g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (var i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]); }

  function city(G, hMax, fill, edge, seed, lw, style) {
    var g = G.g, r = rng(seed), x = -8 * D, base = hz + 1, tops = [], i, t, c, rr;
    while (x < W + 8 * D) {
      var bw = (16 + r() * 52) * D * (.55 + W / 1500), bh = (.22 + r() * .78) * hMax * hz;
      if (r() < .16) bh *= 1.55;
      tops.push([x, base - bh, bw, r()]); x += bw;
    }
    g.beginPath(); g.moveTo(-10, base);
    for (i = 0; i < tops.length; i++) {
      t = tops[i]; g.lineTo(t[0], t[1]);
      if (style === 'spire' && t[3] > .6) { g.lineTo(t[0] + t[2] * .46, t[1]); g.lineTo(t[0] + t[2] * .5, t[1] - t[2] * 1.7 - 12 * D); g.lineTo(t[0] + t[2] * .54, t[1]); }
      else if (style === 'tier' && t[3] > .38) {
        var h2 = t[2] * (.35 + t[3] * .5), h3 = t[2] * (.3 + t[3] * .4);
        g.lineTo(t[0] + t[2] * .14, t[1]); g.lineTo(t[0] + t[2] * .14, t[1] - h2); g.lineTo(t[0] + t[2] * .3, t[1] - h2); g.lineTo(t[0] + t[2] * .3, t[1] - h2 - h3);
        if (t[3] > .8) { g.lineTo(t[0] + t[2] * .47, t[1] - h2 - h3); g.lineTo(t[0] + t[2] * .5, t[1] - h2 - h3 - t[2] * 1.6 - 10 * D); g.lineTo(t[0] + t[2] * .53, t[1] - h2 - h3); }
        g.lineTo(t[0] + t[2] * .7, t[1] - h2 - h3); g.lineTo(t[0] + t[2] * .7, t[1] - h2); g.lineTo(t[0] + t[2] * .86, t[1] - h2); g.lineTo(t[0] + t[2] * .86, t[1]);
      }
      g.lineTo(t[0] + t[2], t[1]);
    }
    g.lineTo(W + 10, base); g.closePath();
    neon(g, css(fill), edge, lw);
    g.fillStyle = css(edge, .55);
    for (i = 0; i < tops.length; i++) {
      t = tops[i]; var cols = Math.max(1, Math.floor(t[2] / (7 * D))), rows = Math.floor((base - t[1]) / (11 * D));
      for (c = 0; c < cols; c++) for (rr = 1; rr < rows; rr++) if (r() < .075) g.fillRect(t[0] + (c + .5) * t[2] / cols - D, t[1] + rr * 11 * D, 2 * D, 3 * D);
    }
  }
  function ridge(G, amp, waves, fill, edge, lw, seed, off) {          // sanfte Hügel / Dünen
    var g = G.g, r = rng(seed), p1 = r() * 6.28, p2 = r() * 6.28, k1 = 6.2832 * waves / W, k2 = k1 * 2.7, base = hz + 1, x, st = 5 * D;
    g.beginPath(); g.moveTo(-10, base);
    for (x = -10; x <= W + 10 + st; x += st) g.lineTo(x, base - amp * (.5 + .3 * Math.sin(x * k1 + p1 + (off || 0)) + .2 * Math.sin(x * k2 + p2)));
    g.lineTo(W + 10, base); g.closePath();
    neon(g, vgrad(g, base - amp * 1.1, base, [[0, css(fill)], [1, css(mix(fill, [0, 0, 0], .5))]]), edge, lw);
  }
  function sun(G, cx, cy, r, c0, c1, stripes) {
    var g = G.g, h = g.createRadialGradient(cx, cy, r * .55, cx, cy, r * 2.6);
    h.addColorStop(0, css(c1, .42)); h.addColorStop(.5, css(c1, .12)); h.addColorStop(1, css(c1, 0));
    g.fillStyle = h; g.fillRect(cx - r * 2.6, cy - r * 2.6, r * 5.2, r * 5.2);
    var s = document.createElement('canvas'); s.width = s.height = Math.ceil(r * 2); var sg = s.getContext('2d');
    var gr = sg.createLinearGradient(0, 0, 0, r * 2); gr.addColorStop(0, css(c0)); gr.addColorStop(1, css(c1));
    sg.fillStyle = gr; sg.beginPath(); sg.arc(r, r, r, 0, 6.2832); sg.fill();
    if (stripes) { sg.globalCompositeOperation = 'destination-out'; for (var i = 0; i < 7; i++) sg.fillRect(0, r * (.98 + i * .145), r * 2, r * (.015 + i * .014)); }
    g.drawImage(s, cx - r, cy - r);
  }
  function moon(G, cx, cy, r, c, crater) {
    var g = G.g, h = g.createRadialGradient(cx, cy, r * .8, cx, cy, r * 3.2);
    h.addColorStop(0, css(c, .3)); h.addColorStop(1, css(c, 0)); g.fillStyle = h; g.fillRect(cx - r * 3.2, cy - r * 3.2, r * 6.4, r * 6.4);
    g.save(); g.beginPath(); g.arc(cx, cy, r, 0, 6.2832); g.clip();
    var gr = g.createLinearGradient(cx - r, cy - r, cx + r, cy + r); gr.addColorStop(0, css(mix(c, [255, 255, 255], .55))); gr.addColorStop(1, css(c));
    g.fillStyle = gr; g.fillRect(cx - r, cy - r, r * 2, r * 2);
    if (crater) { var rr = rng(5); g.fillStyle = 'rgba(40,40,80,.16)'; for (var i = 0; i < 9; i++) { g.beginPath(); g.arc(cx + (rr() - .5) * r * 1.4, cy + (rr() - .5) * r * 1.4, r * (.05 + rr() * .13), 0, 6.2832); g.fill(); } }
    g.restore();
  }
  function aurora(G, c1, c2, seed) {
    var g = G.g, r = rng(seed), k, x;
    g.save(); g.globalCompositeOperation = 'lighter';
    for (k = 0; k < 4; k++) {
      var y0 = hz * (.14 + k * .09 + r() * .05), amp = hz * (.03 + r() * .045), ph = r() * 6.28, fr = 2 + r() * 2.5, col = k % 2 ? c2 : c1, hgt = hz * (.34 + r() * .16);
      g.beginPath(); g.moveTo(0, y0);
      for (x = 0; x <= W + 12 * D; x += 12 * D) g.lineTo(x, y0 + Math.sin(x / W * fr * 6.28 + ph) * amp + Math.sin(x / W * 11 + ph) * amp * .25);
      g.lineTo(W, y0 + hgt); g.lineTo(0, y0 + hgt); g.closePath();
      var gr = g.createLinearGradient(0, y0 - amp, 0, y0 + hgt); gr.addColorStop(0, css(col, 0)); gr.addColorStop(.22, css(col, .2)); gr.addColorStop(1, css(col, 0));
      g.fillStyle = gr; g.fill();
      g.strokeStyle = css(col, .07); g.lineWidth = Math.max(1, D * 1.5); g.beginPath(); for (x = 0; x < W; x += 9 * D) { var yy = y0 + Math.sin(x / W * fr * 6.28 + ph) * amp; g.moveTo(x, yy); g.lineTo(x + Math.sin(x * .02) * 6 * D, yy + hgt * (.35 + .4 * Math.abs(Math.sin(x * .013 + k)))); } g.stroke();
    }
    g.restore();
  }
  function peak(G, cx, h, half, jag, seed, fill, edge, lw, snowC) {
    var g = G.g, r = rng(seed), base = hz + 1, N = 15, i, t, pts = [[cx - half, base]];
    for (i = 1; i < N; i++) { t = i / N; pts.push([cx - half * (1 - t) + (r() - .5) * half * jag * (1 - t * .6), base - h * Math.pow(t, 1.16) + (r() - .5) * h * .03]); }
    var ay = base - h; pts.push([cx + (r() - .5) * half * .05, ay]);
    for (i = N - 1; i >= 1; i--) { t = i / N; pts.push([cx + half * (1 - t) + (r() - .5) * half * jag * (1 - t * .6), base - h * Math.pow(t, 1.16) + (r() - .5) * h * .03]); }
    pts.push([cx + half, base]);
    lineStrip(g, pts); g.closePath();
    g.fillStyle = vgrad(g, ay, base, [[0, css(fill)], [1, css(mix(fill, [0, 0, 0], .45))]]); g.fill();
    if (snowC) {
      g.save(); g.clip(); var yy = ay + h * .4; g.beginPath(); g.moveTo(cx - half * 2, ay - 10); g.lineTo(cx + half * 2, ay - 10); g.lineTo(cx + half * 2, yy);
      for (var x = cx + half * 2; x > cx - half * 2; x -= half * .06) g.lineTo(x, yy + (r() - .35) * h * .14 - Math.abs(x - cx) * .12);
      g.closePath(); g.fillStyle = vgrad(g, ay, yy + h * .1, [[0, css(snowC, .95)], [1, css(snowC, .25)]]); g.fill(); g.restore();
    }
    lineStrip(g, pts); neon(g, null, edge, lw);
  }
  function fuji(G, cx, h, half, fill, edge, snowC) {
    var g = G.g, base = hz + 1, top = base - h, tw = half * .13, r = rng(9);
    g.beginPath(); g.moveTo(cx - half, base); g.quadraticCurveTo(cx - half * .3, base - h * .3, cx - tw, top); g.lineTo(cx + tw, top); g.quadraticCurveTo(cx + half * .3, base - h * .3, cx + half, base); g.closePath();
    g.fillStyle = vgrad(g, top, base, [[0, css(fill)], [1, css(mix(fill, [0, 0, 0], .5))]]); g.fill();
    g.save(); g.clip(); var yy = top + h * .26; g.beginPath(); g.moveTo(cx - half, top - 4); g.lineTo(cx + half, top - 4); g.lineTo(cx + half, yy);
    for (var x = cx + half; x > cx - half; x -= half * .075) g.lineTo(x, yy + (r() - .2) * h * .12 + Math.abs(x - cx) * .1);
    g.closePath(); g.fillStyle = vgrad(g, top, yy + h * .08, [[0, css(snowC, .95)], [1, css(snowC, .22)]]); g.fill(); g.restore();
    g.beginPath(); g.moveTo(cx - half, base); g.quadraticCurveTo(cx - half * .3, base - h * .3, cx - tw, top); g.lineTo(cx + tw, top); g.quadraticCurveTo(cx + half * .3, base - h * .3, cx + half, base); neon(g, null, edge, 1);
  }
  function pyramid(G, cx, w, fill, edge) {
    var g = G.g, h = w * .64, base = hz + 1;
    g.beginPath(); g.moveTo(cx - w / 2, base); g.lineTo(cx, base - h); g.lineTo(cx + w / 2, base); g.closePath();
    g.fillStyle = vgrad(g, base - h, base, [[0, css(mix(fill, edge, .22))], [1, css(mix(fill, [0, 0, 0], .35))]]); g.fill();
    g.beginPath(); g.moveTo(cx, base - h); g.lineTo(cx + w / 2, base); g.lineTo(cx + w * .02, base); g.closePath(); g.fillStyle = css(edge, .13); g.fill();
    g.beginPath(); g.moveTo(cx - w / 2, base); g.lineTo(cx, base - h); g.lineTo(cx + w / 2, base); neon(g, null, edge, .9);
  }
  function pagoda(G, cx, h, fill, edge) {
    var g = G.g, base = hz + 1, n = 5, th = h / (n + .6), y = base, i;
    for (i = 0; i < n; i++) {
      var bw = th * (1.5 - i * .17), rw = bw * 1.28, bh = th * .66, ry = y - bh;
      g.beginPath(); g.rect(cx - bw / 2, ry, bw, bh); neon(g, css(fill), edge, .6, .8);
      g.beginPath(); g.moveTo(cx - rw, ry + th * .26); g.quadraticCurveTo(cx - rw * .55, ry + th * .2, cx - rw * .26, ry - th * .12); g.lineTo(cx + rw * .26, ry - th * .12); g.quadraticCurveTo(cx + rw * .55, ry + th * .2, cx + rw, ry + th * .26); g.quadraticCurveTo(cx, ry + th * .36, cx - rw, ry + th * .26); g.closePath();
      neon(g, css(fill), edge, .8); y = ry - th * .1;
    }
    g.beginPath(); g.moveTo(cx, y); g.lineTo(cx, y - th * .9); neon(g, null, edge, .8);
  }
  function eiffel(G, cx, h, bw, fill, edge) {
    var g = G.g, base = hz + 1, n = 30, i, L = [], R = [];
    function hw(t) { return bw * Math.pow(1 - t, 2.6) + h * .014 * (1 - t) + h * .004; }
    for (i = 0; i <= n; i++) { var t = i / n; L.push([cx - hw(t), base - t * h]); R.push([cx + hw(t), base - t * h]); }
    g.beginPath(); g.moveTo(L[0][0], L[0][1]); for (i = 1; i <= n; i++) g.lineTo(L[i][0], L[i][1]); for (i = n; i >= 0; i--) g.lineTo(R[i][0], R[i][1]); g.closePath();
    var aw = hw(0) * .6, ah = h * .17; g.moveTo(cx - aw, base); g.bezierCurveTo(cx - aw, base - ah * 1.4, cx + aw, base - ah * 1.4, cx + aw, base); g.closePath();
    g.fillStyle = css(fill); g.fill('evenodd');
    g.save(); g.beginPath(); g.moveTo(L[0][0], L[0][1]); for (i = 1; i <= n; i++) g.lineTo(L[i][0], L[i][1]); for (i = n; i >= 0; i--) g.lineTo(R[i][0], R[i][1]); g.closePath(); g.clip();
    g.strokeStyle = css(edge, .3); g.lineWidth = Math.max(1, D * .9); g.beginPath();
    for (i = 0; i < 9; i++) { var t0 = i * .105, t1 = t0 + .105; g.moveTo(cx - hw(t0), base - t0 * h); g.lineTo(cx + hw(t1), base - t1 * h); g.moveTo(cx + hw(t0), base - t0 * h); g.lineTo(cx - hw(t1), base - t1 * h); }
    g.stroke(); g.restore();
    g.beginPath(); g.moveTo(L[0][0], L[0][1]); for (i = 1; i <= n; i++) g.lineTo(L[i][0], L[i][1]); neon(g, null, edge, 1);
    g.beginPath(); g.moveTo(R[0][0], R[0][1]); for (i = 1; i <= n; i++) g.lineTo(R[i][0], R[i][1]); neon(g, null, edge, 1);
    g.beginPath(); g.moveTo(cx - aw, base); g.bezierCurveTo(cx - aw, base - ah * 1.4, cx + aw, base - ah * 1.4, cx + aw, base); neon(g, null, edge, .8);
    g.fillStyle = css(edge, .95); [.27, .55].forEach(function (tt) { var w2 = hw(tt) + 3.5 * D; g.fillRect(cx - w2, base - tt * h - 2 * D, w2 * 2, 3.6 * D); });
    g.beginPath(); g.moveTo(cx, base - h); g.lineTo(cx, base - h * 1.08); neon(g, null, edge, .8);
    var bx = cx, by = base - h * 1.01, bm = g.createRadialGradient(bx, by, 0, bx, by, h * .1); bm.addColorStop(0, css(mix(edge, [255, 255, 255], .6), .95)); bm.addColorStop(1, css(edge, 0)); g.fillStyle = bm; g.fillRect(bx - h * .1, by - h * .1, h * .2, h * .2);
    g.save(); g.globalCompositeOperation = 'lighter'; var bg = g.createLinearGradient(bx, by, bx - W * .12, by - H * .5); bg.addColorStop(0, css(edge, .2)); bg.addColorStop(1, css(edge, 0));
    g.fillStyle = bg; g.beginPath(); g.moveTo(bx, by); g.lineTo(bx - W * .17, by - H * .5); g.lineTo(bx - W * .05, by - H * .52); g.closePath(); g.fill(); g.restore();
  }
  function needle(G, x, h, w, fill, edge, lw) {
    var g = G.g, base = hz + 1, tiers = 7, i, y = base, th = h * .72 / tiers, ws = [];
    g.beginPath(); g.moveTo(x - w, base);
    for (i = 0; i < tiers; i++) { var wi = w * (1 - i / tiers * .78), yi = base - i * th; ws.push(wi); g.lineTo(x - wi, yi); g.lineTo(x - wi, yi - th); if (i < tiers - 1) g.lineTo(x - w * (1 - (i + 1) / tiers * .78), yi - th); }
    var wt = w * (1 - (tiers - 1) / tiers * .78) * .5; g.lineTo(x - wt * .3, base - tiers * th); g.lineTo(x, base - h); g.lineTo(x + wt * .3, base - tiers * th);
    for (i = tiers - 1; i >= 0; i--) { var wj = w * (1 - i / tiers * .78), yj = base - i * th; if (i < tiers - 1) g.lineTo(x + w * (1 - (i + 1) / tiers * .78), yj - th); g.lineTo(x + wj, yj - th); g.lineTo(x + wj, yj); }
    g.lineTo(x + w, base); g.closePath();
    neon(g, vgrad(g, base - h, base, [[0, css(mix(fill, edge, .18))], [1, css(fill)]]), edge, lw);
    g.strokeStyle = css(edge, .55); g.lineWidth = Math.max(1, D); g.beginPath();
    for (i = 1; i < tiers; i++) { g.moveTo(x - ws[i], base - i * th); g.lineTo(x + ws[i], base - i * th); } g.stroke();
  }
  function spikes(G, hMax, fill, edge, seed, lw, dens) {
    var g = G.g, r = rng(seed), base = hz + 1, x = -20 * D;
    while (x < W + 20 * D) {
      var hh = hMax * hz * (.18 + Math.pow(r(), 1.6) * .82), ww = hh * (.28 + r() * .3), sk = (r() - .5) * ww * .6;
      g.beginPath(); g.moveTo(x - ww / 2, base); g.lineTo(x + sk, base - hh); g.lineTo(x + ww / 2, base); g.closePath();
      neon(g, vgrad(g, base - hh, base, [[0, css(mix(fill, edge, .3))], [1, css(fill)]]), edge, lw);
      g.beginPath(); g.moveTo(x + sk, base - hh); g.lineTo(x + ww / 2, base); g.lineTo(x + sk * .3, base); g.closePath(); g.fillStyle = css(edge, .1); g.fill();
      x += ww * (.45 + r() * .5) / (dens || 1);
    }
  }
  function volcano(G, cx, h, half, fill, edge, lava) {
    var g = G.g, base = hz + 1, top = base - h, cw = half * .2, r = rng(4), i;
    var sm = g.createRadialGradient(cx, top - h * .5, 0, cx, top - h * .5, h * 1.3); sm.addColorStop(0, css(lava, .3)); sm.addColorStop(1, css(lava, 0)); g.fillStyle = sm; g.fillRect(cx - h * 1.4, top - h * 1.9, h * 2.8, h * 2.4);
    for (i = 0; i < 9; i++) { var px = cx + (r() - .3) * h * .5 + i * h * .06, py = top - h * (.12 + i * .13), pr = h * (.12 + i * .04), pg = g.createRadialGradient(px, py, 0, px, py, pr); pg.addColorStop(0, 'rgba(34,7,4,.5)'); pg.addColorStop(1, 'rgba(34,7,4,0)'); g.fillStyle = pg; g.fillRect(px - pr, py - pr, pr * 2, pr * 2); }
    g.beginPath(); g.moveTo(cx - half, base); g.quadraticCurveTo(cx - half * .35, base - h * .5, cx - cw, top); g.lineTo(cx + cw, top); g.quadraticCurveTo(cx + half * .35, base - h * .5, cx + half, base); g.closePath();
    g.fillStyle = vgrad(g, top, base, [[0, css(mix(fill, lava, .3))], [1, css(fill)]]); g.fill();
    g.beginPath(); g.moveTo(cx - half, base); g.quadraticCurveTo(cx - half * .35, base - h * .5, cx - cw, top); neon(g, null, edge, 1);
    g.beginPath(); g.moveTo(cx + cw, top); g.quadraticCurveTo(cx + half * .35, base - h * .5, cx + half, base); neon(g, null, edge, 1);
    g.save(); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
    for (i = 0; i < 4; i++) { var sx = cx + (r() - .5) * cw * 1.5, ex = sx + (r() - .5) * half * .7; g.strokeStyle = css(lava, .85); g.lineWidth = 2.2 * D; g.beginPath(); g.moveTo(sx, top + 2 * D); g.quadraticCurveTo((sx + ex) / 2 + (r() - .5) * half * .1, top + h * .45, ex, base - h * .02); g.stroke(); g.strokeStyle = css(lava, .22); g.lineWidth = 8 * D; g.stroke(); }
    var cg = g.createRadialGradient(cx, top, 0, cx, top, cw * 2.2); cg.addColorStop(0, css(mix(lava, [255, 255, 200], .5), .95)); cg.addColorStop(1, css(lava, 0)); g.fillStyle = cg; g.fillRect(cx - cw * 2.2, top - cw * 2.2, cw * 4.4, cw * 4.4);
    g.restore();
  }
  function palm(G, x, h, lean, col, edge, seed) {
    var g = G.g, r = rng(seed), by = hz + h * .06, tx = x + lean, ty = by - h, i;
    g.lineCap = 'round'; g.lineJoin = 'round';
    g.strokeStyle = css(col); g.lineWidth = h * .05; g.beginPath(); g.moveTo(x, by); g.quadraticCurveTo(x + lean * .1, by - h * .55, tx, ty); g.stroke();
    g.strokeStyle = css(edge, .5); g.lineWidth = Math.max(1, D); g.beginPath(); g.moveTo(x + h * .02, by); g.quadraticCurveTo(x + lean * .1 + h * .02, by - h * .55, tx + h * .01, ty); g.stroke();
    var L = h * .52, n = 9;
    for (i = 0; i < n; i++) {
      var a = Math.PI * (1.05 + .9 * i / (n - 1)) + (r() - .5) * .12, len = L * (.8 + r() * .35), ex = tx + Math.cos(a) * len, ey = ty + Math.sin(a) * len * .5 + len * .42, cx = tx + Math.cos(a) * len * .55, cy = ty + Math.sin(a) * len * .8 - len * .12;
      g.strokeStyle = css(col); g.lineWidth = h * .034; g.beginPath(); g.moveTo(tx, ty); g.quadraticCurveTo(cx, cy, ex, ey); g.stroke();
      g.strokeStyle = css(col); g.lineWidth = Math.max(1, D * 1.3); g.beginPath(); var sg = Math.cos(a) < 0 ? -1 : 1;
      for (var j = 2; j < 12; j++) { var tt = j / 12, px = (1 - tt) * (1 - tt) * tx + 2 * (1 - tt) * tt * cx + tt * tt * ex, py = (1 - tt) * (1 - tt) * ty + 2 * (1 - tt) * tt * cy + tt * tt * ey, ll = len * .17 * (1 - tt * .5); g.moveTo(px, py); g.lineTo(px + sg * ll * .35, py + ll); g.moveTo(px, py); g.lineTo(px - sg * ll * .12, py + ll * .95); }
      g.stroke();
      g.strokeStyle = css(edge, .55); g.lineWidth = Math.max(1, D * 1.1); g.beginPath(); g.moveTo(tx, ty); g.quadraticCurveTo(cx, cy - 2 * D, ex, ey); g.stroke();
    }
    g.fillStyle = css(col); g.beginPath(); g.arc(tx, ty, h * .03, 0, 6.2832); g.fill();
  }
  function tree(G, x, w, fill, edge, seed) {                          // riesiger Urwald-Baum (Stamm + Krone), reicht über den Bildrand
    var g = G.g, r = rng(seed), top = -10, b = hz, fl = hz + (H - hz) * .16, i;
    g.beginPath(); g.moveTo(x - w * .5, top); g.lineTo(x + w * .5, top); g.lineTo(x + w * .64, b); g.lineTo(x + w * 1.7, fl); g.lineTo(x - w * 1.7, fl); g.lineTo(x - w * .64, b); g.closePath();
    neon(g, vgrad(g, 0, fl, [[0, css(mix(fill, edge, .08))], [1, css(fill)]]), edge, .7, .8);
    g.fillStyle = css(fill); for (i = 0; i < 9; i++) { g.beginPath(); g.arc(x + (r() - .5) * w * 5, hz * (.04 + r() * .3), w * (1.3 + r() * 1.7), 0, 6.2832); g.fill(); }
    g.strokeStyle = css(edge, .35); g.lineWidth = Math.max(1, D * 1.2); for (i = 0; i < 4; i++) { var vx0 = x + (r() - .5) * w * 4; g.beginPath(); g.moveTo(vx0, hz * .25); g.bezierCurveTo(vx0 + w * .4, hz * .5, vx0 - w * .3, hz * .7, vx0 + (r() - .5) * w * .5, hz * (.75 + r() * .2)); g.stroke(); }
  }

  /* ---------- Die Welten ---------- */
  function pines(G, hFrac, fill, edge, seed) {
    var g = G.g, r = rng(seed), x = -10 * D, base = hz + 1;
    while (x < W + 10 * D) {
      var h = hz * hFrac * (.5 + r() * .8), w = h * .42;
      g.beginPath(); g.moveTo(x, base); g.lineTo(x - w * .5, base - h * .32); g.lineTo(x - w * .3, base - h * .32); g.lineTo(x - w * .38, base - h * .6); g.lineTo(x - w * .18, base - h * .6); g.lineTo(x, base - h);
      g.lineTo(x + w * .18, base - h * .6); g.lineTo(x + w * .38, base - h * .6); g.lineTo(x + w * .3, base - h * .32); g.lineTo(x + w * .5, base - h * .32); g.closePath();
      neon(g, css(fill), edge, .45, .55); x += w * (.5 + r() * .7);
    }
  }
  function chalets(G, fill, edge, seed) {
    var g = G.g, r = rng(seed), base = hz + 1, xs = [.16, .33, .58, .8], i;
    for (i = 0; i < xs.length; i++) {
      var x = W * (xs[i] + (r() - .5) * .05), w = hz * (.1 + r() * .05), h = w * .55;
      g.beginPath(); g.rect(x - w / 2, base - h, w, h); neon(g, css(fill), edge, .5, .7);
      g.beginPath(); g.moveTo(x - w * .62, base - h); g.lineTo(x, base - h - w * .38); g.lineTo(x + w * .62, base - h); g.closePath(); neon(g, css(fill), edge, .6, .8);
      g.fillStyle = 'rgba(255,205,120,.9)'; g.fillRect(x - w * .28, base - h * .7, w * .14, w * .14); g.fillRect(x + w * .14, base - h * .7, w * .14, w * .14);
    }
  }

  var THEMES = [
    { de: 'Neon-Metropole', en: 'Neon Metropolis', sky: ['#04020c', '#12063a', '#4a1180', '#c0207e', '#ff8a3d'], glow: '#ffd66e', f1: '#1a0842', f2: '#0b0425', e1: '#ff3fae', e2: '#2cf0ff', fl: ['#2c0b50', '#14063a', '#06020f'], vg: '#ff3fae', hg: '#2cf0ff', pc: '#ffaa46', pt: 'ember', sf: 1,
      far: function (G) { city(G, .34, G.T.f1, G.T.e1, 11, 1); }, near: function (G) { city(G, .21, G.T.f2, G.T.e2, 23, 1.15); } },
    { de: 'Kairo', en: 'Cairo', sky: ['#07031a', '#220a4a', '#6a1b6e', '#e8503c', '#ffb347'], glow: '#ffd27a', f1: '#2a0f3e', f2: '#14061f', e1: '#ffc94a', e2: '#ff7a3d', fl: ['#3a1236', '#1b0a2b', '#07030f'], vg: '#ff9a3d', hg: '#ffc94a', pc: '#ffcf6a', pt: 'ember', sf: .8, x: ['#ffe07a', '#ff6a2d'],
      far: function (G) { var T = G.T; sun(G, W * .7, hz * .98, hz * .3, T.x[0], T.x[1], true); ridge(G, hz * .1, 4, T.f1, T.e2, .8, G.seed + 1, 0); pyramid(G, W * .7, W * .2, T.f1, T.e1); pyramid(G, W * .87, W * .13, T.f1, T.e1); pyramid(G, W * .53, W * .1, T.f1, T.e1); },
      near: function (G) { ridge(G, hz * .08, 3, G.T.f2, G.T.e1, 1, G.seed + 2, 2); } },
    { de: 'Tokio', en: 'Tokyo', sky: ['#050218', '#1a0b4a', '#5a1a86', '#ff4f9a', '#ffb8a8'], glow: '#ffb0c8', f1: '#1c0a3a', f2: '#0e0524', e1: '#ff7ac8', e2: '#2cf0ff', fl: ['#2a0a46', '#12053a', '#05020e'], vg: '#ff3fae', hg: '#2cf0ff', pc: '#ff9ad0', pt: 'petal', sf: .9, x: ['#ffd0a0', '#ff2f7a', '#ffe6ff'],
      far: function (G) { var T = G.T; sun(G, W * .5, hz * .92, hz * .36, T.x[0], T.x[1], true); fuji(G, W * .5, hz * .52, W * .3, T.f1, T.e1, T.x[2]); city(G, .12, T.f1, T.e1, G.seed + 3, .7); },
      near: function (G) { var T = G.T; pagoda(G, W * .17, hz * .66, T.f2, T.e2); pagoda(G, W * .85, hz * .46, T.f2, T.e2); city(G, .07, T.f2, T.e2, G.seed + 4, .9); } },
    { de: 'Zermatt', en: 'Zermatt', sky: ['#020816', '#05284e', '#0f6a8a', '#58d6cc', '#e6fff2'], glow: '#c8fff0', f1: '#103a5c', f2: '#04121f', e1: '#58d6cc', e2: '#9ff4ff', fl: ['#0b2b48', '#071a30', '#030914'], vg: '#7ae8ff', hg: '#bffaff', pc: '#ffffff', pt: 'snow', sf: .7, x: ['#e8fbff'],
      far: function (G) { var T = G.T; peak(G, W * .16, hz * .38, W * .27, .2, G.seed + 1, T.f1, T.e1, .7, T.x[0]); peak(G, W * .86, hz * .32, W * .25, .2, G.seed + 3, T.f1, T.e1, .7, T.x[0]); peak(G, W * .5, hz * .86, W * .3, .15, G.seed + 2, mix(T.f1, [0, 0, 0], .25), T.e2, 1.05, T.x[0]); },
      near: function (G) { pines(G, .085, G.T.f2, G.T.e1, G.seed + 5); chalets(G, G.T.f2, G.T.e2, G.seed + 6); pines(G, .05, G.T.f2, G.T.e1, G.seed + 7); } },
    { de: 'Paris', en: 'Paris', sky: ['#02031a', '#0a1245', '#262e78', '#7a4aa0', '#ffb27a'], glow: '#ffb27a', f1: '#1a1048', f2: '#0a0518', e1: '#ffc94a', e2: '#ff9f5a', fl: ['#241048', '#12073a', '#05020e'], vg: '#ffb35a', hg: '#ff8a5a', pc: '#ffd28a', pt: 'ember', sf: 1, x: ['#ffe6b0', '#7a6aff', '#0d0720'],
      far: function (G) { var T = G.T; moon(G, W * .16, hz * .3, hz * .075, T.x[0], false); city(G, .2, T.f1, T.x[1], G.seed + 3, .7); eiffel(G, W * .68, hz * .8, W * .058, T.x[2], T.e1); },
      near: function (G) { city(G, .075, G.T.f2, G.T.e2, G.seed + 4, 1); } },
    { de: 'Dubai', en: 'Dubai', sky: ['#040618', '#0a1c58', '#1a5aa8', '#4cc8e8', '#ffe0a8'], glow: '#ffe0a8', f1: '#0c2250', f2: '#050f2a', e1: '#4cc8e8', e2: '#ffe0a8', fl: ['#0a2a5a', '#061a40', '#030a1c'], vg: '#4cc8e8', hg: '#ffe0a8', pc: '#ffe9b8', pt: 'ember', sf: .6, x: ['#fff0c8', '#ff9a5a'],
      far: function (G) { var T = G.T; sun(G, W * .26, hz * .98, hz * .2, T.x[0], T.x[1], false); city(G, .3, T.f1, T.e1, G.seed + 1, .8, 'spire'); needle(G, W * .46, hz * .6, W * .016, T.f2, T.e2, .9); needle(G, W * .78, hz * .68, W * .018, T.f2, T.e2, .9); needle(G, W * .9, hz * .46, W * .014, T.f2, T.e2, .9); needle(G, W * .62, hz * .96, W * .024, T.f2, T.e2, 1.1); },
      near: function (G) { city(G, .14, G.T.f2, G.T.e1, G.seed + 2, 1.1, 'tier'); } },
    { de: 'Amazonas', en: 'Amazon', sky: ['#010a08', '#053524', '#0e7a48', '#6af08a', '#e8ff9a'], glow: '#d8ff9a', f1: '#04281c', f2: '#02120c', e1: '#4aff9a', e2: '#b6ff7a', fl: ['#06301f', '#031a12', '#010805'], vg: '#4aff9a', hg: '#b6ff7a', pc: '#d8ff7a', pt: 'firefly', sf: .4,
      far: function (G) { var T = G.T; ridge(G, hz * .24, 3.5, T.f1, T.e1, .7, G.seed + 1, 0); ridge(G, hz * .14, 5, mix(T.f1, T.f2, .5), T.e1, .8, G.seed + 2, 1); tree(G, W * .32, W * .012, T.f2, T.e1, G.seed + 3); tree(G, W * .7, W * .014, T.f2, T.e1, G.seed + 4); },
      near: function (G) { var T = G.T; tree(G, W * .07, W * .035, T.f2, T.e2, G.seed + 5); tree(G, W * .93, W * .04, T.f2, T.e2, G.seed + 6); tree(G, W * .5, W * .02, T.f2, T.e1, G.seed + 7); } },
    { de: 'Arktis', en: 'Arctic', sky: ['#01030e', '#04204a', '#0c5a7a', '#2a9aa0', '#9ae8e0'], glow: '#9ae8e0', f1: '#0a2a4a', f2: '#05162c', e1: '#bff6ff', e2: '#ffffff', fl: ['#0b3a5a', '#06203a', '#030a18'], vg: '#9af0ff', hg: '#ffffff', pc: '#ffffff', pt: 'snow', sf: 1, x: ['#e6fbff', '#3dffb0', '#ff5ad8'],
      far: function (G) { var T = G.T; aurora(G, T.x[1], T.x[2], G.seed + 1); moon(G, W * .78, hz * .3, hz * .1, T.x[0], true); spikes(G, .42, T.f1, T.e1, G.seed + 2, .8, 1.1); },
      near: function (G) { spikes(G, .22, G.T.f2, G.T.e2, G.seed + 3, .9, 1.3); } },
    { de: 'Feuerwelt', en: 'Fire world', sky: ['#0a0100', '#3a0508', '#a0170a', '#ff5a14', '#ffd070'], glow: '#ffb040', f1: '#2a0604', f2: '#150302', e1: '#ff7a1a', e2: '#ffb040', fl: ['#3a0a05', '#1c0503', '#0a0201'], vg: '#ff5a14', hg: '#ffb040', pc: '#ff9a3a', pt: 'ash', sf: .5, x: ['#ffd070', '#ff3a14', '#ff5a14'],
      far: function (G) { var T = G.T; sun(G, W * .24, hz * .9, hz * .3, T.x[0], T.x[1], false); spikes(G, .2, T.f1, T.e1, G.seed + 1, .8, 1.3); volcano(G, W * .64, hz * .62, W * .3, T.f1, T.e1, T.x[2]); },
      near: function (G) { spikes(G, .12, G.T.f2, G.T.e2, G.seed + 2, 1, 1.6); } },
    { de: 'New York', en: 'New York', sky: ['#03041a', '#10185a', '#2e3a96', '#c0508a', '#ffb080'], glow: '#ffb080', f1: '#14104a', f2: '#08061e', e1: '#6a8aff', e2: '#ffb25a', fl: ['#1c1052', '#0e0838', '#04020f'], vg: '#ff9a5a', hg: '#6ac8ff', pc: '#ffc08a', pt: 'ember', sf: .8,
      far: function (G) { city(G, .38, G.T.f1, G.T.e1, G.seed + 1, .8, 'tier'); },
      near: function (G) { city(G, .22, G.T.f2, G.T.e2, G.seed + 2, 1.1, 'tier'); } },
    { de: 'Die Oase', en: 'The oasis', water: 1, sky: ['#071436', '#0f4a80', '#34c0c4', '#ffe9a0', '#fff6d2'], glow: '#fff0b0', f1: '#0b3a3e', f2: '#04181c', e1: '#ffe9a0', e2: '#3effd8', fl: ['#52e0d4', '#1a8aa8', '#0a3a6a'], vg: '#3effd8', hg: '#fff0b0', pc: '#ffe9a0', pt: 'sparkle', sf: 0, x: ['#fff2c0', '#ffb050'],
      far: function (G) { var T = G.T; sun(G, W * .5, hz * .94, hz * .36, T.x[0], T.x[1], false); ridge(G, hz * .08, 3, T.f1, T.e2, .8, G.seed + 1, 0); },
      near: function (G) { var T = G.T; ridge(G, hz * .05, 2.5, T.f2, T.e2, .9, G.seed + 2, 1); palm(G, W * .1, hz * .98, W * .045, T.f2, T.e2, 3); palm(G, W * .2, hz * .66, -W * .03, T.f2, T.e2, 5); palm(G, W * .88, hz * .94, -W * .05, T.f2, T.e2, 7); palm(G, W * .79, hz * .6, W * .025, T.f2, T.e2, 9); } }
  ];
  var HUES = [0, 24, -24, 48, -48, 72, -72, 96, -96, 120];
  function inst(def, hue) {
    var T = {}, k; for (k in def) T[k] = def[k];
    function C(x) { return shift(hex(x), hue); }
    T.sky = def.sky.map(C); T.glow = C(def.glow); T.f1 = C(def.f1); T.f2 = C(def.f2); T.e1 = C(def.e1); T.e2 = C(def.e2);
    T.fl = def.fl.map(C); T.vg = C(def.vg); T.hg = C(def.hg); T.pc = C(def.pc); if (def.x) T.x = def.x.map(C);
    return T;
  }
  function worldOf(k) { return k >= TOTAL ? { d: THEMES[10], h: 0 } : { d: THEMES[k % 10], h: k < 10 ? 0 : HUES[Math.floor(k / 10) % 10] }; }
  function worldName(k, lang) { var d = worldOf(k).d; return lang === 'en' ? d.en : d.de; }

  /* ---------- Welt-Bilder: werden schrittweise gebaut und zwischengespeichert ---------- */
  var cache = {};
  function entry(k) {
    var e = cache[k];
    if (!e) { var w = worldOf(k); e = cache[k] = { k: k, T: inst(w.d, w.h), seed: k * 131 + 7, c: null, gen: null, done: false, stars: [] }; }
    return e;
  }
  function skyBake(G, e) {
    var g = G.g, T = G.T, i, gl, sk = vgrad(g, 0, hz, [[0, css(T.sky[0])], [.36, css(T.sky[1])], [.66, css(T.sky[2])], [.87, css(T.sky[3])], [1, css(T.sky[4])]]);
    g.fillStyle = sk; g.fillRect(0, 0, W, hz + 2);
    gl = g.createRadialGradient(vx, hz, 0, vx, hz, Math.max(W * .62, H * .7));
    gl.addColorStop(0, css(T.glow, .78)); gl.addColorStop(.16, css(mix(T.glow, T.sky[3], .55), .42)); gl.addColorStop(.5, css(T.sky[3], .15)); gl.addColorStop(1, css(T.sky[3], 0));
    g.fillStyle = gl; g.fillRect(0, 0, W, hz + 2);
    var rs = rng(e.seed * 3 + 1), n = Math.round((small ? 90 : 170) * T.sf);
    for (i = 0; i < n; i++) e.stars.push({ x: rs(), y: Math.pow(rs(), 1.25), s: .5 + rs() * 1.5, f: .6 + rs() * 2.2, p: rs() * 6.28, b: .35 + rs() * .65 });
    for (i = 0; i < e.stars.length; i++) { var s = e.stars[i], a = s.b * .6 * Math.pow(1 - s.y, .6); g.fillStyle = 'rgba(255,255,255,' + a.toFixed(3) + ')'; g.fillRect(s.x * W, s.y * hz * .86, s.s * D, s.s * D); }
  }
  function floorBake(G) {
    var g = G.g, T = G.T, i;
    g.fillStyle = vgrad(g, hz, H, [[0, css(T.fl[0])], [.22, css(T.fl[1])], [1, css(T.fl[2])]]); g.fillRect(0, hz, W, H - hz);
    if (T.water) {
      var rr = g.createRadialGradient(vx, hz, 0, vx, hz, W * .4); rr.addColorStop(0, css(T.glow, .8)); rr.addColorStop(1, css(T.glow, 0));
      g.save(); g.translate(0, hz); g.scale(1, (H - hz) / (W * .4)); g.translate(0, -hz); g.fillStyle = rr; g.fillRect(0, hz, W, W * .4); g.restore();
      var r = rng(77); g.strokeStyle = css(T.hg, .2); g.lineWidth = Math.max(1, D);
      for (i = 0; i < 60; i++) { var yy = hz + Math.pow(r(), 1.8) * (H - hz), ww = (10 + r() * 90) * D * (1 + (yy - hz) / (H - hz) * 2), xx = vx + (r() - .5) * W * .8; g.beginPath(); g.moveTo(xx - ww / 2, yy); g.lineTo(xx + ww / 2, yy); g.stroke(); }
    } else {
      var u = UNIT * F, N = Math.ceil(W / 2 / u) + 5;
      g.strokeStyle = vgrad(g, hz, H, [[0, css(T.vg, 0)], [.18, css(T.vg, .4)], [1, css(T.vg, .95)]]); g.lineWidth = Math.max(1, D * 1.15); g.beginPath();
      for (i = -N; i <= N; i++) { g.moveTo(vx, hz); g.lineTo(vx + i * u, H); } g.stroke();
    }
    var hg = vgrad(g, hz - 8 * D, hz + 14 * D, [[0, css(T.glow, 0)], [.45, css(mix(T.glow, [255, 255, 255], .25), .95)], [1, css(T.vg, 0)]]); g.fillStyle = hg; g.fillRect(0, hz - 8 * D, W, 22 * D);
  }
  function* buildGen(e) {
    var c = document.createElement('canvas'); c.width = W; c.height = H; e.c = c;
    var G = { g: c.getContext('2d'), T: e.T, seed: e.seed };
    skyBake(G, e); yield 1; G.T.far(G); yield 2; floorBake(G); yield 3; G.T.near(G); e.done = true; yield 4;
  }
  function step(e) { if (e.done) return; if (!e.gen) e.gen = buildGen(e); var r = e.gen.next(); if (r.done) { e.done = true; e.gen = null; } }
  function now(k) { var e = entry(k), n = 0; while (!e.done && n++ < 9) step(e); return e; }
  function trim(lo, hi) { for (var k in cache) { var n = +k; if (n < lo || n > hi) { var e = cache[k]; if (e.c) { e.c.width = e.c.height = 1; } delete cache[k]; } } }

  /* ---------- Teilchen, Boden, Welt zeichnen ---------- */
  var PT = [];
  function seedParticles() { var r = rng(7), i, n = small ? 26 : 50; PT = []; for (i = 0; i < n; i++) PT.push({ x: r(), p: r(), v: .035 + r() * .07, w: .5 + r() * 1.4, r: 1.2 + r() * 2.6, a: .35 + r() * .55, c: r() }); }
  function particles(T, t) {
    var type = T.pt, i, p, q, x, y, a, r, c = ctx, col = T.pc, n = PT.length;
    c.globalCompositeOperation = 'lighter';
    for (i = 0; i < n; i++) {
      p = PT[i]; r = p.r * D;
      if (type === 'snow') { q = (t * p.v * .9 + p.p) % 1; y = hz * .04 + (H - hz * .04) * q; x = p.x * W + Math.sin(t * p.w * .7 + p.p * 9) * 24 * D; a = Math.sin(q * 3.1416) * p.a * .8; r *= .75; }
      else if (type === 'petal') { q = (t * p.v * .7 + p.p) % 1; y = hz * .05 + (H - hz * .05) * q; x = p.x * W + q * 80 * D + Math.sin(t * p.w + p.p * 9) * 18 * D; a = Math.sin(q * 3.1416) * p.a * .85; }
      else if (type === 'firefly') { x = p.x * W + Math.sin(t * p.w * .5 + p.p * 7) * 60 * D; y = hz * (.45 + .75 * p.c) + Math.cos(t * p.w * .4 + p.p * 5) * 40 * D; a = (.5 + .5 * Math.sin(t * p.w * 1.6 + p.p * 20)) * p.a; r *= 1.3; }
      else if (type === 'sparkle') { q = (t * p.v * .2 + p.p) % 1; x = p.x * W + Math.sin(t * p.w * .5 + p.p * 9) * 14 * D; y = H * .95 - (H * .9) * q; a = (.5 + .5 * Math.sin(t * p.w * 3 + p.p * 30)) * Math.sin(q * 3.1416) * p.a; r *= .9; }
      else { q = (t * p.v * (type === 'ash' ? 1.3 : 1) + p.p) % 1; y = H - (H - hz * .9) * q; x = p.x * W + Math.sin(t * p.w + p.p * 9) * 16 * D; a = Math.sin(q * 3.1416) * p.a; }
      if (a < .01) continue;
      c.fillStyle = css(type === 'ember' || type === 'ash' ? mix(col, [255, 80 + (p.c * 120 | 0), 40], .3) : col, a); c.fillRect(x - r / 2, y - r / 2, r, r);
      if (type === 'firefly') { c.fillStyle = css(col, a * .22); c.fillRect(x - r * 2, y - r * 2, r * 4, r * 4); }
    }
    c.globalCompositeOperation = 'source-over';
  }
  function floorLines(T, gp) {
    var s = gp * GDZ, M = 34, dz = 1.55, R = M * dz, k, zz, Z, y, a, c = ctx, am = T.water ? .5 : .95;
    for (k = 0; k < M; k++) {
      zz = (((k * dz - s) % R) + R) % R; Z = 1 + zz; y = hz + F / Z; a = Math.pow(Math.max(0, 1 - zz / R), 2.1) * am;
      if (a < .01) continue;
      c.strokeStyle = css(T.hg, a); c.lineWidth = Math.max(1, D * 2.7 / Math.pow(Z, .55)); c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke();
    }
  }
  function drawWorld(k, gp, t, lvl) {
    var e = cache[k] || entry(k), c = ctx, i;
    if (!e.done) { if (lvl < 2) now(k); else step(e); }
    if (e.done) c.drawImage(e.c, 0, 0);
    else { c.fillStyle = vgrad(c, 0, hz, [[0, css(e.T.sky[1])], [1, css(e.T.sky[3])]]); c.fillRect(0, 0, W, hz); c.fillStyle = css(e.T.fl[1]); c.fillRect(0, hz, W, H - hz); return; }
    if (lvl < 2) floorLines(e.T, gp);
    if (lvl < 1) {
      c.globalCompositeOperation = 'lighter';
      for (i = 0; i < e.stars.length; i += 2) { var s = e.stars[i], a = (.5 + .5 * Math.sin(t * s.f + s.p)) * s.b * Math.pow(1 - s.y, .6) * .7 * e.T.sf; if (a < .03) continue; c.fillStyle = 'rgba(255,255,255,' + a.toFixed(3) + ')'; c.fillRect(s.x * W, s.y * hz * .86, s.s * D, s.s * D); }
      c.globalCompositeOperation = 'source-over';
      particles(e.T, t);
    }
  }

  /* ---------- Tore ---------- */
  var PAL = [[44, 240, 255], [255, 63, 174], [154, 99, 255], [255, 201, 74], [255, 122, 69]], GOLD = [255, 214, 110];
  function gateCol(k) { return k >= TOTAL ? GOLD : k % 10 === 0 ? [255, 236, 170] : PAL[k % 5]; }
  function geo(k, gp, cx) {
    var Z = (k - gp) * GDZ + 1; if (Z < 1.0005) return null;
    var big = k % 10 === 0, m = big ? 1.16 : 1, sc = F / Z;
    return { k: k, Z: Z, sc: sc, hw: GW * sc * m, hl: LEG * sc * m * (big ? 1.1 : 1), yb: hz + sc, cx: cx, big: big };
  }
  function arch(c, o) { c.beginPath(); c.moveTo(o.cx - o.hw, o.yb); c.lineTo(o.cx - o.hw, o.yb - o.hl); c.arc(o.cx, o.yb - o.hl, o.hw, Math.PI, 0, false); c.lineTo(o.cx + o.hw, o.yb); c.closePath(); }
  function archOpen(c, cx, yb, hw, hl) { c.beginPath(); c.moveTo(cx - hw, yb); c.lineTo(cx - hw, yb - hl); c.arc(cx, yb - hl, hw, Math.PI, 0, false); c.lineTo(cx + hw, yb); }
  function pad3(n) { return n < 10 ? '00' + n : n < 100 ? '0' + n : '' + n; }
  function frame(o, t) {
    var Z = o.Z, al = Math.pow(Math.max(0, 1 - Z / (GN * GDZ + 1)), .9) * smooth(1.0, 1.3, Z);
    if (al < .004) return;
    var col = gateCol(o.k), lw = Math.max(1.6 * D, .05 * o.sc + 1.2 * D), c = ctx, fin = o.k >= TOTAL, ve = smooth(1.4, 5, Z);
    if (fin && Z < 70) {                                                   // Tor 100: Sonnenstrahlen
      var rx = o.cx, ry = o.yb - o.hl * .7, rg = c.createRadialGradient(rx, ry, 0, rx, ry, o.hw * 3.2);
      rg.addColorStop(0, css(col, .34 * al)); rg.addColorStop(1, css(col, 0)); c.globalCompositeOperation = 'lighter'; c.fillStyle = rg; c.fillRect(rx - o.hw * 3.3, ry - o.hw * 3.3, o.hw * 6.6, o.hw * 6.6);
      c.strokeStyle = css(col, .1 * al); c.lineWidth = Math.max(1, o.hw * .03); c.beginPath();
      for (var i = 0; i < 18; i++) { var an = i * 0.349 + t * .04; c.moveTo(rx, ry); c.lineTo(rx + Math.cos(an) * o.hw * 3.2, ry + Math.sin(an) * o.hw * 3.2); } c.stroke();
    }
    c.save(); arch(c, o); c.clip(); c.globalCompositeOperation = 'lighter';
    var g = c.createLinearGradient(0, o.yb - o.hl - o.hw, 0, o.yb); g.addColorStop(0, css(col, 0)); g.addColorStop(.55, css(col, .05 * al * ve)); g.addColorStop(1, css(col, .28 * al * ve));
    c.fillStyle = g; c.fill(); c.lineJoin = 'round'; c.strokeStyle = css(col, .2 * al); c.lineWidth = lw * 9; c.stroke(); c.restore();
    c.globalCompositeOperation = 'lighter'; c.lineJoin = 'round'; c.lineCap = 'round';
    archOpen(c, o.cx, o.yb, o.hw, o.hl);
    c.strokeStyle = css(col, .2 * al); c.lineWidth = lw * 5.6; c.stroke();
    c.strokeStyle = css(col, .5 * al); c.lineWidth = lw * 2.6; c.stroke();
    c.strokeStyle = css(col, .95 * al); c.lineWidth = lw; c.stroke();
    c.strokeStyle = 'rgba(255,255,255,' + (.85 * al).toFixed(3) + ')'; c.lineWidth = Math.max(1, lw * .3); c.stroke();
    if (o.big) {                                                           // Meilenstein-Tor: zweiter Rahmen
      archOpen(c, o.cx, o.yb, o.hw * .86, o.hl * .94); c.strokeStyle = css(mix(col, [255, 255, 255], .4), .5 * al); c.lineWidth = lw * .6; c.stroke();
      archOpen(c, o.cx, o.yb, o.hw * 1.1, o.hl * 1.02); c.strokeStyle = css(col, .22 * al); c.lineWidth = lw * .5; c.stroke();
    }
    var sw = o.hw * 1.32, sh = Math.max(2 * D, .035 * o.sc);                // Sockel
    c.fillStyle = css(col, .38 * al); c.fillRect(o.cx - sw, o.yb, sw * 2, sh);
    c.strokeStyle = css(col, .9 * al); c.lineWidth = lw * .8; c.beginPath(); c.moveTo(o.cx - sw, o.yb); c.lineTo(o.cx + sw, o.yb); c.stroke();
    var sz = o.hw * (o.big ? .24 : .2), ty = o.yb - o.hl - o.hw - sz * .55;   // Nummer über dem Scheitel
    if (sz >= 6 && sz < 140 && ty > 80 * D) {
      c.globalCompositeOperation = 'source-over'; c.font = '900 ' + Math.round(sz) + 'px Orbitron,"Segoe UI",system-ui,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      var tx = fin ? '100' : pad3(o.k); c.lineJoin = 'round'; c.strokeStyle = css(col, .45 * al); c.lineWidth = sz * .3; c.strokeText(tx, o.cx, ty);
      c.fillStyle = 'rgba(255,255,255,' + (.92 * al).toFixed(3) + ')'; c.fillText(tx, o.cx, ty);
    }
    c.globalCompositeOperation = 'source-over';
  }

  /* ---------- Funken & Ringe beim Durchqueren ---------- */
  var sparks = [], rings = [], flashT = -9, flashC = PAL[0], passedK = 0;
  function burst(k, t) {
    var col = gateCol(k), r = rng(k * 31 + 5), i, n = small ? 26 : 44, big = k % 10 === 0;
    for (i = 0; i < n * (big ? 1.6 : 1); i++) { var a = r() * 6.2832, sp = (.12 + r() * .7) * Math.min(W, H * 1.4) * (big ? 1.3 : 1); sparks.push({ x: W / 2, y: hz - F * .42, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * .75, t0: t, life: .8 + r() * .9, col: r() < .3 ? [255, 255, 255] : col, s: (1.4 + r() * 2.6) * D }); }
    rings.push({ t0: t, col: col, big: big }); flashT = t; flashC = col;
  }
  function effects(t, dt) {
    var c = ctx, i, s, a, e, rr;
    c.globalCompositeOperation = 'lighter';
    for (i = rings.length - 1; i >= 0; i--) { rr = rings[i]; e = (t - rr.t0) / (rr.big ? 1.5 : 1.0); if (e > 1) { rings.splice(i, 1); continue; } a = (1 - e) * (rr.big ? .7 : .45); c.strokeStyle = css(rr.col, a); c.lineWidth = (2 + 8 * (1 - e)) * D; c.beginPath(); c.arc(W / 2, hz - F * .42, e * Math.max(W, H) * (rr.big ? .8 : .6) + 6 * D, 0, 6.2832); c.stroke(); }
    for (i = sparks.length - 1; i >= 0; i--) {
      s = sparks[i]; e = (t - s.t0) / s.life; if (e > 1) { sparks.splice(i, 1); continue; }
      var x = s.x + s.vx * e * s.life * (1 - e * .4), y = s.y + s.vy * e * s.life * (1 - e * .4) + e * e * 60 * D; a = (1 - e) * .95;
      c.fillStyle = css(s.col, a); c.fillRect(x - s.s / 2, y - s.s / 2, s.s, s.s);
    }
    var f = Math.exp(-(t - flashT) * 3.4) * .3;
    if (f > .01) { var gr = c.createRadialGradient(W / 2, hz - F * .45, 0, W / 2, hz - F * .45, Math.max(W, H) * .7); gr.addColorStop(0, css(flashC, f)); gr.addColorStop(1, css(flashC, 0)); c.fillStyle = gr; c.fillRect(0, 0, W, H); }
    c.globalCompositeOperation = 'source-over';
  }

  function render(gp, t) {
    var cx = vx + Math.sin(t * .37) * W * .012, i, k, o, gs = [], w0 = clamp(Math.floor(gp), 0, TOTAL), k0 = Math.floor(gp) + 1;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'source-over'; ctx.lineCap = 'butt';
    drawWorld(w0, gp, t, 0);
    for (k = Math.max(1, k0); k <= Math.min(TOTAL, k0 + GN); k++) { o = geo(k, gp, cx); if (o) gs.push(o); }
    for (i = 0; i < gs.length && i < NEST; i++) { o = gs[i]; if (o.hw < 2 * D) break; ctx.save(); arch(ctx, o); ctx.clip(); drawWorld(o.k, gp, t, i); ctx.restore(); }
    for (i = gs.length - 1; i >= 0; i--) frame(gs[i], t);
    if (gs.length) {                                                       // Aufleuchten kurz vor dem Tor
      var e = smooth(5.5, 1.1, gs[0].Z) * .3;
      if (e > .01) { var T2 = entry(gs[0].k).T, gr = ctx.createRadialGradient(cx, hz - F * .4, 0, cx, hz - F * .4, Math.max(W, H) * .75); gr.addColorStop(0, css(mix(T2.glow, [255, 255, 255], .3), e)); gr.addColorStop(1, css(T2.glow, 0)); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H); ctx.globalCompositeOperation = 'source-over'; }
    }
    effects(t);
    if (dipA > .002) { ctx.fillStyle = 'rgba(5,3,15,' + dipA.toFixed(3) + ')'; ctx.fillRect(0, 0, W, H); }
  }

  /* ---------- Die Reise: Tempo, Zähler, Finale ---------- */
  var TEMPO = [[0, 4.2], [1, 4.0], [2, 3.6], [3, 3.2], [4, 2.9], [5, 2.6], [95, 2.6], [96, 2.9], [97, 3.2], [98, 3.6], [99, 4.0], [100, 4.6]];
  var START = .1, FIN_AT = 100.3, FIN_HOLD = 15, gp = START, clock = 0, finT = 0, dipA = 0, dip = null;
  function period(g) {
    if (g <= TEMPO[0][0]) return TEMPO[0][1];
    for (var i = 1; i < TEMPO.length; i++) if (g < TEMPO[i][0]) { var a = TEMPO[i - 1], b = TEMPO[i]; return a[1] + (b[1] - a[1]) * (g - a[0]) / (b[0] - a[0]); }
    return TEMPO[TEMPO.length - 1][1];
  }
  function speedAt(g) { return g >= TOTAL ? (1 / TEMPO[TEMPO.length - 1][1]) * Math.pow(Math.max(0, 1 - (g - TOTAL) / .55), 1.6) : 1 / period(g); }
  function prepare(g) { var w0 = clamp(Math.floor(g), 0, TOTAL), k; trim(w0 - 1, w0 + NEST + 3); for (k = w0; k <= Math.min(TOTAL, w0 + NEST + 1); k++) now(k); }
  function ahead(g) {
    var w0 = clamp(Math.floor(g), 0, TOTAL), k, e; trim(w0 - 1, w0 + NEST + 3);
    for (k = w0; k <= Math.min(TOTAL, w0 + NEST + 2); k++) { e = entry(k); if (!e.done) { step(e); break; } }
  }
  function jumpTarget() {
    if (finT > 0) return START;
    if (gp >= 96.2) return 99.3;
    return Math.min(gp + 10, 96.5);
  }
  function startDip(target) { if (!dip) dip = { ph: 0, t: 0, tg: target }; }
  function tickDip(dt) {
    if (!dip) return;
    dip.t += dt;
    if (dip.ph === 0) {
      dipA = smooth(0, .55, dip.t) * 1;
      if (dip.t >= .55) { gp = dip.tg; finT = 0; passedK = clamp(Math.floor(gp), 0, TOTAL); sparks.length = 0; rings.length = 0; prepare(gp); dip.ph = 1; dip.t = 0; hudForce = true; }
    } else { dipA = 1 - smooth(0, .9, dip.t); if (dip.t >= .9) { dipA = 0; dip = null; } }
  }
  function tick(dt) {
    clock += dt; tickDip(dt);
    gp += speedAt(gp) * dt;
    var kp = clamp(Math.floor(gp), 0, TOTAL);
    if (kp > passedK) { if (!dip || dip.ph === 1) burst(kp, clock); passedK = kp; }
    if (gp >= FIN_AT && !dip) { finT += dt; if (finT > FIN_HOLD) startDip(START); }
  }

  /* ---------- Anzeige (Zähler, Welt, Finale) ---------- */
  var lastN = -1, lastW = -1, lastLang = '', lastBar = -1, lastFin = false, hudForce = false;
  function hud() {
    var n = gp >= TOTAL ? TOTAL : clamp(Math.floor(gp) + 1, 1, TOTAL), w0 = clamp(Math.floor(gp), 0, TOTAL), lang = root.getAttribute('data-lang') === 'en' ? 'en' : 'de', p = clamp(gp / TOTAL, 0, 1), fin = finT > 1.2;
    if (n !== lastN && elN) { elN.textContent = pad3(n); lastN = n; }
    if (elBar && Math.abs(p - lastBar) > .0015) { elBar.style.transform = 'scaleX(' + p.toFixed(4) + ')'; lastBar = p; }
    if (elW && (w0 !== lastW || lang !== lastLang || hudForce)) { elW.textContent = worldName(w0, lang); lastW = w0; lastLang = lang; hudForce = false; if (elW.classList) { elW.classList.remove('pop'); void elW.offsetWidth; elW.classList.add('pop'); } }
    if (fin !== lastFin) { lastFin = fin; hero.classList.toggle('is-finale', fin); }
  }

  /* ---------- Grösse ---------- */
  var qual = 1;
  function resize() {
    var r = cv.getBoundingClientRect(); if (r.width < 2 || r.height < 2) return false;
    small = window.innerWidth < 700;
    var d = Math.min(window.devicePixelRatio || 1, small ? 2 : 1.5) * qual, px = r.width * r.height * d * d, cap = small ? 2.2e6 : 3.2e6;
    if (px > cap) d *= Math.sqrt(cap / px);
    D = d; W = Math.max(2, Math.round(r.width * D)); H = Math.max(2, Math.round(r.height * D)); cv.width = W; cv.height = H;
    var wide = r.width >= 900;
    hz = Math.round(H * (W < H ? .43 : .7)); vx = Math.round(W * (wide ? .665 : .5)); F = Math.min((H - hz) * 1.5, Math.max(W, H * .6) * 1.15);
    GW = wide ? Math.min(3.2, Math.max(1, 1.05 * Math.max(vx, W - vx) / F)) : Math.min(2.5, .92 * W / F); LEG = 2.4; UNIT = small ? .36 : .5;
    for (var k in cache) { var e = cache[k]; if (e.c) e.c.width = e.c.height = 1; } cache = {};
    seedParticles(); return true;
  }

  /* ---------- Schleife ---------- */
  var run = false, raf = 0, last = 0, avg = 0, nfr = 0;
  function frameLoop(now0) {
    raf = 0; if (!run) return;
    raf = requestAnimationFrame(frameLoop);
    var dt = Math.min(.05, (now0 - last) / 1000); last = now0; var t0 = performance.now();
    try { tick(dt); render(gp, clock); hud(); ahead(gp); } catch (err) { run = false; if (window.console) console.error(err); return; }
    avg = avg * .94 + (performance.now() - t0) * .06;
    if (++nfr > 100 && avg > 13 && qual > .6) { qual *= .8; nfr = 0; avg = 0; if (resize()) prepare(gp); }
  }
  function start() { if (run || reduce) return; run = true; last = performance.now(); raf = requestAnimationFrame(frameLoop); }
  function stop() { run = false; if (raf) cancelAnimationFrame(raf); raf = 0; }

  if (document.fonts && document.fonts.load) { try { document.fonts.load('900 20px Orbitron'); } catch (e0) {} }
  if (!resize()) { return; }
  if (reduce) { hero.classList.add('is-static'); gp = .55; prepare(gp); render(gp, 3.2); hud(); }
  else { prepare(gp); render(gp, 0); hud(); }
  var rt = 0;
  window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(function () { if (resize()) { prepare(gp); render(gp, clock); } }, 140); });
  if (!reduce) {
    if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { es[0].isIntersecting && !document.hidden ? start() : stop(); }, { threshold: .02 }).observe(cv); else start();
    document.addEventListener('visibilitychange', function () { if (document.hidden) stop(); else start(); });
    if (elSkip) elSkip.addEventListener('click', function () { if (!dip) startDip(jumpTarget()); });
  }
  window.__gates = { at: function (g, t) { gp = g; clock = t || 0; passedK = clamp(Math.floor(g), 0, TOTAL); prepare(g); render(g, clock); hud(); }, world: function (k) { return now(k).c; }, names: function () { return THEMES.map(function (x) { return x.de; }); }, dim: function () { return [W, H, D, hz]; }, state: function () { return { gp: gp, finT: finT, qual: qual, avg: avg }; }, tick: function (dt) { tick(dt); render(gp, clock); hud(); ahead(gp); }, stop: stop };
})();
