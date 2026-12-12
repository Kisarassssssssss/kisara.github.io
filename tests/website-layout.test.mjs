import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import test from 'node:test';
import { parseHTML } from 'linkedom';

test('Hexo renders paginated notes, original heading anchors, series and versioned assets', t => {
  const root = mkdtempSync(join(tmpdir(), 'kisara-layout-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  symlinkSync(resolve('node_modules'), join(root, 'node_modules'), 'dir');
  for (const item of ['_config.yml', '_config.fluid.yml', 'package.json', 'scripts', 'themes/kisara', 'source/css', 'source/js']) {
    cpSync(resolve(item), join(root, item), { recursive: true });
  }
  const write = (path, data) => {
    mkdirSync(join(root, 'source', path, '..'), { recursive: true });
    writeFileSync(join(root, 'source', path), data);
  };
  write('series/index.md', '---\ntitle: 学习导航\n---\n## 物理\n\n- [运动](/2026/01/11/note-11/)');
  for (let day = 1; day <= 11; day++) {
    const date = '2026-01-' + String(day).padStart(2, '0');
    const body = day === 11 ? '### 运动\n\n$y=x$\n\n### 运动\n\n第二节' : '短文';
    write('_posts/note-' + day + '.md',
      ['---', 'title: 笔记 ' + day, 'date: ' + date, 'math: ' + (day === 11), '---', body].join('\n'));
  }
  execFileSync(process.execPath, ['node_modules/hexo/bin/hexo', 'generate'], {
    cwd: root, env: { ...process.env, TZ: 'Asia/Shanghai' }
  });
  const read = path => readFileSync(join(root, 'public', path), 'utf8');
  const page = path => parseHTML(read(join(path, 'index.html'))).document;
  const home = page('/');
  const next = page('/page/2/');
  const series = page('/series/');
  const note = page('/2026/01/11/note-11/');
  const short = page('/2026/01/01/note-1/');
  assert.equal(home.querySelectorAll('.feature').length, 3);
  assert.equal(home.querySelectorAll('.note-row').length, 7);
  assert.equal(next.querySelectorAll('.note-row').length, 1);
  assert.ok(next.querySelector('a[href="/2026/01/01/note-1/"]'));
  assert.equal(next.querySelector('[data-wave]'), null);
  const group = home.querySelector('.topic-list a');
  assert.equal(group.querySelector('small').textContent.trim(), '1 篇');
  assert.equal(decodeURIComponent(group.getAttribute('href')), '/series/#' + series.querySelector('h2').id);
  const anchors = [...note.querySelectorAll('[data-contents] a')].map(a => decodeURIComponent(a.getAttribute('href')));
  assert.equal(new Set(anchors).size, 2);
  assert.deepEqual(anchors, [...note.querySelectorAll('.markdown-body h3')].map(h => '#' + h.id));
  assert.ok(note.querySelector('[data-reading-progress]'));
  assert.equal(short.querySelector('[data-contents]'), null);
  for (const asset of ['/css/custom.css', '/js/site.js', '/js/waves.js', '/js/reading.js']) {
    const version = createHash('sha256').update(read(asset)).digest('hex').slice(0, 12);
    assert.ok(note.querySelector('[href="' + asset + '?v=' + version + '"], [src="' + asset + '?v=' + version + '"]'), asset);
  }
});
