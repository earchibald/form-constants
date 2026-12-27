# Form Constants

Form Constants is a five-minute fly-through for the Meta Quest 3 web browser where the two Touch controllers are an instrument: everything you do bends picture and music together and springs back on release, while everything rhythmic lands on the beat at 96 beats a minute. There are no video or audio files and no build step: plain static files use WebXR, three.js, hand-written shaders and WebAudio to generate the ride live from time, a seed and a dozen sliders. Every seed is a different ride, and the address bar always holds the current seed, sliders and loop of tapped-in notes, so a link is a saved ride.

## Ride it

Open https://earchibald.github.io/form-constants/ in the Quest 3 browser and choose "Enter VR". Without a headset, the same page plays flat in any desktop or phone browser.

Adding `?res=1.3` to the address sharpens the picture from the `1.1` default. Lower it if frames run late; the page reports late frames after each ride.

## Controls

| Control | What it does |
| --- | --- |
| Right trigger | **Sing in light**: Harder is louder; firm pull sends a wave |
| Right hand height | **Note pitch**: High hand high note, always in key |
| Left trigger | **Surge**: Stretch ahead faster and open the bass |
| Grip (either hand) | **Grab the world**: Bend path and pitch; push out to widen |
| Both grips | **Giant or ant**: Pull apart to stretch, push in to shrink |
| Left stick up/down | **Density**: Busier or sparser music and wall relief |
| Left stick left/right | **Helix twist**: Twist a helix and shift melody in key |
| Right stick left/right | **Shift colour**: Shift the colours and the sound's tone |
| Right stick up/down | **Lustre**: Metallic lustre and brightness of sound |
| A | **New seed**: Re-knit into a new world on the next bar |
| B | **Tap loop note**: Add a spark to the loop at hand height |
| X | **Next act**: Cue on the bar; press again to cancel |
| Y (hold) | **Hold breath**: Hush the beat while held; let go to drop |
| Left stick click | **Undo loop note**: Undo last note; hold to clear the loop |
| Right stick click | **Keep colour**: Lock the colour you have bent to |
| Both stick clicks together | **Menu fallback**: Open the menu if the menu button fails |
| Menu button (left controller) | **Menu**: Open or close the menu without stopping |

The menu button on the left controller opens and closes the menu; if that button does nothing, pressing both sticks in together also opens it. Point and pull a trigger, or move with a stick and press A; B closes. The ride and music carry on behind the menu, turned down, unless you choose Pause. It holds pause, next act, new seed, the sliders, a page showing the controls, and leave VR.

| Bare hands | What it does |
| --- | --- |
| Pinch | **Wave of light**: Pinch, palm facing away, to send a wave |
| Pinch and hold still (0.7 s) | **Hand menu**: Pinch and hold still for the menu |
| Pinch with both, pull apart | **Stretch space**: Two-hand pinch and pull stretches space |

Keep your palms facing away from your face when you pinch; a pinch with the palm towards your face belongs to the Quest itself, so the ride ignores it.

Desktop keys: `Space` pauses, left and right arrows skip four bars, `P` new seed, `N` next act, `T` controls, `3` side-by-side 3D, drag to look, click sends a wave, hold `Shift` to surge, `A S D F G H J K` tap notes into the loop, `Backspace` takes one back, and hold `B` to hold your breath.

## The ride and its tricks

| Time | Act | Trick |
| --- | --- | --- |
| 0:00 | Ignition | Nested dodecahedra that double in size forever, one shell every two bars. |
| 0:20 | Form Constants | Kluver's hallucination shapes. The cortex maps the visual field log-polar, so rings, rays, spirals and honeycombs are all plane waves; the wall is a sum of them (Bressloff, Cowan et al. 2002). |
| 1:05 | Giant / Ant | Eye separation is scaled from about 4.6x to 0.33x around your head. The view hardly changes, but its size does. The bass leaves when you are an ant. |
| 1:50 | Moiré Cathedral | Three nearly equal lattices. Each eye gets a different interference pattern, which fuses at depths where nothing exists. |
| 2:35 | Hopf | Circles filling a 4D sphere, rotated in 4D and projected around you. The quiet before the drop. |
| 3:20 | Descent | Spiral zoom against an endlessly falling Shepard tone, with a gate through your head on every beat. |
| 4:10 | Stillness | Everything stops, to the pixel, for 20 s, and ignores the controls. The motion aftereffect should make it crawl. |
| 4:35 | Re-entry | The wall opens and you drift out. |
| Throughout | | Hue differs slightly between the eyes, giving a metallic lustre. |

Gates, flowers and ribs are spaced so they pass you on the beat. Three act changes come with a bass drop, at 1:05, 1:50 and 3:20.

## Speed

Pushing speed higher usually crowds more objects into every second and sharpens the flicker. The speed slider (0.5 to 2.5) and surge trigger stretch the world along the direction of travel instead of playing it faster; below 1, the slider squeezes it so slow rides stay on the beat. You move at up to about 52 metres a second rather than the old maximum of about 21, while the number of things passing per second, and so the flicker, stays the same.

## Comfort and safety

Contains strong motion, high speed, saturated colour and pulsing light. **Anyone sensitive to flashing light or with photosensitive epilepsy must not ride.** Sit down for the first ride, and stop if you feel unwell.

The path bends, but your head is never turned for you, and the dust never rotates, so there is always a fixed reference. Close walls lose contrast at speed, light only pulses on the beat at 1.6 times a second, and there is a comfort vignette slider.

Shaking a control quickly back and forth calms its effect on the picture so it cannot turn into a flicker, while the sound still follows your hand.

`npm test` measures flashes against the WCAG limit of three per second on a flat render, both left alone and with every control being mashed. The New seed button only picks from a list of seeds that passed that measurement both ways. Seeds typed in by hand, links from other people and changed sliders have not necessarily been measured. Even for measured rides, that test is a sanity check, not medical clearance.

## Run it locally

Running locally requires Node.

```sh
npm install
npm start
```

Then open `http://localhost:8123`.

For a headset on USB with developer mode turned on:

```sh
adb reverse tcp:8123 tcp:8123
```

Then open `http://localhost:8123` in the Quest browser.

To run the tests (requires Chrome):

```sh
npm test
```

To measure more rides:

```sh
FLASH='seed=5,seed=6&speed=2.5' npm test
```

After changing anything visible, run `npm run seeds`, which takes about twenty minutes to measure seeds again and rewrite the list that New seed picks from.

To render stills of those seeds:

```sh
node test/seeds.mjs 5 6
```

On the desktop, `?emulate=1` runs an emulated Quest 3 with controllers, and `?emulate=hands` runs one with bare hands.

## Change it

- `src/ride.js`: acts, automation tracks, drops, sliders, palettes and seed. Add a `KNOBS` entry and it appears on the page, in the menu and in the link.
- `src/layers.js`: geometry and shaders, one `mesh(...)` per layer.
- `src/audio.js`: the score and the instrument's voices.
- `src/play.js`: live play, from bends and the note loop to anything that waits for the bar.
- `src/hands.js`: controllers, hands, pointing and panels.
- `src/copy.js`: every word the rider reads.
- `docs/DESIGN.md`: how the instrument, the beat clock, speed and the score are meant to work.
