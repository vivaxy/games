/**
 * @since 20180123 13:13
 * @author vivaxy
 */

import {
  stepperFontColor,
  stepperFontSize,
  stepperHeight,
  stepperLeft,
  stepperTop,
  stepperWidth,
} from '../configs.js';

const labelWidth = 75;
const countWidth = stepperWidth - labelWidth - 10;

export default class Stepper {
  constructor({ ctx }) {
    this.ctx = ctx;
    this.steps = 0;
  }

  render() {
    const { ctx } = this;
    const y = stepperTop + stepperHeight / 2;
    ctx.font = `${stepperFontSize}px/${stepperHeight}px serif`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = stepperFontColor;
    ctx.fillText(String(this.steps), stepperLeft + countWidth, y, countWidth);
    ctx.font = '30px serif';
    ctx.fillText('Steps', stepperLeft + stepperWidth, y, labelWidth);
  }

  reset() {
    this.steps = 0;
  }

  update() {
    this.steps += 1;
  }

  getSteps() {
    return this.steps;
  }
}
