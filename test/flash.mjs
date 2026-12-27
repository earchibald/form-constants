// WCAG 2.3.1: at most 3 general or red flashes in any second, over a 10-degree patch. Sampled at 30 fps on a coarse patch grid.
// An entry is a link; "play=" adds a rider: surge holds the left trigger, 1, 2, 5 and 8 mash every control at that many hertz
// ("only=rx+wave" narrows it to some of them). The limit is 6 transitions, up or down, in any second.
export async function measure(f, entry) { const u = new URLSearchParams(entry), how = u.get('play'), only = u.get('only')?.split(' '); u.delete('play'); u.delete('only'); await f.evaluate(h => { location.hash = h; return new Promise(r => setTimeout(r, 100)); }, u.toString());
  return f.evaluate(async ([how, only]) => { const R = __ride, g = R.renderer.getContext(), w = g.drawingBufferWidth, h = g.drawingBufferHeight, a = new Uint8Array(w*h*4), GX = 8, GY = 6, N = GX*GY, lin = Array.from({ length: 256 }, (_, i) => { const c = i/255; return c <= .04045 ? c/12.92 : ((c+.055)/1.055)**2.4; });
    const mk = () => Array.from({ length: N }, () => ({ ext: null, dir: 0, times: [] })), lum = mk(), red = mk(), worst = { lum: [0,0], red: [0,0], total: 0 };
    const feed = (s, v, t, th, dark, key) => { if (s.ext === null) { s.ext = v; return; } const d = v - s.ext;
      if (s.dir >= 0 ? v > s.ext : v < s.ext) { if (s.dir) { s.ext = v; return; } }
      if (Math.abs(d) >= th && Math.min(v, s.ext) < dark) { s.dir = Math.sign(d); s.ext = v; s.times.push(t); worst.total++; while (s.times[0] < t-1) s.times.shift(); if (s.times.length > worst[key][0]) worst[key] = [s.times.length, t]; } };
    const raw = R.play.raw; R.seek(0); let y = 0;
    for (let i = 0; i < 300*30; i++) { const t = i/30;
      if (how === 'surge') raw.lt = 1; else if (how) { const on = Math.floor(t*how*2) % 2; Object.assign(raw, { rt: on, lt: on, lx: on*2-1, ly: on*2-1, rx: on*2-1, ry: 1-on*2, gx: on*2-1, gy: on*2-1, gz: on*2-1, height: on }); if (only) for (const k in raw) if (!only.includes(k)) raw[k] = 0; if (i % 15 === 0 && (!only || only.includes('wave'))) { R.play.wave(R.t); R.play.tap(R.t); } if (!only || only.includes('y')) y++; if (y === 20) R.play.pressY(R.t); if (y === 150) { R.play.releaseY(R.t); y = 0; } if (i % 700 === 400 && (!only || only.includes('a'))) R.play.pressA(R.t); }
      if (how) R.sim(1/30); else R.still(t); g.readPixels(0,0,w,h,g.RGBA,g.UNSIGNED_BYTE,a); const L = new Float64Array(N), D = new Float64Array(N), c = new Float64Array(N);
      for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) { const k = (y*w+x)*4, q = Math.floor(y*GY/h)*GX + Math.floor(x*GX/w), r = lin[a[k]], G = lin[a[k+1]], B = lin[a[k+2]]; L[q] += .2126*r+.7152*G+.0722*B; D[q] += r/(r+G+B+1e-6) >= .8 ? Math.max(0, r-G-B)*320 : 0; c[q]++; }
      for (let q = 0; q < N; q++) { feed(lum[q], L[q]/c[q], t, .1, .8, 'lum'); feed(red[q], D[q]/c[q], t, 20, 1e9, 'red'); } if (i % 300 === 0) await new Promise(r => setTimeout(r)); }
    for (const k in raw) raw[k] = 0; return worst; }, [how, only]);
}
