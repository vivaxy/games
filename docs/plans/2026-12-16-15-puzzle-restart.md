# 15 Puzzle restart confirmation

## Behavior

Use the same Scramble action for R, mouse clicks and taps. Reshuffle a ready or
solved board immediately. During a timed attempt, show a modal dialog before
changing the board or recording a result.

- Focus Cancel by default. Cancel and Escape keep the board, steps and history
  intact. The timer keeps running while the dialog is open.
- Restart records one [DNF](2026-11-25-15-puzzle-scores.md) at confirmation and
  then resets the timer and steps and shuffles the board.
- End any active drag before opening the dialog. Block moves and other game
  shortcuts until the player responds. Do not resume an old drag on dismissal.

## Implementation

Use a native dialog like Scores. Route both input paths through the existing
[Scramble handler](../../15-puzzle/index/puzzle.js). Only an explicit Restart
submission can abandon a timed attempt. Keep the
[keyboard bindings](2026-12-15-15-puzzle-keyboard.md) and score storage
unchanged.

## Verification

- Run the Node tests for input, scoring and fireworks.
- In Chromium, check keyboard, mouse and simulated touch before play, during an
  attempt and after solving. Check focus, Cancel, Escape, repeated opens, input
  during the dialog and a drag interrupted by R.
- Verify the timer continues, cancelled attempts can still finish, and a
  confirmed restart saves one DNF with the correct step count and elapsed time.
  Compare Scores with stored results after reload.

## Verification results

All 27 Node tests passed. Prettier and `git diff --check` passed.

In Chromium 153, R, mouse clicks and simulated taps all opened the same dialog
during play and reshuffled immediately on ready and solved boards. Cancel had
focus for all three inputs. Escape, Enter on Cancel and tapping Cancel preserved
the attempt. Game shortcuts and board moves had no effect while the timer
continued. A drag interrupted by R stayed cancelled after dismissal.

A simulated tap produced a mouse event on the new backdrop that initially took
focus away from Cancel. Preventing its default action on the backdrop kept
Cancel focused. Two rapid Enter presses on Restart could submit the form again
after the dialog closed. Ignoring that second submission kept exactly one DNF
with the original seven steps.

After reloading, Scores matched all eight stored results, including the three
DNFs confirmed by keyboard, mouse and simulated touch. The dialog fit in 320 ×
568, 390 × 844, 640 × 320, 844 × 390 and 1280 × 800 viewports. Physical
touchscreens were not tested.
