// Das echte Bahnnetz: Bahnhöfe und Abzweige als Knoten, dazwischen die Trassen. Noch nicht gebaute Trassen erscheinen als blasse Linie.
import * as THREE from 'three';
import { klemme, misch } from './form.js';
import { LUFT, uni } from './stoffe.js';
import { lauf } from './land.js';

const SCHRITT = 2.5, KACHEL = 800, SICHT = 2700, RAND = 20; // RAND: so weit vor einem Abzweig beginnt der Verbindungsbogen
const key = (i, j) => i * 100003 + j;

export class Strecken {
  constructor(land, erde, szene) {
    this.erde = erde; const N = land.netz;
    this.knoten = N.knoten.map(([x, z, y, name, kat, bf, schmal, sachsen], id) => ({ id, x: x / 10, z: z / 10, y: y / 100, name, kat, bf: !!bf, schmal: !!schmal, sachsen: !!sachsen, arme: [], paare: null }));
    this.kanten = N.kanten.map((k, id) => {
      const e = { id, a: k.a, b: k.b, meter: k.m, schmal: !!k.s, gleise: k.g, draht: !!k.d, tempo: k.v, nr: k.r, name: k.n, tunnel: k.t, bruecken: k.u, ...bahn(lauf(k.p, true)) }; e.schnitt = Math.max(1, Math.round(Math.min(RAND, e.laenge * 0.4) / e.ds)) * e.ds;
      this.knoten[k.a].arme.push([id, 0]); this.knoten[k.b].arme.push([id, 1]); return e;
    });
    // An Abzweigen ist nur befahrbar, was auch wirklich verbunden ist
    for (const [k, l] of N.abzweige) { const n = this.knoten[k]; n.paare = l.map(([a, s, b, t]) => [[a, s], [b, t]]); }
    this.boegen = []; for (const n of this.knoten) if (n.paare) for (const [A, B] of n.paare) this.boegen.push(this.bogen(n, A, B));
    this.halte = this.knoten.filter(n => n.name); this.halte.forEach(n => { n.wert = (n.name.includes('Hbf') ? 0 : n.kat) + (n.sachsen ? 0 : 0.5); });
    // Punkte nach Kacheln: für den Abstand von Pflanzen und Häusern und zum Zeichnen
    this.raster = new Map(); this.teile = new Map();
    const eintragen = (P, i) => { const k = key(Math.floor(P[i] / 20), Math.floor(P[i + 2] / 20)); let l = this.raster.get(k); if (!l) this.raster.set(k, l = []); l.push(P[i], P[i + 2]); };
    for (const e of [...this.kanten, ...this.boegen]) { const P = e.P; for (let i = 0; i < P.length; i += 3) eintragen(P, i); this.verteilen(e); }
    this.gruppe = new THREE.Group(); szene.add(this.gruppe); this.stoff = linienStoff();
  }
  verteilen(e) {
    const P = e.P, n = P.length / 3; let von = 0, k0 = null;
    for (let i = 0; i < n; i++) { const a = Math.floor(P[i * 3] / KACHEL), b = Math.floor(P[i * 3 + 2] / KACHEL), k = key(a, b); if (k0 === null) k0 = k; if (k !== k0 || i === n - 1) { let t = this.teile.get(k0); if (!t) this.teile.set(k0, t = { stuecke: [], netz: null, x: 0, z: 0 }); t.x = P[von * 3]; t.z = P[von * 3 + 2]; t.stuecke.push([e, von, i]); von = i; k0 = k; } }
  }
  /** Weicher Verbindungsbogen zwischen zwei Armen eines Abzweigs. */
  bogen(n, A, B) {
    const ende = ([id, s]) => { const e = this.kanten[id], r = e.schnitt, p = ort(e, s ? e.laenge - r : r), v = s ? 1 : -1; return { x: p.x, y: p.y, z: p.z, tx: p.tx * v, tz: p.tz * v, r }; }; // Richtung zum Knoten hin
    const a = ende(A), b = ende(B), d = Math.hypot(b.x - a.x, b.z - a.z), h = d * 0.38, Q = []; for (let i = 0; i <= 14; i++) { const t = i / 14, u = 1 - t, k = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t]; Q.push({ x: a.x * k[0] + (a.x + a.tx * h) * k[1] + (b.x + b.tx * h) * k[2] + b.x * k[3], z: a.z * k[0] + (a.z + a.tz * h) * k[1] + (b.z + b.tz * h) * k[2] + b.z * k[3], y: misch(a.y, b.y, t * t * (3 - 2 * t)) }); }
    const e = this.kanten[A[0]], f = this.kanten[B[0]]; return { bogen: true, A, B, schmal: e.schmal, gleise: Math.min(e.gleise, f.gleise), draht: e.draht && f.draht, tempo: Math.min(e.tempo, f.tempo), ...bahn(Q) };
  }
  /** Liegt eine Trasse näher als r? */
  nah(x, z, r) { const i0 = Math.floor((x - r) / 20), i1 = Math.floor((x + r) / 20), j0 = Math.floor((z - r) / 20), j1 = Math.floor((z + r) / 20), q = r * r; for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const l = this.raster.get(key(i, j)); if (l) for (let k = 0; k < l.length; k += 2) if ((l[k] - x) ** 2 + (l[k + 1] - z) ** 2 < q) return true; } return false; }
  /** Nächster Abschnitt zu einem Punkt. */
  bei(x, z, r) { let best = null, d = r; for (const e of this.kanten) { if (e.x0 - r > x || e.x1 + r < x || e.z0 - r > z || e.z1 + r < z) continue; for (let i = 0; i < e.P.length; i += 3) { const q = Math.hypot(e.P[i] - x, e.P[i + 2] - z); if (q < d) { d = q; best = e; } } } return best; }

  // ---------- Fahrwege ----------
  /** Wohin es am Ende eines Abschnitts weitergeht: [[Abschnitt, Richtung]]. */
  weiter(id, r) {
    const e = this.kanten[id], s = r > 0 ? 1 : 0, n = this.knoten[s ? e.b : e.a], um = ([k, q]) => [k, q ? -1 : 1];
    if (n.paare) return n.paare.flatMap(([A, B]) => A[0] === id && A[1] === s ? [um(B)] : B[0] === id && B[1] === s ? [um(A)] : []);
    return n.arme.filter(([k, q]) => k !== id || q !== s).map(um);
  }
  /** Kürzester Weg zwischen zwei Bahnhöfen; an Bahnhöfen darf der Zug die Richtung wechseln. */
  weg(von, nach) {
    const best = new Map(), offen = [], rein = (id, r, d, vor) => { const k = id * 2 + (r > 0 ? 1 : 0), b = best.get(k); if (!b || b.d > d) { best.set(k, { d, vor, id, r, zu: false }); offen.push([d, k]); } };
    for (const [id, s] of von.arme) rein(id, s ? -1 : 1, this.kanten[id].meter, null);
    while (offen.length) {
      let m = 0; for (let i = 1; i < offen.length; i++) if (offen[i][0] < offen[m][0]) m = i;
      const [d, k] = offen[m]; offen[m] = offen.at(-1); offen.pop(); const b = best.get(k); if (b.zu || b.d < d) continue; b.zu = true;
      const e = this.kanten[b.id], n = this.knoten[b.r > 0 ? e.b : e.a];
      if (n === nach) { const l = []; for (let q = b; q; q = q.vor === null ? null : best.get(q.vor)) l.unshift([q.id, q.r]); return { meter: d, weg: l }; }
      for (const [id, r] of this.weiter(b.id, b.r)) rein(id, r, d + this.kanten[id].meter, k);
      if (n.name) rein(b.id, -b.r, d + 3000 + e.meter, k);
    }
    return null;
  }
  /** Nächste Bahnhöfe rundherum, auch über Abzweige hinweg: [{ n, meter, weg }]. */
  nachbarn(n) {
    const l = new Map(), rand = n.arme.map(([id, s]) => ({ id, r: s ? -1 : 1, meter: this.kanten[id].meter, weg: [[id, s ? -1 : 1]] }));
    while (rand.length) { const q = rand.shift(), e = this.kanten[q.id], m = this.knoten[q.r > 0 ? e.b : e.a]; if (m.name) { if (m !== n && (!l.has(m) || l.get(m).meter > q.meter)) l.set(m, { n: m, meter: q.meter, weg: q.weg }); continue; } if (q.weg.length < 9) for (const [id, r] of this.weiter(q.id, q.r)) rand.push({ id, r, meter: q.meter + this.kanten[id].meter, weg: [...q.weg, [id, r]] }); }
    return [...l.values()].sort((a, b) => a.meter - b.meter);
  }
  /** Bahnhöfe an beiden Enden eines Abschnitts, auch wenn dazwischen ein Abzweig liegt. */
  enden(e) { const such = r => { let id = e.id, d = r; for (let i = 0; i < 9; i++) { const k = this.kanten[id], n = this.knoten[d > 0 ? k.b : k.a]; if (n.name) return n; const w = this.weiter(id, d); if (!w.length) return null; [id, d] = w[0]; } return null; }; return [such(-1), such(1)]; }
  /** Durchgehende Punktfolge eines Wegs, Abzweige mit Bogen: [{ x, y, z, s, e }]. */
  linie(weg) {
    const l = []; let s = 0; const dazu = (x, y, z, e) => { const p = l.at(-1); if (p) { const d = Math.hypot(x - p.x, z - p.z); if (d < 0.05) return; s += d; } l.push({ x, y, z, s, e }); };
    weg.forEach(([id, r], i) => {
      const e = this.kanten[id], n = this.knoten[r > 0 ? e.a : e.b], m = this.knoten[r > 0 ? e.b : e.a], c = e.schnitt, ab = i && n.paare ? c : 0, bis = i < weg.length - 1 && m.paare ? e.laenge - c : e.laenge;
      if (i && n.paare) { const v = weg[i - 1], g = this.boegen.find(q => (q.A[0] === v[0] && q.B[0] === id) || (q.B[0] === v[0] && q.A[0] === id)); if (g) { const P = g.P, z = P.length / 3, um = g.A[0] !== v[0]; for (let k = 0; k < z; k++) { const q = (um ? z - 1 - k : k) * 3; dazu(P[q], P[q + 1], P[q + 2], e); } } }
      const P = e.P, z = P.length / 3; for (let k = 0; k < z; k++) { const q = r > 0 ? k : z - 1 - k, t = r > 0 ? q * e.ds : e.laenge - q * e.ds; if (t >= ab - 0.01 && t <= bis + 0.01) dazu(P[q * 3], P[q * 3 + 1], P[q * 3 + 2], e); }
    });
    return l;
  }

  // ---------- Darstellung ----------
  bauen(t) {
    const p = [], q = [], c = [], w = [], I = [];
    for (const [e, von, bis] of t.stuecke) {
      const P = e.P, F = e.schmal ? SCHMAL : e.draht ? DRAHT : DIESEL, an = e.bogen ? 0 : this.knoten[e.a].paare ? e.schnitt : 0, ende = e.bogen ? e.laenge : this.knoten[e.b].paare ? e.laenge - e.schnitt : e.laenge, n = P.length / 3 - 1;
      for (const v of e.gleise > 1 ? [-2.2, 2.2] : [0]) {
        let vor = -1;
        for (let i = von; i <= bis; i++) {
          const s = i * e.ds; if (s < an - 0.01 || s > ende + 0.01) { vor = -1; continue; }
          const a = Math.max(0, i - 1) * 3, b = Math.min(n, i + 1) * 3, dx = P[b] - P[a], dz = P[b + 2] - P[a + 2], l = Math.hypot(dx, dz) || 1, nx = -dz / l, nz = dx / l, x = P[i * 3] + nx * v, z = P[i * 3 + 2] + nz * v, y = Math.max(P[i * 3 + 1], this.erde.grund(x, z), (this.erde.wasserHoehe(x, z) ?? -1e9) + 1) + 0.45, k = p.length / 3;
          for (const r of [-1, 1]) { p.push(x, y, z); q.push(nx * r, nz * r); c.push(...F); w.push(s); }
          if (vor >= 0) I.push(vor, vor + 1, k, k, vor + 1, k + 1); vor = k;
        }
      }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('quer', new THREE.Float32BufferAttribute(q, 2)); g.setAttribute('farbe', new THREE.Float32BufferAttribute(c, 3)); g.setAttribute('weg', new THREE.Float32BufferAttribute(w, 1)); g.setIndex(I); g.computeBoundingSphere(); g.boundingSphere.radius += 6;
    t.netz = new THREE.Mesh(g, this.stoff); t.netz.renderOrder = 3; t.netz.matrixAutoUpdate = false; t.netz.layers.set(1); this.gruppe.add(t.netz);
  }
  aktuell(kamera, voll = false) {
    const c = kamera.position; let gebaut = 0;
    for (const t of this.teile.values()) {
      const d = Math.hypot(t.x - c.x, t.z - c.z), da = d < SICHT + KACHEL; if (da && !t.netz && (voll || gebaut < 1)) { this.bauen(t); gebaut++; }
      if (t.netz) { t.netz.visible = da; if (d > SICHT + KACHEL * 3) { this.gruppe.remove(t.netz); t.netz.geometry.dispose(); t.netz = null; } }
    }
  }
}
const lin = s => { const c = new THREE.Color(s); return [c.r, c.g, c.b]; };
const DRAHT = lin('#bfe0ff'), DIESEL = lin('#fff3d6'), SCHMAL = lin('#ffc9b8');
function linienStoff() {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, uniforms: uni,
    vertexShader: 'attribute vec2 quer; attribute vec3 farbe; attribute float weg; varying vec3 vF, vW; varying float vS, vD; void main() { vec3 p = position; float d = distance(p, cameraPosition); p.xz += quer * max(0.75, d * 0.0022); p.y += d * 0.0025; vF = farbe; vS = weg; vD = d; vW = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }',
    fragmentShader: `varying vec3 vF, vW; varying float vS, vD; ${LUFT}
void main() { float a = 0.5 + 0.22 * smoothstep(0.35, 0.45, abs(fract(vS / 12.0) - 0.5) * 2.0) * (1.0 - smoothstep(300.0, 700.0, vD)); gl_FragColor = vec4(dunstMischen(vF * mix(0.35, 0.95, tag), vW - cameraPosition), a * (1.0 - smoothstep(1900.0, 2700.0, vD)));
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` });
}
/** Weiche Kurve durch die Stützpunkte, in gleichmäßigen Schritten abgetastet: P = [x, y, z, …]. */
function bahn(Q) {
  const n = Q.length, L = [0]; for (let i = 1; i < n; i++) L.push(L[i - 1] + Math.hypot(Q[i].x - Q[i - 1].x, Q[i].z - Q[i - 1].z));
  const ab = (i, k) => { if (i === 0 || i === n - 1) { const a = i ? n - 2 : 0; return (Q[a + 1][k] - Q[a][k]) / (L[a + 1] - L[a] || 1); } const h0 = L[i] - L[i - 1] || 1, h1 = L[i + 1] - L[i] || 1, d0 = (Q[i][k] - Q[i - 1][k]) / h0, d1 = (Q[i + 1][k] - Q[i][k]) / h1; return (d0 * h1 + d1 * h0) / (h0 + h1); };
  const T = Q.map((_, i) => [ab(i, 'x'), ab(i, 'y'), ab(i, 'z')]), l = L.at(-1), m = Math.max(2, Math.round(l / SCHRITT)), P = new Float32Array((m + 1) * 3); let j = 0, x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (let i = 0; i <= m; i++) {
    const s = l * i / m; while (j < n - 2 && L[j + 1] < s) j++; const h = L[j + 1] - L[j] || 1, t = klemme((s - L[j]) / h, 0, 1), a = 2 * t ** 3 - 3 * t * t + 1, b = t ** 3 - 2 * t * t + t, c = -2 * t ** 3 + 3 * t * t, d = t ** 3 - t * t;
    ['x', 'y', 'z'].forEach((k, q) => { P[i * 3 + q] = Q[j][k] * a + T[j][q] * h * b + Q[j + 1][k] * c + T[j + 1][q] * h * d; });
    x0 = Math.min(x0, P[i * 3]); x1 = Math.max(x1, P[i * 3]); z0 = Math.min(z0, P[i * 3 + 2]); z1 = Math.max(z1, P[i * 3 + 2]);
  }
  return { P, ds: l / m, laenge: l, x0, x1, z0, z1 };
}
export function ort(e, s) { const n = e.P.length / 3 - 1, f = klemme(s / e.ds, 0, n - 0.0001), i = Math.floor(f), t = f - i, P = e.P, k = i * 3, dx = P[k + 3] - P[k], dz = P[k + 5] - P[k + 2], l = Math.hypot(dx, dz) || 1; return { x: P[k] + dx * t, y: misch(P[k + 1], P[k + 4], t), z: P[k + 2] + dz * t, tx: dx / l, tz: dz / l }; }
