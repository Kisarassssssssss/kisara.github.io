(() => {
  const body = document.querySelector('.markdown-body');
  const meter = document.querySelector('[data-reading-progress]');
  const contents = document.querySelector('.outline details');
  const desktop = matchMedia('(min-width: 1000px)');
  const sections = [...document.querySelectorAll('[data-contents] a')].map(link => ({
    link, heading: document.getElementById(decodeURIComponent(link.hash.slice(1)))
  })).filter(item => item.heading);
  let current;
  let pending = false;

  function syncContents() {
    if (contents) contents.open = desktop.matches;
  }

  function update() {
    pending = false;
    const rect = body.getBoundingClientRect();
    const end = Math.max(1, rect.bottom + window.scrollY - innerHeight);
    meter.style.transform = 'scaleX(' + Math.min(1, Math.max(0, window.scrollY / end)) + ')';
    const active = sections.findLast(section => section.heading.getBoundingClientRect().top <= 124) || sections[0];
    if (active === current) return;
    current?.link.removeAttribute('aria-current');
    current = active;
    if (!current) return;
    current.link.setAttribute('aria-current', 'location');
    if (contents.open && desktop.matches) {
      const nav = current.link.parentElement;
      const top = current.link.offsetTop;
      if (top < nav.scrollTop || top + current.link.offsetHeight > nav.scrollTop + nav.clientHeight) {
        nav.scrollTop = top - nav.clientHeight / 3;
      }
    }
  }

  function schedule() {
    if (!pending) requestAnimationFrame(update);
    pending = true;
  }
  syncContents();
  desktop.addEventListener('change', syncContents);
  contents?.addEventListener('click', event => {
    if (!desktop.matches && event.target.closest('a')) contents.open = false;
  });
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule);
  // MathJax typesets asynchronously. Compare the formula to its available
  // box, not scrollWidth, which includes invisible assistive text.
  let mathFrame = 0;
  function fitMath() {
    mathFrame = 0;
    const sizes = [...body.querySelectorAll('mjx-container:not([display]) > mjx-math')].map(math => {
      const box = math.parentElement;
      return { box, wide: math.getBoundingClientRect().width > box.getBoundingClientRect().width + .5 };
    });
    for (const { box, wide } of sizes) box.classList.toggle('wide-math', wide);
  }
  function onLayout() {
    if (!mathFrame) mathFrame = requestAnimationFrame(fitMath);
    schedule();
  }
  new ResizeObserver(onLayout).observe(body);
  new MutationObserver(onLayout).observe(body, { childList: true, subtree: true });
  update();

  for (const block of body.querySelectorAll('pre')) {
    const code = block.querySelector('code');
    if (!code || !navigator.clipboard) continue;
    const button = document.createElement('button');
    button.className = 'copy-code';
    button.textContent = '复制代码';
    button.addEventListener('click', async () => {
      try {
        // Hexo separates highlighted lines with <br> elements.
        await navigator.clipboard.writeText(code.innerText);
        button.textContent = '已复制';
      } catch {
        button.textContent = '请手动复制';
      }
      setTimeout(() => { button.textContent = '复制代码'; }, 1800);
    });
    (block.closest('figure.highlight') || block).before(button);
  }

  for (const image of body.querySelectorAll('p > img, figure > img')) {
    if (image.closest('a,button')) continue;
    const description = image.title || image.alt;
    const zoom = document.createElement('button');
    zoom.className = 'zoom-image';
    zoom.setAttribute('aria-label', '放大图片 ' + description);
    zoom.setAttribute('aria-haspopup', 'dialog');
    image.before(zoom);
    zoom.append(image);
    if (description && !zoom.nextElementSibling?.matches('figcaption')) {
      const caption = document.createElement('span');
      caption.className = 'image-caption';
      caption.textContent = description;
      zoom.after(caption);
    }
    zoom.addEventListener('click', () => {
      const viewer = document.createElement('dialog');
      viewer.className = 'image-viewer';
      viewer.setAttribute('aria-label', description || '查看图片');
      const full = new Image();
      full.alt = image.alt;
      full.src = image.src;
      const close = document.createElement('button');
      close.textContent = '关闭';
      viewer.append(full, close);
      viewer.addEventListener('click', () => viewer.close());
      viewer.addEventListener('close', () => viewer.remove());
      document.body.append(viewer);
      viewer.showModal();
    });
  }
})();
