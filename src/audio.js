// Generated score, locked to the ride clock, and the instrument the rider plays over it. Notes come from the seed,
// density from the act. Every event is scheduled ahead on the audio clock at ride time t, so sound and picture agree.
//
//   kick, hats, impacts ........................ drums ─────────────────────────────┐
//   sub, bassline ........ bassCut ─ duck ─ dynB ──────────────────────────────────┤
//   drone, bells, lead, loop, Shepard ─ formant ─ high-pass ─ low-pass ─ cut ┐       ├─ master ─ soft clip ─ limiter
//   reverb return ──────────────────────────────────────────────── mix ─ duck ─ glue ─ dyn ─ tuck ┘
import { BEAT, BAR, STEP, DURATION, rng, track, actAt, kickOn, hushed, dropState, smooth } from './ride.js';
import { LOOP } from './play.js';

const db = x => Math.pow(10, x/20), clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const curve = k => { const a = new Float32Array(2049); for (let i = 0; i < a.length; i++) a[i] = Math.tanh(k*(i/1024 - 1)); return a; };
// Basslines, 16 steps: a chord degree (0, 4 or 7), or a rest. One of the three is the seed's.
const BASS = { 1: ['..0...0...0...4.', '..0...4...0...7.', '..0...0...7...4.'], 2: ['0...............', '0...............', '0.........4.....'],
  3: ['0..0..0...0..0..', '0..0..4...0..7..', '0..7..0...0..4..'], 5: ['0000000000000000', '0000000000004444', '0070007000700470'], 7: ['0...............', '0...............', '0...............'] };
const LONG = { 2: 1.9, 7: 2.3 };                        // held notes, seconds; every other act plays them short
const AHEAD = .15;

export class Score {
  constructor() { this.ctx = null; this.step = -1; this.next = null; this.stop = Infinity; this.panners = []; this.voices = []; }
  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    const c = this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    const gain = (v, ...to) => { const g = c.createGain(); g.gain.value = v; to.forEach(n => g.connect(n)); return g; };
    const filt = (type, f, Q = .7) => { const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = Q; return b; };
    const osc = (type, to) => { const o = c.createOscillator(); o.type = type; o.connect(to); o.start(); return o; };
    const shape = k => { const w = c.createWaveShaper(); w.curve = curve(k); return w; };
    const comp = (th, ratio, knee, at, rel) => { const d = c.createDynamicsCompressor(); d.threshold.value = th; d.ratio.value = ratio; d.knee.value = knee; d.attack.value = at; d.release.value = rel; return d; };
    // Output: clip softly, then catch what is left. Nothing here pumps the quiet parts up.
    const limit = this.limit = comp(-3, 20, 0, .003, .1), clip = shape(1); limit.connect(c.destination); clip.connect(limit);
    this.master = gain(0, clip); this.dip = gain(1, this.master);
    this.drums = gain(1, this.dip);
    // Music bus
    this.tuck = gain(1, this.dip); this.tuckF = filt('lowpass', 20000); this.tuckF.connect(this.tuck); this.dyn = gain(.2, this.tuckF);
    const glue = comp(-12, 2.5, 12, .02, .2); glue.connect(this.dyn); this.duckM = gain(1, glue); this.mix = gain(1, this.duckM);
    this.cut = gain(1, this.mix); this.lpM = filt('lowpass', 20000); this.lpM.connect(this.cut); this.hpM = filt('highpass', 20); this.hpM.connect(this.lpM);
    this.formant = filt('peaking', 900, 2); this.formant.gain.value = 0; this.formant.connect(this.hpM); this.music = this.formant;
    const len = Math.floor(c.sampleRate*3.5), ir = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random()*2-1)*Math.pow(1-i/len, 2.8); }
    const rev = c.createConvolver(); rev.buffer = ir; this.wet = gain(.5, this.mix); this.send = gain(1, rev); rev.connect(this.wet);
    // One knob for the pitch of everything sustained: grips, the climb before a drop, and the tape stop into Stillness.
    this.bendC = c.createConstantSource(); this.bendC.offset.value = 0; this.bendC.start(); this.tapeC = c.createConstantSource(); this.tapeC.offset.value = 0; this.tapeC.start();
    this.climbC = c.createConstantSource(); this.climbC.offset.value = 0; this.climbC.start();
    const bends = (o, ...from) => from.forEach(s => s.connect(o.detune));
    // Drone
    this.padPan = c.createStereoPanner(); this.padPan.connect(this.music); this.lp = filt('lowpass', 200); this.droneG = gain(0, this.padPan, this.send); this.lp.connect(this.droneG);
    this.drone = [1, 1.003, 1.5, 2.002, 2.997].map((r, i) => { const p = c.createStereoPanner(); p.pan.value = [-.7,.7,0,-.3,.3][i]; p.connect(this.lp);
      const o = osc(i < 3 ? 'sawtooth' : 'triangle', gain([.22,.22,.12,.1,.05][i], p)); bends(o, this.bendC, this.tapeC); return { o, r }; });
    // Shepard-Risset glissando: always falling, never lower. Pairs with the Droste core.
    this.shG = gain(0, this.music, this.send); this.shep = Array.from({ length: 8 }, () => { const g = gain(0, this.shG), o = osc('sine', g); bends(o, this.tapeC); return { o, g }; });
    // Wind, opened by speed; the same noise makes the riser, the hats and the impacts.
    const nb = this.noise = c.createBuffer(1, c.sampleRate*3, c.sampleRate), nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random()*2-1;
    const n = c.createBufferSource(); n.buffer = nb; n.loop = true; n.start();
    this.windF = filt('bandpass', 240, .8); this.windG = gain(0, this.music); n.connect(this.windF).connect(this.windG);
    this.riseF = filt('bandpass', 300, 3); this.riseG = gain(0, this.mix, this.send); n.connect(this.riseF).connect(this.riseG);
    // Bass: sub with shaped harmonics (small speakers play those, and the ear fills in the rest), and a filtered saw pair.
    this.dynB = gain(.2, this.dip); this.duckB = gain(1, this.dynB); this.bassHP = filt('highpass', 20); this.bassHP.connect(this.duckB);
    const subLP = filt('lowpass', 180), sat = shape(2.5); sat.connect(subLP); this.subG = gain(0, this.bassHP); subLP.connect(this.subG);
    this.sub = [osc('sine', gain(.7, sat)), osc('sine', gain(.35, sat))]; this.sub.forEach(o => bends(o, this.bendC, this.tapeC));
    this.bassG = gain(0, this.bassHP); this.drive = gain(1); const bs = shape(1.6); this.drive.connect(bs); bs.connect(this.bassG); this.bassF = filt('lowpass', 220, 4); this.bassF.connect(this.drive);
    this.bass = [0, 1].map(() => { const o = osc('sawtooth', gain(.5, this.bassF)); bends(o, this.bendC, this.tapeC, this.climbC); return o; });
    // Lead: the theremin in the right hand.
    this.leadP = c.createPanner(); this.leadP.panningModel = 'HRTF'; this.leadP.refDistance = 1; this.leadP.rolloffFactor = .3; this.leadP.positionZ.value = -1; this.leadP.connect(this.music); this.leadP.connect(gain(.8, this.send));
    this.leadG = gain(0, this.leadP); this.lead = osc('sine', this.leadG); this.leadMG = gain(0); this.leadMG.connect(this.lead.frequency); this.leadM = osc('sine', this.leadMG); bends(this.lead, this.bendC); bends(this.leadM, this.bendC);
  }
  get running() { return this.ctx?.state === 'running'; }
  // Sound leaves the speaker this long after its time on the audio clock.
  get latency() { return this.running ? this.ctx.outputLatency || this.ctx.baseLatency || .03 : 0; }
  compose(w) { const r = rng(w.seed ^ 0x5bd1e995);
    return { w, riff: Array.from({ length: 32 }, () => ({ deg: Math.floor(r()*w.mode.length*2), p: r(), side: r()*2-1, up: r()*2-1 })), chords: [0, ...[3,4,5,1].sort(() => r()-.5).slice(0,3)], line: Math.floor(r()*3) }; }
  setWorld(w) { this.song = this.next?.w === w ? this.next : this.compose(w); this.next = null; if (this.glide?.song !== this.song) this.glide = null; }
  // A new seed on its way: notes from `at` on already belong to it, and the held voices glide there.
  setNext(w, at, t) { this.next = w && { ...this.compose(w), at }; this.glide = w ? { at, from: this.hz(this.chord(t), 0), song: this.next } : null; }
  songAt(t) { return this.next && t >= this.next.at - 1e-6 ? this.next : this.song; }
  hz(deg, oct, song = this.song) { const m = song.w.mode, L = m.length; return song.w.root*Math.pow(2, oct + Math.floor(deg/L) + m[((deg%L)+L)%L]/12); }
  chord(t, song = this.song) { return song.chords[Math.floor(t/20 + 1e-6) % 4]; }
  // 0..1 (hand height, or a stored loop note) to a pitch of the current chord. Always in key.
  note01(pos, t, oct, song = this.songAt(t)) { const L = song.w.mode.length; return this.hz(this.chord(t, song) + Math.round(clamp(pos, 0, 1)*2*L), oct, song); }
  // Pitch of the held voices. A new seed's key arrives over the same six beats as its colours.
  root(t) { const g = this.glide; if (!g) return this.hz(this.chord(t), 0); const k = smooth((t - g.at + 2*BEAT)/(6*BEAT));
    if (k >= 1 && this.song === g.song) { this.glide = null; return this.hz(this.chord(t), 0); }
    return g.from*Math.pow(this.hz(this.chord(t, g.song), 0, g.song)/g.from, k); }
  // onBeat: the jump lands on a bar and nothing was scheduled past it, so there is nothing to cover.
  seek(onBeat) { this.step = -1; this.stop = Infinity; if (!this.ctx || onBeat) return; const now = this.ctx.currentTime;    // cover the few notes already queued
    for (const [p, v] of [[this.cut.gain, 1], [this.duckM.gain, 1], [this.duckB.gain, 1], [this.bassG.gain, 0], [this.subG.gain, 0]]) { p.cancelScheduledValues(now); p.setTargetAtTime(v, now, .01); }
    this.dip.gain.cancelScheduledValues(now); this.dip.gain.setTargetAtTime(0, now, .006); this.dip.gain.setTargetAtTime(1, now + .03, .01); }

  // s: what the ride and the rider are doing now (see main.js)
  tick(t, playing, s) {
    if (!this.ctx || !this.song) return;
    const c = this.ctx, now = c.currentTime, set = (p, v, k = .03) => p.setTargetAtTime(v, now, k), b = s.bends, d = s.shape;
    const still = track('speed', t) < .05 ? 1 : 0, root = this.root(t), f = this.f = s.flow;
    set(this.master.gain, playing ? s.volume*track('fade', t)*1.5 : 0, .08);
    const level = db(track('dyn', t) + 2*b.energy), over = db(Math.min(0, track('dyn', t)*.5));
    set(this.dyn.gain, level*1.5, .1); set(this.dynB.gain, over, .1);
    set(this.tuck.gain, s.menu ? .56 : 1, .3); set(this.tuckF.frequency, s.menu ? 1500 : 20000, .3);
    // The rider's hands
    const cents = clamp(b.gy, -1, 1)*200; set(this.bendC.offset, cents); set(this.padPan.pan, clamp(b.gx, -1, 1)*.5);
    const wide = clamp(-Math.log2(s.userScale), -1, 1);                                              // pulled apart: a bigger room
    set(this.wet.gain, clamp(.5 + b.gz*.2 + wide*.2, .3, .85)*(1 + d.hush), .1);
    set(this.formant.frequency, 950*Math.pow(3.16, b.rx)); set(this.formant.gain, 9*Math.min(1, Math.abs(b.rx)*3));
    const down = Math.max(0, -b.ry), breath = b.breath; set(this.lpM.frequency, 20000*Math.pow(.035, down));
    set(this.hpM.frequency, 20*Math.pow(30, breath)*Math.pow(12.5, d.build), .08);
    // Riser: scripted builds and held breath
    const held = s.breathBeats ? clamp(s.breathBeats/8, 0, 1) : 0, rise = Math.max(d.build, held*.9), rising = Math.max(rise, 0);
    set(this.riseG.gain, rising > .01 ? db(-34 + 20*rising)*1.6 : 0, .05); set(this.riseF.frequency, 300*Math.pow(20, rising), .05);
    set(this.climbC.offset, 1200*d.build, .05);
    const tape = t > 250 && t < 281 ? (t < 254 ? 1 - track('speed', t)/9.6 : 1 - smooth((t - 274)/7)) : 0; set(this.tapeC.offset, -1200*tape, .03);
    // Held voices
    this.drone.forEach(x => set(x.o.frequency, root*x.r, .06));
    set(this.droneG.gain, still ? .16 : .26, .4);
    set(this.lp.frequency, (140 + 900*track('sky', t) + 25*s.phys + 160*Math.sin(Math.PI*2*t/(16*BEAT)))*Math.pow(2, -wide), .1);
    set(this.windG.gain, Math.min(.2, s.phys*.006 + b.lt*.05), .15); set(this.windF.frequency, Math.min(3000, 240 + s.phys*55 + b.lt*500), .15);
    set(this.shG.gain, track('droste', t)*(1 - still)*.085, .4);
    this.shep.forEach((v, i) => { const x = ((i - f*.18) % 8 + 8) % 8, e = Math.sin(Math.PI*x/8), hz = root*.7*Math.pow(2, x);
      (x > 7.7 || x < .3) ? v.o.frequency.setValueAtTime(hz, now) : set(v.o.frequency, hz); set(v.g.gain, e*e*.4); });
    const f0 = root; set(this.sub[0].frequency, f0, .04); set(this.sub[1].frequency, f0*2, .04);
    const ant = this.ant = t > 65 && t < 117.5 ? clamp(-track('scale', t)/1.6, 0, 1) : 0; set(this.bassHP.frequency, 20*Math.pow(15, ant), .1);
    this.open = 220*Math.pow(2, 3*b.lt + b.energy + (d.hit > .05 ? d.hit : 0)); set(this.drive.gain, 1 + 1.5*b.lt);
    // Lead: level at once, pitch in steps of the scale on the 16ths
    const step16 = Math.floor(t/STEP); if (step16 !== this.leadStep) { this.leadStep = step16; this.leadHz = this.note01(s.height, t, 2); }
    set(this.lead.frequency, this.leadHz, .03); set(this.leadM.frequency, this.leadHz*2.01, .03); set(this.leadMG.gain, this.leadHz*.6*(1 + Math.max(0, b.ry)), .05);
    const lv = playing ? .13*Math.pow(s.sing, 1.5) : 0; set(this.leadG.gain, still ? lv*6 : lv, s.sing > (this.sing || 0) ? .03 : .08); this.sing = s.sing;
    if (s.hand) { set(this.leadP.positionX, s.hand.x); set(this.leadP.positionY, s.hand.y); set(this.leadP.positionZ, Math.min(-.2, s.hand.z)); }
    if (!playing) { this.step = -1; return; }
    // Schedule
    if (this.step < 0) this.step = Math.ceil(t/STEP - .1);
    const ahead = Math.min(t + AHEAD, this.stop - 1e-4); while (this.step*STEP < ahead && this.step*STEP < DURATION) { this.beat(this.step, now + Math.max(0, this.step*STEP - t), s); this.step++; }
  }
  // Everything that happens on 16th number n, sounding at `when` on the audio clock.
  beat(n, when, s) {
    const c = this.ctx, t = n*STEP, e = track('beat', t), song = this.songAt(t), act = actAt(t + 1e-6), b = s.bends, held = s.breathAt !== null && t > s.breathAt + BEAT*.5;
    const d = dropState(t + .01, s.drops), quiet = hushed(t, s.drops), drop = s.drops.find(x => Math.abs(x.t - t) < 1e-3), chord = this.chord(t, song), k16 = n % 16, S = .003;
    // The gap: two 16ths of nothing but reverb before a drop.
    if (s.drops.some(x => !x.live && Math.abs(x.t - 2*STEP - t) < 1e-3)) this.cut.gain.setTargetAtTime(.03, when, .012);
    if (drop) { this.cut.gain.cancelScheduledValues(when); this.cut.gain.setTargetAtTime(1, when, .004); this.drop(when, drop.size, song, chord); s.onDrop?.(when - c.currentTime, drop.size); }
    // Kick, on the same beats as the heartbeat you see
    const kick = n % 4 === 0 && e > .02 && !held && !drop && kickOn(n/4, s.drops);
    if (kick) { this.thump(when, 115, 42, .11, .62*Math.sqrt(e), .32); this.thump(when, 230, 84, .06, .13*e, .09, 'triangle'); s.onKick?.(when - c.currentTime, e); }
    if (kick || drop) { const deep = d.hit > .3 ? .3 : 1 - .55*Math.sqrt(e); for (const p of [this.duckM.gain, this.duckB.gain]) { p.setTargetAtTime(deep, when, S); p.setTargetAtTime(1, when + .025, .09); } }
    // Hats: 8ths in Moire and Descent, or when the rider asks
    const hats = !quiet && !held && e > .3 && ((act === 3 && t > 115) || (act === 5 && t >= 205) || b.ly > .3 || b.energy > .5);
    if (hats && n % 4 === 2) this.hat(when, .07, n % 8 < 4 ? .3 : -.3); else if (hats && n % 2 === 1 && (b.ly > .6 || (act === 5 && t >= 225))) this.hat(when, .03, n % 4 === 1 ? .3 : -.3);
    // Sub and bassline
    const subs = quiet || held ? 0 : { 1: .55*smooth((t - 20)/20), 2: 1 - this.ant, 3: .75, 5: 1, 7: .3*smooth((t - 277.5)/10) }[act] || 0;
    if (n % 2 === 0 || quiet) this.subG.gain.setTargetAtTime(.36*subs*(act === 5 && k16 >= 12 ? .7 : 1), when, quiet ? .03 : .05);
    const line = BASS[act]?.[song.line], ch = line && !quiet && !held && (act !== 1 || t >= 22.5) && (act !== 7 || t >= 277.5) ? line[k16] : '.';
    if (ch !== '.') { const deg = chord + (ch === '7' ? song.w.mode.length : +ch), hz = this.hz(deg, 1, song), long = LONG[act], v = (long ? .3 : .34)*(act === 5 && n % 4 ? .8 : 1)*(act === 7 ? .5 : 1);
      this.bass[0].frequency.setTargetAtTime(hz, when, .008); this.bass[1].frequency.setTargetAtTime(hz + 1.6, when, .008);
      const g = this.bassG.gain, F = this.bassF.frequency; g.setTargetAtTime(v, when, .004); g.setTargetAtTime(v*.6, when + .03, .06); g.setTargetAtTime(0, when + (long || STEP*.8), long ? .1 : .02);
      F.setTargetAtTime(Math.min(9000, this.open*4), when, .004); F.setTargetAtTime(this.open, when + .02, .12); }
    else if (quiet || held) this.bassG.gain.setTargetAtTime(0, when, .02);
    // Bells: a chord on each bar, the seed's riff between, and the rider's loop
    const shift = Math.abs(b.lx) > .8 ? 4*Math.sign(b.lx) : Math.abs(b.lx) > .33 ? 2*Math.sign(b.lx) : 0, high = b.ry > .4;
    if (e >= .04 && !quiet) { const r = song.riff[n % 32];
      if (k16 === 0) for (const k of [0, 2, 4]) this.bell(this.hz(chord + k, 2, song), when, .06*Math.max(e, .3), (k - 2)*.4, .3, 2.6, 'triangle');
      if (r.p < .25 + e*.5 + .4*b.ly + .25*b.energy) { const v = (.05 + .05*e)*(n % 4 ? .7 : 1), hz = this.hz(chord + r.deg + shift, 3, song); this.bell(hz, when, v, r.side, r.up, .55, 'sine'); if (high) this.bell(hz*2, when + .02, v*.35*b.ry, -r.side, r.up, .4, 'sine'); } }
    const p = s.loop[n % LOOP]; if (p !== null && !drop) this.pluck(p, t, when, shift);
    if (s.waves.some(w => Math.abs(w.t - t) < 1e-3)) this.bell(this.hz(chord + 4, 2, song), when, .16, 0, 0, 1.6, 'sine');
  }
  end(o, ...rest) { this.voices.push(o); o.onended = () => { this.voices = this.voices.filter(v => v !== o); rest.forEach(n => n.disconnect()); }; }
  thump(when, from, to, sweep, v, len, type = 'sine', out = this.drums) { const c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.type = type;
    o.frequency.setValueAtTime(from, when); o.frequency.exponentialRampToValueAtTime(to, when + sweep); g.gain.setValueAtTime(0, when); g.gain.linearRampToValueAtTime(v, when + .002); g.gain.exponentialRampToValueAtTime(.001, when + len);
    o.connect(g).connect(out); o.start(when); o.stop(when + len + .03); this.end(o, g); }
  burst(when, type, f, v, len, pan) { const c = this.ctx, o = c.createBufferSource(), F = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner(); o.buffer = this.noise; F.type = type; F.frequency.value = f; p.pan.value = pan;
    g.gain.setValueAtTime(v, when); g.gain.exponentialRampToValueAtTime(.0008, when + len); o.connect(F).connect(g).connect(p).connect(this.drums); o.start(when, Math.random()*2, len + .02); this.end(o, F, g, p); }
  hat(when, v, pan) { this.burst(when, 'highpass', 7000, v, .045, pan); }
  drop(when, size, song, chord) {                          // the floor falls out: long kick, a sub sliding down two octaves, a hit, a low stab
    const c = this.ctx, f = this.hz(chord, 0, song); this.thump(when, 150, 38, .25, .72*size, .6); this.thump(when, 300, 90, .1, .16*size, .14, 'triangle'); this.burst(when, 'lowpass', 500, .4*size, .35, 0);
    const o = c.createOscillator(), w = c.createWaveShaper(), g = c.createGain(), lp = c.createBiquadFilter(); w.curve = this.dropCurve ||= curve(3); lp.type = 'lowpass'; lp.frequency.value = 260;
    o.frequency.setValueAtTime(f*4, when); o.frequency.exponentialRampToValueAtTime(f, when + 1.5*BEAT); g.gain.setValueAtTime(0, when); g.gain.linearRampToValueAtTime(.42*size, when + .005); g.gain.setTargetAtTime(0, when + BEAT, BAR*.5);
    o.connect(w).connect(lp).connect(g).connect(this.dynB); o.start(when); o.stop(when + 3*BAR); this.end(o, w, g, lp);
    for (const k of [0, 2, 4]) this.bell(this.hz(chord + k, 1, song), when, .12*size, (k - 2)*.4, 0, 2.4, 'triangle'); }
  bell(f, when, v, x, y, dur, type) {                      // each note is a point in space that flies past you
    const c = this.ctx, now = c.currentTime; this.panners = this.panners.filter(e => e > now); if (this.panners.length >= 8 || this.voices.length >= 24) return; this.panners.push(when + dur);
    const o = c.createOscillator(), m = c.createOscillator(), mg = c.createGain(), g = c.createGain(), p = c.createPanner();
    o.type = type; o.frequency.value = f; m.frequency.value = f*2.01; mg.gain.setValueAtTime(f*1.1, when); mg.gain.exponentialRampToValueAtTime(1, when+dur*.6);
    m.connect(mg).connect(o.frequency); g.gain.setValueAtTime(0, when); g.gain.linearRampToValueAtTime(v*2.4, when+.008); g.gain.exponentialRampToValueAtTime(.0005, when+dur);
    p.panningModel = 'HRTF'; p.refDistance = 2; p.rolloffFactor = .6; p.positionX.value = x*3; p.positionY.value = y*1.5;
    p.positionZ.setValueAtTime(-5, when); p.positionZ.linearRampToValueAtTime(2.5, when+dur);
    o.connect(g).connect(p); p.connect(this.music); p.connect(this.send); o.start(when); m.start(when); o.stop(when+dur+.05); m.stop(when+dur+.05); this.end(o, m, mg, g, p);
  }
  pluck(pos, t, when, shift = 0) {                         // a loop note
    const c = this.ctx, song = this.songAt(t), L = song.w.mode.length, f = this.hz(this.chord(t, song) + Math.round(pos*2*L) + shift, 2, song);
    const o = c.createOscillator(), m = c.createOscillator(), mg = c.createGain(), g = c.createGain(), p = c.createStereoPanner(); o.frequency.value = f; m.frequency.value = f*2.01; p.pan.value = pos*1.2 - .6;
    mg.gain.setValueAtTime(f*1.6, when); mg.gain.exponentialRampToValueAtTime(1, when + .25); m.connect(mg).connect(o.frequency); g.gain.setValueAtTime(0, when); g.gain.linearRampToValueAtTime(.16, when + .004); g.gain.exponentialRampToValueAtTime(.0005, when + .4);
    o.connect(g).connect(p); p.connect(this.music); p.connect(this.send); o.start(when); m.start(when); o.stop(when + .42); m.stop(when + .42); this.end(o, m, mg, g, p); }
  // A note just tapped in. If its step is still to come, the schedule will play it.
  tap(n, pos, t) { if (!this.ctx || !this.song || (this.step >= 0 && n >= this.step)) return; this.pluck(pos, n*STEP, this.ctx.currentTime + Math.max(0, n*STEP - t)); }
  // A wave armed for time `at`, in case that 16th is already scheduled.
  waveBell(at, t) { if (!this.ctx || !this.song || this.step < 0 || this.step*STEP <= at + 1e-6) return; this.bell(this.hz(this.chord(at) + 4, 2), this.ctx.currentTime + Math.max(0, at - t), .16, 0, 0, 1.6, 'sine'); }
}
