// Each row is a strand of a sheet, projected through a series of folds.
// The same surface is drawn once for still mode and animated for motion mode.
(() => {
  const scene = document.querySelector('[data-wave]');
  if (!scene) return;
  const canvas = scene.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const compact = scene.classList.contains('wave-small');
  const toggle = document.querySelector('[data-wave-toggle]');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const contrast = matchMedia('(forced-colors: active)');
  const pointer = { x: 0, y: 0, targetX: 0, targetY: 0, power: 0, active: false };
  const tau = Math.PI * 2;
  const clamp = value => Math.min(1, Math.max(0, value));
  const { sin, cos } = Math;
  let width, height, scale, columns, rows, dust, landscape;
  let time = 0, position = 0, last = 0, frame = 0;
  let visible = true, paused = false;

  function resize() {
    width = scene.clientWidth;
    height = scene.clientHeight;
    if (!width || !height) return;
    scale = Math.min(devicePixelRatio || 1, 2, Math.sqrt(4e6 / (width * height)));
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    landscape = clamp((width / height - .7) / 1.4);
    const spacing = compact ? 4.4 : 2.8 + .5 * landscape;
    // Even a narrow portrait screen needs enough samples across a crest.
    columns = Math.min(640, Math.max(compact ? 70 : 142, Math.ceil(width / spacing)));
    rows = compact ? 30 : width < 700 ? 63 : 90;

    // A stable seed keeps the airy spray in place while scrolling or resizing.
    let seed = 1425;
    const random = () => {
      seed = Math.imul(1664525, seed) + 1013904223 >>> 0;
      return seed / 4294967296;
    };
    dust = Array.from({ length: Math.floor(width * (compact ? .22 : 1.85)) }, () => ({
      u: random(), z: random(), drift: random() * tau,
      spread: (random() + random() + random() - 1.5) * .59,
      size: .38 + random() ** 5 * 1.54
    }));
    redraw();
  }

  // Keep the centre and thickness independent. A travelling crest bunches
  // nearby strands while the rest of the sheet stays spread out.
  function surface(u, z, phase, scroll) {
    const bend = cos((u - .49) * 6.3 + .23 * sin(phase) + .54 * scroll);
    const sweep = (u - .5) * (7 + 2.4 * landscape) + 4.7 - phase + scroll * 2.7;
    const motion = .35 + .65 * landscape;
    const centre = .615 - .05 * landscape + (.105 + .086 * landscape) * bend
      + motion * (.046 * sin(9 * u + phase * .71) + .024 * cos(12.6 * u - phase)) - .097 * scroll;
    const breadth = .385 + .128 * landscape + .086 * sin(sweep + .4) - .063 * bend;
    // The maximum rate of change of the fold along z is below one. A
    // crest can become dense without reversing the order of two strands.
    const fold = .132 * sin(tau * z - sweep) + .031 * cos(4 * z + 7.2 * u + phase);
    return centre + breadth * (z - .5 + fold) * (compact ? .65 : 1);
  }

  function lift(x, y, radius) {
    const dx = (x - pointer.x) / radius;
    const dy = (y - pointer.y) / radius;
    const falloff = 1 - dx * dx - dy * dy;
    // Zero slope at the pointer, and zero slope and curvature at the rim.
    return falloff > 0 ? radius * .125 * pointer.power * falloff ** 3 : 0;
  }

  function paint() {
    if (!width || !height || contrast.matches) return;
    const dark = document.documentElement.dataset.userColorScheme === 'dark';
    const phase = compact ? position * .7 : time * .26;
    const scroll = position * (compact ? .36 : 1);
    const palette = dark ? ['#418cff', '#499eff', '#52ceff', '#aedfff']
      : ['#1249e8', '#0079ff', '#12b8ff', '#68ccff'];
    const radius = Math.min(270, Math.max(138, width * .16));
    const paper = compact ? .52 : 1;
    ctx.clearRect(0, 0, width, height);

    // Uniform cubic B-splines keep position, slope and curvature continuous.
    // Sample past both edges so the outer spans have the same neighbours.
    const steps = width < 700 ? 32 : 44;
    for (let row = 0; row < rows; row++) {
      const z = row / (rows - 1);
      const hue = clamp(.43 + .39 * cos(z * 5 + .45) + .12 * sin(z * 20));
      ctx.fillStyle = palette[Math.floor(hue * 3.99)];
      // The relative phase between rows stays bounded, even after a long
      // idle period. Otherwise the grid periodically aligns in vertical bars.
      const flow = (time * 3.6 + row * .29 + 1.2 * sin(phase + z * 8) + scroll * 12 + 2) % 1;
      const depth = .5 + .5 * cos(z * 5 - 3.65);
      const rim = sin(Math.PI * z);
      const size = (.56 + .59 * depth) * Math.min(.83 + .17 * landscape, width / (columns * 3.12));
      const round = size > .91;
      ctx.globalAlpha = (.34 + .47 * depth) * (.22 + .78 * Math.sqrt(rim)) * paper;
      if (round) ctx.beginPath();
      let prev = surface(-1 / steps, z, phase, scroll);
      let start = surface(0, z, phase, scroll);
      let end = surface(1 / steps, z, phase, scroll);
      for (let step = 1, column = 0; step <= steps; step++) {
        const next = surface((step + 1) / steps, z, phase, scroll);
        const origin = (prev + 4 * start + end) / 6;
        const slope = (end - prev) / 2;
        const quad = (prev - 2 * start + end) / 2;
        const cubic = (next - prev + 3 * (start - end)) / 6;
        for (; column + flow < step * columns / steps; column++) {
          const u = (column + flow) / columns;
          const t = u * steps - step + 1;
          const x = u * width;
          let y = (origin + t * (slope + t * (quad + t * cubic))) * height;
          if (pointer.power > .01 && Math.abs(x - pointer.x) < radius) {
            y -= lift(x, y, radius);
          }
          if (round) {
            ctx.moveTo(x + size, y);
            ctx.arc(x, y, size, 0, tau);
          } else {
            ctx.fillRect(x - size * .9, y - size * .9, size * 1.8, size * 1.8);
          }
        }
        prev = start;
        start = end;
        end = next;
      }
      if (round) ctx.fill();
    }

    ctx.fillStyle = dark ? '#93d7ff' : '#237aff';
    for (const mote of dust) {
      const y = surface(mote.u, mote.z, phase, scroll);
      const x = width * mote.u + 6 * sin(phase * 2 + mote.drift);
      let py = (y + mote.spread) * height + 7 * cos(phase + mote.drift);
      if (pointer.power > .01) py -= lift(x, py, radius) * .65;
      const distance = Math.abs(mote.u - .5);
      const clear = clamp(distance * 5 + (py / height - .52) * 4);
      ctx.globalAlpha = (.3 + .21 * sin(mote.drift + phase)) * clear * paper;
      ctx.beginPath();
      ctx.arc(x, py, mote.size, 0, tau);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (!scene.classList.contains('painted')) scene.classList.add('painted');
  }

  function running() {
    return !document.hidden && visible && !paused && !reduced.matches && !contrast.matches;
  }

  function animate(now) {
    frame = 0;
    if (!running()) return;
    const elapsed = Math.min(64, now - last);
    if (elapsed >= (width < 700 ? 32 : 16)) {
      time += elapsed / 1000;
      last = now;
      const ease = 1 - Math.exp(-elapsed / 110);
      const bounds = scene.getBoundingClientRect();
      position += (clamp(-bounds.top / height) - position) * ease;
      pointer.x += (pointer.targetX - bounds.left - pointer.x) * ease;
      pointer.y += (pointer.targetY - bounds.top - pointer.y) * ease;
      pointer.power += (Number(pointer.active) - pointer.power) * ease;
      paint();
    }
    frame = requestAnimationFrame(animate);
  }

  function redraw() {
    cancelAnimationFrame(frame);
    frame = 0;
    if (toggle) {
      toggle.hidden = reduced.matches || contrast.matches;
      toggle.classList.toggle('paused', paused);
      toggle.setAttribute('aria-label', paused ? '播放粒子动画' : '暂停粒子动画');
    }
    if (!visible || document.hidden || contrast.matches || !height) return;
    if (reduced.matches) position = pointer.power = 0;
    else if (compact) position = clamp(-scene.getBoundingClientRect().top / height);
    paint();
    if (!compact && running()) {
      last = performance.now();
      frame = requestAnimationFrame(animate);
    }
  }

  toggle?.addEventListener('click', () => {
    paused = !paused;
    redraw();
  });
  if (compact) {
    // Reading pages only move with the reader. Never idle-animate the header.
    window.addEventListener('scroll', () => {
      if (!running() || frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        if (!running()) return;
        position = clamp(-scene.getBoundingClientRect().top / height);
        paint();
      });
    }, { passive: true });
  } else {
    scene.parentElement.addEventListener('pointermove', event => {
      if (event.pointerType === 'touch' || !running()) return;
      pointer.targetX = event.clientX;
      pointer.targetY = event.clientY;
      if (pointer.power < .01) {
        const bounds = scene.getBoundingClientRect();
        pointer.x = pointer.targetX - bounds.left;
        pointer.y = pointer.targetY - bounds.top;
      }
      pointer.active = true;
    });
    scene.parentElement.addEventListener('pointerleave', () => { pointer.active = false; });
  }
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    redraw();
  }).observe(scene);
  new ResizeObserver(resize).observe(scene);
  new MutationObserver(redraw).observe(document.documentElement, {
    attributes: true, attributeFilter: ['data-user-color-scheme']
  });
  reduced.addEventListener('change', redraw);
  contrast.addEventListener('change', redraw);
  document.addEventListener('visibilitychange', redraw);
})();
