import {
  gridSize,
  gridX,
  gridY,
  storageKeys,
  tileTextColor,
} from '../configs.js';
import ScoreHistory, { DNF, getStatistics } from '../score-history.js';
import { formatTime } from './timer.js';

const finishDate = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'short',
  timeStyle: 'medium',
});

function formatScore(value) {
  if (value === null) return '—';
  return value === DNF ? DNF : formatTime(value);
}

export default class Scores {
  constructor({ ctx }) {
    this.ctx = ctx;
    this.history = new ScoreHistory();
    this.panel = document.querySelector('.score-container');
    this.statisticsBody = this.panel.querySelector('.js-statistics');
    this.attemptsBody = this.panel.querySelector('.js-attempts');
    this.storageStatus = this.panel.querySelector('.js-storage-status');
    this.importSuccess = this.panel.querySelector('.js-import-success');
    this.transferStatus = this.panel.querySelector('.js-transfer-status');
    const fileInput = this.panel.querySelector('.js-score-file');
    const importButton = this.panel.querySelector('.js-import');
    importButton.addEventListener('click', () => fileInput.click());
    fileInput.addEventListener('change', () => {
      const [file] = fileInput.files;
      fileInput.value = '';
      if (file) this.importScores(file, importButton);
    });
    this.panel
      .querySelector('.js-export')
      .addEventListener('click', () => this.exportScores());

    // A restore can remove many old entries in one frame.
    let refreshPending = false;
    window.addEventListener('storage', ({ key }) => {
      if (
        key !== null &&
        key !== storageKeys.HISTORY &&
        !key.startsWith(storageKeys.ATTEMPT_PREFIX)
      ) {
        return;
      }
      if (refreshPending) return;
      refreshPending = true;
      requestAnimationFrame(() => {
        refreshPending = false;
        this.history.reload();
        this.update();
      });
    });
    this.update();
  }

  record(attempt) {
    this.history.add(attempt);
    this.update();
  }

  update() {
    this.statistics = getStatistics(this.history.attempts);
    const { Single, Ao5, Ao12 } = this.statistics;
    this.summary = [
      ['Ao5', formatScore(Ao5.current)],
      ['Ao12', formatScore(Ao12.current)],
      ['Best Single', formatScore(Single.best)],
    ];
    if (this.panel.open) this.renderPanel();
  }

  render() {
    const { ctx, summary } = this;
    const width = gridSize / summary.length;
    const top = gridY + gridSize;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = tileTextColor;
    summary.forEach(([label, value], index) => {
      const x = gridX + (index + 0.5) * width;
      ctx.font = '30px serif';
      ctx.fillText(label, x, top + 44);
      ctx.font = '40px serif';
      ctx.fillText(value, x, top + 90, width - 10);
    });
  }

  open() {
    this.importSuccess.textContent = '';
    this.transferStatus.textContent = '';
    this.renderPanel();
    this.panel.showModal();
  }

  async importScores(file, importButton) {
    this.importSuccess.textContent = '';
    const status = this.transferStatus;
    importButton.disabled = true;
    status.textContent = 'Reading scores…';
    let text;
    try {
      text = await file.text();
    } catch {
      status.textContent = 'Could not read the selected file.';
      return;
    } finally {
      importButton.disabled = false;
    }
    if (!this.panel.open) return;
    let pending;
    try {
      pending = this.history.prepareImport(text);
    } catch (error) {
      status.textContent = error.message;
      return;
    }
    status.textContent = '';
    const { localCount, backupCount } = pending;
    const dialog = document.querySelector('.import-dialog');
    const local =
      localCount === 1 ? '1 local attempt' : `${localCount} local attempts`;
    const backup = backupCount === 1 ? '1 attempt' : `${backupCount} attempts`;
    dialog.querySelector(
      'p',
    ).textContent = `Your ${local} will be replaced with ${backup} from this backup. This cannot be undone.`;
    dialog.returnValue = 'cancel';
    dialog.showModal();
    dialog.addEventListener(
      'close',
      () => {
        if (dialog.returnValue !== 'import') return;
        try {
          pending.confirm();
          this.importSuccess.textContent = `Imported ${backupCount}.`;
        } catch (error) {
          status.textContent = error.message;
        }
        this.update();
      },
      { once: true },
    );
  }

  exportScores() {
    this.importSuccess.textContent = '';
    this.transferStatus.textContent = '';
    try {
      const now = new Date();
      const month = String(now.getMonth() + 1).padStart(2, '0');
      const day = String(now.getDate()).padStart(2, '0');
      const file = new Blob([this.history.exportJSON()], {
        type: 'application/json',
      });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(file);
      link.download = `15-puzzle-scores-${now.getFullYear()}-${month}-${day}.json`;
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
      link.click();
    } catch {
      this.transferStatus.textContent = 'Could not start the download.';
    }
  }

  renderPanel() {
    this.storageStatus.hidden = !this.history.storageUnavailable;
    this.statisticsBody.replaceChildren();
    for (const [name, { current, best }] of Object.entries(this.statistics)) {
      const row = this.statisticsBody.insertRow();
      const label = document.createElement('th');
      label.scope = 'row';
      label.textContent = name;
      row.append(label);
      row.insertCell().textContent = formatScore(current);
      row.insertCell().textContent = formatScore(best);
    }

    const { attempts } = this.history;
    this.attemptsBody.replaceChildren();
    if (attempts.length === 0) {
      const cell = this.attemptsBody.insertRow().insertCell();
      cell.colSpan = 3;
      cell.textContent = 'No attempts yet.';
    }
    for (let i = attempts.length - 1; i >= 0; i--) {
      const { dnf, timeMs, steps, endedAt } = attempts[i];
      const row = this.attemptsBody.insertRow();
      const time = formatTime(timeMs);
      row.insertCell().textContent = dnf ? `${DNF} (${time})` : time;
      row.insertCell().textContent = String(steps);
      row.insertCell().textContent = finishDate.format(endedAt);
    }
  }
}
