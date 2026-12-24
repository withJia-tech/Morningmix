# Testing

```sh
npm run check
npm test
```

Before a release also run `npm run experiment`, `npm run build` and `npm run pack:skill`, then `npm test` inside `build/morning-motion`.

## Evidence levels

| Evidence | Proves |
| --- | --- |
| Unit tests | Pure logic and state transitions |
| Browser simulation | UI wiring and synthetic sensor behaviour |
| Real-phone walkthrough | Actual sensor, permission, rotation and comfort behaviour |

Synthetic tests do not prove enjoyment, retention or hardware compatibility. Never add a test pour button or publish sensor fixtures. Use disposable state and leave stored user data alone.

## Required coverage

| Area | Tests |
| --- | --- |
| Recipes, reachable targets, bounds, irreversible adding | `mixture.test.js` |
| Serve, miss, tries, fresh cup, duplicate and stale intents | `round.test.js`, `gameEngine.test.js` |
| Tilt to flow, dose precision, sample-rate consistency | `tiltPour.test.js`, `precision.test.js` |
| Calibration, angle wrap, grip change | `calibration.test.js`, `pipeline.test.js` |
| Permission, insecure context, missing and stale readings | `sensorSource.test.js`, `motionErrors.test.js`, `motionStatus.test.js` |
| Rotation, page hide, explicit resume | `platform.test.js`, `motionReplay.test.js`, `spill.test.js` |
| Jumps, impacts, swerves, hard swirls | `spill.test.js` |
| Sound, renderer feedback, yolks | `audio.test.js`, `feedback.test.js`, `yolkSwirl.test.js` |
| Reusable motion module | `portable.test.js` |
| Shape scoring | `shapes.test.js` |

`tests/motionReplay.js` feeds scripted readings through the real session, calibration, engine and platform guards. Only the clock, sensor events, window and document are fake. When adding a regression test, break the code on purpose and confirm that the test fails.

## Acceptance

A test build is acceptable when all of these hold on a phone:

1. Motion setup and calibration work.
2. Tilt pours deterministically.
3. Returning to neutral stops pouring immediately.
4. No direct-add button exists.
5. Sensor failure produces a clear paused or error state.
6. History resets on launch.
7. UI, audio and game state stay synchronised.

## Current evidence

**iPhone 17, test.11, reported by the owner on 24 December 2026:** a hard swirl, lock and unlock mid-pour, and stopping at rest all worked. The iOS version and browser were not reported.

**Browser, synthetic sensor:** home, Coffee and Eggs load at 320, 390 and 1280 px without errors, overflow or outside requests. A 45° circular swirl stays active. Denial and sensor loss show an amber **Retry motion** button.

**Not tested on hardware:** rotation, app switching, sound, 3D appearance, frame time, heat and anything on Android. On a WebGPU phone, note `data-fluid` and `data-particles` on the scene canvas.

Record the device, OS, browser, build and result of each phone run. The steps are in the [release checklist](docs/release-checklist.md). Never drop or throw a phone to test a spill.

## Swerve guard tuning · test.11

Synthetic traces showed that the test.10 guard could end an order during a hard circular swirl (45° at 3 Hz), a quick grip change from a deep pour (90° in 200 ms), or one bad reading during an ordinary tilt.

| Setting | test.10 | test.11 | Reason |
| --- | ---: | ---: | --- |
| Net turn that ends an order, within 120 ms | 70° | 95° | Full tilt on both sides spans 90° |
| Middle direction, distance from each end | 8° | 20° | Ordinary tilting must not corroborate a bad reading |
| Jump that pauses | 70° from any reading in 120 ms | 70° from the previous reading | A smooth curve is not a jump |

Known limits:

- Spills are now rare, because the 55° grip limit often pauses first. In a 42-run sweep, a 120° swing in 200 ms during a pour ended 18 orders (30 before). In 150 ms from rest, it ended 3 (14 before).
- With readings every 50 ms or slower, a violent swing may pause instead of ending the order. A very fast swirl can also pause.
- One bad reading during a tilt of about 200°/s can still end an order at some rates.

## Shape scoring · not yet in the game

A synthetic heart stroke, replayed through the real calibration at 8 to 100 ms per reading, from grips of 30°, 60° and 85° and with up to 0.3° of noise, scores within three points. Drawing uses its own gravity projection (`aim`), because the pour mapping bends strokes near upright. No real-phone trace has been scored.
