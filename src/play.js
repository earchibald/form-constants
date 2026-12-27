// Live play: everything the rider adds on top of the scripted ride. Bends follow an input through a low-pass and return to
// exactly 0 when it is let go; anything rhythmic waits for the grid. No three.js, no audio and no DOM in here.
import { BEAT, BAR, STEP, DURATION, ACTS, DROPS, actAt, track, smooth, dropState } from './ride.js';

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const dead = x => Math.sign(x)*clamp((Math.abs(x) - .08)/.92, 0, 1);
export const DEGREES = 14;                      // two octaves of a seven-note mode; scaled to the seed's own mode
// Time constants of the picture side, seconds. The slowest wiggle a hand can make must not become a flicker.
const TAU = { rt: .25, lt: .25, lx: .25, ly: .25, rx: .15, ry: .25, gx: .25, gy: .25, gz: .25, breath: .3, energy: 0 };
// Shaking a control back and forth must never become a flicker. Each input's recent travel is remembered (leaking away over
// CALM seconds); past FREE full pulls, its bend is scaled down. One pull or one sweep is untouched, and sound is not affected.
const FREE = 3, CALM = 1.5;
export const LOOP = 16;

export class Play {
  // on: { seed(), seek(t), switched(kind), tap(step, pos, now), say(key), haptic(hand, strength, ms) }
  constructor(on) { this.on = on; this.raw = { rt: 0, lt: 0, lx: 0, ly: 0, rx: 0, ry: 0, gx: 0, gy: 0, gz: 0, height: .5 };
    this.b = Object.fromEntries(Object.keys(TAU).map(k => [k, 0])); this.shake = {}; this.was = {}; this.loop = Array(LOOP).fill(null); this.order = []; this.sparks = [];
    this.age = 0; this.reset(); this.lastA = this.lastX = -1e9; }
  reset() { this.waves = []; this.drops = []; this.arm = null; this.knit = null; this.breathAt = null; this.release = null; this.sparks = []; this.waveArmed = this.rtHigh = false; }
  // Zero every input (the menu is open, or a controller went away).
  rest() { for (const k in this.raw) this.raw[k] = k === 'height' ? this.raw[k] : 0; this.rtHigh = false; if (this.breathAt !== null) { this.breathAt = null; } }

  // ---------- things that wait for the grid ----------
  nextBar(t, bars = 0) { return Math.max(Math.ceil((t + 2*BEAT)/BAR - 1e-6)*BAR, bars); }
  pressA(t) { if (this.arm) return; if (t >= DURATION - 2*BAR) return;
    let at = this.nextBar(t); const wait = this.lastA + 4*BAR - this.age; if (wait > at - t) at = this.nextBar(t + wait - 2*BEAT);
    if (at + BAR > 254 && at < 277.5) at = 277.5;         // the weave takes six beats and must not touch Stillness
    if (at > DURATION - BAR) return;
    this.release = null; this.arm = { kind: 'seed', at }; this.on.say?.('armedSeed'); this.on.armed?.(this.arm); }
  pressX(t) { if (this.arm?.kind === 'act') { this.arm = null; this.on.armed?.(null); this.on.say?.('cancelled'); return; }
    let at = this.nextBar(t); const wait = this.lastX + 2*BAR - this.age; if (wait > at - t) at = this.nextBar(t + wait - 2*BEAT);
    const i = actAt(t) + 1, to = i < ACTS.length ? ACTS[i].t - BAR : 0;
    if (at >= DURATION) at = DURATION - BEAT; this.arm = { kind: 'act', at, to, stay: i < ACTS.length && to <= at + 1e-6 };
    this.on.armed?.(this.arm); this.on.say?.('armedNext'); }
  pressY(t) { if (this.breathAt === null && !this.arm && track('live', t) === 1) { this.breathAt = t; this.release = null; this.on.say?.('breath'); } }
  releaseY(t) { if (this.breathAt === null) return; const held = (t - this.breathAt)/BEAT; this.breathAt = null;
    const size = held < 2 ? 0 : held < 4 ? .4 : held < 8 ? .7 : 1; if (!size || track('live', t) < 1) return;
    const at = (Math.floor(t/BEAT + .2) + 1)*BEAT; if (DROPS.some(d => at > d.t - 2*BAR && at < d.t + BAR)) return;   // a scripted drop is already on its way
    this.drops = this.drops.filter(d => t - d.t < 4*BAR); this.drops.push({ t: at, size, live: true }); }
  wave(t) { if (track('live', t) < 1) return; const last = this.waves.at(-1)?.t ?? -9; if (last > t + 1e-6) return;   // one is already waiting
    const at = Math.max((Math.floor(t/BEAT + 1e-6) + 1)*BEAT, last + 2*BEAT);   // two beats apart at least: closer would flicker
    this.waves = this.waves.filter(w => t - w.t < 6); this.waves.push({ t: at, amp: .8 }); this.on.wave?.(at); }

  // ---------- the loop ----------
  tap(t, pos = this.raw.height) { let n = Math.round(t/STEP); const late = n*STEP <= t, k = n % LOOP;
    this.loop[k] = pos; this.order = this.order.filter(x => x !== k); this.order.push(k); this.energy(.12); this.spark(n*STEP, pos); this.on.tap?.(n, pos, late); this.on.loop?.(); }
  undo() { const k = this.order.pop(); if (k === undefined) return; this.loop[k] = null; this.on.loop?.(); }
  clear() { this.loop.fill(null); this.order = []; this.on.loop?.(); this.on.say?.('loopCleared'); }
  spark(at, pos) { if (this.sparks.some(s => s.t === at && s.pos === pos)) return; this.sparks.push({ t: at, pos }); if (this.sparks.length > 16) this.sparks.shift(); }
  get code() { return this.order.length ? this.loop.map(p => p === null ? '-' : Math.round(p*35).toString(36)).join('') : ''; }
  set code(s) { this.loop.fill(null); this.order = []; if (/^[-0-9a-z]{16}$/.test(s || '')) [...s].forEach((c, i) => { if (c !== '-') { this.loop[i] = parseInt(c, 36)/35; this.order.push(i); } }); this.on.loop?.(); }

  energy(x) { this.b.energy = clamp(this.b.energy + x, 0, 1); }

  // Once per frame, after t has moved.
  update(dt, t, playing) {
    const r = this.raw, b = this.b;
    for (const k in TAU) { if (k === 'energy') continue; const x = k === 'breath' ? (this.breathAt !== null ? 1 : 0) : r[k];
      const w = this.shake[k] = (this.shake[k] || 0)*Math.exp(-dt/CALM) + Math.abs(x - (this.was[k] || 0)); this.was[k] = x; const to = x*Math.min(1, FREE/w || 1);
     
      b[k] += (to - b[k])*(1 - Math.exp(-dt/TAU[k])); if (Math.abs(to - b[k]) < .001) b[k] = to; }
    const effort = Math.max(r.rt, r.lt, Math.abs(r.lx), Math.abs(r.ly), Math.abs(r.rx), Math.abs(r.ry), Math.hypot(r.gx, r.gy, r.gz));
    b.energy += (effort > b.energy ? (effort - b.energy)/(2*BAR) : -b.energy/(8*BAR))*dt; if (b.energy < .001) b.energy = 0;
    if (r.rt > .7 && !this.rtHigh) { this.rtHigh = true; if (playing) this.wave(t); } else if (r.rt < .5) this.rtHigh = false;
    if (!playing) return; this.age += dt;
    if (this.breathAt !== null && (t - this.breathAt >= 8*BAR || track('live', t) < 1)) this.releaseY(t);
    const step = Math.floor(t/STEP); if (step !== this.step) { this.step = step; const p = this.loop[step % LOOP]; if (p !== null) this.spark(step*STEP, p); }
    const a = this.arm; if (a && t >= a.at) { this.arm = null; const over = t - a.at;
      if (a.kind === 'seed') { this.lastA = this.age; this.knit = { at: a.at }; this.on.seed(a.at); }
      else { this.lastX = this.age; if (!a.stay) { const to = a.to; this.waves = []; this.drops = []; this.sparks = []; this.breathAt = null; this.knit = track('live', to) ? { at: to } : null; this.on.seek(to + over); } } }
  }
  // How far the world has dissolved, 0..1: up over the two beats before a switch, back over the four after it.
  dissolve(t) { let k = 0; const a = this.arm, up = x => smooth((t - x + 2*BEAT)/(2*BEAT));
    if (a && !a.stay && t >= a.at - 2*BEAT) k = up(a.at)*(a.kind === 'act' && a.to >= 254 && t >= 254 ? 0 : 1);
    if (this.knit) k = Math.max(k, t < this.knit.at ? 1 : 1 - smooth((t - this.knit.at)/(4*BEAT))); return k*(t >= 254 && t <= 274 ? 0 : 1); }
  get allDrops() { return this.drops.length ? [...DROPS, ...this.drops] : DROPS; }
  // How the build and the drops bend the picture, scripted and live together.
  shape(t) { return dropState(t, this.allDrops); }
}
