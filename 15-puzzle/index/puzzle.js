import {
  tileSize,
  tileTypes,
  events,
  movementThreshold,
  tileSpacing,
  getTilePosition,
  size,
  buttonTypes,
  directions,
  puzzleStatusCodes,
} from './configs.js';

import Grid from './puzzle/grid.js';
import Tile from './puzzle/tile.js';
import Buttons from './puzzle/buttons.js';
import Timer from './puzzle/timer.js';
import Stepper from './puzzle/stepper.js';
import Scores from './puzzle/scores.js';
import Copyright from './puzzle/copyright.js';
import Fireworks from './puzzle/fireworks.js';

const offsets = {
  [directions.LEFT]: { x: -1, y: 0 },
  [directions.UP]: { x: 0, y: -1 },
  [directions.RIGHT]: { x: 1, y: 0 },
  [directions.DOWN]: { x: 0, y: 1 },
};

const cellSize = tileSize + tileSpacing;

function clampDrag(delta, index) {
  const min = -index * cellSize;
  const max = (size - 1 - index) * cellSize;
  return Math.max(min, Math.min(delta, max));
}

export default class Puzzle {
  constructor({ ctx, row, col, input }) {
    this.ctx = ctx;
    this.row = row;
    this.col = col;
    this.input = input;

    this.grid = new Grid({ ctx });
    this.buttons = new Buttons({ ctx });
    this.timer = new Timer({ ctx });
    this.stepper = new Stepper({ ctx });
    this.scores = new Scores({ ctx });
    this.restartDialog = document.querySelector('.restart-dialog');
    this.copyright = new Copyright({ ctx });
    this.fireworks = new Fireworks({ ctx });

    this.tileList = this.initializeTileList();
    this.initializeInput();
    this.buttons.enable([buttonTypes.SCRAMBLE]);
    this.puzzleStatus = puzzleStatusCodes.SCRAMBLING;
  }

  initializeInput() {
    // A tap can dispatch mousedown on the newly opened backdrop after pointerup.
    this.restartDialog.addEventListener('mousedown', (event) => {
      if (event.target === this.restartDialog) event.preventDefault();
    });
    this.restartDialog.addEventListener('submit', ({ submitter }) => {
      if (this.restartDialog.open && submitter?.value === 'restart') {
        this.finishAttempt({ dnf: true });
        this.restart();
      }
    });
    this.input.on(events.TRY_MOVE, (eventType, { direction, point }) => {
      if (!this.canMove()) return;
      if (point) {
        this.tryMove(direction, point);
      } else {
        this.move(direction);
        this.updateCursor();
      }
    });
    this.input.on(events.RESET_SPACE_TILE, () => {
      const tile = this.findSpaceTile();
      tile.animateToResetPosition();
    });
    this.input.on(events.BUTTON, (eventType, action) => {
      this.handleButton(action);
    });
    this.input.on(events.HOVER, (eventType, point) => {
      this.hoverPoint = point;
      this.updateCursor();
    });
    this.input.on(events.CLICK, (eventType, point) => {
      const action = this.buttons.hitButton(point);
      if (action) {
        this.handleButton(action);
      } else if (this.copyright.hit(point)) {
        location.href = 'https://vivaxyblog.github.io/';
      } else {
        const move = this.getTileMove(point);
        if (!move) return;
        for (let i = 0; i < move.steps && this.canMove(); i++) {
          this.move(move.direction);
        }
      }
    });
  }

  canMove() {
    return (
      !this.scores.panel.open &&
      !this.restartDialog.open &&
      (this.puzzleStatus === puzzleStatusCodes.READY ||
        this.puzzleStatus === puzzleStatusCodes.STARTED)
    );
  }

  getTileMove(point) {
    if (!this.canMove()) return;
    const { rowIndex, colIndex } = this.findSpaceTile();
    for (const direction in offsets) {
      const { x, y } = offsets[direction];
      for (let steps = 1; steps < size; steps++) {
        const tile = this.tileList[rowIndex + y * steps]?.[
          colIndex + x * steps
        ];
        if (!tile) break;
        const { x: left, y: top } = getTilePosition(tile);
        if (
          point.x >= left &&
          point.x < left + tileSize &&
          point.y >= top &&
          point.y < top + tileSize
        ) {
          return { direction, steps };
        }
      }
    }
  }

  updateCursor() {
    if (!this.hoverPoint || this.input.press) return;
    this.input.canvas.style.cursor = this.getTileMove(this.hoverPoint)
      ? 'pointer'
      : '';
  }

  handleButton(action) {
    switch (action) {
      case buttonTypes.SCRAMBLE:
        if (this.puzzleStatus === puzzleStatusCodes.STARTED) {
          this.input.end();
          this.restartDialog.showModal();
        } else {
          this.restart();
        }
        break;
      case buttonTypes.SHOW_SCORE:
        this.scores.open();
        break;
    }
    this.buttons.enable([action]);
  }

  restart() {
    this.puzzleStatus = puzzleStatusCodes.SCRAMBLING;
    this.fireworks.clear();
    this.timer.reset();
    this.stepper.reset();
    this.scramble();
    this.puzzleStatus = puzzleStatusCodes.READY;
    this.updateCursor();
  }

  initializeTileList() {
    const { ctx, col, row } = this;
    const width = tileSize;
    const height = tileSize;
    return Array.from({ length: row }, (rowItem, rowIndex) => {
      return Array.from({ length: col }, (colItem, colIndex) => {
        return new Tile({
          ctx: ctx,
          width,
          height,
          colIndex,
          rowIndex,
          text: String(rowIndex * row + colIndex + 1),
          type:
            colIndex === col - 1 && rowIndex === row - 1
              ? tileTypes.SPACE
              : tileTypes.NORMAL,
        });
      });
    });
  }

  tryMove(direction, point) {
    const tile = this.findSpaceTile();
    // A new drag takes over from any unfinished return animation.
    tile.animationStartTime = null;
    tile.deltaX = clampDrag(point.deltaX, tile.colIndex);
    tile.deltaY = clampDrag(point.deltaY, tile.rowIndex);
    if (tile.deltaX !== point.deltaX || tile.deltaY !== point.deltaY) {
      this.input.setStartPoint({
        x: point.x - tile.deltaX,
        y: point.y - tile.deltaY,
      });
    }
    // One fast pointer move can cross several cells between frames.
    let distance = Math.abs(offsets[direction].x ? tile.deltaX : tile.deltaY);
    while (distance > movementThreshold && this.canMove()) {
      this.move(direction, point);
      distance -= cellSize;
    }
  }

  swapTiles(
    { rowIndex: fromRowIndex, colIndex: fromColIndex },
    { rowIndex: toRowIndex, colIndex: toColIndex },
  ) {
    const fromTile = this.tileList[fromRowIndex][fromColIndex]; // space tile
    const toTile = this.tileList[toRowIndex][toColIndex]; // the other tile

    // swap
    this.tileList[fromRowIndex][fromColIndex] = toTile;
    this.tileList[toRowIndex][toColIndex] = fromTile;
    fromTile.rowIndex = toRowIndex;
    fromTile.colIndex = toColIndex;
    toTile.rowIndex = fromRowIndex;
    toTile.colIndex = fromColIndex;

    const deltaX = fromTile.deltaX;
    const deltaY = fromTile.deltaY;
    fromTile.deltaX =
      (fromColIndex - toColIndex) * (tileSize + tileSpacing) + deltaX;
    fromTile.deltaY =
      (fromRowIndex - toRowIndex) * (tileSize + tileSpacing) + deltaY;
    toTile.deltaX = (toColIndex - fromColIndex) * (tileSize + tileSpacing);
    toTile.deltaY = (toRowIndex - fromRowIndex) * (tileSize + tileSpacing);
    toTile.animateToResetPosition();
    if (this.puzzleStatus === puzzleStatusCodes.READY) {
      this.timer.start();
      this.puzzleStatus = puzzleStatusCodes.STARTED;
    }
    if (this.puzzleStatus === puzzleStatusCodes.STARTED) {
      this.stepper.update();
      this.checkWinning();
    }
  }

  move(direction, point) {
    const space = this.findSpaceTile();
    const { x, y } = offsets[direction];
    const target = this.tileList[space.rowIndex + y]?.[space.colIndex + x];
    if (!target) {
      if (point) this.input.resetPoint(point);
      return;
    }
    this.swapTiles(space, target);
    if (point && this.puzzleStatus !== puzzleStatusCodes.WINNING) {
      this.input.moveStartPoint({
        x: x * (tileSize + tileSpacing),
        y: y * (tileSize + tileSpacing),
      });
    } else if (this.puzzleStatus !== puzzleStatusCodes.SCRAMBLING) {
      space.animateToResetPosition();
    }
  }

  findSpaceTile() {
    const { tileList } = this;
    return tileList.reduce((result, tileRow) => {
      return (
        result ||
        tileRow.reduce((tileResult, tile) => {
          if (tile.type === tileTypes.SPACE) {
            return tile;
          }
          return tileResult;
        }, null)
      );
    }, null);
  }

  render() {
    const { grid, tileList, buttons, timer, stepper, scores, copyright } = this;
    const renders = tileList.reduce(
      ({ list: accRowList, spaceTile: accRowSpaceTile }, tileRow) => {
        const { list: rowList, spaceTile: rowSpaceTile } = tileRow.reduce(
          ({ list, spaceTile }, tile) => {
            if (tile.type !== tileTypes.SPACE) {
              return { list: [...list, tile], spaceTile };
            } else {
              return { list, spaceTile: tile };
            }
          },
          { list: [], spaceTile: null },
        );
        return {
          list: [...accRowList, ...rowList],
          spaceTile: accRowSpaceTile || rowSpaceTile,
        };
      },
      { list: [], spaceTile: null },
    );
    grid.render();
    renders.spaceTile.render();
    renders.list.map((tile) => {
      tile.render();
    });
    buttons.render();
    timer.render();
    stepper.render();
    scores.render();
    copyright.render();
    this.fireworks.render();
  }

  update() {
    this.tileList.forEach((tileRow) => {
      tileRow.forEach((tile) => {
        tile.update();
      });
    });
    this.timer.update();
  }

  scramble() {
    const directionKeys = Object.keys(directions);
    Array.from({ length: 1000 }, () => {
      return directions[
        directionKeys[Math.floor(Math.random() * directionKeys.length)]
      ];
    }).map((direction) => {
      return this.move(direction);
    });
    const tile = this.findSpaceTile();
    tile.animateToResetPosition();
  }

  checkWinning() {
    const { row } = this;
    const winning = this.tileList.every((tileRow, rowIndex) => {
      return tileRow.every((tile, colIndex) => {
        return Number(tile.text) === rowIndex * row + colIndex + 1;
      });
    });
    if (winning) {
      this.puzzleStatus = puzzleStatusCodes.WINNING;
      this.finishAttempt({ dnf: false });
      this.fireworks.play();
    }
  }

  finishAttempt({ dnf }) {
    this.timer.stop();
    this.scores.record({
      dnf,
      timeMs: this.timer.getTime(),
      steps: this.stepper.getSteps(),
      endedAt: Date.now(),
    });
  }
}
