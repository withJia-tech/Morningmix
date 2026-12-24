# Morning Mixer playtest guide

## Try a leaf-like swirl

1. Open Coffee, choose **Phone & grip** and select a phone weight if known. Enable motion and hold still. For a shorter comfortable reach, enable the practice option first.
2. Tilt gently. At 15°, hold for a little over a second to see the first millilitre. Tilt farther to build the base.
3. Keep the tilt steady and rock the wrist in short, smooth arcs. Watch the stream land left and right. Listen for the milk swirl after the first millilitre. It follows the pour and pans toward each turn. A steady sideways lean holds aim and brings the sound back to the steady pour.
4. Narrow the arcs and move through the centre. Return to the calibrated grip to stop. Wait for the colour to settle before serving.

The score in this build measures colour. [Trace the shape](../ROADMAP.md) is a proposed bonus. It has no effect on current scores.

## What informed the design

| Observation or published specification | Application |
| --- | --- |
| [Anna Frodesiak, Latte art leaf](https://commons.wikimedia.org/wiki/File:Latte_art_leaf_-_01.ogv), 1.3–5.3 s, 6.0–8.0 s and 9.3–10.7 s. The barista pours a base, moves the spout close to the surface to form repeated lobes, then lifts away. | Separate dose rate from steering. Keep a moving stream, transient dye trail and surface momentum. |
| [Anna Frodesiak, Latte art flower](https://commons.wikimedia.org/wiki/File:Latte_art_flower_-_01.ogv), 4–7 s and 7.7–10.3 s. Distinct deposits follow a longer pour, with visible lift-offs between them. | Make small additions visible and stop immediately on a return to rest. |
| [Artly Barista Bot](https://artly.coffee/blogs/artly-blog/how-robotics-is-redefining-the-craft-of-coffee-making) describes motion capture, cup alignment corrections and a tulip finish. | Observe the mixture and correct subsequent actions. The test agent has no hidden target quantity. |
| [Perfect Moose Jack and Epic Jack, page 2, items B–E](https://perfectmoose.com/media/66/6a/04/1755590084/PerfectMooseJackEpicJack_TechSpecs_Aug2025_EN.pdf) describes timed steaming, a nozzle positioned to induce swirl, temperature sensing and separate weighing. | Keep the dose ledger independent of vortex visuals and sound. The machine weighs a pitcher. The browser estimates a virtual load. |
| [Apple iPhone 17](https://support.apple.com/en-us/125089) lists 177 g. [BaristaSpace 1.0 Plus](https://www.baristaspace.com/products/stainless-steel-milk-pitcher-jug) lists 250 g for 350 ml. [WPM #77](https://www.wpmcoffee.com/products/77-luke-x-wpm-milk-pitcher) lists 187 g. | Use a named reference pitcher. There is no universal empty pitcher weight. A measured phone mass can include a case. |
| [University of Guelph](https://books.lib.uoguelph.ca/cheesemakingtechnologyebook/chapter/3-3-standardization-of-milk-for-cheese-making/) gives an approximate whole milk density relation. [Ankara University](https://acikders.ankara.edu.tr/mod/resource/view.php?id=168740) gives 2 cP for full cream milk at 20 °C. [Desalination of soy sauce by nanofiltration](https://www.sciencedirect.com/science/article/pii/S1383586609000586) describes a sample with viscosity 2.7 mPa·s. | Starting values for the game only. Product, temperature and aeration change real-world values. |

The two video studies were visual. Their footage and audio are not shipped. The game uses two original, crossfaded mono effects made with Sound. Coffee uses a 4.6-second milk swirl and Eggs uses a 3.25-second swish. Wrist speed and pour rate share one milk loop. Turn direction controls stereo panning. These settings were tuned for feedback. They do not estimate real barista acoustics. Machine comparisons use published descriptions without a physical machine test.

## Rendering choices

The renderer uses native WebGPU with WGSL for the fluid and keeps Three.js WebGL for the vessel. A small asynchronous colour transfer bridges the two. The solver projects a shallow 3D volume onto a cup-local disk. It uses an atomic uniform grid, position-based density corrections, an analytic cylindrical boundary, XSPH viscosity and vorticity confinement. The renderer combines front height and optical thickness, filters the height in two directions, reconstructs normals and shades refracted dye, absorption and reflections. It does not simulate a whole airborne jet, foam chemistry or light passing through a transparent glass.

The high, medium and low solver configurations contain 10,593, 4,711 and 1,785 particles. Hardware defaults to high, with a step down after sustained overload. Software adapters and devices without WebGPU use a damped wave and dye field. WebGL loss pauses the game. Reduced motion avoids the dynamic field. All paths read the same committed volume. The scene canvas exposes its selected renderer in `data-fluid`.

- [Macklin and Müller, Position Based Fluids](https://mmacklin.com/pbf_sig_preprint.pdf) explains density projection, vorticity and viscosity.
- [LinzhouLi, WebGPU Fluid Simulation](https://github.com/LinzhouLi/WebGPU-Fluid-Simulation) describes PBF and screen-space fluid rendering.
- [matsuoka-601, WebGPU-Ocean](https://github.com/matsuoka-601/WebGPU-Ocean) uses MLS-MPM, a distinct solver.
- [Three.js WebGPURenderer and TSL](https://threejs.org/manual/pages/webgpurenderer.html) describes the parallel renderer ecosystem. Keeping the current WebGL scene allows a fallback without migrating the game's existing materials.

## Reproduce the experiment

Run `npm run experiment` for the table or `node scripts/experiment.js --json` for the complete aggregate data. The tests use all 30 dates in November 2026, both recipes and three deterministic sensor profiles. Daily colours can repeat. Each trial uses a fresh in-memory game. Within a trial the five-try limit, motion permission, calibration, tilt processing, bus, engine and serving rules remain active.

The policy compares rounded target and base-mixture RGB values after the same 225 ms interpolation as the scene. It sees these values with a reaction delay, slows near a match and uses more/less feedback on misses. The harness sends simulated beta and gamma events, neutral return and serve. No game state is modified by the policy. Lighting, surface dye, human perception and native sensor timing are outside this test. The agent does not see the target quantity, date or scoring function.

| Simulated profile | Coffee first try | Coffee within five | Eggs first try | Eggs within five |
| --- | ---: | ---: | ---: | ---: |
| 177 g, 50 ms readings, 150 ms reaction | 21/30 | 30/30 | 30/30 | 30/30 |
| 235 g, irregular 65–100 ms readings, 30° fitted reach, 270 ms reaction | 13/30 | 27/30 | 28/30 | 30/30 |
| 145 g, 200 ms readings, 500 ms reaction | 14/30 | 30/30 | 27/30 | 30/30 |

The agent matched **133 of 180** on its first try and **177 of 180** within five. Only **100 of 180** final servings matched the target volume exactly. A colour match allows RGB distance up to 6. All three exhausted orders were short-reach coffee trials. The profiles vary several factors together and cannot isolate a causal effect of mass. Test a gentler finishing motion on physical devices before changing the reach mapping.

At 45° with a 177 g profile and 50 ms readings, the first millilitre arrived at 300 ms. The cup received 8, 18 and 38 ml after one, two and four seconds. At 27.5° it received 3, 8 and 18 ml. These include start-up smoothing and whole-unit rounding. A separate 10-second hold at 27.5° delivered 49 ml across tested cadences. See [motion mapping](motion-mapping.md) for settled rates.

## Browser checks for the candidate

An isolated Chromium run used synthetic orientation readings. The WebGL scene and the forced Canvas fallback both completed practice without dispensing liquid, added milk on tilt, registered no soy on a pure roll and ended the active order on a confirmed swerve. The audio check decoded the actual swish and verified quiet rest, increasing level, reversed panning and silence after sensor expiry.

Forced WebGPU runs on Chromium SwiftShader completed seven frames with 10,593 particles at about 1,131 ms per frame, and 44 frames with 1,785 particles at about 168 ms per frame. The latter exceeded the frame budget. These are short software-rendered checks including the test harness. They do not establish any hardware frame rate. Software adapters are skipped in normal play. Mobile GPU, sensor, weight response and perceived sound still require device testing.
