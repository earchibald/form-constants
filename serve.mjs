// Static server. http://localhost:8123 for USB (adb reverse), https://<lan-ip>:8443 for Wi-Fi.
// WebXR only runs on secure origins; localhost counts, a LAN address needs https.
import http from 'node:http'; import https from 'node:https'; import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { X509Certificate } from 'node:crypto';
import { execFileSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const root = path.dirname(fileURLToPath(import.meta.url)), P = +process.env.PORT || 8123, S = +process.env.HTTPS_PORT || 8443, lan = process.argv.includes('--lan');
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json' };
const allowed = /^\/(index\.html|src\/[\w.-]+|vendor\/[\w.-]+|node_modules\/iwer\/build\/[\w./-]+)$/;
const handler = (req, res) => { let p; try { p = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { p = ''; } if (p === '/') p = '/index.html';
  if (!allowed.test(p) || p.includes('..')) { res.writeHead(404).end('Not found'); return; }
  fs.readFile(path.join(root, p), (e, d) => { if (e) { res.writeHead(404).end('Not found'); return; } res.writeHead(200, { 'content-type': types[path.extname(p)] || 'application/octet-stream', 'cache-control': 'no-cache' }).end(d); }); };
http.createServer(handler).listen(P, '127.0.0.1', () => console.log(`This Mac, or Quest over USB:  http://localhost:${P}`));
if (lan) { const ip = Object.values(os.networkInterfaces()).flat().find(i => i.family === 'IPv4' && !i.internal)?.address; if (!ip) { console.error('No network address found.'); process.exit(1); }
  // A certificate for a name that points here, if there is one: RIDE_HOST=<name> with .certs/lego/certificates/<name>.crt and .key.
  // Otherwise a self-signed one for the bare address.
  const host = process.env.RIDE_HOST || '', le = path.join(root, '.certs/lego/certificates', host);
  const days = host && fs.existsSync(`${le}.crt`) ? (Date.parse(new X509Certificate(fs.readFileSync(`${le}.crt`)).validTo) - Date.now()) / 864e5 : 0;
  if (days > 0) { https.createServer({ key: fs.readFileSync(`${le}.key`), cert: fs.readFileSync(`${le}.crt`) }, handler).listen(S, '0.0.0.0', () => console.log(`Quest over Wi-Fi:             https://${host}:${S}`));
  } else {
  const dir = path.join(root, '.certs'), key = path.join(dir, `${ip}.key`), crt = path.join(dir, `${ip}.crt`);
  if (!fs.existsSync(crt)) { fs.mkdirSync(dir, { recursive: true, mode: 0o700 }); execFileSync('openssl', ['req','-x509','-newkey','rsa:2048','-nodes','-days','365','-keyout',key,'-out',crt,'-subj','/CN=form-constants','-addext',`subjectAltName=IP:${ip}`], { stdio: 'ignore' }); }
  https.createServer({ key: fs.readFileSync(key), cert: fs.readFileSync(crt) }, handler).listen(S, '0.0.0.0', () => console.log(`Quest over Wi-Fi:             https://${ip}:${S}   (accept the certificate warning once)`)); } }
