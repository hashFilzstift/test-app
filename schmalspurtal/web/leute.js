// Fahrgäste auf den Bahnsteigen: Sie warten auf den nächsten Zug, gehen zu den Türen, steigen ein und aus. Je länger kein Zug kam, desto voller wird es.
import * as THREE from 'three';
import { Form, klemme } from './form.js';
import { stoffFlotte } from './stoffe.js';
import { U } from './ursprung.js';

const MAX = 420, WEIT = 420, JE_HALT = 46, A = [];
const JACKEN = ['#23344a', '#5b2230', '#2e4a35', '#8a8f94', '#1d1f22', '#a33a2c', '#c9b48a', '#31617c', '#6d5a7d', '#d8d4ca', '#c98a2e', '#3c3f45'].map(c => new THREE.Color(c));
/** Eine Person aus wenigen Flächen: stehend oder mit ausgestellten Beinen beim Gehen. */
function person(frau, geht) {
  const f = new Form('putz'), hose = frau ? '#2b2d38' : '#33383f', haut = '#c99a7c', h = frau ? 0.95 : 1, s = geht ? 0.17 : 0; for (const q of [-1, 1]) { f.box(q * 0.085, 0, q * s, 0.13, 0.84 * h, 0.15, hose).box(q * 0.085, 0, q * s + 0.05, 0.12, 0.08, 0.26, '#1b1b1d'); }
  f.mit('putz', true).rohr(0, 1.1 * h, 0, 0.215, 0.62 * h, '#fff', 'y', 0.17, 8); for (const q of [-1, 1]) f.box(q * 0.245, 0.82 * h, -q * s * 0.8, 0.095, 0.56 * h, 0.12, '#fff'); f.mit('putz').rohr(0, 1.45 * h, 0, 0.06, 0.1, haut, 'y', 0.06, 6).koerper(new THREE.SphereGeometry(0.115, 8, 6), 0, 1.58 * h, 0, haut).koerper(new THREE.SphereGeometry(0.125, 8, 4, 0, 6.3, 0, 1.7), 0, 1.6 * h, -0.018, frau ? '#5a3a22' : '#2c231c');
  if (frau) f.box(0, 1.33 * h, -0.1, 0.18, 0.28, 0.07, '#5a3a22'); else f.mit('holz').box(0.3, 0.55, 0.02, 0.1, 0.3, 0.3, '#3a2c22'); return f.geometrie();
}
export class Leute {
  constructor(szene, sp) {
    this.sp = sp; this.halte = new Map(); this.o = new THREE.Object3D(); this.netze = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([f, g]) => { const m = new THREE.InstancedMesh(person(f, g), stoffFlotte, MAX); m.livree = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3); m.geometry.setAttribute('livree', m.livree); m.count = 0; m.visible = false; m.castShadow = true; m.frustumCulled = false; szene.add(m); return m; });
  }
  /** Reisende je Stunde, die hier auf einen Zug warten würden. */
  andrang(h) { const L = this.sp.leitung, B_ = this.sp.bahn; if (this.nr !== L.zuege.length + '|' + B_.nr) { this.nr = L.zuege.length + '|' + B_.nr; this.rate = new Map(); } let r = this.rate.get(h.id); if (r === undefined) { r = 0; const da = new Set(); for (const z of L.zuege) { if (z.T.gueter || !z.meter || !z.halte.includes(h)) continue; for (const q of z.halte) if (q !== h && !da.has(q.id)) { da.add(q.id); r += B_.nachfrage(h, q, Math.hypot(q.x - h.x, q.z - h.z) * 1.25) * (z.T.dampf ? 5 : 1); } } this.rate.set(h.id, r); } return r; }
  /** Stehplätze auf den Bahnsteigen eines Halts: neben dem Gleis, im Grundriss des Bahnsteigs. */
  plaetze(h) {
    const S = this.sp, B_ = S.bahn, P = []; for (const schmal of [false, true]) { if (schmal ? !h.schmal : h.schmal === 1) continue; for (const q of B_.steige(h, schmal)) { if (B_.an[q.e] < 2 || B_.G.kanten[q.e].tunnel) continue; for (let u = q.u0 + 3; u < q.u1 - 3; u += 2.2) for (const s of [-1, 1]) { B_.ort(q.e, u + Math.random() * 1.6, A); const v = (schmal ? 2.1 : 2.55) + Math.random() ** 1.5 * 2.6, x = A[0] - A[4] * v * s, z = A[2] + A[3] * v * s; if (this.aufSteig(x, z)) P.push({ x, z, y: A[1] + 0.5, e: q.e, w: Math.atan2(A[4] * s, -A[3] * s) }); } } }
    for (let i = P.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [P[i], P[j]] = [P[j], P[i]]; } return P;
  }
  aufSteig(x, z) { for (const b of this.sp.bahn.steigGitter.get(Math.floor(x / 100) * 8192 + Math.floor(z / 100)) ?? []) { let d = false; const P = b.P; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if (P[i].z > z !== P[j].z > z && x < (P[j].x - P[i].x) * (z - P[i].z) / (P[j].z - P[i].z) + P[i].x) d = !d; if (d) return true; } return false; }
  /** Türen des stehenden Zugs auf der Bahnsteigseite. */
  tueren(z) { const l = []; for (let i = 0; i < z.T.wagen.length; i++) { const w = z.T.wagen[i]; if (/^(er20|traxx|dampf|br|v100|ek|lok)/.test(w[0]) || w[0] === 'schmalgepaeck') continue; for (const q of [-0.3, 0.3]) { const s = z.s - z.T.mitte[i] + w[1] * q; z.bei(s, A); for (const k of [-1, 1]) { const d = z.schmal ? 1.35 : 1.75, x = A[0] - A[4] * (d + 0.9) * k, y = A[2] + A[3] * (d + 0.9) * k; if (this.aufSteig(x, y)) { l.push({ x: A[0] - A[4] * d * k, z: A[2] + A[3] * d * k, y: A[1] + 0.5, ax: x, az: y }); break; } } } } return l; }
  aktuell(dt, minute, zeit) {
    const S = this.sp, p = S.auge.position, L = S.leitung, N = this.netze, zahl = [0, 0, 0, 0], std = (minute / 60) % 24, tag = std < 4.5 ? 0.08 : std < 6 ? 0.5 : std < 9 ? 1.5 : std < 14 ? 1 : std < 19 ? 1.35 : std < 22 ? 0.6 : 0.25; if (!L.zuege.length) { for (const m of N) m.visible = false; return; }
    this.uhr = (this.uhr ?? 9) + dt; if (this.uhr > 1) { // Halte in der Nähe betreten und verlassen
      this.uhr = 0; for (const h of S.strecken.halte) { const d = Math.hypot(h.x - p.x, h.z - p.z, p.y - h.y), da = this.halte.get(h); if (da && d > WEIT + 120) this.halte.delete(h); else if (!da && d < WEIT && this.andrang(h) > 0) { const P = this.plaetze(h); if (P.length) this.halte.set(h, { P, l: [], leer: minute - 8 - Math.random() * 25, zuege: new Map() }); } }
    }
    const v = Math.min(4, zeit), o = this.o; for (const [h, H] of this.halte) {
      // Züge an diesem Halt: beim Ankommen steigen Leute aus, die Wartenden gehen zu den Türen
      for (const z of L.zuege) { const da = !z.fahrt && !z.T.gueter && z.hier() === h && !z.fehlt, war = H.zuege.get(z); if (da && !war) { const T = this.tueren(z), frisch = z.v === 0 && minute - (z.kam ?? minute) < 1; H.zuege.set(z, T); if (T.length && frisch) for (let i = 0, n = Math.min(26, Math.round((z.aus ?? 0) * 0.5)); i < n && H.l.length < 80; i++) { const t = T[i % T.length], q = H.P[Math.floor(Math.random() * H.P.length)]; H.l.push({ x: t.x, z: t.z, y: t.y, zx: q.x, zz: q.z, weg: 2, warte: i / T.length * 1.3, f: Math.floor(Math.random() * 12), g: 0.9 + Math.random() * 0.16, r: Math.random() < 0.5 ? 0 : 1 }); } } else if (!da && war) H.zuege.delete(z); }
      const offen = [...H.zuege].filter(([z, T]) => T.length && minute > (z.abMin ?? 0) - 1.2).flatMap(([, T]) => T); if (offen.length) { for (const q of H.l) if (!q.weg) { let b = null, d = 75; for (const t of offen) { const e = Math.hypot(t.ax - q.x, t.az - q.z); if (e < d) { d = e; b = t; } } if (b) { q.weg = 1; q.zx = b.ax; q.zz = b.az; q.t = b; q.warte = Math.random() * 3; } } H.leer = minute; }
      const soll = offen.length ? 0 : Math.min(JE_HALT, H.P.length * 0.7, 1 + this.andrang(h) * tag * klemme(minute - H.leer, 0, 90) / 60 * 0.8); let warten = 0; for (const q of H.l) if (!q.weg) warten++; if (warten < soll && Math.random() < dt * 3 * v + (H.neu ? 0 : 1)) { const n = H.neu ? 1 : Math.floor(soll); for (let i = warten; i < warten + n && i < JE_HALT; i++) { const q = H.P[(i * 7 + Math.floor(Math.random() * 3)) % H.P.length]; if (H.l.some(a => Math.hypot(a.x - q.x, a.z - q.z) < 0.55)) continue; H.l.push({ x: q.x, z: q.z, y: q.y, w: q.w + (Math.random() - 0.5) * 1.6, f: Math.floor(Math.random() * 12), g: 0.9 + Math.random() * 0.16, r: Math.random() < 0.5 ? 0 : 1, weg: 0 }); } } H.neu = true;
      for (let i = H.l.length - 1; i >= 0; i--) {
        const q = H.l[i]; let geht = false; if (q.weg) { if (q.warte > 0) q.warte -= dt * v; else { const dx = q.zx - q.x, dz = q.zz - q.z, d = Math.hypot(dx, dz), s = 1.45 * dt * v; if (d <= s + 0.05) { if (q.weg === 1 && q.t) { q.zx = q.t.x; q.zz = q.t.z; q.t = null; q.weg = 3; } else { H.l.splice(i, 1); continue; } } else { q.x += dx / d * s; q.z += dz / d * s; q.w = Math.atan2(dx, dz); geht = true; q.s = (q.s ?? 0) + s; } } }
        const d = Math.hypot(q.x - p.x, q.z - p.z); if (d > WEIT) continue; const k = (geht ? 2 : 0) + q.r; if (zahl[k] >= MAX) continue; o.position.set(q.x - U.x, q.y + (geht ? Math.abs(Math.sin(q.s * 4.2)) * 0.035 : 0), q.z - U.z); o.rotation.y = q.w ?? 0; o.scale.setScalar(q.g); o.updateMatrix(); o.matrix.toArray(N[k].instanceMatrix.array, zahl[k] * 16); const c = JACKEN[q.f]; N[k].livree.setXYZ(zahl[k]++, c.r, c.g, c.b);
      }
    }
    N.forEach((m, i) => { m.count = zahl[i]; m.visible = zahl[i] > 0; if (zahl[i]) m.instanceMatrix.needsUpdate = m.livree.needsUpdate = true; });
  }
}
