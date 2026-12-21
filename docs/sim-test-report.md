# Simulator test report

Engine (`sim-src/engine.js`) is pure logic and is tested headless with `node sim-src/test/harness.js`:

- 30 strategies x 2 modes (with / without the ball) x 6 team-size pairs (5v5, 4v6, 6v3, 7v7, 3v3, 2v4 outfield players) = 360 runs.
- Every run must finish, end with a result (goal / steal / block / miss / offside / clear), never time out a beat, never produce a NaN, and never teleport the ball (> 3m in one 1/60s step).
- `node sim-src/test/stats.js` reports scene length (about 5-17s before the loop pause) and the minimum distance between players.

UI checks (Playwright, 360x640, 360x740, 430x900 plus reduced-motion): no small touch targets (44px), no horizontal scroll,
no page errors, and the same 30 x 2 matrix with unequal teams drawn through the real canvas path.

The simulator is not available in the friends' viewer (no stats there).
