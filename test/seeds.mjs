// Contact-sheet stills for picking seeds: node test/seeds.mjs 7 42 99
import { chromium } from 'playwright-core'; import { spawn } from 'node:child_process'; import fs from 'node:fs';
const out = new URL('./out/', import.meta.url).pathname; fs.mkdirSync(out, { recursive: true });
const srv = spawn('node', [new URL('../serve.mjs', import.meta.url).pathname], { env: { ...process.env, PORT: 8198 } }); await new Promise(r => srv.stdout.once('data', r));
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 560, height: 420 } }); await p.goto('http://localhost:8198/?test=1'); await p.waitForFunction(() => window.__ride); await p.addStyleTag({ content: '#intro,#dock{display:none}' });
for (const s of process.argv.slice(2)) for (const t of [34, 54, 88, 134, 180, 238]) { await p.evaluate(([s, t]) => { __ride.setSeed(+s); __ride.still(t); }, [s, t]); await p.screenshot({ path: `${out}seed-${s.padStart(5,'0')}-${String(t).padStart(3,'0')}.png` }); }
await b.close(); srv.kill();
