// Shared by the hand tests: a server, Chrome, and an emulated Quest 3 user with bare hands.
import { chromium } from 'playwright-core'; import { spawn } from 'node:child_process'; import fs from 'node:fs';
export const out = new URL('./out/', import.meta.url).pathname; fs.mkdirSync(out, { recursive: true });
export async function start(PORT, env = {}, args = []) { const srv = spawn('node', [new URL('../serve.mjs', import.meta.url).pathname], { env: { ...process.env, PORT, ...env } }); await new Promise(r => srv.stdout.once('data', r));
  const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--mute-audio', ...args] });
  return { b, url: `http://localhost:${PORT}/`, async stop() { await b.close(); srv.kill(); } }; }
export function checker() { let bad = 0; const check = (n, ok, x = '') => { console.log(ok ? 'ok  ' : 'FAIL', n, x); if (!ok) bad++; }; check.done = () => process.exit(bad ? 1 : 0); return check; }
// Runs in the page. Aims the emulated hand's ray at a canvas pixel of a board and pinches with it.
export function user() { const w = window.w = ms => new Promise(r => setTimeout(r, ms)), d = window.__xr;
  const turn = v => { const L = Math.hypot(...v), [x, y, z] = v.map(n => n/L), yaw = Math.atan2(-x, -z), p = Math.asin(y), a = Math.sin(yaw/2), b = Math.cos(yaw/2), c = Math.sin(p/2), e = Math.cos(p/2); return [b*c, a*e, -a*c, b*e]; };
  window.H = side => ({ hand: d.hands[side],
    async aim(hands, board, px, py) { const h = this.hand, off = [d.position.x - hands.head.x, d.position.y - hands.head.y, d.position.z - hands.head.z], T = board.p.position.clone().set((px/board.w - .5)*board.m, (board.h/2 - py)/board.w*board.m, 0).applyQuaternion(board.p.quaternion).add(board.p.position);
      const from = [d.position.x + (side === 'left' ? -.18 : .18), d.position.y - .3, d.position.z - .25], to = [T.x + off[0], T.y + off[1], T.z + off[2]]; h.position.set(...from); h.quaternion.set(...turn(to.map((v, i) => v - from[i]))); await w(120); },
    async away() { this.hand.position.set(d.position.x + (side === 'left' ? -.18 : .18), d.position.y - .3, d.position.z - .25); this.hand.quaternion.set(0, side === 'left' ? .5 : -.5, 0, .866); await w(120); },
    async pinch(ms = 120) { this.hand.updatePinchValue(1); await w(ms); this.hand.updatePinchValue(0); await w(150); },
    async press(hands, board, r) { await this.aim(hands, board, r.x + r.w/2, r.y + r.h/2); await this.pinch(); } }); }
