# Product brief — morningmixer

## Promise

A small, satisfying daily motion game: tilt your phone to pour the right amount of milk or soy sauce and match the target colour.

## Core loop

1. Open the daily order.
2. Calibrate a comfortable neutral phone grip.
3. Tilt to pour milk or soy sauce.
4. Move side to side to swirl.
5. Serve the mixture.
6. A scored miss consumes one attempt and starts a fresh cup.

## Input rules

- Motion is mandatory for gameplay.
- Shake and tilt are not separate modes. One motion controller interprets both.
- Direction, angle and movement intensity determine pour and swirl.
- Neutral grip stops pouring immediately.
- No direct-add button exists.

## Current behaviour

- **Orders:** Coffee and Eggs are available every day, each with its own daily target and five tries. A match or the fifth try ends the order.
- **Navigation:** `#home`, `#coffee` and `#eggs` are direct links. Switching stops motion and keeps each cup, its tries and its result. Reloading starts again.
- **Pouring:** milk comes in 1 ml steps and soy in whole drops. Phone weight and practised reach adjust the response. See [motion mapping](docs/motion-mapping.md).
- **Interruptions:** screen lock, rotation, a sudden jump or an impact pauses the game and keeps the cup. The player must restart and recalibrate. A confirmed violent swerve ends that order without a score.
- **Unsupported devices:** a message explains the problem. There is no other way to pour.
- **Yolks:** wrist roll orbits, shrinks and fades the yolks. Full-strength swirling takes about two seconds. This never changes amount, score or tries, and a fresh bowl starts with whole yolks.
- **Sound:** synthesised music, milk swirl and soy gurgle start after a tap. One switch mutes everything.
- **Graphics:** play scenes use original 3D models. Without WebGL, a labelled simpler view stays playable.
- **Reduced motion:** decorative movement is removed and yolks fade in place.

## Experience direction

Bright, rounded, 3D chibi anime:

- Candy colours and warm food palette
- Oversized chibi barista mascot
- Toon shading, soft shadows, glossy highlights
- Bouncy spring animations
- Playful pour, swirl, success and miss feedback

## Out of scope for now

- Login and cloud saves
- Remote analytics
- API keys and AI runtime calls
- Undo, reset, subtraction or amount sliders
- Persistent daily history

The [shape-tracing bonus](ROADMAP.md) is planned. It will not affect the colour match.
