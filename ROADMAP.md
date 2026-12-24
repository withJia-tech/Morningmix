# Morning Mixer product roadmap

## Next playtest · Motion and spills

The current candidate uses 1 ml milk steps, gravity-based steering near upright, optional reach practice and an adjustable phone weight. Test how the stream starts and stops on light and heavy phones with different reporting rates.

- [ ] Compare a gentle one-second pour, a fast pour and a clean stop on iOS Safari and Android Chrome with the phone's usual case.
- [ ] Check that a deliberate wrist swirl and normal changes in grip never register as a crash. Tune the swerve guard with synthetic traces first.
  - [x] Synthetic traces: hard rocking and circular swirls to 45° at 1–3 Hz stay active. Grip changes of 90° in 200 ms and 120° in 250 ms pause at most. See [the evidence](TESTING.md#swerve-guard-tuning--test11).
  - [x] iPhone 17, test.11: owner reports a hard swirl and quick grip change never ended the order.
  - [ ] Confirm on an Android phone.
- [ ] Verify lock, unlock, app switching and rotation pause the order. Re-enable motion and calibrate again before resuming. A crash ends only that order for this launch.
  - [x] Replay: hide and show, and rotate and return, wait for the player, recalibrate and keep the cup.
  - [x] iPhone 17, test.11: owner reports lock and unlock mid-pour OK.
  - [ ] Confirm app switching and rotation on iPhone, and all of these on an Android phone.
- [ ] Check frame time and thermal behaviour on both renderers. Test sudden motion, impacts and possible drops through replay only. Never ask players to drop or throw a phone.

## Backlog · Trace the shape

**Optional bonus after serving.** Show a small outline, such as a heart, leaf or spiral, beside the cup. The player draws it with the phone, then sees the outline and their trail together with a resemblance score out of 100. Keep it separate from the colour score, ingredient volume and five daily tries.

### First playable version

1. Offer **Try a shape** or **Skip** after a successful order. Start with a heart. A leaf and an open spiral introduce direction and curvature later.
2. Show a short example stroke and a starting dot. Use a fresh calibrated grip. Roll steers left and right, pitch steers toward and away. A short dwell on the dot begins tracing. Route motion exclusively to the bonus while drawing. Disable all pouring.
3. Fit the trace inside the cup. A stationary hold near the finish ends the stroke. Show the player's path, a faint target outline and the closest matching sections. Offer a replay with no impact on the main order.
4. Keep only temporary points in memory, discard them on exit, and retain at most a score and shape ID for this launch. An interrupted trace cannot submit a partial score. A confirmed crash ends the segment.

### Scoring experiment

Resample both strokes at 64 equal arc-length intervals. Centre and uniformly scale each path while keeping its proportions and orientation. Compare ordered points in both drawing directions. For a closed outline also try each starting offset. Use the smallest mean point distance divided by the target bounding-box diagonal. Test a score of `round(100 × clamp(1 − 3 × distance, 0, 1))`. Reject tiny traces and penalize missing sections and repeated scribbles. Explain the score with a single cue such as “Close the top of the heart.”

**Built, not yet playable:** `src/domain/shapes.js` scores a finished trace. It also lowers the score for missing sections and extra length. A plain circle earns about 70 as a heart, so check in play whether that feels too generous.

### Acceptance checks

- [x] A matching trace earns 100. Changes in speed, scale, starting point on a closed path and drawing direction leave the result unchanged.
- [x] Similar imperfect doodles beat unrelated shapes. A dot, straight line, incomplete spiral or repeated scribble cannot earn a high score for a heart.
- [x] Replay the same stroke at several sensor rates, through upright and with mild noise. Aim for a spread of at most three points.
- [ ] The bonus cannot add milk, change an order result or consume another attempt. Skip, pause, reduced motion and navigation work independently.
