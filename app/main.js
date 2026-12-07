/* P&K Mobility — 2035 motion layer.
   Zero dependencies. Everything here is optional: with this file blocked the page is a
   complete, static, readable document (no [data-fx-reveal] is hidden without html.fx-live). */
(function () {
  'use strict';

  var root = document.documentElement;
  var reduceQuery = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  var STORE_KEY = 'pk-motion';

  /* ── preference store ─────────────────────────────────────────────────── */

  var store = {
    get: function () {
      try { return window.localStorage.getItem(STORE_KEY); } catch (e) { return null; }
    },
    set: function (value) {
      try { window.localStorage.setItem(STORE_KEY, value); } catch (e) { /* private mode */ }
    }
  };

  function reducedNow() { return !!(reduceQuery && reduceQuery.matches); }

  function desiredPaused() {
    var stored = store.get();
    if (stored === 'on') return false;
    if (stored === 'paused') return true;
    return reducedNow();
  }

  var toggles = Array.prototype.slice.call(document.querySelectorAll('[data-motion-toggle]'));
  var paused = desiredPaused();

  function applyState() {
    root.classList.toggle('fx-paused', paused);
    root.classList.toggle('fx-motion-on', !paused);
    toggles.forEach(function (btn) {
      btn.setAttribute('aria-pressed', String(!paused));
      var icon = btn.querySelector('.motion-toggle-icon');
      var label = btn.querySelector('.motion-toggle-label');
      if (icon) icon.textContent = paused ? '▶' : '⏸';
      if (label) label.textContent = paused ? 'Play' : 'Motion';
    });
    return paused;
  }

  applyState();

  toggles.forEach(function (btn) {
    btn.addEventListener('click', function () {
      paused = !paused;
      store.set(paused ? 'paused' : 'on');
      applyState();
      if (!paused) startAmbient();
    });
  });

  /* Timed CSS animation is gated on this class: the control above must be wired first. */
  root.classList.add('fx-live');
  root.classList.add('fx-ready');

  if (reduceQuery && reduceQuery.addEventListener) {
    reduceQuery.addEventListener('change', function (event) {
      if (store.get()) return; /* the visitor has already chosen */
      paused = event.matches;
      applyState();
      if (!paused) startAmbient();
    });
  }

  /* ── reveal engine ────────────────────────────────────────────────────── */

  var revealables = Array.prototype.slice.call(document.querySelectorAll('[data-fx-reveal]'));
  var pending = revealables.slice();

  function show(el) {
    el.classList.add('is-in');
    var i = pending.indexOf(el);
    if (i > -1) pending.splice(i, 1);
  }

  function revealInViewport() {
    if (!pending.length) return;
    var limit = window.innerHeight * 0.92;
    pending.slice().forEach(function (el) {
      var rect = el.getBoundingClientRect();
      /* Reveal anything at or above the fold line — including content the visitor has
         already scrolled past (fast jumps fire no IntersectionObserver callback). */
      if (rect.top < limit) show(el);
    });
  }

  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          show(entry.target);
          io.unobserve(entry.target);
        }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.01 });
    revealables.forEach(function (el) { io.observe(el); });
  }

  window.addEventListener('scroll', revealInViewport, { passive: true });
  window.addEventListener('resize', revealInViewport, { passive: true });
  revealInViewport();
  /* Tab-throttled browsers never fire IO or scroll here; poll briefly, then stop. */
  var poll = window.setInterval(function () {
    revealInViewport();
    if (!pending.length) window.clearInterval(poll);
  }, 250);
  window.setTimeout(function () { window.clearInterval(poll); revealInViewport(); }, 6000);

  /* ── scroll-driven layer: progress bar, route drawing, orb drift ───────── */

  var bar = document.querySelector('.scroll-progress-bar');
  var route = document.querySelector('.map-route');
  var map = document.querySelector('[data-fx-map]');
  var orb = document.querySelector('.orb');
  var ticking = false;

  function onScrollFrame() {
    ticking = false;
    var doc = document.documentElement;
    var max = doc.scrollHeight - window.innerHeight;
    var progress = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;

    if (bar) bar.style.transform = 'scaleX(' + progress.toFixed(4) + ')';

    if (map && route) {
      var rect = map.getBoundingClientRect();
      var span = window.innerHeight + rect.height;
      var local = Math.min(1, Math.max(0, (window.innerHeight - rect.top) / span));
      var eased = local * local * (3 - 2 * local);
      route.style.strokeDashoffset = (1 - eased).toFixed(4);
    }

  }

  function requestScrollFrame() {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(onScrollFrame);
  }

  window.addEventListener('scroll', requestScrollFrame, { passive: true });
  window.addEventListener('resize', requestScrollFrame, { passive: true });
  onScrollFrame();

  if (orb) {
    /* Registered here so the orb keeps a gentle float, tied to the same pause state. */
    var orbEl = orb;
    var floatStart = 0;
    var floatFrame = function (now) {
      if (!floatStart) floatStart = now;
      if (!motionPaused() && window.innerWidth > 700) {
        var t = (now - floatStart) / 1000;
        orbEl.style.translate = '0 ' + (Math.sin(t * 0.6) * 6).toFixed(2) + 'px';
      }
      window.requestAnimationFrame(floatFrame);
    };
    window.requestAnimationFrame(floatFrame);
  }

  /* ── pointer polish: card spotlight + tilt ────────────────────────────── */

  var tiltables = Array.prototype.slice.call(document.querySelectorAll('[data-fx-tilt]'));
  tiltables.forEach(function (card) {
    card.addEventListener('pointermove', function (event) {
      if (motionPaused() || window.innerWidth < 720 || event.pointerType === 'touch') return;
      var rect = card.getBoundingClientRect();
      var x = (event.clientX - rect.left) / rect.width;
      var y = (event.clientY - rect.top) / rect.height;
      card.style.setProperty('--mx', (x * 100).toFixed(1) + '%');
      card.style.setProperty('--my', (y * 100).toFixed(1) + '%');
      card.style.transform = 'perspective(800px) rotateY(' + ((x - 0.5) * 7).toFixed(2) + 'deg) rotateX(' + ((0.5 - y) * 7).toFixed(2) + 'deg) translateZ(0)';
    });
    card.addEventListener('pointerleave', function () {
      card.style.transform = '';
    });
  });

  /* ── orb particle field ───────────────────────────────────────────────── */

  var canvas = document.querySelector('.orb-canvas');
  var context = canvas && canvas.getContext('2d');
  var cssSize = 0;
  var dpr = 1;
  var dust = [];
  var ambientRunning = false;
  var lastDraw = 0;

  function motionPaused() { return paused || document.hidden; }

  function buildDust() {
    dust = [];
    var count = cssSize < 260 ? 46 : 74;
    for (var i = 0; i < count; i += 1) {
      var angle = Math.random() * Math.PI * 2;
      var radius = 0.34 + Math.random() * 0.12;
      dust.push({
        a: angle,
        r: radius,
        speed: (0.06 + Math.random() * 0.22) * (Math.random() < 0.5 ? -1 : 1),
        size: 0.7 + Math.random() * 1.5,
        hue: Math.random() < 0.5 ? '55, 230, 255' : (Math.random() < 0.6 ? '139, 108, 255' : '200, 255, 77'),
        alpha: 0.25 + Math.random() * 0.55
      });
    }
  }

  function setupCanvas() {
    if (!canvas || !context) return;
    var rect = canvas.getBoundingClientRect();
    cssSize = Math.round(rect.width || 0);
    if (!cssSize) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(cssSize * dpr);
    canvas.height = Math.round(cssSize * dpr);
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    buildDust();
  }

  function draw(now) {
    ambientRunning = false;
    if (!context || !cssSize) return;
    if (motionPaused()) return;
    if (now - lastDraw < 32) { scheduleAmbient(); return; }
    lastDraw = now;

    var t = now / 1000;
    var half = cssSize / 2;
    context.clearRect(0, 0, cssSize, cssSize);

    for (var i = 0; i < dust.length; i += 1) {
      var p = dust[i];
      var angle = p.a + t * p.speed * 0.35;
      var radius = p.r * cssSize;
      var x = half + Math.cos(angle) * radius;
      var y = half + Math.sin(angle) * radius * 0.86;
      var twinkle = 0.55 + 0.45 * Math.sin(t * (0.8 + p.speed) + p.a);
      context.beginPath();
      context.fillStyle = 'rgba(' + p.hue + ',' + (p.alpha * twinkle).toFixed(3) + ')';
      context.arc(x, y, p.size, 0, Math.PI * 2);
      context.fill();
    }

    context.strokeStyle = 'rgba(55, 230, 255, 0.14)';
    context.lineWidth = 1;
    context.beginPath();
    context.arc(half, half, cssSize * 0.46, t * 0.22, t * 0.22 + Math.PI * 1.35);
    context.stroke();

    scheduleAmbient();
  }

  function scheduleAmbient() {
    if (ambientRunning) return;
    ambientRunning = true;
    window.requestAnimationFrame(draw);
  }

  function startAmbient() {
    if (motionPaused() || !cssSize) return;
    scheduleAmbient();
  }

  if (canvas && context) {
    setupCanvas();
    startAmbient();

    var resizeTimer = 0;
    window.addEventListener('resize', function () {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(function () {
        setupCanvas();
        startAmbient();
      }, 180);
    }, { passive: true });

    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) startAmbient();
    });
  }
})();
