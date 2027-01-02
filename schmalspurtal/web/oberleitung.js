// Oberleitung: Masten mit Auslegern, Tragseil, Fahrdraht und Hänger. Der Fahrdraht folgt genau der Gleismitte. Wo die Strecke stillliegt, stehen nur rostige Masten.
import * as THREE from 'three';
import { Form } from './form.js';
import { stoff, uni, LUFT } from './stoffe.js';
import { DRAHT } from './fahrzeuge.js';
import { U } from './ursprung.js';

const G = 400, FELD = 62, key = (i, j) => (i + 5000) * 16384 + j + 5000;
/** Abstand Tragseil zu Fahrdraht: 1,5 m am Mast, 0,55 m in Feldmitte. */
const hang = (s, L) => { const n = Math.max(1, Math.round(L / FELD)), c = L / n, w = Math.abs((s / c) % 1 - 0.5) * 2; return L < 24 ? 0.55 : 0.55 + 0.95 * (1 - w) ** 2; };
export const drahtStoff = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, uniforms: { ...uni, schirm: { value: new THREE.Vector2(1, 1) } },
  vertexShader: `attribute vec3 ende; attribute vec2 art; uniform vec2 schirm; varying float vA; varying vec3 vWelt;
void main() { vec4 w = modelMatrix * vec4(position, 1.0), z = modelMatrix * vec4(ende, 1.0), a = projectionMatrix * viewMatrix * w, b = projectionMatrix * viewMatrix * z; vec2 p = a.xy / max(a.w, 0.05), q = b.xy / max(b.w, 0.05), r = (q - p) * schirm; float l = length(r); r = l > 1e-5 ? r / l : vec2(1.0, 0.0);
  float echt = art.y * projectionMatrix[1][1] * schirm.y * 0.5 / max(a.w, 0.05), dick = max(echt, 1.5); vA = clamp(echt / dick * 1.5, 0.5, 1.0) * smoothstep(760.0, 420.0, a.w); a.xy += vec2(-r.y, r.x) * art.x * dick / schirm * a.w; vWelt = w.xyz; gl_Position = a; }`,
  fragmentShader: `varying float vA; varying vec3 vWelt; ${LUFT}
void main() { if (vA < 0.01) discard; vec3 c = vec3(0.022, 0.021, 0.02) * mix(0.12, 1.0, tag); gl_FragColor = vec4(dunstMischen(c, vWelt - cameraPosition), vA);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`,
});
/** Vierkantrohr von A nach B. */
export function stab(f, A, B, r, c) {
  const d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], l = Math.hypot(...d) || 1, t = d.map(v => v / l), h = Math.hypot(t[0], t[2]), u = h > 0.05 ? [-t[2] / h, 0, t[0] / h] : [1, 0, 0], v = [t[1] * u[2] - t[2] * u[1], t[2] * u[0] - t[0] * u[2], t[0] * u[1] - t[1] * u[0]], p = (P, a, b) => [P[0] + (u[0] * a + v[0] * b) * r, P[1] + (u[1] * a + v[1] * b) * r, P[2] + (u[2] * a + v[2] * b) * r], E = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
  for (let i = 0; i < 4; i++) { const [a, b] = E[i], [q, w] = E[(i + 1) % 4]; f.viereck(p(A, a, b), p(A, q, w), p(B, q, w), p(B, a, b), c); }
}
export class Oberleitung {
  constructor(gruppe, bahn, gleisbild) { this.B = bahn; this.G = bahn.G; this.bild = gleisbild; this.gruppe = new THREE.Group(); gruppe.add(this.gruppe); this.teile = new Map(); this.sicht = 900; }
  stand(L) { let s = 0; for (const l of L) s = (s * 31 + this.B.draht[l.e.id] * 3 + (this.B.an[l.e.id] === 2 ? 2 : 1)) % 1e9; return s; }
  stellen(m) { m.matrix.makeTranslation(m.ox - U.x, 0, m.oz - U.z); m.updateMatrixWorld(true); }
  verschieben() { for (const t of this.teile.values()) for (const m of t.netze) this.stellen(m); }
  weg(k) { const t = this.teile.get(k); for (const m of t.netze) { this.gruppe.remove(m); m.geometry.dispose(); } this.teile.delete(k); }
  /** Freier Platz für einen Mast neben dem Gleis: [Seite, Abstand] oder null. */
  platz(o, e) {
    const an = v => [o[0] - o[4] * v, o[2] + o[3] * v]; for (const w of e.bruecke ? [2.9] : [3.15, 3.5, 4, 4.7, 5.6, 6.8, 8.2, 10, 12, 14]) for (const s of [1, -1]) { const [x, z] = an(w * s); if (!this.G.nah(x, z, e.bruecke ? 2.4 : 2.55) && !this.bild.bebaut(x, z, 0.5, true)) return [s, w]; } return null;
  }
  mast(f, t, e, o, da) {
    const faehrt = this.B.an[e.id] === 2, B = faehrt ? '#a9a498' : '#8a6a52', S = faehrt ? '#7f888c' : '#7d5239', I = faehrt ? '#5b3a2c' : '#4d3a30', y = o[1], q = (v, h, l = 0) => [o[0] - t.x - o[4] * v + o[3] * l, y + h, o[2] - t.z + o[3] * v + o[4] * l]; if (this.bild.inHalle(o[0], o[2])) { if (faehrt) stab(f.mit('stahl'), q(0, 7.6), q(0, DRAHT + 1.5), 0.03, S); return; }
    const p = this.platz(o, e); if (!p) return; const [s, w] = p, m = q(s * w, 0), nah = da.find(d => Math.hypot(d[0] - m[0], d[1] - m[2]) < 1.3), r = w - 0.13;
    if (!nah) { da.push([m[0], m[2]]); f.mit('putz').rohr(m[0], y + 3.0, m[2], 0.13, e.bruecke ? 8.2 : 10.4, B, 'y', 0.2, 8); }
    if (w > 5) { stab(f.mit('stahl'), q(s * r, 7.5), q(-s * 0.35, 7.5), 0.07, S); stab(f, q(s * r, 8.05), q(s * w * 0.35, 7.55), 0.035, S); stab(f, q(s * 1.7, 7.5), q(s * 1.7, 5.7), 0.05, S); }
    const b = w > 5 ? 1.7 : r, T = DRAHT + 1.5; f.mit('guss'); stab(f, q(s * b, T + 0.02), q(s * (b - 0.5), T + 0.02), 0.055, I); stab(f, q(s * b, 5.72), q(s * (b - 0.45), 5.86), 0.055, I); f.mit('stahl'); stab(f, q(s * (b - 0.5), T + 0.02), q(-s * 0.12, T), 0.025, S); stab(f, q(s * (b - 0.45), 5.86), q(s * 0.18, T - 0.03), 0.032, S); stab(f, q(s * (b - 0.9) * 0.9, 6.1), q(-s * 0.75, 5.72), 0.022, S); stab(f, q(-s * 0.7, 5.72), q(-s * 0.02, DRAHT + 0.03), 0.014, S);
  }
  bauen(i, j) {
    const t = { x: i * G, z: j * G, netze: [], mx: (i + 0.5) * G, mz: (j + 0.5) * G }, L = t.L = this.bild.laeufe(i, j, G).filter(l => l.e.spur > 1.3 && !l.e.tunnel), f = new Form(), P = [], E = [], A = [], I = [], da = [], O = []; t.stand = this.stand(L);
    const linie = (a, b, dick) => { const n = P.length / 3; for (const [p, q, s] of [[a, b, 1], [a, b, -1], [b, a, -1], [b, a, 1]]) { P.push(...p); E.push(...q); A.push(s, dick); } I.push(n, n + 1, n + 2, n + 2, n + 1, n + 3); };
    for (const l of L) {
      const e = l.e; if (!this.B.draht[e.id]) continue; const W = e.laenge, n = Math.max(1, Math.round(W / FELD)), c = W / n; let s0 = this.bild.meterBis(e, l.von); const s1 = s0; let v = null;
      for (let a = l.von; a < l.bis; a++) { const len = Math.hypot(this.G.X[a + 1] - this.G.X[a], this.G.Z[a + 1] - this.G.Z[a]); if (this.B.an[e.id] === 2) this.G.stueck(e, a, 10, (x, y, z, tx, tz, s) => { const u = s0 + s, p = [x - t.x, y + DRAHT, z - t.z], q = [p[0], p[1] + hang(u, W), p[2]]; if (v) { linie(v[0], p, 0.022); linie(v[1], q, 0.018); if (Math.floor(u / 10) !== Math.floor(v[2] / 10)) linie(p, q, 0.006); } v = [p, q, u]; }, a === l.von); s0 += len; }
      if (W >= 24) for (let k = Math.ceil(s1 / c - 0.5); (k + 0.5) * c < s0; k++) if (k >= 0 && k < n) this.mast(f, t, e, this.B.ort(e.id, (k + 0.5) * c, O), da);
    }
    const dazu = (g, m, extra) => { const n = new THREE.Mesh(g, m); n.matrixAutoUpdate = false; Object.assign(n, extra); n.ox = t.x; n.oz = t.z; n.layers.set(1); this.stellen(n); this.gruppe.add(n); t.netze.push(n); };
    if (f.p.length) dazu(f.geometrie(), stoff, { castShadow: true, receiveShadow: true });
    if (P.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('ende', new THREE.Float32BufferAttribute(E, 3)); g.setAttribute('art', new THREE.Float32BufferAttribute(A, 2)); g.setIndex(I); g.computeBoundingSphere(); dazu(g, drahtStoff, { renderOrder: 4, draht: true }); }
    return t;
  }
  aktuell(kamera, budget = 2) {
    const c = kamera.position, X = c.x, Z = c.z, r = this.sicht, ende = performance.now() + budget, l = []; if (this.nr !== this.B.nr) { this.nr = this.B.nr; for (const [k, t] of this.teile) if (t.stand !== this.stand(t.L)) this.weg(k); }
    for (let i = Math.floor((X - r) / G); i <= Math.floor((X + r) / G); i++) for (let j = Math.floor((Z - r) / G); j <= Math.floor((Z + r) / G); j++) { const d = Math.hypot(Math.max(i * G - X, 0, X - (i + 1) * G), Math.max(j * G - Z, 0, Z - (j + 1) * G)); if (d < r && !this.teile.has(key(i, j))) l.push([d, i, j]); }
    l.sort((a, b) => a[0] - b[0]); for (const [, i, j] of l) { this.teile.set(key(i, j), this.bauen(i, j)); if (performance.now() > ende) break; } this.offen = l.length;
    for (const [k, t] of this.teile) { const d = Math.hypot(Math.max(Math.abs(t.mx - X) - G / 2, 0), Math.max(Math.abs(t.mz - Z) - G / 2, 0)); if (d > r + G) this.weg(k); else for (const n of t.netze) n.visible = d < (n.draht ? Math.min(r, 760) : r); }
  }
  groesse(b, h) { drahtStoff.uniforms.schirm.value.set(b, h); }
}
