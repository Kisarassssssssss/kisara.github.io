/* global hexo */
'use strict';

const { readFileSync, readdirSync } = require('node:fs');
const { createHash } = require('node:crypto');
const { join } = require('node:path');
const { parseHTML } = require('linkedom');

// Keep the original paths available to health checks. A content change gives
// readers a fresh URL even while an older stylesheet remains in the CDN.
const revisions = new Map();
hexo.extend.helper.register('site_asset', function (path) {
  if (!revisions.has(path)) {
    const data = readFileSync(join(hexo.source_dir, path));
    revisions.set(path, createHash('sha256').update(data).digest('hex').slice(0, 12));
  }
  return this.url_for(path) + '?v=' + revisions.get(path);
});

// Register only our templates. Fluid still supplies metadata, search generation,
// time estimates, MathJax and Giscus, even after a clean npm install.
hexo.extend.filter.register('before_generate', function () {
  revisions.clear();
  const directory = join(this.base_dir, 'themes/kisara');
  for (const file of readdirSync(directory)) {
    if (!file.endsWith('.ejs')) continue;
    const name = file === 'css.ejs' ? '_partials/css.ejs' : file;
    this.theme.setView(name, readFileSync(join(directory, file), 'utf8'));
  }
});

// Decorative covers can be cached independently of the article list.
hexo.extend.generator.register('kisara-covers', function () {
  const view = this.theme.getView('illustration');
  return ['orbit', 'harmonics', 'field'].map((name, index) => ({
    path: 'img/' + name + '.svg',
    data: view.renderSync({ index, layout: false }).trim()
  }));
});

// Read the generated heading IDs verbatim. The original notes include an
// empty heading and some start at h3, so a fixed minimum level would miss them.
hexo.extend.helper.register('reading_sections', function (html) {
  const { document } = parseHTML('<article>' + html + '</article>');
  const headings = [...document.querySelectorAll('h1[id],h2[id],h3[id],h4[id]')]
    .filter(heading => heading.id && heading.textContent.trim());
  const mainLevel = Math.min(...headings.map(node => Number(node.localName.slice(1))));
  const depth = mainLevel === 1 && headings.filter(node => node.localName === 'h1').length === 1
    ? 2 : mainLevel;
  return headings
    .filter(node => Number(node.localName.slice(1)) <= depth + 1)
    .map(node => ({
      id: node.id,
      title: node.textContent.trim(),
      sub: Number(node.localName.slice(1)) > depth
    }));
});

hexo.extend.helper.register('reading_time', function (post) {
  return this.min2read(post, this.theme.post.meta.min2read);
});

// The Markdown series page is the only maintained list of topic groups.
hexo.extend.helper.register('learning_series', function () {
  const series = this.site.pages.findOne({ path: 'series/index.html' });
  if (!series) return [];
  const { document } = parseHTML('<article>' + series.content + '</article>');
  return [...document.querySelectorAll('h2[id]')].map(heading => ({
    title: heading.textContent.trim(),
    url: this.url_for(series.path.replace(/index\.html$/, '')) + '#' + encodeURIComponent(heading.id),
    count: heading.nextElementSibling?.querySelectorAll('li a').length || 0
  }));
});
