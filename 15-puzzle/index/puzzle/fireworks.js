/*
 * Palm burst adapted from Firework Simulator v2.
 * The MIT License (MIT)
 *
 * Copyright (c) Caleb Miller (https://codepen.io/MillerTime/pen/XgpNwb)
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */

import { gridSize, gridX, gridY, tileColors } from '../configs.js';

// Palm, size 2, heavy glitter, high quality, Open Shutter.
const gold = '#ffbf36';
const size = 2;
const spreadSize = 250 + size * 75;
const starLife = 1800 + size * 200;
const starLifeVariation = 0.125;
const sparkFreq = 80 / 3;
const sparkLife = 1400;
const sparkLifeVariation = 2;
// A final spark can be emitted just before the longest-lived star goes out.
const fadeDuration = sparkLife * (0.8 + sparkLifeVariation);
const duration = starLife * (1 + starLifeVariation) + fadeDuration;
// Fit the original 570px preview into the grid, allowing for downward drift.
const scale = gridSize / 570;
const originX = gridSize / 2;
const originY = gridSize * 0.43;

function particle(x, y, angle, speed, life) {
  return {
    x,
    y,
    speedX: Math.sin(angle) * speed,
    speedY: Math.cos(angle) * speed,
    life,
  };
}

// Project evenly spaced rings on a sphere onto the canvas.
function createBurst() {
  const stars = [];
  const count = (spreadSize / 54) ** 2 * 0.4;
  const circumference = Math.sqrt(count * Math.PI);
  for (let i = 0; i <= circumference / 2; i++) {
    const ringSize = Math.cos((i / circumference) * Math.PI);
    const parts = circumference * ringSize;
    const angleInc = (Math.PI * 2) / parts;
    const offset = Math.random() * angleInc;
    for (let j = 0; j < parts; j++) {
      const angle = angleInc * (j + Math.random() * 0.33) + offset;
      const life = starLife * (1 + Math.random() * starLifeVariation);
      const star = particle(0, 0, angle, (ringSize * spreadSize) / 96, life);
      star.speedY -= spreadSize / 1800;
      star.fullLife = life;
      star.sparkTimer = Math.random() * sparkFreq;
      star.color = tileColors[stars.length % 3];
      stars.push(star);
    }
  }
  return stars;
}

function emitSparks(star, sparks, timeStep) {
  const burnRate = Math.sqrt(star.life / star.fullLife);
  star.sparkTimer -= timeStep;
  while (star.sparkTimer < 0) {
    star.sparkTimer += sparkFreq * (0.75 + (1 - burnRate) * 4);
    sparks.push(
      particle(
        star.x,
        star.y,
        Math.random() * Math.PI * 2,
        Math.random() * 0.8 * burnRate,
        sparkLife * (0.8 + Math.random() * sparkLifeVariation),
      ),
    );
  }
}

function advance(particles, timeStep, airDrag) {
  const speed = timeStep / 16.6667;
  const drag = 1 - (1 - airDrag) * speed;
  const gravity = (timeStep / 1000) * 0.9;
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= timeStep;
    if (p.life <= 0) {
      particles.splice(i, 1);
      continue;
    }
    p.prevX = p.x;
    p.prevY = p.y;
    p.x += p.speedX * speed;
    p.y += p.speedY * speed;
    p.speedX *= drag;
    p.speedY = p.speedY * drag + gravity;
  }
}

function drawTrails(ctx, particles) {
  ctx.beginPath();
  for (const p of particles) {
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.prevX, p.prevY);
  }
  ctx.stroke();
}

function createTrails() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = gridSize;
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) return;
  ctx.translate(originX, originY);
  ctx.scale(scale, scale);
  const radius = spreadSize / 4;
  const flash = ctx.createRadialGradient(0, 0, 0, 0, 0, radius);
  flash.addColorStop(0.024, '#fff');
  flash.addColorStop(0.125, 'rgba(255, 160, 20, 0.2)');
  flash.addColorStop(0.32, 'rgba(255, 140, 20, 0.11)');
  flash.addColorStop(1, 'rgba(255, 120, 20, 0)');
  ctx.fillStyle = flash;
  ctx.fillRect(-radius, -radius, 2 * radius, 2 * radius);
  ctx.strokeStyle = gold;
  return ctx;
}

export default class Fireworks {
  constructor({ ctx }) {
    this.ctx = ctx;
    this.burst = null;
  }

  play() {
    const start = performance.now();
    this.burst = { start, last: start };
  }

  clear() {
    this.burst = null;
  }

  render() {
    const { burst, ctx } = this;
    if (!burst) return;
    const now = performance.now();
    const elapsed = now - burst.start;
    if (elapsed >= duration) return this.clear();
    if (!burst.trails) {
      burst.trails = createTrails();
      if (!burst.trails) return this.clear();
      burst.stars = createBurst();
      burst.sparks = [];
    }
    const timeStep = Math.min(now - burst.last, 68);
    burst.last = now;
    const { stars, sparks, trails } = burst;
    advance(stars, timeStep, 0.98);
    for (const star of stars) emitSparks(star, sparks, timeStep);
    advance(sparks, timeStep, 0.9);

    // Fade the previous frame on the detached canvas only.
    const side = gridSize / scale;
    trails.globalCompositeOperation = 'source-over';
    trails.fillStyle = 'rgba(0, 0, 0, 0.0025)';
    trails.fillRect(-originX / scale, -originY / scale, side, side);
    trails.globalCompositeOperation = 'lighten';
    trails.lineWidth = 3;
    trails.lineCap = 'round';
    drawTrails(trails, stars);
    trails.lineWidth = 0.75;
    trails.lineCap = 'butt';
    drawTrails(trails, sparks);

    ctx.save();
    const t = Math.min(1, (duration - elapsed) / fadeDuration);
    ctx.globalAlpha = t * t * (3 - 2 * t);
    // Screen leaves the board unchanged wherever the trail canvas is black.
    ctx.globalCompositeOperation = 'screen';
    ctx.drawImage(trails.canvas, gridX, gridY);
    ctx.globalCompositeOperation = 'source-over';
    ctx.translate(gridX + originX, gridY + originY);
    ctx.scale(scale, scale);
    ctx.lineWidth = 1;
    for (const star of stars) {
      ctx.strokeStyle = star.color;
      ctx.beginPath();
      ctx.moveTo(star.x, star.y);
      ctx.lineTo(star.x - star.speedX * 1.6, star.y - star.speedY * 1.6);
      ctx.stroke();
    }
    ctx.restore();
  }
}
