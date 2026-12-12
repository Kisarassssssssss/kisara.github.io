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
  const pointer = { x: 0, y: 0, power: 0, active: false };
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
    columns = Math.min(490, Math.ceil(width / (compact ? 4.4 : 3.35)));
    rows = compact ? 30 : width < 700 ? 49 : 72;

    // A stable seed keeps the airy spray in place while scrolling or resizing.
    let seed = 1425;
    const random = () => {
      seed = Math.imul(1664525, seed) + 1013904223 >>> 0;
      return seed / 4294967296;
    };
    dust = Array.from({ length: Math.floor(width * (compact ? .22 : 1.36)) }, () => ({
      u: random(), z: random(), drift: random() * tau,
      spread: (random() + random() + random() - 1.5) * .46,
      size: .38 + random() ** 5 * 1.54
    }));
    redraw();
  }

  // A bend at each side keeps a quiet, white space behind the wordmark.
  function surface(u, z, phase, scroll) {
    const turn = u * 7.6 + .32 * sin(phase) + scroll * 2.25;
    const depth = .5 + .5 * cos(turn - z * 6);
    const bend = cos((u - .47) * 6.45 + .6 * (z - .5) + .24 * sin(phase + z) + .55 * scroll);
    const twist = (z - .5) * (.1 + .29 * sin(9.4 * u + phase * .72 + scroll * 3.5));
    const crest = .076 * sin(12.8 * u - 1.9 * z + phase) + .056 * cos(turn + z * 3.6 - phase);
    // Flatten the projection on portrait screens without stretching the dots.
    const y = .66 - landscape * .065 + (.102 + landscape * .106) * bend
      + (twist + crest) * (.65 + .35 * landscape) - scroll * (.04 + .11 * depth);
    return { y, depth };
  }

  function paint() {
    if (!width || !height || contrast.matches) return;
    const dark = document.documentElement.dataset.userColorScheme === 'dark';
    const phase = compact ? position * .7 : time * .26;
    const scroll = position * (compact ? .36 : 1);
    const palette = dark ? ['#418cff', '#499eff', '#52ceff', '#aedfff']
      : ['#1249e8', '#0079ff', '#12b8ff', '#68ccff'];
    const radius = width < 700 ? 86 : 140;
    const paper = compact ? .52 : 1;
    ctx.clearRect(0, 0, width, height);

    // Interpolate between control points to keep trigonometry off the inner loop.
    const steps = width < 700 ? 32 : 46;
    for (let row = 0; row < rows; row++) {
      const z = row / (rows - 1);
      const hue = clamp(.36 + .37 * cos(z * 5 + .45) + .14 * sin(z * 20 + phase));
      ctx.fillStyle = palette[Math.floor(hue * 3.99)];
      const flow = ((time * (2.4 + z * 3.5) + row * .18 + scroll * 16) % 1);
      const opacity = (.38 + .44 * sin(z * Math.PI)) * (.84 + .16 * sin(row * 17.7));
      let a = surface(0, z, phase, scroll);
      for (let step = 1, column = 0; step <= steps; step++) {
        const b = surface(step / steps, z, phase, scroll);
        const depth = a.depth;
        const size = (.48 + depth * .72) * (width < 700 ? .89 : 1);
        const fade = clamp((1.015 - a.y) * 8);
        const round = size > .88;
        ctx.globalAlpha = opacity * (.5 + .5 * depth) * fade * paper;
        if (round) ctx.beginPath();
        for (; column + flow < step * columns / steps; column++) {
          const u = (column + flow) / columns;
          const blend = u * steps - step + 1;
          const x = u * width;
          let y = (a.y + (b.y - a.y) * blend) * height;
          if (pointer.power > .01 && Math.abs(x - pointer.x) < radius) {
            const distance = Math.hypot(x - pointer.x, y - pointer.y) / radius;
            if (distance < 1) y -= pointer.power * (1 - distance) ** 2 * 42 * (.3 + depth);
          }
          if (round) {
            ctx.moveTo(x + size, y);
            ctx.arc(x, y, size, 0, tau);
          } else {
            ctx.fillRect(x - size, y - size, size * 1.8, size * 1.8);
          }
        }
        if (round) ctx.fill();
        a = b;
      }
    }

    ctx.fillStyle = dark ? '#93d7ff' : '#237aff';
    for (const mote of dust) {
      const { y } = surface(mote.u, mote.z, phase, scroll);
      const x = width * mote.u + 6 * sin(phase * 2 + mote.drift);
      const py = (y + mote.spread) * height + 7 * cos(phase + mote.drift);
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
      position += (clamp(-scene.getBoundingClientRect().top / height) - position) * ease;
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
      const bounds = scene.getBoundingClientRect();
      pointer.x = event.clientX - bounds.left;
      pointer.y = event.clientY - bounds.top;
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
