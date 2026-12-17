import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import test from 'node:test';
import {
  directions,
  getTilePosition,
  movementThreshold,
  puzzleStatusCodes,
  tileSize,
} from '../index/configs.js';

// Node cannot import the two browser modules from unpkg. The emitter passes
// the event name before its payload. Animation timing is tested in Chromium.
const modules = {
  'https://unpkg.com/event-based-framework/class/event-emitter.js': `
    import { EventEmitter } from 'node:events';
    export default class extends EventEmitter {
      emit(type, data) { return super.emit(type, type, data); }
    }`,
  'https://unpkg.com/event-based-framework/utils/bezier-easing.js':
    'export default () => (t) => t',
};
const hooks = registerHooks({
  resolve(specifier, context, next) {
    const source = modules[specifier];
    if (!source) return next(specifier, context);
    return {
      url: 'data:text/javascript,' + encodeURIComponent(source),
      shortCircuit: true,
    };
  },
});
const { default: Input } = await import('../index/input.js');
const { default: Puzzle } = await import('../index/puzzle.js');
hooks.deregister();

function game(t) {
  const panel = new EventTarget();
  panel.querySelector = () => null;
  const dialog = new EventTarget();
  dialog.open = false;
  dialog.showModal = () => (dialog.open = true);
  const submit = (value) => {
    dialog.dispatchEvent(
      Object.assign(new Event('submit'), { submitter: { value } }),
    );
    dialog.open = false;
  };
  const body = new EventTarget();
  globalThis.document = {
    body,
    querySelector(selector) {
      if (selector === '.score-container') return panel;
      if (selector === '.restart-dialog') return dialog;
      if (selector === 'dialog[open]') {
        return [panel, dialog].find((item) => item.open) ?? null;
      }
      return null;
    },
  };
  globalThis.window = new EventTarget();
  t.after(() => {
    delete globalThis.document;
    delete globalThis.window;
  });

  const canvas = {
    width: 800,
    height: 1200,
    style: {},
    setPointerCapture() {},
    getBoundingClientRect: () => ({
      left: 30,
      top: 60,
      width: 400,
      height: 600,
    }),
  };
  const input = new Input({ canvas });
  const puzzle = new Puzzle({ row: 4, col: 4, input });
  // Place the space two cells above the solved position.
  puzzle.move(directions.UP);
  puzzle.move(directions.UP);
  puzzle.puzzleStatus = puzzleStatusCodes.READY;
  const press = (key, options) => {
    const event = new Event('keydown', { cancelable: true });
    body.dispatchEvent(Object.assign(event, { key }, options));
    return event.defaultPrevented;
  };
  const pointer = (type, point, options) => {
    const event = new Event(type);
    Object.defineProperty(event, 'target', { value: canvas });
    body.dispatchEvent(
      Object.assign(event, {
        pointerId: 1,
        pointerType: 'mouse',
        isPrimary: true,
        button: 0,
        ...point,
        ...options,
      }),
    );
  };
  const click = (point, options) => {
    pointer('pointerdown', point, options);
    pointer('pointerup', point, options);
  };
  return { puzzle, press, pointer, click, dialog, submit };
}

function cell(rowIndex, colIndex) {
  const { x, y } = getTilePosition({ rowIndex, colIndex });
  return {
    clientX: 30 + (x + tileSize / 2) / 2,
    clientY: 60 + (y + tileSize / 2) / 2,
  };
}

test('arrows and WASD move the space once without changing touch coordinates', (t) => {
  const { puzzle, press } = game(t);
  const input = puzzle.input;
  input.resetPoint({ x: 50, y: 75 });
  press('ArrowRight');
  assert.equal(puzzle.timer.startingTime, null);
  assert.equal(puzzle.stepper.getSteps(), 0);
  for (const [key, row, col] of [
    ['ArrowUp', 0, 3],
    ['a', 0, 2],
    ['ArrowDown', 1, 2],
    ['d', 1, 3],
    ['ArrowLeft', 1, 2],
    ['W', 0, 2],
    ['ArrowRight', 0, 3],
    ['s', 1, 3],
  ]) {
    assert.equal(press(key), true);
    assert.equal(puzzle.findSpaceTile(), puzzle.tileList[row][col]);
  }
  assert.equal(puzzle.stepper.getSteps(), 8);
  assert.deepEqual([input.startPointX, input.startPointY], [50, 75]);
});

test('held keys, shortcuts and Scores cannot move or restart the board', (t) => {
  const { puzzle, press } = game(t);
  press('s');
  press('s', { repeat: true });
  press('r', { repeat: true });
  for (const flag of [
    'altKey',
    'ctrlKey',
    'metaKey',
    'shiftKey',
    'isComposing',
  ]) {
    assert.equal(press('r', { [flag]: true }), false);
  }
  assert.equal(press('Escape'), false);
  t.mock.method(puzzle.scores, 'open', () => (puzzle.scores.panel.open = true));
  press('h');
  assert.equal(puzzle.scores.panel.open, true);
  assert.equal(press('ArrowDown'), false);
  assert.equal(press('r'), false);
  assert.equal(puzzle.stepper.getSteps(), 1);
  assert.equal(puzzle.scores.history.attempts.length, 0);
});

test('only swipes require crossing the movement threshold', (t) => {
  const { puzzle, press } = game(t);
  const { input } = puzzle;
  press('a');
  input.resetPoint({ x: 100, y: 100 });
  input.pointY += movementThreshold;
  input.tryMove();
  assert.equal(puzzle.stepper.getSteps(), 1);
  input.pointY += 1;
  input.tryMove();
  input.end();
  press('d');
  assert.equal(puzzle.findSpaceTile(), puzzle.tileList[2][3]);
  assert.equal(puzzle.stepper.getSteps(), 3);
});

test('rapid moves finish once and R leaves the solved result intact', (t) => {
  const { puzzle, press } = game(t);
  const play = t.mock.method(puzzle.fireworks, 'play');
  press('s');
  assert.equal(play.mock.callCount(), 0);
  press('ArrowDown');
  press('ArrowLeft');
  assert.equal(play.mock.callCount(), 1);
  assert.equal(puzzle.puzzleStatus, puzzleStatusCodes.WINNING);
  assert.equal(puzzle.stepper.getSteps(), 2);
  press('r');
  assert.equal(puzzle.fireworks.burst, null);
  assert.equal(puzzle.puzzleStatus, puzzleStatusCodes.READY);
  const { attempts } = puzzle.scores.history;
  assert.equal(attempts.length, 1);
  assert.equal(attempts[0].dnf, false);
  assert.equal(attempts[0].steps, 2);
});

test('R and Scramble record a DNF only when Restart is confirmed', (t) => {
  const { puzzle, press, click, dialog, submit } = game(t);
  const play = t.mock.method(puzzle.fireworks, 'play');
  t.mock.method(Math, 'random', () => 0.3);
  let now = 1000;
  t.mock.method(performance, 'now', () => now);
  const { attempts } = puzzle.scores.history;
  press('s');
  press('r');
  assert.equal(dialog.open, true);
  assert.equal(attempts.length, 0);
  now += 750;
  submit('restart');
  // A second Enter can submit the form again before the button loses focus.
  submit('restart');
  assert.equal(attempts.length, 1);
  assert.equal(attempts[0].timeMs, 750);
  assert.equal(puzzle.puzzleStatus, puzzleStatusCodes.READY);
  press('r');
  assert.equal(dialog.open, false);
  press('s');
  click({ clientX: 130, clientY: 135 });
  assert.ok(dialog.open);
  assert.equal(attempts.length, 1);
  submit('restart');
  assert.equal(attempts.length, 2);
  assert.ok(attempts.every(({ dnf, steps }) => dnf && steps === 1));
  assert.equal(play.mock.callCount(), 0);
  assert.equal(puzzle.stepper.getSteps(), 0);
  assert.equal(puzzle.timer.startingTime, null);
});

test('cancelling keeps the attempt running and allows another Scramble request', (t) => {
  const { puzzle, press, click, dialog, submit } = game(t);
  let now = 1000;
  t.mock.method(performance, 'now', () => now);
  const scramble = { clientX: 130, clientY: 135, pointerType: 'touch' };
  press('s');
  click(scramble);
  assert.equal(dialog.open, true);
  const backdrop = new Event('mousedown', { cancelable: true });
  dialog.dispatchEvent(backdrop);
  assert.equal(backdrop.defaultPrevented, true);
  for (const key of ['s', 'r', 'h']) assert.equal(press(key), false);
  click(cell(3, 3));
  now += 500;
  puzzle.update();
  assert.equal(puzzle.timer.getTime(), 500);
  assert.equal(puzzle.stepper.getSteps(), 1);
  assert.equal(puzzle.findSpaceTile(), puzzle.tileList[2][3]);
  submit('cancel');
  click(scramble);
  assert.ok(dialog.open);
  submit('cancel');
  const { attempts } = puzzle.scores.history;
  assert.equal(attempts.length, 0);
  now += 250;
  press('s');
  assert.equal(attempts.length, 1);
  assert.equal(attempts[0].dnf, false);
  assert.equal(attempts[0].timeMs, 750);
  assert.equal(attempts[0].steps, 2);
});

test('R ends a held drag so it cannot resume after Cancel', (t) => {
  const { puzzle, press, pointer, submit } = game(t);
  const start = cell(1, 3);
  pointer('pointerdown', start);
  pointer('pointermove', cell(2, 3));
  press('r');
  assert.equal(puzzle.input.press, null);
  submit('cancel');
  pointer('pointermove', cell(3, 3));
  pointer('pointerup', cell(3, 3));
  assert.equal(puzzle.stepper.getSteps(), 1);
  assert.equal(puzzle.puzzleStatus, puzzleStatusCodes.STARTED);
});

test('clicks and taps move in line, count cells and stop on a solved board', (t) => {
  const { puzzle, click } = game(t);
  click(cell(1, 3));
  click(cell(0, 1));
  click(cell(1, 2.5));
  click(cell(1, 0), { button: 2 });
  assert.equal(puzzle.timer.startingTime, null);
  click(cell(1, 0));
  assert.equal(puzzle.findSpaceTile(), puzzle.tileList[1][0]);
  assert.equal(puzzle.stepper.getSteps(), 3);
  click(cell(1, 3), { pointerType: 'touch' });
  click(cell(3, 3));
  click(cell(3, 0));
  assert.equal(puzzle.puzzleStatus, puzzleStatusCodes.WINNING);
  assert.ok(puzzle.fireworks.burst);
  assert.equal(puzzle.scores.history.attempts.length, 1);
  assert.equal(puzzle.scores.history.attempts[0].steps, 8);
  assert.equal(puzzle.findSpaceTile(), puzzle.tileList[3][3]);
});

test('drags and taps use the same cells when the canvas resolution changes', (t) => {
  const { puzzle, pointer, click } = game(t);
  const { canvas } = puzzle.input;
  canvas.width = 1200;
  canvas.height = 1800;
  pointer('pointerdown', cell(1, 3));
  pointer('pointermove', cell(1, 1));
  pointer('pointerup', cell(1, 1));
  assert.equal(puzzle.findSpaceTile(), puzzle.tileList[1][1]);

  canvas.width = 400;
  canvas.height = 600;
  click(cell(1, 3), { pointerType: 'touch' });
  assert.equal(puzzle.findSpaceTile(), puzzle.tileList[1][3]);
  assert.equal(puzzle.stepper.getSteps(), 4);
});

test('the last drag settles before release and the result outlasts the fireworks', (t) => {
  const { puzzle, pointer } = game(t);
  let now = 1000;
  t.mock.method(Date.prototype, 'getTime', () => now);
  t.mock.method(performance, 'now', () => now);
  const start = cell(1, 3);
  const end = { ...start, clientY: start.clientY + 140 };
  pointer('pointerdown', start);
  pointer('pointermove', start, { clientY: start.clientY + 90 });
  now += 250;
  pointer('pointermove', end);
  assert.equal(puzzle.puzzleStatus, puzzleStatusCodes.WINNING);
  assert.notEqual(puzzle.findSpaceTile().deltaY, 0);
  const { attempts } = puzzle.scores.history;
  assert.equal(attempts[0].timeMs, 250);
  now += 150;
  puzzle.update();
  assert.equal(puzzle.findSpaceTile().deltaY, 0);
  assert.ok(puzzle.fireworks.burst);
  now += 6500;
  puzzle.fireworks.render();
  assert.equal(puzzle.fireworks.burst, null);
  pointer('pointerup', end);
  puzzle.update();
  assert.equal(puzzle.findSpaceTile(), puzzle.tileList[3][3]);
  assert.equal(puzzle.stepper.getSteps(), 2);
  assert.equal(puzzle.timer.getTime(), 250);
  assert.equal(attempts.length, 1);
});

test('the first pixel moves the space, but a click tolerates 6 CSS pixels', (t) => {
  const { puzzle, pointer } = game(t);
  const start = cell(1, 2);
  pointer('pointerdown', start);
  pointer('pointermove', start, { clientX: start.clientX - 1 });
  puzzle.update();
  assert.equal(puzzle.findSpaceTile().deltaX, -2);
  assert.equal(puzzle.stepper.getSteps(), 0);
  pointer('pointerup', start, { clientX: start.clientX - 6 });
  assert.equal(puzzle.stepper.getSteps(), 1);
});

test('moving back, releasing far away or cancelling cannot trigger a click', (t) => {
  const { puzzle, pointer } = game(t);
  const start = cell(1, 1);
  pointer('pointerdown', start);
  pointer('pointermove', start, { clientX: start.clientX + 7 });
  pointer('pointermove', start);
  pointer('pointerup', start);
  pointer('pointerdown', start);
  pointer('pointerup', start, { clientX: start.clientX + 7 });
  for (const type of ['pointercancel', 'lostpointercapture']) {
    pointer('pointerdown', start);
    pointer(type, start);
    pointer('pointerup', start);
  }
  assert.equal(puzzle.stepper.getSteps(), 0);
  assert.equal(puzzle.timer.startingTime, null);
});

// The half-scale canvas puts the grid at [50, 410) × [160, 520) in CSS pixels.
test('a drag starting outside any edge cannot move the board after entering', (t) => {
  const { puzzle, pointer } = game(t);
  const move = t.mock.method(puzzle, 'tryMove');
  for (const [clientX, clientY] of [
    [49, 300],
    [410, 300],
    [200, 159],
    [200, 520],
  ]) {
    pointer('pointerdown', { clientX, clientY });
    pointer('pointermove', cell(1, 2));
    pointer('pointermove', cell(1, 1));
    pointer('pointerup', cell(1, 1));
  }
  assert.equal(move.mock.callCount(), 0);
  assert.equal(puzzle.stepper.getSteps(), 0);
  assert.equal(puzzle.timer.startingTime, null);
});

test('crossing into a tile within the click tolerance cannot move it', (t) => {
  const { puzzle, pointer } = game(t);
  const { clientY } = cell(1, 0);
  pointer('pointerdown', { clientX: 49.5, clientY });
  pointer('pointerup', { clientX: 55.5, clientY });
  assert.equal(puzzle.stepper.getSteps(), 0);
  assert.equal(puzzle.timer.startingTime, null);
});

test('a drag from Scores and back does nothing, but a tap opens it', (t) => {
  const { puzzle, pointer, click } = game(t);
  const scores = { clientX: 320, clientY: 135, pointerType: 'touch' };
  const open = t.mock.method(puzzle.scores, 'open', () => {});
  pointer('pointerdown', scores);
  pointer('pointermove', scores, { clientY: 230 });
  pointer('pointermove', scores);
  pointer('pointerup', scores);
  assert.equal(open.mock.callCount(), 0);
  assert.equal(puzzle.stepper.getSteps(), 0);
  click(scores);
  assert.equal(open.mock.callCount(), 1);
});

test('drags from grid padding and gaps continue outside and back', (t) => {
  const { puzzle, pointer } = game(t);
  for (const start of [
    { clientX: 50, clientY: 160 },
    { clientX: 409, clientY: 519 },
    cell(1, 2.5),
  ]) {
    pointer('pointerdown', start);
    pointer('pointermove', start, { clientX: start.clientX - 90 });
    assert.equal(puzzle.findSpaceTile(), puzzle.tileList[1][2]);
    pointer('pointermove', start);
    pointer('pointerup', start);
    assert.equal(puzzle.findSpaceTile(), puzzle.tileList[1][3]);
  }
  assert.equal(puzzle.stepper.getSteps(), 6);
});

test('fast drags count every crossed cell without hit tests or layout reads on move', (t) => {
  const { puzzle, pointer } = game(t);
  const bounds = t.mock.method(puzzle.input.canvas, 'getBoundingClientRect');
  const hit = t.mock.method(puzzle, 'getTileMove');
  pointer('pointerdown', cell(1, 3));
  pointer('pointermove', cell(1, 0), { pointerId: 2 });
  assert.equal(puzzle.stepper.getSteps(), 0);
  pointer('pointermove', cell(1, 0));
  assert.equal(puzzle.stepper.getSteps(), 3);
  pointer('pointermove', cell(1, 3));
  assert.equal(hit.mock.callCount(), 0);
  pointer('pointerup', cell(1, 3));
  assert.equal(bounds.mock.callCount(), 1);
  assert.equal(puzzle.stepper.getSteps(), 6);
});

test('a fast drag stops at the board edge and responds immediately on reversal', (t) => {
  const { puzzle, pointer } = game(t);
  pointer('pointerdown', cell(1, 3));
  pointer('pointermove', cell(1, 0), { clientX: -100 });
  const space = puzzle.findSpaceTile();
  assert.equal(space, puzzle.tileList[1][0]);
  assert.equal(space.deltaX, 0);
  pointer('pointermove', cell(1, 0), { clientX: -95 });
  assert.equal(space.deltaX, 10);
  pointer('pointerup', cell(1, 0), { clientX: -95 });
  assert.equal(puzzle.stepper.getSteps(), 3);
});

test('the cursor follows legal moves, including changes under a stationary mouse', (t) => {
  const { puzzle, press, pointer } = game(t);
  const { style } = puzzle.input.canvas;
  pointer('pointermove', cell(1, 2));
  assert.equal(style.cursor, 'pointer');
  press('ArrowLeft');
  assert.equal(style.cursor, '');
  press('ArrowRight');
  assert.equal(style.cursor, 'pointer');
  pointer('pointermove', cell(1, 2.5));
  assert.equal(style.cursor, '');
});
