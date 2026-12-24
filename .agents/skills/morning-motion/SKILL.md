---
name: morning-motion
description: Add session-calibrated motion, virtual tool weight and safe tilt input to a browser game. Inspect Morning Mixer settings or measure a simulated agent through its real motion pipeline.
---

# Morning Motion

Use the package root containing `scripts/skill.js` and `src/motion/portable.js`. In the Morningmix checkout this is the repository root. In the portable distribution it is this skill's folder. Node 20+ runs the reference task without installing dependencies.

## Inspect and run

1. Run `npm run skill` for the current hardware, thresholds, tools, tasks, vessels, viscosity and scoring settings. The recipe module is authoritative.
2. Run `npm test` and `npm run experiment`. For machine-readable output run `node scripts/experiment.js --json`.
3. Report attempt counts, first-try matches, eventual matches, exact amounts, failures and physical units. State that the clock, sensor events and base-colour perception are simulated. Never imply the results are physical phone tests.
4. The reference agent may request motion, move via orientation samples, return to its starting grip and serve. Give the policy rounded, delayed visible colour channels and more/less feedback. Never pass it target quantities, dates, scoring functions, an engine handle or a bus.

## Integrate another game

Use `src/motion/portable.js` as the entry point. A phone browser needs HTTPS, portrait orientation, a tap to request permission and a working orientation stream. Select a known mass or enter the total grams of phone and case. Omit it if unknown. A kitchen scale is optional. Avoid device fingerprinting.

```js
import { createMotionInput } from './src/motion/portable.js';

// Example of a balance game with a virtual tray. The host owns its physics.
const input = createMotionInput({
  toolWeight: () => 320,
  onState: state => { statusLabel.textContent = state; },
  onInput: sample => {
    tray.side = (sample?.roll ?? 0) / 45;
    tray.forward = (sample?.pitch ?? 0) / 45;
  }
});
enableButton.onclick = () => input.enable({ massG: 177, fit: false });
pauseButton.onclick = () => input.stop();
// Call input.dispose() on scene exit.
```

For a mobile game with a bundled JS runtime, copy the module with its relative imports or install the local package with `npm install ./morning-motion` and import from `morning-motion`. The adapter has no rendering, audio, recipe, scoring, analytics or storage dependency. Use `Grip` directly if the host supplies sensor readings. Call `grip.sample({ pitch, roll, at }, toolG)` with portrait beta, gamma in degrees and strictly increasing monotonic milliseconds. Reset on interruption. Never integrate missing time.

Show the calibration status. Hold steady for at least five readings over 400 ms. With `fit: true`, show the `fit_tilt` and `fit_roll` prompts. Tilt at least 20° and return, then roll at least 10° and return. No action occurs in practice. Motion produces filtered degrees, signed roll speed in degrees/s, a stopFlow flag and a response time in ms. A null input means immediately stop applying force. Treat denied, absent, rotated, hidden, stale, out-of-range and malformed inputs as stopped. Require an explicit restart.

## Adapt physical settings

The host supplies its current virtual load in grams. Use `responseForMass(toolG, phoneG)` to estimate the bounded smoothing time. Virtual mass falls only after the host accepts an action. Use the response as a tuning estimate. Orientation does not measure weight, translation, foam or real fluid volume.

For Morning Mixer, edit the two recipe records in `src/domain/recipes.js` to change vessel capacity, initial fill, tool tare, load, density, viscosity, dose limit, portion and rate. Re-run the reachability tests after changes. Keep the game motion-only. Engine acceptance is the sole source of volume, score and attempts. Returning to raw neutral, pausing or interrupting cancels residual flow. Swirl is feedback only.

## Verify

On real devices compare a steady hold, tiny 15° pour, 27.5° half flow, 45° full flow, crossing upright, side-only motion, rotation and stream loss. Record only summaries and the chosen hardware profile. Do not persist sensor streams or covertly identify the device. For the reference game, use `?diagnostics=1#coffee` to see the current readings.

## Interruptions and optional rendering

The portable adapter sends a null control on stop. A single anomalous jump or suspected impact sends `jolt`. A corroborated rapid turn sends `crashed`. Let the host decide whether to end a round. In Morning Mixer the latter ends the order immediately, and lock or page hide pauses it. The extra acceleration signal is optional. Exercise drop and swerve conditions with replay only.

The optional `morning-motion/fluid` export provides `createParticleSurface` for a cup-shaped 3D layer. Use it only in a presentation adapter. Handle a null result, rejected creation or device loss by retaining a lighter renderer. Dispose it on scene exit. The host supplies timing, signed drive, tilt, aim, visible RGB colours, viscosity and fill. Call `inject()` only after the host commits a dose. The game source in `src/ui/liquidSurface.js` demonstrates the texture bridge.
