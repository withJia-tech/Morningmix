# Release checklist

Copy this list for each candidate. Record the result in [DEPLOYMENT.md](../DEPLOYMENT.md) and [TESTING.md](../TESTING.md). Never tick a phone item from simulated sensor output.

## Before deploying

- [ ] Raise the version in `package.json`, `index.html` and both README files.
- [ ] `npm run check`, `npm test` and `npm run build` pass.
- [ ] Rebuild the ZIP files in `downloads/`.
- [ ] Coffee, Eggs and home load at 320 px, 390 px and desktop widths without errors or overflow.
- [ ] No direct-add, undo, reset, subtract or amount control exists.
- [ ] The build makes no outside requests.

## On a phone

Record the model, OS, browser, URL and build.

- [ ] The motion button opens the permission prompt. Allowing it starts calibration.
- [ ] Calibration adds no ingredient.
- [ ] Forward and backward tilt pour. A steeper tilt pours faster.
- [ ] Returning to rest stops the stream immediately.
- [ ] Rolling the wrist swirls without pouring.
- [ ] A hard swirl or quick grip change never ends the order.
- [ ] Lock, app switching and rotation pause, keep the cup and wait for the player.
- [ ] Denied permission and lost readings show a clear message and use no try.
- [ ] Serving a miss uses one try and starts a fresh cup.
- [ ] Menu and recipe switching keep each cup and result. Reload starts again.
- [ ] Sound follows the pour, and mute works.
- [ ] 3D scenes look right, run smoothly and do not overheat the phone.

## Production

- [ ] All seven gates in [DEPLOYMENT.md](../DEPLOYMENT.md#release-gate) pass for this exact build.
- [ ] The owner has approved this build for the named project.
- [ ] The production URL, commit and result are recorded.
