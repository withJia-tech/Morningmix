# morningmixer

**1.6.0-test.10 — modular, motion-only testing build.**
[**Downloads** · Motion skill, web build, video and results](downloads/)

[Play Coffee on GitHub Pages](https://withjia-tech.github.io/Morningmix/?v=test10#coffee) · [Open Eggs](https://withjia-tech.github.io/Morningmix/?v=test10#eggs)

[Playtest guide and measured results](docs/research-and-playtest.md) · [Motion rules](docs/motion-mapping.md) · [Product roadmap](ROADMAP.md) · [Reusable motion skill](.agents/skills/morning-motion/SKILL.md)

Pick coffee or eggs, calibrate a comfortable phone grip, tilt to pour, move side to side to swirl, and serve when the colour matches. Return to your grip to stop pouring. Motion is the only way to add ingredient: there is no direct-add button and no keyboard pour. History lives in memory and clears on reload; switching recipes keeps each cup.

## Run

The game runs native ES modules in the browser with no bundler. Node 20+ runs the helper scripts; there are no npm dependencies to install.

```sh
npm run check   # syntax, import and architecture-boundary checks
npm test        # node:test suite (synthetic: proves logic, not hardware)
npm start       # local server at http://127.0.0.1:3000/  (--port 3100 to change)
npm run skill   # print task, hardware, safety and recipe settings
npm run experiment  # replay the sensor-driven policy on 180 orders
npm run pack:skill  # make a standalone package in build/morning-motion
npm run build   # copies index.html, src/ and assets/ into dist/ (packaging only)
```

Real phone motion needs a trusted HTTPS origin and a supported phone browser. A laptop's LAN address is not a hardware test. Do not open `index.html` as a file URL.

Every push to `main` runs check, test and build in GitHub Actions, then deploys `dist/` to GitHub Pages (`.github/workflows/preview.yml`).

## Play and reuse

Choose **Phone & grip** to select iPhone 17 or enter a measured weight with case. Leave Unknown for the original smoothing time. Optional reach practice adapts the tilt and roll range. Returning to rest immediately stops pouring. An impact pauses motion when the device reports it. A confirmed violent swerve spills the mixture and ends only that order. After a sensor interruption, **Retry motion** turns amber. Tap it and hold still to recalibrate.

After packaging, use `npm install ./build/morning-motion` in another project or copy the folder to a local skills directory. Import `createMotionInput` from `morning-motion`. The [skill instructions](.agents/skills/morning-motion/SKILL.md) give an independent tray control example. No network service is required.

## How a tilt becomes milk in the cup

Motion code can only **propose** a pour. `gameEngine.js` is the only code that changes the amount, attempts or score. Views and sound only read what the engine publishes.

![morningmixer code map: phone tilt flows through sensorSource, calibration, motionFilter and tiltPour into intentBus; gameEngine, the only writer of game state, validates and commits, then publishes snapshots to the UI and accepted pours with flow to sound; pure domain rules feed the engine, tiltPour and UI colours](docs/code-map.svg)

Teal marks the engine, the only writer of game state. Amber marks pour strength (flow), which picks the milk sound. Dashed lines are shared rules and guards.

<details>
<summary>Same flow as a text diagram</summary>

```mermaid
flowchart LR
  subgraph Proposes
    P[Phone tilt<br/>deviceorientation] --> S[sensorSource.js<br/>permission, stale stream]
    S --> C[calibration.js<br/>angle vs. your grip]
    C --> F[motionFilter.js<br/>smoothing, neutral stop]
    F --> T[tiltPour.js<br/>flow to 1 ml or 1 drop]
    T -- POUR intent --> B[intentBus.js<br/>frozen copy]
  end
  B --> E[[gameEngine.js<br/>only writer: validates, commits]]
  D[(domain/<br/>pure rules)] --> E
  D -. shared thresholds .-> T
  G[platform/<br/>hidden page, rotation] -- stop --> S
  E -- snapshot --> U[ui/<br/>app, hud, scene, liquid]
  E -- control and accepted pours --> A[audio/sound.js]
  A --> A1[soy: gurgle.js]
  A --> A2[swirl.js · milk stream and wrist movement]
```

</details>

`src/motion/motionSession.js` wires the motion stages together (it used to live inside `src/main.js`), so the app and the replay tests run the same code. `src/main.js` only connects the session to the page and decides nothing about quantities. See `ARCHITECTURE.md` for the validation rules, failure states and lifecycle.

## Codebase structure

```text
index.html                  Page shell, CSP (no network), recipe nav (#home, #coffee, #eggs)
src/
  main.js                   Composition root: wires sensors → bus → engine → views; lifecycle stops
  domain/                   Pure rules. No DOM or browser APIs (enforced by check.js)
    recipes.js              Coffee/eggs recipes, portion sizes, daily target per date
    mixture.js              Authored colour ramps; adding ingredient (never subtracting)
    round.js                5 attempts; serving; a miss starts a fresh cup
    scoring.js              Colour distance, match within 6 RGB units, percentage
    motionRules.js          11° start, 10° stop, 45° full flow, elapsed-time integration
  game/
    gameEngine.js           State machine; the only writer of amount, attempts, score
    intentBus.js            Freezes and forwards intents to the engine (single executor)
    sessionHistory.js       In-memory round summaries (cleared on reload)
  motion/
    sensorSource.js         Only file that touches DeviceOrientationEvent; permission, cleanup
    calibration.js          Records your neutral grip; detects grip changes
    motionFilter.js         Smoothing; immediate stop near neutral
    tiltPour.js             Turns flow into bounded POUR intents (pure)
    motionErrors.js         Named failure states and recovery copy
    motionSession.js        Wires sensor → calibration → filter → tilt → bus; start/stop rules
    diagnostics.js          Pure labels for the diagnostics panel (state, permission)
  ui/
    app.js                  Renders engine snapshots; sends user commands
    hud.js, motionStatus.js Tries, amount, motion status and recovery text
    scene.js                Three.js cup / jug / bowl / bottle scene
    sceneFallback.js        2D renderer when WebGL is unavailable
    baristaModels.js        Original 3D meshes built in code
    liquid.js               Bounded 2D dye swirl texture (visual only)
    diagnosticsPanel.js     Development-only motion panel (?diagnostics=1), read-only
    yolkSwirl.js            Eggs: wrist roll blends the yolks (visual only, never un-mixes)
  audio/
    sound.js                Web Audio: chiptune, pour, serve sounds; mute and background stop
    gurgle.js               Synthesised soy-drop bubbles
    swirl.js                One loop per recipe, driven by wrist motion and accepted milk flow
  platform/
    secureContext.js        HTTPS / secure-context check
    visibility.js           Page hide / background → stop motion
    orientationGuard.js     Screen rotation → stop motion, keep cup and tries
    storage.js              Memory only; never reads legacy browser storage
  styles/                   base.css, layout.css, chibi.css
assets/                     Artwork, chibi barista, liquid samples, vendored Three.js (MIT)
scripts/                    check.js, serve.js (dev only), build.js
tests/                      node:test suites per layer, pipeline seams, motion replay harness
docs/                       code-map.svg, engineering-notes.md, motion-mapping.md, ui-style-guide.md,
                            release-checklist.md, yolk-swirl-note.md
```

### Boundaries `npm run check` enforces

- `domain/` imports nothing outside `domain/`; `domain/` and `tiltPour.js` use no browser APIs.
- `game/` does not import `motion/`, `ui/` or `audio/`.
- `ui/` does not import `game/` or `motion/` (except the read-only `motionErrors.js`).
- Only `sensorSource.js` touches device sensor APIs.
- Nothing in `src/` uses `localStorage`, `sessionStorage`, `indexedDB`, `fetch`, `XMLHttpRequest` or `WebSocket`.

## Motion diagnostics (development only)

Add `?diagnostics=1` to the page address, before any `#`, for example
`https://withjia-tech.github.io/Morningmix/?diagnostics=1#coffee`. A small panel then shows:

- browser motion permission
- reporting rate, grip noise, reach, stated phone weight, loaded tool weight and response time
- tilt from your calibrated grip and the filtered pitch
- the motion state: off, starting, neutral, pouring, paused or blocked
- pour intensity
- the last action sent to the game engine, and whether it was accepted

The panel is off without the flag. It reads a frozen copy of the current values: it cannot change the game, keeps no history, stores nothing and sends nothing. Taps pass through it.

## Sound

Sound starts after your first tap and stops on mute, background, menu and completion. Roll the phone to hear the liquid move toward that side. Rolling alone adds nothing.

| Pour | Sound |
| --- | --- |
| Milk (coffee) | The first accepted millilitre starts a soft, continuous swirl. A steeper pour makes it a little louder and faster. Return to your grip to let it fade. |
| Soy (eggs) | Accepted drops make a short bubbly gurgle at most once per 450 ms. |

## Validation status

Automated checks and tests are synthetic: they prove logic, not hardware. Browser and deployment evidence is recorded in `DEPLOYMENT.md` and `docs/release-checklist.md`. Physical iPhone acceptance (motion, sound, 3D rendering) is still pending. Treat this as a testing candidate, not a verified release.

## Read first

- `AGENTS.md`: rules for anyone (or any agent) changing the code.
- `PRODUCT.md`: brief and labelled implementation decisions.
- `ARCHITECTURE.md`: authority, data flow, lifecycle and state ownership.
- `TESTING.md`: evidence standards and the real-phone walkthrough.
- `MEMORY.md`: decisions, regressions and open questions.
- `REFERENCES.md`: source provenance and platform documentation.
- `docs/engineering-notes.md`: motion engineering notes (diagnostics, replay, yolk swirl), with findings and lessons.
- `docs/motion-mapping.md`: exact thresholds and intent semantics.
- `docs/ui-style-guide.md`: visual rules and asset provenance.

There are no runtime model calls, API keys, logins, remote analytics, persistent cache, undo, reset controls, subtraction or amount sliders. Existing browser-local records are never read, changed or cleared.
