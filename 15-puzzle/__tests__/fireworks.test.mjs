import assert from 'node:assert/strict';
import test from 'node:test';
import { tileColors } from '../index/configs.js';
import Fireworks from '../index/puzzle/fireworks.js';

test('Palm leaves a fading trail and sheds sparks as the stars fall', (t) => {
  let now = 0;
  t.mock.method(performance, 'now', () => now);
  t.mock.method(Math, 'random', () => 0.5);
  const colors = new Set();
  const ctx = {
    scale() {},
    translate() {},
    fillRect() {
      assert.fail('the effect must not shade the board');
    },
    beginPath() {},
    moveTo() {},
    lineTo() {},
    save() {},
    restore() {},
    drawImage() {
      assert.equal(this.globalCompositeOperation, 'screen');
    },
    stroke() {
      colors.add(this.strokeStyle);
    },
  };
  const trails = {
    ...ctx,
    fillRect() {},
    createRadialGradient: () => ({ addColorStop() {} }),
    stroke() {},
  };
  const fade = t.mock.method(trails, 'fillRect');
  const draw = t.mock.method(ctx, 'drawImage');
  globalThis.document = { createElement: () => ({ getContext: () => trails }) };
  t.after(() => delete globalThis.document);

  const effect = new Fireworks({ ctx });
  effect.render();
  assert.equal(draw.mock.callCount(), 0);
  effect.play();
  now = 17;
  effect.render();
  assert.deepEqual(colors, new Set(tileColors.slice(0, 3)));
  const { stars, sparks } = effect.burst;
  assert.equal(ctx.globalAlpha, 1);
  const rising = stars.find((star) => star.speedY < -2);
  const initialSpeed = Math.abs(rising.speedX);
  const initialSparks = sparks.length;
  assert.ok(initialSparks > 0);
  for (now = 34; now <= 1800; now += 17) effect.render();
  assert.ok(rising.speedY > 0);
  assert.ok(Math.abs(rising.speedX) < initialSpeed);
  assert.ok(sparks.length > initialSparks);
  assert.equal(fade.mock.callCount(), draw.mock.callCount() + 1); // Initial flash
  assert.equal(trails.fillStyle, 'rgba(0, 0, 0, 0.0025)');
  for (; now <= 2600; now += 17) effect.render();
  assert.equal(stars.length, 0);
  assert.ok(sparks.length > 0);
  let opacity = ctx.globalAlpha;
  for (; now < 6400; now += 17) {
    effect.render();
    if (now <= 4000) assert.ok(ctx.globalAlpha > 0.5);
    assert.ok(ctx.globalAlpha <= opacity);
    assert.ok(opacity - ctx.globalAlpha < 0.01);
    opacity = ctx.globalAlpha;
  }
  assert.ok(opacity < 0.001);
  effect.render();
  assert.equal(effect.burst, null);
});

test('cancelling before the first frame needs no canvas', () => {
  const effect = new Fireworks({});
  effect.play();
  effect.clear();
  effect.render();
  assert.equal(effect.burst, null);
});

test('a missing trail context leaves the game canvas untouched', (t) => {
  globalThis.document = { createElement: () => ({ getContext: () => null }) };
  t.after(() => delete globalThis.document);
  const effect = new Fireworks({});
  effect.play();
  effect.render();
  assert.equal(effect.burst, null);
});
