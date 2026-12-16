# 15 Puzzle fireworks

## Behavior

Finish the [timed attempt](2026-11-25-15-puzzle-scores.md) on the last move. Let
the space settle even if the player keeps dragging. Play a single Palm burst
over the solved grid. Keep the time, steps and scores visible after it fades.
Scramble clears the effect immediately. A DNF never starts it.

## Implementation

Adapt the Palm burst from Caleb Miller's
[Firework Simulator v2](https://codepen.io/MillerTime/pen/XgpNwb) in
[`fireworks.js`](../../15-puzzle/index/puzzle/fireworks.js). Keep the MIT notice
with the code. Use the gold Palm with heavy glitter and Open Shutter from the
selected preview. Preserve the spherical distribution, particle lifetimes, drag,
gravity, spark emission, flash and fading trails. Give the tips tile colors
without outlines. Keep the grid at its normal brightness. Use screen blending to
make the gold trails visible even on the yellow tiles. The black pixels between
the trails leave the board unchanged.

Preserve the simulator's Open Shutter decay on the trail canvas. After the
longest possible star lifetime, gradually fade just the fireworks over the
longest possible spark lifetime. Finish at zero opacity with no abrupt cut.

Use a detached canvas for trail history. Composite it and the colored tips in
the existing render loop. Keep particle state, drawing and cleanup in the effect
module. Allocate the effect only on a solve and release it at the end or on
restart. Keep game input, timing, storage and score handling independent of the
effect. Omit the simulator UI, audio, launch sequences and other effects.

## Verification

- Run the Node tests for the effect, input, timing and scoring.
- Compare a recorded solve with the selected Palm preview. Check the motion,
  trail decay, spark fall, tip colors, frame intervals and final screen. Compare
  off-trail pixels against the solved board and measure the fade.
- Check key presses, clicks, drags, simulated taps and swipes in Chromium.
  Verify one saved result per solve, Scores and restart during playback, no
  effect on DNF and no extra drawing while playing.

## Verification results

All 25 Node tests passed. Coverage includes falling sparks, colored tips,
restart before the first frame and skipping the effect if a detached canvas
cannot get a 2D context.

Compared star and spark positions with the simulator's burst and update formulas
for 383 frames at each of three constant random values (0.12, 0.5, 0.93).
Matched sparks by emission frame and parent star to account for iteration order.
Before scaling to the grid, the largest coordinate difference was below 0.001
px. Individual live bursts use random angles and lifetimes.

In a six-move solve recorded at 60 fps, three 75 × 75 px patches outside the
trails had exactly the same colors as the solved board throughout playback. The
stars' maximum lifetime is 2,475 ms and the sparks' is 3,920 ms. The fireworks
were still visible at four seconds. At six seconds, the largest difference from
the settled board was four levels per 8-bit color channel. The last 61 frames
were identical.

In Chromium 153, keyboard, mouse click, mouse drag, simulated tap and simulated
swipe each produced one burst and one stored Single. The space settled before
release. Scores opened during playback. R and Scramble cancelled playback.
Reloading preserved all five results and one DNF. The DNF produced no burst.

Two real-time runs per viewport in headless Chromium showed no effect draws
during normal play or after the 6.4-second effect. The game canvas retained its
original transform, opacity and compositing mode. These are intervals between
canvas draws on this machine. Physical touchscreens and embedded browsers were
not tested.

| Viewport   |  Median | 95th percentile | Intervals over 25 ms |
| ---------- | ------: | --------------: | -------------------: |
| 1280 × 800 | 16.7 ms |         17.4 ms |             0 of 768 |
| 390 × 844  | 16.7 ms |         17.5 ms |             0 of 768 |
