# Yolk swirl

Added in test.8. Rolling the wrist blends the two egg yolks as a visual effect. Both yolks orbit, shrink and fade into the mixture.

- `src/ui/yolkSwirl.js` adds up the size of accepted roll movement. Reversing direction keeps mixing.
- Forward tilt alone adds soy and leaves the yolks whole.
- Stopped or stale controls freeze the blend.
- Reduced-motion mode fades without orbiting.
- Progress stays in memory while switching recipes. A miss starts a fresh bowl.
- Quantities, tries, score and motion thresholds are unaffected.

About two seconds of full swirl blends the yolks completely. That is a visual choice still to be tuned on a phone. `tests/yolkSwirl.test.js` covers the behaviour with a synthetic sensor.
