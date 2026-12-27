// Rides with bare hands only: every control a controller has must be reachable by pinching.
import { start, checker, user, out } from './xr.mjs';
const check = checker(), S = await start(8186);
try { const p = await S.b.newPage({ viewport: { width: 1400, height: 760 } }), errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto(S.url + '?emulate=hands'); await p.waitForFunction(() => window.__ride); await p.evaluate(user); await p.click('#vr'); await p.waitForTimeout(1200);
  const r = await p.evaluate(async () => { const R = __ride, L = H('left'), Q = H('right'), o = {}, B = id => R.BTN.find(b => b.id === id), press = id => Q.press(R.hands, R.menu, B(id));
    o.tracked = R.hands.slots.every(s => s.on && s.src.hand && s.joints.count === 25); await L.away(); await Q.away(); R.seek(40);
    o.palms = R.hands.slots.map(s => R.hands.palmToFace(s));
    await Q.pinch(); o.wave = R.play.waves.length === 1; o.shortPinchNoMenu = !R.menuOpen;
    const t0 = R.t, h0 = location.hash; for (const g of ['menu', 'swipe-left', 'tap']) for (const x of [L, Q]) { x.hand.updateGestureButton(g, 1); await w(80); x.hand.updateGestureButton(g, 0); await w(80); }
    o.systemGesturesIgnored = R.playing && Math.abs(R.t - t0) < 3 && location.hash === h0 && !R.menuOpen;
    // Turn the right palm to the face: the Quest's own gesture. The page must do nothing with it.
    R.play.waves = []; const q = Q.hand.quaternion, keep = [q.x, q.y, q.z, q.w]; let turned = false;
    for (const e of [[0,0,1,0],[0,1,0,0],[1,0,0,0],[.7,0,.7,0],[0,.7,.7,0],[.7,.7,0,0],[0,0,.7,.7],[0,0,-.7,.7],[.7,0,0,.7],[-.7,0,0,.7],[0,.7,0,.7],[0,-.7,0,.7],[.5,.5,.5,.5],[-.5,.5,.5,.5],[.5,-.5,.5,.5],[.5,.5,-.5,.5]]) { q.set(...e); await w(60); if (R.hands.palmToFace(R.hands.slots.find(s => s.src.handedness === 'right'))) { turned = true; break; } }
    if (turned) { await Q.pinch(900); o.palmPinchIgnored = !R.menuOpen && !R.play.waves.length; } else o.palmPinchIgnored = 'no pose found'; q.set(...keep); await w(100);
    await Q.pinch(900); o.holdOpensMenu = R.menuOpen; 
    await press('play'); o.pause = !R.playing; await press('play'); o.resume = R.playing;
    const arrive = async f => { for (let i = 0; i < 90 && !f(); i++) await w(100); return f(); }; await press('next'); o.nextActArmed = R.arm?.kind === 'act'; o.nextAct = await arrive(() => !R.arm && R.t >= 62.5); await w(1500); await press('seed'); o.seedArmed = R.arm?.kind === 'seed'; o.seed = await arrive(() => location.hash !== h0);
    o.knobs = []; for (const row of R.ROWS) { const before = R.knobs[row.id]; for (const f of [.12, .88]) { await Q.aim(R.hands, R.menu, R.BAR.x + R.BAR.w*f, row.y + row.h/2); await Q.pinch(60); if (R.knobs[row.id] !== before) break; } if (R.knobs[row.id] === before) o.knobs.push(row.id); }
    const row = R.ROWS[0]; await Q.aim(R.hands, R.menu, R.BAR.x + 5, row.y + 30); Q.hand.updatePinchValue(1); await w(100); const lo = R.knobs.speed; await Q.aim(R.hands, R.menu, R.BAR.x + R.BAR.w, row.y + 30); o.drag = R.knobs.speed > lo + .8; Q.hand.updatePinchValue(0); await w(150);
    await Q.aim(R.hands, R.menu, R.BAR.x + 160, R.ROWS[4].y + 30); return o; });
  for (const [k, v] of Object.entries(r)) if (!['palms', 'knobs'].includes(k)) check('hands: ' + k, v === true, v === true ? '' : String(v));
  check('hands: natural pose is not a palm-to-face pose', !r.palms.some(Boolean)); check('hands: every knob moves', !r.knobs.length, r.knobs.join(' '));
  await p.screenshot({ path: out + 'menu.png' });
  const s = await p.evaluate(async () => { const R = __ride, L = H('left'), Q = H('right'), o = {}, B = id => R.BTN.find(b => b.id === id);
    await Q.press(R.hands, R.menu, B('close')); o.close = !R.menuOpen;
    await L.away(); await Q.away(); R.seek(40); await w(80); const s0 = R.U.uScale.value, d = __xr.position; L.hand.position.set(d.x-.08, d.y-.2, d.z-.35); Q.hand.position.set(d.x+.08, d.y-.2, d.z-.35); await w(100); L.hand.updatePinchValue(1); Q.hand.updatePinchValue(1); await w(150);
    L.hand.position.set(d.x-.3, d.y-.2, d.z-.35); Q.hand.position.set(d.x+.3, d.y-.2, d.z-.35); await w(800); o.stretch = R.U.uScale.value < s0*.75; o.stretchKeepsMenuShut = !R.menuOpen; L.hand.updatePinchValue(0); Q.hand.updatePinchValue(0); await w(150);
    Q.hand.updatePinchValue(1); await w(80); Q.hand.connected = false; await w(900); o.lostHandLetsGo = !R.menuOpen && !R.hands.slots.some(s => s.down); Q.hand.updatePinchValue(0); Q.hand.connected = true; await w(300);
    __xr.primaryInputMode = 'controller'; await w(400); const c = __xr.controllers.right; c.updateButtonValue('b-button', 1); await w(120); c.updateButtonValue('b-button', 0); await w(120); o.controllersTakeOver = R.play.order.length === 1 && R.hands.usingControllers; R.play.clear(); c.position.set(d.x+.2, d.y-.3, d.z-.2); c.quaternion.set(0, -.5, 0, .866); await w(120); c.updateButtonValue('trigger', 1); await w(900); c.updateButtonValue('trigger', 0); await w(120); o.heldTriggerPlaysNotMenu = !R.menuOpen; __xr.primaryInputMode = 'hand'; await w(400);
    R.seek(299.5); if (!R.playing) { await Q.away(); await Q.pinch(900); await Q.press(R.hands, R.menu, B('play')); } await w(1500); o.menuAtEnd = R.ended && R.menuOpen; return o; });
  for (const [k, v] of Object.entries(s)) check('hands: ' + k, v);
  await p.screenshot({ path: out + 'menu-end.png' });
  const e = await p.evaluate(async () => { const R = __ride, Q = H('right'), B = id => R.BTN.find(b => b.id === id), o = {}; await Q.press(R.hands, R.menu, B('play')); o.rideAgain = R.playing && R.t < 3 && !R.menuOpen; await Q.away(); await Q.pinch(900); await Q.press(R.hands, R.menu, B('leave')); await w(300); o.leaveVR = !R.renderer.xr.isPresenting; return o; });
  for (const [k, v] of Object.entries(e)) check('hands: ' + k, v);
  await p.evaluate(() => document.getElementById('vr').click()); await p.waitForTimeout(800); check('hands: can enter again', await p.evaluate(() => __ride.playing && __ride.renderer.xr.isPresenting));
  check('No page errors', !errs.length, errs.slice(0, 4).join('\n'));
} finally { await S.stop(); }
check.done();
