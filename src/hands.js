// Where the controllers and hands are, what they point at, and the boards they point at.
// A pinch arrives as the normal WebXR "select". The Quest keeps one gesture for itself, a pinch with the palm toward
// the face, so pinches in that pose are dropped here and never reach the page.
import * as THREE from '../vendor/three.module.js';

const N = 25, V = () => new THREE.Vector3(), a = V(), b = V(), c = V(), m = new THREE.Matrix4(), q = new THREE.Quaternion();

export class Hands {
  // parent: the group in reference space. on: { start(i), end(i, cancelled), lost(i) }, i being 0 or 1.
  constructor(renderer, parent, on) {
    this.head = V(); this.yaw = 0; this.seen = false;
    this.slots = [0, 1].map(i => {
      const ray = renderer.xr.getController(i), hand = renderer.xr.getHand(i), s = { ray, hand, src: null, down: false, point: V() }; parent.add(ray, hand);
      const beam = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0xcfcbe6, transparent: true, opacity: .55, depthTest: false }));
      const dot = new THREE.Mesh(new THREE.CircleGeometry(.007, 24), new THREE.MeshBasicMaterial({ color: 0xffd76a, transparent: true, depthTest: false }));
      beam.renderOrder = 23; dot.renderOrder = 24; for (const o of [beam, dot]) { o.visible = false; o.frustumCulled = false; parent.add(o); } Object.assign(s, { beam, dot });
      const joints = s.joints = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshBasicMaterial({ color: 0x8f86c9 }), N); joints.frustumCulled = false; joints.visible = false; parent.add(joints);
      const up = cancelled => { if (s.down) { s.down = false; on.end?.(i, cancelled); } };
      ray.addEventListener('connected', e => { s.src = e.data; });
      ray.addEventListener('disconnected', () => { up(true); s.src = null; on.lost?.(i); });   // a hand that leaves view lets go
      ray.addEventListener('selectstart', () => { if (s.down || this.palmToFace(s)) return; s.down = true; on.start?.(i); });
      ray.addEventListener('selectend', () => up(false));
      return s; });
  }
  get usingControllers() { return this.slots.some(s => s.src && !s.src.hand); }
  joint(s, name) { const j = s.hand.joints?.[name]; return s.src?.hand && s.hand.visible && j?.visible ? j : null; }
  palmToFace(s) { const w = this.joint(s, 'wrist'); if (!w || !this.seen) return false;
    a.set(0, -1, 0).applyQuaternion(w.quaternion); return a.dot(b.copy(this.head).sub(w.position).normalize()) > .6; }  // wrist +Y leaves the back of the hand
  // Call once per XR frame, before using anything else.
  update(frame, space) {
    const p = frame?.getViewerPose(space); if (p) { const { position: h, orientation: o } = p.transform; this.head.set(h.x, h.y, h.z); this.yaw = new THREE.Euler().setFromQuaternion(q.set(o.x, o.y, o.z, o.w), 'YXZ').y; this.seen = true; }
    for (const s of this.slots) {
      const t = this.joint(s, 'thumb-tip'), f = this.joint(s, 'index-finger-tip'); s.on = !!s.src && (s.ray.visible || !!f);
      if (t && f) s.point.copy(t.position).add(f.position).multiplyScalar(.5); else s.point.copy(s.ray.position);
      s.joints.visible = !!f; if (!f) continue; let k = 0;
      for (const j of Object.values(s.hand.joints)) if (j.visible && k < N) { const r = (j.jointRadius || .008)*.75; s.joints.setMatrixAt(k++, m.copy(j.matrix).scale(a.set(r, r, r))); }
      s.joints.count = k; s.joints.instanceMatrix.needsUpdate = true;
    }
  }
  // Where slot i points on a board, in canvas pixels, or null. free: keep going past the edges (for dragging).
  aim(i, board, free) {
    const { ray, src } = this.slots[i], { p, w, h, m: size } = board; if (!src || !ray.visible || !p.visible) return null;
    q.copy(p.quaternion).invert(); a.copy(ray.position).sub(p.position).applyQuaternion(q); b.set(0, 0, -1).applyQuaternion(ray.quaternion).applyQuaternion(q);
    if (b.z > -1e-3 || a.z <= 0) return null; const k = -a.z/b.z, x = (a.x + b.x*k)/size, y = (a.y + b.y*k)/size;
    if (!free && (Math.abs(x) > .5 || Math.abs(y) > .5*h/w)) return null;
    return { x: (x + .5)*w, y: h/2 - y*w };
  }
  // Beam and dot for slot i, or hide them when hit is null.
  show(i, board, hit) {
    const { beam, dot, point } = this.slots[i]; beam.visible = dot.visible = !!hit; if (!hit) return; const { p, w, h, m: size } = board;
    dot.position.set((hit.x/w - .5)*size, (h/2 - hit.y)/w*size, .002).applyQuaternion(p.quaternion).add(p.position); dot.quaternion.copy(p.quaternion);
    c.copy(dot.position).sub(point); const L = c.length(); beam.position.copy(point).addScaledVector(c, .5); beam.quaternion.setFromUnitVectors(a.set(0, 0, 1), c.normalize()); beam.scale.set(.0016, .0016, L);
  }
  // Put a board in front of the viewer, upright and square to them.
  place(board, dist, drop) { board.p.position.set(-Math.sin(this.yaw)*dist, -drop, -Math.cos(this.yaw)*dist).add(this.head); board.p.quaternion.setFromAxisAngle(a.set(0, 1, 0), this.yaw); }
}

// A canvas on a plane, m metres wide.
export function label(w, h, m) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.NoColorSpace;
  const p = new THREE.Mesh(new THREE.PlaneGeometry(m, m*h/w), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, toneMapped: false }));
  p.renderOrder = 21; p.frustumCulled = false; p.visible = false; return { p, x, tex, w, h, m }; }
export const FONT = 'ui-rounded, "SF Pro Rounded", "Segoe UI", Roboto, sans-serif';
export function button(x, b, hot) { x.fillStyle = b.primary ? (hot ? '#ffe9a8' : '#ffd76a') : hot ? '#6a5ab8' : '#2c2552'; x.beginPath(); x.roundRect(b.x, b.y, b.w, b.h, 20); x.fill();
  x.fillStyle = b.primary ? '#1a1030' : '#fff'; x.font = `600 ${b.size || 32}px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(b.text, b.x + b.w/2, b.y + b.h/2 + 2); x.textBaseline = 'alphabetic'; }
export const inside = (r, h) => !!h && h.x >= r.x && h.x <= r.x + r.w && h.y >= r.y && h.y <= r.y + r.h;
// ?emulate=1 (controllers) or ?emulate=hands: a pretend Quest 3 on the desktop.
export async function emulate(kind) { const { XRDevice, metaQuest3 } = await import('/node_modules/iwer/build/iwer.module.js'); const d = window.__xr = new XRDevice(metaQuest3);
  d.installRuntime({ forceInstall: true }); d.stereoEnabled = true; d.position.set(.3, 1.6, .2); if (kind === 'hands') d.primaryInputMode = 'hand'; }
