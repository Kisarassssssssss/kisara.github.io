(() => {
  const header = document.querySelector('.site-header');
  const menu = document.getElementById('site-menu');
  const trigger = header.querySelector('.menu-toggle');
  const panel = document.querySelector('.search-panel');
  const field = panel.querySelector('input');
  const list = panel.querySelector('.search-results');
  const status = panel.querySelector('[role=status]');
  let posts;
  let loading;

  function setMenu(open) {
    header.classList.toggle('menu-open', open);
    trigger.setAttribute('aria-expanded', String(open));
  }

  function updateHeader() {
    header.classList.toggle('scrolled', window.scrollY > 12);
  }
  updateHeader();
  window.addEventListener('scroll', updateHeader, { passive: true });
  trigger.addEventListener('click', () => {
    const open = !header.classList.contains('menu-open');
    setMenu(open);
    if (open) menu.querySelector('a')?.focus({ preventScroll: true });
  });
  document.addEventListener('click', event => {
    if (!header.contains(event.target) || menu.contains(event.target)) setMenu(false);
  });
  header.addEventListener('focusout', event => {
    if (event.relatedTarget && !header.contains(event.relatedTarget)) setMenu(false);
  });
  matchMedia('(max-width: 740px)').addEventListener('change', () => setMenu(false));

  async function readIndex() {
    const response = await fetch(panel.dataset.index);
    if (!response.ok) throw new Error('Index unavailable');
    const doc = new DOMParser().parseFromString(await response.text(), 'application/xml');
    if (!doc.querySelector('search')) throw new Error('Invalid index');
    return Array.from(doc.querySelectorAll('entry'), entry => {
      const title = entry.querySelector('title').textContent;
      const url = entry.querySelector('url').textContent;
      const tags = Array.from(entry.querySelectorAll('tag'), node => node.textContent);
      const content = entry.querySelector('content')?.textContent || '';
      const template = document.createElement('template');
      template.innerHTML = content;
      for (const block of template.content.querySelectorAll('h1,h2,h3,h4,li,p,td,th')) block.after(' ');
      const body = template.content.textContent.replace(/\s+/g, ' ').trim();
      // Keep the original formulae searchable while displaying readable text.
      const preview = body.replace(/\$\$.*?\$\$|\$[^$]+\$/g, '…').replace(/\*{2}/g, '');
      return { title, url, preview, text: [title, ...tags, body].join(' ').toLowerCase() };
    });
  }

  function showResults() {
    if (!posts) return;
    const query = field.value.trim().toLowerCase();
    const words = query.split(/\s+/);
    const matches = query ? posts.filter(post => words.every(word => post.text.includes(word))) : posts.slice(0, 4);
    if (query) {
      const inTitle = post => Number(post.title.toLowerCase().includes(query));
      matches.sort((a, b) => inTitle(b) - inTitle(a));
    }
    status.textContent = !query ? '最近文章' : matches.length ? '找到 ' + matches.length + ' 篇文章' : '没有找到相关文章，试试其他关键词。';
    list.replaceChildren();
    list.scrollTop = 0;
    for (const post of matches) {
      const link = document.createElement('a');
      link.href = post.url;
      const title = document.createElement('strong');
      title.textContent = post.title;
      const snippet = document.createElement('span');
      const match = post.preview.toLowerCase().indexOf(words[0]);
      const start = Math.max(0, match - 10);
      snippet.textContent = (start ? '…' : '') + post.preview.slice(start, start + 82) +
        (post.preview.length > start + 82 ? '…' : '');
      link.append(title, snippet);
      list.append(link);
    }
  }

  async function openSearch() {
    setMenu(false);
    panel.showModal();
    field.focus();
    field.select();
    if (!posts) {
      status.textContent = '正在加载文章…';
      try {
        loading ??= readIndex();
        posts = await loading;
      } catch {
        loading = null;
        status.textContent = '文章索引暂时不可用。请重新打开搜索，或从归档浏览。';
        return;
      }
    }
    showResults();
  }
  header.querySelector('[data-search-open]').addEventListener('click', openSearch);
  field.addEventListener('input', showResults);
  panel.addEventListener('keydown', event => {
    if (event.isComposing) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      panel.close();
    }
    if (event.target === field && event.key === 'Enter') list.querySelector('a')?.click();
    if (!['ArrowUp', 'ArrowDown'].includes(event.key)) return;
    const results = [field, ...list.querySelectorAll('a')];
    const index = results.indexOf(event.target);
    if (index < 0) return;
    event.preventDefault();
    results[index + (event.key === 'ArrowDown' ? 1 : -1)]?.focus();
  });
  panel.addEventListener('click', event => {
    if (event.target !== panel) return;
    const box = panel.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right ||
        event.clientY < box.top || event.clientY > box.bottom) panel.close();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && header.classList.contains('menu-open')) {
      setMenu(false);
      trigger.focus();
    }
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k' && !document.querySelector('dialog[open]')) {
      event.preventDefault();
      openSearch();
    }
  });
})();
