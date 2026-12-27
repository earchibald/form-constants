import * as THREE from '../vendor/three.module.js';
import { DURATION, BEAT, BAR, STEP, ACTS, KNOBS, GATE0, FLOWER0, actAt, track, integral, world, smooth, kickOn, dropWaves } from './ride.js';
import { U, build } from './layers.js';
import { Score } from './audio.js';
import { Play, dead, LOOP } from './play.js';
import { Hands, label, FONT, button, inside, emulate } from './hands.js';
import { COPY, fill } from './copy.js';
import { SEEDS } from './seeds.js';

const $ = id => document.getElementById(id), q = new URLSearchParams(location.search);
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), mix = (a, b, k) => a + (b - a)*k;
const stored = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch { return null; } };

// ---------- state ----------
const knobs = Object.fromEntries(Object.entries(KNOBS).map(([k, v]) => [k, v.def])), keys = Object.keys(KNOBS);
for (const k of keys) if (KNOBS[k].local) { const v = parseFloat(stored('fc.'+k)); if (isFinite(v)) knobs[k] = clamp(v, KNOBS[k].min, KNOBS[k].max); }
let W, seed = 7, t = 34, travel = 0, flow = 0, idle = 0, playing = false, begun = false, ended = false, dirty = true;
let morph = null, anchor = null, m = 1, snap = true, toast = null, ringDirty = true;
const score = new Score();
const newSeed = () => { const s = SEEDS.filter(x => x !== seed); return s[Math.floor(Math.random()*s.length)]; };   // only seeds measured for flashes
const play = new Play({
  seed() { setSeed(morph.to.seed); save(); },
  seek(x) { seek(x, true); },
  armed(a) { morph = null; score.setNext(null); score.stop = Infinity; if (!a) return;
    if (a.kind === 'seed') { morph = { at: a.at, from: W, to: world(newSeed()) }; score.setNext(morph.to, a.at, t); } else if (!a.stay) score.stop = a.at; },
  tap(n, pos) { score.tap(n, pos, t); }, wave(at) { score.waveBell(at, t); haptic('right', .5, 30, at - t); },
  loop() { ringDirty = true; if (W) save(); }, say(k) { toast = { text: COPY.captions[k], until: performance.now() + (k.startsWith('armed') ? 3200 : 2200) }; } });

function setSeed(s) { seed = s >>> 0; W = world(seed); knobs.symmetry = W.symmetry; score.setWorld(morph?.to.seed === seed ? (W = morph.to) : W); if (morph && morph.to !== W) morph = null;
  U.uPlan.value = W.plan; U.uHand.value = W.hand; U.uDiv.value = W.divergence; U.uHopf.value.set(...W.hopf); dirty = true; }
// While the ride is moving, a new seed or act arrives on a bar line; otherwise at once.
function permute() { if (playing) play.pressA(t); else { play.reset(); morph = null; setSeed(newSeed()); save(); } }
function nextAct() { if (playing) play.pressX(t); else { const over = ended; seek(ACTS[(actAt(t)+1) % ACTS.length].t); if (over) playing = true; } }
function seek(x, onBeat) { t = clamp(x, 0, DURATION); idle = 0; anchor = null; ended = false; if (!onBeat) { play.reset(); morph = null; score.setNext(null); snap = true; } score.seek(onBeat); }
function load() { const h = new URLSearchParams(location.hash.slice(1)); play.reset(); morph = null; setSeed(+h.get('seed') || 7);
  for (const k of keys) if (!KNOBS[k].local) knobs[k] = h.has(k) && isFinite(+h.get(k)) ? clamp(+h.get(k), KNOBS[k].min, KNOBS[k].max) : KNOBS[k].seeded ? knobs[k] : KNOBS[k].def;
  play.code = h.get('loop'); dirty = snap = true; }
let saving = false;
function save() { if (saving) return; saving = true; const h = new URLSearchParams({ seed });
  for (const k of keys) { if (KNOBS[k].local) { stored('fc.'+k, knobs[k]); continue; } const d = KNOBS[k].seeded ? W.symmetry : KNOBS[k].def; if (Math.abs(knobs[k]-d) > 1e-6) h.set(k, +knobs[k].toFixed(3)); }
  if (play.code) h.set('loop', play.code); history.replaceState(null, '', '#' + h); dirty = true; saving = false; }
function begin() { openMenu(false); score.start(); seek(0); playing = begun = true; document.body.classList.add('riding'); }

// ---------- scene ----------
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: q.has('test') });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setClearColor(0); document.body.prepend(renderer.domElement);
renderer.xr.enabled = true; renderer.xr.setReferenceSpaceType('local'); renderer.xr.setFramebufferScaleFactor(+q.get('res') || 1.1);
const scene = new THREE.Scene(), rig = new THREE.Group(), camera = new THREE.PerspectiveCamera(80, 1, .1, 900);
rig.matrixAutoUpdate = false; rig.add(camera); scene.add(rig);
const layers = build(scene); U.uGate0.value = GATE0; U.uFlower0.value = FLOWER0;
const eyes = [-1, 1].map(e => { const c = new THREE.PerspectiveCamera(80, 1, .1, 900); c.position.x = e*.0315; c.userData.eye = e; camera.add(c); return c; });
let stereo = q.has('stereo');

const caption = label(1024, 270, 1.9); rig.add(caption.p);
let capText = '';
const fit = (x, text, size, weight, width) => { x.font = `${weight} ${size}px ${FONT}`; const w = x.measureText(text).width; if (w > width) x.font = `${weight} ${Math.floor(size*width/w)}px ${FONT}`; };
function say(lines, a) { const s = lines.join('|'); caption.p.visible = a > .01; caption.p.material.opacity = a;
  if (s === capText || a <= .01) return; capText = s; const { x, w, h, tex } = caption; x.clearRect(0, 0, w, h); x.textAlign = 'center'; x.fillStyle = '#fff';
  lines.forEach((l, i) => { fit(x, l, i ? 36 : 60, i ? 400 : 600, w - 30); x.globalAlpha = i ? .85 : 1; x.fillText(l, w/2, 80 + i*62); }); x.globalAlpha = 1; tex.needsUpdate = true; }

// ---------- the menu: point and pull a trigger, or use a stick and A. Hands point and pinch ----------
const menu = label(1000, 1110, .54); menu.p.renderOrder = 22; rig.add(menu.p); let menuOpen = false, page = 'ride', hot = '', focus = 'play', drag3 = null;
const BTN = [
  { id: 'play', x: 40, y: 104, w: 293, h: 88, primary: true, get text() { return ended ? COPY.menu.again : playing ? COPY.menu.pause : COPY.menu.resume; }, go() { if (ended) begin(); else playing = !playing; } },
  { id: 'next', x: 353, y: 104, w: 293, h: 88, text: COPY.menu.next, go() { nextAct(); } },
  { id: 'seed', x: 667, y: 104, w: 293, h: 88, text: COPY.menu.seed, go: () => permute() },
  { id: 'legend', x: 40, y: 1000, w: 293, h: 84, text: COPY.menu.legend, go() { page = 'legend'; focus = 'back'; } },
  { id: 'close', x: 353, y: 1000, w: 293, h: 84, text: COPY.menu.close, go() { openMenu(false); } },
  { id: 'leave', x: 667, y: 1000, w: 293, h: 84, text: COPY.menu.leave, go() { session?.end(); } }];
const BACK = [{ id: 'back', x: 353, y: 1000, w: 293, h: 84, primary: true, text: COPY.menu.back, go() { page = 'ride'; focus = 'legend'; } }];
const ROWS = keys.map((k, i) => ({ id: k, x: 20, y: 206 + i*65, w: 960, h: 65 })), BAR_ = { x: 390, w: 470 };
const buttons = () => page === 'ride' ? BTN : BACK, rows = () => page === 'ride' ? ROWS : [];
// Stick navigation goes through these lines: a row of buttons, each slider, a row of buttons.
const LINES = [['play', 'next', 'seed'], ...keys.map(k => [k]), ['legend', 'close', 'leave']];
function openMenu(on) { if (on === menuOpen) return; if (on) { hands.place(menu, .72, .1); page = 'ride'; focus = ''; play.rest(); } else { drag3 = null; for (const h of hands.slots) h.latch = true; } menuOpen = menu.p.visible = on; dirty = true; }
function setKnob(k, px) { const K = KNOBS[k], v = K.min + clamp((px - BAR_.x)/BAR_.w, 0, 1)*(K.max-K.min); knobs[k] = clamp(Math.round(v/K.step)*K.step, K.min, K.max); dirty = true; }
function nudge(k, dir) { const K = KNOBS[k]; knobs[k] = clamp(knobs[k] + dir*K.step, K.min, K.max); save(); }
function navigate(x, y) { if (page !== 'ride') return; let r = LINES.findIndex(l => l.includes(focus)); if (r < 0) { focus = 'play'; dirty = true; return; }
  if (y) { const c = LINES[r].indexOf(focus); r = (r + y + LINES.length) % LINES.length; focus = LINES[r][Math.min(c, LINES[r].length-1)]; }
  else if (LINES[r].length > 1) focus = LINES[r][(LINES[r].indexOf(focus) + x + 3) % 3]; else nudge(focus, x); dirty = true; }
function drawMenu() { const { x, w, h, tex } = menu; x.clearRect(0, 0, w, h); x.fillStyle = 'rgba(8,6,20,.94)'; x.beginPath(); x.roundRect(0, 0, w, h, 44); x.fill(); const lit = hot || focus;
  x.textAlign = 'left'; x.fillStyle = '#fff'; x.font = `600 40px ${FONT}`; x.fillText(page === 'legend' ? COPY.menu.legendTitle : ended ? fill(COPY.menu.endedTitle, { seed }) : COPY.acts[actAt(t)], 44, 72);
  if (page === 'legend') drawLegend(x, w);
  else { x.textAlign = 'right'; x.fillStyle = '#cfcbe6'; x.font = `400 32px ${FONT}`; x.fillText(`${ended ? '' : `${COPY.page.seed} ${seed}   `}${W.palette}`, w-44, 72); }
  for (const b of buttons()) button(x, b, lit === b.id);
  for (const r of rows()) { const K = KNOBS[r.id], v = (knobs[r.id]-K.min)/(K.max-K.min), on = lit === r.id, y = r.y + r.h/2;
    if (on) { x.fillStyle = 'rgba(169,156,255,.16)'; x.beginPath(); x.roundRect(r.x, r.y+3, r.w, r.h-6, 16); x.fill(); }
    x.textAlign = 'left'; x.fillStyle = on ? '#ffd76a' : '#e4e0f4'; x.font = `500 31px ${FONT}`; x.fillText(COPY.knobs[r.id], 44, y+11);
    x.fillStyle = 'rgba(255,255,255,.2)'; x.fillRect(BAR_.x, y-5, BAR_.w, 10); x.fillStyle = on ? '#ffd76a' : '#a99cff'; x.fillRect(BAR_.x, y-5, BAR_.w*v, 10); x.beginPath(); x.arc(BAR_.x + BAR_.w*v, y, 15, 0, 7); x.fill();
    x.textAlign = 'right'; x.fillStyle = '#cfcbe6'; x.fillText(String(+knobs[r.id].toFixed(2)), w-40, y+11); }
  tex.needsUpdate = true; }
// The controls page. Pictures say which control, words say what it does.
const LEFT = [['trigger', 'lTrigger'], ['grip', 'grip'], ['stick-y', 'lStickY'], ['stick-x', 'lStickX'], ['X', 'x'], ['Y', 'y'], ['stick-in', 'lClick'], ['menu', 'menuButton'], ['hand', 'handPinch'], ['hand', 'handHold']];
const RIGHT = [['trigger', 'rTrigger'], ['height', 'rHeight'], ['stick-y', 'rStickY'], ['stick-x', 'rStickX'], ['A', 'a'], ['B', 'b'], ['stick-in', 'rClick'], ['grips', 'bothGrips'], ['sticks', 'bothClicks'], ['hands', 'handTwo']];
function icon(x, kind, cx, cy, r = 21) { const line = (...p) => { x.beginPath(); p.forEach(([a, b], i) => i ? x.lineTo(cx+a, cy+b) : x.moveTo(cx+a, cy+b)); x.stroke(); }, ring = (a = 0, k = r) => { x.beginPath(); x.arc(cx+a, cy, k, 0, 7); x.stroke(); }, dot = (a = 0, b = 0, k = 7) => { x.beginPath(); x.arc(cx+a, cy+b, k, 0, 7); x.fill(); };
  x.strokeStyle = x.fillStyle = '#ffd76a'; x.lineWidth = 3; x.lineJoin = x.lineCap = 'round'; const tip = (a, b, dx, dy) => line([a-dx-dy, b-dy-dx], [a, b], [a-dx+dy, b-dy+dx]);
  if (kind.length === 1) { ring(); x.font = `700 25px ${FONT}`; x.textAlign = 'center'; x.fillText(kind, cx, cy+9); }
  else if (kind === 'menu') { ring(); for (const y of [-7, 0, 7]) line([-9, y], [9, y]); }
  else if (kind === 'trigger') { x.beginPath(); x.moveTo(cx-15, cy-16); x.lineTo(cx+15, cy-16); x.quadraticCurveTo(cx+13, cy+14, cx-9, cy+18); x.quadraticCurveTo(cx+2, cy, cx-15, cy-16); x.fill(); }
  else if (kind === 'grip') { x.beginPath(); x.roundRect(cx-9, cy-19, 18, 38, 9); x.stroke(); x.fillRect(cx-9, cy-7, 18, 14); }
  else if (kind === 'grips') { for (const a of [-7, 7]) { x.beginPath(); x.roundRect(cx+a-5, cy-14, 10, 28, 5); x.stroke(); } tip(-22, 0, -5, 0); tip(22, 0, 5, 0); }
  else if (kind === 'stick-x') { dot(0, 0, 9); tip(-21, 0, -7, 0); tip(21, 0, 7, 0); } else if (kind === 'stick-y') { dot(0, 0, 9); tip(0, -21, 0, -7); tip(0, 21, 0, 7); }
  else if (kind === 'stick-in') { ring(); dot(0, 0, 9); } else if (kind === 'sticks') { ring(-11, 10); ring(11, 10); dot(-11, 0, 4); dot(11, 0, 4); }
  else if (kind === 'height') { line([0, -14], [0, 14]); tip(0, -20, 0, -7); tip(0, 20, 0, 7); }
  else for (const a of kind === 'hands' ? [-11, 11] : [0]) { x.beginPath(); x.arc(cx+a, cy+4, kind === 'hands' ? 9 : 13, -.9, 4.2); x.stroke(); dot(a, -13, 4); } }
function pad(x, cx, cy, side) { x.strokeStyle = '#a99cff'; x.fillStyle = '#a99cff'; x.lineWidth = 3; x.beginPath(); x.ellipse(cx, cy, 44, 38, 0, 0, 7); x.stroke(); x.beginPath(); x.moveTo(cx-24*side-14, cy+32); x.lineTo(cx-34*side-12, cy+66); x.moveTo(cx-24*side+18, cy+34); x.lineTo(cx-34*side+14, cy+66); x.stroke();
  x.beginPath(); x.arc(cx-14*side, cy-6, 13, 0, 7); x.stroke(); for (const [a, b] of [[16, 4], [22, -16]]) { x.beginPath(); x.arc(cx+a*side, cy+b, 7, 0, 7); x.fill(); } if (side > 0) return; x.fillRect(cx-4, cy+20, 12, 3); x.fillRect(cx-4, cy+25, 12, 3); }
function drawLegend(x, w) { pad(x, 260, 130, 1*-1); pad(x, 750, 130, 1);
  [LEFT, RIGHT].forEach((list, c) => list.forEach(([k, id], i) => { const X = 30 + c*485, y = 236 + i*73, [name, line] = COPY.legend[id]; icon(x, k, X+24, y); x.textAlign = 'left'; x.fillStyle = '#fff'; x.font = `600 27px ${FONT}`; x.fillText(name, X+60, y-4); x.fillStyle = '#d3cee8'; fit(x, line, 21, 400, 410); x.fillText(line, X+60, y+23); }));
  x.textAlign = 'center'; x.fillStyle = '#cfcbe6'; x.font = `400 25px ${FONT}`; x.fillText(COPY.menu.legendFoot, w/2, 982); }

// ---------- the loop, on the left wrist ----------
const wrist = label(320, 320, .1), head = new THREE.Mesh(new THREE.CircleGeometry(.0045, 16), new THREE.MeshBasicMaterial({ color: 0xffffff, depthTest: false, transparent: true }));
head.renderOrder = 23; head.frustumCulled = false; wrist.p.add(head); wrist.p.position.set(0, .03, .1); wrist.p.rotation.x = -1.1;
function drawRing() { ringDirty = false; const { x, w, tex } = wrist, c = w/2; x.clearRect(0, 0, w, w); x.fillStyle = 'rgba(8,6,20,.8)'; x.beginPath(); x.arc(c, c, c-2, 0, 7); x.fill();
  play.loop.forEach((p, i) => { const a = i/LOOP*6.2832 - 1.5708, on = p !== null; x.fillStyle = on ? `hsl(${p*300} 85% 70%)` : i % 4 ? '#4b4470' : '#8d84bd'; x.beginPath(); x.arc(c + Math.cos(a)*120, c + Math.sin(a)*120, on ? 14 : 6, 0, 7); x.fill(); });
  x.textAlign = 'center'; x.fillStyle = '#fff'; x.font = `600 40px ${FONT}`; x.fillText(COPY.wrist.loop, c, c+6); if (!play.order.length) { x.fillStyle = '#cfcbe6'; fit(x, COPY.wrist.empty, 24, 400, 200); x.fillText(COPY.wrist.empty, c, c+42); } tex.needsUpdate = true; }

// ---------- hands and controllers ----------
// Controllers play the ride. Bare hands keep three gestures: pinch (a wave, or press the menu), pinch and hold still (the menu),
// and pinch with both hands and pull apart (stretch the world). A palm-toward-face pinch is the Quest's own.
const HOLD = .7, STILL = .06, hold = [null, null], isPad = i => !hands.slots[i].src?.hand;
const hands = new Hands(renderer, rig, {
  start(i) { const at = menuOpen ? hands.aim(i, menu) : null;
    if (at) { const b = buttons().find(b => inside(b, at)), r = rows().find(r => inside(r, at)); if (b) { b.go(); dirty = true; } else if (r && !drag3) { drag3 = { i, k: r.id }; setKnob(r.id, at.x); } return; }
    if (ended) { hands.slots[i].latch = true; begin(); return; } if (isPad(i)) return; if (playing) play.wave(t); hold[i] = { age: 0, from: null, live: true }; },
  end(i) { hold[i] = null; if (drag3?.i === i) { drag3 = null; save(); } } });
hands.slots.forEach(({ ray: c }) => { c.addEventListener('connected', e => { if (e.data.handedness === 'left' && e.data.gamepad && !e.data.hand) c.add(wrist.p); }); });
let grab = null, userScale = 1; const prev = {}, repeat = { at: 0 }, squeeze = {}, clicks = { L: 0, R: 0, held: 0 }, OFF = new THREE.Vector3(), UP = new THREE.Vector3(), FWD = new THREE.Vector3();
function edge(id, down) { const was = prev[id]; prev[id] = down; return down && !was; }
function haptic(side, strength, ms, delay = 0) { const v = strength*knobs.haptics; if (v <= 0 || !renderer.xr.isPresenting) return;
  setTimeout(() => { for (const s of hands.slots) if (s.src?.gamepad && !s.src.hand && (side === 'both' || s.src.handedness === side)) try { s.src.gamepad.hapticActuators?.[0]?.pulse(Math.min(1, v), ms); } catch {} }, Math.max(0, delay*1000)); }
const unyaw = (v, y) => v.applyAxisAngle(UP.set(0, 1, 0), -y);
function keepColour() { const b = play.b; if (Math.abs(b.rx) + Math.abs(b.ry) < .02) return; knobs.hue = ((knobs.hue + .33*b.rx) % 1 + 1) % 1; knobs.eyeSplit = split(); b.rx = b.ry = 0; stickLatch = true; save(); play.on.say('kept'); }
let stickLatch = false; const split = () => { const y = play.b.ry; return y > 0 ? mix(knobs.eyeSplit, 1, y) : mix(knobs.eyeSplit, 0, -y); };
function input(dt, now) {
  const sq = [], both = hold[0] && hold[1], raw = play.raw; let over = '', pads = 0, gx = 0, gy = 0, gz = 0; const click = {};
  hands.slots.forEach((c, i) => { const s = c.src, on = c.on ? 1 : 0; U.uHandOn.value.setComponent(i, on*track('live', t));
    const hit = menuOpen && on ? hands.aim(i, menu, drag3?.i === i) : null; hands.show(i, menu, hit);
    if (hit && drag3?.i === i) { setKnob(drag3.k, hit.x); over = drag3.k; } else if (hit) over ||= [...buttons(), ...rows()].find(r => inside(r, hit))?.id || '';
    if (!on) { squeeze[i] = null; return; } U.uHands.value[i].copy(c.point).applyMatrix4(rig.matrix);
    const H = hold[i]; if (H) { H.age += dt; if (H.age > .12) H.from ||= c.point.clone();   // let the fingertips settle first
      if (both || H.from?.distanceTo(c.point) > STILL) H.live = false; if (H.live && H.age > HOLD) { H.live = false; openMenu(!menuOpen); } }
    if (s.hand) { if (H) sq.push(c.point); return; }   // a hand's gamepad has system gestures where a controller has A, B, X and Y
    const g = s.gamepad; if (!g) return; pads++;
    const b = g.buttons, L = s.handedness === 'left', id = s.handedness, val = k => b[k]?.value || (b[k]?.pressed ? 1 : 0), down = k => !!b[k]?.pressed, ax = dead(g.axes[2] || 0), ay = dead(-(g.axes[3] || 0));
    click[L ? 'L' : 'R'] = down(3); if (val(0) < .1) c.latch = false;
    const one = edge(id+4, down(4)), two = edge(id+5, down(5));
    if (L && b.length > 7 && s.profiles?.some(p => p.startsWith('meta-quest-touch-plus')) && edge('menu', down(7))) { stored('fc.menuBtn', '1'); openMenu(!menuOpen); return; }
    if (menuOpen) { squeeze[i] = null; if (L) prev.breath = false;
      if (one && !L) { const f = buttons().find(b => b.id === (hot || focus)); if (f) { f.go(); dirty = true; } } if (two && !L) openMenu(false);
      if (Math.abs(ax) + Math.abs(ay) > .5) { if (now > repeat.at || repeat.i !== i) { repeat.i = i; if (Math.abs(ay) > Math.abs(ax)) { navigate(0, ay > 0 ? -1 : 1); repeat.at = now + 260; } else { const slide = KNOBS[focus]; navigate(Math.sign(ax), 0); repeat.at = now + (slide ? 90 : 260); } } } else if (repeat.i === i) repeat.at = 0;
      return; }
    const trig = c.latch ? 0 : dead(val(0));
    if (down(1)) { sq.push(c.point); const from = squeeze[i] ||= c.point.clone(); unyaw(OFF.copy(c.point).sub(from), yaw0).multiplyScalar(4); gx += OFF.x; gy += OFF.y; gz -= OFF.z; } else squeeze[i] = null;
    if (L) { raw.lt = trig; raw.lx = ax; raw.ly = ay; if (one) nextAct(); if (two && playing) play.pressY(t); else if (prev.breath && !down(5)) play.releaseY(t); prev.breath = down(5); }
    else { if (stickLatch && !ax && !ay) stickLatch = false; raw.rt = trig; raw.rx = stickLatch ? 0 : ax; raw.ry = stickLatch ? 0 : ay; raw.height = clamp((c.point.y - hands.head.y + .55)/.7, 0, 1); lead = unyaw((lead || new THREE.Vector3()).copy(c.point).sub(hands.head), yaw0); if (one) permute(); if (two && playing) play.tap(t); } });
  if (pads && !menuOpen) { raw.gx = clamp(gx, -1, 1); raw.gy = clamp(gy, -1, 1); raw.gz = clamp(gz, -1, 1); } else play.rest();
  sticks(click, now); if (over !== hot) { hot = over; if (hot) focus = hot; dirty = true; }
  // Squeeze both grips, or pinch with both hands, and pull apart: stretch the world.
  if (sq.length === 2) { const d = sq[0].distanceTo(sq[1]); if (!grab) grab = { d, s: userScale }; else userScale = clamp(grab.s*grab.d/Math.max(d, .05), .25, 5); }
  else { grab = null; userScale *= Math.pow(userScale, Math.exp(-dt/2) - 1); if (Math.abs(userScale - 1) < .001) userScale = 1; }
  const W0 = hands.slots.find(c => c.on && c.src?.handedness === 'left' && !c.src.hand); wrist.p.visible = !!W0 && !menuOpen && FWD.set(0, 1, 0).applyQuaternion(W0.ray.quaternion).dot(OFF.copy(hands.head).sub(W0.point).normalize()) > .55;
  if (wrist.p.visible) { if (ringDirty) drawRing(); const a = (t/STEP % LOOP)/LOOP*6.2832; head.position.set(Math.sin(a)*.0375, Math.cos(a)*.0375, .001); }
}
let lead = null;
// One stick click waits 150 ms to see whether the other joins it: together they open the menu.
function sticks({ L, R }, now) { const c = clicks;
  if (L && R && !c.done) { c.done = true; c.L = c.R = 0; openMenu(!menuOpen); return; } if (!L && !R) c.done = false; if (c.done || menuOpen) { c.L = c.R = 0; return; }
  if (R && !c.wasR) c.R = now; if (c.R && now - c.R > 150) { c.R = 0; keepColour(); }
  if (L && !c.wasL) c.L = now; if (c.L && !L && now - c.L > 150) { c.L = 0; play.undo(); } if (c.L && L && now - c.L > 800) { c.L = 0; play.clear(); }
  c.wasL = L; c.wasR = R; }

// ---------- per-frame ----------
const H0 = new THREE.Vector3(), M = new THREE.Matrix4(), M2 = new THREE.Matrix4(), E = new THREE.Euler(), Q = new THREE.Quaternion();
let shownAct = -1, away = false, yaw0 = 0, calib = 0, look = [0, 0], last = 0;
const stats = { n: 0, slow: 0, ms: 0, level: 0, win: [] };
function calibrate(frame) { const p = frame?.getViewerPose(renderer.xr.getReferenceSpace()); if (!p) return;
  const { position: a, orientation: o } = p.transform; H0.set(a.x, a.y, a.z); Q.set(o.x, o.y, o.z, o.w); yaw0 = E.setFromQuaternion(Q, 'YXZ').y; calib--; }
// The one clock. Frames move it smoothly; the audio clock holds it true.
function advance(raw, dt) { if (!score.running) { t += dt; anchor = null; return; } const now = score.ctx.currentTime;
  if (!anchor) { t += dt; anchor = { t, c: now }; return; } t += raw; const err = anchor.t + now - anchor.c - t; t += Math.abs(err) > .1 ? err : clamp(err*.1, -.002, .002); }
const slots = U.uPulse.value, lerp3 = (u, a, b, k) => u.value.set(...[0,1,2].map(i => mix(a[i], b[i], k)));

function apply(dt) {
  const T = n => track(n, t), live = T('live'), b = play.b, sp = T('speed'), lag = score.latency + (score.running ? knobs.sync : 0), tv = playing ? Math.max(0, t - lag) : t;
  const d = play.shape(tv), gone = play.dissolve(t), keep = 1 - gone, breath = b.breath*live; shape = d;
  travel = integral('speed', t) + idle*3; flow = integral('flow', t) + idle*.5;
  // Speed: how far the world is stretched. Limited so that nothing nearer than 40 m ever backs away while it grows.
  const want = Math.log(T('stretch')*knobs.speed*(1 + .6*b.lt*live)*(1 - .2*breath)*(1 - .1*d.build)*mix(1, .75, d.hush*Math.min(1, d.size*1.2))*(1 + .25*d.hit)), have = Math.log(m);
  let rate = Math.max(.12, sp/40); if (t > 250 && t < 254.5) rate = Math.max(rate, Math.abs(want - have)/Math.max(.02, 254 - t)); m = snap ? Math.exp(want) : Math.exp(have + clamp(want - have, -rate*dt, rate*dt)); if (Math.abs(Math.log(m) - want) < 1e-4) m = Math.exp(want); snap = false;
  U.uStretch.value = m; U.uPhys.value = sp*m; U.uTravel.value = travel; U.uFlow.value = flow; U.uSpeed.value = sp;
  // Heartbeat: the same beats as the kick you hear.
  const beat = Math.floor(tv/BEAT + 1e-9), ph = tv/BEAT - beat, env = kickOn(beat, play.allDrops) ? (ph < .12 ? ph/.12 : Math.exp(-(ph-.12)*4.2)) : 0;
  U.uBeat.value = Math.min(1.8, T('beat')*knobs.intensity*env*(1 + .25*b.lt + .15*b.energy + .3*d.build + .5*d.hit)*(1 - breath));
  U.uInt.value = Math.min(Math.max(2.2, knobs.intensity), knobs.intensity*Math.pow(2, .7*b.ly*live)*mix(1, .35, d.hush)*(1 + .15*d.hit));
  U.uDim.value = (1 - .4*d.hush*d.size)*(1 - .25*breath);
  U.uN.value = Math.round(knobs.symmetry); U.uHue.value = knobs.hue + .33*b.rx*live; U.uSplit.value = mix(knobs.eyeSplit, split(), live); U.uTwist.value = b.lx*live;
  U.uGrab.value.set(b.gx*live, b.gy*live); U.uRadius.value = T('radius')*Math.pow(2, .6*b.gz*live);
  U.uHole.value = mix(T('hole') + (.3*b.rt*live + .5*breath + .25*d.build), 1.35, gone);
  U.uBloom.value = T('bloom')*keep; U.uMoire.value = T('moire')*keep; U.uGates.value = T('gates')*keep; U.uDroste.value = T('droste')*keep; U.uSky.value = T('sky')*keep*(1 - .2*d.build); U.uHopfAmt.value = T('hopf')*keep;
  U.uDust.value = T('dust')*Math.min(1, knobs.dust*1.4); U.uHopfD.value = 3.2 + 26*(1-clamp((t-152.5)/20, 0, 1))**2 - 9*clamp((t-190)/12.5, 0, 1)**2;
  layers.dust.geometry.instanceCount = Math.round(layers.DN*knobs.dust*[1,.7,.45][stats.level]);
  // Colour glides from one seed to the next across the six beats of the change.
  const mk = morph ? smooth((t - morph.at + 2*BEAT)/(6*BEAT)) : 1, A = morph ? morph.from : W, B = morph ? morph.to : W; if (morph && mk >= 1) morph = null;
  lerp3(U.uPa, A.a, B.a, mk); lerp3(U.uPb, A.b, B.b, mk); lerp3(U.uPc, A.c, B.c, mk); lerp3(U.uPd, A.d, B.d, mk);
  const be = T('bend')*knobs.bend*Math.min(1, m); U.uPath.value.set(mix(A.path[0], B.path[0], mk), mix(A.path[1], B.path[1], mk), 7*be, 5*be);
  const pa = U.uPa.value.toArray(), pb = U.uPb.value.toArray(), pd = U.uPd.value.toArray(), h = U.uHue.value; U.uFog.value.fromArray([0,1,2].map(i => .035*clamp(pa[i]+pb[i]*Math.cos(6.283*(pd[i]+h+.55)), 0, 1)*T('dust')));
  U.uFade.value = T('fade'); U.uVig.value = knobs.vignette;
  // Waves: born on a beat a few metres ahead, then carried by the beat.
  const ws = [...dropWaves(tv, play.allDrops), ...play.waves.filter(w => w.t <= tv)].sort((x, y) => y.t - x.t); for (let i = 0; i < 4; i++) { const w = ws[i]; if (!w) { slots[i].set(-99, 0); continue; }
    const n = (tv - w.t)/BEAT, front = 16*n; slots[i].set(front, w.amp*live*smooth((front - 1)/7)*Math.exp(-n/2)); }
  U.uSpark.value.forEach((v, i) => { const s = play.sparks[i]; if (!s || !live || tv < s.t) { v.set(0, 0, -1, 0); return; } const a = s.pos*5.2 + 2.1, r = .9 + .8*(1 - s.pos); v.set(Math.cos(a)*r, (s.pos - .45)*2, (tv - s.t)/BEAT, s.pos); });
  hands.slots.forEach((c, i) => { const L = c.src?.handedness === 'left', on = c.src && !c.src.hand; const g = on ? (L ? b.lt : b.rt) : 0; U.uGlow.value.setComponent(i, g*live); if (on && !L) U.uNote.value = play.raw.height; });
  const s = Math.pow(2, T('scale')*knobs.scale)*Math.pow(userScale, live); U.uScale.value = s;
  // Scale about the head: a monocular view barely changes, but eye separation does, and the brain re-sizes the universe.
  rig.matrix.makeScale(s, s, s); if (renderer.xr.isPresenting) rig.matrix.multiply(M.makeRotationY(-yaw0)).multiply(M2.makeTranslation(-H0.x, -H0.y, -H0.z));
  rig.matrixWorldNeedsUpdate = true;
  const st = T('still'), pads = hands.usingControllers || !renderer.xr.isPresenting, C = COPY.captions, now = performance.now();
  if (menuOpen) say([], 0);
  else if (ended) say((pads ? C.end : C.endHands).map(l => fill(l, { seed })), renderer.xr.isPresenting ? 1 : 0);
  else if (toast && now < toast.until) say([toast.text], clamp((toast.until - now)/400, 0, 1));
  else if (begun && t < 12 && renderer.xr.isPresenting) say(pads ? [C.start[0], C.start[1], stored('fc.menuBtn') ? C.start[2] : C.startFallback] : C.startHands, clamp((t-1)*.8, 0, 1)*clamp(12-t, 0, 1));
  else say(C.still, st*.9);
  caption.p.position.set(0, -.62, -2.4); caption.p.quaternion.identity();
  if (renderer.xr.isPresenting) { M.makeRotationY(yaw0); caption.p.position.applyMatrix4(M).add(H0); caption.p.quaternion.setFromAxisAngle(new THREE.Vector3(0,1,0), yaw0); }
  layers.update();
}
let shape = play.shape(0);
const onKick = (wait, e) => haptic('left', .25*Math.sqrt(e), 15, wait + score.latency), onDrop = (wait, size) => haptic('both', size, 120, wait + score.latency);
const ear = {};      // what the sound hears: the hands themselves, not the calmed bends the picture uses
function sound() { Object.assign(ear, play.b); for (const k of ['lx', 'ly', 'rx', 'ry', 'gx', 'gy', 'gz', 'lt']) ear[k] = play.raw[k];
  score.tick(t, playing, { bends: ear, shape: play.shape(t), drops: play.allDrops, loop: play.loop, waves: play.waves, sing: play.b.rt < .01 ? play.raw.rt : Math.max(play.raw.rt, play.b.rt*.6), height: play.raw.height, hand: lead,
  breathAt: play.breathAt, breathBeats: play.breathAt === null ? 0 : (t - play.breathAt)/BEAT, userScale, menu: menuOpen && !ended, volume: knobs.volume, flow, phys: U.uPhys.value, onKick, onDrop }); }
// If frames run late: raise foveation, then thin the dust, then drop from 90 to 72 Hz.
function governor(dt) { const w = stats.win; w.push(dt); stats.n++; if (w.length < 180) return;
  const s = renderer.xr.getSession(), hz = s?.frameRate || 72, late = w.filter(x => x > 1.4/hz).length/w.length; stats.slow += w.filter(x => x > 1.4/hz).length; w.length = 0;
  if (late > .08 && stats.level < 2) { stats.level++; renderer.xr.setFoveation([.4,.8,1][stats.level]); if (stats.level === 2 && s?.supportedFrameRates?.includes(72)) s.updateTargetFrameRate(72).catch(() => {}); } }

function frame(now, xrFrame) {
  const dt = Math.min(.05, (now-last)/1000 || 0), raw = (now-last)/1000 || 0; last = now;
  if (renderer.xr.isPresenting) { if (calib > 0) calibrate(xrFrame); hands.update(xrFrame, renderer.xr.getReferenceSpace()); input(dt, now); if (raw < 1) governor(raw);
    renderer.xr.getCamera().cameras.forEach((c, i) => { c.userData.eye = i ? 1 : -1; }); }
  else { camera.rotation.set(look[1], look[0], 0, 'YXZ'); U.uHandOn.value.set(0, 0); keysPlay(); }
  if (playing) { advance(raw, dt); if (t >= DURATION) { t = DURATION; playing = false; ended = true; document.body.classList.remove('riding'); report(); if (renderer.xr.isPresenting) openMenu(true); } }
  else { anchor = null; if (!begun && !q.has('test')) idle += dt; }   // idle drift behind the title
  play.update(dt, t, playing);
  apply(dt); if (ended) U.uFade.value = 1;
  sound(); draw();
  if (menuOpen && actAt(t) !== shownAct) dirty = true;
  if (dirty) { dirty = false; shownAct = actAt(t); if (menuOpen) drawMenu(); syncUI(); } ui();
}
function draw() {
  if (renderer.xr.isPresenting || !stereo) { renderer.render(scene, camera); return; }
  const s = renderer.getSize(new THREE.Vector2()), w = s.x/2; renderer.setScissorTest(true); renderer.autoClear = true;
  eyes.forEach((c, i) => { c.aspect = w/s.y; c.updateProjectionMatrix(); renderer.setViewport(i*w, 0, w, s.y); renderer.setScissor(i*w, 0, w, s.y); renderer.render(scene, c); });
  renderer.setScissorTest(false); renderer.setViewport(0, 0, s.x, s.y);
}
function resize() { if (renderer.xr.isPresenting) return; renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth/innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', resize);

// ---------- page ----------
let session = null;
async function enterVR() {
  score.start();
  try { session = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['hand-tracking', 'layers'] }); }
  catch (e) { $('note').textContent = COPY.page.refused + e.message; return; }
  await renderer.xr.setSession(session); renderer.xr.setFoveation(.4); stats.level = 0; stats.win.length = 0; stats.n = stats.slow = 0;
  if (session.supportedFrameRates?.includes(90)) session.updateTargetFrameRate(90).catch(() => {});
  calib = 20; renderer.xr.getReferenceSpace().addEventListener('reset', () => { calib = 5; });
  session.addEventListener('visibilitychange', () => { if (session.visibilityState === 'hidden') { away ||= playing; playing = false; } else if (session.visibilityState === 'visible' && away) { away = false; playing = !ended; } });
  session.addEventListener('end', () => { session = null; playing = away = false; openMenu(false); hold.fill(null); userScale = 1; report(); document.body.classList.remove('riding'); resize(); });
  begin();
}
function report() { if (stats.n) $('note').textContent = fill(COPY.page.stats, { frames: stats.n, late: (100*stats.slow/stats.n).toFixed(1), level: stats.level }); }
for (const e of document.querySelectorAll('[data-copy]')) e.textContent = COPY.page[e.dataset.copy]; document.title = $('title').textContent = COPY.title;
for (const l of COPY.desktopHelp) { const li = document.createElement('li'); li.textContent = l; $('help').append(li); }
const box = $('knobs');
for (const k of keys) { const K = KNOBS[k], l = document.createElement('label'); l.innerHTML = `<span>${COPY.knobs[k]}</span><input type="range" id="k-${k}" min="${K.min}" max="${K.max}" step="${K.step}"><output></output>`;
  l.querySelector('input').oninput = e => { knobs[k] = +e.target.value; save(); }; box.append(l); }
function syncUI() { for (const k of keys) { const i = $('k-'+k); i.value = knobs[k]; i.nextElementSibling.textContent = +knobs[k].toFixed(2); } $('seed').value = seed; $('pal').textContent = W.palette; }
ACTS.forEach((a, n) => { const b = document.createElement('button'); b.textContent = COPY.acts[n]; b.style.flexGrow = ((ACTS[ACTS.indexOf(a)+1]?.t ?? DURATION) - a.t); b.onclick = () => { score.start(); seek(a.t); playing = begun = true; document.body.classList.add('riding'); }; $('acts').append(b); });
function ui() { $('bar').style.width = 100*(begun ? t : 0)/DURATION + '%'; const i = begun ? actAt(t) : -1; [...$('acts').children].forEach((b, k) => b.toggleAttribute('aria-current', k === i));
  $('clock').textContent = begun ? `${Math.floor(t/60)}:${String(Math.floor(t%60)).padStart(2,'0')}` : '5:00'; $('play').textContent = playing ? COPY.page.pause : begun && !ended ? COPY.page.resume : COPY.page.watch; }
const toggle = () => { if (!begun || ended) begin(); else { playing = !playing; score.start(); document.body.classList.toggle('riding', playing); } };
$('play').onclick = toggle; $('vr').onclick = enterVR; $('permute').onclick = permute; $('tune').onclick = () => document.body.classList.toggle('tuning');
$('seed').onchange = e => { setSeed(+e.target.value || 7); save(); };
$('stereo').onclick = () => { stereo = !stereo; $('stereo').setAttribute('aria-pressed', stereo); };
// Desktop: enough of the instrument to try it without a headset.
const held = new Set(), NOTES = 'asdfghjk';
function keysPlay() { const r = play.raw; r.lt = held.has('shift') ? 1 : 0; r.rx = (held.has('e') ? 1 : 0) - (held.has('q') ? 1 : 0); }
addEventListener('keydown', e => { if (e.target.matches('input:not([type=range])') || e.metaKey || e.ctrlKey || e.altKey) return; const k = e.key.toLowerCase(), fresh = !e.repeat; held.add(k);
  if (k === ' ') { e.preventDefault(); document.activeElement?.blur?.(); if (fresh) toggle(); } else if (k === 'p' && fresh) permute(); else if (k === 'n' && fresh && begun) nextAct(); else if (k === '3' && fresh) $('stereo').click(); else if ((k === 't' || k === 'm' || k === 'escape') && fresh) $('tune').click();
  else if (e.target.matches('input')) return; else if (k === 'arrowright') seek(t + 4*BAR); else if (k === 'arrowleft') seek(t - 4*BAR);
  else if (k === 'b' && fresh && playing) play.pressY(t); else if (k === 'backspace') { if (e.shiftKey) play.clear(); else play.undo(); } else if (k.length === 1 && NOTES.includes(k) && fresh && playing) play.tap(t, NOTES.indexOf(k)/7/2);
  else if (k === 'enter' && e.target === document.body && playing) play.wave(t); });
addEventListener('keyup', e => { const k = e.key.toLowerCase(); held.delete(k); if (k === 'b') play.releaseY(t); }); addEventListener('blur', () => { held.clear(); play.releaseY(t); });
let drag = null; const cv = renderer.domElement;
cv.onpointerdown = e => { drag = [e.clientX, e.clientY, ...look, 0]; cv.setPointerCapture(e.pointerId); };
cv.onpointermove = e => { if (!drag) return; const dx = e.clientX-drag[0], dy = e.clientY-drag[1]; if (Math.abs(dx)+Math.abs(dy) > 5) drag[4] = 1; look = [drag[2]+dx*.004, clamp(drag[3]+dy*.004, -1.4, 1.4)]; };
cv.onpointerup = () => { if (drag && !drag[4] && playing) play.wave(t); drag = null; };
addEventListener('hashchange', load);

if (q.has('emulate')) await emulate(q.get('emulate'));
load(); seek(34); resize();
const ok = await navigator.xr?.isSessionSupported('immersive-vr').catch(() => false);
$('vr').disabled = !ok;
if (!ok) $('note').textContent = !isSecureContext ? COPY.page.insecure : COPY.page.noHeadset;
renderer.setAnimationLoop(q.has('test') ? null : frame);
window.__ride = { score, play, seek, permute, nextAct, setSeed, knobs, stats, scene, renderer, U, STEP, get t() { return t; }, get playing() { return playing; }, set playing(v) { playing = v; }, get ended() { return ended; }, get hot() { return hot; }, get focus() { return focus; }, get page() { return page; }, get menuOpen() { return menuOpen; }, get arm() { return play.arm; }, get stretch() { return m; }, get seed() { return seed; },
  hands, menu, wrist, BTN, BACK, ROWS, BAR: BAR_, get travel() { return travel; }, begin, openMenu, run: () => renderer.setAnimationLoop(frame),
  still(x, eye) { begun = true; seek(x); playing = false; apply(0); draw(); },
  // Tests: one frame of live play without the clock or the sound.
  sim(dt) { begun = playing = true; t = Math.min(DURATION, t + dt); play.update(dt, t, true); apply(dt); draw(); },
  set stereo(v) { stereo = v; }, set look(v) { look = v; camera.rotation.set(v[1], v[0], 0, 'YXZ'); } };
