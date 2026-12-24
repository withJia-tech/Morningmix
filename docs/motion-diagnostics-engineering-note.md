# Alternative diagnostics candidate — not merged

A second design for the test.7 brief, built from test.5 as an observer of engine snapshots (`?motionDebug=1`). It was not merged, to avoid having two panels. The merged design is in the [engineering notes](engineering-notes.md). This note keeps its evidence.

## Injected regression

In a disposable copy of `src/motion/motionFilter.js`, `if (neutral) this.pitch = pitch;` was removed and `stopFlow: neutral` was changed to `stopFlow: false`. The replay test for immediate neutral return failed, because smoothing kept residual pitch and flow. Restoring both lines fixed it.

## First iPhone report — 8 November 2026

- **Passed:** permission, calibration and neutral stop worked. The overlay did not hide the game.
- **Failed:** swirl was not visible in the yolks or the milk.
- **Unknown:** the exact URL, build, iOS version and browser.

Yolk blending was added in test.8 and the milk surface was rebuilt in test.9. The owner reported swirl OK on an iPhone 17 with test.11.

## Hosting audit — 8 November 2026

GitHub Pages was serving test.6 from commit `d78cac6`, without this candidate. The ChatGPT-hosted copy returned a test.5 page, and a further request was refused, so the build used for the iPhone report could not be confirmed.
