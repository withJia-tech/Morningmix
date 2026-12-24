# Engineering notes — motion input

What changed in the motion code, why, and what it taught. Newest first.

## test.11 — swerve guard

Normal play could trigger a spill. The guard now needs a larger turn and stronger corroboration. Limits and evidence are in [TESTING.md](../TESTING.md#swerve-guard-tuning--test11).

## test.10 — milk sound and retry

One continuous milk loop follows the pour. **Retry motion** turns amber after an interruption.

## test.9 — calibrated input and spills

Pitch and roll come from a gravity projection, which removed false grip changes near upright. Milk moved to 1 ml steps. Details are in [motion mapping](motion-mapping.md) and the [playtest guide](research-and-playtest.md).

## test.8 — yolk swirl

See the [yolk swirl note](yolk-swirl-note.md).

## test.7 — diagnostics and deterministic replay

The wiring between motion stages lived in `main.js`, which tests cannot import. A test copy had drifted: it lacked the calibration deadline, the invalid-reading stop and the rotation and visibility checks.

- `src/motion/motionSession.js` now holds that wiring for both the app and the tests.
- `tests/motionReplay.js` replays scripted readings through it.
- `?diagnostics=1` opens a read-only panel that shows why a pour did or did not happen.

The new tests passed first time, so three bugs were injected. Only one was caught:

- Changing `<=` to `<` at the 10° edge went unnoticed, because no test returned from a pour to exactly that edge.
- Leaving the sensor attached after rotation went unnoticed, because the engine's epoch check hid it one reading later.

The tests now check both moments directly.

### Lessons

- Validate sensor values at the boundary. Angles are unstable near upright, and desktop Chromium sends one empty reading when no sensor exists, so it reports `invalid_readings` instead of `unsupported`.
- Several guards protect each stop. Assert at the moment the state changes, or a later guard hides a broken one.
- Inject plausible bugs to prove that a test works.

An [alternative diagnostics design](motion-diagnostics-engineering-note.md) was not merged.
