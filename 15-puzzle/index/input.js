import EventEmitter from 'https://unpkg.com/event-based-framework/class/event-emitter.js';

import {
  directions,
  events,
  browserEvents,
  buttonTypes,
  canvasWidth,
  canvasHeight,
  clickTolerance,
  gridX,
  gridY,
  gridSize,
} from './configs.js';

const keyDirections = new Map([
  ['arrowup', directions.UP],
  ['w', directions.UP],
  ['arrowleft', directions.LEFT],
  ['a', directions.LEFT],
  ['arrowdown', directions.DOWN],
  ['s', directions.DOWN],
  ['arrowright', directions.RIGHT],
  ['d', directions.RIGHT],
]);

const keyButtons = new Map([
  ['r', buttonTypes.SCRAMBLE],
  ['h', buttonTypes.SHOW_SCORE],
]);

const inGrid = ({ x, y }) =>
  x >= gridX && x < gridX + gridSize && y >= gridY && y < gridY + gridSize;

const withinClickTolerance = (start, e) => {
  const dx = e.clientX - start.clientX;
  const dy = e.clientY - start.clientY;
  return dx * dx + dy * dy <= clickTolerance * clickTolerance;
};

export default class Input extends EventEmitter {
  constructor({ canvas }) {
    super();

    this.start = (e) => {
      if (this.press || !e.isPrimary || e.button !== 0) return;
      if (e.target !== canvas) return;

      canvas.setPointerCapture(e.pointerId);
      this.bounds = canvas.getBoundingClientRect();
      const point = this.getCoords(e);
      // The swipe origin advances after each step. The press origin stays fixed.
      this.press = {
        pointerId: e.pointerId,
        clientX: e.clientX,
        clientY: e.clientY,
        canClick: true,
        startedInGrid: inGrid(point),
      };
      this.resetPoint(point);
    };

    this.move = (e) => {
      const { press } = this;
      if (!press) {
        if (e.pointerType === 'mouse' && !e.buttons && e.target === canvas) {
          this.emit(events.HOVER, this.getCoords(e));
        }
        return;
      }
      if (e.pointerId !== press.pointerId) return;
      if (press.canClick && !withinClickTolerance(press, e)) {
        press.canClick = false;
      }
      if (!press.startedInGrid) return;
      const point = this.getCoords(e);
      this.pointX = point.x;
      this.pointY = point.y;
      this.tryMove();
    };

    this.end = (e) => {
      const { press } = this;
      if (e && press?.pointerId !== e.pointerId) return;
      this.press = null;
      this.resetPoint(this.invalidPoint);
      if (press?.startedInGrid) this.emit(events.RESET_SPACE_TILE);

      if (e?.type !== browserEvents.POINTER_UP) return;
      const point = this.getCoords(e);
      if (
        press.canClick &&
        withinClickTolerance(press, e) &&
        press.startedInGrid === inGrid(point)
      ) {
        this.emit(events.CLICK, point);
      }
      if (e.pointerType === 'mouse') {
        this.emit(events.HOVER, point);
      }
    };

    this.keyDown = (e) => {
      if (
        e.defaultPrevented ||
        e.isComposing ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        e.shiftKey ||
        document.querySelector('dialog[open]')
      ) {
        return;
      }
      const key = e.key.toLowerCase();
      const direction = keyDirections.get(key);
      const button = keyButtons.get(key);
      if (!direction && !button) return;

      e.preventDefault();
      if (e.repeat) return;
      if (direction) {
        this.emit(events.TRY_MOVE, { direction });
      } else {
        this.emit(events.BUTTON, button);
      }
    };

    this.resize = () => {
      this.bounds = null;
      this.emit(events.RESIZE_CANVAS);
      if (this.press) this.end();
    };

    this.canvas = canvas;

    this.invalidPoint = { x: null, y: null };
    this.resetPoint(this.invalidPoint);

    this.initialize();
  }

  initialize() {
    const element = document.body;
    element.addEventListener(browserEvents.POINTER_DOWN, this.start);
    element.addEventListener(browserEvents.POINTER_MOVE, this.move);
    element.addEventListener(browserEvents.POINTER_UP, this.end);
    element.addEventListener(browserEvents.POINTER_CANCEL, this.end);
    element.addEventListener(browserEvents.LOST_POINTER_CAPTURE, this.end);
    element.addEventListener(browserEvents.KEY_DOWN, this.keyDown);
    window.addEventListener(browserEvents.RESIZE, this.resize, {
      passive: true,
    });
    window.addEventListener(browserEvents.ORIENTATION_CHANGE, this.resize, {
      passive: true,
    });
  }

  getCoords({ clientX, clientY }) {
    if (!this.bounds) this.bounds = this.canvas.getBoundingClientRect();
    const { left, top, width, height } = this.bounds;
    return {
      x: ((clientX - left) * canvasWidth) / width,
      y: ((clientY - top) * canvasHeight) / height,
    };
  }

  getDirection() {
    const xMovement = Math.abs(this.startPointX - this.pointX);
    const yMovement = Math.abs(this.startPointY - this.pointY);
    if (xMovement > yMovement) {
      if (this.pointX - this.startPointX > 0) {
        return directions.RIGHT;
      } else {
        return directions.LEFT;
      }
    } else {
      if (this.pointY - this.startPointY > 0) {
        return directions.DOWN;
      } else {
        return directions.UP;
      }
    }
  }

  tryMove() {
    const xMovement = this.pointX - this.startPointX;
    const yMovement = this.pointY - this.startPointY;
    const point = {
      deltaX: xMovement,
      deltaY: yMovement,
      x: this.pointX,
      y: this.pointY,
    };
    const direction = this.getDirection();
    this.emit(events.TRY_MOVE, { direction, point });
  }

  setStartPoint({ x = this.startPointX, y = this.startPointY }) {
    this.startPointX = x;
    this.startPointY = y;
  }

  moveStartPoint({ x, y }) {
    if (this.press) this.press.canClick = false;
    this.startPointX += x;
    this.startPointY += y;
  }

  resetPoint({ x, y }) {
    this.startPointX = x;
    this.startPointY = y;
    this.pointX = x;
    this.pointY = y;
  }
}
