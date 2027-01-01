// Zeichnet die Gleise: aus der Ferne ein Band, auf das Schotter, Schwellen und Schienen gemalt sind, aus der Nähe echte Schienen und Schwellen. Dazu Brücken, Bahnsteige und Gebäude.
import * as THREE from 'three';
import { Form, klemme } from './form.js';
import { ART, stoff, gemeinsam } from './stoffe.js';
import { scheibe } from './bauten.js';
import { U } from './ursprung.js';

const WEIT = 600, NAH = 100, BETT = -0.17, FUSS = -0.62; // Kachelgrößen; Höhen gegen Schienenoberkante
const key = (i, j) => (i + 5000) * 16384 + j + 5000;
/** 0 Betonschwelle, 1 Holzschwelle; dazu 2, wenn die Schienen rostig sind, und 4, wenn das Gleis stillliegt und zuwächst. */
let bahn = null; const typ = e => (e.kl < 2 && e.spur > 1.3 && e.v >= 60 ? 0 : 1) + (bahn && bahn.an[e.id] < 2 ? 6 : e.kl === 3 || e.kl === 4 || e.kl === 6 ? 2 : 0);

const bandStoff = gemeinsam(new THREE.MeshStandardMaterial({ polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }), {
  v: 'attribute vec4 gl; attribute vec2 quer; varying vec4 vGl;',
  b: 'vGl = gl; { float d = distance((modelMatrix * vec4(position, 1.0)).xyz, cameraPosition); transformed.xz += quer * gl.x * max(0.0, d * 0.0011 - 1.0); transformed.y += max(0.0, d - 150.0) * 0.0022; }', // weit weg breiter und etwas höher, sonst verschwindet es
  f: 'varying vec4 vGl;',
}, /* glsl */`
{
  float v = vGl.x, s = vGl.y, h = vGl.z, art = vGl.w, a = abs(v), fv = max(fwidth(v), 1e-4), fs = max(fwidth(s), 1e-4), wuchs = step(3.5, art), rost = step(1.5, mod(art, 4.0)), holzig = mod(art, 2.0);
  vec2 p = vWelt.xz * 0.5; vec4 f = texture(tFarbe, vec3(p, ${ART.schotter}.0)), n = texture(tNorm, vec3(p, ${ART.schotter}.0));
  vec3 c = mix(vec3(0.36, 0.33, 0.29), vec3(0.27, 0.235, 0.19), rost * 0.7) * f.rgb * 2.0 * mix(0.75, 1.0, n.b); float r = 0.92, m = 0.0;
  // Schwellen alle 60 cm; werden sie kleiner als ein Bildpunkt, zählt ihr Mittelwert
  float T = 0.6, q = abs(fract(s / T) - 0.5) * T, b = h * 1.78, sw = clamp((0.135 - q) / fs + 0.5, 0.0, 1.0), grob = smoothstep(0.25, 0.7, fs / T); sw = mix(sw, 0.45, grob) * clamp((b - a) / fv + 0.5, 0.0, 1.0);
  vec4 g = texture(tFarbe, vec3(vec2(s, v) * 0.6, ${ART.holz}.0)); vec3 sc = mix(vec3(0.47, 0.45, 0.42), vec3(0.2, 0.145, 0.105) * g.rgb * 2.2, holzig); c = mix(c, sc, sw);
  // Stillgelegt: Gras und Kraut wachsen durch den Schotter
  if (wuchs > 0.5) { float w = texture(tNorm, vec3(vWelt.xz * 0.05, ${ART.glatt}.0)).b * 0.55 + texture(tNorm, vec3(vWelt.zx * 0.19, ${ART.erde}.0)).b * 0.45, u = smoothstep(0.37, 0.57, w + a * 0.04); vec4 G = texture(tFarbe, vec3(p * 0.7, ${ART.gras}.0)); c = mix(c, mix(vec3(0.15, 0.2, 0.06), vec3(0.3, 0.27, 0.12), smoothstep(0.5, 0.75, w)) * G.rgb * 2.0, u * 0.86); }
  // Schienen
  float k = 0.036, d = abs(a - h - k), ab = min(1.0, 2.0 * k / fv), sch = clamp((k - d) / fv + 0.5, 0.0, 1.0) * mix(1.0, ab, step(2.0 * k, fv)), fuss = clamp((0.075 - d) / fv + 0.5, 0.0, 1.0) * ab;
  c = mix(c, vec3(0.13, 0.075, 0.045), fuss * 0.8); c = mix(c, mix(vec3(0.5, 0.5, 0.5), mix(vec3(0.22, 0.12, 0.075), vec3(0.3, 0.13, 0.055), wuchs), rost), sch); r = mix(r, mix(0.3, 0.85, rost), sch); m = sch * (1.0 - rost) * 0.7;
  diffuseColor.rgb = c; roughnessFactor = r; metalnessFactor = m;
  normal = beulen(normal, (n.xy * 2.0 - 1.0) * 1.1 * (1.0 - max(sw, sch)), dFdx(vWelt.xz), dFdy(vWelt.xz));
}`, { SCHNEE: '(0.66 * smoothstep(0.045, 0.13, abs(abs(vGl.x) - vGl.z - 0.036)))' });

const glasStoff = new THREE.MeshStandardMaterial({ color: '#c4d6dc', transparent: true, opacity: 0.2, roughness: 0.12, metalness: 0.1, side: THREE.DoubleSide, depthWrite: false });
const lin = c => { const f = new THREE.Color(c); return [f.r, f.g, f.b]; };
/** Querschnitt einer Schiene um die Mitte v: [v0, y0, v1, y1, Oberfläche, Farbe]. */
const profil = (v, rost) => { const K = rost > 1 ? lin('#96512f') : rost ? lin('#7b5a48') : lin('#c9cccd'), S = lin(rost > 1 ? '#7d4124' : '#6d4f3e'), k = 0.036, s = 0.012, u = 0.075; return [[v + k, 0, v - k, 0, rost ? ART.guss : ART.stahl, K], [v - k, 0, v - s, -0.045, ART.guss, S], [v + s, -0.045, v + k, 0, ART.guss, S], [v - s, -0.045, v - u, BETT + 0.015, ART.guss, S], [v + u, BETT + 0.015, v + s, -0.045, ART.guss, S]]; };
let schwelle = null, bock = null;
const schwellen = () => schwelle ??= [0, 1].map(holz => { const f = new Form(holz ? 'holz' : 'putz'), c = holz ? '#6b5340' : '#a9a59b'; f.box(0, -0.29, 0, holz ? 0.25 : 0.28, holz ? 0.17 : 0.175, 1, c); if (!holz) f.box(0, -0.118, 0, 0.2, 0.012, 0.36, '#99958c'); return f.geometrie(); });

const SPUR = 0.56;
function prellbock() {
  const f = new Form('holz');
  for (const s of [-1, 1]) f.box(0.1, -0.3, s * SPUR, 0.26, 1.5, 0.26, '#6f5642').koerper(new THREE.BoxGeometry(0.22, 1.75, 0.22), 0.72, 0.28, s * SPUR, '#6f5642', 0, 0, 0.75);
  f.rund(-0.1, 0.66, 0, 0.24, 0.46, 2.1, '#a3231b', 0.03).mit('lack').box(-0.225, 0.68, 0, 0.012, 0.42, 0.5, '#f1ede2');
  f.mit('schotter').box(1.0, -0.6, 0, 1.6, 0.45, 2.6, '#a59a8a');
  return f.geometrie();
}
let kraut = null;
/** Grasbüschel zwischen den Schwellen stillgelegter Gleise. */
const bueschel = () => { if (kraut) return kraut; const f = new Form('gras'); for (let i = 0; i < 9; i++) { const w = i * 2.4, r = 0.06 + (i % 4) * 0.07, h = 0.24 + (i * 7 % 5) * 0.07, x = Math.cos(w) * r, z = Math.sin(w) * r, b = 0.055, n = [-Math.sin(w) * b, Math.cos(w) * b], t = [x * 2.1, h, z * 2.1], a = [x + n[0], 0, z + n[1]], c = [x - n[0], 0, z - n[1]], F = ['#6f8a3a', '#8a9446', '#5d7a30', '#a39a55'][i % 4]; f.viereck(a, c, t, t, F).viereck(c, a, t, t, F); } return kraut = f.geometrie(); };
export class Gleisbild {
  /** Zeichnet Gleise neu, deren Zustand sich geändert hat. */
  bahnSetzen(b) { bahn = b; }
  auffrischen(kanten) { const W = new Set(), N = new Set(), G = this.G; for (const id of kanten) { const e = G.kanten[id]; for (let i = e.von; i < e.bis; i++) { const n = Math.max(1, Math.ceil(Math.hypot(G.X[i + 1] - G.X[i], G.Z[i + 1] - G.Z[i]) / 60)); for (let q = 0; q <= n; q++) { const x = G.X[i] + (G.X[i + 1] - G.X[i]) * q / n, z = G.Z[i] + (G.Z[i + 1] - G.Z[i]) * q / n; W.add(key(Math.floor(x / WEIT), Math.floor(z / WEIT))); N.add(key(Math.floor(x / NAH), Math.floor(z / NAH))); } } } for (const [m, s] of [[this.weit, W], [this.nah, N]]) for (const k of s) if (m.has(k)) this.weg(m, k); }

  constructor(gruppe, welt, gleise) {
    this.welt = welt; this.G = gleise; this.gruppe = new THREE.Group(); gruppe.add(this.gruppe); this.weit = new Map(); this.nah = new Map(); this.weite = 90; this.sicht = 2600;
    this.bauten = new Map(); for (const b of welt.land.bauten) { let x = 0, z = 0; for (const p of b.P) { x += p.x; z += p.z; } b.x = x / b.P.length; b.z = z / b.P.length; b.r = Math.max(...b.P.map(p => Math.hypot(p.x - b.x, p.z - b.z))); const k = key(Math.floor(b.x / WEIT), Math.floor(b.z / WEIT)); let l = this.bauten.get(k); if (!l) this.bauten.set(k, l = []); l.push(b); }
  }
  steigDazu(b) { let x = 0, z = 0; for (const p of b.P) { x += p.x; z += p.z; } b.x = x / b.P.length; b.z = z / b.P.length; b.r = Math.max(...b.P.map(p => Math.hypot(p.x - b.x, p.z - b.z))); const k = key(Math.floor(b.x / WEIT), Math.floor(b.z / WEIT)); let l = this.bauten.get(k); if (!l) this.bauten.set(k, l = []); l.push(b); if (this.weit.has(k)) this.weg(this.weit, k); }
  /** Gemauerter Bogen zwischen zwei Pfeilern. */
  bogen(f, A, B, b, rand, c) {
    const l = Math.hypot(B.x - A.x, B.z - A.z), r = l / 2 - rand, N = 10, P = []; for (let i = 0; i <= N; i++) { const w = Math.PI * (1 - i / N), u = (l / 2 + Math.cos(w) * r) / l; P.push([u, A.y + (B.y - A.y) * u, -r * 0.92 - 0.6 + Math.sin(w) * r * 0.92]); }
    const q = (u, y, v) => { const tx = A.tx + (B.tx - A.tx) * u, tz = A.tz + (B.tz - A.tz) * u; return [A.x + (B.x - A.x) * u - tz * v, y, A.z + (B.z - A.z) * u + tx * v]; };
    for (let i = 0; i < N; i++) { const [u, y, d] = P[i], [w, z, e] = P[i + 1]; f.viereck(q(u, y, b), q(u, y + d, b), q(w, z + e, b), q(w, z, b), c).viereck(q(u, y + d, -b), q(u, y, -b), q(w, z, -b), q(w, z + e, -b), c).viereck(q(u, y + d, b), q(u, y + d, -b), q(w, z + e, -b), q(w, z + e, b), '#8b7a68'); }
  }
  /** Tunnelmünder: Stellen, an denen ein Gleis in einen Tunnel übergeht. */
  portale(i, j) {
    if (!this.muender) { this.muender = new Map(); for (const n of this.G.knoten) { const t = n.arme.find(([k]) => this.G.kanten[k].tunnel); if (!t || !n.arme.some(([k]) => !this.G.kanten[k].tunnel)) continue; const [x, z] = this.G.raus(t), k = key(Math.floor(n.x / WEIT), Math.floor(n.z / WEIT)); let l = this.muender.get(k); if (!l) this.muender.set(k, l = []); l.push({ x: n.x, y: n.y, z: n.z, tx: x, tz: z, e: this.G.kanten[t[0]] }); } } return this.muender.get(key(i, j)) ?? [];
  }
  portal(f, m, t) {
    const W = this.welt, r = m.e.spur < 1.3 ? 1.7 : 2.35, h = r < 2 ? 2.4 : 3.6, oben = h + r + 1.1, b = r + 2.2; if (W.erde.grund(m.x + m.tx * 14, m.z + m.tz * 14) < m.y + 2.5) return;
    const q = (v, y, d) => [m.x - t.x + m.tx * d - m.tz * v, m.y + y, m.z - t.z + m.tz * d + m.tx * v], c = '#9a8d7a'; f.mit('mauer').viereck(q(b, oben, 0), q(-b, oben, 0), q(-b, -0.8, 0), q(b, -0.8, 0), c); f.mit('fels').viereck(q(-b - 0.3, oben, -0.4), q(b + 0.3, oben, -0.4), q(b + 0.3, oben, 1.4), q(-b - 0.3, oben, 1.4), '#c2b7a3').viereck(q(b + 0.3, oben, -0.4), q(-b - 0.3, oben, -0.4), q(-b - 0.3, oben - 0.5, -0.4), q(b + 0.3, oben - 0.5, -0.4), '#c2b7a3');
    // Flügelmauern halten die Böschung, das Loch selbst ist einfach schwarz
    for (const s of [-1, 1]) { const A = q(s * b, oben, 0), B = q(s * (b + 5), 0.5, -7), C = q(s * (b + 5), -1.5, -7), D = q(s * b, -0.8, 0); if (s > 0) f.mit('mauer').viereck(B, A, D, C, c); else f.mit('mauer').viereck(A, B, C, D, c); }
    f.mit('putz'); const N = 10, R = []; for (let i = 0; i <= N; i++) { const w = Math.PI * i / N; R.push([Math.cos(w) * r, h + Math.sin(w) * r]); } for (let i = 0; i < N; i++) f.viereck(q(R[i][0], R[i][1], -0.05), q(R[i + 1][0], R[i + 1][1], -0.05), q(R[i + 1][0], -0.6, -0.05), q(R[i][0], -0.6, -0.05), '#0b0b0c');
  }
  /** Steht dort ein Bahnsteig oder Bahnhofsgebäude? */
  bebaut(x, z, r, ohneSteig = false) { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const b of this.bauten.get(key(Math.floor(x / WEIT) + i, Math.floor(z / WEIT) + j)) ?? []) { if (ohneSteig && b.art !== 2 && b.art !== 3 || Math.hypot(b.x - x, b.z - z) > b.r + r) continue; const P = b.P; let innen = false; for (let a = 0, c = P.length - 1; a < P.length; c = a++) { const A = P[a], C = P[c], dx = C.x - A.x, dz = C.z - A.z, t = klemme(((x - A.x) * dx + (z - A.z) * dz) / (dx * dx + dz * dz || 1), 0, 1); if ((b.art !== 1 || a) && Math.hypot(A.x + dx * t - x, A.z + dz * t - z) < r) return true; if (A.z > z !== C.z > z && x < (C.x - A.x) * (z - A.z) / (C.z - A.z) + A.x) innen = !innen; } if (innen && b.art !== 1) return true; } return false; }
  /** Liegt der Ort unter einer Bahnsteighalle? */
  inHalle(x, z) { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const b of this.bauten.get(key(Math.floor(x / WEIT) + i, Math.floor(z / WEIT) + j)) ?? []) { if (b.art !== 5 || Math.hypot(b.x - x, b.z - z) > b.r) continue; const P = b.P; let innen = false; for (let a = 0, c = P.length - 1; a < P.length; c = a++) if (P[a].z > z !== P[c].z > z && x < (P[c].x - P[a].x) * (z - P[a].z) / (P[c].z - P[a].z) + P[a].x) innen = !innen; if (innen) return true; } return false; }
  /** Zusammenhängende Läufe der Stücke, deren Mitte in der Kachel liegt. */
  laeufe(i, j, g) {
    const G = this.G, l = [...G.im(i * g, j * g, (i + 1) * g, (j + 1) * g)].filter(q => Math.floor((G.X[q] + G.X[q + 1]) / 2 / g) === i && Math.floor((G.Z[q] + G.Z[q + 1]) / 2 / g) === j).sort((a, b) => a - b), L = [];
    for (const q of l) { const v = L.at(-1); if (v && v.bis === q && G.wem[v.von] === G.wem[q]) v.bis = q + 1; else L.push({ e: G.kanten[G.wem[q]], von: q, bis: q + 1 }); } return L;
  }
  meterBis(e, i) { let s = 0; for (let k = e.von; k < i; k++) s += Math.hypot(this.G.X[k + 1] - this.G.X[k], this.G.Z[k + 1] - this.G.Z[k]); return s; }
  netz(geo, material, t, extra = {}) { const m = new THREE.Mesh(geo, material); m.matrixAutoUpdate = false; m.receiveShadow = true; Object.assign(m, extra); m.ox = t.x; m.oz = t.z; this.stellen(m); this.gruppe.add(m); t.netze.push(m); return m; }
  stellen(m) { m.matrix.makeTranslation(m.ox - U.x, 0, m.oz - U.z); m.updateMatrixWorld(true); }
  verschieben() { for (const k of [this.weit, this.nah]) for (const t of k.values()) for (const m of t.netze) this.stellen(m); if (this.boecke) this.nr = -1; }

  weitBauen(i, j) {
    const t = { x: i * WEIT, z: j * WEIT, netze: [], mx: (i + 0.5) * WEIT, mz: (j + 0.5) * WEIT }, p = [], n = [], q = [], g = [], I = [], br = new Form(), glas = new Form('glas');
    for (const L of this.laeufe(i, j, WEIT)) {
      const e = L.e; if (e.tunnel) continue; const h = e.spur / 2, k = h / 0.7175, art = typ(e), b0 = k * 1.5, b1 = k * 2.55; let s0 = this.meterBis(e, L.von), vor = -1, P = [];
      for (let a = L.von; a < L.bis; a++) {
        const l = Math.hypot(this.G.X[a + 1] - this.G.X[a], this.G.Z[a + 1] - this.G.Z[a]);
        this.G.stueck(e, a, 40, (x, y, z, tx, tz, s) => {
          const o = p.length / 3; for (const [v, yy, ny] of [[-b1, FUSS, -0.5], [-b0, BETT, 0], [b0, BETT, 0], [b1, FUSS, 0.5]]) { p.push(x - t.x - tz * v, y + yy, z - t.z + tx * v); n.push(-tz * ny, Math.sqrt(1 - ny * ny), tx * ny); q.push(-tz, tx); g.push(v, s0 + s, h, art); }
          if (vor >= 0) for (let c = 0; c < 3; c++) I.push(vor + c, vor + c + 1, o + c, o + c, vor + c + 1, o + c + 1); vor = o; if (e.bruecke) P.push({ x: x - t.x, y, z: z - t.z, tx, tz });
        }, a === L.von); s0 += l;
      }
      if (P.length > 1) this.bruecke(br, P, t, k);
    }
    if (p.length) { const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); G.setAttribute('quer', new THREE.Float32BufferAttribute(q, 2)); G.setAttribute('gl', new THREE.Float32BufferAttribute(g, 4)); G.setIndex(I); G.computeBoundingSphere(); G.boundingSphere.radius += 8; this.netz(G, bandStoff, t); }
    for (const m of this.portale(i, j)) this.portal(br, m, t);
    for (const b of this.bauten.get(key(i, j)) ?? []) this.bauwerk(br, b, t, glas);
    if (br.p.length) this.netz(br.geometrie(), stoff, t, { castShadow: true }); if (glas.p.length) this.netz(glas.geometrie(), glasStoff, t, { renderOrder: 3 }); return t;
  }
  /** Fahrbahn auf Pfeilern; über flachem Boden genügt der Damm. */
  bruecke(f, P, t, k) {
    const W = this.welt, tief = P.map(p => p.y - W.erde.grund(p.x + t.x, p.z + t.z)), S = W.strassen, unten = P.map((p, i) => { const q = P[i + 1] ?? p; return S?.unten((p.x + q.x) / 2 + t.x, (p.z + q.z) / 2 + t.z, 9 + Math.hypot(q.x - p.x, q.z - p.z) / 2) ?? null; }), hoch = Math.max(...tief); if (hoch < 2.2 && !unten.some(u => u !== null)) return; const stein = hoch > 14, c = stein ? '#a8937c' : '#9d9a92', b = 2.5 * k, d = stein ? 1.8 : 1.1;
    const q = (o, v, y) => [o.x - o.tz * v, o.y + y, o.z + o.tx * v];
    for (let i = 0; i + 1 < P.length; i++) { const A = P[i], B = P[i + 1]; f.mit(stein ? 'mauer' : 'putz').viereck(q(A, b, -0.6), q(A, b, -0.6 - d), q(B, b, -0.6 - d), q(B, b, -0.6), c).viereck(q(A, -b, -0.6 - d), q(A, -b, -0.6), q(B, -b, -0.6), q(B, -b, -0.6 - d), c).viereck(q(A, b, -0.6 - d), q(A, -b, -0.6 - d), q(B, -b, -0.6 - d), q(B, b, -0.6 - d), c); f.mit('stahl'); for (const s of [-1, 1]) for (const y of [0.1, 0.6]) { const v = s * (b + 0.05); f.viereck(q(A, v, y), q(A, v, y - 0.07), q(B, v, y - 0.07), q(B, v, y), '#59646a').viereck(q(A, v, y - 0.07), q(A, v, y), q(B, v, y), q(B, v, y - 0.07), '#59646a'); } }
    let s = 0, naechst = stein ? 0.1 : 8, fuss = null; const T = stein ? 16 : 24; for (let i = 0; i + 1 < P.length; i++) { const A = P[i], B = P[i + 1], l = Math.hypot(B.x - A.x, B.z - A.z); while (naechst < s + l) { const u = (naechst - s) / l, x = A.x + (B.x - A.x) * u, z = A.z + (B.z - A.z) * u, y = A.y + (B.y - A.y) * u - 0.6 - d, g = W.erde.grund(x + t.x, z + t.z) - 2.5; if (y - g > 3.5 && !S?.nah(x + t.x, z + t.z, 1.5)) f.mit(stein ? 'mauer' : 'putz').box(x, g, z, stein ? 3 : 1.4, y - g, b * 1.9, c, -Math.atan2(A.tz, A.tx)); const F = { x, y, z, tx: A.tx, tz: A.tz, da: y - g > 5 }; if (stein && fuss && F.da && fuss.da) this.bogen(f.mit('mauer'), fuss, F, b * 0.95, 1.5, c); fuss = F; naechst += T; } s += l; }
  }
  bauwerk(f, b, t, W2) {
    const G = this.G, hoehe = (x, z) => G.naechstes(x, z, 45)?.y ?? b.y, P = b.P.map(p => ({ x: p.x, z: p.z }));
    if (b.art < 2) { // Bahnsteig; als Linie eingetragene bekommen 2,8 m Breite
      let R = P; if (b.art === 1) { const l = [], r = []; P.forEach((p, i) => { const a = P[Math.max(0, i - 1)], c = P[Math.min(P.length - 1, i + 1)], w = Math.hypot(c.x - a.x, c.z - a.z) || 1, nx = -(c.z - a.z) / w * 1.4, nz = (c.x - a.x) / w * 1.4; l.push({ x: p.x + nx, z: p.z + nz }); r.unshift({ x: p.x - nx, z: p.z - nz }); }); R = [...l, ...r]; }
      if (R.length < 3) return; let F = 0; R.forEach((a, i) => { const c = R[(i + 1) % R.length]; F += a.x * c.z - c.x * a.z; }); if (F < 0) R.reverse(); // gegen den Uhrzeigersinn von oben gesehen
      const H = R.map(p => hoehe(p.x, p.z) + 0.5), v = (i, y) => [R[i].x - t.x, y, R[i].z - t.z]; f.mit('mauer'); R.forEach((_, i) => { const k = (i + 1) % R.length; f.viereck(v(k, H[k] - 0.12), v(k, H[k] - 2), v(i, H[i] - 2), v(i, H[i] - 0.12), '#97897b'); }); f.mit('putz'); R.forEach((_, i) => { const k = (i + 1) % R.length; f.viereck(v(k, H[k]), v(k, H[k] - 0.12), v(i, H[i] - 0.12), v(i, H[i]), '#d9d5ca'); });
      f.mit('putz'); for (const [a, c, d] of THREE.ShapeUtils.triangulateShape(R.map(p => new THREE.Vector2(p.x, p.z)), [])) { const A = v(a, H[a]), B = v(c, H[c]), C = v(d, H[d]), um = (B[0] - A[0]) * (C[2] - A[2]) - (B[2] - A[2]) * (C[0] - A[0]) > 0; f.p.push(...A, ...(um ? [...C, ...B] : [...B, ...C])); for (let q = 0; q < 3; q++) { f.n.push(0, 1, 0); f.c.push(...GRAU); f.a.push(f.art); } }
      return;
    }
    if (b.art === 5) return this.halle(f, P, b.y, t, W2);
    if (b.art === 4) { f.mit('guss').rohr(b.x - t.x, hoehe(b.x, b.z) - 0.55, b.z - t.z, b.r, 0.1, '#4c4a47', 'y', b.r, 28); return; }
    // Empfangsgebäude und Lokschuppen auf ihrem echten Grundriss
    let F = 0; P.forEach((a, i) => { const c = P[(i + 1) % P.length]; F += a.x * c.z - c.x * a.z; }); if (F < 0) P.reverse(); F = Math.abs(F) / 2; if (F < 12) return;
    const y0 = b.y, etagen = b.art === 3 ? 1 : F > 260 ? 2 : F > 90 ? 2 : 1, h = b.art === 3 ? 7 : etagen * 3.7 + (F > 1500 ? 4 : 0.6), W = ['#e2d3b0', '#c98d6c', '#d9c49a', '#e6dfcf', '#b9785c'][Math.round(b.x * 3 + b.z) % 5 | 0] ?? '#e2d3b0', v = (p, y) => [p.x - t.x, y, p.z - t.z];
    P.forEach((p, i) => {
      const c = P[(i + 1) % P.length], l = Math.hypot(c.x - p.x, c.z - p.z); if (l < 0.1) return; f.mit(b.art === 3 ? 'mauer' : 'putz').viereck(v(c, y0 + h), v(c, y0 - 3), v(p, y0 - 3), v(p, y0 + h), b.art === 3 ? '#a4604a' : W); const m = Math.floor(l / 3.4), dx = (c.x - p.x) / l, dz = (c.z - p.z) / l, nx = dz * 0.05, nz = -dx * 0.05;
      f.mit('fenster'); for (let k = 0; k < Math.min(40, m); k++) for (let e = 0; e < etagen; e++) { const s = (k + 0.5) * l / m, y = y0 + 1.1 + e * 3.7, w = b.art === 3 ? 1.1 : 0.62, H = b.art === 3 ? 3.2 : 1.9, a = [p.x + dx * (s - w) + nx - t.x, 0, p.z + dz * (s - w) + nz - t.z], d = [p.x + dx * (s + w) + nx - t.x, 0, p.z + dz * (s + w) + nz - t.z]; f.viereck([d[0], y + H, d[2]], [d[0], y, d[2]], [a[0], y, a[2]], [a[0], y + H, a[2]], scheibe()); }
    });
    // Walmdach: nach innen gerückter First
    const cx = P.reduce((s, p) => s + p.x, 0) / P.length, cz = P.reduce((s, p) => s + p.z, 0) / P.length, D = b.art === 3 ? '#6b6a6c' : '#8f4632', flach = P.length > 9 || F > 1500, dh = flach ? 0.5 : Math.min(4.5, Math.sqrt(F) * 0.24), r = flach ? 0.985 : 0.42; f.mit(flach ? 'fels' : 'dach');
    const O = P.map(p => ({ x: cx + (p.x - cx) * (flach ? 1 : 1.05), z: cz + (p.z - cz) * (flach ? 1 : 1.05) })), I = P.map(p => ({ x: cx + (p.x - cx) * r, z: cz + (p.z - cz) * r })); P.forEach((_, i) => { const k = (i + 1) % P.length; f.viereck(v(I[k], y0 + h + dh), v(O[k], y0 + h - 0.1), v(O[i], y0 + h - 0.1), v(I[i], y0 + h + dh), flach ? '#8c877d' : D); });
    const g = lin(flach ? '#8c877d' : D); for (const T of THREE.ShapeUtils.triangulateShape(I.map(p => new THREE.Vector2(p.x, p.z)), [])) { const [A, B, C] = T.map(q => v(I[q], y0 + h + dh)), um = (B[0] - A[0]) * (C[2] - A[2]) - (B[2] - A[2]) * (C[0] - A[0]) > 0; f.p.push(...A, ...(um ? [...C, ...B] : [...B, ...C])); for (let q = 0; q < 3; q++) { f.n.push(0, 1, 0); f.c.push(...g); f.a.push(f.art); } }
  }
  /** Bahnsteighalle über den Gleisen: Bögen aus Stahl mit durchsichtigem Glas, damit man die Gleise darunter sieht. */
  halle(f, P, y0, t, glas) {
    const m = this.G.naechstes(P.reduce((s, p) => s + p.x, 0) / P.length, P.reduce((s, p) => s + p.z, 0) / P.length, 120, e => !e.tunnel); let ux = 1, uz = 0; if (m) [ux, uz] = this.G.tangente(m.e, m.i);
    const Q = P.map(p => [p.x * ux + p.z * uz, -p.x * uz + p.z * ux]), a0 = Math.min(...Q.map(q => q[0])) + 0.5, a1 = Math.max(...Q.map(q => q[0])) - 0.5, n = Math.max(1, Math.round((a1 - a0) / 11)), ort = (u, v, y) => [u * ux - v * uz - t.x, y, u * uz + v * ux - t.z], N = 8; let vor = null; const F = '#5d6a70';
    const stab = (A, B, b, h) => { const dx = B[0] - A[0], dy = B[1] - A[1], dz = B[2] - A[2], l = Math.hypot(dx, dz) || 1e-6, nx = -dz / l * b, nz = dx / l * b, p = (q, s, o) => [q[0] + nx * s, q[1] + o, q[2] + nz * s]; f.viereck(p(A, -1, 0), p(A, 1, 0), p(B, 1, 0), p(B, -1, 0), F).viereck(p(A, 1, 0), p(A, 1, -h), p(B, 1, -h), p(B, 1, 0), F).viereck(p(A, -1, -h), p(A, -1, 0), p(B, -1, 0), p(B, -1, -h), F).viereck(p(A, 1, -h), p(A, -1, -h), p(B, -1, -h), p(B, 1, -h), F); };
    f.mit('stahl'); for (let i = 0; i <= n; i++) {
      const u = a0 + (a1 - a0) * i / n, S = []; Q.forEach((A, k) => { const B = Q[(k + 1) % Q.length]; if (A[0] > u !== B[0] > u) S.push(A[1] + (B[1] - A[1]) * (u - A[0]) / (B[0] - A[0])); }); S.sort((a, b) => a - b); const R = [];
      for (let k = 0; k + 1 < S.length; k += 2) { const w = S[k + 1] - S[k]; if (w < 5) continue; const z = Math.max(1, Math.round(w / 34)), b = w / z, hoch = Math.min(9, b * 0.24), l = []; for (let q = 0; q < z; q++) { const v = S[k] + q * b; for (let c = 0; c <= N; c++) l.push(ort(u, v + b * c / N, y0 + 7.5 + hoch * Math.sin(Math.PI * c / N) ** 0.8)); } for (let q = 0; q <= z; q++) { const o = ort(u, S[k] + q * b, y0); if (!this.G.nah(o[0] + t.x, o[2] + t.z, 1.9)) f.box(o[0], y0 - 0.6, o[2], 0.4, 8.1, 0.4, F); } for (let q = 0; q < l.length - 1; q++) if ((q + 1) % (N + 1)) stab(l[q], l[q + 1], 0.16, 0.5); R.push({ l, z }); }
      if (vor && vor.length === R.length) R.forEach((r, k) => { const v = vor[k]; if (v.z !== r.z) return; for (let q = 0; q < r.l.length; q++) { if (q % 2 === 0 || !((q + 1) % (N + 1))) stab(v.l[q], r.l[q], 0.07, 0.16); if ((q + 1) % (N + 1) && q + 1 < r.l.length) glas.viereck(v.l[q], r.l[q], r.l[q + 1], v.l[q + 1], '#b9ccd3'); } }); vor = R;
    }
  }
  nahBauen(i, j) {
    const t = { x: i * NAH, z: j * NAH, netze: [], mx: (i + 0.5) * NAH, mz: (j + 0.5) * NAH }, p = [], n = [], c = [], a = [], I = [], S = [[], [], []], Q = new THREE.Object3D();
    for (const L of this.laeufe(i, j, NAH)) {
      const e = L.e; if (e.tunnel) continue; const h = e.spur / 2 + 0.036, wild = typ(e) > 3, ro = wild ? 2 : typ(e) > 1 ? 1 : 0, F = [...profil(-h, ro), ...profil(h, ro)], O = []; let s0 = this.meterBis(e, L.von); const s1 = s0;
      for (let q = L.von; q < L.bis; q++) { const l = Math.hypot(this.G.X[q + 1] - this.G.X[q], this.G.Z[q + 1] - this.G.Z[q]); this.G.stueck(e, q, 9, (x, y, z, tx, tz, s) => O.push([x - t.x, y, z - t.z, tx, tz, s0 + s]), q === L.von); s0 += l; }
      for (const [v0, y0, v1, y1, art, f] of F) { const dv = v1 - v0, dy = y1 - y0, l = Math.hypot(dv, dy), nv = dy / l, ny = -dv / l; O.forEach((o, k) => { const b = p.length / 3; for (const [v, y] of [[v0, y0], [v1, y1]]) { p.push(o[0] - o[4] * v, o[1] + y, o[2] + o[3] * v); n.push(-o[4] * nv, ny, o[3] * nv); c.push(...f); a.push(art); } if (k + 1 < O.length) I.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); }); }
      let k = 0; for (let m = Math.ceil(s1 / 0.6 - 0.5); (m + 0.5) * 0.6 < s0; m++) { const s = (m + 0.5) * 0.6; while (k < O.length - 2 && O[k + 1][5] < s) k++; const A = O[k], B = O[k + 1], u = (s - A[5]) / (B[5] - A[5] || 1); Q.position.set(A[0] + (B[0] - A[0]) * u, A[1] + (B[1] - A[1]) * u, A[2] + (B[2] - A[2]) * u); Q.rotation.set(0, -Math.atan2(A[4], A[3]), 0); Q.scale.set(1, 1, e.spur * 1.78); Q.updateMatrix(); S[typ(e) & 1].push(Q.matrix.toArray()); if (wild && m % 2 === 0) { const w = Math.sin(m * 12.9898 + e.id) * 43758.5453, f = w - Math.floor(w), v = (f - 0.5) * 3.2; Q.position.x -= A[4] * v; Q.position.z += A[3] * v; Q.position.y += BETT; Q.rotation.y = f * 40; Q.scale.setScalar(0.55 + f * 0.75); Q.updateMatrix(); S[2].push(Q.matrix.toArray()); } }
    }
    if (!p.length) return t; const g = new THREE.BufferGeometry(); for (const [w, v, z] of [['position', p, 3], ['normal', n, 3], ['color', c, 3], ['art', a, 1]]) g.setAttribute(w, new THREE.Float32BufferAttribute(v, z)); g.setIndex(I); this.netz(g, stoff, t).layers.set(1);
    S.forEach((l, w) => { if (!l.length) return; const m = new THREE.InstancedMesh(w === 2 ? bueschel() : schwellen()[w], stoff, l.length); l.forEach((x, k) => m.instanceMatrix.array.set(x, k * 16)); m.computeBoundingSphere(); m.matrixAutoUpdate = false; m.receiveShadow = true; m.layers.set(1); m.ox = t.x; m.oz = t.z; this.stellen(m); this.gruppe.add(m); t.netze.push(m); }); return t;
  }
  weg(m, k) { const t = m.get(k); for (const n of t.netze) { this.gruppe.remove(n); if (n.isInstancedMesh) n.dispose(); else n.geometry.dispose(); } m.delete(k); }
  /** Baut Kacheln in der Nähe und räumt ferne weg; budget in Millisekunden. */
  aktuell(kamera, blick, budget = 3) {
    const c = kamera.position, ende = performance.now() + budget, hoch = Math.max(0, c.y - this.welt.bodenHoehe);
    for (const [m, g, r, bau] of [[this.weit, WEIT, this.sicht, (i, j) => this.weitBauen(i, j)], [this.nah, NAH, hoch < this.weite ? this.weite : 0, (i, j) => this.nahBauen(i, j)]]) {
      const l = []; if (r) for (let i = Math.floor((c.x - r) / g); i <= Math.floor((c.x + r) / g); i++) for (let j = Math.floor((c.z - r) / g); j <= Math.floor((c.z + r) / g); j++) { const d = Math.hypot(Math.max(i * g - c.x, 0, c.x - (i + 1) * g), Math.max(j * g - c.z, 0, c.z - (j + 1) * g)); if (d < r && !m.has(key(i, j))) l.push([d, i, j]); }
      l.sort((a, b) => a[0] - b[0]); for (const [, i, j] of l) { m.set(key(i, j), bau(i, j)); if (performance.now() > ende) break; } if (m === this.weit) this.offen = l.length;
      for (const [k, t] of m) { const d = Math.hypot(Math.max(Math.abs(t.mx - c.x) - g / 2, 0), Math.max(Math.abs(t.mz - c.z) - g / 2, 0)); if (d > r + g * 1.5) this.weg(m, k); else for (const n of t.netze) n.visible = d < r + g * 0.3; }
    }
    if (this.nr === blick.nr) return; this.nr = blick.nr; // Prellböcke
    if (!this.boecke) { this.boecke = new THREE.InstancedMesh(bock ??= prellbock(), stoff, 200); this.boecke.frustumCulled = false; this.boecke.castShadow = this.boecke.receiveShadow = true; this.boecke.layers.set(1); this.gruppe.add(this.boecke); this.enden = new Map(); for (const k of this.G.knoten) if (k.ende === 1) { const q = key(Math.floor(k.x / WEIT), Math.floor(k.z / WEIT)); let l = this.enden.get(q); if (!l) this.enden.set(q, l = []); l.push(k); } }
    let n = 0; const o = new THREE.Object3D(); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const k of this.enden.get(key(Math.floor(c.x / WEIT) + i, Math.floor(c.z / WEIT) + j)) ?? []) if (n < 200 && Math.hypot(k.x - c.x, k.z - c.z) < 380) { const [x, z] = this.G.raus(k.arme[0]), sp = this.G.kanten[k.arme[0][0]].spur; o.position.set(k.x - U.x, k.y - 0.06, k.z - U.z); o.rotation.y = -Math.atan2(-z, -x); o.scale.set(1, 1, sp / 1.12); o.updateMatrix(); o.matrix.toArray(this.boecke.instanceMatrix.array, n++ * 16); }
    this.boecke.count = n; this.boecke.visible = n > 0; this.boecke.instanceMatrix.needsUpdate = true;
  }
}
const GRAU = lin('#a8a49b');
