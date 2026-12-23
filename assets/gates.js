/* GLOBRUN – «Lauf durch die 100 Tore»: reine Zeichnung im Browser. Keine Daten, nichts wird gespeichert oder geladen. */
(function () {
  'use strict';
  var cv = document.getElementById('gates');
  if (!cv || !cv.getContext) return;
  var ctx = cv.getContext('2d', { alpha: false });
  if (!ctx) return;
  var root = document.documentElement, hero = document.getElementById('hero') || cv.parentNode;
  var elN = document.getElementById('hudN'), elBar = document.getElementById('hudBar'), elW = document.getElementById('hudW');
  var reduce = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);

  var TOTAL = 100;                                   // Anzahl Tore
  var GDZ = 10, GN = 6, NEST = 3;                     // Torabstand, sichtbare Tore, Tore mit eigener Welt im Durchblick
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
    var g = G.g, T = G.T, r = rng(seed), x = -8 * D, base = hz + 1, tops = [], i, t, c, rr, rh = rng(seed + 991), hi = hMax > .2;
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
    neon(g, vgrad(g, base - hz * hMax * 1.25, base, [[0, css(fill)], [.55, css(mix(fill, T.glow, .07))], [1, css(mix(fill, T.glow, .3))]]), edge, lw);
    var wc = [css(T.pc, .92), css(mix(T.pc, [255, 255, 255], .5), .85), css(edge, .8)], ww = 2.3 * D, wh = 3.3 * D;
    for (i = 0; i < tops.length; i++) {                                    // Fenster: einzelne Stockwerke und Fenster leuchten
      t = tops[i]; winGrid(g, t[0] + 2.5 * D, t[1] + 5 * D, t[0] + t[2] - 2.5 * D, base - 3 * D, 6.4 * D, 9.4 * D, ww, wh, .14 + rh() * .44, wc, rh, .3);
    }
    for (i = 0; i < tops.length; i++) {                                    // Antennen und Warnlichter auf hohen Häusern
      t = tops[i];
      if (hi && t[3] > .72 && style !== 'spire' && t[2] > 20 * D) {
        var ax = t[0] + t[2] * (.3 + rh() * .4), ah = (9 + rh() * 16) * D;
        g.strokeStyle = css(edge, .75); g.lineWidth = Math.max(1, D); g.beginPath(); g.moveTo(ax, t[1]); g.lineTo(ax, t[1] - ah); g.stroke(); beacon(G, ax, t[1] - ah, .8);
      }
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
    if (!stripes && cy - r * .2 < hz) wisps(G, cx, cy, r);
  }
  function moon(G, cx, cy, r, c, crater) {
    var g = G.g, h = g.createRadialGradient(cx, cy, r * .8, cx, cy, r * 3.2);
    h.addColorStop(0, css(c, .3)); h.addColorStop(1, css(c, 0)); g.fillStyle = h; g.fillRect(cx - r * 3.2, cy - r * 3.2, r * 6.4, r * 6.4);
    g.save(); g.beginPath(); g.arc(cx, cy, r, 0, 6.2832); g.clip();
    var gr = g.createLinearGradient(cx - r, cy - r, cx + r, cy + r); gr.addColorStop(0, css(mix(c, [255, 255, 255], .55))); gr.addColorStop(1, css(c));
    g.fillStyle = gr; g.fillRect(cx - r, cy - r, r * 2, r * 2);
    if (crater) { var rr = rng(5); g.fillStyle = 'rgba(40,40,80,.16)'; for (var i = 0; i < 9; i++) { g.beginPath(); g.arc(cx + (rr() - .5) * r * 1.4, cy + (rr() - .5) * r * 1.4, r * (.05 + rr() * .13), 0, 6.2832); g.fill(); } }
    g.restore();
    g.strokeStyle = css(c, .13); g.lineWidth = Math.max(1, D * 1.2); g.beginPath(); g.arc(cx, cy, r * 2.5, 0, 6.2832); g.stroke(); g.strokeStyle = css(c, .06); g.beginPath(); g.arc(cx, cy, r * 2.62, 0, 6.2832); g.stroke();
    if (cy + r > hz * .5) wisps(G, cx, cy - r * .3, r * .8);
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
    g.save(); lineStrip(g, pts); g.clip(); g.strokeStyle = css(edge, .11); g.lineWidth = Math.max(1, D); g.beginPath();
    for (i = 0; i < 11; i++) { var sx = cx + (r() - .5) * half * 1.7, sy = ay + h * (.22 + r() * .62); g.moveTo(sx, sy); g.lineTo(sx + (r() - .5) * half * .55, sy + h * .2 * (.4 + r())); }
    g.stroke(); g.restore();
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

  /* ---------- Neue Zeichenhilfen: Wolken, Fenster, Dunst, Spiegelung, Vögel, Laternen ---------- */
  function lens(g, x0, x1, yy, hb, env, ph, up, dn) {              // lang gezogene Wolkenlinse als Pfad (oben unruhig, unten ruhig)
    var N = 26, j, t, x, tp = [], bt = [];
    for (j = 0; j <= N; j++) {
      t = j / N; x = x0 + (x1 - x0) * t; var e = Math.pow(Math.sin(t * 3.1416), env);
      tp.push([x, yy - hb * up * e * (1 + .32 * Math.sin(t * 17 + ph) + .18 * Math.sin(t * 43 + ph * 2))]);
      bt.push([x, yy + hb * dn * e * (1 + .15 * Math.sin(t * 23 + ph * 3))]);
    }
    g.beginPath(); g.moveTo(tp[0][0], tp[0][1]);
    for (j = 1; j <= N; j++) g.lineTo(tp[j][0], tp[j][1]);
    for (j = N; j >= 0; j--) g.lineTo(bt[j][0], bt[j][1]);
    g.closePath();
    return bt;
  }
  function clouds(G, seed, n) {                                    // Streifenwolken, vom Horizont angeleuchtet
    var g = G.g, T = G.T, r = rng(seed * 13 + 5), i, j, yy, wb, x0, hb, lit, gr, bt, kk;
    n = n || 6;
    for (i = 0; i < n; i++) {
      kk = (i + .35 + r() * .5) / n; yy = hz * (.1 + Math.pow(kk, 1.05) * .78);
      wb = W * (.22 + r() * .46); x0 = (r() * 1.1 - .1) * W; hb = hz * (.011 + r() * .015) * (.7 + yy / hz * 1.1); lit = Math.pow(yy / hz, 1.25);
      for (j = 0; j < 2; j++) {
        bt = lens(g, x0 + j * wb * .22, x0 + wb * (.8 + j * .3), yy + j * hb * .5, hb * (1 - j * .35), .8, i * 3 + j, 1, .5);
        gr = g.createLinearGradient(0, yy - hb, 0, yy + hb * .7);
        gr.addColorStop(0, css(mix(T.sky[1], T.sky[2], .5), .08 + .3 * lit)); gr.addColorStop(.6, css(mix(T.sky[2], T.sky[3], lit), .28 + .32 * lit)); gr.addColorStop(1, css(mix(T.glow, T.e1, .3), .35 + .5 * lit));
        g.fillStyle = gr; g.fill();
        if (!j) { g.strokeStyle = css(mix(T.glow, T.e1, .3), .16 + .34 * lit); g.lineWidth = Math.max(1, D); g.beginPath(); g.moveTo(bt[0][0], bt[0][1]); for (var m = 1; m < bt.length; m++) g.lineTo(bt[m][0], bt[m][1]); g.stroke(); }
      }
    }
  }
  function wisps(G, cx, cy, rad) {                                 // zwei dünne Wolkenstreifen vor Sonne oder Mond
    var g = G.g, T = G.T, k, gr;
    for (k = 0; k < 2; k++) {
      lens(g, cx - rad * (2.1 - k * .4), cx + rad * (1.8 + k * .5), cy + rad * (.2 + k * .46), rad * .1, .7, k * 2 + 1, 1, .5);
      gr = g.createLinearGradient(0, cy, 0, cy + rad); gr.addColorStop(0, css(mix(T.sky[2], T.sky[3], .5), .62)); gr.addColorStop(1, css(mix(T.sky[3], T.glow, .4), .78));
      g.fillStyle = gr; g.fill();
    }
  }
  function winGrid(g, x0, y0, x1, y1, sx, sy, ww, wh, p, cols, r, skip) {   // Fensterraster (Pixel), nur einzelne Stockwerke und Fenster leuchten
    var c, rr, nx = Math.max(1, Math.floor((x1 - x0) / sx)), ny = Math.floor((y1 - y0) / sy), gx = x0 + ((x1 - x0) - nx * sx) / 2 + (sx - ww) / 2, k = (r() * cols.length) | 0, f;
    g.fillStyle = cols[k];
    for (rr = 0; rr < ny; rr++) {
      if (r() < (skip === undefined ? .22 : skip)) continue;
      for (c = 0; c < nx; c++) if (r() < p) { if (r() < .12) { f = cols[(r() * cols.length) | 0]; g.fillStyle = f; } g.fillRect(gx + c * sx, y0 + rr * sy, ww, wh); g.fillStyle = cols[k]; }
    }
  }
  function beacon(G, x, y, a) {                                    // rotes Flugwarnlicht mit Schein
    var g = G.g, rd = g.createRadialGradient(x, y, 0, x, y, 7 * D);
    rd.addColorStop(0, 'rgba(255,80,80,' + (.7 * a).toFixed(2) + ')'); rd.addColorStop(1, 'rgba(255,80,80,0)');
    g.fillStyle = rd; g.fillRect(x - 7 * D, y - 7 * D, 14 * D, 14 * D); g.fillStyle = 'rgba(255,170,150,' + (.95 * a).toFixed(2) + ')'; g.fillRect(x - D, y - D, 2 * D, 2 * D);
  }
  function birds(G, cx, cy, n, size, seed, col) {                  // Vogelschwarm (V-Formen)
    var g = G.g, r = rng(seed), i, x, y, s, a;
    g.strokeStyle = css(col, .8); g.lineWidth = Math.max(1, D * 1.25); g.lineCap = 'round'; g.lineJoin = 'round';
    for (i = 0; i < n; i++) {
      a = i / Math.max(1, n - 1); x = cx + (a - .5) * size * 9 + (r() - .5) * size * 1.5; y = cy + Math.abs(a - .5) * size * 3.2 + (r() - .5) * size; s = size * (.55 + r() * .6);
      g.beginPath(); g.moveTo(x - s, y - s * .3); g.quadraticCurveTo(x - s * .42, y - s * .52, x, y); g.quadraticCurveTo(x + s * .42, y - s * .52, x + s, y - s * .3); g.stroke();
    }
  }
  function lamp(G, x, by, h, a) {                                  // Laternenpfahl mit warmem Schein
    var g = G.g, T = G.T, ly = by - h, rd = g.createRadialGradient(x, ly, 0, x, ly, h * 1.5);
    g.strokeStyle = css(T.f2); g.lineWidth = Math.max(1.3, D * 1.5); g.beginPath(); g.moveTo(x, by); g.lineTo(x, ly); g.stroke();
    g.save(); g.globalCompositeOperation = 'lighter'; rd.addColorStop(0, css(T.pc, .6 * a)); rd.addColorStop(.35, css(T.pc, .16 * a)); rd.addColorStop(1, css(T.pc, 0)); g.fillStyle = rd; g.fillRect(x - h * 1.5, ly - h * 1.5, h * 3, h * 3); g.restore();
    g.fillStyle = css(mix(T.pc, [255, 255, 255], .6), .95 * a); g.fillRect(x - 1.5 * D, ly - 1.5 * D, 3 * D, 3 * D);
  }
  function quay(G, x0, x1, seed) {                                 // Uferkante mit Laternen (Wasserwelten)
    var g = G.g, T = G.T, r = rng(seed), by = hz + 1, hh = 5 * D, x, step = 44 * D;
    g.beginPath(); g.rect(x0, by - hh * .5, x1 - x0, hh * .5 + 2 * D); neon(g, css(T.f2), T.e2, .5, .7);
    for (x = x0 + step * .4; x < x1; x += step * (.8 + r() * .5)) lamp(G, x, by - hh * .4, hh * 3.4, .9);
  }
  function bushes(G, x0, x1, hh, seed) {                           // Baum- und Buschreihe zum Erden eines Wahrzeichens
    var g = G.g, T = G.T, r = rng(seed), by = hz + 1, x = x0, rr, i, cl = [];
    while (x < x1) { rr = hh * (.45 + r() * .7); cl.push([x, rr]); x += rr * (.8 + r() * .5); }
    g.beginPath();
    for (i = 0; i < cl.length; i++) { g.moveTo(cl[i][0] + cl[i][1], by - cl[i][1] * .62); g.arc(cl[i][0], by - cl[i][1] * .62, cl[i][1], 0, 6.2832); }
    g.rect(x0 - hh, by - hh * .5, x1 - x0 + hh * 2, hh * .5 + 1);
    g.fillStyle = css(T.f2); g.fill();
    g.strokeStyle = css(T.e1, .34); g.lineWidth = Math.max(1, D); g.beginPath();
    for (i = 0; i < cl.length; i++) { g.moveTo(cl[i][0] - cl[i][1] * .92, by - cl[i][1] * .62); g.arc(cl[i][0], by - cl[i][1] * .62, cl[i][1], 3.4, 6.0); }
    g.stroke();
  }
  function reflect(G, water, part) {                               // Spiegelung von Himmel, Stadt und Wahrzeichen auf dem Boden (in zwei Hälften, damit kein Bild lange hängt)
    var g = G.g, T = G.T, R = Math.min(hz - 2, Math.round((H - hz) * (water ? .66 : .36))), fc, fx, gr, y, ph = G.seed * .37, sh = 2 * D, a0 = water ? .62 : .2, t, dx, N, y0, y1;
    if (R < 8) return;
    if (!part) {
      fc = document.createElement('canvas'); fc.width = W; fc.height = R; fx = fc.getContext('2d'); G.fc = fc;
      fx.translate(0, R); fx.scale(1, -1); fx.drawImage(G.c, 0, hz - R, W, R, 0, 0, W, R); fx.setTransform(1, 0, 0, 1, 0, 0);
      fx.globalCompositeOperation = 'destination-in'; gr = fx.createLinearGradient(0, 0, 0, R); gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(.5, 'rgba(0,0,0,.42)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); fx.fillStyle = gr; fx.fillRect(0, 0, W, R);
    }
    fc = G.fc; if (!fc) return;
    if (water) {
      N = Math.ceil(R / sh); y0 = part ? N >> 1 : 0; y1 = part ? N : N >> 1;
      for (y = y0; y < y1; y++) { t = y / N; dx = Math.round(Math.sin(y * .9 + ph) * (.4 + 3.6 * t) * D + Math.sin(y * .23 + ph * 2) * 2 * D * t); g.globalAlpha = a0 * (1 - t * .25); g.drawImage(fc, 0, y * sh, W, sh, dx, hz + 1 + y * sh, W, sh); }
      g.globalAlpha = 1;
    } else if (!part) { g.globalAlpha = a0; g.drawImage(fc, 0, hz + 1); g.globalAlpha = 1; }
    if (part) { fc.width = fc.height = 1; G.fc = null; }
  }
  function atmos(G) {                                              // Dunstband am Horizont, Randabdunklung
    var g = G.g, T = G.T, y0 = hz - hz * .16, y1 = hz + (H - hz) * .07, gr = g.createLinearGradient(0, y0, 0, y1);
    gr.addColorStop(0, css(T.sky[3], 0)); gr.addColorStop(.72, css(mix(T.glow, T.sky[3], .45), .2)); gr.addColorStop(1, css(T.glow, 0));
    g.fillStyle = gr; g.fillRect(0, y0, W, y1 - y0);
    gr = g.createRadialGradient(W / 2, H * .55, Math.min(W, H) * .35, W / 2, H * .55, Math.max(W, H) * .78); gr.addColorStop(0, 'rgba(2,0,10,0)'); gr.addColorStop(1, 'rgba(2,0,10,.34)');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
  }
  function hazeRidge(G, amp, waves, seed) {                         // ferne, vom Dunst aufgehellte Bergkette
    var g = G.g, T = G.T, r = rng(seed), p1 = r() * 6.28, p2 = r() * 6.28, k1 = 6.2832 * waves / W, k2 = k1 * 2.9, base = hz + 1, x, st = 6 * D, col = mix(T.f1, T.glow, .4);
    g.beginPath(); g.moveTo(-10, base);
    for (x = -10; x <= W + 10 + st; x += st) g.lineTo(x, base - amp * (.55 + .3 * Math.sin(x * k1 + p1) + .15 * Math.sin(x * k2 + p2)));
    g.lineTo(W + 10, base); g.closePath();
    g.fillStyle = vgrad(g, base - amp * 1.1, base, [[0, css(col, .5)], [1, css(mix(col, T.glow, .5), .16)]]); g.fill();
    g.strokeStyle = css(mix(T.glow, T.e2, .35), .2); g.lineWidth = Math.max(1, D); g.beginPath();
    for (x = -10; x <= W + 10 + st; x += st) { var yy = base - amp * (.55 + .3 * Math.sin(x * k1 + p1) + .15 * Math.sin(x * k2 + p2)); if (x < 0) g.moveTo(x, yy); else g.lineTo(x, yy); }
    g.stroke();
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
      near: function (G) { ridge(G, hz * .08, 3, G.T.f2, G.T.e1, 1, G.seed + 2, 2); lmDraw(G, W * .27, 0, LM.sphinx, { fit: .2, wf: .2, base: hz + 1 + 5 * D, halo: 0, fill: G.T.f2, edge: G.T.e1, lw: .9 }); } },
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
    { de: 'Amazonas', en: 'Amazon', water: 1, sky: ['#010a08', '#053524', '#0e7a48', '#6af08a', '#e8ff9a'], glow: '#d8ff9a', f1: '#04281c', f2: '#02120c', e1: '#4aff9a', e2: '#b6ff7a', fl: ['#06301f', '#031a12', '#010805'], vg: '#4aff9a', hg: '#b6ff7a', pc: '#d8ff7a', pt: 'firefly', sf: .4,
      far: function (G) { amazon(G, 0); },
      farB: function (G) { amazon(G, 2); },
      near: function (G) { amazon(G, 1); } },
    { de: 'Arktis', en: 'Arctic', water: 1, sky: ['#01030e', '#04204a', '#0c5a7a', '#2a9aa0', '#9ae8e0'], glow: '#9ae8e0', f1: '#0a2a4a', f2: '#05162c', e1: '#bff6ff', e2: '#ffffff', fl: ['#0b3a5a', '#06203a', '#030a18'], vg: '#9af0ff', hg: '#ffffff', pc: '#ffffff', pt: 'snow', sf: 1, x: ['#e6fbff', '#3dffb0', '#ff5ad8'],
      far: function (G) { var T = G.T; aurora(G, T.x[1], T.x[2], G.seed + 1); moon(G, W * .78, hz * .3, hz * .1, T.x[0], true); },
      farB: function (G) { var T = G.T, sn = [235, 250, 255]; shelf(G, .13, T.f1, T.e1, G.seed + 2); iceberg(G, W * .3, W * .34, hz * .5, G.seed + 3, T.f1, T.e1, sn); iceberg(G, W * .74, W * .26, hz * .38, G.seed + 4, T.f1, T.e1, sn); iceberg(G, W * .56, W * .17, hz * .26, G.seed + 5, T.f1, T.e1, sn); },
      near: function (G) { },
      front: function (G) {                                          // vorne im Wasser: Eisschollen und Eisbär (nach dem Horizontglühen gezeichnet, damit nichts verwaschen wird)
        var g = G.g, T = G.T, y = hz + 30 * D, fl = [[.15, y, .26], [.86, hz + 22 * D, .17], [.52, hz + 11 * D, .08]], i, f, hh;
        for (i = 0; i < fl.length; i++) {
          f = fl[i]; hh = W * f[2] * .09;
          g.fillStyle = 'rgba(2,10,24,.26)'; g.beginPath(); g.ellipse(W * f[0], f[1] + hh * .9, W * f[2] * .5, hh * .7, 0, 0, 6.2832); g.fill();
          floe(G, W * f[0], f[1], W * f[2], T.f2, T.e2);
        }
        lmDrawAt(G, W * .15, y - 1.2 * D, hz * .22, bearB, { fill: mix(T.f2, [150, 195, 220], .5), edge: [255, 255, 255], lw: .9 });
      } },
    { de: 'Feuerwelt', en: 'Fire world', sky: ['#0a0100', '#3a0508', '#a0170a', '#ff5a14', '#ffd070'], glow: '#ffb040', f1: '#2a0604', f2: '#150302', e1: '#ff7a1a', e2: '#ffb040', fl: ['#3a0a05', '#1c0503', '#0a0201'], vg: '#ff5a14', hg: '#ffb040', pc: '#ff9a3a', pt: 'ash', sf: .5, x: ['#ffd070', '#ff3a14', '#ff5a14'],
      far: function (G) { var T = G.T; sun(G, W * .24, hz * .9, hz * .3, T.x[0], T.x[1], false); spikes(G, .2, T.f1, T.e1, G.seed + 1, .8, 1.3); volcano(G, W * .64, hz * .62, W * .3, T.f1, T.e1, T.x[2]); },
      near: function (G) { spikes(G, .12, G.T.f2, G.T.e2, G.seed + 2, 1, 1.6); } },
    { de: 'New York', en: 'New York', water: 1, sky: ['#03041a', '#10185a', '#2e3a96', '#c0508a', '#ffb080'], glow: '#ffb080', f1: '#14104a', f2: '#08061e', e1: '#6a8aff', e2: '#ffb25a', fl: ['#1c1052', '#0e0838', '#04020f'], vg: '#ff9a5a', hg: '#6ac8ff', pc: '#ffc08a', pt: 'ember', sf: .8,
      far: function (G) { city(G, .3, G.T.f1, G.T.e1, G.seed + 1, .8, 'tier'); lmDraw(G, W * .36, 0, LM.empire, { fit: .74, wf: .1, edge: G.T.e2, fill: G.T.f1, ld: 1 }); },
      near: function (G) { var T = G.T; city(G, .1, T.f2, T.e2, G.seed + 2, 1.1, 'tier'); lmDraw(G, W * .74, 0, LM.liberty, { fit: .5, wf: .09, base: hz + 8 * D, halo: 0, fill: T.f2, edge: T.e2, lw: .9, ld: -1 }); sailboats(G, T.f2, T.e2, G.seed + 9); } },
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

  /* ---------- Wahrzeichen: Bausteine (y zeigt nach oben, 100 = Höhe des Bauwerks, x um die Mitte) ---------- */
  var PI = Math.PI;
  function arcPts(cx, cy, rx, ry, a0, a1, n) { var o = [], i, a; for (i = 0; i <= n; i++) { a = a0 + (a1 - a0) * i / n; o.push(cx + rx * Math.cos(a), cy + ry * Math.sin(a)); } return o; }
  function polyArea(a) { var s = 0, n = a.length / 2, i, j; for (i = 0; i < n; i++) { j = (i + 1) % n; s += a[2 * i] * a[2 * j + 1] - a[2 * j] * a[2 * i + 1]; } return s / 2; }
  function mkB() {
    var polys = [], lines = [], lits = [], fls = [], B = {};
    function add(a, hole) {                                      // Füllungen gegen den Uhrzeigersinn, Löcher im Uhrzeigersinn
      var ar = polyArea(a), i, r;
      if ((ar > 0) === !!hole) { r = []; for (i = a.length - 2; i >= 0; i -= 2) r.push(a[i], a[i + 1]); a = r; }
      polys.push(a);
    }
    B.p = function (a) { add(a); return B; };
    B.hp = function (a) { add(a, 1); return B; };
    B.r = function (x, y, w, h) { add([x, y, x + w, y, x + w, y + h, x, y + h]); return B; };
    B.c = function (cx, y, w, h) { return B.r(cx - w / 2, y, w, h); };
    B.hr = function (x, y, w, h) { add([x, y, x + w, y, x + w, y + h, x, y + h], 1); return B; };
    B.hc = function (cx, cy, r) { var a = arcPts(cx, cy, r, r, 0, 2 * PI, 32); a.length -= 2; add(a, 1); return B; };
    B.s = function (cx, a) {                                      // symmetrisch: rechte Hälfte von unten nach oben (dx, y, dx, y …)
      var R = [], L = [], i;
      for (i = 0; i < a.length; i += 2) R.push(cx + a[i], a[i + 1]);
      for (i = a.length - 2; i >= 0; i -= 2) if (a[i] !== 0) L.push(cx - a[i], a[i + 1]);
      add(R.concat(L)); return B;
    };
    B.dome = function (cx, y, rx, ry) { add(arcPts(cx, y, rx, ry === undefined ? rx : ry, 0, PI, 26)); return B; };
    B.circ = function (cx, cy, r) { var a = arcPts(cx, cy, r, r, 0, 2 * PI, 32); a.length -= 2; add(a); return B; };
    B.ell = function (cx, cy, rx, ry) { var a = arcPts(cx, cy, rx, ry, 0, 2 * PI, 32); a.length -= 2; add(a); return B; };
    B.tri = function (cx, y, w, h) { add([cx - w / 2, y, cx + w / 2, y, cx, y + h]); return B; };
    B.arch = function (cx, y, w, h) { var a = [cx - w / 2, y, cx - w / 2, y + h - w / 2].concat(arcPts(cx, y + h - w / 2, w / 2, w / 2, PI, 0, 14)); a.push(cx + w / 2, y); add(a, 1); return B; };
    B.onion = function (cx, y, r, h) { return B.s(cx, [.36 * r, y, .6 * r, y + .05 * h, .92 * r, y + .18 * h, r, y + .3 * h, .9 * r, y + .45 * h, .62 * r, y + .62 * h, .3 * r, y + .8 * h, .1 * r, y + .93 * h, 0, y + h]); };
    B.minaret = function (cx, y, w, h) { return B.s(cx, [w * .5, y, w * .42, y + h * .74, w * .8, y + h * .74, w * .8, y + h * .78, w * .4, y + h * .78, w * .34, y + h * .88, 0, y + h]); };
    B.tube = function (x1, y1, x2, y2, w) { var dx = x2 - x1, dy = y2 - y1, l = Math.sqrt(dx * dx + dy * dy) || 1, nx = -dy / l * w / 2, ny = dx / l * w / 2; add([x1 + nx, y1 + ny, x2 + nx, y2 + ny, x2 - nx, y2 - ny, x1 - nx, y1 - ny]); return B; };
    B.star = function (cx, cy, R, r, n) { var a = [], i, k = n || 5, an, rr; for (i = 0; i < k * 2; i++) { an = PI / 2 + i * PI / k; rr = i % 2 ? (r || R * .42) : R; a.push(cx + Math.cos(an) * rr, cy + Math.sin(an) * rr); } add(a); return B; };
    B.ln = function (a) { lines.push(a); return B; };
    B.arcLn = function (cx, cy, rx, ry, a0, a1) { lines.push(arcPts(cx, cy, rx, ry, a0, a1, 30)); return B; };
    B.wheel = function (cx, cy, R, caps) {                        // Riesenrad: Ring aus Linien, Speichen, Gondeln
      var i, a; B.arcLn(cx, cy, R, R, 0, 2 * PI); B.arcLn(cx, cy, R * .94, R * .94, 0, 2 * PI);
      for (i = 0; i < caps; i++) { a = i / caps * 2 * PI; B.ln([cx, cy, cx + Math.cos(a) * R, cy + Math.sin(a) * R]); B.circ(cx + Math.cos(a) * R, cy + Math.sin(a) * R, R * .045); }
      return B;
    };
    B.lit = function (x, y, w, h) { lits.push(x, y, w, h); return B; };
    B.fl = function (a) { fls.push(a); return B; };                                 // hellere Fläche (Schnee, weisse Wände) – nur innerhalb der Form sichtbar
    B.flr = function (x, y, w, h) { fls.push([x, y, x + w, y, x + w, y + h, x, y + h]); return B; };
    B.flPath = function () { var P = new Path2D(), i; fls.forEach(function (a) { P.moveTo(a[0], a[1]); for (i = 2; i < a.length; i += 2) P.lineTo(a[i], a[i + 1]); P.closePath(); }); return P; };
    B.hasFl = function () { return fls.length > 0; };
    B.fillPath = function () { var P = new Path2D(), i; polys.forEach(function (a) { P.moveTo(a[0], a[1]); for (i = 2; i < a.length; i += 2) P.lineTo(a[i], a[i + 1]); P.closePath(); }); return P; };
    B.linePath = function () { var P = new Path2D(), i; lines.forEach(function (a) { P.moveTo(a[0], a[1]); for (i = 2; i < a.length; i += 2) P.lineTo(a[i], a[i + 1]); }); return P; };
    B.lits = lits;
    B.bounds = function () {
      var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      function eat(a) { var i; for (i = 0; i < a.length; i += 2) { if (a[i] < x0) x0 = a[i]; if (a[i] > x1) x1 = a[i]; if (a[i + 1] < y0) y0 = a[i + 1]; if (a[i + 1] > y1) y1 = a[i + 1]; } }
      polys.forEach(eat); lines.forEach(eat);
      return [x0, Math.min(0, y0), x1, y1];
    };
    return B;
  }
  var LM = {};                                                    // Wahrzeichen: Name -> function (B, G, u) oder { f: …, post: function (G, cx, h) }
  function lmDraw(G, cx, h, lm, o) {
    o = o || {};
    var g = G.g, T = G.T, u = h / 100, B = mkB(), edge = o.edge || T.e1, fill = o.fill || T.f1, lw = o.lw || 1, P, S, i, f = typeof lm === 'function' ? lm : lm.f, bb, w, ht, tx = 0, al = o.a === undefined ? 1 : o.a, k, by = o.base === undefined ? hz + 1 : o.base;
    f(B, G, u); bb = B.bounds(); w = Math.max(10, bb[2] - bb[0]); ht = Math.max(20, bb[3]);
    if (o.fit) {                                                  // automatische Grösse: Höhe begrenzt durch Horizont, Breite durch Bildbreite
      u = Math.max(Math.min(hz * o.fit / ht, W * (o.wf || .32) / w), hz * (o.minf || .3) / ht) * (o.sz || 1); h = u * 100;
      tx = -(bb[0] + bb[2]) / 2;
    }
    k = D / u; P = B.fillPath(); S = B.linePath();
    g.save(); g.translate(cx, by); g.scale(u, -u); g.translate(tx, 0); g.lineJoin = 'round'; g.lineCap = 'round';
    if (o.halo !== 0) {                                           // Schein um das Wahrzeichen + Lichtsäule dahinter
      var hR = Math.max(w, ht) * .85, hg = g.createRadialGradient(0, ht * .46, 0, 0, ht * .46, hR); hg.addColorStop(0, css(edge, .2)); hg.addColorStop(.5, css(T.glow, .06)); hg.addColorStop(1, css(edge, 0)); g.fillStyle = hg; g.fillRect(-hR, ht * .46 - hR, 2 * hR, 2 * hR);
    }
    var uni = o.union || lm.union;                                // Tiere u. Ä.: nur der Aussenrand soll leuchten (Rand zuerst, dann die Füllung darüber)
    if (uni) { g.strokeStyle = css(edge, .22 * al); g.lineWidth = 8 * k * lw; g.stroke(P); g.strokeStyle = css(edge, .95 * al); g.lineWidth = 3 * k * lw; g.stroke(P); }
    g.fillStyle = vgrad(g, ht, 0, [[0, css(mix(fill, edge, .2))], [1, css(fill)]]); g.fill(P);
    if (B.hasFl()) { g.save(); g.clip(P); g.fillStyle = css(mix(T.pc, [255, 255, 255], .5), o.flA !== undefined ? o.flA : lm.flA !== undefined ? lm.flA : .34); g.fill(B.flPath()); g.restore(); }
    if (o.shade !== 0) {                                          // Flutlicht von unten und Seitenlicht (Sonne/Mond liegen auf der Gegenseite)
      g.save(); g.clip(P);
      var up = g.createLinearGradient(0, 0, 0, ht * .75), uc = mix(T.pc, edge, .3), ua = o.up === undefined ? 1 : o.up;
      up.addColorStop(0, css(uc, .5 * ua)); up.addColorStop(.35, css(uc, .2 * ua)); up.addColorStop(1, css(uc, 0)); g.fillStyle = up; g.fillRect(bb[0] - 4, -2, w + 8, ht * .78);
      if (o.ld) {
        var sd = g.createLinearGradient(bb[0], 0, bb[2], 0), l0 = o.ld < 0 ? 'rgba(255,255,255,.12)' : 'rgba(0,0,0,.26)', l1 = o.ld < 0 ? 'rgba(0,0,0,.26)' : 'rgba(255,255,255,.12)';
        sd.addColorStop(0, l0); sd.addColorStop(.5, 'rgba(0,0,0,0)'); sd.addColorStop(1, l1); g.fillStyle = sd; g.fillRect(bb[0] - 4, -2, w + 8, ht + 8);
      }
      g.restore();
    }
    if (lm.win && o.nowin !== 1) {                                // beleuchtete Fenster (Raster in Pixeln, nur innerhalb der Form)
      var wr = lm.win, wc = [css(T.pc, .95), css(mix(T.pc, [255, 255, 255], .5), .9), css(edge, .85)];
      g.save(); g.clip(P); g.setTransform(1, 0, 0, 1, 0, 0);
      winGrid(g, cx + u * (wr[0] + tx), by - u * wr[3], cx + u * (wr[2] + tx), by - u * wr[1], 6.4 * D, 9.4 * D, 2.4 * D, 3.5 * D, wr[4] || .42, wc, rng(G.seed + 17 + Math.round(w)), .16);
      g.restore();
    }
    g.strokeStyle = css(edge, .22 * al); g.lineWidth = 6 * k * lw; if (!uni) g.stroke(P); g.lineWidth = 4 * k * lw; g.stroke(S);
    g.strokeStyle = css(edge, .95 * al); g.lineWidth = 1.5 * k * lw; if (!uni) g.stroke(P); g.lineWidth = 1.3 * k * lw; g.stroke(S);
    if (B.lits.length) { g.fillStyle = css(T.pc, .9); for (i = 0; i < B.lits.length; i += 4) g.fillRect(B.lits[i], B.lits[i + 1], B.lits[i + 2], B.lits[i + 3]); }
    g.restore();
    if (lm.post) lm.post(G, cx, ht * u);
    return { x0: cx + u * (bb[0] + tx), x1: cx + u * (bb[2] + tx), top: by - u * ht, u: u, w: u * w };
  }
  function lmDrawAt(G, cx, base, h, lm, o) { o = o || {}; o.base = base; o.halo = 0; o.shade = 0; o.nowin = 1; return lmDraw(G, cx, h, lm, o); }

  /* ---------- Gelände, Wolken und Vordergründe für die Hauptstadt-Welten ---------- */
  function cloudBand(G, cx, cy, w, h, col, a) {
    var g = G.g, gr;
    g.save(); g.translate(cx, cy); g.scale(1, h / w); gr = g.createRadialGradient(0, 0, 0, 0, 0, w / 2); gr.addColorStop(0, css(col, a)); gr.addColorStop(1, css(col, 0)); g.fillStyle = gr; g.fillRect(-w / 2, -w / 2, w, w); g.restore();
  }
  function rowhouses(G, fill, edge, seed, hFrac) {
    var g = G.g, T = G.T, r = rng(seed), base = hz + 1, x = -6 * D, i, c, w, h, t, wc = css(T.pc, .88), wc2 = css(mix(T.pc, [255, 255, 255], .5), .85), rf;
    while (x < W + 6 * D) {
      w = (22 + r() * 30) * D * (.6 + W / 1500); h = hz * hFrac * (.55 + r() * .6); t = r(); rf = t < .4 ? w * .36 : t < .7 ? w * .12 : w * .18;
      g.beginPath(); g.moveTo(x, base); g.lineTo(x, base - h);
      if (t < .4) { g.lineTo(x + w / 2, base - h - w * .36); g.lineTo(x + w, base - h); }
      else if (t < .7) { g.lineTo(x + w * .18, base - h); g.lineTo(x + w * .18, base - h - w * .12); g.lineTo(x + w * .82, base - h - w * .12); g.lineTo(x + w * .82, base - h); g.lineTo(x + w, base - h); }
      else g.lineTo(x + w, base - h - w * .18);
      g.lineTo(x + w, base); g.closePath(); neon(g, vgrad(g, base - h - rf, base, [[0, css(fill)], [1, css(mix(fill, T.glow, .24))]]), edge, .8);
      if (r() < .4) { g.fillStyle = css(fill); g.fillRect(x + w * (.62 + r() * .2), base - h - rf * .8 - w * .16, w * .1, w * .2); }                       // Schornstein
      for (i = 0; i < 3; i++) for (c = 0; c < 2; c++) if (r() < .5) { g.fillStyle = r() < .2 ? wc2 : wc; g.fillRect(x + w * (.2 + c * .42), base - h * (.28 + i * .24) - 3 * D, 2.6 * D, 3.6 * D); }
      x += w;
    }
  }
  function cacti(G, fill, edge, seed) {
    var g = G.g, r = rng(seed), xs = [.06, .16, .86, .95], i, x, h, w, by = hz + 1, ar;
    g.lineCap = 'round'; g.lineJoin = 'round';
    for (i = 0; i < xs.length; i++) {
      x = W * (xs[i] + (r() - .5) * .03); h = hz * (.12 + r() * .14); w = h * .16; ar = h * (.2 + r() * .1);
      [[edge, w + 3 * D, .8], [fill, w, 1]].forEach(function (s) {
        g.strokeStyle = css(s[0], s[2]); g.lineWidth = s[1]; g.beginPath(); g.moveTo(x, by); g.lineTo(x, by - h);
        g.moveTo(x, by - h * .45); g.lineTo(x - ar, by - h * .45); g.lineTo(x - ar, by - h * .72); g.moveTo(x, by - h * .6); g.lineTo(x + ar * .8, by - h * .6); g.lineTo(x + ar * .8, by - h * .82); g.stroke();
      });
    }
  }
  function giraffes(G, fill, edge, seed) {
    var r = rng(seed), xs = [.37, .45], i;
    for (i = 0; i < xs.length; i++) lmDrawAt(G, W * (xs[i] + r() * .02), hz + 1 + 4 * D, hz * (.3 - i * .06), giraffe, { fill: fill, edge: edge, lw: .8 });
  }
  function sailboat(B) { B.p([-30, 0, 30, 0, 22, 8, -22, 8]).p([-4, 10, -4, 70, 22, 10]).p([-10, 10, -10, 54, -28, 10]).ln([-4, 70, -4, 82]); }
  function gondola(B) { B.p([-30, 10, -24, 2, 24, 2, 32, 12, 35, 22, 30, 15, 22, 8, -22, 8]).c(-12, 8, 2.4, 18).circ(-12, 29, 2.2).ln([-12, 20, -28, 3]); }
  function sailboats(G, fill, edge, seed, shape) {
    var r = rng(seed), xs = [.07, .22, .84, .95], i;
    for (i = 0; i < xs.length; i++) lmDrawAt(G, W * (xs[i] + (r() - .5) * .02), hz + 1 + (6 + r() * 14) * D, hz * (.1 + r() * .08), shape || sailboat, { fill: fill, edge: edge, lw: .8 });
  }
  function terrain(G, kind, seed) {
    var T = G.T, snow = T.x ? T.x[2] : [255, 255, 255];
    if (kind === 'hills') { ridge(G, hz * .14, 4, T.f1, T.e2, .8, seed + 1, 0); }
    else if (kind === 'hills2') { ridge(G, hz * .22, 3, T.f1, T.e2, .8, seed + 1, 0); ridge(G, hz * .12, 5, mix(T.f1, T.f2, .5), T.e1, .8, seed + 2, 1); }
    else if (kind === 'mount') { peak(G, W * .13, hz * .4, W * .26, .22, seed + 2, T.f1, T.e1, .7, snow); peak(G, W * .9, hz * .34, W * .24, .2, seed + 3, T.f1, T.e1, .7, snow); }
    else if (kind === 'alps') { peak(G, W * .1, hz * .46, W * .3, .2, seed + 2, T.f1, T.e1, .7, snow); peak(G, W * .56, hz * .3, W * .26, .2, seed + 4, T.f1, T.e1, .7, snow); peak(G, W * .92, hz * .5, W * .3, .2, seed + 3, T.f1, T.e1, .7, snow); }
    else if (kind === 'dunes') { ridge(G, hz * .2, 2.4, T.f1, T.e2, .8, seed + 1, 0); ridge(G, hz * .1, 3.5, mix(T.f1, T.f2, .5), T.e1, .8, seed + 2, 2); }
    else if (kind === 'far') { ridge(G, hz * .08, 6, T.f1, T.e2, .6, seed + 1, 0); }
  }
  function nearLayer(G, kind, seed) {
    var T = G.T;
    if (kind === 'city') city(G, .075, T.f2, T.e2, seed + 4, 1);
    else if (kind === 'low') city(G, .045, T.f2, T.e2, seed + 4, 1);
    else if (kind === 'rows') rowhouses(G, T.f2, T.e2, seed + 5, .08);
    else if (kind === 'pines') { pines(G, .085, T.f2, T.e1, seed + 5); pines(G, .05, T.f2, T.e2, seed + 7); }
    else if (kind === 'hills') ridge(G, hz * .06, 3, T.f2, T.e1, 1, seed + 6, 2);
    else if (kind === 'palms') { ridge(G, hz * .04, 2.5, T.f2, T.e2, .9, seed + 2, 1); palm(G, W * .08, hz * .9, W * .04, T.f2, T.e2, seed + 3); palm(G, W * .17, hz * .6, -W * .025, T.f2, T.e2, seed + 5); palm(G, W * .9, hz * .86, -W * .045, T.f2, T.e2, seed + 7); palm(G, W * .81, hz * .56, W * .02, T.f2, T.e2, seed + 9); }
    else if (kind === 'palms2') { ridge(G, hz * .04, 2.5, T.f2, T.e2, .9, seed + 2, 1); palm(G, W * .07, hz * .46, W * .02, T.f2, T.e2, seed + 3); palm(G, W * .15, hz * .3, -W * .014, T.f2, T.e2, seed + 5); palm(G, W * .93, hz * .42, -W * .022, T.f2, T.e2, seed + 7); palm(G, W * .85, hz * .27, W * .012, T.f2, T.e2, seed + 9); }
    else if (kind === 'cacti') { ridge(G, hz * .05, 2.5, T.f2, T.e2, .9, seed + 2, 1); cacti(G, T.f2, T.e2, seed + 3); }
    else if (kind === 'acacia') { ridge(G, hz * .04, 3, T.f2, T.e2, .9, seed + 2, 1); acacias(G, T.f2, T.e2, seed + 3); }
    else if (kind === 'giraffes') { ridge(G, hz * .04, 3, T.f2, T.e2, .9, seed + 2, 1); giraffes(G, T.f2, T.e2, seed + 3); acacias(G, T.f2, T.e1, seed + 4); }
    else if (kind === 'boats') sailboats(G, T.f2, T.e2, seed + 3);
    else if (kind === 'gondolas') sailboats(G, T.f2, T.e2, seed + 3, gondola);
    else if (kind === 'caravan') { ridge(G, hz * .05, 3, T.f2, T.e2, .9, seed + 2, 1); caravan(G, T.f2, T.e2, W * .12, 3, hz * .24); }
    else if (kind === 'spikes') spikes(G, .12, T.f2, T.e2, seed + 2, 1, 1.6);
  }

  /* ---------- Wahrzeichen 1: Mitteleuropa, Norden, Westen ---------- */
  LM.bern = function (B) {                                       // Bundeshaus mit Kuppel + Münsterturm
    B.c(8, 0, 56, 16).c(-12, 0, 20, 22).c(28, 0, 20, 22).c(8, 16, 24, 8).dome(8, 24, 13, 16).c(8, 38, 3, 8).tri(8, 46, 4, 11)
      .s(-44, [6, 0, 6, 38, 4.6, 38, 4.6, 60, 3, 60, 0, 100]).tri(-44, 38, 14, 5).c(-44, 50, 9, 3);
  };
  LM.vaduz = function (B) {                                      // Schloss Vaduz auf dem Hügel
    B.p([-62, 0, -40, 14, -16, 24, 10, 26, 34, 18, 62, 0]).r(-20, 24, 40, 20).c(-8, 44, 12, 26).tri(-8, 70, 15, 14).c(14, 44, 9, 14).tri(14, 58, 12, 10).r(-26, 24, 6, 28).r(20, 24, 6, 24)
      .r(-12, 70, 2, 3).r(-8, 70, 2, 3).r(-4, 70, 2, 3);
  };
  LM.wien = function (B) {                                       // Riesenrad + Stephansdom
    B.wheel(-18, 50, 42, 18).tube(-18, 50, -36, 0, 2).tube(-18, 50, 0, 0, 2).s(44, [5, 0, 5, 36, 3.6, 36, 3.6, 58, 2.6, 58, 0, 100]).p([20, 0, 20, 30, 34, 36, 54, 36, 62, 30, 62, 0]);
  };
  LM.prag = function (B) {                                       // Prager Burg mit Veitsdom
    B.p([-62, 0, -62, 12, -40, 14, 62, 14, 62, 0]).r(-14, 14, 44, 20).p([-16, 34, -6, 46, 24, 46, 32, 34]).s(-8, [3.6, 46, 3.6, 62, 0, 82]).s(2, [3.6, 46, 3.6, 62, 0, 82]).s(24, [4.4, 14, 4.4, 56, 5.6, 58, 0, 76])
      .r(-56, 14, 28, 18).p([-58, 32, -42, 42, -26, 32]);
  };
  LM.berlin = function (B) {                                     // Brandenburger Tor + Fernsehturm
    var i;
    for (i = 0; i < 6; i++) B.r(-24 + i * 9.6, 0, 3.8, 30);
    B.r(-30, 30, 60, 7).r(-27, 37, 54, 6).c(0, 43, 15, 6).ell(-4, 52, 4, 3.4).ell(4, 52, 4, 3.4).tri(0, 49, 4, 10).r(-42, 0, 10, 26).r(32, 0, 10, 26).p([-42, 26, -37, 31, -32, 26]).p([32, 26, 37, 31, 42, 26])
      .s(-58, [1.6, 0, 1.2, 62, 0, 62]).circ(-58, 68, 7).tri(-58, 66, 3, 3).ln([-58, 75, -58, 100]);
  };
  LM.warschau = function (B) {                                   // Kulturpalast
    B.c(0, 0, 76, 24).c(0, 24, 44, 22).c(0, 46, 28, 14).c(0, 60, 18, 10).c(0, 70, 12, 8).s(0, [4, 78, 2.4, 90, 0, 100]).c(-30, 24, 8, 10).c(30, 24, 8, 10).c(-22, 46, 5, 8).c(22, 46, 5, 8)
      .lit(-6, 30, 2, 3).lit(4, 30, 2, 3).lit(-10, 10, 2, 3).lit(8, 10, 2, 3);
  };
  LM.vilnius = function (B) {                                    // St.-Annen-Kirche, dahinter Gediminas-Turm
    B.p([-64, 0, -46, 8, -30, 24, -14, 34, 4, 30, 24, 18, 44, 6, 62, 0]).c(-30, 30, 11, 18).tri(-30, 48, 14, 8).ln([-30, 56, -30, 66]).p([-18, 0, -18, 40, -12, 46, -6, 40, -6, 54, 0, 62, 6, 54, 6, 40, 12, 46, 18, 40, 18, 0])
      .tri(-15, 42, 2.8, 12).tri(15, 42, 2.8, 12).tri(0, 60, 3, 12).tri(-9, 52, 2.4, 9).tri(9, 52, 2.4, 9).p([-14, 40, 14, 40, 14, 20, -14, 20]);
  };
  LM.riga = function (B) {                                       // Freiheitsdenkmal + Petrikirche
    B.r(-12, 0, 24, 5).r(-9, 5, 18, 5).s(0, [5, 10, 3.6, 60, 4.4, 60, 4.4, 64, 3, 64, 3, 66, 0, 66]).c(0, 66, 5, 10).circ(0, 80, 3).tube(0, 72, -6, 86, 2).tube(0, 72, 6, 86, 2).circ(-7, 88, 2.6).circ(0, 92, 2.6).circ(7, 88, 2.6)
      .s(-40, [6, 0, 6, 46, 3.6, 46, 3.6, 64, 0, 100]).r(-30, 0, 70, 3);
  };
  LM.tallinn = function (B) {                                    // Stadtmauer, Türme, Olaikirche
    var i;
    B.r(-62, 0, 124, 20);
    for (i = 0; i < 20; i++) B.r(-62 + i * 6.4, 20, 3.4, 4);
    B.c(-44, 0, 12, 40).tri(-44, 40, 16, 20).c(-20, 0, 14, 50).tri(-20, 50, 18, 22).s(6, [4, 0, 4, 58, 2.4, 58, 0, 100]).c(34, 0, 10, 46).tri(34, 46, 13, 14).c(52, 0, 9, 34).tri(52, 34, 12, 13)
      .lit(-47, 28, 2, 3).lit(-23, 34, 2, 3).lit(30, 30, 2, 3);
  };
  LM.helsinki = function (B) {                                   // Dom mit Treppe
    B.p([-46, 0, -46, 4, -38, 4, -38, 8, -30, 8, -30, 12, 30, 12, 30, 8, 38, 8, 38, 4, 46, 4, 46, 0]).c(0, 12, 44, 14).p([-22, 26, 0, 36, 22, 26]).c(0, 26, 20, 8).dome(0, 34, 12, 15).c(0, 49, 3, 5).c(0, 52, 1.2, 8).c(0, 57, 5, 1.2)
      .c(-17, 26, 6, 6).dome(-17, 32, 3.6, 5).c(17, 26, 6, 6).dome(17, 32, 3.6, 5);
  };
  LM.stockholm = function (B) {                                  // Stadshuset mit drei Kronen
    B.r(-50, 0, 62, 22).p([-52, 22, -46, 30, 8, 30, 14, 22]).c(30, 0, 16, 58).c(30, 58, 11, 10).c(30, 68, 7, 6).s(30, [4, 74, 3.2, 84, 0, 98]).circ(30, 100, 1.8).tri(14, 0, 20, 12).r(-60, 0, 8, 16).p([-62, 16, -56, 24, -50, 16])
      .lit(-40, 10, 3, 4).lit(-28, 10, 3, 4).lit(-16, 10, 3, 4).lit(-4, 10, 3, 4);
  };
  LM.oslo = function (B) {                                       // Opernhaus + Holmenkollen-Schanze
    B.p([-60, 0, -60, 3, -36, 8, -10, 18, 14, 30, 36, 34, 36, 0]).r(34, 0, 18, 40).tri(43, 40, 20, 6).c(-47, 0, 5, 56).p([-50, 58, -44, 58, -10, 24, -6, 14, -9, 14, -48, 50]).tube(-47, 56, -40, 24, 1.4).tube(-47, 40, -30, 16, 1.2)
      .lit(-52, 4, 4, 2).lit(-44, 6, 4, 2);
  };
  LM.kopenhagen = function (B) {                                 // Erlöserkirche mit Wendeltreppe-Turm
    var i, pts = [];
    B.c(0, 0, 16, 52).c(0, 52, 11, 10).c(-36, 0, 12, 36).tri(-36, 36, 15, 10).c(40, 0, 14, 40).r(33, 40, 14, 3).s(0, [3.4, 62, 2.6, 70, 1.2, 94, 0, 98]).circ(0, 101, 2.2);
    for (i = 0; i <= 18; i++) pts.push(Math.sin(i * .9) * (3.2 - i * .12) * 1.1, 62 + i * 1.9);
    for (i = 0; i < pts.length; i += 2) pts[i] = pts[i] + 0;
    B.ln(pts.map(function (v, j) { return j % 2 ? v : v; }));
  };
  LM.amsterdam = function (B) {                                  // Grachtenhäuser + Windmühle
    var i, x, h, t;
    for (i = 0; i < 6; i++) {
      x = -58 + i * 12.6; h = 36 + ((i * 7) % 5) * 5; t = i % 3;
      if (t === 0) B.p([x, 0, x, h, x + 2, h, x + 2, h + 4, x + 4.5, h + 4, x + 4.5, h + 8, x + 8, h + 8, x + 8, h + 4, x + 10.5, h + 4, x + 10.5, h, x + 12, h, x + 12, 0]);
      else if (t === 1) B.p([x, 0, x, h, x + 2, h, x + 3, h + 7, x + 6, h + 10, x + 9, h + 7, x + 10, h, x + 12, h, x + 12, 0]);
      else B.p([x, 0, x, h, x + 6, h + 11, x + 12, h, x + 12, 0]);
      B.lit(x + 2.4, h * .5, 2, 3).lit(x + 7, h * .5, 2, 3).lit(x + 2.4, h * .25, 2, 3);
    }
    B.s(56, [8, 0, 5, 34, 6, 34, 0, 42]).tube(56, 36, 56 + 20, 36 + 20, 3).tube(56, 36, 56 - 20, 36 - 20, 3).tube(56, 36, 56 - 20, 36 + 20, 3).tube(56, 36, 56 + 20, 36 - 20, 3);
  };
  LM.brussels = function (B) {                                   // Atomium
    var pos = [[0, 12], [-17, 30], [17, 30], [0, 50], [-17, 70], [17, 70], [0, 88], [-34, 50], [34, 50]], i, e = [[0, 1], [0, 2], [1, 3], [2, 3], [1, 4], [2, 5], [3, 4], [3, 5], [4, 6], [5, 6], [1, 7], [4, 7], [2, 8], [5, 8], [3, 7], [3, 8]];
    for (i = 0; i < e.length; i++) B.tube(pos[e[i][0]][0], pos[e[i][0]][1], pos[e[i][1]][0], pos[e[i][1]][1], 2.6);
    for (i = 0; i < pos.length; i++) B.circ(pos[i][0], pos[i][1], 8.4);
  };
  LM.luxemburg = function (B) {                                  // Adolphe-Brücke
    var i;
    B.r(-62, 38, 124, 7).r(-62, 0, 124, 38).arch(0, 0, 54, 34).arch(-44, 0, 14, 24).arch(44, 0, 14, 24).arch(-24, 0, 6, 16).arch(24, 0, 6, 16);
    for (i = 0; i < 9; i++) B.r(-58 + i * 14.5, 45, 8, 9);
    B.s(54, [2.4, 45, 1.8, 78, 0, 82]).circ(54, 86, 2.4).r(46, 45, 16, 3);
  };
  LM.london = function (B) {                                     // Big Ben, Westminster, London Eye
    B.c(-34, 0, 14, 62).c(-34, 62, 17, 14).c(-34, 76, 12, 8).s(-34, [7.5, 84, 6, 90, 3, 96, 0, 100]).tri(-42, 76, 3, 12).tri(-26, 76, 3, 12).r(-62, 0, 22, 26).p([-62, 26, -52, 34, -42, 26]).wheel(24, 44, 36, 24)
      .tube(24, 44, 8, 0, 2.2).tube(24, 44, 40, 0, 2.2).lit(-38, 66, 4, 4);
  };
  LM.dublin = function (B) {                                     // Spire of Dublin + Reihenhäuser
    var i;
    B.s(0, [3.6, 0, .4, 98, 0, 100]).circ(0, 99, 1.1).r(-62, 0, 40, 20).r(22, 0, 40, 22);
    for (i = 0; i < 5; i++) B.r(-58 + i * 7.6, 20, 2, 5).r(28 + i * 7.6, 22, 2, 5);
    B.lit(-56, 8, 2.4, 3).lit(-46, 8, 2.4, 3).lit(-36, 8, 2.4, 3).lit(30, 8, 2.4, 3).lit(40, 8, 2.4, 3).lit(50, 8, 2.4, 3);
  };
  LM.reykjavik = function (B) {                                  // Hallgrímskirkja
    B.s(0, [26, 0, 26, 22, 20, 22, 20, 40, 14, 40, 14, 56, 9, 56, 9, 74, 5, 90, 0, 100]).hr(-3, 6, 6, 40).hr(-15, 6, 4, 18).hr(11, 6, 4, 18).c(0, 100, 1.2, 6).c(0, 104, 5, 1.2);
  };
  LM.lissabon = function (B) {                                   // Torre de Belém + Brücke des 25. April
    var i;
    B.r(-60, 0, 28, 28).r(-56, 28, 20, 14).c(-60, 28, 6, 8).c(-32, 28, 6, 8).dome(-60, 36, 3.4, 5).dome(-32, 36, 3.4, 5).tri(-46, 42, 8, 10).arch(-46, 0, 8, 14);
    for (i = 0; i < 6; i++) B.r(-58 + i * 4.6, 42, 2.2, 3);
    B.s(36, [2.8, 0, 2.2, 84, 0, 88]).r(0, 26, 100, 2.4).ln([36, 86, 4, 28]).ln([36, 86, 62, 28]).ln([36, 86, 70, 28]).ln([36, 86, 90, 28]);
  };
  LM.madrid = function (B) {                                     // Puerta de Alcalá
    B.r(-38, 0, 76, 36).r(-42, 36, 84, 5).r(-30, 41, 60, 8).p([-12, 49, 0, 57, 12, 49]).arch(0, 0, 16, 28).arch(-16, 0, 9, 22).arch(16, 0, 9, 22).hr(-31, 2, 8, 20).hr(23, 2, 8, 20).circ(-24, 52, 3).circ(24, 52, 3).tri(-24, 49, 6, 8).tri(24, 49, 6, 8);
  };
  LM.rom = function (B) {                                        // Kolosseum
    var i;
    B.p([-62, 0, -62, 34, -56, 38, -34, 42, 0, 43, 20, 42, 24, 36, 30, 33, 36, 28, 42, 26, 50, 20, 56, 14, 62, 0]);
    for (i = 0; i < 12; i++) { B.arch(-54 + i * 9.4, 2, 5.4, 9); B.arch(-54 + i * 9.4, 15, 5.4, 9); if (-54 + i * 9.4 < 26) B.arch(-54 + i * 9.4, 28, 5.4, 9); }
  };
  LM.valletta = function (B) {                                   // Karmeliterkuppel, Bastionen
    B.p([-64, 0, -64, 14, -52, 18, -40, 14, -36, 0]).c(-14, 0, 30, 24).c(-14, 24, 20, 12).dome(-14, 36, 11, 15).c(-14, 51, 2.6, 7).tri(-14, 58, 4, 8).s(26, [3.4, 0, 3.4, 54, 2, 54, 0, 82]).c(44, 0, 18, 22).c(44, 22, 7, 10).tri(44, 32, 9, 8)
      .arch(-14, 0, 8, 16).arch(44, 0, 6, 12);
  };

  /* ---------- Wahrzeichen 2: Osteuropa, Balkan, Mittelmeer, Nordafrika ---------- */
  function domeTower(B, x, w, y0, top, onionK) {                 // Trommel + Zwiebelkuppel + Spitze
    B.c(x, y0, w, top - y0).onion(x, top, w * .62, w * (onionK || 1.3)).c(x, top + w * (onionK || 1.3) - .5, .9, 4.5);
  }
  LM.moskau = function (B) {                                     // Basilius-Kathedrale
    B.r(-54, 0, 108, 22).r(-50, 22, 100, 4);
    B.c(0, 26, 20, 28).s(0, [11, 54, 9.4, 62, 5, 76, 0, 86]).onion(0, 78, 6, 13).c(0, 90, 1.2, 6).circ(0, 98, 1.5);
    domeTower(B, -36, 11, 26, 44); domeTower(B, -22, 11, 26, 40); domeTower(B, 22, 11, 26, 42); domeTower(B, 36, 11, 26, 38); domeTower(B, -49, 8, 26, 36); domeTower(B, 49, 8, 26, 34);
    B.lit(-30, 8, 2.4, 4).lit(-8, 8, 2.4, 4).lit(8, 8, 2.4, 4).lit(30, 8, 2.4, 4);
  };
  LM.kiew = function (B) {                                       // Sophienkathedrale mit goldenen Kuppeln
    B.r(-52, 0, 66, 26);
    domeTower(B, -16, 15, 26, 46, 1.2); domeTower(B, -29, 9, 26, 38); domeTower(B, -3, 9, 26, 38); domeTower(B, -42, 8, 26, 34); domeTower(B, 10, 8, 26, 34);
    B.c(40, 0, 18, 50).c(40, 50, 14, 12).c(40, 62, 10, 8).onion(40, 70, 6.6, 15).c(40, 84, 1, 8).circ(40, 94, 1.6).arch(40, 20, 7, 14).hr(36, 4, 8, 9)
      .lit(-44, 10, 2.4, 6).lit(-30, 10, 2.4, 6).lit(-2, 10, 2.4, 6).lit(8, 10, 2.4, 6);
  };
  LM.bratislava = function (B) {                                 // UFO-Brücke und Burg
    var i;
    B.tube(-44, 0, -30, 64, 3).tube(-16, 0, -30, 64, 3).ell(-30, 66, 19, 3.8).dome(-30, 68, 9, 7).c(-30, 74, 1.2, 22).r(-62, 6, 66, 2.6);
    for (i = 0; i < 6; i++) { B.ln([-30, 64, -58 + i * 5, 8.6]); B.ln([-30, 64, -2 - i * 2.6 + 6, 8.6]); }
    B.p([6, 0, 14, 10, 30, 16, 52, 12, 62, 0]).r(18, 14, 36, 18).c(20, 14, 8, 28).tri(20, 42, 10, 9).c(52, 14, 8, 28).tri(52, 42, 10, 9).c(20, 14, 8, 28).lit(30, 22, 2.4, 3).lit(40, 22, 2.4, 3);
  };
  LM.budapest = function (B) {                                   // Parlament
    var i, x;
    B.r(-58, 0, 116, 22).r(-50, 22, 100, 5).c(0, 27, 28, 16).c(0, 43, 18, 12).dome(0, 55, 10.4, 15).c(0, 70, 1.4, 14).circ(0, 85, 1.6);
    for (i = 0; i < 4; i++) { x = 20 + i * 10; B.c(x, 27, 5, 7).tri(x, 34, 6, 15).c(-x, 27, 5, 7).tri(-x, 34, 6, 15); }
    B.c(-55, 0, 9, 36).tri(-55, 36, 11, 20).c(55, 0, 9, 36).tri(55, 36, 11, 20);
    for (i = 0; i < 10; i++) B.lit(-46 + i * 10, 8, 2.4, 4).lit(-46 + i * 10, 15, 2.4, 3.6);
  };
  LM.ljubljana = function (B) {                                  // Burg und Drache
    B.p([-62, 0, -54, 10, -36, 22, -12, 28, 14, 24, 32, 12, 44, 6, 62, 0]).r(-30, 26, 36, 14).c(-26, 40, 12, 12).tri(-26, 52, 14, 8).c(4, 40, 12, 22).tri(4, 62, 14, 11).lit(-18, 31, 2.4, 3).lit(-8, 31, 2.4, 3);
    B.c(46, 0, 12, 18).r(36, 17, 26, 2.4).ell(46, 25, 9, 4).p([42, 26, 36, 42, 45, 33, 48, 44, 51, 28]).p([53, 28, 57, 33, 62, 38, 62, 35, 59, 32, 56, 26]).circ(60, 37, 2.4).ln([38, 24, 31, 20, 27, 23]);
  };
  LM.zagreb = function (B) {                                     // Kathedrale mit zwei Neugotik-Türmen
    B.r(-26, 0, 52, 42).p([-26, 42, 0, 62, 26, 42]).hc(0, 30, 5.4).arch(0, 0, 11, 17);
    B.s(-17, [9, 0, 9, 46, 6.4, 46, 6.4, 62, 4.2, 62, 3.4, 78, 0, 100]).s(17, [9, 0, 9, 46, 6.4, 46, 6.4, 62, 4.2, 62, 3.4, 78, 0, 100]).lit(-18, 24, 2.2, 8).lit(16, 24, 2.2, 8);
  };
  LM.athen = function (B) {                                      // Akropolis, Parthenon
    var i;
    B.p([-62, 0, -58, 10, -44, 16, -36, 20, 36, 20, 44, 16, 58, 10, 62, 0]).r(-34, 20, 68, 3);
    for (i = 0; i < 8; i++) B.r(-31 + i * 8.7, 23, 3.4, 22);
    B.r(-34, 45, 68, 5).p([-35, 50, 0, 66, 35, 50]).hp([-26, 52.5, 0, 62, 26, 52.5]);
  };
  LM.santorin = function (B) {                                   // Kraterrand: weisse Würfelhäuser, blaue Kuppeln, Windmühle
    var i, r = rng(5), x = -60, w, h;
    B.p([-62, 0, -62, 24, 2, 24, 14, 20, 20, 10, 26, 0]).ln([-60, 8, 16, 8]).ln([-60, 15, 8, 15]).ln([-8, 24, -3, 20, -9, 16, -2, 12, -8, 8]);
    for (i = 0; i < 11; i++) {
      w = 5.4 + r() * 3.6; h = 8 + r() * 13; B.r(x, 23, w, h); if (i % 3 === 0) B.lit(x + 1.2, 23 + h * .45, 1.8, 2.6); x += w - .6;
    }
    B.dome(-46, 38, 5.6, 7.6).dome(-27, 34, 5.6, 7.6).dome(-8, 40, 5.6, 7.6).c(-54, 38, 5.6, 22).dome(-54, 60, 3.4, 4.4).hr(-56, 46, 4, 5).hr(-56, 53, 4, 4);
    B.c(14, 24, 6, 10).tri(14, 34, 8, 6).tube(14, 38, 24, 48, 1.3).tube(14, 38, 4, 48, 1.3).tube(14, 38, 24, 28, 1.3).tube(14, 38, 4, 28, 1.3);
  };
  LM.istanbul = function (B) {                                   // Hagia Sophia mit Minaretten
    B.c(0, 0, 58, 22).c(0, 22, 32, 6).dome(0, 28, 16, 17).dome(-23, 22, 11, 14).dome(23, 22, 11, 14).dome(-12, 22, 6, 8).dome(12, 22, 6, 8).c(0, 45, 1.2, 8).minaret(-42, 0, 6.4, 76).minaret(42, 0, 6.4, 76)
      .minaret(-55, 0, 5.4, 60).minaret(55, 0, 5.4, 60).arch(0, 0, 12, 14).arch(-18, 0, 7, 11).arch(18, 0, 7, 11);
  };
  LM.ankara = function (B) {                                     // Anıtkabir
    var i;
    B.r(-52, 0, 104, 5).r(-47, 5, 94, 4);
    for (i = 0; i < 12; i++) B.r(-40 + i * 7.2, 9, 3, 26);
    B.r(-46, 35, 92, 6).r(-43, 41, 86, 4).c(-56, 0, 9, 50).r(-60.6, 50, 9.2, 3).c(56, 0, 9, 50).r(51.4, 50, 9.2, 3).lit(-57.4, 30, 2, 8).lit(55.4, 30, 2, 8);
  };
  LM.sofia = function (B) {                                      // Alexander-Newski-Kathedrale
    B.r(-46, 0, 70, 24).c(-11, 24, 38, 8).c(-11, 32, 26, 12).dome(-11, 44, 14, 17).c(-11, 61, 2.4, 7).c(-11, 70, 1.2, 12).c(-11, 79, 9, 1.2); domeTower(B, -37, 8, 24, 34); domeTower(B, 15, 8, 24, 34);
    B.c(44, 0, 14, 56).c(44, 56, 11, 12).dome(44, 68, 6.4, 11).c(44, 79, 1.2, 12).arch(-11, 0, 10, 14).arch(44, 14, 6, 14).lit(-34, 10, 2.4, 5).lit(8, 10, 2.4, 5);
  };
  LM.bukarest = function (B) {                                   // Parlamentspalast
    var i, y;
    B.r(-60, 0, 120, 30).r(-52, 30, 104, 10).r(-42, 40, 84, 8).r(-30, 48, 60, 8).c(0, 56, 30, 12).c(0, 68, 18, 8).dome(0, 76, 8, 9).c(0, 85, 1.2, 8);
    for (y = 8; y < 54; y += 9) for (i = 0; i < 11; i++) if (Math.abs(-50 + i * 10) < 62 - y * .45) B.lit(-51 + i * 10, y, 2.4, 3.4);
  };
  LM.belgrad = function (B) {                                    // Tempel des Heiligen Sava
    B.c(0, 0, 62, 28).tri(-23, 28, 18, 6).tri(23, 28, 18, 6).c(0, 28, 32, 10).dome(0, 38, 17, 26).c(0, 64, 5, 6).c(0, 70, 1.2, 18).c(0, 80, 8, 1.2).arch(0, 0, 14, 20);
    [-26, 26].forEach(function (x) { B.c(x, 28, 8, 6).dome(x, 34, 5, 7).c(x, 41, .9, 5); });
  };
  LM.sarajevo = function (B) {                                   // Baščaršija: Moschee, Minarett, Häuser
    var i;
    B.c(-16, 0, 44, 16).dome(-16, 16, 15, 12).c(-16, 28, 1.4, 6).minaret(20, 0, 7, 82).arch(-26, 0, 8, 11).arch(-8, 0, 8, 11);
    for (i = 0; i < 3; i++) { B.c(-52 + i * 4, 0, 9, 10 + i * 5).tri(-52 + i * 4, 10 + i * 5, 11, 7); B.c(40 + i * 8, 0, 9, 14 - i * 2).tri(40 + i * 8, 14 - i * 2, 11, 7); }
  };
  LM.podgorica = function (B) {                                  // Millennium-Brücke
    var i;
    B.r(-62, 10, 124, 3).s(-6, [3.4, 0, 2.2, 94, 0, 100]);
    for (i = 0; i < 7; i++) { B.ln([-6, 94 - i * 2.6, -14 - i * 7.6, 13]); B.ln([-6, 94 - i * 2.6, 2 + i * 7.6, 13]); }
    B.r(-62, 0, 4, 10).r(58, 0, 4, 10);
  };
  LM.tirana = function (B) {                                     // Uhrturm, Moschee, Pyramide
    B.c(-34, 0, 12, 62).tri(-34, 62, 16, 14).hc(-34, 48, 3.4).c(-6, 0, 28, 14).dome(-6, 14, 11, 11).minaret(14, 0, 5.4, 58).p([30, 0, 62, 0, 54, 24, 38, 24]).hp([36, 3, 56, 3, 51, 16, 41, 16]).lit(-36.6, 20, 2.4, 4);
  };
  LM.skopje = function (B) {                                     // Millennium-Kreuz und Kriegersäule
    B.p([-62, 0, -46, 14, -24, 28, -6, 36, 6, 36, 24, 28, 46, 14, 62, 0]).c(8, 36, 3, 38).c(8, 62, 17, 3);
    B.c(-34, 0, 18, 5).s(-34, [4.2, 5, 3.4, 40, 5, 40, 5, 44, 0, 44]).ell(-34, 50, 7.4, 4).circ(-34, 58, 2.6).tube(-30, 50, -28, 60, 1.8).ln([-28, 60, -28, 70]).ln([-38, 50, -41, 46]);
  };
  LM.pristina = function (B) {                                   // Nationalbibliothek mit Kuppeln
    var i;
    B.r(-34, 0, 64, 26).r(-30, 26, 56, 8).hr(-28, 5, 7, 14).hr(-17, 5, 7, 14).hr(-6, 5, 7, 14).hr(5, 5, 7, 14).hr(16, 5, 7, 14);
    for (i = 0; i < 7; i++) B.dome(-27 + i * 8.6, 34, 4, 4.4);
    B.c(46, 0, 12, 42).tri(46, 42, 14, 20).c(46, 60, 1, 9).c(46, 66, 6, 1.1).lit(43, 24, 2.6, 6);
  };
  LM.venedig = function (B) {                                    // Campanile, Markusdom, Salute
    B.c(-44, 0, 11, 60).c(-44, 60, 9, 9).tri(-44, 69, 10, 15).c(-44, 83, 1, 9).circ(-44, 94, 1.7).hr(-47, 62, 2.4, 5).hr(-43.4, 62, 2.4, 5);
    B.r(-30, 0, 42, 16).dome(-24, 16, 7, 9).dome(-9, 16, 8, 12).dome(6, 16, 7, 9).arch(-26, 0, 6, 11).arch(-14, 0, 6, 11).arch(-2, 0, 6, 11).arch(8, 0, 4, 9);
    B.c(46, 0, 22, 14).dome(46, 14, 11, 20).c(46, 34, 3, 5).dome(46, 39, 2.6, 4).tri(36, 14, 6, 10).tri(56, 14, 6, 10);
  };
  LM.algier = function (B) {                                     // Maqam Echahid
    B.r(-34, 0, 68, 4).r(-28, 4, 56, 3).s(0, [5, 7, 3.6, 62, 0, 100]).p([-26, 7, -20, 7, -12, 42, -5, 74, -3, 96, -9, 80, -17, 50]).p([26, 7, 20, 7, 12, 42, 5, 74, 3, 96, 9, 80, 17, 50]).tri(0, 7, 5, 9);
  };
  LM.rabat = function (B) {                                      // Hassan-Turm und Säulenfeld
    var i;
    B.c(-12, 0, 20, 64).c(-12, 64, 12, 8).tri(-12, 72, 12, 10).hr(-19, 10, 4, 14).hr(-9, 10, 4, 14).hr(-19, 32, 4, 14).hr(-9, 32, 4, 14).hr(-14, 52, 4, 8);
    for (i = 0; i < 9; i++) B.r(12 + i * 5.4, 0, 2.4, 10 + ((i * 3) % 4) * 3);
  };
  LM.tunis = function (B) {                                      // Medina: Minarett, weisse Häuser
    B.c(24, 0, 15, 56).c(24, 56, 10, 6).r(19, 62, 10, 2).dome(24, 64, 4.4, 6).hr(21.6, 12, 4.8, 12).hr(21.6, 32, 4.8, 12);
    B.c(-44, 0, 24, 18).dome(-44, 18, 7, 5).arch(-44, 0, 7, 12).c(-18, 0, 22, 26).dome(-18, 26, 6, 5).arch(-18, 0, 7, 13).hr(-22, 17, 3, 5).hr(-15, 17, 3, 5).c(-2, 0, 14, 14).arch(-2, 0, 5, 10);
  };
  LM.sahara = function (B) {                                     // Lehm-Kasbah
    var i;
    B.p([-62, 0, -54, 6, -34, 12, -10, 12, 14, 8, 40, 12, 62, 0]);
    B.c(-34, 12, 14, 30).c(-6, 12, 18, 40).c(18, 12, 12, 22).c(40, 10, 16, 32).r(-24, 12, 14, 12).r(2, 12, 12, 16).r(26, 10, 12, 8);
    for (i = 0; i < 3; i++) { B.r(-40 + i * 5, 42, 2.8, 3.6); B.r(-13 + i * 7, 52, 3.2, 3.6); B.r(33 + i * 6, 42, 3, 3.6); }
    B.r(14.6, 34, 2.4, 3).r(21, 34, 2.4, 3).hr(-6, 18, 4, 7).hr(-36, 18, 4, 6).hr(38, 16, 4, 6);
  };

  /* ---------- Wahrzeichen 3: Naher Osten, Asien, Ozeanien, Afrika ---------- */
  function shellL(B, x0, w, h) { B.p(arcPts(x0 + w, 0, w, h, PI, PI / 2, 12).concat([x0 + w, 0])); }       // Segel, rechte Kante senkrecht
  function shellR(B, x0, w, h) { B.p(arcPts(x0, 0, w, h, 0, PI / 2, 12).concat([x0, 0])); }               // Segel, linke Kante senkrecht
  function lotusTower(B, x, y0, hh, w) {
    var k = [[1, 0], [1, .12], [.8, .18], [.78, .38], [.6, .44], [.58, .6], [.42, .66], [.4, .78], [.2, .88], [0, 1]], a = [], i;
    for (i = 0; i < k.length; i++) a.push(k[i][0] * w, y0 + k[i][1] * hh);
    B.s(x, a);
  }
  LM.abudhabi = function (B) {                                   // Scheich-Zayid-Moschee
    var i;
    B.r(-60, 0, 120, 14);
    for (i = 0; i < 8; i++) B.arch(-52.5 + i * 15, 0, 8, 10);
    B.dome(0, 14, 21, 30).c(0, 44, 1, 12).dome(-27, 14, 11, 16).dome(27, 14, 11, 16).dome(-44, 14, 7, 10).dome(44, 14, 7, 10).dome(-14, 14, 6, 8).dome(14, 14, 6, 8).minaret(-57, 0, 6, 74).minaret(57, 0, 6, 74);
  };
  LM.riad = function (B) {                                       // Kingdom Centre und Al-Faisaliyah
    B.p([-15, 0, 15, 0, 15, 84, 10, 100, -10, 100, -15, 84]).hp([-8, 68, 8, 68, 7.4, 80, 4.4, 90, 0, 94, -4.4, 90, -7.4, 80]).r(-8, 63, 16, 5);
    B.s(-44, [6, 0, 6, 54, 4.4, 62, 0, 62]).circ(-44, 70, 6.6).c(-44, 76, 1, 18).c(42, 0, 15, 44).c(42, 44, 9, 6).lit(37, 12, 2.4, 3).lit(44, 12, 2.4, 3).lit(37, 24, 2.4, 3).lit(44, 24, 2.4, 3).lit(37, 34, 2.4, 3).lit(44, 34, 2.4, 3);
  };
  LM.islamabad = function (B) {                                  // Faisal-Moschee
    B.p([-30, 0, -30, 5, -14, 40, 0, 54, 14, 40, 30, 5, 30, 0]).hp([-7, 3, 7, 3, 0, 30]).minaret(-40, 0, 5.4, 88).minaret(40, 0, 5.4, 88).minaret(-54, 0, 5.4, 88).minaret(54, 0, 5.4, 88);
  };
  LM.delhi = function (B) {                                      // India Gate
    B.r(-24, 0, 48, 50).arch(0, 0, 26, 40).r(-28, 50, 56, 5).r(-22, 55, 44, 4).p([-14, 59, 14, 59, 10, 66, -10, 66]).c(-46, 0, 12, 20).dome(-46, 20, 6.4, 7).c(46, 0, 12, 20).dome(46, 20, 6.4, 7).lit(-48.4, 8, 2.4, 6).lit(43.6, 8, 2.4, 6);
  };
  LM.dhaka = function (B) {                                      // Nationalversammlung
    B.r(-46, 0, 92, 36).hc(-28, 20, 10).hp([14, 4, 38, 4, 26, 31]).hr(-8, 6, 16, 24).r(-26, 36, 52, 14).hc(0, 44, 4.6).r(-12, 50, 24, 14).hp([-6, 52, 6, 52, 0, 62]).lit(-44, 26, 3, 4).lit(41, 26, 3, 4);
  };
  LM.colombo = function (B) {                                    // Lotus-Turm
    B.s(0, [3.6, 0, 2.4, 56, 0, 56]).s(0, [3, 56, 9, 62, 12.6, 72, 11, 80, 7, 88, 0, 94]).ln([0, 58, -9, 74, 0, 92]).ln([0, 58, 9, 74, 0, 92]).ln([0, 58, 0, 94]).c(0, 94, 1.2, 8).circ(0, 103, 1.4);
    B.c(-34, 0, 12, 24).c(-48, 0, 10, 36).c(34, 0, 14, 30).c(50, 0, 9, 20).lit(-36, 10, 2.4, 3).lit(-50, 18, 2.4, 3).lit(32, 14, 2.4, 3);
  };
  LM.bangkok = function (B) {                                    // Wat Arun
    B.r(-50, 0, 100, 8).r(-42, 8, 84, 5).s(0, [17, 13, 15, 28, 12, 42, 9, 56, 6, 68, 3, 80, 0, 92]).c(0, 92, 1, 9).s(-32, [9, 13, 8, 26, 5, 38, 2.4, 48, 0, 56]).s(32, [9, 13, 8, 26, 5, 38, 2.4, 48, 0, 56]);
    B.ln([-15, 28, 15, 28]).ln([-12, 42, 12, 42]).ln([-9, 56, 9, 56]).ln([-6, 68, 6, 68]).ln([-8, 26, 8, 26]).ln([-24, 26, -40, 26]).ln([24, 26, 40, 26]).c(-52, 8, 8, 14).tri(-52, 22, 9, 10).c(52, 8, 8, 14).tri(52, 22, 9, 10);
  };
  LM.hanoi = function (B) {                                      // Ein-Säulen-Pagode und Flaggenturm
    B.c(-18, 0, 6, 26).r(-36, 24, 36, 3).r(-32, 27, 28, 10).p([-40, 37, -33, 42, -24, 46, -18, 52, -12, 46, -3, 42, 4, 37, -4, 38, -32, 38]).hr(-21, 29, 6, 7).lit(-30, 31, 2.4, 3).lit(-10, 31, 2.4, 3);
    B.r(26, 0, 30, 6).r(31, 6, 20, 6).r(35, 12, 12, 6).c(41, 18, 5, 30).c(41, 48, 7, 3).tri(41, 51, 7, 8).p([41, 66, 58, 62, 41, 58]).hr(38.8, 22, 4.4, 8);
  };
  LM.kualalumpur = function (B) {                                // Petronas-Türme und KL Tower
    var P = [10, 0, 10, 36, 8.4, 36, 8.4, 54, 6.8, 54, 6.8, 70, 5, 70, 5, 84, 3, 84, 1.4, 94, 0, 100];
    B.s(-18, P).s(18, P).r(-9, 46, 18, 3.6).tube(-9, 46, -4, 38, 1.6).tube(9, 46, 4, 38, 1.6).s(50, [2, 0, 1.6, 60, 0, 60]).ell(50, 63, 6, 4.4).c(50, 67, .9, 32).circ(-18, 101, 1.4).circ(18, 101, 1.4)
      .lit(-21, 20, 2, 3).lit(-15, 20, 2, 3).lit(15, 20, 2, 3).lit(21, 20, 2, 3).lit(-21, 44, 2, 3).lit(-15, 44, 2, 3).lit(15, 44, 2, 3).lit(21, 44, 2, 3);
  };
  LM.singapur = function (B) {                                   // Marina Bay Sands und Supertrees
    B.p([-38, 0, -20, 0, -14, 64, -32, 64]).r(-9, 0, 18, 64).p([20, 0, 38, 0, 32, 64, 14, 64]).p([-54, 64, 54, 64, 64, 71, 54, 67.4, -54, 67.4]).ln([-46, 65.7, 50, 65.7]);
    [-52, 54].forEach(function (x) { B.c(x, 0, 2, 38).p([x - 9, 46, x + 9, 46, x + 4, 38, x - 4, 38]); });
    B.lit(-30, 20, 2.4, 3).lit(-4, 20, 2.4, 3).lit(24, 20, 2.4, 3).lit(-26, 40, 2.4, 3).lit(0, 40, 2.4, 3).lit(20, 40, 2.4, 3);
  };
  LM.jakarta = function (B) {                                    // Monas
    B.r(-36, 0, 72, 5).r(-28, 5, 56, 5).r(-20, 10, 40, 6).s(0, [5.4, 16, 3.4, 64, 0, 66]).r(-9, 62, 18, 3).s(0, [3.4, 66, 4.2, 74, 2.4, 88, 0, 98]).arch(0, 0, 10, 8).arcLn(0, 100, 5, 6, -2.6, -.6);
  };
  LM.manila = function (B) {                                     // Kathedrale mit Glockenturm
    B.r(-24, 0, 56, 34).p([-24, 34, 4, 48, 32, 34]).arch(-8, 0, 8, 20).arch(18, 0, 8, 20).arch(5, 0, 8, 24).hc(4, 34, 4).dome(4, 44, 14, 20).c(4, 63, 1.2, 8);
    B.c(-48, 0, 14, 60).c(-48, 60, 10, 8).tri(-48, 68, 12, 14).hr(-51.2, 36, 6.4, 8).hr(-51, 52, 6, 7);
  };
  LM.hongkong = function (B) {                                   // Skyline am Victoria Harbour
    B.s(-44, [9, 0, 9, 56, 6, 60, 0, 60]).c(-30, 0, 11, 44).c(-14, 0, 14, 78).c(-14, 78, 8, 8).tri(-14, 86, 8, 12).p([2, 0, 22, 0, 22, 62, 12, 78, 2, 62]).p([26, 0, 40, 0, 40, 74, 33, 84, 26, 74]).c(33, 84, 1, 14)
      .c(50, 0, 14, 50).c(50, 50, 8, 4).c(61, 0, 8, 30);
    B.ln([2, 62, 22, 62]).ln([2, 40, 22, 40]).ln([2, 20, 22, 20]).lit(-17, 20, 2.4, 3).lit(-11, 20, 2.4, 3).lit(-17, 50, 2.4, 3).lit(-11, 50, 2.4, 3).lit(29, 20, 2.4, 3).lit(35, 20, 2.4, 3).lit(29, 50, 2.4, 3).lit(35, 50, 2.4, 3);
  };
  LM.taipeh = function (B) {                                     // Taipei 101
    var i, y;
    B.r(-22, 0, 44, 11).r(-14, 11, 28, 5);
    for (i = 0; i < 8; i++) { y = 16 + i * 8.2; B.p([-8, y, 8, y, 10.2, y + 7.6, -10.2, y + 7.6]); }
    B.p([-8, 81.6, 8, 81.6, 6, 86, -6, 86]).s(0, [4.6, 86, 3, 92, 1.4, 97, 0, 100]).lit(-16, 4, 3, 3).lit(12, 4, 3, 3);
  };
  LM.seoul = function (B) {                                      // N Seoul Tower und Pavillon
    var i;
    B.p([-26, 0, -14, 20, -4, 32, 8, 36, 24, 32, 46, 16, 62, 0]).s(12, [2.6, 34, 1.8, 62, 0, 62]).ell(12, 68, 7, 3.8).c(12, 72, .9, 28).ln([8, 66, 16, 66]);
    B.r(-60, 0, 40, 8);
    for (i = 0; i < 6; i++) B.r(-56 + i * 7.2, 8, 2.2, 11);
    B.p([-62, 25, -56, 19, -24, 19, -18, 25, -22, 23.6, -30, 22.6, -52, 22.6, -58, 23.6]).p([-52, 22, -46, 34, -30, 34, -24, 22]).tri(-38, 34, 6, 3);
  };
  LM.sydney = function (B) {                                     // Opernhaus und Harbour Bridge
    B.r(-62, 0, 56, 5);
    shellL(B, -60, 22, 52); shellL(B, -48, 20, 42); shellL(B, -36, 18, 32); shellR(B, -16, 16, 28); shellR(B, -8, 12, 20);
    B.arcLn(34, 0, 28, 56, PI, 0).arcLn(34, 0, 28, 47, PI, 0).r(4, 18, 58, 2.4).c(4, 0, 4, 20).c(62, 0, 4, 20);
    [10, 18, 26, 34, 42, 50, 58].forEach(function (x) { var dx = (x - 34) / 28; B.ln([x, 19, x, 47 * Math.sqrt(Math.max(0, 1 - dx * dx))]); });
  };
  LM.canberra = function (B) {                                   // Parlamentsgebäude mit Flaggenmast
    B.p([-62, 0, -52, 8, -30, 15, 0, 18, 30, 15, 52, 8, 62, 0]).tube(-10, 17, 0, 62, 2.2).tube(10, 17, 0, 62, 2.2).tube(0, 17, 0, 56, 2.2).c(0, 56, 1.4, 42).p([0, 97, 18, 93, 0, 88]).r(-30, 15, 60, 4)
      .p([-62, 0, -62, 12, -50, 26, -40, 10, -34, 0]).s(-50, [1.8, 24, 1.4, 64, 0, 64]).ell(-50, 70, 5.8, 4.8).c(-50, 74, .8, 22);
  };
  LM.wellington = function (B) {                                 // Beehive und Holzhäuser am Hang
    var i;
    B.s(10, [26, 0, 26, 14, 21, 14, 21, 26, 16, 26, 16, 38, 0, 46]).arch(10, 0, 7, 10).hr(-6, 5, 4, 6).hr(18, 5, 4, 6).hr(5, 17, 3, 5).hr(13, 17, 3, 5);
    for (i = 0; i < 4; i++) { B.c(-52 + i * 9, 0 + i * 5, 8, 9).tri(-52 + i * 9, 9 + i * 5, 10, 6); }
    B.c(52, 0, 2.4, 44).c(52, 44, 10, 2);
  };
  LM.accra = function (B) {                                      // Unabhängigkeitsbogen mit Stern
    B.r(-40, 0, 80, 44).arch(0, 0, 44, 34).r(-26, 44, 52, 4).c(0, 48, 8, 6).star(0, 66, 12.6, 5, 5).lit(-34, 20, 2.4, 6).lit(31.6, 20, 2.4, 6);
    B.c(-54, 0, 3, 24).c(54, 0, 3, 24).circ(-54, 26, 2.4).circ(54, 26, 2.4);
  };
  LM.abuja = function (B) {                                      // Aso Rock und Nationalmoschee
    B.p([-6, 0, -2, 40, 8, 64, 24, 76, 40, 70, 52, 50, 60, 24, 62, 0]).c(-36, 0, 32, 16).dome(-36, 16, 15, 16).c(-36, 32, 1, 8).minaret(-56, 0, 5, 56).minaret(-16, 0, 5, 56).arch(-36, 0, 10, 12).lit(18, 40, 2.4, 3).lit(28, 30, 2.4, 3);
  };
  LM.nairobi = function (B) {                                    // KICC und Konferenzzentrum
    B.c(-16, 0, 24, 8).c(-16, 8, 14, 70).s(-16, [7, 78, 7, 82, 3.4, 90, 0, 98]).c(-16, 98, .9, 4).p([8, 0, 50, 0, 44, 22, 14, 22]).hp([14, 4, 44, 4, 41, 15, 17, 15]).c(56, 0, 10, 36).c(-48, 0, 9, 26)
      .lit(-18, 24, 2.4, 3).lit(-14, 24, 2.4, 3).lit(-18, 44, 2.4, 3).lit(-14, 44, 2.4, 3).lit(-18, 62, 2.4, 3).lit(-14, 62, 2.4, 3);
  };
  LM.kilimandscharo = function (B) {                             // Kibo mit Gletscher, Mawenzi
    B.p([-62, 0, -46, 8, -28, 20, -16, 36, -9, 50, -3, 57, 13, 57, 19, 49, 31, 32, 44, 16, 62, 0]).p([36, 0, 44, 22, 48, 44, 52, 34, 56, 52, 60, 24, 62, 0]).ln([-9, 50, -6, 45, -3, 50, 1, 44, 5, 50, 9, 44, 13, 50, 16, 45]).ln([-4, 57, -2, 52, 2, 57]);
  };
  LM.kapstadt = (function () {
    var f = function (B) {                                       // Tafelberg und Löwenkopf
      B.p([-62, 0, -60, 26, -52, 46, -44, 54, -36, 56, 32, 56, 42, 54, 48, 44, 50, 30, 54, 24, 62, 0]).p([-62, 0, -62, 14, -54, 30, -50, 14, -44, 0]).ln([-30, 10, -14, 55]).c(-30, 6, 5, 4);
    };
    f.post = function (G, cx, h) { cloudBand(G, cx - h * .05, hz + 1 - h * .5, h * 1.4, h * .16, [255, 255, 255], .2); };
    return f;
  })();
  LM.himalaya = function (B) {                                   // Gipfel und Stupa
    B.p([-62, 0, -48, 14, -36, 30, -24, 50, -12, 72, -3, 92, 4, 100, 10, 86, 18, 70, 30, 50, 44, 28, 54, 14, 62, 0]).ln([-12, 72, -6, 64, -2, 70, 4, 60, 8, 68, 14, 58, 18, 64]).ln([-24, 50, -16, 44, -10, 50, 0, 40, 8, 48, 18, 40, 26, 50]);
    B.dome(-30, 0, 15, 13).c(-30, 12, 7, 5).tri(-30, 17, 6, 22).c(-30, 39, 1.2, 4).ln([-30, 40, -8, 62]).ln([-30, 40, -50, 58]).lit(-34, 8, 2, 1.8).lit(-28, 8, 2, 1.8);
  };
  LM.angkor = function (B) {                                     // Angkor Wat
    var i, T = [[-36, 58], [-18, 74], [0, 100], [18, 74], [36, 58]];
    B.r(-60, 0, 120, 12).r(-50, 12, 100, 10).r(-40, 22, 80, 8);
    for (i = 0; i < 11; i++) B.arch(-50 + i * 10, 0, 6, 9);
    for (i = 0; i < T.length; i++) lotusTower(B, T[i][0], 30, T[i][1] - 30, 7.4);
  };

  /* ---------- Wahrzeichen 4: Amerika, Natur-Extras ---------- */
  LM.washington = function (B) {                                 // Capitol und Washington Monument
    B.r(-58, 0, 64, 14).r(-42, 14, 32, 6).c(-26, 20, 20, 6).dome(-26, 26, 10.4, 17).c(-26, 43, 4, 5).c(-26, 48, 1.4, 6).s(40, [4.4, 0, 2.8, 86, 0, 100]).hr(38.8, 78, 2.4, 4);
    B.arch(-48, 0, 6, 9).arch(-36, 0, 6, 9).arch(-16, 0, 6, 9).arch(-4, 0, 6, 9).lit(-26, 21, 2, 3);
  };
  LM.ottawa = function (B) {                                     // Peace Tower und Parlament
    B.r(-58, 0, 40, 18).r(18, 0, 40, 18).r(-22, 0, 44, 30).c(0, 30, 16, 36).hc(0, 54, 4).tri(0, 66, 20, 22).c(0, 88, .9, 12).c(-7.4, 66, 2.6, 6).c(7.4, 66, 2.6, 6);
    B.tri(-48, 18, 12, 9).tri(-30, 18, 12, 9).tri(30, 18, 12, 9).tri(48, 18, 12, 9).arch(0, 0, 9, 14).lit(-52, 8, 2.4, 4).lit(-40, 8, 2.4, 4).lit(-28, 8, 2.4, 4).lit(28, 8, 2.4, 4).lit(40, 8, 2.4, 4).lit(52, 8, 2.4, 4);
  };
  LM.mexiko = function (B) {                                     // Engel der Unabhängigkeit
    B.r(-24, 0, 48, 5).r(-18, 5, 36, 5).r(-12, 10, 24, 5).s(-8, [4.8, 15, 3.8, 56, 5, 56, 5, 62, 0, 62]).s(-8, [2.8, 62, 3, 72, 0, 72]).circ(-8, 76, 2.6).p([-11, 66, -24, 82, -19, 88, -11, 76]).p([-5, 66, 8, 82, 3, 88, -5, 76]).tube(-6, 72, -1, 86, 1.6).circ(-.6, 88.6, 2.4);
    B.c(40, 0, 13, 60).c(40, 60, 8, 5).s(40, [4, 65, 0, 70]).c(40, 70, .9, 26).c(54, 0, 8, 28).lit(37, 20, 2.4, 3).lit(42, 20, 2.4, 3).lit(37, 40, 2.4, 3).lit(42, 40, 2.4, 3);
  };
  LM.kingston = function (B) {                                   // Leuchtturm und Fort
    var i;
    B.s(-26, [8, 0, 5, 62, 0, 62]).r(-35, 62, 18, 2.4).c(-26, 64.4, 7, 9).tri(-26, 73.4, 10, 9).circ(-26, 84, 1.4).ln([-33, 20, -19, 20]).ln([-31.4, 40, -20.6, 40]).lit(-27.6, 67, 3.2, 4);
    B.r(2, 0, 58, 14);
    for (i = 0; i < 8; i++) B.r(2 + i * 8, 14, 4.2, 3.4);
    B.c(14, 14, 12, 12).c(48, 14, 10, 18).tri(48, 32, 12, 7).c(36, 17, 1, 22).p([36, 38, 46, 36, 36, 32]).tube(20, 10, 28, 12, 2.4).tube(30, 10, 38, 12, 2.4);
  };
  LM.santodomingo = function (B) {                               // Kolumbus-Leuchtturm
    B.r(-54, 0, 108, 12).r(-42, 12, 84, 8).r(-28, 20, 56, 7).c(0, 27, 28, 8).c(0, 35, 8, 7).ln([0, 42, 0, 100]).ln([-16, 78, 16, 78]).ln([-8, 90, 8, 90]).hr(-48, 3, 6, 6).hr(-36, 3, 6, 6).hr(30, 3, 6, 6).hr(42, 3, 6, 6);
    B.lit(-20, 22, 3, 3).lit(-6, 22, 3, 3).lit(10, 22, 3, 3);
  };
  LM.sanjose = function (B) {                                    // Nationaltheater
    var i;
    B.r(-36, 0, 72, 26);
    for (i = 0; i < 5; i++) B.arch(-24 + i * 12, 2, 6.4, 18);
    B.r(-39, 26, 78, 4).c(0, 30, 30, 8).dome(0, 38, 11, 14).c(0, 51, 1.4, 7).c(-31, 30, 3, 8).circ(-31, 40, 1.9).c(31, 30, 3, 8).circ(31, 40, 1.9).c(-16, 30, 3, 5).c(16, 30, 3, 5);
  };
  LM.panama = function (B) {                                     // Skyline: gedrehter Turm, Segelturm
    var i, s;
    for (i = 0; i < 6; i++) { s = i * 1.8; B.p([-38 + s, i * 14, -22 + s, i * 14, -20.2 + s, i * 14 + 14.4, -36.2 + s, i * 14 + 14.4]); }
    B.p([-10, 0, 8, 0, 8, 100, 2, 96, -3, 84, -7, 60, -10, 30]).c(26, 0, 13, 66).tri(26, 66, 13, 8).c(26, 74, .9, 12).p([42, 0, 42, 10, 46, 20, 50, 10, 54, 22, 58, 8, 62, 0])
      .lit(-3, 20, 2.4, 3).lit(2, 40, 2.4, 3).lit(22, 20, 2.4, 3).lit(28, 20, 2.4, 3).lit(22, 40, 2.4, 3).lit(28, 40, 2.4, 3);
  };
  LM.bogota = function (B) {                                     // Monserrate mit Kirche und Seilbahn
    B.p([-62, 0, -52, 12, -38, 34, -24, 56, -10, 70, 0, 74, 12, 68, 28, 50, 44, 26, 56, 10, 62, 0]).r(-7, 74, 14, 6).p([-9, 80, 0, 86, 9, 80]).c(9, 74, 3.6, 16).tri(9, 90, 5, 6).ln([-56, 8, -2, 78]).r(-30, 38, 5, 4).c(52, 0, 10, 56).c(52, 56, 5, 4).c(52, 60, .8, 14).lit(49.6, 20, 2.4, 3).lit(53, 20, 2.4, 3).lit(49.6, 36, 2.4, 3).lit(53, 36, 2.4, 3);
  };
  LM.caracas = function (B) {                                    // Parque Central: Zwillingstürme
    var y;
    B.r(-42, 0, 84, 18).c(-17, 18, 20, 66).c(17, 18, 20, 66).r(-28, 84, 22, 3).r(6, 84, 22, 3).c(-17, 87, 1, 12).c(17, 87, 1, 12);
    for (y = 8; y < 82; y += 9) { B.lit(-24, y, 2.6, 3).lit(-18, y, 2.6, 3).lit(-12, y, 2.6, 3).lit(10, y, 2.6, 3).lit(16, y, 2.6, 3).lit(22, y, 2.6, 3); }
  };
  LM.quito = function (B) {                                      // Basílica del Voto Nacional und Panecillo
    B.r(-26, 0, 52, 40).p([-26, 40, 0, 64, 26, 40]).hc(0, 26, 6).arch(0, 0, 12, 18).s(-17, [7, 40, 7, 70, 8, 70, 8, 74, 0, 96]).s(17, [7, 40, 7, 70, 8, 70, 8, 74, 0, 96]).s(0, [3.4, 62, 0, 82]);
    B.p([34, 0, 42, 16, 52, 24, 62, 0]).c(48, 24, 3.4, 12).circ(48, 39, 2).p([40, 34, 48, 40, 56, 34, 48, 31]);
  };
  LM.lima = function (B) {                                       // Huaca Pucllana
    B.p([-60, 0, -60, 10, -50, 10, -50, 20, -38, 20, -38, 30, -24, 30, -24, 40, 24, 40, 24, 30, 38, 30, 38, 20, 50, 20, 50, 10, 60, 10, 60, 0])
      .ln([-58, 5, 58, 5]).ln([-48, 15, 48, 15]).ln([-36, 25, 36, 25]).ln([-22, 35, 22, 35]).r(-10, 40, 20, 5).r(-6, 45, 12, 5).c(-40, 20, 5, 8).c(40, 20, 5, 8)
      .c(-54, 0, 3, 12);
  };
  LM.santiago = function (B) {                                   // Gran Torre Santiago und Torre Entel
    B.c(10, 0, 18, 96).r(4, 96, 12, 4).ln([6, 2, 6, 94]).ln([14, 2, 14, 94]).c(-26, 0, 6, 54).p([-30, 54, -22, 54, -23, 60, -29, 60]).c(-26, 60, 1, 30).c(-48, 0, 14, 28).c(40, 0, 12, 34).c(54, 0, 8, 22)
      .lit(8, 20, 2.4, 3).lit(12, 20, 2.4, 3).lit(8, 50, 2.4, 3).lit(12, 50, 2.4, 3).lit(8, 76, 2.4, 3).lit(12, 76, 2.4, 3);
  };
  LM.buenosaires = function (B) {                                // Obelisco und Puente de la Mujer
    B.r(-14, 0, 14, 4).s(-8, [7, 4, 4.4, 84, 0, 100]).hr(-9.4, 76, 2.8, 5).c(-38, 0, 14, 38).c(-54, 0, 9, 26);
    B.tube(38, 0, 46, 52, 3).ln([46, 52, 20, 6]).ln([46, 52, 28, 6]).ln([46, 52, 36, 6]).ln([46, 52, 52, 6]).r(16, 4, 46, 2).c(58, 0, 6, 30);
  };
  LM.montevideo = function (B) {                                 // Palacio Salvo
    var y;
    B.r(-22, 0, 44, 26).s(0, [13, 26, 13, 52, 12, 52, 12, 66, 9, 66, 9, 78, 5, 78, 4, 86, 2, 94, 0, 100]).c(0, 100, .9, 4);
    for (y = 6; y < 70; y += 9) B.lit(-8, y, 2.4, 3).lit(-3, y, 2.4, 3).lit(3, y, 2.4, 3).lit(8, y, 2.4, 3);
    B.r(30, 0, 30, 22).arch(45, 0, 14, 16).r(30, 22, 30, 3);
  };
  LM.asuncion = function (B) {                                   // Palacio de López
    var i;
    B.r(-54, 0, 108, 16).r(-50, 16, 100, 14);
    for (i = 0; i < 11; i++) B.arch(-47 + i * 9.4, 1, 5.4, 11);
    for (i = 0; i < 11; i++) B.arch(-47 + i * 9.4, 17, 5.4, 9);
    B.r(-56, 30, 112, 3).p([-16, 33, 0, 43, 16, 33]).c(0, 33, 22, 4).c(0, 37, 14, 6).dome(0, 43, 7, 9).c(0, 52, .8, 12);
  };
  LM.brasilia = function (B) {                                   // Kathedrale, Kongress
    var a;
    B.s(-36, [16, 0, 12.6, 14, 10.4, 28, 12, 42, 15.4, 54, 0, 54]).ell(-36, 54, 15.4, 3);
    [-.9, -.6, -.3, 0, .3, .6, .9].forEach(function (a) { B.ln([-36 + a * 16, 0, -36 + a * 10.4, 28, -36 + a * 15.4, 54]); });
    B.c(16, 0, 7, 78).c(28, 0, 7, 78).r(12, 54, 20, 3).r(2, 0, 62, 5).dome(48, 5, 12, 9).p(arcPts(8, 20, 12, 9, PI, 2 * PI, 16));
  };
  LM.rio = function (B) {                                        // Christus-Statue und Zuckerhut
    B.p([-62, 0, -50, 14, -36, 36, -24, 54, -12, 64, -2, 68, 8, 62, 22, 44, 34, 24, 40, 0]).c(-16, 64, 10, 10).c(-16, 74, 6, 20).c(-16, 90, 28, 3).circ(-16, 97, 2.8).dome(50, 0, 16, 40).dome(30, 0, 8, 18).ln([30, 18, 50, 40]);
  };
  LM.grandcanyon = function (B) {                                // geschichtete Mesas
    B.p([-62, 0, -62, 32, -54, 36, -50, 54, -44, 56, -16, 56, -10, 52, -8, 38, 0, 34, 4, 0]).p([8, 0, 10, 26, 18, 30, 20, 44, 26, 46, 48, 46, 54, 42, 56, 30, 62, 26, 62, 0])
      .ln([-62, 12, 4, 12]).ln([-62, 22, -8, 22]).ln([-60, 34, -10, 34]).ln([-50, 46, -14, 46]).ln([8, 10, 62, 10]).ln([10, 20, 62, 18]).ln([20, 36, 56, 36]);
  };
  LM.machupicchu = function (B) {                                // Terrassen und Huayna Picchu
    var i, a = [-62, 0, -62, 8];
    B.p([18, 0, 22, 36, 28, 64, 34, 90, 38, 100, 42, 92, 46, 70, 52, 44, 58, 20, 62, 0]);
    for (i = 0; i < 7; i++) a.push(-62 + i * 11, 8 + i * 6, -62 + (i + 1) * 11, 8 + i * 6);
    a.push(15, 44, 18, 0); B.p(a);
    B.p([-40, 20, -40, 26, -34, 31, -28, 26, -28, 20]).p([-18, 32, -18, 38, -12, 43, -6, 38, -6, 32]).lit(-36, 21, 3, 3).lit(-14, 33, 3, 3);
  };
  /* ---------- Wahrzeichen 5: Neuzeichnungen (klare, eindeutige Formen) ---------- */
  function lens(cx, by, h, w, ang, bulge) {                      // Blütenblatt / Palmblatt: Fuss (cx, by), Höhe h, Breite w, nach rechts geneigt um ang
    var n = 10, i, t, hw, a = [], ca = Math.cos(ang), sa = Math.sin(ang), b = bulge || .7;
    function put(x, y) { a.push(cx + x * ca + y * sa, by - x * sa + y * ca); }
    for (i = 0; i <= n; i++) { t = i / n; hw = w * .5 * Math.sin(PI * Math.pow(t, b)); put(hw, t * h); }
    for (i = n; i >= 0; i--) { t = i / n; hw = w * .5 * Math.sin(PI * Math.pow(t, b)); put(-hw, t * h); }
    return a;
  }
  function closed(a) { return a.concat([a[0], a[1]]); }

  LM.berlin = function (B) {                                     // Brandenburger Tor mit Quadriga + Fernsehturm
    var i, hx;
    for (i = 0; i < 6; i++) B.r(-24 + i * 9.6, 0, 3.8, 30);
    B.r(-30, 30, 60, 7).r(-27, 37, 54, 6).r(-42, 0, 10, 26).r(32, 0, 10, 26).p([-42, 26, -37, 31, -32, 26]).p([32, 26, 37, 31, 42, 26]);
    B.r(-12, 43, 24, 3).r(-9, 46, 18, 3);                       // Sockel und Wagen
    for (i = 0; i < 4; i++) { hx = -7.2 + i * 4.8; B.tube(hx, 49, hx + (i < 2 ? -2.2 : 2.2), 54.4, 2.8).ell(hx + (i < 2 ? -3.4 : 3.4), 55.4, 2.5, 1.6); }   // vier Pferde
    B.tube(0, 49, 0, 60, 3.4).circ(0, 62, 1.6).ln([0, 60, 0, 70]).arcLn(0, 67.4, 3, 3, 0, 2 * PI);                                                  // Siegesgöttin mit Kranz
    B.s(-60, [1.8, 0, 1.2, 60, 0, 60]).circ(-60, 67, 7).ln([-67, 67, -53, 67]).ln([-60, 74, -60, 100]).lit(-62.5, 70, 5, 1.6);
  };
  LM.berlin.win = [-41, 3, -33, 22, .5];

  LM.reykjavik = function (B) {                                  // Hallgrímskirkja: Turm, Flügel aus Basaltsäulen
    var i, x, hs = [44, 34, 25, 17];
    B.r(-38, 0, 76, 4).r(-10, 4, 20, 58).s(0, [6.6, 62, 6.6, 74, 4.6, 74, 4.6, 86, 2.4, 92, 0, 100]).c(0, 100, .9, 7).c(0, 104, 5, .9);
    for (i = 0; i < 4; i++) { x = 10 + i * 5; B.r(x, 4, 5, hs[i]).r(-x - 5, 4, 5, hs[i]).tri(x + 2.5, 4 + hs[i], 5, 3.4).tri(-x - 2.5, 4 + hs[i], 5, 3.4); }
    B.lit(-1.3, 10, 2.6, 36).lit(-1, 50, 2, 7).lit(-3.6, 77, 1.4, 6).lit(2.2, 77, 1.4, 6);
  };

  LM.oslo = function (B) {                                       // Opernhaus: Dach schräg aus dem Fjord, Bühnenturm
    B.p([-62, 0, -62, 2, -34, 7, -6, 17, 16, 27, 31, 32, 31, 0]).r(30, 0, 30, 52).p([30, 52, 60, 52, 60, 58, 30, 55]);
    B.ln([31, 32, -30, 0]).ln([31, 32, -6, 0]).ln([31, 32, 16, 0]).ln([31, 32, -52, 2.4]).ln([30, 20, 60, 20]).ln([30, 38, 60, 38]);
  };
  LM.oslo.win = [31, 3, 59, 50, .5];

  LM.kopenhagen = function (B) {                                 // Erlöserkirche (Wendeltreppen-Turm) + Börse mit Drachenschwänzen
    var i, j, y, hw, z = [], pts;
    B.r(-9, 0, 18, 38).r(-6.5, 38, 13, 10).s(0, [5, 48, 4.6, 52, .6, 98, 0, 100]).circ(0, 101.4, 2.2).tube(0, 103, 0, 108, 1.2).ln([-2, 106, 2, 106]).arch(-4.4, 6, 3, 11).arch(4.4, 6, 3, 11).lit(-2.6, 25.4, 5.2, 5.2).lit(-1.2, 40, 2.4, 5);
    for (i = 0; i < 10; i++) { y = 50 + i * 4.8; hw = 4.4 * (1 - (y - 48) / 50) + .3; B.ln([-hw, y, hw * .86, y + 3.2]); }
    B.r(-64, 0, 36, 14).p([-66, 14, -60, 23, -32, 23, -26, 14]).tri(-55, 23, 6, 6).tri(-44, 23, 6, 6).tri(-33, 23, 6, 6).p([-49, 23, -41, 23, -42.4, 34, -47.6, 34]);
    for (j = 0; j < 3; j++) { pts = []; for (y = 34; y <= 66; y += 2) pts.push(-45 + 2.8 * Math.sin((y - 34) * .3 + j * 2.09) * (1 - (y - 34) / 36), y); B.ln(pts); }
    B.ln([-45, 66, -45, 76]).lit(-60, 5, 3, 3).lit(-52, 5, 3, 3).lit(-44, 5, 3, 3).lit(-36, 5, 3, 3);
  };

  LM.riga = function (B) {                                       // Freiheitsdenkmal, Petrikirche, Schwarzhäupterhaus
    B.r(-12, 0, 24, 3).r(-9, 3, 18, 3).r(-6.5, 6, 13, 3).r(-5, 9, 10, 9).s(0, [3.6, 18, 3, 68, 3.8, 68, 3.8, 71, 0, 71]).tube(0, 71, 0, 82, 3.6).circ(0, 84.6, 1.8).tube(0, 78, -5.5, 92, 1.3).tube(0, 78, 5.5, 92, 1.3)
      .star(-6, 96, 2.9, 1.2).star(0, 100, 3, 1.25).star(6, 96, 2.9, 1.2);
    B.s(-38, [6, 0, 6, 42, 4.6, 42, 4.6, 56, 3, 56, 0, 100]).r(-44, 0, 12, 3).arch(-38, 4, 3.4, 12);
    B.s(36, [13, 0, 13, 26, 9.6, 26, 9.6, 33, 6.2, 33, 6.2, 39, 2.8, 39, 2.8, 45, 0, 45]).tri(26, 26, 4, 8).tri(46, 26, 4, 8).lit(30, 8, 2.6, 4).lit(34.7, 8, 2.6, 4).lit(39.4, 8, 2.6, 4).lit(32, 17, 2.6, 4).lit(37.4, 17, 2.6, 4);
  };

  LM.vilnius = function (B) {                                    // Gediminas-Turm auf dem Burgberg + Kathedrale mit Säulenhalle
    var i;
    B.p([0, 0, 12, 12, 22, 24, 33, 30, 44, 24, 54, 12, 66, 0]).c(33, 28, 13, 24).r(26, 52, 3.2, 3).r(32, 52, 3.2, 3).r(38, 52, 3.2, 3).tri(33, 55, 15, 13).ln([33, 68, 33, 82]).p([33, 82, 33, 76, 46, 79]).lit(31.6, 36, 2.8, 5).lit(31.6, 24, 2.8, 5);
    B.r(-56, 0, 46, 18).p([-58, 18, -33, 31, -8, 18]).c(-70, 0, 9, 50).r(-74.5, 50, 9, 3).tri(-70, 53, 10.5, 10).ln([-70, 63, -70, 70]);
    for (i = 0; i < 5; i++) B.hr(-52 + i * 8.6, 1, 4.4, 13);
  };

  LM.ljubljana = function (B) {                                  // Burg auf dem Hügel + Drache der Drachenbrücke
    var i;
    B.p([-66, 0, -52, 8, -36, 20, -18, 28, 2, 30, 20, 26, 30, 12, 34, 0]).r(-36, 28, 42, 11);
    for (i = 0; i < 10; i++) B.r(-35 + i * 4.2, 39, 2.4, 2.4);
    B.c(-32, 28, 10, 27).tri(-32, 55, 13, 10).c(-4, 28, 11, 33).tri(-4, 61, 15, 13).ln([-4, 74, -4, 88]).p([-4, 88, -4, 82, 8, 85]).c(-18, 28, 7, 19).tri(-18, 47, 9, 7).lit(-33.4, 40, 2.8, 4).lit(-5.4, 44, 2.8, 4).lit(-19.4, 36, 2.8, 4);
  };
  LM.ljubljana.post = function (G, cx, h) { lmDrawAt(G, cx + h * .26, hz + 1, h * .5, dragonB, { fill: G.T.f1, edge: G.T.e2, lw: .9 }); };
  function dragonB(B) {                                          // Drache der Drachenbrücke (schaut nach links)
    B.r(-9, 0, 18, 15).r(-11.4, 15, 22.8, 3.2).ell(0, 27, 12.4, 6.6).tube(8, 24.6, 15.6, 22, 4).tube(15.6, 22, 20.6, 26.6, 3.2).tube(20.6, 26.6, 20.4, 34, 2.4).tri(20.4, 34, 3.4, 6)
      .tube(-8, 30, -12, 38.5, 5).tube(-12, 38.5, -12.4, 45, 4).ell(-14.8, 47, 5.2, 3).p([-19.6, 48.4, -27.6, 46.6, -19.6, 44.6]).tri(-11.6, 49.4, 2.6, 5.2)
      .p([1, 31, 4.6, 52, 8.6, 46, 11, 59, 15, 49, 20, 60, 22, 40, 15, 31]).p([-2.6, 31, -7, 50, -2.6, 46, 0, 58, 3, 49, 6.6, 57, 8, 33]);
    B.lit(-16.6, 47.6, 1.8, 1.2);
  }
  dragonB.union = 1;
  LM.lissabon = function (B) {                                   // Torre de Belém + Brücke des 25. April
    var i, x, a, z;
    B.p([-58, 0, -58, 8, -54, 12, -6, 12, -2, 8, -2, 0]);
    for (i = 0; i < 11; i++) B.r(-54 + i * 4.4, 12, 2.4, 2.6);
    B.c(-30, 12, 22, 42).r(-41, 54, 22, 2);
    for (i = 0; i < 5; i++) B.r(-40.4 + i * 4.6, 56, 2.6, 2.6);
    B.c(-41, 50, 5.4, 9).dome(-41, 59, 3, 4.4).c(-19, 50, 5.4, 9).dome(-19, 59, 3, 4.4).c(-30, 56, 7, 7).dome(-30, 63, 4.4, 6).c(-30, 69, .9, 4);
    for (i = 0; i < 3; i++) B.arch(-36 + i * 6, 22, 4.2, 9).arch(-36 + i * 6, 38, 4.2, 9);
    B.hc(-30, 16, 2.2).lit(-31, 15.6, 2, .8);
    B.r(10, 20, 54, 2.4).tube(22, 0, 22, 66, 2.8).tube(52, 0, 52, 66, 2.8).ln([20.8, 40, 53.2, 40]).ln([20.8, 56, 53.2, 56]);
    z = []; for (x = 4; x <= 22; x += 2) z.push(x, 66 - Math.pow((22 - x) / 18, 1.6) * 40);
    B.ln(z); z = []; for (x = 22; x <= 52; x += 2) z.push(x, 66 - 40 * Math.sin(PI * (x - 22) / 30) * .62 * 1 + 0);
    B.ln(z); z = []; for (x = 52; x <= 70; x += 2) z.push(x, 66 - Math.pow((x - 52) / 18, 1.6) * 40);
    B.ln(z);
    for (x = 26; x <= 48; x += 3) B.ln([x, 22.4, x, 66 - 40 * Math.sin(PI * (x - 22) / 30) * .62]);
  };

  LM.luxemburg = function (B) {                                  // Adolphe-Brücke über das Tal + Kathedrale
    var i;
    B.r(-62, 0, 124, 44).hp([-38, 0, -38, 2, -37.4, 8, -34, 18, -26, 28, -14, 35, 0, 38, 14, 35, 26, 28, 34, 18, 37.4, 8, 38, 2, 38, 0]).arch(-52, 0, 10, 24).arch(52, 0, 10, 24).hr(-3, 12, 6, 14);
    B.r(-62, 44, 124, 2.6);
    for (i = -15; i <= 15; i++) B.r(i * 4 - .6, 46.6, 1.2, 3.6);
    B.r(-62, 50, 124, 1.2).r(-14, 51, 28, 10).s(0, [2.4, 61, 2.1, 78, 0, 96]).s(-9, [2, 61, 1.6, 74, 0, 86]).s(9, [2, 61, 1.6, 74, 0, 86]).lit(-3, 54, 2.4, 4).lit(1, 54, 2.4, 4);
  };

  function bands(B, cx, by, h, w, ang, bulge, n) {                // waagrechte Betonfugen quer über ein Blatt
    var i, s, tt, hw, ca = Math.cos(ang), sa = Math.sin(ang), mx, my;
    for (i = 1; i <= n; i++) { s = h * (i / (n + 1)) * .96; tt = s / h; hw = w * .5 * Math.sin(PI * Math.pow(tt, bulge)) * .9; mx = cx + s * sa; my = by + s * ca; B.ln([mx - hw * ca, my + hw * sa, mx + hw * ca, my - hw * sa]); }
  }
  LM.algier = function (B) {                                     // Maqam Echahid: drei hohe Betonblätter auf einem Sockel mit ewiger Flamme
    var L = [[0, 8, 94, 9, 0], [-9.5, 8, 74, 8.4, .1], [9.5, 8, 74, 8.4, -.1]], i, l;
    B.r(-44, 0, 88, 3).r(-38, 3, 76, 3).r(-30, 6, 60, 2);
    for (i = 0; i < 3; i++) { l = L[i]; B.p(lens(l[0], l[1], l[2], l[3], l[4], .85)); }
    for (i = 0; i < 3; i++) { l = L[i]; B.ln(closed(lens(l[0], l[1], l[2], l[3], l[4], .85))); bands(B, l[0], l[1], l[2], l[3], l[4], .85, i ? 5 : 7); }
    B.p([-3.2, 8, -1.4, 13, 0, 16, 1.4, 13, 3.2, 8]).lit(-26, 3.4, 2.4, 2).lit(-14, 3.4, 2.4, 2).lit(12, 3.4, 2.4, 2).lit(24, 3.4, 2.4, 2);
  };

  LM.santorin = function (B) {                                   // Caldera-Hang mit weissen Würfelhäusern, blauen Kuppeln und Windmühle
    var i, x, hh, rx = [-64, -56, -48, -40, -32, -24, -16, -8, 0, 8, 18, 30, 44, 58, 64], ry = [24, 30, 29, 34, 33, 36, 34, 30, 25, 20, 15, 10, 5, 2, 0], a = [-64, 0], d = [-50, -24, 2], k, row;
    function rim(px) { var j = 0; while (j < rx.length - 2 && px > rx[j + 1]) j++; return ry[j] + (ry[j + 1] - ry[j]) * (px - rx[j]) / (rx[j + 1] - rx[j]); }
    for (i = 0; i < rx.length; i++) a.push(rx[i], ry[i]);
    B.p(a);
    for (row = 0; row < 3; row++) for (i = 0; i < 22; i++) {
      x = -63 + i * 4.8 + row * 2.4; if (x > 40) continue; hh = 3.6 + ((i * 7 + row * 3) % 4) * 1.3; if ((i + row) % 5 === 4) continue;
      B.r(x, rim(x + 2.5) - 3.2 - row * 9, 4.2, hh + 3.2).flr(x, rim(x + 2.5) - 3.2 - row * 9, 4.2, hh + 3.2); if (i % 3 === 1) B.lit(x + 1.3, rim(x + 2.5) - row * 9 + 1, 1.5, 1.9);
    }
    for (k = 0; k < d.length; k++) {
      x = d[k]; B.c(x, rim(x) - 2, 8, 9).flr(x - 4, rim(x) - 2, 8, 9).dome(x, rim(x) + 7, 4.4, 5.2).ln([x, rim(x) + 12.2, x, rim(x) + 15.6]).ln([x - 1.4, rim(x) + 14.4, x + 1.4, rim(x) + 14.4]);
      B.c(x + 7.6, rim(x + 7.6) - 2, 3.8, 16).flr(x + 5.7, rim(x + 7.6) - 2, 3.8, 16).arch(x + 7.6, rim(x + 7.6) + 8, 1.9, 4.2).tri(x + 7.6, rim(x + 7.6) + 14, 4.4, 3.6);
    }
    B.p([16, 12, 25, 12, 23, 30, 18, 30]).flr(16.4, 12.4, 8, 17).tri(21, 30, 9, 6).ln([21, 36, 34, 49]).ln([21, 36, 8, 23]).ln([21, 36, 34, 23]).ln([21, 36, 8, 49]).ln([26.5, 42.5, 30, 38.6]).ln([15.5, 29.5, 12, 33.6]).circ(21, 36, 1.5);
    B.ln([-12, 30, -4, 24, -14, 19, -5, 12, -15, 8, -6, 3]);
  };
  LM.santorin.flA = .62;

  LM.kapstadt = (function () {
    var f = function (B) {                                       // Tafelberg mit Wolkentuch, Löwenkopf, Teufelsspitze
      var i, x, cl = [-8, 63, -2, 69, 8, 71, 20, 69, 28, 66, 34, 67, 42, 62, 38, 58, 34, 59, 31, 53, 25, 58, 21, 52, 14, 58, 9, 52, 3, 58, -2, 54];
      B.p([-98, 0, -92, 8, -86, 20, -80, 34, -74, 44, -68, 48, -62, 44, -58, 34, -54, 22, -50, 0]);
      B.p([-64, 0, -60, 12, -56, 26, -52, 40, -48, 54, -46, 62, -40, 64, -10, 65, 20, 64, 40, 62, 46, 58, 50, 46, 54, 32, 60, 18, 66, 8, 72, 0]);
      B.p([64, 0, 72, 10, 78, 24, 84, 38, 88, 46, 92, 40, 96, 28, 102, 14, 108, 0]);
      for (i = 0; i < 17; i++) { x = -46 + i * 6.3; B.ln([x, 63.6 - (i % 2) * 2.4, x + (i % 3 - 1) * 1.8, 47 - (i % 4) * 4.6]); }
      B.ln([-84, 24, -78, 34, -74, 24]).ln([-92, 12, -86, 22]).ln([66, 10, 72, 22, 78, 30]).ln([-60, 8, -44, 58]);
      B.p(cl).fl(cl);
      for (i = 0; i < 9; i++) B.lit(-42 + i * 6.2 + (i % 2) * 2, 1.4 + (i % 3) * 1.6, 1.6, 1.6);
    };
    f.post = function (G, cx, h) { cloudBand(G, cx - h * .05, hz + 1 - h * .5, h * 1.4, h * .16, [255, 255, 255], .2); };
    return f;
  })();

  LM.kapstadt.flA = .6;
  LM.himalaya = function (B) {                                   // Everest mit Schneefahne + Stupa
    B.p([-62, 0, -54, 10, -46, 24, -38, 38, -32, 52, -26, 70, -22, 66, -17, 64, -13, 76, -8, 88, -3, 96, 0, 100, 4, 94, 8, 83, 12, 73, 17, 66, 22, 61, 27, 59, 31, 52, 37, 42, 45, 30, 53, 16, 62, 0]);
    B.fl([-26, 70, -22, 66, -17, 64, -13, 76, -8, 88, -3, 96, 0, 100, 4, 94, 8, 83, 12, 73, 6, 70, 2, 76, -4, 70, -9, 74, -14, 66, -20, 72]).fl([12, 73, 17, 66, 22, 61, 27, 59, 29, 55, 20, 58, 14, 62]);
    B.ln([0, 100, -6, 78, -10, 56, -20, 24, -26, 4]).ln([0, 100, 5, 78, 10, 52, 20, 22, 26, 4]).ln([-3, 90, -5, 74, -4, 58]).ln([6, 86, 8, 70, 11, 60]).ln([-20, 66, -14, 50, -18, 38]).ln([24, 58, 22, 46, 28, 34]);
  };

  LM.mexiko = function (B) {                                     // Engel der Unabhängigkeit + Torre Latinoamericana
    B.r(-24, 0, 48, 4).r(-19, 4, 38, 4).r(-14, 8, 28, 4).r(-9, 12, 18, 11).c(-12, 23, 4, 6).c(12, 23, 4, 6).s(0, [3.4, 23, 2.9, 66, 0, 66]).s(0, [2.9, 66, 5.4, 68.4, 5.4, 71, 3.6, 73, 0, 73]).r(-3, 73, 6, 3);
    B.tube(0, 76, 0, 89, 3.8).circ(0, 91.4, 1.8);
    B.p([1.5, 80, 6, 82, 10.6, 88, 13.6, 97, 9.6, 94.4, 10.4, 100, 6.2, 95.2, 5.6, 101, 2.6, 93]).p([-1.5, 80, -6, 82, -10.6, 88, -13.6, 97, -9.6, 94.4, -10.4, 100, -6.2, 95.2, -5.6, 101, -2.6, 93]);
    B.tube(-1, 86, -4.4, 98, 1.3).arcLn(-4.8, 100.8, 2.8, 2.8, 0, 2 * PI).ln([1, 85, 5, 79]);
    B.c(40, 0, 13, 52).c(40, 52, 9, 8).s(40, [4.6, 60, 3.4, 70, 0, 76]).c(40, 76, .9, 24).c(54, 0, 8, 26).lit(37, 20, 2.4, 3).lit(42, 20, 2.4, 3).lit(37, 38, 2.4, 3).lit(42, 38, 2.4, 3);
  };
  LM.mexiko.win = [34, 3, 46, 50, .5];

  LM.jakarta = function (B) {                                    // Monas: Obelisk mit Plattform und goldener Flamme
    B.r(-44, 0, 88, 3).r(-38, 3, 76, 3).r(-30, 6, 60, 4).r(-6, 10, 12, 4);
    B.p([-3.8, 14, 3.8, 14, 2.6, 64, -2.6, 64]).p([-13, 66.6, -10, 62.4, 10, 62.4, 13, 66.6]).r(-10, 64.4, 20, 2.2).p([-2.6, 66.6, 2.6, 66.6, 1.5, 88, -1.5, 88]);
    B.p([-2.8, 88, -3.6, 93, -1.6, 97, -2, 102, 0, 108, 2, 102, 1.6, 97, 3.6, 93, 2.8, 88]).lit(-.9, 90, 1.8, 5).lit(-3.4, 38, 1.4, 6).lit(2, 38, 1.4, 6);
  };

  LM.colombo = function (B) {                                    // Lotus-Turm (Blütenknospe) + Welthandelszentrum
    var i, pet = [[0, 40, 11, 0], [0, 34, 10, .4], [0, 34, 10, -.4], [0, 25, 9, .78], [0, 25, 9, -.78]];
    B.r(-12, 0, 24, 4).s(0, [2.8, 4, 1.5, 60, 0, 60]).tube(0, 60, 0, 64, 5);
    for (i = 0; i < pet.length; i++) { B.p(lens(pet[i][0], 60, pet[i][1], pet[i][2], pet[i][3], .7)); B.ln(closed(lens(pet[i][0], 60, pet[i][1], pet[i][2], pet[i][3], .7))); }
    B.ell(0, 60, 6.4, 2).ln([0, 100, 0, 114]).lit(-1, 66, 2, 6);
    B.c(-34, 0, 11, 56).c(-34, 56, 6, 5).c(-34, 61, .8, 8).c(-22, 0, 8, 44).lit(-36.6, 20, 2.4, 3).lit(-32, 20, 2.4, 3).lit(-36.6, 36, 2.4, 3).lit(-32, 36, 2.4, 3);
  };

  LM.hanoi = function (B) {                                      // Einsäulenpagode im Lotusteich
    var i;
    B.r(-44, 0, 88, 2.4).ell(-32, 3, 6, 1.1).ell(30, 3.2, 7, 1.2).ell(-18, 3, 4, .9).ell(40, 3, 3.6, .9);
    B.c(0, 2.4, 6.4, 24).c(0, 2.4, 10, 3).r(-14, 26.4, 28, 3).c(-10, 29.4, 2.2, 10).c(10, 29.4, 2.2, 10).c(0, 29.4, 2.2, 10).r(-11, 29.4, 22, 1.6);
    B.p([-22, 44, -17, 38.6, -12, 39.4, 12, 39.4, 17, 38.6, 22, 44, 16.4, 41.6, 11, 44, 6, 48, 3, 54, -3, 54, -6, 48, -11, 44, -16.4, 41.6]).tri(0, 54, 3, 5.4).lit(-6.6, 31, 3, 5).lit(3.6, 31, 3, 5);
    B.ln([-4, 29.4, -4, 39.4]).ln([4, 29.4, 4, 39.4]);
  };

  LM.dhaka = function (B) {                                      // Ahsan Manzil, der rosa Palast am Fluss
    var i, x;
    B.r(-46, 0, 92, 22).r(-46, 22, 92, 18).r(-46, 40, 92, 2).r(-15, 0, 30, 46).p([-17, 46, 0, 55, 17, 46]).c(0, 46, 20, 8).dome(0, 54, 11, 15).c(0, 69, 2.6, 6).tri(0, 75, 3.4, 9).dome(-30, 42, 5, 6).dome(30, 42, 5, 6);
    for (i = 0; i < 4; i++) { x = [-40, -31, 31, 40][i]; B.arch(x, 2, 5.4, 15).arch(x, 24, 5.4, 12); }
    B.arch(-7, 3, 6, 15).arch(7, 3, 6, 15).arch(0, 26, 7, 14).arch(-8.6, 26, 4, 10).arch(8.6, 26, 4, 10);
    B.p([-34, 0, -22, 0, -15, 12, -15, 14, -22, 5, -34, 5]).p([34, 0, 22, 0, 15, 12, 15, 14, 22, 5, 34, 5]).flr(-46, 0, 92, 40).lit(-1.4, 56, 2.8, 4);
  };

  LM.seoul = function (B) {                                      // N Seoul Tower auf dem Namsan + Gwanghwamun-Tor
    B.p([-62, 0, -48, 8, -34, 18, -20, 28, -8, 33, 6, 33, 18, 28, 32, 18, 46, 8, 62, 0]);
    B.s(0, [2.6, 32, 1.8, 66, 0, 66]).ell(0, 68, 8.2, 2.8).ell(0, 73, 6.2, 2.6).c(0, 75, 7, 1.4).ln([0, 77, 0, 100]).ln([-4, 90, 4, 90]).lit(-5, 67.6, 10, 1.1).lit(-3.6, 72.6, 7.2, 1);
    B.r(-60, 0, 30, 9).arch(-45, 0, 9, 8).r(-56, 9, 22, 9).p([-62, 20, -56, 17.6, -34, 17.6, -28, 20, -33, 20.6, -38, 24, -42, 28, -48, 28, -52, 24, -57, 20.6]).tri(-45, 28, 3, 3.6).lit(-52, 11, 3, 4).lit(-44, 11, 3, 4).lit(-36, 11, 3, 4);
  };

  LM.wellington = function (B) {                                 // Beehive (Parlament) + Altes Parlament + Holzhäuser am Hang
    var i;
    B.c(14, 0, 40, 14).c(14, 14, 33, 12).c(14, 26, 26, 11).c(14, 37, 19, 9).dome(14, 46, 9, 10).c(14, 56, 1.2, 6);
    for (i = 0; i < 8; i++) B.lit(-3.4 + i * 4.8, 5, 2.4, 3.4);
    for (i = 0; i < 6; i++) B.lit(.2 + i * 5.4, 17, 2.4, 3);
    B.r(-60, 0, 38, 20).p([-62, 20, -41, 29, -20, 20]).c(-41, 20, 14, 5);
    for (i = 0; i < 6; i++) B.hr(-56 + i * 6, 2, 3.2, 12);
    B.ln([-66, 0, -50, 0]);
    B.c(52, 0, 2.4, 44).c(52, 44, 10, 2);
  };
  LM.wellington.win = [-4, 2, 31, 40, .5];

  LM.rio = function (B) {                                        // Corcovado mit Christus-Statue, Zuckerhut mit Seilbahn
    B.p([-62, 0, -50, 14, -36, 36, -24, 54, -12, 64, -2, 68, 8, 62, 22, 44, 34, 24, 40, 0]);
    B.r(-19.6, 66, 7.2, 10).p([-19.6, 76, -12.4, 76, -13.8, 98, -18.2, 98]).tube(-16, 96, -35, 92, 2.8).tube(-16, 96, 3, 92, 2.8).circ(-16, 101.6, 2.9).tube(-16, 98, -16, 100, 2);
    B.dome(54, 0, 16, 40).dome(32, 0, 8, 18).ln([32, 18, 54, 40]).lit(-3, 4, 2, 2).lit(8, 3, 2, 2);
  };

  LM.skopje = function (B) {                                     // Steinbrücke und Millennium-Kreuz auf dem Vodno
    var i;
    B.p([24, 22, 34, 40, 44, 54, 54, 60, 64, 52, 72, 36, 80, 22]).c(54, 60, 3.6, 30).c(54, 80, 18, 3.6).lit(53, 66, 2, 8);
    B.r(-62, 0, 124, 24);
    for (i = 0; i < 9; i++) B.arch(-52 + i * 12, 0, 8, 17);
    B.r(-62, 24, 124, 2.6).tube(-62, 28.6, 62, 28.6, .8).r(-62, 26.6, 124, .8);
  };

  LM.sphinx = function (B) {                                     // Sphinx von Gizeh (Seitenansicht)
    B.p([-54, 0, -54, 10, -50, 20, -40, 26, -22, 27, -4, 26, 8, 27, 14, 28, 30, 28, 37, 31, 41, 20, 43, 11, 54, 9.4, 59, 6, 59, 0]).ell(-40, 12, 12, 13);
    B.p([12, 28, 8, 42, 10, 56, 16, 62, 28, 64, 36, 62, 40, 56, 41, 50, 45, 47.4, 41, 45, 41, 38, 37, 31, 30, 28]).p([13, 28, 5, 40, 8, 56, 14, 60, 18, 40, 20, 28]);
    B.ln([14, 58, 24, 62]).ln([12, 50, 19, 52]).ln([10, 42, 17, 44]).ln([41, 20, 38, 12]).lit(31, 49, 2.4, 1.4).tube(-54, 12, -60, 3, 2);
  };

  LM.liberty = function (B) {                                    // Freiheitsstatue auf ihrer Insel
    var i;
    B.p([-26, 0, -20, 3, 20, 3, 26, 0]).r(-15, 3, 30, 5).r(-12, 8, 24, 7).r(-9.4, 15, 18.8, 14).p([-9.4, 29, 9.4, 29, 7.4, 41, -7.4, 41]);
    B.p([-6.8, 41, 6.8, 41, 5.2, 63, 3.2, 70, -3.2, 70, -5.4, 63]).circ(0, 73.4, 3.3).tube(-4.4, 64, -7.8, 87, 2.7).p([-11, 86, -5.2, 86, -6, 90, -10.2, 90]).p([-9.8, 90, -6.2, 90, -8, 98.6]);
    for (i = -3; i <= 3; i++) B.tube(i * 1.4, 75.8, i * 3.8, 82.5 - Math.abs(i) * 1.1, 1.1);
    B.p([2.6, 57, 8.4, 58, 9.2, 65, 3.4, 64]).tube(3.6, 52, 5, 62, 2.4).lit(-1, 4, 2, 2);
  };

  LM.empire = function (B) {                                     // Empire State Building
    B.r(-15, 0, 30, 34).r(-11, 34, 22, 20).r(-8, 54, 16, 10).r(-5, 64, 10, 9).r(-3, 73, 6, 6).s(0, [2, 79, 1.1, 93, 0, 100]).ln([0, 100, 0, 112]);
  };
  LM.empire.win = [-14, 3, 14, 52, .5];

  /* ---------- Arktis: Eisberge, Gletscherwand, Eisschollen, Eisbär ---------- */
  function iceberg(G, cx, w, h, seed, fill, edge, snow) {
    var g = G.g, r = rng(seed), base = hz + 1, P = [[-.5, 0], [-.47, .15], [-.38, .3], [-.3, .26], [-.2, .58], [-.12, .5], [-.03, 1], [.07, .72], [.15, .8], [.26, .44], [.33, .5], [.42, .2], [.5, 0]], i, pts = [], ap;
    for (i = 0; i < P.length; i++) { var m = i > 0 && i < P.length - 1; pts.push([cx + P[i][0] * w + (m ? (r() - .5) * w * .03 : 0), base - P[i][1] * h * (m ? .92 + r() * .16 : 1)]); }
    ap = pts[6];
    g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]); g.closePath();
    g.fillStyle = vgrad(g, base - h, base, [[0, css(mix(fill, snow, .55))], [.5, css(mix(fill, edge, .26))], [1, css(fill)]]); g.fill();
    g.save(); g.clip();
    for (i = 0; i < pts.length - 1; i++) {
      if (i === 5 || i === 6) continue;
      g.beginPath(); g.moveTo(ap[0], ap[1]); g.lineTo(pts[i][0], pts[i][1]); g.lineTo(pts[i + 1][0], pts[i + 1][1]); g.closePath();
      g.fillStyle = i < 6 ? css(snow, .08 + (i % 2) * .13) : 'rgba(0,10,30,' + (.16 + (i % 2) * .14) + ')'; g.fill();
    }
    g.fillStyle = css(snow, .4); g.fillRect(cx - w / 2, base - 2.4 * D, w, 2.4 * D);
    g.strokeStyle = css(snow, .28); g.lineWidth = Math.max(1, D); g.beginPath(); g.moveTo(ap[0], ap[1]); g.lineTo(ap[0] - w * .04, base - h * .4); g.moveTo(pts[4][0], pts[4][1]); g.lineTo(pts[4][0] + w * .03, base - h * .25); g.stroke();
    g.restore();
    g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]); g.closePath(); neon(g, null, edge, 1);
  }
  function shelf(G, hFrac, fill, edge, seed) {
    var g = G.g, r = rng(seed), base = hz + 1, h = hz * hFrac, xs = -10, yy = base - h, i, x;
    g.beginPath(); g.moveTo(-10, base); g.lineTo(-10, yy);
    while (xs < W + 10) { xs += (16 + r() * 60) * D; g.lineTo(xs, yy); yy = base - h * (.78 + r() * .42); g.lineTo(xs, yy); }
    g.lineTo(W + 10, base); g.closePath();
    g.fillStyle = vgrad(g, base - h * 1.2, base, [[0, css(mix(fill, edge, .32))], [1, css(fill)]]); g.fill();
    g.save(); g.clip(); g.strokeStyle = css(edge, .2); g.lineWidth = Math.max(1, D);
    for (i = 0; i < 70; i++) { x = r() * W; g.beginPath(); g.moveTo(x, base - h * (.4 + r() * .8)); g.lineTo(x + (r() - .5) * 5 * D, base - r() * h * .2); g.stroke(); }
    g.restore(); g.beginPath(); g.moveTo(-10, base - h); xs = -10; r = rng(seed); yy = base - h;
    while (xs < W + 10) { xs += (16 + r() * 60) * D; g.lineTo(xs, yy); yy = base - h * (.78 + r() * .42); g.lineTo(xs, yy); }
    neon(g, null, edge, .8, .8);
  }
  function floe(G, x, y, w, fill, edge) {
    var g = G.g, h = w * .09;
    g.beginPath(); g.moveTo(x - w / 2, y); g.lineTo(x - w * .42, y - h); g.lineTo(x + w * .1, y - h * 1.25); g.lineTo(x + w * .46, y - h * .8); g.lineTo(x + w / 2, y); g.quadraticCurveTo(x, y + h * .6, x - w / 2, y); g.closePath();
    neon(g, vgrad(g, y - h * 1.3, y + h * .4, [[0, css(mix(fill, [255, 255, 255], .7))], [1, css(mix(fill, edge, .35))]]), edge, .7, .85);
  }
  function bearB(B) {                                            // Eisbär, nach rechts schauend
    B.ell(0, 22, 23, 11).ell(10, 28, 11, 9).tube(20, 29, 29, 28, 10).ell(33, 27.6, 7.4, 5.6).ell(39.6, 25.8, 4.6, 2.8).circ(30, 33.6, 1.7).r(-19, 0, 8, 17).r(-8, 0, 8, 17).r(8, 0, 8, 17).r(17, 0, 8, 17).ell(-15, 1.4, 5.6, 1.8).ell(21, 1.4, 5.6, 1.8).tube(-22, 24, -25, 19, 3);
  }

  /* ---------- Naturformen neu: Akazien, Giraffen, Kamele ---------- */
  function acacias(G, fill, edge, seed) {
    var g = G.g, r = rng(seed), xs = [.05, .22, .8, .93], i, k, x, h, w, by = hz + 1, bl, cx0, cy0, fx;
    g.lineCap = 'round'; g.lineJoin = 'round';
    for (i = 0; i < xs.length; i++) {
      x = W * (xs[i] + (r() - .5) * .03); h = hz * (.17 + r() * .12) * (small ? .85 : 1); w = h * (1.6 + r() * .5) * (small ? .8 : 1); cx0 = x + (r() - .5) * w * .2; cy0 = by - h * .84; fx = x + (cx0 - x) * .3;
      bl = [[cx0, cy0 + h * .035, w * .5, h * .07], [cx0 - w * .2, cy0 - h * .05, w * .3, h * .072], [cx0 + w * .22, cy0 - h * .04, w * .28, h * .066], [cx0 - w * .02, cy0 - h * .105, w * .24, h * .06], [cx0 + w * .42, cy0 + h * .03, w * .1, h * .04], [cx0 - w * .43, cy0 + h * .03, w * .1, h * .04]];
      [[edge, h * .06 + 3 * D, .55], [fill, h * .06, 1]].forEach(function (s) {
        g.strokeStyle = css(s[0], s[2]); g.lineWidth = s[1]; g.beginPath(); g.moveTo(x, by); g.quadraticCurveTo(x - h * .03, by - h * .34, fx, by - h * .56);
        g.moveTo(fx, by - h * .56); g.quadraticCurveTo(cx0 - w * .12, cy0 + h * .14, cx0 - w * .3, cy0 + h * .05); g.moveTo(fx, by - h * .56); g.quadraticCurveTo(cx0 + w * .08, cy0 + h * .12, cx0 + w * .3, cy0 + h * .05); g.moveTo(fx, by - h * .56); g.lineTo(cx0, cy0 + h * .03); g.stroke();
      });
      for (k = 0; k < bl.length; k++) { g.beginPath(); g.ellipse(bl[k][0], bl[k][1], bl[k][2], bl[k][3], 0, 0, 6.2832); g.strokeStyle = css(edge, .22); g.lineWidth = 6 * D; g.stroke(); g.strokeStyle = css(edge, .95); g.lineWidth = 1.4 * D; g.stroke(); }
      g.fillStyle = css(fill); for (k = 0; k < bl.length; k++) { g.beginPath(); g.ellipse(bl[k][0], bl[k][1], bl[k][2], bl[k][3], 0, 0, 6.2832); g.fill(); }
    }
  }
  function giraffe(B) {
    B.ell(0, 52, 19, 8.2).p([8, 55, 21, 55, 35, 91, 28.6, 94]).ell(34, 95.6, 8, 3.6).p([38, 94.6, 45, 93.6, 45, 96.6, 38, 98.4]).tube(31, 98.6, 30.6, 104.6, 1.7).tube(35, 98.6, 35.6, 104.6, 1.7).circ(30.6, 105.6, 1.3).circ(35.6, 105.6, 1.3).tube(27, 97.6, 24.6, 100, 1.6)
      .tube(-14.6, 44, -14.2, 0, 3).tube(-8.2, 44, -8.6, 0, 3).tube(10.2, 44, 10.8, 0, 3).tube(16.6, 44, 17.4, 0, 3).tube(-19, 56, -23, 38, 1.3).ell(-23.4, 36.4, 2.2, 3);
    B.flr(-11, 48, 5, 6).flr(-1, 50, 5, 6).flr(7, 48, 5, 6).flr(13, 38, 3, 8);
  }
  function camel(B) {                                            // Dromedar (Seitenansicht, nach rechts): grosser Körper, Höcker, kräftiger Hals, kurze Beine
    var i, lx = [-20, -13, 14, 21];
    for (i = 0; i < 4; i++) B.tube(lx[i], 34, lx[i] + .5, 0, 3.6).ell(lx[i] + .5, .9, 3.2, 1.3);
    B.ell(0, 42, 26, 12).ell(-6, 56, 9, 10.4).p([10, 50, 22, 46, 30, 56, 34, 66, 40, 72, 38, 76, 32, 76.4, 26, 70, 20, 62, 14, 56]).ell(43.4, 73.4, 6, 3.1).p([46.4, 73.8, 52.8, 71, 53.2, 74, 46.8, 76]).tube(-26, 44, -29, 29, 1.7);
    B.flr(-14, 51, 18, 4);
  }
  giraffe.union = 1; camel.union = 1; bearB.union = 1;
  function caravan(G, fill, edge, x0, n, s) {
    for (var i = 0; i < n; i++) lmDrawAt(G, x0 + i * s * 1.12, hz + 1 + (3 + i * 3) * D, s * 1.05, camel, { fill: fill, edge: edge, lw: .75 });
    G.g.strokeStyle = css(edge, .5); G.g.lineWidth = Math.max(1, D); G.g.beginPath();
    for (i = 0; i < n - 1; i++) { G.g.moveTo(x0 + i * s * 1.12 + s * .5, hz + 1 - s * .74); G.g.lineTo(x0 + (i + 1) * s * 1.12 - s * .2, hz + 1 - s * .48); }
    G.g.stroke();
  }

  /* ---------- Amazonas: Regenwald ---------- */
  function blobs(G, list, fill, edge, lw) {                      // Kronen als Vereinigung: erst alle Ränder, dann alle Füllungen – nur der äussere Rand leuchtet
    var g = G.g, i, c;
    g.lineJoin = 'round';
    for (i = 0; i < list.length; i++) { c = list[i]; g.beginPath(); g.ellipse(c[0], c[1], c[2], c[3], 0, 0, 6.2832); g.strokeStyle = css(edge, .2); g.lineWidth = 6 * D * lw; g.stroke(); g.strokeStyle = css(edge, .9); g.lineWidth = 1.4 * D * lw; g.stroke(); }
    g.fillStyle = fill;
    for (i = 0; i < list.length; i++) { c = list[i]; g.beginPath(); g.ellipse(c[0], c[1], c[2], c[3], 0, 0, 6.2832); g.fill(); }
  }
  function canopy(G, top, rr, seed, base, edge, lw) {            // Kronendach am Horizont: viele runde Kronen, Oberkante wellig
    var g = G.g, r = rng(seed), list = [], x = -rr * .5, k = 6.2832 * 3.2 / W, p = r() * 6.28, hi, rx, ry, j, f;
    f = vgrad(g, hz - top * 1.1, hz + 2, [[0, css(mix(base, edge, .16))], [.5, css(base)], [1, css(mix(base, [0, 0, 0], .45))]]);
    while (x < W + rr) {
      rx = rr * (.75 + r() * .6); ry = rx * (.7 + r() * .2); hi = top * (.5 + .32 * (.5 + .5 * Math.sin(x * k + p)) + .18 * r());
      list.push([x, hz - hi + ry, rx, ry]);
      if (r() < .6) { rx *= .55; ry = rx * .8; list.push([x + (r() - .5) * rr, hz - hi - ry * .35 + ry * .4, rx, ry]); }
      x += rr * (.78 + r() * .5);
    }
    blobs(G, list, f, edge, lw);
    g.fillStyle = f; g.fillRect(-2, hz - top * .42, W + 4, top * .42 + 2);
  }
  function kapok(G, x, h, fill, edge, lw) {                      // Urwaldriese: Stamm mit Wurzelanläufen und breiter, wolkig gewölbter Krone
    var g = G.g, w = h * .05, by = hz + 1, ty = by - h * .6;
    g.beginPath(); g.moveTo(x - w * 2.8, by); g.quadraticCurveTo(x - w * .7, by - h * .05, x - w * .62, by - h * .2); g.lineTo(x - w * .44, ty); g.lineTo(x + w * .44, ty); g.lineTo(x + w * .62, by - h * .2); g.quadraticCurveTo(x + w * .7, by - h * .05, x + w * 2.8, by); g.closePath();
    neon(g, css(fill), edge, lw);
    blobs(G, [[x, ty - h * .06, h * .3, h * .13], [x - h * .22, ty - h * .02, h * .19, h * .1], [x + h * .23, ty - h * .015, h * .19, h * .1], [x - h * .1, ty - h * .16, h * .19, h * .09], [x + h * .1, ty - h * .17, h * .18, h * .085], [x + h * .31, ty + h * .02, h * .1, h * .06], [x - h * .32, ty + h * .02, h * .1, h * .06], [x, ty - h * .22, h * .1, h * .06]], css(fill), edge, lw);
    g.strokeStyle = css(edge, .35); g.lineWidth = Math.max(1, D); g.beginPath();
    g.moveTo(x - h * .2, ty + h * .02); g.quadraticCurveTo(x - h * .22, ty + h * .12, x - h * .19, ty + h * .2); g.moveTo(x + h * .02, ty + h * .035); g.quadraticCurveTo(x + h * .05, ty + h * .1, x, ty + h * .16); g.moveTo(x + h * .21, ty + h * .02); g.quadraticCurveTo(x + h * .24, ty + h * .12, x + h * .2, ty + h * .19); g.stroke();
  }
  function frond(G, x, y, len, ang, wid, fill, edge, lw) {       // grosses Urwaldblatt mit Mittelrippe und Seitenadern
    var g = G.g, ca = Math.cos(ang), sa = Math.sin(ang), tx = x + ca * len, ty = y + sa * len + len * .18, mx = x + ca * len * .52, my = y + sa * len * .52 - len * .05, nx = -sa, ny = ca, i, t, px, py;
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(mx + nx * wid, my + ny * wid, tx, ty); g.quadraticCurveTo(mx - nx * wid * .7, my - ny * wid * .7, x, y); g.closePath();
    neon(g, css(fill), edge, lw);
    g.strokeStyle = css(edge, .55); g.lineWidth = Math.max(1, D * lw); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(mx, my, tx, ty); g.stroke();
    g.strokeStyle = css(edge, .3); g.beginPath();
    for (i = 1; i < 7; i++) { t = i / 7; px = (1 - t) * (1 - t) * x + 2 * (1 - t) * t * mx + t * t * tx; py = (1 - t) * (1 - t) * y + 2 * (1 - t) * t * my + t * t * ty; g.moveTo(px, py); g.lineTo(px + nx * wid * .55 * Math.sin(3.1416 * t) + ca * len * .06, py + ny * wid * .55 * Math.sin(3.1416 * t) + sa * len * .06); g.moveTo(px, py); g.lineTo(px - nx * wid * .4 * Math.sin(3.1416 * t) + ca * len * .06, py - ny * wid * .4 * Math.sin(3.1416 * t) + sa * len * .06); }
    g.stroke();
  }
  function vines(G, xs, len, col, edge, seed) {                  // Lianen, die von oben herabhängen
    var g = G.g, r = rng(seed), i, x, l, s;
    g.lineCap = 'round';
    for (i = 0; i < xs.length; i++) {
      x = W * xs[i]; l = len * (.55 + r() * .6); s = (r() - .5) * 16 * D;
      g.beginPath(); g.moveTo(x, -4); g.bezierCurveTo(x + s, l * .3, x - s, l * .65, x + s * .5, l);
      g.strokeStyle = css(edge, .22); g.lineWidth = 4.5 * D; g.stroke(); g.strokeStyle = css(col); g.lineWidth = 2.2 * D; g.stroke();
      g.fillStyle = css(col); g.beginPath(); g.ellipse(x + s * .5, l + 3 * D, 3 * D, 5.5 * D, 0, 0, 6.2832); g.fill();
    }
  }
  function amazon(G, part) {
    var g = G.g, T = G.T, k = small ? .8 : 1, i, xs, f;
    if (part === 0) {
      moon(G, W * (small ? .7 : .66), hz * .3, hz * (small ? .1 : .11), [236, 255, 196], true);
      birds(G, W * .3, hz * .36, 5, 7 * D, G.seed + 9, T.e2);
      canopy(G, hz * .17, W * (small ? .06 : .028), G.seed + 1, mix(T.f1, T.glow, .1), mix(T.e1, T.glow, .3), .6);
      xs = small ? [.08, .34, .62, .9] : [.05, .2, .38, .55, .72, .88];
      for (i = 0; i < xs.length; i++) kapok(G, W * (xs[i] + (i % 2 ? .015 : -.01)), hz * (.26 + ((i * 53) % 5) * .035), mix(T.f1, T.glow, .22), mix(T.e1, T.glow, .5), .5);
      canopy(G, hz * .13, W * (small ? .055 : .025), G.seed + 3, mix(T.f1, T.glow, .06), mix(T.e1, T.glow, .3), .6);
    } else if (part === 2) {
      xs = small ? [.2, .58, .84] : [.14, .31, .5, .69, .87];
      for (i = 0; i < xs.length; i++) kapok(G, W * (xs[i] + (i % 2 ? .02 : -.015)), hz * (.52 + ((i * 37) % 5) * .07), mix(T.f1, T.f2, .55), T.e1, .7);
      canopy(G, hz * .105, W * (small ? .05 : .022), G.seed + 2, T.f2, T.e1, .8);
      f = g.createLinearGradient(0, hz * .52, 0, hz); f.addColorStop(0, 'rgba(216,255,154,0)'); f.addColorStop(.8, css(T.hg, .2)); f.addColorStop(1, css(T.hg, .05)); g.fillStyle = f; g.fillRect(0, hz * .52, W, hz * .48);
    } else {
      ridge(G, hz * .03, 3, T.f2, T.e1, 1, G.seed + 6, 2);
      vines(G, small ? [.05, .13, .92] : [.04, .09, .15, .86, .92, .97], hz * .55, T.f2, T.e1, G.seed + 8);
      xs = [[.0, -1.12, 1], [.015, -.82, .8], [.04, -1.38, .75], [.1, -.6, .55]];
      for (i = 0; i < xs.length; i++) { frond(G, W * xs[i][0], hz + 22 * D, hz * .5 * xs[i][2] * k, xs[i][1], hz * .11 * xs[i][2] * k, T.f2, T.e2, .9); frond(G, W * (1 - xs[i][0]), hz + 22 * D, hz * .5 * xs[i][2] * k, Math.PI - xs[i][1], -hz * .11 * xs[i][2] * k, T.f2, T.e2, .9); }
    }
  }

  /* ---------- Farbwelten (aus Farbtönen berechnet) ---------- */
  function hmix(a, b, t) { var d = ((b - a + 540) % 360) - 180; return a + d * t; }
  function hh(h, s, l) { return hsl2rgb([(((h % 360) + 360) % 360) / 360, clamp(s, 0, 1), clamp(l, 0, 1)]); }
  function hx(c) { return '#' + [c[0], c[1], c[2]].map(function (v) { return (v < 16 ? '0' : '') + v.toString(16); }).join(''); }
  var PRE = {                                        // Himmel oben, Himmel mitte, Horizont, Kante 1, Kante 2, Sättigung, Helligkeit
    neon: [262, 300, 28, 326, 186, 1, 1], ember: [265, 335, 22, 38, 12, 1, 1], sakura: [268, 322, 350, 330, 190, 1, 1.05], ice: [208, 190, 168, 170, 195, 1, 1.05],
    twilight: [232, 262, 24, 44, 330, 1, 1], azure: [226, 206, 44, 192, 40, 1, 1.15], jungle: [168, 156, 84, 146, 62, .85, .85], lava: [350, 6, 36, 20, 44, 1, .95],
    cobalt: [238, 224, 200, 210, 48, 1, 1.05], rose: [292, 332, 8, 340, 190, 1, 1], dune: [285, 14, 40, 44, 10, 1, 1], lime: [160, 128, 60, 112, 48, .8, .85],
    violet: [272, 288, 318, 300, 170, 1, 1], teal: [200, 186, 160, 166, 48, .9, .95], crimson: [340, 350, 18, 352, 44, 1, 1], gold: [246, 36, 50, 46, 200, 1, 1.05],
    mint: [186, 168, 134, 156, 322, .9, .9], steel: [228, 214, 330, 200, 330, 1, 1], coral: [250, 340, 18, 14, 180, 1, 1.05], aqua: [214, 190, 160, 180, 40, 1.05, 1.2],
    amber: [270, 20, 42, 36, 340, 1, 1.05], indigo: [244, 252, 300, 270, 180, 1, .95], sunrise: [225, 330, 40, 20, 200, 1, 1.15], olive: [190, 124, 70, 90, 20, .8, .85], ukr: [226, 212, 46, 44, 196, 1, 1.05]
  };
  function mkPal(name, dh) {
    var p = PRE[name], d = dh || 0, h0 = p[0] + d, h1 = p[1] + d, h2 = p[2] + d, a = p[3] + d, b = p[4] + d, s = p[5], l = p[6];
    return {
      sky: [hx(hh(h0, .7 * s, .035 + .03 * l)), hx(hh(hmix(h0, h1, .25), .74 * s, .1 + .09 * l)), hx(hh(h1, .66 * s, .2 + .15 * l)), hx(hh(hmix(h1, h2, .9), .86 * s, .45 + .1 * l)), hx(hh(h2, .92 * s, .64 + .12 * l))],
      glow: hx(hh(h2 + 5, 1, .76)), f1: hx(hh(h0 + 8, .52 * s, .12)), f2: hx(hh(h0, .58 * s, .065)), e1: hx(hh(a, 1, .63)), e2: hx(hh(b, 1, .64)),
      fl: [hx(hh(h0, .5 * s, .16)), hx(hh(h0, .56 * s, .09)), hx(hh(h0, .6 * s, .035))], vg: hx(hh(a, 1, .6)), hg: hx(hh(b, 1, .68)), pc: hx(hh(h2, 1, .74)),
      x: [hx(hh(h2 + 4, 1, .8)), hx(hh(a, 1, .56)), hx(hh(h1, .5, .93))]
    };
  }

  /* ---------- Die Reise: Welt 1 bis 99 (je ein Ort), Welt 0 = Neon-Metropole, Welt 100 = Oase ---------- */
  // Q(de, en, Wahrzeichen | alte Welt, Palette, { Gelände, Skyline [Höhe, Stil], Vordergrund, Teilchen, Himmelskörper, Wasser, Nordlicht, Farbverschiebung })
  var PLACES = [];
  function Q(de, en, lm, pal, o) { var p = o || {}; p.de = de; p.en = en; p.lm = lm; p.pal = pal; PLACES.push(p); }
  Q('Bern', 'Bern', 'bern', 'twilight', { ter: 'alps', sk: [.07], nr: 'low', pt: 'snow', body: 'moon' });
  Q('Vaduz', 'Vaduz', 'vaduz', 'ember', { ter: 'mount', nr: 'pines', body: 'sun' });
  Q('Zermatt', 'Zermatt', 3);
  Q('Wien', 'Vienna', 'wien', 'rose', { ter: 'hills', sk: [.1, 'spire'], nr: 'low', pt: 'sparkle', body: 'moon' });
  Q('Prag', 'Prague', 'prag', 'gold', { ter: 'hills2', sk: [.12], nr: 'low', body: 'sun' });
  Q('Berlin', 'Berlin', 'berlin', 'cobalt', { ter: 'far', sk: [.14, 'tier'], nr: 'city', body: 'moon' });
  Q('Warschau', 'Warsaw', 'warschau', 'crimson', { ter: 'far', sk: [.14, 'tier'], nr: 'low', body: 'sun' });
  Q('Amsterdam', 'Amsterdam', 'amsterdam', 'teal', { ter: 'far', sk: [.08], nr: 'boats', pt: 'sparkle', body: 'moon', water: 1 });
  Q('Brüssel', 'Brussels', 'brussels', 'violet', { ter: 'hills', sk: [.1, 'spire'], nr: 'low', body: 'sun' });
  Q('Luxemburg', 'Luxembourg', 'luxemburg', 'amber', { ter: 'hills2', sk: [.08], nr: 'pines', pt: 'firefly', body: 'moon' , wf: .38});
  Q('Paris', 'Paris', 4);
  Q('London', 'London', 'london', 'steel', { ter: 'far', sk: [.16, 'tier'], nr: 'city', pt: 'sparkle', body: 'moon' });
  Q('Dublin', 'Dublin', 'dublin', 'lime', { ter: 'hills2', sk: [.08], nr: 'hills', pt: 'firefly', body: 'sun' });
  Q('Reykjavik', 'Reykjavik', 'reykjavik', 'mint', { ter: 'mount', nr: 'hills', pt: 'snow', au: 1 , wf: .34});
  Q('Arktis', 'Arctic', 7);
  Q('Oslo', 'Oslo', 'oslo', 'indigo', { ter: 'mount', sk: [.06], nr: 'pines', pt: 'snow', body: 'moon', water: 1 , sz: 1.455});
  Q('Stockholm', 'Stockholm', 'stockholm', 'coral', { ter: 'far', sk: [.08], nr: 'boats', pt: 'sparkle', body: 'sun', water: 1 });
  Q('Kopenhagen', 'Copenhagen', 'kopenhagen', 'azure', { ter: 'far', sk: [.08, 'spire'], nr: 'boats', pt: 'sparkle', body: 'moon', water: 1, dh: -8 , wf: .38});
  Q('Helsinki', 'Helsinki', 'helsinki', 'sakura', { ter: 'far', sk: [.06], nr: 'pines', pt: 'snow', au: 1 , sz: 1.35, wf: .4});
  Q('Moskau', 'Moscow', 'moskau', 'lava', { ter: 'far', sk: [.1, 'spire'], nr: 'low', pt: 'snow', body: 'moon' });
  Q('Tallinn', 'Tallinn', 'tallinn', 'cobalt', { ter: 'far', sk: [.06, 'spire'], nr: 'low', pt: 'snow', body: 'sun', dh: -20 });
  Q('Riga', 'Riga', 'riga', 'sunrise', { ter: 'far', sk: [.1, 'spire'], nr: 'low', pt: 'petal', body: 'moon' });
  Q('Vilnius', 'Vilnius', 'vilnius', 'neon', { ter: 'hills2', sk: [.08, 'spire'], nr: 'low', body: 'sun' , sz: 1.45});
  Q('Kiew', 'Kyiv', 'kiew', 'ukr', { ter: 'hills', sk: [.12], nr: 'hills', body: 'sun' });
  Q('Bratislava', 'Bratislava', 'bratislava', 'aqua', { ter: 'hills2', sk: [.1], nr: 'low', pt: 'sparkle', body: 'moon', water: 1 });
  Q('Budapest', 'Budapest', 'budapest', 'rose', { ter: 'hills', sk: [.12, 'spire'], nr: 'low', body: 'sun', water: 1, dh: 14 });
  Q('Ljubljana', 'Ljubljana', 'ljubljana', 'ice', { ter: 'alps', nr: 'low', pt: 'firefly', body: 'moon' , sz: 1.35, wf: .42});
  Q('Zagreb', 'Zagreb', 'zagreb', 'twilight', { ter: 'hills2', sk: [.09], nr: 'low', body: 'sun', dh: 24 });
  Q('Venedig', 'Venice', 'venedig', 'rose', { ter: 'far', nr: 'gondolas', pt: 'sparkle', body: 'moon', water: 1, dh: -30 });
  Q('Rom', 'Rome', 'rom', 'amber', { ter: 'hills', sk: [.08], nr: 'pines', body: 'sun' });
  Q('Valletta', 'Valletta', 'valletta', 'cobalt', { ter: 'far', sk: [.06], nr: 'boats', pt: 'sparkle', body: 'moon', water: 1, dh: 20 });
  Q('Madrid', 'Madrid', 'madrid', 'ember', { ter: 'far', sk: [.12], nr: 'city', body: 'sun', dh: -16 });
  Q('Lissabon', 'Lisbon', 'lissabon', 'azure', { ter: 'hills2', sk: [.08], nr: 'boats', pt: 'sparkle', body: 'sun', water: 1, dh: -10 , sz: 1.35, wf: .4});
  Q('Rabat', 'Rabat', 'rabat', 'coral', { ter: 'dunes', sk: [.05], nr: 'palms2', body: 'moon' });
  Q('Algier', 'Algiers', 'algier', 'steel', { ter: 'hills2', sk: [.1], nr: 'palms2', pt: 'sparkle', body: 'sun', water: 1, dh: -20 , wf: .3});
  Q('Tunis', 'Tunis', 'tunis', 'crimson', { ter: 'dunes', sk: [.05], nr: 'palms2', body: 'moon', dh: 18 });
  Q('Sahara', 'Sahara', 'sahara', 'amber', { ter: 'dunes', nr: 'caravan', body: 'moon', sf: 1.2, dh: -12 });
  Q('Kairo', 'Cairo', 1);
  Q('Athen', 'Athens', 'athen', 'sunrise', { ter: 'hills', sk: [.1], nr: 'low', pt: 'sparkle', body: 'sun', dh: -20 });
  Q('Santorin', 'Santorini', 'santorin', 'aqua', { ter: 'far', nr: 'boats', pt: 'sparkle', body: 'sun', water: 1 , sz: 1.35, wf: .4});
  Q('Istanbul', 'Istanbul', 'istanbul', 'violet', { ter: 'hills', sk: [.1, 'spire'], nr: 'boats', pt: 'sparkle', body: 'moon', water: 1, dh: 24 , wf: .4});
  Q('Ankara', 'Ankara', 'ankara', 'ember', { ter: 'hills2', sk: [.1], nr: 'low', body: 'sun', dh: 24 });
  Q('Sofia', 'Sofia', 'sofia', 'indigo', { ter: 'mount', sk: [.08], nr: 'low', pt: 'firefly', body: 'moon', dh: 20 });
  Q('Bukarest', 'Bucharest', 'bukarest', 'twilight', { ter: 'far', sk: [.14, 'tier'], nr: 'city', body: 'sun', dh: -26 });
  Q('Belgrad', 'Belgrade', 'belgrad', 'gold', { ter: 'far', sk: [.1], nr: 'boats', body: 'moon', water: 1, dh: -16 });
  Q('Sarajevo', 'Sarajevo', 'sarajevo', 'ice', { ter: 'mount', nr: 'low', body: 'sun' , sz: 1.5, wf: .4});
  Q('Podgorica', 'Podgorica', 'podgorica', 'rose', { ter: 'mount', sk: [.06], nr: 'low', pt: 'firefly', body: 'moon', dh: 36 });
  Q('Tirana', 'Tirana', 'tirana', 'crimson', { ter: 'mount', sk: [.08], nr: 'low', body: 'sun', dh: -14 });
  Q('Skopje', 'Skopje', 'skopje', 'cobalt', { ter: 'mount', sk: [.08], nr: 'low', body: 'moon', dh: -22 , wf: .4});
  Q('Pristina', 'Pristina', 'pristina', 'sakura', { ter: 'mount', sk: [.08], nr: 'rows', pt: 'petal', body: 'sun', dh: 24 });
  Q('Riad', 'Riyadh', 'riad', 'dune', { ter: 'dunes', sk: [.14, 'tier'], nr: 'caravan', body: 'moon', dh: 18 });
  Q('Abu Dhabi', 'Abu Dhabi', 'abudhabi', 'azure', { ter: 'dunes', sk: [.12, 'spire'], nr: 'palms2', pt: 'sparkle', body: 'sun', water: 1 });
  Q('Dubai', 'Dubai', 5);
  Q('Islamabad', 'Islamabad', 'islamabad', 'sunrise', { ter: 'mount', sk: [.06], nr: 'pines', body: 'moon', dh: 26 });
  Q('Neu-Delhi', 'New Delhi', 'delhi', 'violet', { ter: 'far', sk: [.08], nr: 'low', pt: 'petal', body: 'sun', dh: -24 });
  Q('Himalaya', 'Himalayas', 'himalaya', 'ice', { ter: 'alps', nr: 'pines', pt: 'snow', body: 'moon', dh: 18 , wf: .4});
  Q('Dhaka', 'Dhaka', 'dhaka', 'lava', { ter: 'far', sk: [.1], nr: 'boats', pt: 'firefly', body: 'sun', water: 1, dh: 20 , wf: .38});
  Q('Colombo', 'Colombo', 'colombo', 'cobalt', { ter: 'far', sk: [.1, 'tier'], nr: 'palms2', pt: 'sparkle', body: 'moon', water: 1, dh: 8 , wf: .3});
  Q('Bangkok', 'Bangkok', 'bangkok', 'amber', { ter: 'far', sk: [.12, 'spire'], nr: 'boats', pt: 'firefly', body: 'sun', water: 1, dh: 22 });
  Q('Angkor Wat', 'Angkor Wat', 'angkor', 'jungle', { ter: 'hills', nr: 'palms2', pt: 'firefly', body: 'moon', water: 1, dh: 20 });
  Q('Hanoi', 'Hanoi', 'hanoi', 'rose', { ter: 'far', sk: [.06], nr: 'palms2', pt: 'petal', body: 'sun', water: 1, dh: -26 , sz: 1.6, wf: .34});
  Q('Kuala Lumpur', 'Kuala Lumpur', 'kualalumpur', 'steel', { ter: 'hills', sk: [.14, 'tier'], nr: 'palms2', pt: 'firefly', body: 'moon', dh: 22 });
  Q('Singapur', 'Singapore', 'singapur', 'twilight', { ter: 'far', sk: [.12, 'tier'], nr: 'palms2', pt: 'sparkle', body: 'sun', water: 1, dh: 28 });
  Q('Jakarta', 'Jakarta', 'jakarta', 'ember', { ter: 'hills', sk: [.14, 'tier'], nr: 'palms2', body: 'sun', dh: -30 , wf: .3});
  Q('Manila', 'Manila', 'manila', 'teal', { ter: 'far', sk: [.1], nr: 'boats', pt: 'sparkle', body: 'moon', water: 1, dh: 30 });
  Q('Hongkong', 'Hong Kong', 'hongkong', 'neon', { ter: 'hills2', sk: [.24, 'tier'], nr: 'boats', body: 'sun', water: 1, dh: -18 });
  Q('Taipeh', 'Taipei', 'taipeh', 'cobalt', { ter: 'mount', sk: [.1], nr: 'city', pt: 'petal', body: 'moon', dh: 30 });
  Q('Seoul', 'Seoul', 'seoul', 'sakura', { ter: 'mount', sk: [.12], nr: 'rows', pt: 'petal', body: 'sun', dh: -16 , wf: .4});
  Q('Tokio', 'Tokyo', 2);
  Q('Sydney', 'Sydney', 'sydney', 'azure', { ter: 'far', sk: [.1, 'tier'], nr: 'boats', pt: 'sparkle', body: 'sun', water: 1, dh: -24 });
  Q('Canberra', 'Canberra', 'canberra', 'indigo', { ter: 'hills2', nr: 'hills', pt: 'firefly', body: 'moon', dh: -20 });
  Q('Wellington', 'Wellington', 'wellington', 'teal', { ter: 'mount', sk: [.05], nr: 'boats', pt: 'sparkle', body: 'sun', water: 1, dh: 10 , wf: .4});
  Q('Accra', 'Accra', 'accra', 'sunrise', { ter: 'far', sk: [.08], nr: 'palms2', body: 'moon', dh: -28 });
  Q('Abuja', 'Abuja', 'abuja', 'amber', { ter: 'hills', sk: [.08], nr: 'acacia', pt: 'firefly', body: 'sun', dh: -22 });
  Q('Nairobi', 'Nairobi', 'nairobi', 'ember', { ter: 'far', sk: [.12, 'tier'], nr: 'giraffes', body: 'moon', dh: 30 });
  Q('Kilimandscharo', 'Kilimanjaro', 'kilimandscharo', 'twilight', { ter: 'far', nr: 'acacia', body: 'sun', sf: 1, dh: -34 , sz: 1.6, wf: .5});
  Q('Kapstadt', 'Cape Town', 'kapstadt', 'coral', { ter: 'far', sk: [.08], nr: 'boats', pt: 'sparkle', body: 'moon', water: 1, dh: -22 , wf: .56});
  Q('Washington', 'Washington', 'washington', 'steel', { ter: 'far', sk: [.06], nr: 'low', pt: 'sparkle', body: 'moon', dh: -10 });
  Q('New York', 'New York', 9);
  Q('Grand Canyon', 'Grand Canyon', 'grandcanyon', 'lava', { ter: 'dunes', nr: 'cacti', body: 'sun', dh: 24 });
  Q('Ottawa', 'Ottawa', 'ottawa', 'cobalt', { ter: 'far', sk: [.08, 'spire'], nr: 'pines', pt: 'snow', body: 'moon', dh: 10 , wf: .4});
  Q('Mexiko-Stadt', 'Mexico City', 'mexiko', 'crimson', { ter: 'mount', sk: [.12], nr: 'cacti', body: 'sun', dh: 26 , wf: .34});
  Q('Kingston', 'Kingston', 'kingston', 'azure', { ter: 'mount', nr: 'palms2', pt: 'sparkle', body: 'moon', water: 1, dh: 8 });
  Q('Santo Domingo', 'Santo Domingo', 'santodomingo', 'coral', { ter: 'far', sk: [.06], nr: 'palms2', body: 'sun', water: 1, dh: 30 });
  Q('San José', 'San José', 'sanjose', 'violet', { ter: 'mount', sk: [.06], nr: 'palms2', pt: 'firefly', body: 'moon', dh: 14 });
  Q('Panama-Stadt', 'Panama City', 'panama', 'neon', { ter: 'far', sk: [.2, 'tier'], nr: 'palms2', pt: 'sparkle', body: 'sun', water: 1, dh: 30 });
  Q('Bogotá', 'Bogotá', 'bogota', 'amber', { ter: 'mount', sk: [.1], nr: 'rows', pt: 'firefly', body: 'moon', dh: -26 });
  Q('Caracas', 'Caracas', 'caracas', 'violet', { ter: 'mount', sk: [.1], nr: 'city', body: 'sun', dh: 30 });
  Q('Quito', 'Quito', 'quito', 'indigo', { ter: 'mount', sk: [.06], nr: 'rows', pt: 'firefly', body: 'moon', dh: -30 });
  Q('Amazonas', 'Amazon', 6);
  Q('Lima', 'Lima', 'lima', 'rose', { ter: 'dunes', sk: [.12], nr: 'boats', body: 'sun', water: 1, dh: -30 });
  Q('Machu Picchu', 'Machu Picchu', 'machupicchu', 'teal', { ter: 'mount', nr: 'hills', pt: 'firefly', body: 'moon', dh: -10 });
  Q('Santiago', 'Santiago', 'santiago', 'steel', { ter: 'alps', sk: [.14, 'tier'], nr: 'city', pt: 'snow', body: 'sun', dh: 30 });
  Q('Buenos Aires', 'Buenos Aires', 'buenosaires', 'sunrise', { ter: 'far', sk: [.12, 'tier'], nr: 'city', pt: 'sparkle', body: 'moon', dh: 26 });
  Q('Montevideo', 'Montevideo', 'montevideo', 'azure', { ter: 'far', sk: [.08], nr: 'boats', pt: 'sparkle', body: 'moon', water: 1, dh: -16 });
  Q('Asunción', 'Asunción', 'asuncion', 'gold', { ter: 'far', sk: [.08], nr: 'palms2', pt: 'firefly', body: 'sun', water: 1, dh: -10 });
  Q('Brasília', 'Brasília', 'brasilia', 'indigo', { ter: 'far', sk: [.06, 'tier'], nr: 'low', pt: 'firefly', body: 'moon', dh: 26 });
  Q('Rio', 'Rio', 'rio', 'coral', { ter: 'mount', sk: [.08], nr: 'palms2', pt: 'sparkle', body: 'sun', water: 1, dh: 28 , wf: .38});
  Q('Feuerwelt', 'Fire world', 8);

  /* ---------- Bauen der Welten ---------- */
  function defOx(k) { return (k % 2 ? 1 : -1) * (.07 + ((k * 7) % 4) * .012); }
  function placeBody(G, P, k) {
    var T = G.T, r = rng(k * 77 + 3), ox = P.ox !== undefined ? P.ox : defOx(k), b = P.body === undefined ? ['sun', 'moon', 'moon'][k % 3] : P.body, bx = vx - Math.sign(ox) * W * (.2 + r() * .07), by, br;
    if (P.au) aurora(G, T.e1, T.e2, G.seed + 1);
    if (b === 'sun') { br = hz * (.2 + r() * .08); by = hz * .97; sun(G, bx, by, br, T.x[0], T.x[1], true); }
    else if (b === 'moon') { br = hz * (.06 + r() * .025); by = hz * (.24 + r() * .12); moon(G, bx, by, br, T.x[2], k % 2 === 0); }
    if (b && k % 4 === 1) birds(G, bx + W * .06, (by || hz * .3) - br * 1.6, 7, hz * .02, G.seed + 21, mix(T.f2, T.e1, .15));
  }
  function placeTerrain(G, P) { if (P.ter) terrain(G, P.ter, G.seed); }
  function placeCity(G, P) { if (P.sk) city(G, P.sk[0], T_f1(G), G.T.e2, G.seed + 3, .8, P.sk[1]); }
  function T_f1(G) { return G.T.f1; }
  function placeLm(G, P, k) {
    var ox = P.ox !== undefined ? P.ox : defOx(k), res, bs = P.bs !== undefined ? P.bs : P.water ? 'quay' : (P.ter === 'dunes' ? 'none' : 'bush');
    res = lmDraw(G, vx + W * ox, 0, LM[P.lm], { fit: small ? .62 : .72, wf: P.wf ? (small ? Math.min(.8, P.wf * 1.5) : P.wf) : (small ? .52 : .32), sz: P.sz || 1, ld: ox > 0 ? -1 : 1 });
    if (bs === 'quay') quay(G, res.x0 - 46 * D, res.x1 + 46 * D, G.seed + 31);
    else if (bs === 'bush') bushes(G, res.x0 - 8 * D, res.x1 + 8 * D, hz * .02, G.seed + 31);
  }
  function placeNear(G, P) { if (P.nr) nearLayer(G, P.nr, G.seed); }
  var themeCache = {};
  function themeFor(k) {
    var P, d;
    if (themeCache[k]) return themeCache[k];
    P = PLACES[k - 1];
    if (typeof P.lm === 'number') { d = THEMES[P.lm]; }
    else {
      d = mkPal(P.pal, P.dh); d.de = P.de; d.en = P.en; d.pt = P.pt || 'ember'; d.sf = P.sf === undefined ? .9 : P.sf; if (P.water) d.water = 1;
      d.far1 = function (G) { placeBody(G, P, k); }; d.far2 = function (G) { placeTerrain(G, P); }; d.far3 = function (G) { placeCity(G, P); }; d.lm = function (G) { placeLm(G, P, k); }; d.near = function (G) { placeNear(G, P); };
    }
    return themeCache[k] = d;
  }
  function worldOf(k) { return k <= 0 ? { d: THEMES[0], h: 0 } : k > PLACES.length ? { d: THEMES[10], h: 0 } : { d: themeFor(k), h: 0 }; }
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
    var rf = rng(e.seed * 5 + 3), nf = Math.round((small ? 4 : 7) * T.sf), fx, fy, fl;               // wenige helle Sterne mit Kreuz
    for (i = 0; i < nf; i++) {
      fx = rf() * W; fy = Math.pow(rf(), 1.5) * hz * .55; fl = (6 + rf() * 9) * D;
      g.strokeStyle = 'rgba(255,255,255,.3)'; g.lineWidth = Math.max(1, D); g.beginPath(); g.moveTo(fx - fl, fy); g.lineTo(fx + fl, fy); g.moveTo(fx, fy - fl); g.lineTo(fx, fy + fl); g.stroke();
      g.fillStyle = 'rgba(255,255,255,.92)'; g.fillRect(fx - D, fy - D, 2 * D, 2 * D);
    }
  }
  function floorGrad(G) {
    var g = G.g, T = G.T;
    g.fillStyle = vgrad(g, hz, H, [[0, css(T.fl[0])], [.22, css(T.fl[1])], [1, css(T.fl[2])]]); g.fillRect(0, hz, W, H - hz);
  }
  function floorFx(G) {
    var g = G.g, T = G.T, i;
    if (T.water) {
      var rr = g.createRadialGradient(vx, hz, 0, vx, hz, W * .4); rr.addColorStop(0, css(T.glow, .5)); rr.addColorStop(1, css(T.glow, 0));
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
  var FL = false, slowN = 0, doneN = 0;                                       // Spül-Modus: erst einschalten, wenn ein Zeichenschritt auffällig lange dauert (Software-Zeichnung)
  function flush(G) { if (FL) { try { G.g.getImageData(0, 0, 1, 1); } catch (e0) {} } }
  function* buildGen(e) {
    var c = document.createElement('canvas'); c.width = W; c.height = H; e.c = c;
    var G = { g: c.getContext('2d'), T: e.T, seed: e.seed, c: c }, T = e.T;
    skyBake(G, e); flush(G); yield 1;
    clouds(G, e.seed, small ? 5 : 6); flush(G); yield 2;
    hazeRidge(G, hz * (.13 + (e.seed % 7) * .012), 3 + e.seed % 4, e.seed + 9);
    if (T.far1) { T.far1(G); flush(G); yield 3; T.far2(G); flush(G); yield 4; T.far3(G); flush(G); yield 5; }
    else { T.far(G); flush(G); yield 4; if (T.farB) T.farB(G); flush(G); yield 5; }
    if (T.lm) { T.lm(G); flush(G); yield 6; }
    floorGrad(G); flush(G); yield 7;
    T.near(G); flush(G); yield 8;
    reflect(G, !!T.water, 0); flush(G); yield 9;
    reflect(G, !!T.water, 1); flush(G); yield 10;
    floorFx(G); atmos(G); if (T.front) T.front(G); e.done = true; yield 11;
  }
  function step(e) {
    var t0, r, dt;
    if (e.done) return;
    if (!e.gen) e.gen = buildGen(e);
    t0 = performance.now(); r = e.gen.next(); dt = performance.now() - t0;
    if (r.done) { e.done = true; e.gen = null; }
    if (r.value === 11) doneN++; else if (!FL && r.value === 9 && doneN >= 3 && dt > 14 && ++slowN >= 2) FL = true;
  }
  function now(k) { var e = entry(k), n = 0; while (!e.done && n++ < 30) step(e); return e; }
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

  var passedK = 0, GLOW = .3, GLOW_OUT = .42;                              // Stärke des Aufleuchtens, Abklingdauer in Tor-Einheiten (ca. 1,6 bis 2,3 s)

  function render(gp, t) {
    var cx = vx + Math.sin(t * .37) * W * .012, i, k, o, gs = [], w0 = clamp(Math.floor(gp), 0, TOTAL), k0 = Math.floor(gp) + 1;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'source-over'; ctx.lineCap = 'butt';
    drawWorld(w0, gp, t, 0);
    for (k = Math.max(1, k0); k <= Math.min(TOTAL, k0 + GN); k++) { o = geo(k, gp, cx); if (o) gs.push(o); }
    for (i = 0; i < gs.length && i < NEST; i++) { o = gs[i]; if (o.hw < 2 * D) break; ctx.save(); arch(ctx, o); ctx.clip(); drawWorld(o.k, gp, t, i); ctx.restore(); }
    for (i = gs.length - 1; i >= 0; i--) frame(gs[i], t);
    var eIn = gs.length ? smooth(5.5, 1.1, gs[0].Z) * GLOW : 0,            // Aufleuchten kurz vor dem Tor ...
        eOut = gp >= 1 ? GLOW * (1 - smooth(0, GLOW_OUT, gp - w0)) : 0,    // ... und sanftes Abklingen nach dem Durchbruch (gleicher Wert wie davor, kein harter Schnitt)
        eg = eIn + eOut;
    if (eg > .01) {
      var T2 = entry(eIn > eOut ? gs[0].k : w0).T, gr = ctx.createRadialGradient(cx, hz - F * .4, 0, cx, hz - F * .4, Math.max(W, H) * .75);
      gr.addColorStop(0, css(mix(T2.glow, [255, 255, 255], .3), eg)); gr.addColorStop(1, css(T2.glow, 0));
      ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H); ctx.globalCompositeOperation = 'source-over';
    }
    if (dipA > .002) { ctx.fillStyle = 'rgba(5,3,15,' + dipA.toFixed(3) + ')'; ctx.fillRect(0, 0, W, H); }
  }

  /* ---------- Die Reise: Tempo, Zähler, Finale ---------- */
  var TEMPO = [[0, 5.6], [1, 5.4], [2, 5.0], [3, 4.6], [4, 4.2], [6, 3.9], [95, 3.9], [97, 4.3], [98, 4.8], [99, 5.4], [100, 6.0]];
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
  function startDip(target) { if (!dip) dip = { ph: 0, t: 0, tg: target }; }
  function tickDip(dt) {
    if (!dip) return;
    dip.t += dt;
    if (dip.ph === 0) {
      dipA = smooth(0, .55, dip.t) * 1;
      if (dip.t >= .55) { gp = dip.tg; finT = 0; passedK = clamp(Math.floor(gp), 0, TOTAL); prepare(gp); dip.ph = 1; dip.t = 0; hudForce = true; }
    } else { dipA = 1 - smooth(0, .9, dip.t); if (dip.t >= .9) { dipA = 0; dip = null; } }
  }
  function tick(dt) {
    clock += dt; tickDip(dt);
    gp += speedAt(gp) * dt;
    var kp = clamp(Math.floor(gp), 0, TOTAL);
    if (kp > passedK) passedK = kp;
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
  function sizeKey() { var r = cv.getBoundingClientRect(); return Math.round(r.width) + 'x' + Math.round(r.height) + '@' + (window.devicePixelRatio || 1); }
  var sk = sizeKey();
  window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(function () { var n = sizeKey(); if (n === sk) return; sk = n; if (resize()) { prepare(gp); render(gp, clock); } }, 140); });
  if (!reduce) {
    if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { es[0].isIntersecting && !document.hidden ? start() : stop(); }, { threshold: .02 }).observe(cv); else start();
    document.addEventListener('visibilitychange', function () { if (document.hidden) stop(); else start(); });
  }
  window.__gates = { at: function (g, t) { gp = g; clock = t || 0; passedK = clamp(Math.floor(g), 0, TOTAL); prepare(g); render(g, clock); hud(); }, world: function (k) { return now(k).c; }, names: function () { var o = [], k; for (k = 0; k <= TOTAL; k++) o.push(worldName(k, 'de')); return o; }, dim: function () { return [W, H, D, hz]; }, state: function () { return { gp: gp, finT: finT, qual: qual, avg: avg }; }, tick: function (dt) { tick(dt); render(gp, clock); hud(); ahead(gp); }, stop: stop };
})();
