// The ride as data: acts, automation tracks, knobs and the seed.
// Everything here is a pure function of (time, seed, knobs), so any moment can be revisited.
export const DURATION = 300;
export const BEAT = 0.625, BAR = 2.5, STEP = BEAT/4;               // 96 bpm: 300 s is exactly 480 beats / 120 bars

export const ACTS = [
  { t: 0,   name: 'Ignition' },
  { t: 20,  name: 'Form Constants' },
  { t: 65,  name: 'Giant / Ant' },
  { t: 110, name: 'Moiré Cathedral' },
  { t: 155, name: 'Hopf' },
  { t: 200, name: 'Descent' },
  { t: 250, name: 'Stillness' },
  { t: 275, name: 'Re-entry' },
];
export const actAt = t => { let i = 0; ACTS.forEach((a, k) => { if (t >= a.t) i = k; }); return i; };

// Keyframes: time, value, time, value... eased with smoothstep between keys. Rhythmic changes sit on bar lines (2.5 s).
// Between 254 and 274 every track is flat on purpose: see "Stillness" in the README.
export const TRACKS = {
  speed:  [0,.6, 20,3, 40,3.6, 62.5,4.2, 72.5,3, 107.5,3, 117.5,3.6, 150,3.6, 162.5,2.4, 200,2.4, 205,9.6, 250,9.6, 254,0, 274,0, 284,3.5, 300,1.2], // m/s before stretch
  stretch:[0,1, 20,1, 40,1.4, 62.5,1.43, 72.5,1, 107.5,1, 117.5,1.35, 150,1.35, 162.5,1, 205,1, 225,1.15, 245,1.35, 250,1.35, 254,1, 300,1],   // see "Speed" below
  flow:   [0,.5556, 17.5,.5556, 22.5,.6, 70,.8, 155,.7, 200,.7, 205,1.1111, 250,1.1111, 254,0, 274,0, 281,.5, 300,.25],  // pattern evolution rate
  beat:   [0,0, 17.5,0, 20,.5, 62.5,.8, 80,.6, 150,.8, 157.5,.12, 177.5,.12, 180,.4, 197.5,.7, 200,1, 250,1, 252.5,0, 276,0, 290,.2, 300,0],
  dyn:    [0,-12, 17.5,-11, 20,-7, 60,-6, 65,-4, 100,-10, 107.5,-12, 110,-4, 150,-4, 157.5,-15, 180,-12, 197.5,-6, 200,0, 250,0, 254,-17, 274,-17, 277.5,-11, 293,-14, 300,-14], // dB
  bend:   [0,0, 24,.2, 40,1, 62,1, 74,.4, 116,.8, 150,.8, 158,.1, 204,.2, 220,1, 246,.7, 254,.7, 276,.7, 290,0],
  radius: [0,3.2, 65,3.2, 72.5,26, 195,26, 205,4.2, 274,4.2, 289,34],
  hole:   [14,1.35, 30,-1.3, 48,-1.3, 62.5,-.1, 67.5,1.35, 197.5,1.35, 205,-.5, 230,-1.25, 246,-.8, 274,-.8, 289,1.35], // wall dissolves into lace
  bloom:  [62.5,0, 75,1, 102.5,1, 112.5,0, 276,0, 288,1, 300,1],
  moire:  [107.5,0, 117.5,1, 147.5,1, 157.5,0],
  hopf:   [152.5,0, 165,1, 190,1, 202.5,0],
  gates:  [200,0, 207.5,1, 274,1, 281,0],
  droste: [0,0, 4,.8, 17,1, 25,0, 200,0, 210,1, 274,1, 285,0],
  dust:   [0,.2, 8,1, 274,1, 300,.6],
  sky:    [0,.1, 22,.14, 60,.25, 74,1, 104,1, 114,.35, 150,.35, 162,.75, 196,.75, 206,.25, 274,.25, 288,1.3, 300,.9],
  // log2 of eye separation. +2 makes you a giant peering into a toy; -1.6 makes you an ant.
  scale:  [67.5,0, 80,2.2, 90,2.2, 100,-1.6, 107.5,-1.6, 117.5,0, 162.5,0, 175,1.1, 187.5,-1, 197.5,0],
  live:   [0,1, 250,1, 254,0, 274,0, 276.5,1],   // how much the picture answers the rider
  still:  [254,0, 257,1, 270,1, 273,0],     // caption only
  fade:   [0,0, 3,1, 293,1, 299.5,0],
};
export function track(name, t) {
  const k = TRACKS[name];
  if (t <= k[0]) return k[1];
  for (let i = 2; i < k.length; i += 2) if (t <= k[i]) {
    let x = (t - k[i-2]) / (k[i] - k[i-2]); x = x*x*(3 - 2*x);
    return k[i-1] + (k[i+1] - k[i-1]) * x;
  }
  return k[k.length-1];
}
// Distance and flow are integrals of their tracks, tabulated so that seeking is exact.
const HZ = 120, integ = {};
for (const n of ['speed', 'flow']) {
  const a = integ[n] = new Float64Array(DURATION*HZ + 2);
  for (let i = 1; i < a.length; i++) a[i] = a[i-1] + track(n, (i-.5)/HZ)/HZ;
}
export function integral(name, t) {
  const x = Math.max(0, Math.min(DURATION, t))*HZ, i = Math.floor(x), a = integ[name];
  return a[i] + (a[Math.min(i+1, a.length-1)] - a[i])*(x - i);
}


// ---- Speed. The world is stretched along the direction of travel, so going faster means longer features passing at the
// same rate: gates still cross on the beat, and no setting can raise a flicker frequency.
// The offsets put a gate on every beat of Descent and a flower on every bar of Giant / Ant.
const mod = (x, n) => ((x % n) + n) % n;
export const GATE0 = mod(integral('speed', 205), 6), FLOWER0 = mod(integral('speed', 75) + 8, 7.5);

// ---- The beat, shared by sound and picture. Giant / Ant is half time; the last bar before a drop goes quiet.
export const smooth = x => { x = Math.max(0, Math.min(1, x)); return x*x*(3 - 2*x); };
export const DROPS = [{ t: 65, size: .7 }, { t: 110, size: .6 }, { t: 200, size: 1 }];
const HUSH = 3*BEAT;
export const hushed = (t, drops = DROPS) => drops.some(d => !d.live && t >= d.t - HUSH - 1e-6 && t < d.t - 1e-6);
export const kickOn = (beat, drops = DROPS) => { const t = beat*BEAT; return !hushed(t, drops) && (t >= 65 - 1e-6 && t < 110 - 1e-6 ? beat % 2 === 0 : true); };
// build: 0..size over the two bars before a drop. hush: 0..1 through its last three beats. hit: jumps to size, then decays.
export function dropState(t, drops = DROPS) { let build = 0, hush = 0, hit = 0, size = 0;
  for (const d of drops) { const x = t - d.t;
    if (x < 0) { if (!d.live && x > -2*BAR) { build = Math.max(build, d.size*smooth(1 + x/(2*BAR))); if (x > -HUSH) { hush = Math.max(hush, smooth(1 + x/HUSH)); size = d.size; } } }
    else if (x < 4*BAR) hit = Math.max(hit, d.size*Math.exp(-x/1.67)*smooth(x/.075)); }
  return { build, hush, hit, size }; }
// Waves of light that belong to the drops: one on the drop and one on each of the next two bars.
export const dropWaves = (t, drops = DROPS) => drops.flatMap(d => [0, 1, 2].map(k => ({ t: d.t + k*BAR, amp: d.size*[1, .7, .5][k] }))).filter(w => w.t <= t && t - w.t < 6);

// ---- Knobs: add one here and it appears on the page, on the wrist panel and in the share link.
export const KNOBS = {
  speed:     { label: 'Speed',       min: .5, max: 2.5, step: .05, def: 1 },
  intensity: { label: 'Intensity',   min: 0,  max: 1.6, step: .05, def: 1 },
  bend:      { label: 'Path bend',   min: 0,  max: 1.6, step: .05, def: 1 },
  symmetry:  { label: 'Symmetry',    min: 3,  max: 16,  step: 1,   def: 0, seeded: true },
  hue:       { label: 'Hue shift',   min: 0,  max: 1,   step: .02, def: 0 },
  eyeSplit:  { label: 'Eye split',   min: 0,  max: 1,   step: .05, def: .35 },
  scale:     { label: 'Giant / ant', min: 0,  max: 1.4, step: .05, def: 1 },
  dust:      { label: 'Dust',        min: 0,  max: 1,   step: .05, def: .75 },
  vignette:  { label: 'Comfort vignette', min: 0, max: 1, step: .05, def: 0 },
  volume:    { label: 'Volume',      min: 0,  max: 1,   step: .05, def: .7 },
  haptics:   { label: 'Haptics',     min: 0,  max: 1,   step: .05, def: .7, local: true },   // local: this device only, never in the link
  sync:      { label: 'Sync',        min: -.1, max: .2, step: .01, def: 0, local: true },
};
export function rng(seed) {                 // mulberry32
  let a = seed >>> 0;
  return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a>>>15, 1|a);
    t = t + Math.imul(t ^ t>>>7, 61|t) ^ t; return ((t ^ t>>>14) >>> 0) / 4294967296; };
}
// Cosine palettes: a + b*cos(2pi(c*x + d)). Hand-picked families, then nudged by the seed.
const PALETTES = [
  { name: 'Neon reef',  a:[.52,.42,.58], b:[.48,.42,.42], c:[1,1,1],    d:[.00,.33,.62] },
  { name: 'Ember',      a:[.60,.34,.36], b:[.40,.34,.36], c:[1,1,.8],   d:[.02,.16,.42] },
  { name: 'Aurora',     a:[.36,.55,.52], b:[.36,.42,.42], c:[1,.9,1],   d:[.62,.20,.02] },
  { name: 'Candy',      a:[.66,.48,.62], b:[.34,.40,.34], c:[1,1,1],    d:[.90,.55,.25] },
  { name: 'Peacock',    a:[.36,.48,.56], b:[.38,.42,.40], c:[.8,1,1.2], d:[.75,.40,.18] },
  { name: 'Solar',      a:[.60,.46,.40], b:[.40,.42,.40], c:[1,.8,.6],  d:[.00,.10,.55] },
];
export function world(seed) {
  const r = rng(seed), pick = a => a[Math.floor(r()*a.length)];
  const p = pick(PALETTES), j = () => (r() - .5)*.1;
  return {
    seed, palette: p.name, a: p.a, b: p.b, c: p.c, d: p.d.map(x => x + j()),
    symmetry: pick([5,6,7,8,9,10,12]), hand: r() < .5 ? -1 : 1, plan: r()*100,
    path: [r()*6.28, r()*6.28], divergence: pick([2.39996, 2.39996, 2.2256, 1.7370]),
    hopf: [.6 + r()*.8, .4 + r()*.9, r()*6.28],
    root: 41.2 * Math.pow(2, Math.floor(r()*7)/12),
    mode: pick([[0,2,4,6,7,9,11],[0,2,3,5,7,9,10],[0,2,4,5,7,9,10],[0,2,4,7,9],[0,2,3,7,8]]),
  };
}
