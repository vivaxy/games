import assert from 'node:assert/strict';
import test from 'node:test';
import { stepperLeft, stepperWidth, storageKeys } from '../index/configs.js';
import ScoreHistory, { DNF, getStatistics } from '../index/score-history.js';
import Stepper from '../index/puzzle/stepper.js';
import Timer from '../index/puzzle/timer.js';

function stats(...times) {
  const attempts = times.map((timeMs) => ({
    dnf: timeMs === DNF,
    timeMs: timeMs === DNF ? 777 : timeMs,
  }));
  return getStatistics(attempts);
}

test('missing results and DNF have distinct values, including a zero-time solve', () => {
  assert.deepEqual(stats().Single, { current: null, best: null });
  assert.deepEqual(stats(DNF).Single, { current: DNF, best: null });
  assert.deepEqual(stats(0, DNF).Single, { current: DNF, best: 0 });
  assert.deepEqual(stats(1, 2, 3, 4).Ao5, { current: null, best: null });
});

test('Ao5 rolls forward one attempt and keeps the fastest earlier average', () => {
  const first = [10000, 11000, 12000, 13000, 40000];
  assert.deepEqual(stats(...first).Ao5, { current: 12000, best: 12000 });
  assert.deepEqual(stats(...first, 80000).Ao5, {
    current: 21667,
    best: 12000,
  });
  assert.equal(stats(1000, 1000, 2000, 4000, 4000).Ao5.current, 2333);
});

test('one DNF fills the worst slot and a second invalidates the window', () => {
  assert.equal(stats(10000, 11000, 12000, 13000, DNF).Ao5.current, 12000);
  assert.deepEqual(stats(10000, 11000, 12000, DNF, DNF).Ao5, {
    current: DNF,
    best: null,
  });
  assert.deepEqual(stats(10000, 11000, 12000, 13000, DNF, DNF).Ao5, {
    current: DNF,
    best: 12000,
  });
  assert.deepEqual(stats(DNF, DNF, 1000, 2000, 3000, 4000).Ao5, {
    current: 3000,
    best: 3000,
  });
});

test('Ao12 trims one result on either end and rounds the remaining ten to milliseconds', () => {
  const first = Array.from({ length: 11 }, (_, index) => 1000 + index);
  assert.deepEqual(stats(...first).Ao12, { current: null, best: null });
  assert.deepEqual(stats(...first, 9000).Ao12, { current: 1006, best: 1006 });
  assert.deepEqual(stats(...first, 9000, 10000).Ao12, {
    current: 1805,
    best: 1006,
  });
  assert.equal(stats(...first, DNF).Ao12.current, 1006);
  assert.equal(stats(...first, DNF, DNF).Ao12.current, DNF);
});

test('the step count grows left while Steps stays at the right edge', () => {
  const draws = [];
  const stepper = new Stepper({
    ctx: {
      fillText(text, x, y) {
        draws.push({
          text,
          x,
          y,
          align: this.textAlign,
          size: parseFloat(this.font),
        });
      },
    },
  });
  for (const count of [0, 42, 128]) {
    stepper.steps = count;
    stepper.render();
  }
  const [number, label] = draws;
  assert.equal(number.align, 'right');
  assert.equal(label.align, 'right');
  assert.equal(label.text, 'Steps');
  assert.equal(label.x, stepperLeft + stepperWidth);
  assert.ok(number.x < label.x && number.size > label.size);
  assert.deepEqual(
    draws,
    ['0', '42', '128'].flatMap((text) => [{ ...number, text }, label]),
  );
});

test('stop samples the final move between frames and keeps that time until reset', (t) => {
  let now = 0;
  t.mock.method(performance, 'now', () => now);
  const timer = new Timer({});
  timer.start();
  now = 107.4;
  timer.update();
  assert.equal(timer.getTime(), 107);
  now = 119.75;
  timer.stop();
  now = 1000;
  timer.update();
  assert.equal(timer.getTime(), 119);
  timer.reset();
  assert.equal(timer.getTime(), 0);
});

function mockStorage(t) {
  const entries = new Map();
  const storage = {
    get length() {
      return entries.size;
    },
    key: (i) => [...entries.keys()][i],
    getItem: (key) => entries.get(key) ?? null,
    setItem: (key, value) => entries.set(key, value),
    removeItem: (key) => entries.delete(key),
  };
  globalThis.window = { localStorage: storage };
  t.after(() => {
    delete globalThis.window;
  });
  return { entries, storage };
}

test('independent writers reload in order and unsaved attempts survive storage errors in the tab', (t) => {
  const { entries, storage } = mockStorage(t);
  const first = new ScoreHistory();
  const second = new ScoreHistory();
  const attempt = { timeMs: 1000, steps: 3, endedAt: 100, dnf: false };
  first.add(attempt);
  first.add({ ...attempt, timeMs: 1001 });
  second.add({ ...attempt, endedAt: 101, dnf: true });
  assert.equal(entries.size, 3);
  storage.setItem(storageKeys.USERNAME, 'player');
  storage.setItem(storageKeys.ATTEMPT_PREFIX + 'damaged', '{');
  storage.setItem(storageKeys.ATTEMPT_PREFIX + 'incomplete', '{}');
  first.reload();
  assert.deepEqual(
    first.attempts.map((entry) => entry.timeMs),
    [1000, 1001, 1000],
  );
  assert.equal(first.attempts[2].dnf, true);
  t.mock.method(storage, 'setItem', () => {
    throw new Error('Storage full');
  });
  first.add({ ...attempt, endedAt: 102 });
  first.reload();
  assert.equal(first.storageUnavailable, true);
  assert.equal(first.attempts.length, 4);
  assert.equal(new ScoreHistory().attempts.length, 3);
});

const result = { timeMs: 1000, steps: 3, endedAt: 100, dnf: false };
const key = storageKeys.ATTEMPT_PREFIX + '1-2-3/000000000000';

function backup(...attempts) {
  return JSON.stringify({ game: '15-puzzle', version: 1, attempts });
}

test('confirmation restores the exact backup, including IDs, DNF and statistics', (t) => {
  const { entries, storage } = mockStorage(t);
  const source = new ScoreHistory();
  for (let i = 0; i < 13; i++) {
    source.add({ ...result, endedAt: i, timeMs: i * 150, dnf: i === 6 });
  }
  const file = source.exportJSON();
  assert.deepEqual(JSON.parse(file), {
    game: '15-puzzle',
    version: 1,
    attempts: source.attempts,
  });

  entries.clear();
  entries.set(storageKeys.USERNAME, 'player');
  const target = new ScoreHistory();
  target.add(result);
  const before = new Map(entries);
  const write = t.mock.method(storage, 'setItem');
  const pending = target.prepareImport(file);
  assert.equal(pending.localCount, 1);
  assert.equal(pending.backupCount, 13);
  assert.deepEqual(entries, before);
  assert.equal(write.mock.callCount(), 0);
  pending.confirm();
  assert.equal(write.mock.callCount(), 1);
  assert.equal(entries.get(storageKeys.USERNAME), 'player');
  assert.equal(entries.size, 2);
  assert.deepEqual(target.attempts, source.attempts);
  const restored = new ScoreHistory();
  assert.deepEqual(restored.attempts, source.attempts);
  assert.deepEqual(
    getStatistics(restored.attempts),
    getStatistics(source.attempts),
  );
  restored.prepareImport(file).confirm();
  assert.equal(restored.exportJSON(), file);
});

test('only backup contents survive, even when a local key matches', (t) => {
  const { entries } = mockStorage(t);
  const target = new ScoreHistory();
  target.add(result);
  target.add({ ...result, endedAt: 500 });
  const earlier = { ...target.attempts[0], endedAt: 99, dnf: true };
  const other = { ...result, key };
  target.prepareImport(backup(other, earlier)).confirm();
  assert.deepEqual(new ScoreHistory().attempts, [earlier, other]);
  assert.equal(entries.size, 1);
});

test('empty, malformed and duplicate records fail before confirmation or writes', (t) => {
  const { entries, storage } = mockStorage(t);
  const target = new ScoreHistory();
  target.add(result);
  const next = { ...result, key };
  const before = new Map(entries);
  const write = t.mock.method(storage, 'setItem');
  for (const file of [
    '{',
    'null',
    '{}',
    backup(),
    backup(next).replace('15-puzzle', 'another-game'),
    backup(next).replace('"version":1', '"version":2'),
    backup(next, null),
    backup(next, { ...next, key: storageKeys.USERNAME }),
    backup(next, { ...next, key: storageKeys.ATTEMPT_PREFIX }),
    backup(next, next),
    backup(next, { ...next, steps: 4 }),
    ...[
      { steps: 0 },
      { timeMs: -1 },
      { endedAt: 9e15 },
      { dnf: 0 },
    ].map((invalid) => backup(next, { ...next, key: key + '2', ...invalid })),
  ]) {
    assert.throws(
      () => target.prepareImport(file),
      /file|attempt|empty/i,
      file,
    );
  }
  assert.equal(write.mock.callCount(), 0);
  assert.deepEqual(entries, before);
});

test('a failed replacement preserves stored and memory-only history', (t) => {
  const { entries, storage } = mockStorage(t);
  const target = new ScoreHistory();
  target.prepareImport(backup({ ...result, key })).confirm();
  target.add(result);
  const before = new Map(entries);
  const write = t.mock.method(storage, 'setItem', () => {
    throw new Error('Storage full');
  });
  target.add({ ...result, endedAt: 101 });
  const file = target.exportJSON();
  assert.equal(JSON.parse(file).attempts.length, 3);
  const pending = target.prepareImport(backup({ ...result, key, steps: 9 }));
  assert.throws(() => pending.confirm(), /storage|save/i);
  assert.deepEqual(entries, before);
  assert.equal(target.exportJSON(), file);
  assert.equal(new ScoreHistory().attempts.length, 2);
  write.mock.restore();
  target.prepareImport(file).confirm();
  assert.equal(target.storageUnavailable, false);
  assert.deepEqual(new ScoreHistory().attempts, JSON.parse(file).attempts);
});

test('interrupted cleanup cannot bring old scores back after a successful write', (t) => {
  const { storage } = mockStorage(t);
  const target = new ScoreHistory();
  target.add(result);
  t.mock.method(storage, 'removeItem', () => {
    throw new Error('Interrupted');
  });
  const file = backup({ ...result, key, dnf: true });
  target.prepareImport(file).confirm();
  assert.deepEqual(new ScoreHistory().attempts, JSON.parse(file).attempts);
});

test('a change in another tab invalidates confirmation and both tabs can keep playing', (t) => {
  mockStorage(t);
  const first = new ScoreHistory();
  const second = new ScoreHistory();
  const file = backup({ ...result, key });
  const pending = first.prepareImport(file);
  second.add({ ...result, steps: 4 });
  assert.throws(() => pending.confirm(), /changed/i);
  assert.deepEqual(new ScoreHistory().attempts, second.attempts);
  first.prepareImport(file).confirm();
  second.add({ ...result, endedAt: 101, steps: 5 });
  first.add({ ...result, endedAt: 102, steps: 6 });
  assert.deepEqual(
    new ScoreHistory().attempts.map((a) => a.steps),
    [3, 5, 6],
  );
});

test('the next result cannot reuse a key just restored by another tab', (t) => {
  mockStorage(t);
  const target = new ScoreHistory();
  const imported = {
    ...result,
    key: `${storageKeys.ATTEMPT_PREFIX}${target.tabId}/000000000000`,
  };
  const otherTab = new ScoreHistory();
  otherTab.prepareImport(backup(imported)).confirm();
  target.add({ ...result, endedAt: 101 });
  const restored = new ScoreHistory();
  assert.equal(restored.attempts.length, 2);
  assert.deepEqual(restored.attempts[0], imported);
  assert.notEqual(restored.attempts[1].key, imported.key);
});
