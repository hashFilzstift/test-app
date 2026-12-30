// Fahrzeuge. Jede Bauart gibt es einmal als Geometrie; die „Flotte“ zeichnet alle Züge gebündelt.
import * as THREE from 'three';
import { Form } from './form.js';
import { stoffFlotte, vertreten } from './stoffe.js';
import { WAGEN, FARBEN } from './zug.js';

const SCHWARZ = '#1b1e21', ROT = '#a3231b', MESSING = '#d9b45c', EISEN = '#3a3d40', BLANK = '#b9bcbe', W = '#ffffff', CREME = '#eee6cf', HOLZ = '#7d5a3a';
const ZUGLICHT = new THREE.Color().setRGB(0.0025, 0.07, 0.085); // brennt nachts immer
const kreis = (x, y, r, n = 18) => Array.from({ length: n }, (_, i) => [x + Math.cos(i / n * 6.2832) * r, y + Math.sin(i / n * 6.2832) * r]);
const eck = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
/** Hohes Stirnfenster neben dem Kessel, oben gerundet. */
const FRONT = (s, r = 0) => [[0.655 - r, 1.98 - r], [0.9 + r, 1.98 - r], [0.9 + r, 2.66], [0.86 + r * 0.7, 2.75 + r * 0.7], [0.7, 2.79 + r], [0.655 - r, 2.72 + r]].map(([z, y]) => [z * s, y]);
const wand = (f, umriss, loecher, dicke, x, c) => f.platte(umriss, loecher, dicke, x, 0, 0, c, Math.PI / 2); // Platte quer zur Fahrtrichtung, Umriss in (−z, y)

function puffer(f, x) {
  const s = Math.sign(x);
  f.mit('lack').rund(x, 0.6, 0, 0.12, 0.56, 1.95, ROT, 0.02).mit('guss');
  f.nieten([x + s * 0.065, 0.68, -0.88], [x + s * 0.065, 0.68, 0.88], 12, '#8c1d16').nieten([x + s * 0.065, 1.08, -0.88], [x + s * 0.065, 1.08, 0.88], 12, '#8c1d16');
  f.rohr(x + s * 0.17, 0.9, 0, 0.1, 0.26, SCHWARZ, 'x', 0.1, 12).dreh(x + s * 0.3, 0.9, 0, [[0, 0.05], [0.12, 0.04], [0.22, 0], [0.22, -0.03], [0, -0.03]], EISEN, 20, 0, -s * Math.PI / 2);
  f.koerper(new THREE.TorusGeometry(0.07, 0.02, 6, 12), x + s * 0.14, 0.62, 0.22, EISEN, 0, Math.PI / 2).koerper(new THREE.TorusGeometry(0.07, 0.02, 6, 12), x + s * 0.15, 0.51, 0.22, EISEN);
}
function laterne(f, x, y, z, s) {
  f.mit('guss').rund(x, y, z, 0.17, 0.22, 0.18, SCHWARZ, 0.03).rohr(x, y + 0.26, z, 0.05, 0.09, SCHWARZ, 'y', 0.07, 10).rohr(x + s * 0.1, y + 0.11, z, 0.085, 0.05, MESSING, 'x', 0.095, 16);
  f.mit('licht').rohr(x + s * 0.12, y + 0.11, z, 0.07, 0.02, '#ffe9b8', 'x', 0.07, 16);
}

function dampflok() {
  const f = new Form('lack');
  // Rahmen und Pufferbohlen
  for (const s of [-1, 1]) { f.mit('lack').box(0, 0.42, s * 0.42, 5.9, 0.42, 0.07, ROT); f.mit('guss').nieten([-2.8, 0.78, s * 0.46], [2.8, 0.78, s * 0.46], 26, '#8c1d16', 0.02); }
  f.mit('lack').box(0.1, 0.82, 0, 5.8, 0.09, 1.9, SCHWARZ).mit('stahl').box(0.1, 0.88, 0, 5.8, 0.025, 1.92, '#6c6f70');
  puffer(f, 2.98); puffer(f, -2.98);
  // Kessel
  const K = 1.93;
  f.mit('lack').rohr(0.72, K, 0, 0.62, 3.1, SCHWARZ, 'x', 0.62, 36).rohr(2.47, K, 0, 0.68, 0.62, '#202326', 'x', 0.68, 36);
  f.mit('guss').dreh(2.78, K, 0, [[0.68, 0], [0.66, 0.035], [0.58, 0.05], [0.55, 0.05], [0.5, 0.1], [0.3, 0.15], [0, 0.17]], '#26292c', 36, 0, -Math.PI / 2);
  f.box(2.9, K - 0.42, 0.16, 0.05, 0.84, 0.05, EISEN).box(2.9, K + 0.2, 0.0, 0.05, 0.05, 1.05, EISEN).box(2.9, K - 0.26, 0.0, 0.05, 0.05, 1.05, EISEN);
  f.mit('stahl').koerper(new THREE.TorusGeometry(0.13, 0.016, 6, 20), 2.99, K, 0, BLANK, 0, Math.PI / 2).box(2.99, K - 0.12, 0, 0.02, 0.24, 0.02, BLANK).box(2.99, K - 0.01, 0, 0.02, 0.02, 0.24, BLANK);
  f.mit('messing'); for (const x of [-0.72, 0.15, 1.05, 2.12]) f.rohr(x, K, 0, 0.632, 0.05, MESSING, 'x', 0.632, 36);
  f.mit('guss'); for (let i = 0; i < 30; i++) { const w = i / 30 * 6.2832; for (const x of [2.2, 2.74]) f.koerper(new THREE.OctahedronGeometry(0.02, 1), x, K + Math.cos(w) * 0.685, Math.sin(w) * 0.685, '#2b2e31'); }
  f.mit('guss').rund(2.45, 0.86, 0, 0.62, 0.52, 0.95, SCHWARZ, 0.04).rund(0.3, 0.86, 0, 2.6, 0.52, 0.72, SCHWARZ, 0.03);
  // Schornstein, Dome, Ventile, Pfeife, Glocke
  f.mit('guss').dreh(2.45, 2.55, 0, [[0.34, 0], [0.24, 0.07], [0.19, 0.17], [0.185, 0.62], [0.2, 0.86], [0.27, 0.98], [0.275, 1.05], [0.2, 1.06], [0.16, 0.95], [0.15, 0.5]], '#212427', 24);
  f.mit('messing').dreh(2.45, 2.55, 0, [[0.215, 0.88], [0.282, 0.985], [0.29, 1.03], [0.27, 1.07], [0.21, 1.07]], MESSING, 24);
  f.mit('messing').dreh(0.6, 2.42, 0, [[0.42, 0], [0.34, 0.09], [0.31, 0.2], [0.305, 0.5], [0.27, 0.62], [0.17, 0.71], [0, 0.74]], MESSING, 28);
  f.mit('lack').dreh(1.52, 2.45, 0, [[0.36, 0], [0.28, 0.08], [0.255, 0.16], [0.25, 0.42], [0.2, 0.52], [0, 0.57]], SCHWARZ, 24);
  f.mit('messing'); for (const s of [-1, 1]) f.dreh(-0.32, 2.5, s * 0.1, [[0.06, 0], [0.045, 0.1], [0.05, 0.24], [0.075, 0.28], [0.075, 0.33], [0, 0.34]], MESSING, 12);
  f.dreh(-0.62, 2.5, 0.18, [[0.025, 0], [0.025, 0.14], [0.045, 0.16], [0.045, 0.31], [0, 0.34]], MESSING, 10).dreh(-0.02, 2.62, 0, [[0.15, 0], [0.13, 0.04], [0.09, 0.14], [0.05, 0.19], [0, 0.2]], MESSING, 16);
  // Leitungen und Handstangen
  for (const s of [-1, 1]) {
    f.mit('messing').leitung([[-0.82, 2.38, s * 0.5], [0.5, 2.38, s * 0.5], [1.7, 2.3, s * 0.56], [2.2, 2.1, s * 0.7], [2.4, 1.4, s * 0.72]], 0.022, '#c97b52', 6, 20);
    f.mit('stahl').leitung([[-0.8, 2.16, s * 0.68], [2.62, 2.16, s * 0.74]], 0.02, BLANK, 6, 4); f.mit('guss'); for (const x of [0, 1.1, 2.3]) f.box(x, 2.13, s * 0.66, 0.05, 0.05, 0.16, EISEN);
    f.leitung([[1.52, 2.5, s * 0.24], [1.5, 2.1, s * 0.66], [1.42, 1.2, s * 0.68], [1.42, 0.55, s * 0.5]], 0.024, EISEN, 6, 14);
  }
  // Wasserkästen mit Nieten
  for (const s of [-1, 1]) {
    const x0 = -0.78, x1 = 1.55, m = (x0 + x1) / 2, z = s * 0.79, a = s * 0.995;
    f.mit('lack', true).rund(m, 0.92, z, x1 - x0, 1.02, 0.4, W, 0.04);
    f.mit('messing').box(m, 1.02, a, x1 - x0 - 0.16, 0.018, 0.008, MESSING).box(m, 1.82, a, x1 - x0 - 0.16, 0.018, 0.008, MESSING).box(x0 + 0.08, 1.02, a, 0.018, 0.8, 0.008, MESSING).box(x1 - 0.08, 1.02, a, 0.018, 0.8, 0.008, MESSING).box(m, 1.33, a + s * 0.004, 0.62, 0.2, 0.012, MESSING).mit('lack').box(m, 1.35, a + s * 0.011, 0.57, 0.16, 0.004, '#5c1712');
    f.mit('guss').nieten([x0 + 0.03, 0.97, a], [x1 - 0.03, 0.97, a], 26, '#33383a', 0.016).nieten([x0 + 0.03, 1.9, a], [x1 - 0.03, 1.9, a], 26, '#33383a', 0.016).rohr(1.2, 1.97, z, 0.12, 0.06, SCHWARZ, 'y', 0.12, 14).box(-0.2, 0.9, z, 0.05, 0.05, 0.05, EISEN);
    // Zylinder, Kreuzkopfführung, Schieberkasten
    f.mit('lack').rohr(2.3, 0.62, s * 0.82, 0.235, 0.66, SCHWARZ, 'x', 0.235, 24).rund(2.3, 0.82, s * 0.8, 0.56, 0.24, 0.3, SCHWARZ, 0.03).mit('stahl').rohr(2.64, 0.62, s * 0.82, 0.25, 0.035, BLANK, 'x', 0.25, 24).rohr(1.96, 0.62, s * 0.82, 0.25, 0.035, BLANK, 'x', 0.25, 24).rohr(2.68, 0.62, s * 0.82, 0.07, 0.07, BLANK, 'x', 0.05, 12);
    f.box(1.55, 0.74, s * 0.82, 0.8, 0.04, 0.07, BLANK).box(1.55, 0.46, s * 0.82, 0.8, 0.04, 0.07, BLANK).mit('guss').box(1.16, 0.4, s * 0.78, 0.07, 0.52, 0.22, EISEN);
    // Sandrohr, Bremsklötze, Tritte
    f.mit('guss'); for (const x of [-1.96, -0.66, 0.66]) f.box(x, 0.3, s * 0.6, 0.07, 0.36, 0.1, EISEN);
    f.mit('stahl').box(-2.62, 0.22, s * 0.9, 0.42, 0.03, 0.2, '#6c6f70').box(-2.62, 0.55, s * 0.9, 0.42, 0.03, 0.2, '#6c6f70').mit('guss').box(-2.8, 0.22, s * 0.9, 0.03, 0.66, 0.04, EISEN).box(-2.44, 0.22, s * 0.9, 0.03, 0.66, 0.04, EISEN);
    laterne(f, 2.92, 1.18, s * 0.72, 1); laterne(f, -2.96, 1.18, s * 0.72, -1);
  }
  laterne(f, 2.62, 2.66, 0, 1);
  // Führerhaus mit Fenstern
  const x0 = -2.42, x1 = -0.84, U = [[-0.96, 0.9], [0.96, 0.9], [0.96, 2.86], [0.72, 3.03], [0.38, 3.13], [0, 3.17], [-0.38, 3.13], [-0.72, 3.03], [-0.96, 2.86]];
  f.mit('lack', true); wand(f, U, [FRONT(1), FRONT(-1), kreis(0, K, 0.6, 28)], 0.05, x1, W); wand(f, U, [eck(-0.72, 2.12, -0.12, 2.72), eck(0.12, 2.12, 0.72, 2.72)], 0.05, x0, W);
  for (const s of [-1, 1]) {
    f.mit('lack', true).platte([[x0, 0.9], [x1, 0.9], [x1, 2.88], [x0, 2.88]], [[[-1.98, 1.93], [-1.2, 1.93], [-1.2, 2.55], [-1.35, 2.68], [-1.83, 2.68], [-1.98, 2.55]]], 0.05, 0, 0, s * 0.96, W);
    f.mit('messing').box((x0 + x1) / 2, 1.02, s * 0.99, 1.36, 0.018, 0.008, MESSING).box((x0 + x1) / 2, 1.78, s * 0.99, 1.36, 0.018, 0.008, MESSING).box(x0 + 0.1, 1.02, s * 0.99, 0.018, 0.78, 0.008, MESSING).box(x1 - 0.1, 1.02, s * 0.99, 0.018, 0.78, 0.008, MESSING);
    f.platte(FRONT(s, 0.035), [FRONT(s)], 0.08, x1, 0, 0, MESSING, Math.PI / 2);
    f.mit('holz').box(-1.59, 1.9, s * 0.99, 0.84, 0.05, 0.12, HOLZ).mit('stahl').rohr(x0 - 0.06, 1.75, s * 0.98, 0.018, 1.5, BLANK, 'y', 0.018, 6).rohr(x1 + 0.1, 1.75, s * 1.03, 0.018, 1.1, BLANK, 'y', 0.018, 6);
  }
  // Dach
  const dach = [], dn = 12; for (let i = 0; i <= dn; i++) { const w = (i / dn - 0.5) * 1.5; dach.push([Math.sin(w) * 1.62, 1.62 + Math.cos(w) * 1.62 - 0.02]); }
  f.mit('lack').platte([...dach, ...dach.slice().reverse().map(([a, b]) => [a * 0.985, b - 0.05])], [], 2.05, (x0 + x1) / 2 - 0.02, 0, 0, '#2a2d30', Math.PI / 2).rund(-1.62, 3.2, 0, 0.72, 0.09, 0.62, '#2a2d30', 0.02);
  // Kohlenkasten
  f.mit('lack', true).rund(-2.68, 0.92, 0, 0.46, 0.98, 1.9, W, 0.03).mit('kohle').box(-2.68, 1.8, 0, 0.4, 0.14, 1.8, '#33353a').mit('messing').box(-2.915, 1.02, 0, 0.008, 0.018, 1.7, MESSING).box(-2.915, 1.78, 0, 0.008, 0.018, 1.7, MESSING);
  if (Form.fein) for (let i = 0; i < 70; i++) f.mit('kohle').koerper(new THREE.IcosahedronGeometry(0.05 + (i % 5) * 0.012, 0), -2.68 + (((i * 0.618) % 1) - 0.5) * 0.36, 1.95 + Math.cos((((i * 0.414) % 1) - 0.5) * 2.4) * 0.12, (((i * 0.414) % 1) - 0.5) * 1.72, ['#3a3c42', '#2c2e33', '#474a51'][i % 3], i, i * 2);
  // Einrichtung: Stehkessel, Feuertür, Armaturen, Regler, Steuerungsrad, Sitz
  f.mit('holz').box(-1.62, 0.9, 0, 1.5, 0.05, 1.84, HOLZ).mit('guss').rohr(-0.98, K, 0, 0.61, 0.34, '#24272a', 'x', 0.61, 28).rund(-1.02, 0.95, 0, 0.3, 0.9, 0.98, '#24272a', 0.04);
  f.mit('stahl').rund(-1.19, 1.28, 0, 0.05, 0.3, 0.4, '#6d6862', 0.02).box(-1.23, 1.4, 0.1, 0.05, 0.04, 0.2, BLANK);
  for (const [y, z, r] of [[2.34, 0.17, 0.09], [2.34, -0.1, 0.075], [2.2, -0.31, 0.06], [2.16, 0.38, 0.055]]) f.mit('messing').rohr(-1.18, y, z, r, 0.06, MESSING, 'x', r, 18).mit('lack').rohr(-1.215, y, z, r * 0.84, 0.01, '#f4f1e6', 'x', r * 0.84, 18).mit('guss').koerper(new THREE.BoxGeometry(0.006, r * 0.8, 0.006), -1.222, y + r * 0.18, z + r * 0.12, '#1b1b1b', 0.6);
  f.mit('messing').rohr(-1.2, 1.95, 0.26, 0.022, 0.42, '#e8efe8', 'y', 0.022, 8).rohr(-1.2, 1.95, -0.26, 0.022, 0.42, '#e8efe8', 'y', 0.022, 8);
  f.mit('stahl').koerper(new THREE.BoxGeometry(0.03, 0.62, 0.035), -1.24, 2.08, 0.02, '#b3261e', 0.95).mit('messing').leitung([[-1.16, 2.5, 0.2], [-1.2, 2.62, 0.3], [-1.1, 2.7, 0.55], [-0.95, 2.72, 0.7]], 0.016, '#c97b52', 6, 12).leitung([[-1.16, 2.4, -0.2], [-1.22, 2.6, -0.4], [-1.1, 2.66, -0.6], [-1.1, 1.5, -0.68], [-1.0, 1.0, -0.7]], 0.018, '#c97b52', 6, 16);
  f.mit('messing'); for (const z of [-0.18, 0, 0.18]) f.koerper(new THREE.TorusGeometry(0.045, 0.012, 6, 14), -1.24, 2.56, z, '#a3231b', 0, Math.PI / 2);
  f.mit('stahl').koerper(new THREE.TorusGeometry(0.17, 0.016, 6, 22), -1.42, 1.55, 0.72, BLANK, 0, Math.PI / 2).box(-1.42, 1.54, 0.72, 0.02, 0.02, 0.32, BLANK).rohr(-1.28, 1.55, 0.72, 0.03, 0.28, EISEN, 'x', 0.03, 8).rohr(-1.7, 1.2, -0.62, 0.02, 0.62, BLANK, 'y', 0.02, 6);
  f.mit('holz').rund(-1.95, 1.42, 0.68, 0.36, 0.06, 0.4, '#5a3a26', 0.02).mit('guss').rohr(-1.95, 1.18, 0.7, 0.03, 0.48, EISEN, 'y', 0.03, 6);
  return f.geometrie();
}

function diesellok() {
  const f = new Form('lack');
  for (const s of [-1, 1]) f.mit('lack').box(0, 0.4, s * 0.46, 5.9, 0.46, 0.08, '#33383c').mit('guss').box(0, 0.3, s * 0.56, 4.1, 0.16, 0.05, EISEN);
  f.mit('stahl').rund(0, 0.8, 0, 6, 0.14, 1.96, '#4a4f52', 0.02);
  puffer(f, 2.98); puffer(f, -2.98);
  // Vorbau
  f.mit('lack', true).rund(1.18, 0.94, 0, 3.3, 1.32, 1.34, W, 0.13).mit('lack').box(1.18, 1.5, 0, 3.32, 0.15, 1.352, CREME);
  f.mit('guss').rund(2.8, 1.06, 0, 0.1, 0.94, 0.98, SCHWARZ, 0.02); for (let i = 0; i < 12; i++) f.box(2.86, 1.12 + i * 0.07, 0, 0.02, 0.035, 0.86, '#50565a');
  f.mit('stahl').koerper(new THREE.TorusGeometry(0.44, 0.014, 5, 4), 2.87, 1.52, 0, BLANK, 0, Math.PI / 2);
  for (const s of [-1, 1]) {
    for (let k = 0; k < 4; k++) { const x = 0.05 + k * 0.74; f.mit('guss').box(x, 1.02, s * 0.672, 0.62, 0.42, 0.02, '#23272a'); for (let i = 0; i < 6; i++) f.koerper(new THREE.BoxGeometry(0.6, 0.05, 0.015), x, 1.07 + i * 0.066, s * 0.688, '#4a5054', s * 0.6); f.mit('stahl').rund(x, 1.8, s * 0.675, 0.12, 0.04, 0.05, BLANK, 0.01); }
    f.mit('stahl').leitung([[-0.42, 1.88, s * 0.86], [2.86, 1.88, s * 0.86], [2.93, 1.86, s * 0.86], [2.93, 0.95, s * 0.86]], 0.018, '#e2c23a', 6, 18); for (const x of [0.4, 1.4, 2.3]) f.rohr(x, 1.42, s * 0.86, 0.015, 0.94, '#e2c23a', 'y', 0.015, 6);
    laterne(f, 2.9, 1.98, s * 0.42, 1); laterne(f, -2.98, 1.14, s * 0.72, -1);
    f.mit('guss').box(2.6, 0.25, s * 0.93, 0.4, 0.03, 0.2, EISEN).box(-2.6, 0.25, s * 0.93, 0.4, 0.03, 0.2, EISEN); for (const x of [2.42, 2.78, -2.42, -2.78]) f.box(x, 0.25, s * 0.93, 0.03, 0.6, 0.04, EISEN);
  }
  f.mit('stahl').rohr(1.95, 2.5, 0.28, 0.09, 0.6, '#5b524b', 'y', 0.09, 14).rund(1.05, 2.26, 0, 0.7, 0.1, 0.7, '#3a3f42', 0.03).mit('messing').rohr(0.2, 2.36, -0.2, 0.035, 0.42, MESSING, 'x', 0.07, 12);
  // Führerhaus
  const x0 = -2.6, x1 = -0.52, U = [[-0.98, 0.94], [0.98, 0.94], [0.98, 2.82], [0.6, 2.95], [0, 3], [-0.6, 2.95], [-0.98, 2.82]];
  f.mit('lack', true); wand(f, U, [eck(-0.88, 2.02, -0.5, 2.7), eck(-0.4, 2.34, 0.4, 2.7), eck(0.5, 2.02, 0.88, 2.7)], 0.05, x1, W); wand(f, U, [eck(-0.86, 1.98, -0.1, 2.7), eck(0.1, 1.98, 0.86, 2.7)], 0.05, x0, W);
  for (const s of [-1, 1]) { f.mit('lack', true).platte(eck(x0, 0.94, x1, 2.84), [eck(-2.44, 1.98, -1.66, 2.68), eck(-1.48, 1.98, -0.68, 2.68)], 0.05, 0, 0, s * 0.98, W).mit('lack').box((x0 + x1) / 2, 1.5, s * 1.007, 2.1, 0.15, 0.006, CREME).mit('stahl').rohr(-1.57, 1.5, s * 1.03, 0.018, 0.8, BLANK, 'y', 0.018, 6).rohr(x1 + 0.05, 1.7, s * 1.0, 0.018, 1.2, BLANK, 'y', 0.018, 6); }
  f.mit('lack').platte([[-1.1, 2.8], [1.1, 2.8], [1.08, 2.88], [0.62, 3.03], [0, 3.08], [-0.62, 3.03], [-1.08, 2.88]], [], 2.4, (x0 + x1) / 2, 0, 0, CREME, Math.PI / 2);
  // Bedienpult und Sitz
  f.mit('holz').box(-1.56, 0.94, 0, 2, 0.04, 1.88, '#5c564e').mit('lack').rund(-0.86, 1.0, 0, 0.5, 0.92, 1.3, '#5e6a62', 0.04).mit('stahl').koerper(new THREE.BoxGeometry(0.42, 0.03, 1.24), -1.0, 1.97, 0, '#2e3336', 0, 0, 0.35);
  for (let i = 0; i < 5; i++) f.mit('messing').rohr(-1.0 + 0.012, 2.0, -0.44 + i * 0.22, 0.07, 0.02, BLANK, 'y', 0.07, 16).mit('lack').rohr(-1.0, 2.013, -0.44 + i * 0.22, 0.058, 0.012, '#f4f1e6', 'y', 0.058, 16);
  f.mit('stahl').koerper(new THREE.TorusGeometry(0.2, 0.02, 8, 24), -1.22, 1.86, 0.3, EISEN, 1.2, 0.4).rohr(-1.12, 2.08, -0.3, 0.015, 0.24, BLANK, 'y', 0.015, 6).mit('lack').koerper(new THREE.SphereGeometry(0.04, 10, 8), -1.12, 2.21, -0.3, '#b3261e');
  f.mit('holz').rund(-1.95, 1.42, 0.32, 0.42, 0.09, 0.46, '#3a2c24', 0.03).rund(-2.15, 1.5, 0.32, 0.08, 0.5, 0.44, '#3a2c24', 0.03).mit('guss').rohr(-1.95, 1.18, 0.32, 0.05, 0.48, EISEN, 'y', 0.05, 8);
  return f.geometrie();
}

function untergestell(f) {
  f.mit('stahl'); for (const s of [-1, 1]) f.box(0, 0.66, s * 0.56, 5.4, 0.2, 0.08, EISEN);
  for (const x of [-2.66, 2.66]) { const s = Math.sign(x); f.box(x, 0.64, 0, 0.1, 0.26, 1.72, EISEN).mit('guss').rohr(x + s * 0.12, 0.78, 0, 0.07, 0.2, SCHWARZ, 'x', 0.07, 10).dreh(x + s * 0.2, 0.78, 0, [[0, 0.04], [0.1, 0.03], [0.17, 0], [0, -0.02]], EISEN, 16, 0, -s * Math.PI / 2).mit('stahl'); }
  // Sprengwerk, Bremsgestänge und Luftbehälter
  for (const s of [-1, 1]) f.leitung([[-1.1, 0.66, s * 0.56], [-0.5, 0.36, s * 0.56], [0.5, 0.36, s * 0.56], [1.1, 0.66, s * 0.56]], 0.022, EISEN, 5, 12);
  f.mit('guss').rohr(0.25, 0.5, 0.2, 0.12, 0.8, SCHWARZ, 'x', 0.12, 14).rohr(0, 0.55, -0.2, 0.018, 2.6, EISEN, 'x', 0.018, 6).rohr(-0.35, 0.48, 0, 0.022, 1, EISEN, 'z', 0.022, 6);
}
function personenwagen() {
  const f = new Form(); untergestell(f);
  f.mit('holz').box(0, 0.86, 0, 5.5, 0.07, 1.84, HOLZ);
  // Wagenkasten aus senkrechten Brettern mit echten Fensteröffnungen
  const L = 2.15, F = [-1.72, -1.03, -0.345, 0.345, 1.03, 1.72];
  for (const s of [-1, 1]) {
    f.mit('holz', true).platte(eck(-L, 0.9, L, 2.72), F.map(x => eck(x - 0.25, 1.82, x + 0.25, 2.5)), 0.06, 0, 0, s * 0.9, W);
    f.mit('lack').box(0, 1.72, s * 0.935, 4.3, 0.05, 0.03, CREME).box(0, 2.56, s * 0.935, 4.3, 0.05, 0.03, CREME).box(0, 0.92, s * 0.935, 4.3, 0.06, 0.03, CREME).box(0, 1.24, s * 0.934, 1.7, 0.2, 0.012, CREME);
    for (const x of F) { f.mit('messing').box(x, 1.8, s * 0.94, 0.54, 0.03, 0.03, '#b98d4a').mit('lack'); for (const q of [-1, 1]) f.box(x + q * 0.26, 1.82, s * 0.935, 0.035, 0.68, 0.03, CREME); f.box(x, 2.49, s * 0.935, 0.55, 0.035, 0.03, CREME).mit('fenster').box(x, 1.82, s * 0.885, 0.5, 0.68, 0.012, ZUGLICHT); }
  }
  f.mit('holz', true); for (const x of [-L, L]) wand(f, [[-0.92, 0.9], [0.92, 0.9], [0.92, 2.72], [0.5, 2.86], [0, 2.9], [-0.5, 2.86], [-0.92, 2.72]], [eck(-0.24, 1.75, 0.24, 2.5)], 0.06, x, W);
  f.mit('lack'); for (const x of [-L, L]) { const s = Math.sign(x); f.box(x + s * 0.035, 0.93, -0.33, 0.02, 1.68, 0.05, CREME).box(x + s * 0.035, 0.93, 0.33, 0.02, 1.68, 0.05, CREME).mit('fenster').box(x, 1.75, 0, 0.02, 0.75, 0.48, ZUGLICHT).mit('messing').koerper(new THREE.SphereGeometry(0.03, 8, 6), x + s * 0.06, 1.6, 0.25, MESSING).mit('lack'); }
  // Bänke, von außen durch die Fenster zu sehen
  f.mit('holz'); for (let i = 0; i < 5; i++) for (const s of [-1, 1]) f.box(-1.6 + i * 0.8, 1.28, s * 0.5, 0.36, 0.05, 0.66, '#a67a4a').box(-1.44 + i * 0.8, 1.3, s * 0.5, 0.05, 0.62, 0.66, '#a67a4a');
  // Bühnen
  for (const x of [-2.68, 2.68]) { const s = Math.sign(x); f.mit('stahl'); for (const z of [-0.86, -0.36, 0.36, 0.86]) f.rohr(x, 1.36, z, 0.018, 0.94, SCHWARZ, 'y', 0.018, 6); for (const q of [-1, 1]) { f.box(x, 1.8, q * 0.61, 0.03, 0.04, 0.54, SCHWARZ).box(x, 1.3, q * 0.61, 0.02, 0.03, 0.5, SCHWARZ).rohr(x - s * 0.02, 1.8, q * 0.88, 0.022, 1.9, SCHWARZ, 'y', 0.022, 6).box(x - s * 0.22, 0.3, q * 0.95, 0.36, 0.03, 0.2, '#6c6f70').box(x - s * 0.22, 0.58, q * 0.95, 0.36, 0.03, 0.2, '#6c6f70').mit('guss').box(x - s * 0.04, 0.3, q * 0.95, 0.03, 0.58, 0.05, EISEN).box(x - s * 0.4, 0.3, q * 0.95, 0.03, 0.58, 0.05, EISEN).mit('stahl'); } f.koerper(new THREE.TorusGeometry(0.13, 0.014, 6, 16), x - s * 0.12, 1.92, -0.6, BLANK, Math.PI / 2).rohr(x - s * 0.12, 1.4, -0.6, 0.016, 1, EISEN, 'y', 0.016, 6); }
  const d = []; for (let i = 0; i <= 12; i++) { const w = (i / 12 - 0.5) * 1.3; d.push([Math.sin(w) * 1.72, 1.23 + Math.cos(w) * 1.72]); }
  f.mit('stahl').platte([...d, ...d.slice().reverse().map(([a, b]) => [a * 0.985, b - 0.055])], [], 5.6, 0, 0, 0, '#8d9294', Math.PI / 2);
  f.mit('guss'); for (const x of [-1.3, 0, 1.3]) f.dreh(x, 2.93, 0, [[0.09, 0], [0.08, 0.1], [0.14, 0.13], [0.12, 0.2], [0, 0.23]], '#4d5153', 12);
  return f.geometrie();
}
function rungenwagen() {
  const f = new Form(); untergestell(f);
  f.mit('holz').box(0, 0.86, 0, 5.4, 0.1, 1.86, '#94714c');
  f.mit('stahl').box(0, 0.86, 0.945, 5.4, 0.1, 0.03, EISEN).box(0, 0.86, -0.945, 5.4, 0.1, 0.03, EISEN);
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { const x = -2.3 + i * 1.533; f.mit('stahl').box(x, 0.94, s * 0.9, 0.09, 1.22, 0.07, EISEN).box(x, 0.72, s * 0.97, 0.16, 0.26, 0.05, '#4d5153').mit('guss').koerper(new THREE.TorusGeometry(0.035, 0.01, 5, 10), x, 2.1, s * 0.86, EISEN); }
  for (const x of [-2.66, 2.66]) f.mit('holz').box(x, 0.96, 0, 0.06, 0.3, 1.8, '#94714c').mit('stahl').box(x, 1.24, 0, 0.08, 0.03, 1.82, EISEN);
  return f.geometrie();
}
function lore() {
  const f = new Form(); untergestell(f);
  const c = '#6f7a80', q = (s, a, b) => [[-2.35, a[1], s * a[0]], [2.35, a[1], s * a[0]], [2.35, b[1], s * b[0]], [-2.35, b[1], s * b[0]]];
  f.mit('stahl');
  for (const s of [-1, 1]) { const A = [0.42, 0.95], B = [0.94, 1.45], C = [0.94, 2.02]; for (const [a, b] of [[A, B], [B, C]]) { const v = q(s, a, b); f.viereck(...(s > 0 ? v : [v[1], v[0], v[3], v[2]]), c); const i = v.map(p => [p[0], p[1], p[2] - s * 0.05]); f.viereck(...(s > 0 ? [i[1], i[0], i[3], i[2]] : i), '#4f585c'); } f.box(0, 2.0, s * 0.94, 4.8, 0.07, 0.1, c); for (let i = 0; i < 5; i++) f.box(-2.1 + i * 1.05, 1.45, s * 0.97, 0.08, 0.56, 0.05, '#5d676c'); f.mit('guss').nieten([-2.3, 1.5, s * 0.955], [2.3, 1.5, s * 0.955], 34, '#5d676c', 0.018).mit('stahl'); }
  f.box(0, 0.88, 0, 4.7, 0.08, 0.9, c); for (const x of [-2.35, 2.35]) wand(f, [[-0.42, 0.92], [0.42, 0.92], [0.94, 1.45], [0.94, 2.04], [-0.94, 2.04], [-0.94, 1.45]], [], 0.06, x, c);
  for (const x of [-2.35, 2.35]) for (const z of [-0.45, 0.45]) f.box(x + Math.sign(x) * 0.05, 0.98, z, 0.06, 1.04, 0.08, '#5d676c');
  return f.geometrie();
}
function drehgestell() {
  const f = new Form('stahl');
  if (!Form.fein) { for (const s of [-1, 1]) f.box(0, 0.3, s * 0.7, 1.6, 0.24, 0.1, EISEN); return f.geometrie(); }
  for (const s of [-1, 1]) {
    f.platte([[-0.78, 0.44], [-0.6, 0.56], [0.6, 0.56], [0.78, 0.44], [0.78, 0.3], [0.52, 0.3], [0.4, 0.4], [-0.4, 0.4], [-0.52, 0.3], [-0.78, 0.3]], [], 0.06, 0, 0, s * 0.68, EISEN);
    for (const x of [-0.6, 0.6]) f.mit('guss').rund(x, 0.24, s * 0.73, 0.2, 0.24, 0.12, '#2c3033', 0.03).rohr(x, 0.35, s * 0.8, 0.06, 0.03, BLANK, 'z', 0.06, 10).mit('stahl');
    for (let i = 0; i < 4; i++) f.box(0, 0.29 + i * 0.032, s * 0.72, 0.36 + i * 0.13, 0.026, 0.08, '#4a4640');
  }
  f.box(0, 0.42, 0, 0.3, 0.16, 1.36, EISEN).mit('guss'); for (const x of [-0.95, 0.95]) for (const s of [-1, 1]) f.box(x, 0.24, s * 0.52, 0.06, 0.26, 0.1, EISEN);
  return f.geometrie();
}
function radsatz(r, speichen, farbe, gewicht) {
  const f = new Form();
  if (!Form.fein) { for (const s of [-1, 1]) f.mit('stahl').koerper(new THREE.CylinderGeometry(r, r, 0.1, 10, 1, true), 0, 0, s * 0.56, '#8b8d8e', Math.PI / 2).mit('lack').koerper(new THREE.CircleGeometry(r, 10), 0, 0, s * 0.6, farbe, 0, s > 0 ? 0 : Math.PI); return f.geometrie(); }
  for (const s of [-1, 1]) {
    const z = s * 0.545;
    f.mit('stahl').koerper(new THREE.LatheGeometry([[r - 0.085, -0.055], [r, -0.055], [r + 0.0, 0.03], [r + 0.045, 0.045], [r + 0.045, 0.07], [r - 0.085, 0.07], [r - 0.085, -0.055]].map(q => new THREE.Vector2(...q)), Form.fein ? 26 : 10), 0, 0, z, '#8b8d8e', s > 0 ? -Math.PI / 2 : Math.PI / 2);
    f.mit('lack').koerper(new THREE.TorusGeometry(r - 0.1, 0.03, Form.fein ? 5 : 3, Form.fein ? 20 : 8), 0, 0, z, farbe);
    for (let i = 0; i < speichen; i++) { const w = i / speichen * 6.2832; f.koerper(new THREE.BoxGeometry(r - 0.14, 0.055, 0.045), Math.cos(w) * (r - 0.05) / 2, Math.sin(w) * (r - 0.05) / 2, z, farbe, 0, 0, w); }
    f.rohr(0, 0, z, 0.1, 0.13, farbe, 'z', 0.1, 14);
    if (gewicht) { const w = s > 0 ? 0 : Math.PI / 2, g = new THREE.CylinderGeometry(r - 0.1, r - 0.1, 0.06, 16, 1, false, 0, 1.5); f.koerper(g, 0, 0, z, farbe, Math.PI / 2, 0, w + Math.PI / 2 + 0.8 + Math.PI); f.mit('stahl').rohr(Math.cos(w) * 0.22, Math.sin(w) * 0.22, s * 0.68, 0.05, 0.2, BLANK, 'z', 0.05, 10).mit('lack'); }
  }
  f.mit('stahl').rohr(0, 0, 0, 0.06, 1.1, EISEN, 'z', 0.06, 10);
  return f.geometrie();
}
function kuppelstange() { const f = new Form('stahl'); f.rund(0, -0.045, 0, 2.7, 0.09, 0.05, BLANK, 0.015); for (const x of [-1.35, 0, 1.35]) f.rohr(x, 0, 0, 0.095, 0.075, '#a8acae', 'z', 0.095, 16).mit('messing').rohr(x, 0, 0, 0.05, 0.09, MESSING, 'z', 0.05, 12).mit('stahl'); return f.geometrie(); }
function treibstange() { const f = new Form('stahl'); f.koerper(new THREE.BoxGeometry(1.62, 0.1, 0.05), 0.8, 0, 0, BLANK).rohr(0, 0, 0, 0.11, 0.08, '#a8acae', 'z', 0.11, 16).rund(1.6, -0.11, -0.01, 0.2, 0.22, 0.12, '#a8acae', 0.02); return f.geometrie(); }
function ladung(gut) {
  const f = new Form();
  if (gut === 'holz') for (let l = 0; l < 2; l++) for (let i = 0; i < 3 - l; i++) { const y = 1.24 + l * 0.48, z = -0.56 + i * 0.56 + l * 0.28; f.mit('rinde').rohr(0, y, z, 0.27, 4.9, ['#a88462', '#b8916c', '#9c7857'][(i + l) % 3], 'x', 0.245, 14).mit('holz'); for (const s of [-1, 1]) f.rohr(s * 2.455, y, z, 0.235, 0.01, '#e4c08a', 'x', 0.235, 14); }
  else if (gut === 'bretter') { f.mit('holz'); for (let l = 0; l < 6; l++) for (let i = 0; i < 5; i++) f.box(((l * 3 + i * 5) % 4 - 1.5) * 0.04, 1.0 + l * 0.16, -0.62 + i * 0.31, 4.8, 0.12, 0.28, ['#e6c286', '#dab273', '#edce98'][(l + i) % 3]); for (const x of [-1.6, 0, 1.6]) f.mit('stahl').box(x, 1.95, 0, 0.05, 0.02, 1.6, EISEN); }
  else if (gut === 'personen') { const c = ['#7b3a34', '#34506e', '#4d5b3c', '#8a6a3e', '#5b4668', '#39393e']; for (let i = 0; i < 5; i++) for (const s of [-1, 1]) if ((i * 3 + (s > 0 ? 1 : 0)) % 5 !== 4) { const x = -1.62 + i * 0.8, z = s * (0.38 + (i % 2) * 0.24); f.mit('putz').rund(x, 1.32, z, 0.24, 0.55, 0.36, c[(i * 2 + (s > 0 ? 3 : 0)) % 6], 0.09).koerper(new THREE.SphereGeometry(0.115, 12, 9), x, 2.0, z, '#d8a582').koerper(new THREE.SphereGeometry(0.125, 12, 7, 0, 6.3, 0, 1.5), x, 2.03, z, ['#3a2a1e', '#6b4a2e', '#8a8478'][i % 3]); } }
  else { const c = gut === 'stein' ? ['#b7b1a4', '#a7a195', '#c7c1b4'] : ['#4a4c52', '#3d3f45', '#55585e']; f.mit(gut === 'stein' ? 'fels' : 'kohle'); const g = new THREE.SphereGeometry(1, 28, 10, 0, 6.2832, 0, Math.PI / 2), a = g.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i), z = a.getZ(i), q = Math.pow(Math.abs(x), 0.55) * Math.sign(x), w = Math.pow(Math.abs(z), 0.55) * Math.sign(z); a.setXYZ(i, q * 2.28, 1.72 + a.getY(i) * 0.5 + Math.sin(x * 9) * 0.05, w * 0.88); } g.computeVertexNormals(); f.koerper(g, 0, 0, 0, c[1]); for (let i = 0; i < 46; i++) { const x = ((i * 0.618) % 1 - 0.5) * 4.1, z = ((i * 0.414) % 1 - 0.5) * 1.4; f.koerper(new THREE.IcosahedronGeometry(0.13 + (i % 4) * 0.035, 0), x, 1.98 + (1 - Math.abs(z)) * 0.17 - Math.abs(x) * 0.05, z, c[i % 3], i, i * 2); } }
  return f.geometrie();
}

// ---------- Flotte ----------
const BAU = {
  dampf: dampflok, diesel: diesellok, personen: personenwagen, rungen: rungenwagen, lore, gestell: drehgestell, achse: () => radsatz(0.36, 8, '#3a3f43', false), rad: () => radsatz(0.46, 11, ROT, true), radD: () => radsatz(0.44, 7, '#4a5054', false), kuppel: kuppelstange, treib: treibstange,
  g_holz: () => ladung('holz'), g_bretter: () => ladung('bretter'), g_stein: () => ladung('stein'), g_kohle: () => ladung('kohle'), g_personen: () => ladung('personen'),
};
const PLATZ = { gestell: 260, achse: 520, rad: 90, radD: 90, kuppel: 60, treib: 60, dampf: 30, diesel: 30 };
const lack = new THREE.Color(), M = new THREE.Matrix4(), T = new THREE.Matrix4();

export class Flotte {
  constructor(szene) {
    this.netze = {};
    for (const [name, f] of Object.entries(BAU)) for (const fein of [true, false]) {
      Form.fein = fein;
      const n = fein ? name : name + '_f', g = f(), z = PLATZ[name] ?? 130, m = new THREE.InstancedMesh(g, stoffFlotte, z);
      m.livree = new THREE.InstancedBufferAttribute(new Float32Array(z * 3).fill(1), 3); g.setAttribute('livree', m.livree);
      m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.count = 0; szene.add(m); this.netze[n] = m;
    }
    Form.fein = true;
    for (const n of Object.keys(BAU)) { // Schatten und Spiegelbild der nahen Fahrzeuge aus der einfachen Fassung
      const nah = this.netze[n], g = new THREE.BufferGeometry();
      for (const [k, a] of Object.entries(this.netze[n + '_f'].geometry.attributes)) g.setAttribute(k, k === 'livree' ? nah.livree : a);
      g.setIndex(this.netze[n + '_f'].geometry.index);
      szene.add(vertreten(nah, g));
    }
  }
  beginn() { for (const m of Object.values(this.netze)) m.count = 0; }
  dazu(n, matrix, farbe) {
    const m = this.netze[this.fern ? n + '_f' : n]; if (m.count >= m.instanceMatrix.count) return;
    if (farbe) { lack.set(farbe); m.livree.setXYZ(m.count, lack.r, lack.g, lack.b); }
    m.setMatrixAt(m.count++, matrix);
  }
  ende() { for (const m of Object.values(this.netze)) { m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; m.livree.needsUpdate = true; } }
  /** Zeichnet einen Zug aus den Lagen seiner Fahrzeuge und der Drehung der Räder. */
  zug(z, blick) {
    const weit = o => o.position.distanceToSquared(blick.p) > 3600, da = o => blick.sieht(o.position.x, o.position.y + 1.5, o.position.z, 14);
    const w = z.winkel, lok = z.netze[0]; lok.updateMatrix(); this.fern = weit(lok);
    if (da(lok)) this.dazu(z.art, lok.matrix, FARBEN[z.farbe % FARBEN.length]);
    const an = (n, x, y, zz, dreh = 0, vater = lok.matrix) => { T.makeRotationZ(dreh).setPosition(x, y, zz); this.dazu(n, M.multiplyMatrices(vater, T)); };
    if (!da(lok)) { /* nicht im Bild */ }
    else if (z.art === 'dampf') {
      for (const x of [-1.35, 0, 1.35]) an('rad', x, 0.49, 0, w);
      for (const s of [-1, 1]) {
        const p = w + (s > 0 ? 0 : Math.PI / 2), cx = Math.cos(p) * 0.22, cy = Math.sin(p) * 0.22;
        an('kuppel', cx, 0.49 + cy, s * 0.7);
        const kx = cx + Math.sqrt(1.6 * 1.6 - (0.11 - cy) ** 2); an('treib', cx, 0.49 + cy, s * 0.79, Math.atan2(0.6 - 0.49 - cy, kx - cx));
      }
    } else for (const x of [-1.5, 0, 1.5]) an('radD', x, 0.47, 0, w);
    z.wagen.forEach((v, i) => {
      const o = z.netze[i + 1]; if (!da(o)) return; o.updateMatrix(); this.fern = weit(o);
      this.dazu(v.art, o.matrix, FARBEN[(z.farbe + 1) % FARBEN.length]);
      for (const x of [-1.72, 1.72]) { an('gestell', x, 0.0, 0, 0, o.matrix); for (const q of [-0.6, 0.6]) an('achse', x + q, 0.39, 0, w * 1.28, o.matrix); }
      if (v.menge && v.gut) { const t = v.gut === 'personen' ? 1 : 0.35 + 0.65 * v.menge / WAGEN[v.art].platz, y = (v.art === 'rungen' ? 1 : 1.2) * (1 - t); T.makeScale(1, t, 1).setPosition(0, y, 0); this.dazu('g_' + v.gut, M.multiplyMatrices(o.matrix, T)); }
    });
  }
}
