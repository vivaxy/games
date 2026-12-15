# 15 Puzzle keyboard controls

## Behavior

Arrow keys and W, A, S, D move the empty space one cell in the same direction as
a swipe. Accept each new press immediately, even during an animation. Ignore key
repeats, modified shortcuts and text composition. An invalid move leaves the
board, step count and timer unchanged. A solved board stays locked until
Scramble.

R invokes Scramble and H opens Scores. Both use the same actions as the canvas
buttons. The [existing scoring rules](2026-11-25-15-puzzle-scores.md) apply,
including one DNF for restarting an active attempt. While Scores is open, the
timer continues and the dialog handles the keyboard, including Escape.

## Verification

- Run the keyboard and score tests with Node.
- In Chromium, use a fixed board to verify every binding, rapid presses, held
  keys, edge moves, touch and keyboard input in sequence, and the solved board.
- Compare R with clicking Scramble before, during and after an attempt. Check
  the timer, steps, stored results and Scores after reload.

## Verification results

- All 11 tests passed with `node --test 15-puzzle/__tests__/*.test.mjs` on Node
  22.22.2. The five keyboard tests substitute the two remote modules in Node.
- Chromium 153 loaded the game with both remote modules. At 1280 × 800, every
  direction worked on both sets of keys. Auto-repeat, out-of-bounds moves,
  modified shortcuts and input during Scores left the board unchanged. Escape
  closed Scores. The timer kept running while the dialog was open.
- Two presses within 5 ms completed the last two steps of a three-step solve.
  The displayed time matched the stored Single. Further moves had no effect.
- At 390 × 844, simulated swipes in all four directions, short swipes, a
  two-cell swipe and alternating keyboard and touch input behaved as expected.
- R and clicking Scramble each saved one DNF during play and none on a ready or
  solved board. After reload, Scores showed the same two DNFs and two completed
  attempts as localStorage.
