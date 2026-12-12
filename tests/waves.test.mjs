import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

const script = readFileSync(new URL('../source/js/waves.js', import.meta.url), 'utf8');

// Capture the actual particle centres. Each thread runs across the canvas
// left to right, while the floating dust never makes a full-width row.
function preview(width, height) {
  let rows, row, now = 0, scroll = 0, frame;
  const listeners = {};
  const events = { addEventListener(name, handler) { listeners[name] = handler; } };
  function point(x, y) {
    if (row.length && x < row[row.length - 1].x) row = [];
    if (!row.length) rows.push(row);
    row.push({ x, y });
  }
  const context = {
    clearRect() { rows = []; row = []; },
    setTransform() {}, beginPath() {}, moveTo() {}, fill() {},
    arc: point,
    fillRect(x, y, w, h) { point(x + w / 2, y + h / 2); }
  };
  const scene = {
    clientWidth: width, clientHeight: height, parentElement: events,
    classList: { contains: () => false, add() {} },
    querySelector: () => ({ getContext: () => context }),
    getBoundingClientRect: () => ({ top: -scroll * height, left: 0 })
  };
  runInNewContext(script, {
    Math, devicePixelRatio: 2, window: events, performance: { now: () => now },
    document: {
      ...events, documentElement: { dataset: { userColorScheme: 'dark' } },
      querySelector: selector => selector === '[data-wave]' ? scene : null
    },
    matchMedia: () => ({ matches: false, addEventListener() {} }),
    requestAnimationFrame(callback) { frame = callback; return 1; },
    cancelAnimationFrame() { frame = null; },
    MutationObserver: class { observe() {} },
    IntersectionObserver: class { observe() {} },
    ResizeObserver: class { constructor(callback) { this.observe = callback; } }
  });
  return {
    threads() { return rows.filter(r => r.length > width / 10); },
    hover(p) { listeners.pointermove({ clientX: p.x, clientY: p.y, pointerType: 'mouse' }); },
    advance(offset) {
      scroll = offset;
      for (let i = 0; i < 10; i++) {
        now += 48;
        frame(now);
      }
    }
  };
}

test('hover stays local and scroll changes the wider sheet', () => {
  const idle = preview(1440, 612);
  const active = preview(1440, 612);
  const sample = wave => wave.threads()[40];
  active.hover(sample(idle)[70]);
  idle.advance(0);
  active.advance(0);
  const near = sample(idle)[70].y - sample(active)[70].y;
  assert.ok(near > 5 && near < 36, 'gentle lift near the pointer');
  assert.equal(sample(idle)[330].y, sample(active)[330].y);
  active.advance(.45);
  idle.advance(0);
  assert.ok(Math.abs(sample(idle)[330].y - sample(active)[330].y) > 10);
});

function largestTurn(rows) {
  let max = 0;
  for (const row of rows) {
    let previous;
    for (let i = 1; i < row.length; i++) {
      const a = row[i - 1], b = row[i];
      const angle = Math.atan2(b.y - a.y, b.x - a.x);
      if (previous !== undefined) max = Math.max(max, Math.abs(angle - previous));
      previous = angle;
    }
  }
  return max * 180 / Math.PI;
}

// Measure the middle 92% of the strands in each column, excluding outliers.
function coverage(rows, height) {
  const spans = [];
  for (let i = 0; i < 40; i++) {
    const ys = rows.map(row => row[Math.floor((i + .5) * row.length / 40)].y).sort((a, b) => a - b);
    const bottom = Math.min(height, ys[Math.floor(ys.length * .96)]);
    const top = Math.max(0, ys[Math.floor(ys.length * .04)]);
    spans.push((bottom - top) / height);
  }
  return spans.reduce((a, b) => a + b, 0) / spans.length;
}

for (const [width, height] of [[1440, 612], [390, 523], [320, 523]]) {
  test('smooth particle paths under pointer and scroll at ' + width + 'px', () => {
    const wave = preview(width, height);
    const rows = wave.threads();
    assert.ok(rows.length >= 30);
    const strand = rows[Math.floor(rows.length * .58)];
    wave.hover(strand[Math.floor(strand.length * .16)]);
    for (const scroll of [0, .45, .15]) {
      wave.advance(scroll);
      const angle = largestTurn(wave.threads());
      assert.ok(angle < (width < 700 ? 10 : 5), 'sharp turn of ' + angle.toFixed(1) + ' degrees');
    }
  });

  test('wave spans a broad area at rest and during scroll at ' + width + 'px', () => {
    const wave = preview(width, height);
    for (const scroll of [0, .4]) {
      wave.advance(scroll);
      const span = coverage(wave.threads(), height);
      assert.ok(span > (width < 700 ? .26 : .34), 'coverage ' + (100 * span).toFixed(1) + '%');
    }
  });
}
