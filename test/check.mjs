// Renders the ride in Chrome: shader errors, act stills, the Stillness freeze, flash limits, and an emulated Quest 3 session.
import { chromium } from 'playwright-core'; import { spawn } from 'node:child_process'; import fs from 'node:fs'; import { measure } from './flash.mjs';
const PORT = 8199, out = new URL('./out/', import.meta.url).pathname; fs.mkdirSync(out, { recursive: true });
const srv = spawn('node', [new URL('../serve.mjs', import.meta.url).pathname], { env: { ...process.env, PORT } }); await new Promise(r => srv.stdout.once('data', r));
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
let bad = 0; const check = (n, ok, x = '') => { console.log(ok ? 'ok  ' : 'FAIL', n, x); if (!ok) bad++; };
try {
  const errs = [], open = async (u, vp) => { const p = await b.newPage({ viewport: vp }); p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' || /THREE|GL_/.test(m.text())) errs.push(m.text()); }); await p.goto(`http://localhost:${PORT}/${u}`); await p.waitForFunction(() => window.__ride); return p; };
  const p = await open('?test=1#seed=' + (process.env.SEED || 7), { width: 1100, height: 800 });
  await p.addStyleTag({ content: '#intro,#dock{display:none}' });
  for (const t of [10,26,42,58,68,80,88,104,116,134,158,172,188,206,226,246,262,284,294]) { await p.evaluate(t => __ride.still(t), t); await p.screenshot({ path: `${out}t${String(t).padStart(3,'0')}.png` }); }
  const grab = (page, t) => page.evaluate(t => { __ride.still(t); const g = __ride.renderer.getContext(), w = g.drawingBufferWidth, h = g.drawingBufferHeight, a = new Uint8Array(w*h*4); g.readPixels(0,0,w,h,g.RGBA,g.UNSIGNED_BYTE,a); let s = 0; for (let i = 0; i < a.length; i += 4) s = (s*31 + a[i] + a[i+1]*3 + a[i+2]*7) >>> 0; return s; }, t);
  check('Stillness is pixel-identical', await grab(p, 258) === await grab(p, 269));
  check('Descent is not', await grab(p, 230) !== await grab(p, 231));
  const f = await open('?test=1', { width: 192, height: 144 });
  for (const entry of (process.env.FLASH || 'seed=7,seed=7&speed=2.5&play=surge,seed=7&play=2,seed=7&intensity=1.6&play=5,seed=7&play=8').split(',')) { const res = await measure(f, entry);
  check(`[${entry}] luminance flashes within 3 per second`, res.lum[0] <= 6, `worst second: ${res.lum[0]} transitions at ${res.lum[1].toFixed(1)} s (limit 6), ${res.total} in all`);
  check(`[${entry}] red flashes within 3 per second`, res.red[0] <= 6, `worst second: ${res.red[0]} transitions at ${res.red[1].toFixed(1)} s (limit 6)`); }
  const x = await open('?emulate=1', { width: 1400, height: 760 }); await x.click('#vr'); await x.waitForTimeout(1500);
  const v = await x.evaluate(async () => { const R = __ride, c = R.renderer.xr.getCamera().cameras; const eye = c.map(k => k.userData.eye); R.seek(88); await new Promise(r => setTimeout(r, 600));
    const sep = () => { const a = c[0].matrixWorld.elements, b = c[1].matrixWorld.elements; return Math.hypot(a[12]-b[12], a[13]-b[13], a[14]-b[14]); }; const head = [0,1,2].map(i => (c[0].matrixWorld.elements[12+i]+c[1].matrixWorld.elements[12+i])/2);
    const giant = sep(); R.seek(105); await new Promise(r => setTimeout(r, 600)); return { xr: R.renderer.xr.isPresenting, playing: R.playing, eye, giant, ant: sep(), head, calls: R.renderer.info.render.calls, tris: R.renderer.info.render.triangles }; });
  check('Emulated Quest 3 session runs', v.xr && v.playing); check('Each eye identified', v.eye.join() === '-1,1'); check('Eye separation: giant vs ant', v.giant > .2 && v.ant < .03, `${v.giant.toFixed(3)} m vs ${v.ant.toFixed(3)} m`);
  check('Head centred on the path', Math.hypot(...v.head) < .02, v.head.map(n => n.toFixed(3)).join(' ')); console.log('     last frame:', v.calls, 'draws,', v.tris, 'triangles (both eyes)');
  await x.evaluate(() => __ride.seek(80)); await x.waitForTimeout(500); await x.screenshot({ path: out + 'xr.png' });
  await x.evaluate(() => __ride.seek(299)); await x.waitForTimeout(2500); check('Ride ends by itself', !(await x.evaluate(() => __ride.playing)));
  const h = await open('', { width: 1400, height: 860 }); await h.waitForTimeout(800); await h.screenshot({ path: out + 'home.png' }); await h.click('#tune'); await h.waitForTimeout(300); await h.screenshot({ path: out + 'tune.png' });
  check('No shader or page errors', !errs.length, [...new Set(errs)].slice(0, 4).join('\n').slice(0, 3000));
} finally { await b.close(); srv.kill(); }
process.exit(bad ? 1 : 0);
