/* JugoGames – gemeinsames Skript: Sprache, E-Mail-Schutz, Kopfleiste, Auftritt beim Scrollen. Kein Tracking, kein Speichern im Browser. */
(function () {
  'use strict';
  var root = document.documentElement, body = document.body;
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Sprache: ?lang=de|en, sonst Browser-Sprache (de* = Deutsch, alles andere = Englisch) ---------- */
  var explicit = false;
  function detect() {
    var m = /[?&]lang=(de|en)\b/i.exec(location.search);
    if (m) { explicit = true; return m[1].toLowerCase(); }
    var l = (navigator.languages && navigator.languages[0]) || navigator.language || 'de';
    return /^de/i.test(l) ? 'de' : 'en';
  }
  var lang = detect();

  function withLang(href, l) {
    if (!href || href.charAt(0) === '#') return href;
    if (/^(https?:|mailto:|tel:|javascript:|\/\/)/i.test(href)) return href;
    if (/\.(txt|xml|png|jpe?g|webp|ico|json|zip|webmanifest)(\?|#|$)/i.test(href)) return href;
    var i = href.indexOf('#'), base = i >= 0 ? href.slice(0, i) : href, hash = i >= 0 ? href.slice(i) : '';
    base = base.replace(/([?&])lang=(de|en)(&|$)/i, function (all, a, b, c) { return c ? a : ''; }).replace(/[?&]$/, '');
    if (base === '') base = './';
    return base + (base.indexOf('?') >= 0 ? '&' : '?') + 'lang=' + l + hash;
  }
  function decorate() {
    var as = document.querySelectorAll('a[href]');
    for (var i = 0; i < as.length; i++) {
      var a = as[i], orig = a.getAttribute('data-h');
      if (orig === null) { orig = a.getAttribute('href'); a.setAttribute('data-h', orig); }
      a.setAttribute('href', explicit ? withLang(orig, lang) : orig);
    }
  }
  function mails() {
    var as = document.querySelectorAll('a[data-u]');
    for (var i = 0; i < as.length; i++) {
      var a = as[i], addr = a.getAttribute('data-u') + '@' + a.getAttribute('data-d');
      var s = a.getAttribute('data-s-' + lang), b = a.getAttribute('data-b-' + lang);
      var q = [];
      if (s) q.push('subject=' + encodeURIComponent(s));
      if (b) q.push('body=' + encodeURIComponent(b.replace(/\\n/g, '\n')).replace(/%0A/g, '%0D%0A'));
      a.setAttribute('href', 'mailto:' + addr + (q.length ? '?' + q.join('&') : ''));
      a.removeAttribute('data-h');
      if (a.hasAttribute('data-show')) a.textContent = addr;
    }
  }
  function jump(force) {
    var h = ''; try { h = decodeURIComponent(location.hash.slice(1)); } catch (e) { return; }
    if (!h) return;
    var isEn = /^en-/.test(h), base = h.replace(/^en-/, '');
    if (!force && (lang === 'en') === isEn) return;          // der Browser springt selbst richtig
    var el = document.getElementById(lang === 'en' ? 'en-' + base : base) || document.getElementById(h);
    if (el && el.scrollIntoView) { var sb = root.style.scrollBehavior; root.style.scrollBehavior = 'auto'; el.scrollIntoView(); root.style.scrollBehavior = sb; }
  }
  function apply(l, fromUser) {
    lang = l; if (fromUser) explicit = true;
    root.setAttribute('data-lang', l); root.setAttribute('lang', l);
    var t = body.getAttribute('data-title-' + l), d = body.getAttribute('data-desc-' + l);
    if (t) document.title = t;
    var md = document.querySelector('meta[name="description"]'); if (md && d) md.setAttribute('content', d);
    var bs = document.querySelectorAll('.lang button');
    for (var i = 0; i < bs.length; i++) bs[i].setAttribute('aria-pressed', bs[i].getAttribute('data-set') === l ? 'true' : 'false');
    decorate(); mails();
    if (fromUser && window.history && history.replaceState) {
      var u = location.pathname + '?lang=' + l + location.hash; try { history.replaceState(null, '', u); } catch (e) {}
    }
  }
  apply(lang, false);
  (function () {
    var bs = document.querySelectorAll('.lang button');
    for (var i = 0; i < bs.length; i++) bs[i].addEventListener('click', function () { apply(this.getAttribute('data-set'), true); jump(true); });
  })();
  window.addEventListener('load', function () { jump(true); if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { jump(true); }); });
  window.addEventListener('hashchange', function () { jump(false); });

  /* ---------- Kopfleiste wird beim Scrollen fest ---------- */
  var nav = document.querySelector('.nav');
  function onScroll() { if (nav) nav.classList.toggle('solid', (window.scrollY || root.scrollTop) > 24); }
  window.addEventListener('scroll', onScroll, { passive: true }); onScroll();

  /* ---------- Auftritt beim Scrollen + Zahlen hochzählen ---------- */
  var rv = document.querySelectorAll('.rv, .hero-in');
  /* Handy: Der Textblock unter der Tor-Reise wird erst hier versteckt (Klasse 'pre') und blendet beim Scrollen ein. Ohne dieses Skript bleibt er einfach sichtbar. */
  var heroIn = document.querySelector('.hero-in');
  if (heroIn && !reduce && 'IntersectionObserver' in window) heroIn.classList.add('pre');
  function countUp(el) {
    var n = parseInt(el.getAttribute('data-n'), 10); if (!n || reduce) { el.textContent = n || el.textContent; return; }
    var t0 = null;
    function step(ts) { if (t0 === null) t0 = ts; var p = Math.min(1, (ts - t0) / 1100), e = 1 - Math.pow(1 - p, 3); el.textContent = Math.round(n * e); if (p < 1) requestAnimationFrame(step); }
    requestAnimationFrame(step);
  }
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        e.target.classList.add('in'); io.unobserve(e.target);
        var cs = e.target.querySelectorAll('[data-n]'); for (var i = 0; i < cs.length; i++) countUp(cs[i]);
        if (e.target.hasAttribute('data-n')) countUp(e.target);
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
    for (var i = 0; i < rv.length; i++) io.observe(rv[i]);
  } else {
    for (var j = 0; j < rv.length; j++) rv[j].classList.add('in');
  }
})();
