# Form Constants: the instrument version

Design spec for the instrument version. Controllers are primary; hands keep what they have today and get nothing new.
The release is static files only: relative paths, no server endpoint. All words come from `src/copy.js`.

Terms: beat = 0.625 s, bar = 4 beats = 2.5 s, 16th = 0.15625 s. `σ` ("score metres") is the scripted distance
`integral('speed', t)`. All eight act starts (0, 20, 65, 110, 155, 200, 250, 275 s) are already bar lines
(bars 0, 8, 26, 44, 62, 80, 100, 110), so no act moves; only keyframes near them do (section 5).

**As built.** Where the sections below differ from this list, this list is right.

- Stretch covers the whole speed knob, 0.5 to 2.5. Below 1 it squeezes the world, so slow rides stay on the beat and
  moving the knob never jumps the tunnel. `uTravel` is always the plain integral of the `speed` track.
- Form Constants and Moire run at a lower event rate (4.2 and 3.6) with a scripted stretch of about 1.4, so they feel as
  fast as before with fewer light changes per second. Moire ribs are 18 apart.
- Smoothing alone did not keep mashed controls under the flash limit. Each input's recent travel is tracked, and one that
  is being shaken has its picture bend scaled down (`FREE`, `CALM` in `src/play.js`). The sound still follows the hand.
- Waves are at least two beats apart, at 0.8 strength.
- "New seed" picks from `src/seeds.js`, seeds measured by `test/safe-seeds.mjs`.
- A new seed asked for near Stillness lands at 277.5 s, so its change never touches the frozen part.
- `dyn` is -12 dB at the start and -17 dB in Stillness, which measured close to silence at the values below.

## 0. Three ideas everything else hangs on

1. **Two layers.** The scripted ride `S(t, seed, knobs)` stays a pure function. Live play is a second layer of
   *bends*: each is a number that follows the input through a low-pass and returns to exactly 0 on release.
   Picture and sound read `S + gate(t) x bends`. Live play never touches `t` or any integral, except the
   bar-quantised "next act", which is a seek.
2. **Speed above 1 is stretch, not rate.** The world is stretched along the direction of travel about the
   viewer by `m`. You move `m` times faster through a world whose features are `m` times longer, so events per
   second (and every flicker frequency) are unchanged. See section 4.
3. **One clock.** Everything rhythmic is a function of ride time `t` on the 96 bpm grid. See section 3.

## 1. Riding controls

All analog inputs: dead zone 0.08, rescaled to 0..1. "tau" is the one-pole time constant of the bend's picture
side; audio sides use 30 ms unless stated. Every picture bend is multiplied by the `live` track (section 6).

| Input | Sound | Picture | Range, curve | tau / release | Grid |
|---|---|---|---|---|---|
| **R trigger** `x` | Lead voice level. Pitch from right-hand height | Right-hand comet brightens and grows, dust swirls to it; wall thins to lace (`uHole + 0.3x`) | level `x^1.5` | 0.25 s; voice release 0.25 s | pitch steps on 16ths; a rising cross of 0.7 arms one **wave** on the next beat |
| R hand height | Lead and tapped-note pitch: head-relative -0.55..+0.15 m maps to degrees 0..2L of the seed's mode above `hz(chord, 3)` | Comet colour `pal(degree/2L)` | linear, clamped | glide 30 ms | 16th |
| **L trigger** `x` | Bass filter 220 Hz x 2^(3x), drive 1..2.5, wind up, heartbeat depth +25% | **Surge**: stretch x(1 + 0.6x); dust streaks lengthen; left comet glows | linear | stretch slew-limited (section 4); filter 0.3 s | free |
| **Grip** (each hand) | y: pitch bend +-200 cents on drone, bass, lead. x: pad pan +-0.5. z: reverb wet 0.35..0.8 | **Grab**: hand offset from the grab point steers the path ahead (`uGrab.xy`), z scales radius x2^(+-0.6) (push away = wider) | +-0.25 m = full; both hands sum, clamped +-1 | 0.25 s; springs back 0.5 s | free |
| Both grips | Wider world: longer reverb, drone filter down an octave; smaller: drier, brighter | World scale from hand distance (existing `userScale`, 0.25..5) | as now | relax tau 2 s (was 6.7 s) | free |
| **L stick y** | Riff probability +-0.4, hats in above +0.3, loop velocity | Relief depth `uInt x 2^(0.7y)` (product with the knob capped at 2.4) | linear | 0.25 s | notes on 16ths |
| **L stick x** | Transposes riff and loop by 0 / +-2 / +-4 scale degrees (zones at 0.33 and 0.8) | Twists the tunnel into a helix: pattern angle `th + 0.03 x uTwist x d` (tunnel, moire, gates) | linear | 0.25 s | transpose takes effect on the next 16th |
| **R stick x** | Formant sweep: peaking filter 300 Hz..3 kHz, +9 dB, Q 2, on the music bus | Hue offset +-0.33 | linear | 0.15 s | free |
| **R stick y** | Up: octave-up shimmer on bells, lead FM index x2. Down: music low-pass to 700 Hz | Eye split toward 1 (up) or 0 (down) | linear | 0.25 s | free |
| **A** | New seed as a two-beat glide into the new key, small sub hit on the bar | **Re-knit** (below) | - | - | fires on the next bar line at least 2 beats away |
| **B** | Taps a note into the loop at the pitch of the right hand | A spark flies past at the note's position in space | - | - | nearest 16th |
| **X** | Next act: one-bar lead-in, then that act's own drop if it has one | Re-knit masks the jump | - | - | at the next bar line at least 2 beats away, seek to (next act start - 2.5 s). Press again to cancel |
| **Y** (hold) | Hold your breath: kick and bass fade over 1 beat, music high-pass 20 to 600 Hz, riser grows for up to 2 bars | Wall opens to lace (`uHole + 0.5`), stretch x0.8, `uDim` to 0.75 over 2 beats | - | 1 beat in | on release a **live drop** on the next beat: size 0 under 2 beats held, 0.4 to 1 bar, 0.7 to 2 bars, 1.0 beyond. Auto-release at 8 bars |
| L stick click | Tap: remove the newest loop note. Hold 0.8 s: clear the loop | Wrist ring updates | - | - | - |
| R stick click | - | Keep: adds the current hue and eye-split bends to the knobs (saved in the link) | - | - | - |
| Both stick clicks (within 150 ms) | - | Opens the menu (single-click actions wait 150 ms to tell) | - | - | - |
| Menu button | - | Opens or closes the menu | - | - | - |

No two gestures conflict: every input owns its own parameters, and effects only add. Pulling both hands apart
cancels in `uGrab.x` and leaves pure world scale. One armed transition at a time (X beats A beats a Y drop);
at most one A per 4 bars and one X per 2 bars.

**Why mashing sounds good.** Every pitch is a degree of the seed's mode over the current chord. Every note,
wave and drop waits for the grid. Continuous controls are filters, levels and a +-2 semitone bend that moves
all sustained voices together. Nothing a rider does adds more than +3 dB.

**The loop (sequencer).** One bar, 16 steps, one note per step, on the left wrist as a ring of 16 dots with a
playhead (redraw the canvas only on edits; the playhead is a separate small quad). B writes the right hand's
current pitch at the nearest 16th (if that step is under 60 ms past, it sounds at once; otherwise at the step)
and it repeats every bar. A step stores `pos = degree / 2L` in 0..1, not Hz, so it follows chord changes and
re-maps to any seed's mode. Voice: one sine with a 2.01x FM partner, 0.4 s, equal-power panner (no HRTF),
gain 0.05. Erase with the left stick click. The ring shows when the left controller faces the head.

**Re-knit (A, X).** `K` ramps 0 to 1 over the 2 beats before the bar, then 1 to 0 over the next 4 beats.
`uHole` goes to 1.35 with `K` (the wall becomes lace, then nothing) and `uBloom, uMoire, uHopfAmt, uGates,
uDroste` are multiplied by `1-K`, `uSky` by `1-0.5K`. At the bar, with the layers gone, the discrete things
switch (plan, hand, symmetry, divergence, hopf, riff, chords); palette vectors and bass root interpolate across
the six beats. Dust never changes: it is the fixed reference. No shader change needed.

**Waves.** At most one per beat, launched on the beat, in the four existing `uPulse` slots. Front position
`16 σ-m x beats since launch`, amplitude `smoothstep(1, 8, front) x exp(-beats/2)`: it appears a few metres
ahead, never as a flash at the face. The bell is scheduled for the same beat.

**Stillness (254 to 274 s).** The `live` track is 0: the picture ignores every control, held or not, so it is
pixel-still whatever the rider does. Sound still answers: the lead voice and pitch bend play over the drone.
A pressed during Stillness fires at 275. X seeks to 272.5 (identical frozen pixels, so no mask is needed).
The menu still opens.

**Haptics** (`gamepad.hapticActuators[0].pulse`), scaled by a Haptics knob: kick 0.25 for 15 ms on the left,
wave 0.5 for 30 ms on the right, drop 1.0 for 120 ms on both.

**Desktop.** Space pause. Left/right seek 4 bars (10 s). P new seed and N next act (both on the bar). T sliders.
3 side-by-side. Drag to look, click arms a wave. Shift = left trigger at 1. A S D F G H J K tap degrees 0..7
into the loop, Backspace undoes, Shift+Backspace clears. Hold B = Y. Q/E = right stick x. M or Esc = sliders too.

## 2. The menu

- **Open/close:** left menu button: `buttons[7]`, only when `inputSource.profiles` includes
  `meta-quest-touch-plus` and `buttons.length > 7`. Unconfirmed on a real Quest Browser. Fallbacks that need
  no menu button: both sticks clicked together; the existing pinch-and-hold with hands; it opens by itself at
  the end. The start caption names the fallback until button 7 has been seen once (`localStorage fc.menuBtn`).
- **While open:** riding controls are off and all bends release. The ride does **not** pause; the beat never
  stops. Music is tucked: music bus low-pass 1.5 kHz and -5 dB (tau 0.3 s). No waves. Pause is a button.
- **Operation:** ray plus trigger on either controller (press on the rising edge, hold to drag a slider), or
  either stick: up/down moves the highlight (repeat 260 ms), left/right changes a slider (one step per 90 ms)
  or moves along a button row; A activates; B or the menu button closes.
- **Page 1, Ride:** act name, seed, palette. Pause/Resume (or Ride again), Next act, New seed (both quantised
  as in riding, with a caption). Sliders: the ten existing knobs plus Haptics and Sync. Footer: Controls,
  Close, Leave VR. Canvas grows to 1000 x 1110 with 62 px rows.
- **Page 2, Controls:** two controller outlines with a labelled line to each input (name plus one line from
  `copy.legend`), the three hand gestures beneath, and Back. Drawn on the same canvas.
- Haptics and Sync are device settings: `local: true` in `KNOBS`, kept in `localStorage`, not in the link.

## 3. The beat clock

`beatPos = t / BEAT`. `t` is advanced by frame `dt` for smooth motion and pulled toward the audio clock:
while playing, `err = (anchorT + ctx.currentTime - anchorC) - t`, `t += clamp(0.1 err, +-2 ms)` per frame; if
`|err| > 0.1 s` snap `t`. Re-anchor on play, resume and seek. Without a running AudioContext (tests, stills)
`t` is plain `dt`. Audio events are scheduled at `anchorC + (eventT - anchorT)` with 150 ms look-ahead.

Picture pulses read `tv = t - lag`, `lag = (ctx.outputLatency || 0.03) + sync knob (-0.1..0.2 s, default 0)`,
so light and sound meet at the ear. Only pulse envelopes use `tv`; tracks use `t`.

`uTravel = integral('speed', t) x min(1, speed knob)`, evaluated every frame instead of accumulated, so
pausing, seeking and long frames can never drift. Table at 120 Hz.

**The rule.** Every pulse is `A x env((tv - te) / BEAT)` with `te` on the grid. Large-area brightness may only
pulse on beats (1.6 Hz), and all such pulses share the heartbeat's phase so they merge into one. 16ths are
for small things (sparks, comets, dust) and for sound. Whatever you fly past is spaced a whole number of beats
apart at the scripted speed.

| Unsynced today | Becomes |
|---|---|
| Trigger wave fires at once, moves by `dt x 26`, fades by `dt` | Launched on the next beat; position and fade are functions of beats since launch |
| `score.pulse()` bell at `currentTime` | Scheduled on that beat |
| Gates pass at 2.17/s (x knob) | Descent runs at 9.6 σ-m/s: one 6 m gate per beat. Gate phase offset `GATE0 = integral('speed', 205) mod 6`, so a gate crosses the head on each kick |
| Flowers pass every 2.14 s | Giant/Ant runs at 3.0: one flower (7.5 m) per bar, offset the same way |
| Moire ribs every 6 s | Rib period 24 σ-m (`cos(s x 0.1309)`), speed 4.8: one rib per 2 bars |
| Droste shells and Shepard tone at free rates | Shell constant 0.45 to 0.36 and Descent flow 1.111: one shell per bar. Shepard `flow x 0.18`: one octave per 2 bars. Ignition flow 0.5556: one shell per 2 bars |
| Drone filter LFO `sin(flow x 0.6)` | `sin(TAU x beatPos / 16)`: four bars |
| Heartbeat shows from `beat` 0.04 but the kick only from 0.35 | Kick plays whenever the heartbeat shows, gain proportional |
| Heartbeat ignores audio latency | Uses `tv` |
| `travel += speed x dt` | Pure integral |
| World-stretch relax, menu, captions | Not pulses; stay free |

Slow drifts driven by `uFlow` (dust twinkle, flower breathing, Hopf light) have per-item random phase and no
common accent; they stay continuous.

## 4. Speed

`m = stretch track x max(1, speed knob) x surge`, applied as the last line of `bend()`: `p.z *= uStretch`.
All pattern maths stays in σ, so no other shader logic changes. Physical speed = σ-rate x `m`.

| | Was | Now |
|---|---|---|
| Speed knob | 0.3 to 1.6 (rate) | 0.3 to 2.5. Below 1: rate, as before. Above 1: stretch |
| Scripted stretch | - | 1 until 205 s, 1.15 at 225, 1.35 at 245 to 250 |
| Surge (L trigger) | - | up to x1.6 |
| Top speed in Descent | 20.8 m/s | 9.6 x 1.35 x 2.5 x 1.6 = **51.8 m/s** (32 on the knob alone) |
| Gates passing | up to 3.5/s | 1.6/s at every setting, one on each beat, up to 32 m apart |

Why it does not strobe: flicker frequency = speed / feature length, and both scale by `m`. A flash measurement
at one speed therefore holds for all. Angular flow at every point in view does scale by `m`, so it is truly
faster, and stereo confirms the depth.

- **Wall and moire:** stretched with everything else. The near-wall contrast flattening keeps its σ
  thresholds with `uSpeed` = σ-rate (so the zone lengthens by `m`); its floor drops from 0.28 to 0.2 as
  physical speed goes 11 to 30 m/s. Divide the relief normal's along-path term by `uStretch`.
- **Dust:** streak length `0.012 + v x (0.014 + 0.028 w)` m with `v` physical, always at least one 72 Hz
  frame of travel, so a mote is a continuous line; brightness x `sqrt(base length / length)`.
- **Curves** get gentler by `m` squared for free. For `m < 1` multiply `uPath.zw` by `m`.
- **Droste core:** multiply its size by `uStretch` so it keeps its angular size. Flowers and Hopf keep shape.
- **Slew:** `d(ln m)/dt` is limited to `max(0.12, σ-rate / 40)` per second both ways, so that only things
  beyond 40 σ-m ever recede while stretching. Surge takes about 2 s in Descent and 4 s in slow acts; the wind,
  bass filter and streaks answer at once. Seeking snaps.
- Camera far plane 600 to 900 (the tube reaches 548 m at `m` = 5.4). Wind follows physical speed.
- Old links: `speed` up to 1.6 still loads but now means stretch above 1.

## 5. Score

**Signal path.** `drums` and `bass` go straight to `sum`. `music` (drone, bells, lead, loop, Shepard, reverb
return) goes through a gentle compressor (threshold -12 dB, ratio 2.5, knee 12, attack 20 ms, release 200 ms)
to `sum`. `bass` and `music` pass a `duck` gain: at each kick `setValueAtTime(0.45)` then
`setTargetAtTime(1, +20 ms, 0.09)`. `sum` -> master gain (`volume x fade`) -> tanh WaveShaper (soft clip)
-> limiter (DynamicsCompressor: threshold -3, knee 0, ratio 20, attack 3 ms, release 100 ms). The present
-16 dB compressor and the x2.2 make-up go: they are what flattens the range. Peaks at full level: kick 0.5,
sub 0.35, bass 0.25, music 0.3. With ducking the kick instant sums to about 0.8; a drop reaches about 1.1 and
is rounded by the clipper rather than pumped.

**Level track `dyn`** (dB on bass + music, smoothstep keys): 0,-16; 17.5,-14; 20,-7; 60,-6; 65,-4; 100,-10;
107.5,-12; 110,-4; 150,-4; 157.5,-15; 180,-12; 197.5,-6; 200,0; 250,0; 254,-26; 274,-26; 277.5,-12; 293,-14.
Rider energy adds up to +2 dB.

| Voice | Recipe |
|---|---|
| Kick (kept) | Sine 115 to 42 Hz in 110 ms, gain `0.42e` decaying to 0.001 in 320 ms. New partner for small speakers: triangle 230 to 84 Hz, gain `0.1e`, 60 ms |
| Sub | Persistent sine `f` + sine `2f` at 0.5 into WaveShaper `tanh(2.5x)` into low-pass 180 Hz. `f = hz(chord, 0)` (41 to 58 Hz). The shaper puts energy at 2f to 5f, which is what Quest speakers reproduce |
| Bass | Persistent saw + saw detuned by exactly 1.6 Hz (it beats once per beat) at `hz(chord + step, 1)`, low-pass 220 Hz x 2^(3 x surge) with a per-note envelope of +2 octaves decaying in 120 ms, Q 4. Notes are automation on the gain (5 ms attack, decay to 0.6, release 40 ms) and a 30 ms frequency glide: no nodes per note |
| Hats | Shared noise buffer, high-pass 7 kHz, 30 ms, gain 0.04, panned +-0.3 alternately |
| Lead | Persistent sine carrier + sine modulator at 2.01f, index 0.6 (x2 with R stick up), gain `0.09 x^1.5`, HRTF panner at the right hand, reverb send 0.4 |
| Riser | Wind noise buffer, band-pass 300 Hz to 6 kHz exponential over the build, Q 3, gain -30 to -14 dB |
| Sub drop | Sine `4f` gliding to `f` in 1.5 beats (exponential) into `tanh(3x)`; gain 5 ms attack to `0.5 x size`, hold 1 beat, decay tau 1 bar |
| Impact | Noise, low-pass 400 Hz, 0.3 s, gain `0.25 x size`; chord stab of three bells an octave down |
| Drop kick | Sine 150 to 38 Hz in 250 ms, gain `0.7 x size`, 600 ms |

Bass patterns (16 steps, seeded choice among three per act, steps are chord degrees 0, 4, 7 or the octave):
Form Constants: off-beat 8ths. Giant: one long note per bar, kick on beats 1 and 3 only; as the `scale` track
goes to Ant the bass bus is high-passed up to 300 Hz and the sub fades out (a tiny world has no bass).
Moire: 3-3-2 syncopation with hats. Hopf: no bass; kick nearly inaudible until 180 s. Descent: root on every
16th with the filter envelope, sub on each bar, hats on 8ths. Re-entry: one pedal note, no kick.

**Drops.** `DROPS = [{t:65, size:0.7}, {t:110, size:0.6}, {t:200, size:1}]` in `ride.js`, with pure functions
`build(t)` (0 to `size` over the two bars before, 0 from the drop) and `hit(t) = size x exp(-(t-D)/1.67)`.
Live drops (Y) and the one-bar lead-in of X push entries through the same functions. Beat by beat, D = drop:

| When | Sound | Picture |
|---|---|---|
| Bar -2 (beats -8..-5) | Riser enters. Music high-pass rises 20 to 250 Hz. Bass climbs an octave | `uHole + 0.25 build`, `uSky x (1 - 0.2 build)`, stretch x(1 - 0.1 build), heartbeat depth x(1 + 0.3 build) |
| Bar -1, beat 1 | Last kick | Last heartbeat |
| Bar -1, beats 2 to 4 | No kick or bass. Riser and reverb wash, send x2 | No heartbeat. `uInt` eases to 0.35, `uDim` to `1 - 0.4 size`, stretch to x0.7: the world holds still and dark |
| Last 8th | Everything cut to -30 dB except the reverb tail | Darkest, stillest moment |
| D | Drop kick, sub drop, impact, stab; full bassline; `duck` depth 0.3 for 2 bars | A wave leaves. `uDim` back to 1 in 75 ms. Heartbeat x1.5 for this beat. `uInt` to 1.15. Stretch target x1.25 (through the slew limit). Haptic on both hands |
| Bars +1, +2 | Level as `dyn`; hats join at bar +2 | Extras decay with `hit(t)`; a wave on each of the two bar lines; settled by D + 5 s |

`uDim` multiplies the result of `fog()` and `uSky` (a uniform, not a pass). Per drop: **65 s**, the wall bursts
outward from the downbeat into the half-time Giant groove. **110 s**, the bass returns after the bass-less Ant
bars and the lattices close in. **200 s**, the big one: eight-bar crescendo from 180 s, then 2.4 to 9.6 σ-m/s in two bars
with the gates arriving on the kick. Not drops: **20 s** (kick and bass fade in over three pickup beats),
**155 s** (breakdown to -15 dB, which is what makes 200 land), **250 s** (the stop: kick ends on bar 100, a
last sub drop, and every sustained voice is detuned by `-1200 x (1 - speed/9.6)` cents so the tape-stop is
the deceleration you see), **275 s** (soft swell, no kick).

**Rider energy `E`** (0..1): rises with trigger levels, taps and stick movement (tau 2 bars), falls with tau
8 bars. It adds riff probability +0.25, hats from 0.5 (switched at bar lines), bass filter +1 octave, +2 dB,
heartbeat depth +15%. Idle riders get exactly the scripted score.

**Budget.** Persistent sources: drone 5, Shepard 8, wind/riser 1, sub 2, bass 2, lead 2 = 20. Transient at once:
kick 2, hat 1, loop notes 3, riff and chord bells up to 8 with HRTF. Hard caps: 8 HRTF panners alive (skip
riff notes beyond that; at governor level 1 riff bells use equal-power) and 16 transient voices.

**Moved keyframes** (act times unchanged; `bend`, `dust`, `sky`, `still`, `fade` unchanged):

    speed:   0,.6, 20,3, 40,5, 62.5,6, 72.5,3, 107.5,3, 117.5,4.8, 150,4.8, 162.5,2.4, 200,2.4, 205,9.6, 250,9.6, 254,0, 274,0, 284,3.5, 300,1.2
    flow:    0,.5556, 17.5,.5556, 22.5,.6, 70,.8, 155,.7, 200,.7, 205,1.111, 250,1.111, 254,0, 274,0, 281,.5, 300,.25
    beat:    0,0, 17.5,0, 20,.5, 62.5,.8, 80,.6, 150,.8, 157.5,.12, 177.5,.12, 180,.4, 197.5,.7, 200,1, 250,1, 252.5,0, 276,0, 290,.2, 300,0
    radius:  0,3.2, 65,3.2, 72.5,26, 195,26, 205,4.2, 274,4.2, 289,34
    hole:    14,1.35, 30,-1.3, 48,-1.3, 62.5,-.1, 67.5,1.35, 197.5,1.35, 205,-.5, 230,-1.2, 246,-.25, 274,-.25, 289,1.35
    bloom:   62.5,0, 75,1, 102.5,1, 112.5,0, 276,0, 288,1, 300,1
    moire:   107.5,0, 117.5,1, 147.5,1, 157.5,0
    hopf:    152.5,0, 165,1, 190,1, 202.5,0
    gates:   200,0, 207.5,1, 274,1, 281,0
    droste:  0,0, 4,.8, 17,1, 25,0, 200,0, 210,1, 274,1, 285,0
    scale:   67.5,0, 80,2.2, 90,2.2, 100,-1.6, 107.5,-1.6, 117.5,0, 162.5,0, 175,1.1, 187.5,-1, 197.5,0
    stretch: 0,1, 205,1, 225,1.15, 245,1.35, 250,1.35, 254,1, 300,1      (new)
    live:    0,1, 250,1, 254,0, 274,0, 276.5,1                           (new)

Every track is still flat from 254 to 274.

## 6. Seeds, links, seeking

- The link holds seed and knobs as now, plus optional `loop=` (16 characters, base 36 of `round(pos x 35)`,
  `-` for empty). Bends, energy and armed transitions are never saved. R stick click is the one way a bend
  becomes a knob.
- Seeking is exact for everything scripted, including the middle of a drop tail, because `build`, `hit`,
  waves-on-bar-lines and gate phase are functions of `t`. On seek: clear rider waves and armed transitions,
  reset the scheduler step, dip the master for 30 ms to cover notes already queued. Bends and the loop persist.
- New seed keeps `knobs.symmetry` reset to the seed's, as now. Loop notes re-map through `pos`.
- Bends snap to exactly 0 below 0.001, so an untouched ride is bit-identical to the scripted one and
  `__ride.still(t)` stays deterministic.

## 7. Flash safety and tests

Rules, in code: (1) one large-area brightness pulse per beat at most, in heartbeat phase; (2) every picture
bend passes a low-pass of tau >= 0.15 s (hue) or 0.25 s (everything else), which leaves about 13% of a 5 Hz
wiggle; (3) no analog input drives brightness directly: only `uDim` and the heartbeat do, and both are
beat-timed; (4) all colour still goes through `pal()`, which holds red below the saturated-red line;
(5) stretch cannot raise any flicker frequency.

Automatic, on the emulated headset (iwer) unless noted:

1. Existing: shaders compile, act stills, Stillness pixel-identical (258 vs 269), flash limits, XR session.
2. Stillness stays pixel-identical with both triggers and grips held, sticks deflected, and A, B, Y pressed.
3. Flash test repeated under a synthetic "masher" fed through a test hook (`__ride.live.set`): every analog
   input a square wave at 2, 5 and 8 Hz, a wave every beat, Y released every 2 bars; and at `speed=2.5` with
   surge held. Limit unchanged: 6 transitions per second, no red.
4. Flicker invariance: the per-patch transition count at `speed=1` equals that at `speed=2.5`.
5. Beat lock: for 20 beats in 210 to 250 s, a gate's `d` crosses 0 within 5 ms of `t = k x BEAT`; same for
   flowers on bar lines in 80 to 100 s.
6. Quantisation: A at a random time changes the seed only at a bar line and at least 2 beats later; X lands at
   `ACT.t - 2.5`; X twice cancels; a trigger pull sets a `uPulse` slot only on a beat; B writes the nearest step.
7. Bends: each input moves its uniform monotonically, never beyond range, and returns to exactly 0 within 3 s
   of release. With surge held, `uStretch` rises no faster than the slew limit.
8. Menu: both stick clicks open it; a synthetic button 7 opens it only with the Touch Plus profile (iwer's
   Quest 3 controller has no button 7, so add one in the test config); stick navigation reaches every item;
   B closes; while open, triggers move no bend and `t` keeps advancing.
9. Audio (AnalyserNode before the limiter): RMS at 262 s is at least 20 dB below RMS at 212 s; peak after the
   200 s drop is under 1.0 after the limiter; energy in 80 to 250 Hz rises at least 6 dB across each drop;
   the lead's measured pitch is always a mode degree; no more than 8 panners alive under mashing.
10. Purity: `uTravel` after play, pause, seek and resume equals `integral('speed', t)`; the same link gives
    the same stills.
11. Copy: every string in `copy.js` fits its length limit; no page text is hard-coded outside it.

## 8. Needs a real headset

- Whether Quest Browser reports the menu button at index 7 at all.
- Whether stretch reads as speed rather than as a longer world, and whether its onset (far field briefly
  receding) is comfortable at the chosen slew.
- 52 m/s in a 4 m tunnel: comfort with and without the vignette.
- `ctx.outputLatency` on Quest speakers and Bluetooth, and whether Sync needs a non-zero default.
- Whether the sub's harmonics carry on the built-in speakers; hand-height range seated versus standing;
  haptic strength; the cost of the lead's HRTF panner following the hand.
