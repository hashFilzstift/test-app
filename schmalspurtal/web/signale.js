// Formsignale: Der Flügel steht waagerecht für Halt und schräg nach oben für Fahrt.
import * as THREE from 'three';
import { Form } from './form.js';
import { stoff, stoffFlotte } from './stoffe.js';

const H = 5.2, ZAHL = 900;
function mast() {
  const f = new Form('fels'); f.box(0, -0.7, 0, 0.7, 0.6, 0.7, '#a29b8d').mit('lack');
  for (const x of [-0.13, 0.13]) for (const z of [-0.13, 0.13]) f.box(x, -0.2, z, 0.05, H + 0.5, 0.05, '#e9e6dd');
  for (let y = 0.1; y < H; y += 0.55) { f.box(0, y, 0.13, 0.28, 0.035, 0.03, '#e9e6dd').box(0, y, -0.13, 0.28, 0.035, 0.03, '#e9e6dd').box(0.13, y, 0, 0.03, 0.035, 0.28, '#e9e6dd').box(-0.13, y, 0, 0.03, 0.035, 0.28, '#e9e6dd'); }
  f.box(0, 1.1, 0, 0.34, 0.75, 0.34, '#f3f1ea').box(-0.18, 1.12, 0, 0.012, 0.7, 0.13, '#b3261e'); // Mastblech
  f.mit('guss').rund(0, H + 0.24, 0, 0.3, 0.12, 0.3, '#23282a', 0.03).rohr(0, H - 0.05, 0, 0.05, 0.5, '#23282a', 'x', 0.05, 8).box(0.2, 1.4, 0.2, 0.02, H - 1.6, 0.02, '#4a5054').rund(-0.05, H - 0.95, -0.3, 0.24, 0.34, 0.24, '#23282a', 0.03);
  return f.geometrie();
}
/** Flügel um den Drehpunkt; −x zeigt dem Zug entgegen, der Flügel ragt nach rechts (+z). */
function fluegel() {
  const f = new Form('lack');
  f.box(-0.22, -0.13, 0.85, 0.035, 0.26, 1.5, '#b3261e').box(-0.24, -0.075, 0.82, 0.012, 0.15, 1.28, '#f6f3ea').rohr(-0.22, 0, 1.68, 0.24, 0.04, '#b3261e', 'x', 0.24, 24).rohr(-0.245, 0, 1.68, 0.14, 0.012, '#f6f3ea', 'x', 0.14, 20).box(-0.2, -0.09, -0.12, 0.03, 0.18, 0.5, '#23282a');
  return f.geometrie();
}
function lampe() { const f = new Form(); f.mit('licht', true).rohr(-0.19, H - 0.78, -0.3, 0.085, 0.03, '#ffffff', 'x', 0.085, 14); return f.geometrie(); }

const ROT = new THREE.Color('#ff2a1a'), GRUEN = new THREE.Color('#2aff6a'), Y = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3(1, 0, 0);
export class Signale {
  constructor(szene) {
    const I = (g, m) => { const q = new THREE.InstancedMesh(g, m, ZAHL); q.count = 0; q.frustumCulled = false; q.castShadow = q.receiveShadow = true; q.layers.set(1); szene.add(q); return q; };
    this.mast = I(mast(), stoff); this.fluegel = I(fluegel(), stoff); const l = lampe(); this.lampe = I(l, stoffFlotte); this.lampe.castShadow = false;
    this.farbe = new THREE.InstancedBufferAttribute(new Float32Array(ZAHL * 3), 3); l.setAttribute('livree', this.farbe);
    this.liste = []; this.stand = -1; this.uhr = 0;
  }
  /** Sammelt alle Signalstandorte neu, wenn sich das Gleisnetz geändert hat. */
  sammeln(netz) {
    this.stand = netz.stand; const alt = new Map(this.liste.map(s => [s.key, s.lage])); this.liste = [];
    for (const e of netz.kanten.values()) for (const r of [1, -1]) for (const g of netz.grenzen(e, r)) {
      const o = netz.ort(e, r > 0 ? g.s : e.laenge - g.s), tx = o.tx * r, tz = o.tz * r, key = e.id * 2 + (r > 0 ? 1 : 0) + '/' + g.s.toFixed(1);
      if (this.liste.length < ZAHL) this.liste.push({ key, k: e.id * 2 + (r > 0 ? 1 : 0), s: g.s, x: o.x - tz * 1.95, y: o.y - 0.1, z: o.z + tx * 1.95, w: -Math.atan2(tz, tx), lage: alt.get(key) ?? 0 });
    }
  }
  /** Welche Signale Fahrt zeigen, sagen die Fahrbefehle der Züge. */
  aktuell(netz, zuege, blick, dt) {
    if (this.stand !== netz.stand || this.netz !== netz) { this.netz = netz; this.sammeln(netz); this.nr = -1; }
    this.uhr += dt; if (this.uhr > 0.2) { this.uhr = 0; this.auf = new Set(); for (const z of zuege) { if (!(z.auto && z.weg)) { if (z.auto || !z.v) continue; z.sichtSignal?.(); } for (const q of z.frei ?? []) this.auf.add(q[1] + '/' + q[2].toFixed(1)); } }
    let bewegt = false; for (const s of this.liste) { const ziel = this.auf?.has(s.key) ? 1 : 0; if (s.lage !== ziel) { s.lage += Math.sign(ziel - s.lage) * Math.min(Math.abs(ziel - s.lage), dt * 2.2); bewegt = true; } }
    if (!bewegt && this.nr === blick.nr) return;
    this.nr = blick.nr; const M = new THREE.Matrix4(), D = new THREE.Matrix4(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Vector3(1, 1, 1); let n = 0; this.sichtbar = [];
    for (const s of this.liste) {
      if ((s.x - blick.p.x) ** 2 + (s.z - blick.p.z) ** 2 > 202500 || !blick.sieht(s.x, s.y + 3, s.z, 8)) continue;
      M.compose(P.set(s.x, s.y, s.z), Q.setFromAxisAngle(Y, s.w), E); this.mast.setMatrixAt(n, M); this.lampe.setMatrixAt(n, M);
      const c = s.lage > 0.5 ? GRUEN : ROT; this.farbe.setXYZ(n, c.r, c.g, c.b);
      D.makeRotationAxis(X, -s.lage * 0.785).setPosition(0, H, 0); this.fluegel.setMatrixAt(n, M.multiply(D)); n++;
      this.sichtbar.push([s.x + Math.cos(s.w) * -0.25 + Math.sin(s.w) * -0.3, s.y + H - 0.78, s.z - Math.sin(s.w) * -0.25 + Math.cos(s.w) * -0.3, c]);
    }
    for (const m of [this.mast, this.fluegel, this.lampe]) { m.count = n; m.visible = n > 0; m.instanceMatrix.needsUpdate = true; }
    this.farbe.needsUpdate = true;
  }
}
