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

  /* ---- One-shot section reveals (never on the hero; once only, no replay) ---- */
  const revealables = Array.from(document.querySelectorAll('[data-fx-reveal]'));
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add('fx-in');
          io.unobserve(entry.target);
        }
      }
    }, { rootMargin: '0px 0px -12% 0px' });
    revealables.forEach((el) => io.observe(el));
  } else {
    revealables.forEach((el) => el.classList.add('fx-in'));
  }

  /* ---- Hero burst canvas: one-time burst, then a slow ambient drift while the hero is on screen ---- */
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
  let burstDone = false;
  let heroVisible = true;
  let raf = 0;

  const heroObserver = 'IntersectionObserver' in window
    ? new IntersectionObserver((entries) => {
        heroVisible = entries[0]?.isIntersecting ?? true;
        if (heroVisible && burstDone && !raf) raf = window.requestAnimationFrame(ambient);
      }, { threshold: 0.05 })
    : null;
  heroObserver?.observe(field);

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
    if (progress < 1) {
      raf = window.requestAnimationFrame(draw);
    } else {
      burstDone = true;
      raf = 0;
      window.requestAnimationFrame(ambient);
    }
  }

  function ambient(now) {
    raf = 0;
    if (!heroVisible) return;
    context.clearRect(0, 0, cssSize, cssSize);
    const spin = ((now - startedAt) / 1000) * 0.12;
    const breathe = 0.16 + Math.sin(((now - startedAt) / 1000) * 0.9) * 0.05;
    drawRays(spin, breathe, 0.2, 0.82);
    raf = window.requestAnimationFrame(ambient);
  }

  window.requestAnimationFrame(draw);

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
