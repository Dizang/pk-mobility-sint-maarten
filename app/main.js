(() => {
  const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if (reduceMotion) return;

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

  function draw(now) {
    const progress = Math.min(1, (now - startedAt) / duration);
    const eased = 1 - Math.pow(1 - progress, 3);
    const fade = Math.sin(Math.PI * progress) * (1 - progress * 0.25);
    context.clearRect(0, 0, cssSize, cssSize);

    for (const ray of rays) {
      const inner = cssSize * (0.12 + eased * 0.08);
      const outer = inner + ray.length * eased;
      context.save();
      context.translate(center, center);
      context.rotate(ray.angle);
      context.globalAlpha = Math.max(0, fade * 0.9);
      context.strokeStyle = ray.color;
      context.lineWidth = ray.width;
      context.lineCap = 'round';
      context.beginPath();
      context.moveTo(inner, 0);
      context.lineTo(outer, 0);
      context.stroke();
      context.restore();
    }

    if (progress < 1) window.requestAnimationFrame(draw);
    else context.clearRect(0, 0, cssSize, cssSize);
  }

  window.requestAnimationFrame(draw);
})();
