/* P&K Mobility site motion: hero canvas burst, ambient canvas drift, section reveals, hero tilt.
   Content stays visible without JS, on init failure (html.fx-failed), and under prefers-reduced-motion. */
(() => {
  const root = document.documentElement;
  const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if (reduceMotion) {
    root.classList.remove('js');
    root.classList.add('fx-static', 'fx-ready');
    return;
  }
  root.classList.add('fx-ready');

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

  /* ---- Hero burst canvas: one short burst at load, then the field is redrawn only while the
     reader scrolls (rotation follows scroll position) and stays still at rest, per WCAG 2.2.2. ---- */
  const field = document.querySelector('[data-fx-motion="hero-burst"][data-fx-enter="native-burst"]');
  const canvas = field?.querySelector('.burst-canvas');
  const context = canvas?.getContext('2d', { alpha: true });
  if (!canvas || !context) return;

  const rect = canvas.getBoundingClientRect();
  const cssSize = Math.min(rect.width, rect.height);
  if (!cssSize) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(cssSize * dpr);
  canvas.height = Math.round(cssSize * dpr);
  context.scale(dpr, dpr);

  const palette = getComputedStyle(document.documentElement);
  const colors = [
    palette.getPropertyValue('--sand').trim(),
    palette.getPropertyValue('--coral').trim(),
    palette.getPropertyValue('--mist').trim()
  ];
  const center = cssSize / 2;
  const rays = Array.from({ length: 20 }, (_, index) => ({
    angle: (Math.PI * 2 * index) / 20 + (index % 2 ? 0.035 : -0.035),
    length: cssSize * (index % 4 === 0 ? 0.27 : 0.2),
    width: index % 4 === 0 ? 2.2 : 1.25,
    color: colors[index % colors.length]
  }));
  const duration = 760;
  const startedAt = performance.now();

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
    const progress = Math.min(1, (now - startedAt) / duration);
    const eased = 1 - Math.pow(1 - progress, 3);
    const fade = Math.sin(Math.PI * progress) * (1 - progress * 0.25);
    context.clearRect(0, 0, cssSize, cssSize);
    drawRays(progress * 0.35, fade * 0.9, 0.12 + eased * 0.08, eased);
    if (progress < 1) window.requestAnimationFrame(draw);
    else context.clearRect(0, 0, cssSize, cssSize);
  }

  window.requestAnimationFrame(draw);

  /* Redraw the field from scroll position only — no clock loop; still when the reader is still. */
  let scrollRaf = 0;
  function drawFromScroll() {
    scrollRaf = 0;
    const doc = document.documentElement;
    const max = Math.max(1, doc.scrollHeight - window.innerHeight);
    const p = Math.min(1, Math.max(0, window.scrollY / max));
    context.clearRect(0, 0, cssSize, cssSize);
    drawRays(p * 2.6, 0.16 + 0.07 * Math.sin(p * 6.28318), 0.2, 0.82);
  }
  window.addEventListener('scroll', () => {
    if (!scrollRaf) scrollRaf = window.requestAnimationFrame(drawFromScroll);
  }, { passive: true });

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
