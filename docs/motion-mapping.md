# Motion and dosing contract

## Calibrating the phone

Use portrait orientation on HTTPS. Tap Enable motion, grant orientation access and hold still for at least five readings over 400 ms. Calibration averages a stable window within 4° of the starting reading, including across the ±180° wrap. A movement restarts the window. The profile contains the approximate reporting rate and RMS angular noise. A pause clears the profile. Nothing persists after reload.

Optional **Fit my reach** adds a practice tilt of at least 20°, then a side roll of at least 10°. Return within 5° of rest after each movement. Neither movement can dispense liquid. Each stage has 15 seconds. Practice maps the demonstrated pitch range above 10° to the usual range ending at 45° and the observed roll to a 25° reference. It never shrinks the stop zone. The default skips practice.

The sensor adapter accepts finite beta within ±180° and gamma within ±90°. It calculates time on receipt. The input stage reconstructs gravity as `(cos β sin γ, sin β, cos β cos γ)`. Lateral tilt comes from the first component. Pitch uses the projection on the other two axes near vertical and blends back to beta between 10° and 20° from vertical. Relative angles use the averaged grip. No compass or positional tracking is needed. A small twist through upright no longer looks like an extreme roll.

## Weight and response

The browser cannot weigh a phone. **Phone & grip** accepts the 177 g iPhone 17 preset, a measured phone-plus-case mass in grams, or Unknown. The choice is shared by both recipes in this launch. No user agent lookup or device fingerprint is used.

```text
remainingMl = loadMl − acceptedUnits × mlPerUnit
toolG = tareG + remainingMl × densityGPerMl
responseMs = clamp(100 × sqrt(toolG / phoneG), 70, 220)
alpha = 1 − exp(−elapsedMs / responseMs)
filteredPitch += alpha × (targetPitch − filteredPitch)
```

An unknown phone uses 100 ms. This is a bounded feel adjustment. It does not reproduce the torque of a real pitcher or insert a delayed input queue. The 350 ml pitcher weighs 250 g empty in this model. Its initial 150 ml of milk weighs 154.5 g. A 177 g phone therefore starts with a 151 ms time constant. The response gets quicker as the pitcher empties. Roll has a separate 100–150 ms filter and a noise gate calibrated to the measured hand and sensor jitter.

## Angle, time and amount

An absolute raw tilt of at least 11° starts the pour. Once started, it continues down to 10°. Returning to 10° or less cancels flow and fractional credit on that reading, even when the tool is heavy. Increasing tilt in either direction increases rate. With standard reach the settled milk rates are as follows.

| Tilt from rest | Milk per second |
| --- | ---: |
| 0–10° | 0 ml |
| 15° | 1.43 ml |
| 27.5° | 5 ml |
| 45–55° | 10 ml |

For a neutral, stale or inactive input, the rate is zero. Otherwise the dimensionless flow is `clamp((abs(filteredPitch) − 10) / 35, 0, 1)`. A tunable viscosity factor of `min(1, sqrt(2 / viscosity))` scales the dispenser rate. Its reference is whole milk at about 20 °C. This approximation is for gameplay. A real flow rate also depends on the spout, liquid head, temperature and foam.

| Order | Container and initial contents | Tool and starting load | Viscosity | Dose and limit |
| --- | --- | --- | ---: | --- |
| Coffee | 6 US fl oz (177.44 ml), 30 ml espresso | 350 ml pitcher, 150 ml milk | 2 mPa·s | 1 ml at up to 10 ml/s, 147 ml added |
| Eggs | 120 ml tray, two eggs modelled as 100 ml | 150 ml dispenser, 75 ml soy | 2.7 mPa·s | 1 drop (0.05 ml) at about 1.72 drops/s, 30 drops added |

The egg tray, drop size, dispenser tare (110 g), soy density (1.16 g/ml), starting amounts and response constants are editable design assumptions. Capacity, load and the seasoning limit each constrain the maximum. Existing targets that fit are retained. Oversized daily targets wrap into the reachable range. Edit `src/domain/recipes.js` and check the computed values with `npm run skill`.

The mapper and engine each integrate the mean of consecutive flow samples times the elapsed seconds and effective rate. A 250 ms interval can earn multiple single-millilitre proposals. Fractional credit carries across valid intervals. A proposal consumes exactly one earned dose for the current timestamp. Unused whole doses expire on the next control. The engine checks epoch, increasing sequence and control time, source, freshness, ingredient, dose, pitch, flow and available room. Only it changes amounts or attempts. Every accepted change updates the mixture and level. The first accepted millilitre starts the milk sound, which follows the flow continuously until it stops. Soy sounds are spaced at least 450 ms apart. Raw stop takes priority over integrating the last interval.

## Swirl, spills and interruptions

Roll aims left or right. Pitch sets near or far aim. Filtered roll speed determines signed vortex strength, capped at 200°/s for full strength. It drives the surface, yolks and liquid recording. Reversing the wrist reverses circulation while accumulated blending remains. Swirl alone cannot add liquid.

| Event | Result |
| --- | --- |
| No first reading for 8 s, a missing or non-increasing interval, gap over 250 ms, invalid input or permission failure | Stop and explain recovery |
| Rotation, ordinary grip change beyond 55°, context loss, page hidden or pagehide (including screen lock when signalled) | Pause, keep amounts and attempts, recalibrate explicitly |
| A jump of at least 70° between neighbouring readings, or an uncorroborated net turn of at least 95° within 120 ms | Pause as a precaution |
| Optional acceleration including gravity of at least 35 m/s², or below 2 m/s² for at least 75 ms following a plausible gravity reading | Pause as a precaution |
| Net gravity direction change of at least 95° within 120 ms, with a corroborating middle direction at least 20° from each end along the same arc | Spill and end this order immediately, with no fabricated serving or score |
| Submission, completion or navigation | Invalidate the epoch and stop sensing |

The 95° limit sits above the 90° between full tilt on either side, so a swirl or pour within that reach cannot spill at any speed. The crash rule is active only after calibration. A crash persists for that order and date across navigation in the current launch. The other recipe remains playable. The acceleration signal is optional and never grants a dose. Some devices expose only orientation, so a fall without rotation may be invisible. The browser cannot identify every physical drop or distinguish a lock from an ordinary page hide. Do not test by dropping a device.

The guards discard temporary samples and release listeners and timers on stop. The 120 ms safety window and calibration data are never logged or uploaded. The read-only panel at `?diagnostics=1#coffee` shows current sensor state, grip noise, cadence, reach, weight, response time, tilt, flow, last action and amount.
