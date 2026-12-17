import { storageKeys } from './configs.js';

export const DNF = 'DNF';

function summarize(times, size) {
  let current = null;
  let best = null;
  for (let end = size; end <= times.length; end++) {
    current = times[end - 1];
    if (size > 1) {
      const sorted = times.slice(end - size, end).sort((a, b) => a - b);
      const middle = sorted.slice(1, -1);
      const sum = middle.reduce((total, time) => total + time, 0);
      current = Math.round(sum / middle.length);
    }
    if (Number.isFinite(current) && (best === null || current < best)) {
      best = current;
    }
  }
  return { current: current === Infinity ? DNF : current, best };
}

export function getStatistics(attempts) {
  // A DNF sorts last and makes the average a DNF if it survives trimming.
  const times = attempts.map(({ dnf, timeMs }) => (dnf ? Infinity : timeMs));
  return {
    Single: summarize(times, 1),
    Ao5: summarize(times, 5),
    Ao12: summarize(times, 12),
  };
}

function attemptData(attempt) {
  if (!attempt) return null;
  const { dnf, timeMs, steps, endedAt } = attempt;
  if (
    typeof dnf === 'boolean' &&
    Number.isSafeInteger(timeMs) &&
    timeMs >= 0 &&
    Number.isSafeInteger(steps) &&
    steps > 0 &&
    Number.isSafeInteger(endedAt) &&
    Number.isFinite(new Date(endedAt).getTime())
  ) {
    return { dnf, timeMs, steps, endedAt };
  }
  return null;
}

function readAttempt(value, restoreId) {
  try {
    const attempt = JSON.parse(value);
    if (attempt?.restoreId === restoreId) return attemptData(attempt);
  } catch {
    // A damaged entry can be skipped independently of the remaining attempts.
  }
  return null;
}

function readBackup(text) {
  let file;
  try {
    file = JSON.parse(text);
  } catch {
    throw new Error('Invalid JSON file.');
  }
  if (file?.game !== '15-puzzle' || !Array.isArray(file.attempts)) {
    throw new Error('Choose a 15 Puzzle scores file.');
  }
  if (file.version !== 1) throw new Error('Unsupported scores file version.');
  if (!file.attempts.length) throw new Error('This backup has no attempts.');

  const keys = new Set();
  return file.attempts
    .map((entry, index) => {
      const key = entry?.key;
      const data = attemptData(entry);
      if (
        !data ||
        typeof key !== 'string' ||
        !key.startsWith(storageKeys.ATTEMPT_PREFIX) ||
        !key.slice(storageKeys.ATTEMPT_PREFIX.length).trim()
      ) {
        throw new Error(`Invalid attempt at row ${index + 1}.`);
      }
      if (keys.has(key)) {
        throw new Error(`Duplicate attempt at row ${index + 1}.`);
      }
      keys.add(key);
      return { ...data, key };
    })
    .sort(byFinishTime);
}

function byFinishTime(a, b) {
  return a.endedAt - b.endedAt || a.key.localeCompare(b.key);
}

function randomId() {
  return crypto.getRandomValues(new Uint32Array(3)).join('-');
}

function attemptKeys(storage) {
  const keys = [];
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    if (key?.startsWith(storageKeys.ATTEMPT_PREFIX)) keys.push(key);
  }
  return keys;
}

export default class ScoreHistory {
  constructor() {
    this.attempts = [];
    this.unsaved = [];
    this.tabId = randomId();
    this.sequence = 0;
    this.reload();
  }

  reload() {
    try {
      const storage = window.localStorage;
      const snapshot = storage.getItem(storageKeys.HISTORY);
      const { restoreId, attempts = [] } = JSON.parse(snapshot) ?? {};
      for (const key of attemptKeys(storage)) {
        const attempt = readAttempt(storage.getItem(key), restoreId);
        if (attempt) attempts.push({ ...attempt, key });
      }
      if (this.restoreId !== restoreId) this.unsaved = [];
      this.snapshot = snapshot;
      this.restoreId = restoreId;
      this.attempts = attempts.concat(this.unsaved).sort(byFinishTime);
      this.readFailed = false;
    } catch {
      this.readFailed = true;
    }
  }

  nextKey() {
    let key;
    do {
      const sequence = String(this.sequence++).padStart(12, '0');
      key = `${storageKeys.ATTEMPT_PREFIX}${this.tabId}/${sequence}`;
    } while (this.attempts.some((entry) => entry.key === key));
    return key;
  }

  add(attempt) {
    const entry = { ...attempt };
    try {
      const storage = window.localStorage;
      // Another tab may have restored a backup before its storage event arrives.
      if (storage.getItem(storageKeys.HISTORY) !== this.snapshot) this.reload();
      entry.key = this.nextKey();
      storage.setItem(
        entry.key,
        JSON.stringify({ ...attempt, restoreId: this.restoreId }),
      );
    } catch {
      entry.key ??= this.nextKey();
      this.unsaved.push(entry);
    }
    this.attempts.push(entry);
    this.attempts.sort(byFinishTime);
  }

  exportJSON() {
    this.reload();
    return JSON.stringify({
      game: '15-puzzle',
      version: 1,
      attempts: this.attempts,
    });
  }

  prepareImport(text) {
    const attempts = readBackup(text);
    const original = this.exportJSON();
    if (this.readFailed) throw new Error('Cannot read local scores.');
    return {
      localCount: this.attempts.length,
      backupCount: attempts.length,
      confirm: () => {
        if (this.exportJSON() !== original || this.readFailed) {
          throw new Error(
            'Local scores changed. Please import the file again.',
          );
        }
        this.replace(attempts);
      },
    };
  }

  replace(attempts) {
    const restoreId = randomId();
    const snapshot = JSON.stringify({ restoreId, attempts });
    let oldKeys;
    try {
      const storage = window.localStorage;
      oldKeys = attemptKeys(storage);
      // Publish the entire backup in one write before touching the old scores.
      storage.setItem(storageKeys.HISTORY, snapshot);
    } catch {
      throw new Error(
        'Could not save the backup. Check browser storage. Your scores are unchanged.',
      );
    }
    this.restoreId = restoreId;
    this.snapshot = snapshot;
    this.unsaved = [];
    this.attempts = attempts;
    try {
      for (const key of oldKeys) window.localStorage.removeItem(key);
    } catch {
      // The restore ID already excludes old attempts if cleanup is interrupted.
    }
  }

  get storageUnavailable() {
    return this.readFailed || this.unsaved.length > 0;
  }
}
