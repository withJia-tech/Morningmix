# Project memory

Decisions and lessons that must survive between sessions. Current numbers live in [motion mapping](docs/motion-mapping.md), evidence in [TESTING.md](TESTING.md) and releases in [DEPLOYMENT.md](DEPLOYMENT.md).

## Locked decisions

- morningmixer is a motion-first, local-only browser game with no build step. `npm run build` only copies files.
- Phone motion is the only way to pour. No button adds milk or soy sauce, even as an accessibility fallback.
- Shake and tilt are one input system. Only tilt and wrist roll are implemented; there is no shake or circular-gesture classifier.
- "Stationary" means back at the calibrated grip. Holding a tilt keeps pouring.
- Coffee and Eggs are both available every day. Each keeps its own cup and five tries until reload.
- History clears on every launch in this testing phase. Never read, change or clear older browser records.
- No API keys, runtime model calls, remote telemetry or paid services.
- The coffee character is a barista. The style is bright, rounded 3D chibi anime.
- Yolks blend irreversibly. Reversing the wrist keeps mixing, and forward tilt alone leaves them whole.
- Only the vessel and liquid move with the phone. The page never rotates itself.

## Lessons

- Rotating the page to fake a portrait lock failed on a real phone.
- Passing synthetic tests did not predict device behaviour. Never report hardware as working without a phone.
- Cancel motion when the page is hidden, not on window blur. The native permission prompt also blurs the window.
- Raw `gamma` flips near upright. Use the gravity projection.
- Test fixtures that copy production wiring drift. Tests and app share `motionSession.js`.
- A test that passes first time proves little. Break the code on purpose and confirm that the test fails.
- Raise the version for every deployed build, so a phone tester can tell which one is loaded.

## Next sprint

- Versioned local daily cache, with migration, validation and recovery designed first.
- Export and import.
- Tilt sensitivity tuned from phone walkthroughs.
- Mascot reactions and richer liquid feedback.
