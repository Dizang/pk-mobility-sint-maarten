/* P&K Mobility site motion: hero burst, always-on ambient field, section reveals, hero tilt.
   Content stays visible without JS, on init failure (html.fx-failed), and for reduced-motion
   visitors unless they explicitly opt in with the Background-motion control. */
(() => {
  const root = document.documentElement;
  const reduceQuery = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  root.classList.add('fx-ready');

  const store = {
    get() { try { return window.localStorage.getItem('pk-motion'); } catch (e) { return null; } },
    set(value) { try { window.localStorage.setItem('pk-motion', value); } catch (e) { /* private mode */ } }
  };

  /* Motion state. Reduced-motion visitors default to OFF but keep the control as an opt-in;
     everyone else defaults to ON unless they paused it. */
  function reducedNow() { return !!(reduceQuery && reduceQuery.matches); }
  function desiredPaused() {
    const stored = store.get();
    if (stored === 'on') return false;
    if (stored === 'paused') return true;
    return reducedNow();
  }
  function applyState() {
    const paused = desiredPaused();
    root.classList.toggle('fx-paused', paused);
    /* fx-static = no motion at all (instant reveals, no offsets). Only for reduced-motion
       visitors who have not opted in. */
    root.classList.toggle('fx-static', paused && reducedNow());
    root.classList.toggle('fx-motion-on', !paused && reducedNow());
    return paused;
  }

  const toggles = Array.from(document.querySelectorAll('[data-motion-toggle]'));
  function syncToggles() {
    const on = !root.classList.contains('fx-paused');
    toggles.forEach((btn) => {
      btn.setAttribute('aria-pressed', String(on));
      btn.title = on ? 'Pause background motion' : 'Play background motion';
      const icon = btn.querySelector('.motion-toggle-icon');
      if (icon) icon.textContent = on ? '⏸' : '▶';
      const label = btn.querySelector('.motion-toggle-label');
      if (label) label.textContent = on ? 'Pause' : 'Play';
    });
  }
  toggles.forEach((btn) => btn.addEventListener('click', () => {
    const nowPaused = !root.classList.contains('fx-paused');
    store.set(nowPaused ? 'paused' : 'on');
    applyState();
    syncToggles();
    if (!nowPaused) { startBurst(); startAmbient(); }
  }));
  const startPaused = applyState();
  syncToggles();
  /* Timed/ambient CSS animations only run once this script is alive and the control is wired:
     if the bundle is blocked or throws, the page stays static instead of animating un-pausably. */
  root.classList.add('fx-live');

  /* Follow a mid-session OS preference change while the visitor has not chosen yet. */
  if (reduceQuery && reduceQuery.addEventListener) {
    reduceQuery.addEventListener('change', () => {
      if (store.get() === null) { applyState(); syncToggles(); }
    });
  }

  /* ---- One-shot section reveals (never on the hero; once only, no replay).
     Checked directly on load and scroll (cheap: a dozen elements) so a reveal never
     depends on rAF or IntersectionObserver delivery timing in throttled tabs. ---- */
  const revealables = Array.from(document.querySelectorAll('[data-fx-reveal]'));
  let pending = revealables.slice();
  function revealInViewport() {
    pending = pending.filter((el) => {
      if (el.getBoundingClientRect().top < window.innerHeight) {
        el.classList.add('fx-in');
        return false;
      }
      return true;
    });
    if (!pending.length) {
      window.removeEventListener('scroll', revealInViewport);
      window.removeEventListener('resize', revealInViewport);
    }
  }
  window.addEventListener('scroll', revealInViewport, { passive: true });
  window.addEventListener('resize', revealInViewport, { passive: true });
  /* Occluded/background windows can skip scroll-event delivery entirely; poll briefly
     as a fallback so in-view content is never left hidden. */
  const revealTimer = window.setInterval(() => {
    revealInViewport();
    if (!pending.length) window.clearInterval(revealTimer);
  }, 250);
  revealInViewport();

  /* ---- Hero burst canvas: one short burst at load, then a gentle always-on ambient field ---- */
  const field = document.querySelector('[data-fx-motion="hero-burst"][data-fx-enter="native-burst"]');
  const canvas = field?.querySelector('.burst-canvas');
  const context = canvas?.getContext('2d', { alpha: true });
  if (!canvas || !context) return;

  const palette = getComputedStyle(document.documentElement);
  const colors = [
    palette.getPropertyValue('--sand').trim(),
    palette.getPropertyValue('--coral').trim(),
    palette.getPropertyValue('--mist').trim()
  ];
  const startedAt = performance.now();
  const duration = 760;
  let cssSize = 0;
  let center = 0;
  let rays = [];

  /* Size the backing store from the CSS box and the real DPR so a rotation or viewport change
     never leaves a stretched bitmap behind. */
  function setupCanvas() {
    const box = canvas.getBoundingClientRect();
    const size = Math.min(box.width, box.height);
    if (!size) return false;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(size * dpr);
    canvas.height = Math.round(size * dpr);
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    cssSize = size;
    center = size / 2;
    rays = Array.from({ length: 20 }, (_, index) => ({
      angle: (Math.PI * 2 * index) / 20 + (index % 2 ? 0.035 : -0.035),
      length: size * (index % 4 === 0 ? 0.27 : 0.2),
      width: index % 4 === 0 ? 2.2 : 1.25,
      color: colors[index % colors.length]
    }));
    return true;
  }
  if (!setupCanvas()) return;

  let resizeTimer = 0;
  window.addEventListener('resize', () => {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      if (setupCanvas() && !root.classList.contains('fx-paused')) startAmbient();
    }, 180);
  }, { passive: true });

  function drawRays(spin, alphaScale, innerBase, lengthScale) {
    for (const ray of rays) {
      const inner = cssSize * (innerBase + Math.sin(spin + ray.angle) * 0.006);
      const outer = inner + ray.length * lengthScale;
      context.save();
      context.translate(center, center);
      context.rotate(ray.angle + spin);
      context.globalAlpha = Math.max(0, alphaScale);
      context.strokeStyle = ray.color;
      context.lineWidth = ray.width;
      context.lineCap = 'round';
      context.beginPath();
      context.moveTo(inner, 0);
      context.lineTo(outer, 0);
      context.stroke();
      context.restore();
    }
  }

  function draw(now) {
    if (root.classList.contains('fx-paused')) return;
    const progress = Math.min(1, (now - startedAt) / duration);
    const eased = 1 - Math.pow(1 - progress, 3);
    const fade = Math.sin(Math.PI * progress) * (1 - progress * 0.25);
    context.clearRect(0, 0, cssSize, cssSize);
    drawRays(progress * 0.35, fade * 0.9, 0.12 + eased * 0.08, eased);
    if (progress < 1) window.requestAnimationFrame(draw);
    else { context.clearRect(0, 0, cssSize, cssSize); startAmbient(); }
  }

  let burstStarted = false;
  function startBurst() {
    if (burstStarted) return;
    burstStarted = true;
    window.requestAnimationFrame(draw);
  }

  /* Gentle always-on ambient field (no scroll needed). Paused by the Background-motion control
     and while the tab is hidden; never started for reduced-motion visitors who did not opt in. */
  function motionPaused() {
    return root.classList.contains('fx-paused') || document.hidden;
  }
  let ambientRunning = false;
  let lastDraw = 0;
  function ambient(now) {
    ambientRunning = false;
    if (motionPaused() || !cssSize) return;
    /* ~30 fps is plenty for a background field and halves the mobile battery cost. */
    if (now - lastDraw < 32) { ambientRunning = true; window.requestAnimationFrame(ambient); return; }
    lastDraw = now;
    context.clearRect(0, 0, cssSize, cssSize);
    const seconds = (now - startedAt) / 1000;
    const breathe = 0.16 + Math.sin(seconds * 0.9) * 0.05;
    drawRays(seconds * 0.12, breathe, 0.2, 0.82);
    ambientRunning = true;
    window.requestAnimationFrame(ambient);
  }
  function startAmbient() {
    if (ambientRunning || motionPaused() || !cssSize) return;
    window.requestAnimationFrame(ambient);
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) startAmbient(); });
  if (!startPaused) startBurst();

  /* ---- Subtle hero-art tilt on fine pointers (springs back on leave) ---- */
  const finePointer = window.matchMedia?.('(pointer: fine)')?.matches;
  if (finePointer) {
    field.style.transition = 'transform 480ms var(--ease-out)';
    field.addEventListener('pointermove', (event) => {
      const box = field.getBoundingClientRect();
      const x = (event.clientX - box.left) / box.width - 0.5;
      const y = (event.clientY - box.top) / box.height - 0.5;
      field.style.transform = `perspective(900px) rotateX(${(-y * 5).toFixed(2)}deg) rotateY(${(x * 5).toFixed(2)}deg)`;
    });
    field.addEventListener('pointerleave', () => {
      field.style.transform = '';
    });
  }
})();
