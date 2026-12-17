import assert from 'node:assert/strict';
import test from 'node:test';
import Canvas from '../index/canvas.js';

test('the canvas fits the viewport while drawing in logical coordinates', (t) => {
  const ctx = { setTransform: t.mock.fn(), clearRect: t.mock.fn() };
  const canvas = { style: {}, getContext: () => ctx };
  globalThis.document = { querySelector: () => canvas };
  globalThis.window = {
    innerWidth: 1440,
    innerHeight: 900,
    devicePixelRatio: 2,
  };
  t.after(() => {
    delete globalThis.document;
    delete globalThis.window;
  });

  const view = new Canvas();
  const checkSize = (width, height) => {
    assert.deepEqual([canvas.width, canvas.height], [width, height]);
    assert.deepEqual(ctx.setTransform.mock.calls.at(-1).arguments, [
      width / 800,
      0,
      0,
      height / 1200,
      0,
      0,
    ]);
  };
  checkSize(1200, 1800);
  assert.deepEqual(canvas.style, {
    width: '600px',
    height: '900px',
    top: '0px',
    left: '420px',
  });
  view.clear();
  assert.equal(ctx.setTransform.mock.callCount(), 1);
  assert.deepEqual(ctx.clearRect.mock.calls[0].arguments, [0, 0, 800, 1200]);

  window.devicePixelRatio = 1;
  view.clear();
  checkSize(600, 900);

  Object.assign(window, {
    innerWidth: 390,
    innerHeight: 844,
    devicePixelRatio: 3,
  });
  view.updatePosition();
  checkSize(1170, 1755);
  assert.deepEqual(canvas.style, {
    width: '390px',
    height: '585px',
    top: '129.5px',
    left: '0px',
  });

  Object.assign(window, { innerWidth: 844, innerHeight: 390 });
  view.updatePosition();
  checkSize(780, 1170);
  window.devicePixelRatio = 1.25;
  view.clear();
  checkSize(325, 488);
});
