# Testing policy

## Automated tests

Run:

```sh
npm run check
npm test
```

Cover:

- Recipe and target reachability
- Mixture bounds and invalid input
- Irreversible ingredient addition
- Serve, miss, attempt consumption, fresh cup
- Tilt-to-flow mapping
- Deadband and maximum flow
- Calibration and recalibration
- Angle wraparound
- Stale sensor readings
- Grip-change pause
- Rotation interruption
- Permission and insecure-context failures
- Intent bus prevents duplicate pours

## Evidence levels

| Evidence | Proves |
|---|---|
| Unit tests | Pure logic and state transitions |
| Browser simulation | UI wiring and synthetic sensor behavior |
| Real-phone walkthrough | Actual sensor, permission, rotation, and comfort behavior |

Synthetic tests do not prove retention, enjoyment, or hardware compatibility.

## Current acceptance

A test build is acceptable when:

1. Motion setup and calibration work.
2. Tilt pours deterministically.
3. Neutral return stops pouring immediately.
4. No direct-add button exists.
5. Sensor failure produces a clear paused/error state.
6. History resets on launch.
7. UI, audio, and game state remain synchronized.

## Coverage and current evidence

The policy above preserves the supplied requirements. Run commands from the `morningmixer/` project directory on Node 20+. No dependency installation is required. Version `1.6.0-test.3` has 57 passing synthetic tests and passing syntax/import/architecture checks. These results do not mark the complete acceptance criteria passed.

| Required coverage | Test files / evidence |
| --- | --- |
| Recipe reachability, bounds, invalid input, irreversible addition | `tests/mixture.test.js`: both recipes over a full year, positive-only addition and capped quantities |
| Serve, miss, attempts, fresh cup, completed result | `tests/round.test.js`, `tests/gameEngine.test.js` |
| Mapping, deadband, full flow and maximum rate | `tests/tiltPour.test.js`: exact ±10° deadband, ±27.5° half flow, ±45° full flow, milk cap at 10 ml/s |
| Update-rate consistency | `tests/tiltPour.test.js`: 50, 100, 125, 200 and 250 ms sample intervals integrate the same sustained flow |
| Calibration, recalibration, wraparound and grip pause | `tests/calibration.test.js`, `tests/pipeline.test.js`: fresh neutral grip, wrapped deltas, pause beyond ±55° |
| Stale input | `tests/sensorSource.test.js`, `tests/tiltPour.test.js`, `tests/gameEngine.test.js`: 250 ms boundary, older readings, stopped streams and cleared partial credit |
| Rotation / background interruption | `tests/platform.test.js`, `tests/gameEngine.test.js`: preserve cup/tries, invalidate input epoch, no automatic restart |
| Permission / secure context | `tests/sensorSource.test.js`, `tests/motionErrors.test.js`: denial, blocked/security error, unsupported API, insecure context, timeouts and late grant cancellation |
| Duplicate pours through intent bus | `tests/gameEngine.test.js`: publish the same intent twice; only one quantity change and one accepted-pour notification |
| Complete deterministic pipeline | `tests/pipeline.test.js`: sensor → calibration/filter → mapping → intent bus → engine |
| UI/audio event contract | `tests/gameEngine.test.js`: presentation subscribers receive committed state only for accepted pours; actual rendering/audio still require browser validation |

The intent bus has one engine executor. Duplicate detection and authoritative state protection live in that executor; the regression test publishes through the bus and checks the resulting state and notifications. Avoid adding an independent mixture or score inside the bus or UI.

## Acceptance status

| Acceptance criterion | Current status | Missing evidence |
| --- | --- | --- |
| Setup/calibration | Synthetic lifecycle and calibration tests pass | Browser and real-phone permission/calibration walkthrough |
| Deterministic tilt pouring | Pure mapping and complete-pipeline tests pass | Browser wiring and physical sensor behavior |
| Immediate neutral stop | Symmetric neutral cutoff and credit-reset tests pass | Visible stream and comfortable physical stop on phone |
| No direct-add control | Source contains no direct-add button or input path | Browser control inspection |
| Explicit sensor failures | Bounded state codes and recovery copy tested | Visible recovery behavior in browser/phone |
| History resets on launch | New engine/store has empty history; no browser persistence access | Reload in browser and confirm older storage sentinels remain unchanged |
| UI/audio/state synchronization | Accepted state/event contract tested | Rendered amount, liquid, controls and audible feedback observed together |

The renamed build has a desktop browser smoke check: home/order rendering, explicit insecure-context error, serving consumes one attempt, menu/resume preserves attempts, and reload starts a fresh session. Browser sensor simulation and real-phone testing remain pending. Do not label Node pipeline tests or this UI smoke as hardware verification. See docs/release-checklist.md for remaining viewport/audio checks.

## Phone walkthrough and evidence record

Use a separate trusted HTTPS preview and record its exact deployed build identifier, device, OS, browser, date and each observed result. Test enable/allow → steady calibration → forward/backward tilt → neutral stop → side-to-side swirl → pause/re-enable → submit → menu/resume → completion. Repeat denial, no-data/stream-loss recovery, page hide/return and rotation interruption. No sensor failure should consume a try.

Use disposable test state; never clear the user's old stored data. Do not publish synthetic sensor fixtures or add a test pour button. Check layouts at 320px, 390px and desktop widths, reduced-motion behavior, and synchronized visual/audio feedback. The release checklist and explicit production approval rule in DEPLOYMENT.md still apply.

## test.4 presentation evidence — 4 November 2026

Added five audio lifecycle/waveform tests: gesture/round gating and single scheduler, immediate mute cleanup, late-resume/background suppression, no catch-up burst, and finite non-clipping gurgles at 44.1/48 kHz. Existing 57 logic tests are retained.

Cloud Chromium smoke checks exercise round opening, sound on/off, insecure-context retry and labelled WebGL fallback. A disposable, excluded fixture checks coffee at 390px and eggs at 320px, accepted-portion presentation and neutral stop. Three.js cannot create a GPU context in this browser (`GL_RENDERER = Disabled`); therefore live 3D rendering is unverified. A separate software projection of the original meshes inspected shape and framing only. The narrow component check is not a complete physical mobile viewport test.

Real-device checks still required: 3D cup/jug and bowl/bottle appearance, actual audio balance/gurgle timbre, screen rotation, immediate neutral stream stop, and a full tilt/swirl walkthrough on iPhone. The native audio timer-binding issue found in browser QA was corrected before packaging. No synthetic sensor or direct-add fixture is deployed.

## test.5 navigation evidence — 4 November 2026

65 tests pass. Three additional engine regressions cover cross-recipe mixture/attempt retention and invalidated sensor epochs, completed orders not regaining attempts, and date/session isolation.

Browser smoke: Coffee top navigation and home card open Morning coffee; after a miss Coffee has four tries; switching to Eggs shows five; Back returns to Coffee with four; home/logo and the Coffee card preserve those four; the current link has `aria-current=page`. The user reported that the egg experience works. Sensor mapping, audio and 3D assets are unchanged in this update.

## test.7 motion diagnostics and replay — 8 November 2026

**Replay harness.** `tests/motionReplay.js` feeds scripted sensor readings through the same modules the app runs: motion session, sensor source, calibration, filter, tilt mapper, intent bus, game engine, orientation guard and visibility observer. Only the clock, the sensor events, the window and the document are fake. Each step returns a frozen diagnostics snapshot, so a run is a trace that can be compared exactly. Thresholds come from `MOTION_RULES`; none are restated.

`tests/motionReplay.test.js` checks:

1. neutral grip, no pour
2. deadband in both directions and at its edge, including the first reading after returning from a pour
3. beyond threshold: intensity (|tilt| − 10) ÷ 35 and a rate within 2 portions/s; backward tilt matches; full tilt caps at 1
4. permission denied or blocked: no listener, no pour, reported as blocked
5. rotation: immediate listener removal, cup kept, no try used
6. page hidden: immediate stop; a reading that arrives between hiding and the event cannot pour
7. two runs of one script from fresh starts give identical traces

Two more tests check that the diagnostics are a read-only copy and that the panel is off without `?diagnostics=1`.

**Mutation check (how the tests were validated).** Three plausible regressions were injected one at a time. At first only one was caught. Returning to exactly the deadband edge and rotation leaving the sensor attached both survived. The first gap was that the test never returned from a pour; the second was that the engine's epoch check hid the bug on the next reading. The tests were tightened to check those moments directly. All three regressions are now caught, with no production code changed for them.

**Known limitations found**

- *Near-upright tilt.* Resolved in test.9. The former TODO now asserts active motion and committed milk through the vertical transition.
- *No-sensor browsers.* Desktop Chromium sends one trusted `deviceorientation` event with null values when no sensor exists. The app reports that as `invalid_readings` ("The sensor sent invalid readings") rather than `unsupported`. Seen through the diagnostics panel; the behaviour is unchanged from before test.7.
- The replay drives `beta`/`gamma` values, not hardware. Real-phone acceptance is still required.

## test.8 yolk swirl integration — 8 November 2026

The yolk-swirl candidate (built from test.5) was merged onto test.7. The test.6 big milk pour sound, the test.7 diagnostics (`?diagnostics=1`) and the personal-data cleanup are kept. The candidate's own `?motionDebug=1` panel and replay fixture were not merged, at the owner's choice. Its fifth swirl test was ported to the shared replay harness, so it now runs the app's real motion-session wiring.

- **Automated:** `npm run check` passes (49 JS files). `npm test` runs 82 tests: 81 pass, 0 fail, 1 TODO (the near-upright limitation from test.7).
- **Mutation check:** three injected swirl regressions were all caught. They were reversing the wrist un-mixing the yolks, stale controls still blending, and the pipeline losing roll speed.
- **Browser (headless Chromium, 390 px, simulated sensor; the 3D scene rendered):**
  - Eggs starts with two intact yolks; forward tilt added 3 drops with the yolks intact.
  - Wrist roll near the grip dissolved the yolks and added no soy and used no try.
  - Coffee and back kept both the cup and the blend.
  - Serving a miss used one try and returned intact yolks in an empty bowl. No page errors.
- **User-reported iPhone result, carried from the candidate's notes** (exact tested URL, build and iOS version unconfirmed): permission, calibration and the neutral stop worked, and the overlay did not obscure gameplay. Swirl was not visible in the yolk or milk animation. This build addresses the yolks; the coffee/milk swirl visuals are unchanged and remain open.
- **Not verified:** real-phone swirl feel and timing (about 2 s at maximum swirl is an initial tuning choice), and GPU rendering on a real device.

## test.9 acceptance

Run `npm run check`, `npm test`, `npm run experiment`, `npm run build` and `npm run pack:skill`. Run `npm test` again inside the standalone package. The replay matrix includes 12 regular sample periods and an irregular pattern. Precision tests compare committed amounts, not attempted messages. The old upright TODO is a required pass.

For phone acceptance use [the playtest guide](docs/research-and-playtest.md) and [the roadmap checklist](ROADMAP.md). Verify that a brief 15° tilt registers a millilitre, 10° stops immediately and roll alone adds nothing. Compare the chosen weight with an actual scale, then check perceived response. Verify lock and unlock preserve the cup without automatic resume. Simulate crashes and possible drops in `tests/spill.test.js` only. Never drop hardware to test.

On a WebGPU phone check the scene canvas for `data-fluid` and `data-particles`. Record the selected tier, typical and worst frame times, thermal behaviour and any fallback. The software renderer confirms shader execution only.

## test.10 milk sound and motion recovery

In Chromium with synthetic orientation, both 320 × 568 (Canvas fallback) and 390 × 844 (WebGL) showed an amber **Retry motion** after denial and sensor loss. A retry returned the action to green. Both recipes kept the button on screen. Text contrast was 8.2:1.

A gentle pour followed by a steep pour used one 4.6-second looping buffer across multiple accepted millilitres. Returning to neutral ended it. Offline Web Audio checks confirmed increasing level, reversed stereo balance and silence after control expiry. Soy retained its 0.38-second drop effect.

On a physical iPhone, compare a steady 15° tilt with a steeper tilt, listen across a loop boundary, then return to rest. Check the speaker level, the fade, the sound toggle and recovery after locking the screen. These hardware checks are pending.

## Swerve guard tuning · test.11

Synthetic traces through the test.10 guard showed three problems. A hard circular swirl (45° at 3 Hz) and a quick grip change from a deep pour (90° in 200 ms) could end the order. One implausible reading during an ordinary 100°/s tilt could also end it, because 8° of normal movement counted as corroboration.

| Setting | test.10 | test.11 | Reason |
| --- | ---: | ---: | --- |
| Net turn that ends an order, within 120 ms | 70° | 95° | Full tilt on both sides spans 90° |
| Middle direction, distance from each end | 8° | 20° | Ordinary tilting must not corroborate a bad reading |
| Jump that pauses | 70° from any reading in 120 ms | 70° from the previous reading | A smooth curve is not a jump |

`tests/spill.test.js` replays these cases through the real session and engine at up to four reading rates (8 to 50 ms). It also covers unlock and return to portrait: neither resumes alone, and a fresh calibration keeps the cup. The swirl, grip-change and bad-reading tests fail on the old guard.

**Known limits.** The guard is now harder to trigger: a swing under 95° in 120 ms no longer ends an order. The 55° grip limit often pauses the game first, so spills are now rare. In a 42-run sweep, a 120° swing in 200 ms during a pour ended 18 orders (30 before). The same swing in 150 ms from rest ended 3 (14 before). With readings every 50 ms or slower, a violent swing may pause instead of ending the order. Under sparse readings a swirl at 4 Hz, or at 3 Hz with 100 ms readings, can still pause. A bad reading during a very fast tilt (about 200°/s) can still end an order at some rates. These traces model wrist motion.

**Phone evidence.** The owner reports swirl, lock and stop OK on an iPhone 17 with test.11 (iOS version and browser not reported). Android, rotation and app switching are untested.

## Shape scoring · not yet in the game

`tests/shapes.test.js` covers the first three acceptance checks for the shape bonus in [the roadmap](ROADMAP.md). It includes a synthetic heart stroke replayed through the real calibration at 8 to 100 ms per reading, from resting grips of 30°, 60° and 85°, with up to 0.3° of noise. Scores stay within three points.

The first replay lost about nine points near upright, because the pour mapping blends two pitch measures there. Calibration now also returns `aim`, a gravity projection for drawing only. Pour pitch and roll are unchanged. No screen uses the score yet, and no real-phone trace has been scored.
