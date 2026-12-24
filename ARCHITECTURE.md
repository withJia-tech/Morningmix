# Architecture

```mermaid
flowchart TD
  A[DeviceOrientationEvent] --> B[sensorSource.js]
  B --> C[calibration.js + motionFilter.js]
  C --> D[tiltPour.js]
  D --> E[intentBus.js]
  E --> F[gameEngine.js]
  F --> G[ui/ and audio/]
```

## Layers

| Layer | Responsibility |
| --- | --- |
| `domain/` | Pure rules and calculations, including the shared motion contract |
| `game/` | State machine and intent handling |
| `motion/` | Sensor acquisition, calibration, filtering and intent generation |
| `ui/` | Rendering and presentation only |
| `audio/` | Sound feedback after a user gesture |
| `platform/` | Browser capability guards |

`src/main.js` wires the layers together and calculates no quantities. The README has the full file map.

## Dependency rules

- `domain/` imports nothing browser-specific.
- `motion/` reaches sensor APIs only through `sensorSource.js`.
- `ui/` reads game state and never mutates it.
- `gameEngine.js` is the only writer of game state.
- All motion-derived changes pass through `intentBus.js`.

`npm run check` enforces the import boundaries.

## Intents

Motion code proposes; the engine decides. A proposal looks like this:

```js
{ type: 'POUR', ingredient: 'milk', amount: 1, flow: 0.62, source: 'tilt', epoch, seq, at }
```

The bus copies and freezes each intent and passes it to the engine. The engine checks ingredient, source, portion, flow, freshness, sequence, epoch, lifecycle and available room, and works out for itself how many portions the tilt has earned. A repeated intent adds nothing. `MOTION_CONTROL` and `MOTION_STATUS` use the same bus. Serving and pausing are explicit engine methods.

This protects game state from bugs. It is not an anti-cheat boundary.

## Lifecycle

- Calibration must finish before anything can pour.
- Submit, navigation, page hide, rotation, sensor failure and completion all stop motion. Each stop detaches the sensors, invalidates the epoch and clears partial credit. It keeps the cup and tries.
- Nothing restarts by itself. The player taps to start again and recalibrates.
- A confirmed swerve ends only the active order, with no scored attempt.
- The engine keeps one round per recipe and date in memory. Switching orders never resets one. Reloading clears them all.

## Failure states

| Cause | Runtime state |
| --- | --- |
| Permission denied | `denied` |
| Permission blocked | `permission_blocked`, or `security_restriction` |
| Permission prompt unanswered | `permission_timeout` |
| Unsupported sensor | `unsupported` |
| Insecure context | `insecure` |
| No readings | `no_readings` |
| Stale readings | `stream_lost` |
| Invalid readings | `invalid_readings` |
| Unstable or unfinished calibration | `unstable`, `fit_timeout` |
| Rotation | `rotated` |
| Page hidden | `background` |
| Grip changed | `reposition` |
| Sudden jump or impact | `jolt` |
| Calibration required | `calibration_required`; `calibrating` while in progress |

Each state has its own recovery copy. None falls back to manual pouring.

## Presentation

- Views and sound use committed snapshots and accepted events. They never own an amount or score.
- `scene.js` renders original meshes with vendored Three.js 0.180.0. `sceneFallback.js` covers missing WebGL. Losing the 3D context pauses motion.
- The liquid surface uses a WebGPU particle solver when available, otherwise a CPU wave and dye field.
- One continuous milk loop follows flow and wrist speed. The audio clock silences it if readings stop. Muting or hiding the page stops all sound at once.
- Raw sensor data never reaches the UI or storage. There are no network endpoints or credentials.
