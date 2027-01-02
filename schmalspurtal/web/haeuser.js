// Dörfer und Städte: Häuser stehen dort, wo in Wirklichkeit Siedlung oder Industrie ist. Zur Ortsmitte hin werden sie höher und dichter.
import * as THREE from 'three';
import { Form, klemme } from './form.js';
import { stoff, stoffFlotte, klotzStoff, vertreten } from './stoffe.js';
import { haus, laterne, scheibe } from './bauten.js';
import { altbau, platte, umgebinde } from './stadt.js';
import { DECKE } from './erde.js';
import { U } from './ursprung.js';
import { zahlen } from './land.js';

const SOCKEL = '#8d877c';
/** Jedes Gebäude der Karte als Rechteck: Ort, Länge, Breite, Drehung, Art und Geschosse; nach Feldern von 100 m sortiert. */
export class Gebaeude {
  constructor(land) {
    const D = land.haeuser, k = new Int32Array(D.buffer.slice(D.byteOffset, D.byteOffset + 28)), n = this.zahl = k[0], o = [28]; for (let i = 1; i < 7; i++) o.push(o.at(-1) + k[i]);
    const X = zahlen(D, o[0], o[1], new Int32Array(n), true), Z = zahlen(D, o[1], o[2], new Int32Array(n), true), L = zahlen(D, o[2], o[3], new Uint16Array(n)), B = zahlen(D, o[3], o[4], new Uint16Array(n)); this.X = X; this.Z = Z; this.L = L; this.B = B; this.dreh = D.subarray(o[4], o[5]); this.was = D.subarray(o[5], o[6]);
    // Anfang und Ende je Feld
    const h = land.hoehen; this.i0 = Math.floor(h.x0 / 100) - 1; this.j0 = Math.floor(h.z0 / 100) - 1; this.nx = Math.ceil(h.b * h.s / 100) + 3; this.felder = new Map(); let alt = -1, von = 0; for (let i = 0; i <= n; i++) { const f = i < n ? (Math.floor(Z[i] / 200) - this.j0) * this.nx + Math.floor(X[i] / 200) - this.i0 : -2; if (f !== alt) { if (alt !== -1) { const l = this.felder.get(alt); if (l) l.push(von, i); else this.felder.set(alt, [von, i]); } alt = f; von = i; } }
  }
  /** Ruft f(i) für jedes Gebäude im Feld auf. */
  im(i, j, f) { const l = this.felder.get((j - this.j0) * this.nx + i - this.i0); if (l) for (let q = 0; q < l.length; q += 2) for (let k = l[q]; k < l[q + 1]; k++) f(k); }
  /** Steht dort ein Haus oder ist eines näher als r? */
  nah(x, z, r) { const i = Math.floor(x / 100), j = Math.floor(z / 100); let da = false; for (let p = -1; p <= 1 && !da; p++) for (let q = -1; q <= 1 && !da; q++) this.im(i + p, j + q, k => { if (da) return; const dx = x - this.X[k] / 2, dz = z - this.Z[k] / 2, l = this.L[k] / 4 + r, b = this.B[k] / 4 + r; if (dx * dx + dz * dz > l * l + b * b) return; const w = this.dreh[k] / 64 * Math.PI, c = Math.cos(w), s = Math.sin(w); if (Math.abs(dx * c - dz * s) < l && Math.abs(dx * s + dz * c) < b) da = true; }); return da; }
}
/** Flacher Zweckbau mit Fensterbändern: Schulen, Märkte, Büros. */
function flachbau() {
  const f = new Form(), sx = 24, sz = 14, h = 7; f.mit('fels').box(0, -2.2, 0, sx + 0.1, 2.5, sz + 0.1, SOCKEL).mit('putz', true).box(0, 0.3, 0, sx, h - 0.3, sz, '#fff').mit('putz').box(0, h, 0, sx + 0.2, 0.35, sz + 0.2, '#b3aea3').mit('schotter').box(0, h + 0.3, 0, sx - 0.5, 0.06, sz - 0.5, '#8f8b82').mit('stahl').box(4, h + 0.45, 1, 3.2, 1.1, 2.4, '#8f9598').box(-6, h + 0.45, -2, 2.2, 0.8, 2.2, '#8f9598');
  for (const e of [0.95, 4.2]) for (const s of [-1, 1]) { const z = s * (sz / 2 + 0.01); for (let i = 0; i < 8; i++) { const x = -sx / 2 + (i + 0.5) * 3; if (!Form.fein) { const q = [[x - 1.2, e], [x + 1.2, e], [x + 1.2, e + 1.8], [x - 1.2, e + 1.8]].map(([u, v]) => [u, v, z + s * 0.02]); f.mit('fenster'); s > 0 ? f.viereck(...q, scheibe()) : f.viereck(q[1], q[0], q[3], q[2], scheibe()); } else f.mit('lack').box(x, e - 0.06, z, 2.55, 1.92, 0.05, '#dcdcd6').mit('fenster').box(x - 0.6, e, z + s * 0.03, 1.12, 1.8, 0.05, scheibe()).box(x + 0.6, e, z + s * 0.03, 1.12, 1.8, 0.05, scheibe()); } }
  return f;
}
/** Scheune oder Schuppen mit Tor. */
function scheune() { const f = new Form(), sx = 14, sz = 9, h = 4.2, dh = 3.4, L = sx / 2 + 0.3, n = Math.atan2(dh, sz / 2), T = Math.hypot(sz / 2, dh) + 0.4; f.mit('mauer').box(0, -1.6, 0, sx, 2.6, sz, '#9a7460').mit('holz', true).box(0, 1, 0, sx - 0.05, h - 1, sz - 0.05, '#fff'); for (const s of [-1, 1]) { const x = s * (sx / 2 - 0.02), a = [x, h, -sz / 2], b = [x, h, sz / 2], c = [x, h + dh, 0]; if (s > 0) f.viereck(a, c, b, b, '#fff'); else f.viereck(b, c, a, a, '#fff'); } f.mit('dach'); for (const s of [-1, 1]) f.koerper(new THREE.BoxGeometry(L * 2, 0.16, T), 0, h + dh - Math.sin(n) * T / 2 + 0.07, s * Math.cos(n) * T / 2, '#7a4434', s * n); f.mit('holz').box(1, 0, sz / 2 + 0.02, 3.4, 3.6, 0.08, '#4a3526').box(1, 0, -sz / 2 - 0.02, 3.4, 3.6, 0.08, '#4a3526'); return f; }
function garage() { const f = new Form(); f.mit('putz', true).box(0, -1, 0, 6, 3.5, 6, '#fff').mit('schotter').box(0, 2.5, 0, 6.2, 0.2, 6.2, '#8b887f').mit('lack').box(0, 0, 3.01, 2.6, 2.1, 0.04, '#9aa1a3').box(0, 0, -3.01, 2.6, 2.1, 0.04, '#9aa1a3'); return f; }
/** Mehrstöckiges Haus mit Fensterreihen; flach = ohne Giebeldach. */
function block(sx, sz, etagen, o = {}) {
  const f = new Form(), E = o.etage ?? 3.1, h = 0.8 + etagen * E, fein = Form.fein, F = o.dach ?? '#8f4632';
  f.mit('fels').box(0, -2.2, 0, sx + 0.2, 3.0, sz + 0.2, SOCKEL).mit('putz', true).box(0, 0.8, 0, sx, h - 0.8, sz, '#fff');
  if (o.flach) f.mit('putz').box(0, h, 0, sx + 0.3, 0.5, sz + 0.3, '#b9b4a8').mit('schotter').box(0, h + 0.46, 0, sx - 0.4, 0.06, sz - 0.4, '#8f8b82').mit('putz').box(sx * 0.2, h + 0.5, 0, 3, 1.6, 2.6, '#a8a398');
  else {
    const dh = sz * 0.42, L = sx / 2 + 0.35, n = Math.atan2(dh, sz / 2), T = Math.hypot(sz / 2, dh) + 0.5;
    f.mit('putz', true); for (const s of [-1, 1]) { const x = s * sx / 2, a = [x, h, -sz / 2], b = [x, h, sz / 2], c = [x, h + dh, 0]; if (s > 0) f.viereck(a, c, b, b, '#fff'); else f.viereck(b, c, a, a, '#fff'); }
    f.mit('dach'); for (const s of [-1, 1]) f.koerper(new THREE.BoxGeometry(L * 2, 0.18, T), 0, h + dh - Math.sin(n) * T / 2 + 0.08, s * Math.cos(n) * T / 2, F, s * n);
    if (fein) { f.mit('fels').box(0, h - 0.25, 0, sx + 0.5, 0.3, sz + 0.5, '#c9c2b2').mit('mauer'); for (const x of [-sx * 0.28, sx * 0.3]) f.box(x, h + dh * 0.6, sz * 0.1, 1.1, dh * 0.5 + 1.0, 0.7, '#9a5a44'); f.mit('dach'); for (const s of [-1, 1]) for (let i = 0; i < Math.floor(sx / 5); i++) { const x = -sx / 2 + (i + 0.5) * sx / Math.floor(sx / 5); f.mit('putz', true).box(x, h + dh * 0.22, s * sz * 0.3, 1.5, 1.7, 1.6, '#fff').mit('dach').box(x, h + dh * 0.22 + 1.7, s * sz * 0.3, 1.9, 0.14, 2.0, F).mit('fenster').box(x, h + dh * 0.22 + 0.4, s * (sz * 0.3 + 0.8), 0.9, 1.1, 0.06, scheibe()); } }
  }
  const zahl = Math.max(2, Math.round(sx / 2.6)), ab = sx / zahl, b = ab * (o.breit ?? 0.42);
  for (let e = 0; e < etagen; e++) for (const s of [-1, 1]) for (let i = 0; i < zahl; i++) {
    const x = -sx / 2 + ab * (i + 0.5), y = 0.8 + e * E + 0.85, z = s * (sz / 2 + 0.01);
    if (!e && s > 0 && i === zahl >> 1) { f.mit('holz').box(x, 0.8, z, 1.3, 2.3, 0.1, '#5a3a24'); continue; }
    if (fein) f.mit('lack').box(x, y - 0.1, z, b + 0.24, 1.75, 0.05, '#ece7da').mit('fenster').box(x, y, z + s * 0.03, b, 1.55, 0.05, scheibe());
    else { f.mit('fenster'); const q = [[x - b / 2, y], [x + b / 2, y], [x + b / 2, y + 1.55], [x - b / 2, y + 1.55]].map(([u, v]) => [u, v, z + s * 0.03]); s > 0 ? f.viereck(...q, scheibe()) : f.viereck(q[1], q[0], q[3], q[2], scheibe()); }
  }
  return f;
}
/** Wohnhaus für die Ferne: Kasten, Dach und wenige Scheiben. */
function einfach(sx, sz, h, dach) {
  const f = new Form(), dh = sz * 0.48, L = sx / 2 + 0.4, n = Math.atan2(dh, sz / 2), T = Math.hypot(sz / 2, dh) + 0.4;
  f.mit('putz', true).box(0, -1.4, 0, sx, h + 1.4, sz, '#fff');
  for (const s of [-1, 1]) { const x = s * sx / 2, a = [x, h, -sz / 2], b = [x, h, sz / 2], c = [x, h + dh, 0]; if (s > 0) f.viereck(a, c, b, b, '#fff'); else f.viereck(b, c, a, a, '#fff'); }
  f.mit('dach'); for (const s of [-1, 1]) f.koerper(new THREE.BoxGeometry(L * 2, 0.14, T), 0, h + dh - Math.sin(n) * T / 2 + 0.07, s * Math.cos(n) * T / 2, dach, s * n);
  f.mit('fenster'); for (const s of [-1, 1]) for (const x of [-sx * 0.3, 0, sx * 0.3]) { const z = s * (sz / 2 + 0.03), q = [[x - 0.45, 1], [x + 0.45, 1], [x + 0.45, 2.2], [x - 0.45, 2.2]].map(([u, v]) => [u, v, z]); s > 0 ? f.viereck(...q, scheibe()) : f.viereck(q[1], q[0], q[3], q[2], scheibe()); }
  return f;
}
const wohnhaus = (sx, sz, h, o) => fein => fein ? haus(sx, sz, h, { wand: '#fff', livree: true, ...o }).mit('fels').box(0, -1.8, 0, sx + 0.16, 1.4, sz + 0.16, SOCKEL) : einfach(sx, sz, h, o.dach);
function kirche() {
  const f = Form.fein ? haus(9, 15, 7, { wand: '#ebe4d2', dach: '#58606a', schornstein: false, steil: 0.6 }) : einfach(9, 15, 7, '#58606a'), z = -10;
  f.mit('fels').box(0, -2, z, 6.2, 2.6, 6.2, SOCKEL).box(0, -2, 0, 9.2, 2.2, 15.2, SOCKEL).mit('putz').box(0, 0.5, z, 6, 15, 6, '#ebe4d2').mit('fels').box(0, 15.4, z, 6.5, 0.3, 6.5, '#a9a296').mit('stahl').koerper(new THREE.ConeGeometry(4.5, 11, 4), 0, 21, z, '#55666a', 0, Math.PI / 4, 0).mit('messing').box(0, 26.4, z, 0.12, 1.7, 0.12, '#d8b25a').box(0, 27.2, z, 0.9, 0.12, 0.12, '#d8b25a');
  for (const [x, w, r] of [[0, -3.03, 0], [0, 3.03, 0], [3.03, 0, 1], [-3.03, 0, 1]]) { f.mit('lack').rohr(x, 12.6, z + w, 1.05, 0.1, '#f4f0e2', r ? 'x' : 'z', 1.05, 20).mit('fenster').box(x, 7.4, z + w, r ? 0.06 : 1.1, 2.6, r ? 1.1 : 0.06, scheibe()); }
  return f;
}
function halle(schlot) {
  const f = new Form(), h = 6.5; f.mit('fels').box(0, -2, 0, 30.3, 2.6, 15.3, SOCKEL).mit('stahl', true).box(0, 0.6, 0, 30, h, 15, '#fff').mit('stahl').box(0, h + 0.6, 0, 30.6, 0.3, 15.6, '#8b8f92').mit('schotter').box(0, h + 0.86, 0, 30.1, 0.06, 15.1, '#85868a');
  for (let i = 0; i < 4; i++) f.mit('stahl').koerper(new THREE.BoxGeometry(6.4, 0.16, 3.4), -11.2 + i * 7.4, h + 1.6, 0, '#7d868c', 0.5).mit('fenster').koerper(new THREE.BoxGeometry(6.2, 1.5, 0.08), -11.2 + i * 7.4, h + 1.6, -1.6, scheibe());
  for (const s of [-1, 1]) { f.mit('fenster').box(0, 4.4, s * 7.53, 27, 1.3, 0.06, scheibe()); if (s > 0) for (const x of [-9, 0, 9]) f.mit('lack').box(x, 0.6, 7.53, 4, 3.4, 0.08, '#8a9298'); }
  if (schlot) f.mit('mauer').rohr(18.5, 13, 0, 1.7, 30, '#a4604a', 'y', 1.1, Form.fein ? 18 : 8);
  return f;
}
// Art: Bauplan, Grundfläche als Radius
const ARTEN = {
  haus1: [wohnhaus(9.5, 7.6, 3.4, { dach: '#a5523a' }), 6.4], haus2: [wohnhaus(10.5, 8, 5.2, { dach: '#8f4632', laden: '#3f5c48' }), 7], haus3: [wohnhaus(8.6, 7.8, 3.6, { dach: '#5d5b5c', giebel: 'holz', giebelfarbe: '#7a5c40' }), 6.2], haus4: [wohnhaus(12, 7.4, 4.8, { dach: '#6b6a6c', fachwerk: true }), 7.4],
  stadt1: [fein => fein ? altbau(15, 11, 4, { dach: '#8f4632', laden: true, balkon: true }) : block(15, 11, 4), 9.8], stadt2: [fein => fein ? altbau(18, 11.5, 5, { dach: '#5d5b5c', bogen: true, erker: true, stein: '#c6b28c' }) : block(18, 11.5, 5, { dach: '#5d5b5c' }), 11], stadt3: [fein => fein ? altbau(13, 10, 3, { dach: '#7a4334', stein: '#d9d0bd' }) : block(13, 10, 3, { dach: '#7a4334' }), 8.5],
  platte: [fein => fein ? platte(38, 11, 6, { farben: ['#c98a3c', '#d9d4c4', '#7fa08a', '#d9d4c4', '#b9654a'] }) : block(38, 11, 6, { flach: true, breit: 0.5, etage: 2.8 }), 20], hoch: [fein => fein ? platte(32, 13, 11, { hoch: true, farben: ['#5f86a6', '#e0ddd2', '#5f86a6', '#d9b25a'], streifen: 3 }) : block(32, 13, 11, { flach: true, breit: 0.5, etage: 2.8 }), 18],
  umgebinde: [fein => fein ? umgebinde(12, 8, 4.8, { dach: '#5a5c60' }) : einfach(12, 8, 4.8, '#5a5c60').mit('holz').box(-2.4, 0, 0, 7.3, 2.5, 8.1, '#4a3426'), 7.6],
  flach: [() => flachbau(), 14], scheune: [() => scheune(), 8.5], garage: [() => garage(), 4.4],
  halle: [() => halle(false), 17], werk: [() => halle(true), 20], kirche: [() => kirche(), 11],
};
const PLATZ = { halle: 420, werk: 60, kirche: 60, platte: 420, flach: 420, scheune: 400, garage: 400, stadt1: 1500, stadt2: 1200, stadt3: 1200, hoch: 120, umgebinde: 900 };
// Ganz weit weg genügt ein Klotz mit Dach: [Form, Länge, Höhe bis zur Traufe, Breite]
const KLOTZ = { haus1: [0, 9.5, 3.4, 7.6], haus2: [0, 10.5, 5.2, 8], haus3: [1, 8.6, 3.6, 7.8], haus4: [1, 12, 4.8, 7.4], stadt1: [2, 15, 13.2, 11], stadt2: [3, 18, 16.3, 11.5], stadt3: [2, 13, 10.1, 10], hoch: [4, 32, 31.6, 13], umgebinde: [1, 12, 4.8, 8], platte: [4, 38, 17.6, 11], halle: [5, 30, 7.4, 15], werk: [5, 30, 7.4, 15], kirche: [1, 9, 8, 15], flach: [4, 24, 7, 14], scheune: [0, 14, 4.2, 9], garage: [4, 6, 2.5, 6] }, KLOTZWEIT = 650;
function klotz(dach, dh) {
  const f = new Form(), a = 0.5, V = (x, y, z) => [x, y, z]; f.mit('putz', true); for (const s of [-1, 1]) { f.viereck(V(-a * s, -0.3, a * s), V(a * s, -0.3, a * s), V(a * s, 1, a * s), V(-a * s, 1, a * s), '#fff').viereck(V(a * s, -0.3, a * s), V(a * s, -0.3, -a * s), V(a * s, 1, -a * s), V(a * s, 1, a * s), '#fff'); if (dh) { const A = V(a * s, 1, a * s), B = V(a * s, 1, -a * s); f.viereck(A, B, V(a * s, 1 + dh, 0), V(a * s, 1 + dh, 0), '#fff'); } }
  f.mit(dh ? 'dach' : 'schotter'); if (!dh) f.viereck(V(-a, 1, a), V(a, 1, a), V(a, 1, -a), V(-a, 1, -a), dach); else for (const s of [-1, 1]) f.viereck(V(-0.53 * s, 0.97, 0.55 * s), V(0.53 * s, 0.97, 0.55 * s), V(0.53 * s, 1 + dh, 0), V(-0.53 * s, 1 + dh, 0), dach);
  return f.geometrie();
}
const WAND = ['#e9dfc6', '#dcc49a', '#cfd8d6', '#ead2b6', '#dcbfae', '#e8e4d8', '#d9cfa8', '#c9d2c0', '#e6d9d0', '#d8b48f'].map(c => new THREE.Color(c)), WERK = ['#b9c0c4', '#9aa7b0', '#c4bfb2', '#8fa3a8'].map(c => new THREE.Color(c));
let formen = null;

export class Haeuser {
  constructor(gruppe, welt) {
    this.welt = welt; this.felder = new Set(); this.weite = 1300; this.nah = 130; this.nr = -1; this.netze = {};
    formen ??= Object.fromEntries(Object.entries(ARTEN).map(([n, [f]]) => [n, [true, false].map(fein => { Form.fein = fein; const g = f(fein).geometrie(); Form.fein = true; return g; })]));
    for (const n in ARTEN) this.netze[n] = formen[n].map((g, i) => {
      const Z = i ? PLATZ[n] ?? 1500 : 120, m = new THREE.InstancedMesh(g.clone(), stoffFlotte, Z); m.count = 0; m.frustumCulled = false; m.castShadow = m.receiveShadow = true;
      m.livree = new THREE.InstancedBufferAttribute(new Float32Array(Z * 3), 3); m.geometry.setAttribute('livree', m.livree); gruppe.add(m); return m;
    });
    for (const n in ARTEN) { const [nah] = this.netze[n], g = formen[n][1].clone(); g.setAttribute('livree', nah.livree); gruppe.add(vertreten(nah, g)); }
    this.kloetze = [['#9b4c37', 0.85], ['#646365', 0.85], ['#8f4632', 0.35], ['#5d5b5c', 0.3], ['#b9b4a8', 0], ['#80888d', 0]].map(([d, h], i) => { const Z = i < 2 ? 7000 : i < 4 ? 5000 : 2500, m = new THREE.InstancedMesh(klotz(d, h), klotzStoff, Z); m.count = 0; m.frustumCulled = false; m.receiveShadow = false; m.livree = new THREE.InstancedBufferAttribute(new Float32Array(Z * 3), 3); m.geometry.setAttribute('livree', m.livree); gruppe.add(m); return m; });
    const L = new Form(); laterne(L, 0, 0, 3.6); this.laternen = new THREE.InstancedMesh(L.geometrie(), stoff, 300); this.laternen.count = 0; this.laternen.frustumCulled = false; this.laternen.layers.set(1); gruppe.add(this.laternen);
    this.daten = new Gebaeude(welt.land);
    // Orte nach Gebieten, um die Nähe zur Ortsmitte schnell zu finden
    this.orte = new Map(); for (const o of welt.land.orte) { o.r = klemme(85 * Math.sqrt(o.ew / 1000), 50, 2300) * (o.art === 3 ? 0.4 : 1); for (let j = Math.floor((o.z - o.r) / 1000); j <= Math.floor((o.z + o.r) / 1000); j++) for (let i = Math.floor((o.x - o.r) / 1000); i <= Math.floor((o.x + o.r) / 1000); i++) { const k = i * 10007 + j; let l = this.orte.get(k); if (!l) this.orte.set(k, l = []); l.push(o); } }
  }
  /** Wie nah man der Mitte einer Stadt ist, 0 bis 1. */
  mitte(x, z) { let m = 0; for (const o of this.orte.get(Math.floor(x / 1000) * 10007 + Math.floor(z / 1000)) ?? []) m = Math.max(m, 1 - Math.hypot(o.x - x, o.z - z) / o.r); return m; }
  /** Bauform, Maße und Zahl der Abschnitte eines echten Gebäudes. */
  form(k, x, z) {
    const D = this.daten, E = this.welt.erde, l = D.L[k] / 2, b = D.B[k] / 2, f = l * b, t = D.was[k] & 7; let g = D.was[k] >> 3; const v = E.wurf(D.X[k], D.Z[k], 44), m = this.mitte(x, z);
    if (t === 7 && f > 90) return ['kirche', 1, 0];
    if (t === 5 || f < 48 && !g && t !== 1) return ['garage', 1, 2.6]; if (t === 6) return ['scheune', Math.max(1, Math.round(l / 18)), 3.6 + v * 1.6];
    if (t === 4 || f > 1100 && (!g || g < 3) && t !== 2) return ['halle', Math.max(1, Math.round(l / 42)), klemme(4.5 + Math.sqrt(f) * 0.07, 5, 13)];
    if (t === 3 || f > 560 && b > 13.5 && t !== 2) return ['flach', Math.max(1, Math.round(l / 30)), (g || (f > 900 ? 2 : 1 + Math.round(v + m))) * 3.5];
    if (!g) g = t === 1 || f < 105 && m < 0.3 ? 1 + (v > 0.55 ? 1 : 0) : f < 170 && m < 0.22 ? 2 : m > 0.55 ? 4 + (v > 0.5 ? 1 : 0) : m > 0.22 ? 3 + (v > 0.6 ? 1 : 0) : l > 26 && b < 15 && f > 300 ? 3 : 2;
    if (g >= 3 || f > 260 && m > 0.15) { if (g >= 9 && f > 150) return ['hoch', Math.max(1, Math.round(l / 36)), g * 2.85]; if (l > 32 && b < 16 && (g > 4 || m < 0.45)) return ['platte', Math.max(1, Math.round(l / 44)), g * 2.85]; return [g < 4 && v < 0.75 ? 'stadt3' : v < 0.55 ? 'stadt1' : 'stadt2', Math.max(1, Math.round(l / 17)), g * 3.2]; }
    if (x > 62000 && z > -24000 && v > 0.45 && f < 260) return ['umgebinde', Math.max(1, Math.round(l / 15)), g > 1 ? 5.1 : 4.3]; // Oberlausitz
    return [['haus1', 'haus2', 'haus3', 'haus1', 'haus4'][Math.floor(v * 4.99)], Math.max(1, Math.round(l / 12.5)), g > 1 ? 5.3 : 3.5];
  }
  saeen(f) {
    if (f.haus) return; const W = this.welt, E = W.erde, D = this.daten, hoch = (x, z) => f.fern ? E.grund(x, z) : W.hoehe(x, z), l = f.haus = [], o = this.o ??= new THREE.Object3D();
    D.im(f.i, f.j, k => {
      const x = D.X[k] / 2, z = D.Z[k] / 2, L = D.L[k] / 2, B = D.B[k] / 2; if (W.gleise?.nah(x, z, Math.min(B / 2, 6)) || W.gleisbild?.bebaut(x, z, 0.5, true)) return; const [art, n, h] = this.form(k, x, z), [, a, ho, b] = KLOTZ[art], w = D.dreh[k] / 64 * Math.PI, c = Math.cos(w), s = Math.sin(w), farbe = Math.floor(E.wurf(D.X[k], D.Z[k], 46) * 10);
      // Mehrere gleiche Abschnitte nebeneinander, damit Fenster und Giebel nicht in die Breite gezogen werden
      for (let q = 0; q < n; q++) {
        const u = (q + 0.5) / n * L - L / 2, px = x + c * u, pz = z - s * u, H = [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([p, r]) => hoch(px + c * p * L / n / 2.3 + s * r * B / 2.3, pz - s * p * L / n / 2.3 + c * r * B / 2.3)), lo = Math.min(...H), hi = Math.max(...H), y = lo + Math.min(1.1, (hi - lo) * 0.5) + 0.05; let sx = L / n / a, sz = B / b, sy = klemme(h / ho, 0.5, 2.1), dreh = w;
        if (art === 'kirche') { const g = klemme(Math.sqrt(L * B / (a * b)), 0.75, 2); sx = sy = sz = g; dreh = w + Math.PI / 2; } o.position.set(px, y, pz); o.rotation.y = dreh; o.scale.set(sx, sy, sz); o.updateMatrix(); l.push({ art, x: px, z: pz, y, w: dreh, r: Math.hypot(L / n, B) / 2, f: farbe, m: o.matrix.toArray() });
      }
    });
    f.lampen = f.fern ? [] : W.strassen?.lampen(f) ?? []; if (l.length || f.lampen.length) { this.felder.add(f); this.nr = -1; }
  }
  /** Orte in der Ferne: nur Häuser auf dem groben Gelände, ohne Pflanzen; nahe Felder ersetzen sie später genau. */
  ferne(p, budget) {
    const o = this.fernOrt ??= { x: 1e9, z: 0, weite: 0 }, F = this.fern ??= new Map(), ende = performance.now() + budget, S = (i, j) => (i + 5000) * 16384 + j + 5000;
    if (Math.hypot(p.x - o.x, p.z - o.z) > 60 || Math.abs(this.weite - o.weite) > 60) {
      o.x = p.x; o.z = p.z; o.weite = this.weite; const R = this.weite, l = this.fernListe = [];
      for (let i = Math.floor((p.x - R) / 100); i <= Math.floor((p.x + R) / 100); i++) for (let j = Math.floor((p.z - R) / 100); j <= Math.floor((p.z + R) / 100); j++) { const d = Math.hypot(i * 100 + 50 - p.x, j * 100 + 50 - p.z); if (d < R + 70 && !F.has(S(i, j))) l.push([d, i, j]); }
      l.sort((a, b) => b[0] - a[0]); for (const [k, f] of F) if (Math.hypot(f.i * 100 + 50 - p.x, f.j * 100 + 50 - p.z) > R + 500) { this.weg(f); F.delete(k); }
    }
    while (this.fernListe.length) { const [, i, j] = this.fernListe.pop(), f = { i, j, fern: true, haus: null }; F.set(S(i, j), f); this.saeen(f); if (performance.now() > ende) break; } return this.fernListe.length;
  }
  lampen(x, z, r) { const l = []; for (const f of this.felder) if (Math.hypot(f.i * 100 + 50 - x, f.j * 100 + 50 - z) < r + 71) for (const p of f.lampen) if ((p.x - x) ** 2 + (p.z - z) ** 2 < r * r) l.push(p); return l; }
  weg(f) { this.felder.delete(f); f.haus = null; }
  steht(f, x, z, r) { return this.daten.nah(x, z, r - 1.5); }
  /** Steht das Haus zwischen Kamera und Blickpunkt? Dann wird es ausgelassen, sonst sähe man nur eine Wand. */
  verdeckt(h, p, o) {
    const [, a, H, b] = KLOTZ[h.art], M = h.m, sx = Math.hypot(M[0], M[2]), sz = Math.hypot(M[8], M[10]), c = M[0] / sx, s = M[2] / sx, c2 = M[8] / sz, s2 = M[10] / sz, ort = q => { const x = q.x - h.x, z = q.z - h.z; return [x * c + z * s, q.y - h.y, x * c2 + z * s2]; }, A = ort(p), B = ort(o), G = [[-a * sx / 2 - 2, a * sx / 2 + 2], [-3, H * M[5] + 3.5], [-b * sz / 2 - 2, b * sz / 2 + 2]]; let t0 = 0, t1 = 0.96;
    for (let i = 0; i < 3; i++) { const d = B[i] - A[i]; if (Math.abs(d) < 1e-6) { if (A[i] < G[i][0] || A[i] > G[i][1]) return false; continue; } let u = (G[i][0] - A[i]) / d, v = (G[i][1] - A[i]) / d; if (u > v) [u, v] = [v, u]; t0 = Math.max(t0, u); t1 = Math.min(t1, v); if (t0 > t1) return false; } return true;
  }
  aktuell(blick, ziel) {
    if (this.nr === blick.nr) return; this.nr = blick.nr; const p = blick.p, z = {}; for (const n in ARTEN) z[n] = [0, 0]; const zk = this.kloetze.map(() => 0);
    const o = { x: ziel.x, y: (ziel.y ?? 0) + 2.2, z: ziel.z }, oD = Math.min(260, Math.hypot(o.x - p.x, o.z - p.z) + 30), F = [], genau = new Set(); for (const f of this.felder) if (!f.fern) genau.add(f.i * 65536 + f.j); for (const f of this.felder) { if (f.fern && genau.has(f.i * 65536 + f.j)) continue; const d = Math.hypot(f.i * 100 + 50 - p.x, f.j * 100 + 50 - p.z); if (d < this.weite + 71 && (d < 110 || blick.sieht(f.i * 100 + 50, (f.haus[0]?.y ?? f.lampen[0]?.y ?? 0) + 5, f.j * 100 + 50, 82))) F.push([d, f]); } F.sort((a, b) => a[0] - b[0]);
    for (const [, f] of F) for (const h of f.haus) {
      const d = Math.hypot(h.x - p.x, h.y - p.y, h.z - p.z); if (d > this.weite || (d > 60 && !blick.sieht(h.x, h.y + 6, h.z, h.r + 8))) continue;
      if (d < oD && this.verdeckt(h, p, o)) continue;
      if (d > KLOTZWEIT) { const [q, a, b, c] = KLOTZ[h.art], m = this.kloetze[q], k = zk[q]; if (k >= m.instanceMatrix.count) continue; zk[q]++; const A = m.instanceMatrix.array, M = h.m, o = k * 16; for (let e = 0; e < 3; e++) { A[o + e] = M[e] * a; A[o + 4 + e] = M[4 + e] * b; A[o + 8 + e] = M[8 + e] * c; } A[o + 12] = M[12] - U.x; A[o + 13] = M[13]; A[o + 14] = M[14] - U.z; A[o + 15] = 1; const f = q === 5 ? WERK[h.f % 4] : WAND[h.f]; m.livree.setXYZ(k, f.r, f.g, f.b); continue; }
      const i = d < this.nah && z[h.art][0] < 120 ? 0 : 1, m = this.netze[h.art][i], k = z[h.art][i]; if (k >= m.instanceMatrix.count) continue; z[h.art][i]++;
      m.instanceMatrix.array.set(h.m, k * 16); m.instanceMatrix.array[k * 16 + 12] -= U.x; m.instanceMatrix.array[k * 16 + 14] -= U.z; const c = h.art === 'halle' || h.art === 'werk' ? WERK[h.f % 4] : WAND[h.f]; m.livree.setXYZ(k, c.r, c.g, c.b);
    }
    let k = 0; const A = this.laternen.instanceMatrix.array; for (const [d, f] of F) if (d < 250) for (const q of f.lampen) if (k < 300 && Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z) < 170) { A.fill(0, k * 16, k * 16 + 16); A[k * 16] = A[k * 16 + 5] = A[k * 16 + 10] = A[k * 16 + 15] = 1; A[k * 16 + 12] = q.x - U.x; A[k * 16 + 13] = q.y - 3.75; A[k * 16 + 14] = q.z - U.z; k++; }
    this.laternen.count = k; this.laternen.visible = k > 0; this.laternen.instanceMatrix.needsUpdate = true;
    this.kloetze.forEach((m, i) => { m.count = zk[i]; m.visible = m.count > 0; for (const a of [m.instanceMatrix, m.livree]) { a.clearUpdateRanges(); a.addUpdateRange(0, m.count * a.itemSize); a.needsUpdate = true; } });
    for (const n in ARTEN) this.netze[n].forEach((m, i) => { m.count = z[n][i]; m.visible = m.count > 0; for (const a of [m.instanceMatrix, m.livree]) { a.clearUpdateRanges(); a.addUpdateRange(0, m.count * a.itemSize); a.needsUpdate = true; } });
  }
}

