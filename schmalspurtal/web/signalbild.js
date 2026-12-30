// Lichtsignale an den Halteplätzen der Fahrstraßen: vor Weichen und an Blockgrenzen. Grün, wenn die Fahrstraße eines Zugs darüber hinaus reicht.
import * as THREE from 'three';
import { Form } from './form.js';
import { stoff, stoffFlotte } from './stoffe.js';
import { U } from './ursprung.js';

const ROT = new THREE.Color('#ff3b26'), GRUEN = new THREE.Color('#31ff7a'), P = [];
export class Signalbild {
  constructor(gruppe, bahn) {
    this.bahn = bahn; const m = new Form('stahl'); m.rohr(0, 2.2, 0, 0.07, 5.6, '#8f9496', 'y', 0.06, 8).mit('guss').box(0, -0.7, 0, 0.5, 0.3, 0.5, '#7b7d7c').rund(0.02, 4.1, 0, 0.16, 1.35, 0.62, '#16191b', 0.04).box(-0.08, 4.05, 0, 0.03, 1.45, 0.72, '#e8e9e6').box(0, 3.1, 0, 0.05, 0.5, 0.34, '#d9dbd8').mit('stahl').box(0.2, 1.2, 0.18, 0.03, 3.2, 0.03, '#8f9496').box(0.2, 1.2, -0.18, 0.03, 3.2, 0.03, '#8f9496');
    const l = new Form(); l.mit('licht', true).rohr(-0.1, 0, 0, 0.12, 0.05, '#fff', 'x', 0.12, 12); this.N = 260;
    this.mast = new THREE.InstancedMesh(m.geometrie(), stoff, this.N); const g = l.geometrie(); this.lampe = new THREE.InstancedMesh(g, stoffFlotte, this.N); this.lampe.livree = new THREE.InstancedBufferAttribute(new Float32Array(this.N * 3), 3); g.setAttribute('livree', this.lampe.livree); for (const n of [this.mast, this.lampe]) { n.count = 0; n.frustumCulled = false; gruppe.add(n); } this.mast.castShadow = true; this.sichtbar = [];
  }
  /** Alle Signale im eigenen Netz, neu bei jedem Kauf. */
  sammeln() {
    const B = this.bahn, G = B.G; this.nr = B.nr; this.gitter = new Map(); this.an = new Map();
    for (const e of G.kanten) { if (B.an[e.id] < 2 || e.kl > 2 || e.tunnel || e.laenge < 110) continue;
      for (const r of [0, 1]) { const k = e.id * 2 + r, L = e.laenge, n = Math.round(L / B.blockLaenge(k)); if (e.kl < 2 && B.G.links(e, r ? 1 : -1) > 1.3) continue; // Gegengleis
        for (let q = 1; q <= n; q++) { const u = q < n ? L * q / n - 8 : B.weiche(B.ende(k)) ? L - B.abstand(k) + 3 : -1; if (u < 40) continue; B.ort(e.id, r ? u : L - u, P); const s = r ? 1 : -1, tx = P[3] * s, tz = P[4] * s, x = P[0] - tz * (e.spur < 1.3 ? 1.75 : 2.15), z = P[2] + tx * (e.spur < 1.3 ? 1.75 : 2.15); if (B.steigNah(x, z, 0.5)) continue; const o = { x, y: P[1], z, w: Math.atan2(-tz, tx), k, u, gruen: false }; const g = Math.floor(x / 400) * 8192 + Math.floor(z / 400); let l = this.gitter.get(g); if (!l) this.gitter.set(g, l = []); l.push(o); let f = this.an.get(k); if (!f) this.an.set(k, f = []); f.push(o); } } }
  }
  aktuell(blick, zuege) {
    if (this.nr !== this.bahn.nr) this.sammeln(); if (!this.an.size) { this.mast.visible = this.lampe.visible = false; this.sichtbar = []; return; } const p = blick.p, O = new THREE.Object3D(), l = [], neu = new Set();
    for (const z of zuege) { if (!z.fahrt) continue; const i = z.P.findIndex(q => q.a + this.bahn.laenge(q.k) > z.s); for (let j = Math.max(0, i); j < z.P.length; j++) { const q = z.P[j]; for (const s of this.an.get(q.k) ?? []) if (q.a + s.u > z.s && q.a + s.u < z.frei - 4) neu.add(s); } }
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) for (const s of this.gitter.get((Math.floor(p.x / 400) + i) * 8192 + Math.floor(p.z / 400) + j) ?? []) { const d = Math.hypot(s.x - p.x, s.z - p.z); if (d < 750 && blick.sieht(s.x, s.y + 3, s.z, 5)) l.push([d, s]); }
    l.sort((a, b) => a[0] - b[0]); l.length = Math.min(l.length, this.N); this.sichtbar = [];
    l.forEach(([d, s], i) => { const g = neu.has(s); O.position.set(s.x - U.x, s.y, s.z - U.z); O.rotation.y = s.w; O.scale.setScalar(1); O.updateMatrix(); this.mast.setMatrixAt(i, O.matrix); O.position.y += g ? 4.55 : 5.05; O.updateMatrix(); this.lampe.setMatrixAt(i, O.matrix); const c = g ? GRUEN : ROT; this.lampe.livree.setXYZ(i, c.r, c.g, c.b); if (d < 400) this.sichtbar.push([s.x - U.x, O.position.y, s.z - U.z, c]); });
    for (const m of [this.mast, this.lampe]) { m.count = l.length; m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; } this.lampe.livree.needsUpdate = true;
  }
}
