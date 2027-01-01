// Fahrzeuge in Originalgröße, selbst im Code modelliert: Form und Farben angelehnt, ohne Logos und Schriftzüge. Die „Flotte“ zeichnet alle Züge gebündelt.
import * as THREE from 'three';
import { Form } from './form.js';
import { stoffFlotte, vertreten } from './stoffe.js';
import { U } from './ursprung.js';
import { mireo, mireoMitte, mireoZiel, desiro, desiroZiel, traxx, containerwagen, kesselwagen, KESSEL } from './zuege4.js';
import { shuttle, shuttleZiel, talent, talentMitte, talentZiel } from './zuege5.js';
import { tramKopf, tramMitte, tramZiel } from './tramwagen.js';
import { STADTBAHN } from './stadtbahn.js';
import { ivk, ivkGestell, b232, gestell3, v100, iceKopf, iceMitte, vectron, komfort } from './zuege6.js';

const SCHWARZ = '#1b1e21', EISEN = '#33373a', BLANK = '#b9bcbe', W = '#ffffff', ROT = '#a3231b', MESSING = '#d9b45c', GLAS = '#10161b';
const ZUGLICHT = new THREE.Color().setRGB(0.0025, 0.07, 0.085); // brennt nachts immer
const kreisbogen = (b, y0, h, n = 10) => Array.from({ length: n + 1 }, (_, i) => { const w = Math.PI * i / n; return [Math.cos(w) * b, y0 + Math.sin(w) ** 0.8 * h]; });
/** Querschnitt [(z, y)] längs x gezogen. */
const laengs = (f, P, x0, x1, c) => f.platte(P.map(([z, y]) => [-z, y]), [], x1 - x0, (x0 + x1) / 2, 0, 0, c, Math.PI / 2);
/** Seitenansicht [(x, y)] quer gezogen, Breite b. */
const quer = (f, P, b, c) => f.platte(P, [], b, 0, 0, 0, c);
function puffer(f, x, y = 1.05, z = 0.875) { const s = Math.sign(x); f.mit('guss'); for (const q of [-z, z]) f.rohr(x + s * 0.24, y, q, 0.13, 0.5, EISEN, 'x', 0.11, 12).rohr(x + s * 0.52, y, q, 0.25, 0.05, SCHWARZ, 'x', 0.25, 16); f.box(x + s * 0.2, y - 0.12, 0, 0.42, 0.2, 0.12, EISEN); f.leitung([[x + s * 0.05, y - 0.1, 0.35], [x + s * 0.25, y - 0.45, 0.38], [x + s * 0.4, y - 0.5, 0.36]], 0.03, SCHWARZ, 5, 8); }
function lampen(f, x, y, z, s, c = '#ffe9b8') { for (const q of [-z, z]) { f.mit('guss').rohr(x, y, q, 0.13, 0.06, SCHWARZ, 'x', 0.13, 14).mit('licht').rohr(x + s * 0.035, y, q, 0.095, 0.02, c, 'x', 0.095, 14); } }

/** Siemens ER20: Diesellok mit geneigter Front. */
function er20(k) {
  const f = new Form('lack'), A = k === 1 ? { rumpf: '#d3d2cc', band: '#2b49a5', dach: '#a9a59c', unten: '#d3d2cc', strich: '#e2b01e', nase: '#cfd1d0', streif: '#ecd21d' } : { rumpf: '#2b45a6', band: '#26357f', dach: '#8b8f93', unten: '#2b45a6', strich: '#c9952c', nase: '#eceae4' }, B = 1.47;
  quer(f, [[-9, 1.12], [9, 1.12], [9.12, 2.0], [8.42, 3.52], [7.85, 3.78], [-7.85, 3.78], [-8.42, 3.52], [-9.12, 2.0]], B * 2, A.rumpf);
  f.mit('stahl'); laengs(f, kreisbogen(B - 0.1, 3.74, 0.46), -7.8, 7.8, A.dach); for (const s of [-1, 1]) quer(f, [[s * 7.75, 3.7], [s * 8.4, 3.5], [s * 7.75, 4.02]], B * 1.5, A.dach);
  f.mit('stahl').box(0, 0.72, 0, 17.8, 0.42, 2.5, '#3a3f43').mit('guss').rund(0, 0.28, 0, 4.6, 0.72, 2.6, '#2c3033', 0.12);
  for (const s of [-1, 1]) {
    f.mit('lack').box(0, 1.98, s * (B + 0.004), 13.2, 1.24, 0.012, A.band).box(0, 1.17, s * (B + 0.006), 17.9, 0.09, 0.014, A.strich);
    // Lüftergitter, Türen, Seitenfenster
    f.mit('guss'); for (const x of [-4.6, -3.1, 3.6]) { f.box(x, 2.1, s * (B + 0.012), 1.3, 1.0, 0.02, '#4a5057'); for (let i = 0; i < 7; i++) f.box(x, 2.15 + i * 0.135, s * (B + 0.026), 1.24, 0.05, 0.02, '#2f3439'); }
    for (const e of [-1, 1]) { f.mit('fenster').box(e * 7.55, 2.45, s * (B + 0.012), 0.62, 0.72, 0.02, ZUGLICHT).mit('lack').box(e * 6.62, 1.25, s * (B + 0.012), 0.66, 2.1, 0.02, A.rumpf).mit('fenster').box(e * 6.62, 2.45, s * (B + 0.024), 0.46, 0.7, 0.016, GLAS).mit('stahl').rohr(e * 6.18, 2.0, s * (B + 0.07), 0.02, 1.5, BLANK, 'y', 0.02, 6).rohr(e * 7.05, 2.0, s * (B + 0.07), 0.02, 1.5, BLANK, 'y', 0.02, 6).mit('guss').box(e * 6.62, 0.45, s * 1.38, 0.6, 0.06, 0.2, EISEN).box(e * 6.62, 0.8, s * 1.38, 0.6, 0.06, 0.2, EISEN); }
  }
  for (const s of [-1, 1]) {
    // Stirn: große geneigte Scheibe, helle Maske, Lampen
    const P = (x, y, z) => [s * x, y, z], v = (a, b, c, d, F) => s > 0 ? f.viereck(b, a, d, c, F) : f.viereck(a, b, c, d, F);
    f.mit('fenster'); v(P(8.96, 2.42, -1.24), P(8.96, 2.42, 1.24), P(8.5, 3.42, 1.18), P(8.5, 3.42, -1.18), GLAS); f.mit('lack'); v(P(9.075, 1.35, -1.2), P(9.075, 1.35, 1.2), P(9.13, 1.98, 1.2), P(9.13, 1.98, -1.2), A.nase); v(P(9.15, 1.98, -1.25), P(9.15, 1.98, 1.25), P(8.98, 2.36, 1.25), P(8.98, 2.36, -1.25), A.streif ?? A.nase);
    f.mit('guss').box(s * 9.0, 0.5, 0, 0.16, 0.62, 2.7, '#2f3337'); lampen(f, s * 9.13, 1.58, 0.86, s); f.mit('licht').rohr(s * 8.44, 3.6, 0, 0.1, 0.04, '#ffe9b8', 'x', 0.1, 12); puffer(f, s * 9.06);
    f.mit('stahl').koerper(new THREE.BoxGeometry(0.03, 0.03, 1.0), s * 8.93, 2.62, 0.5, SCHWARZ, 0.5, 0, 0).koerper(new THREE.BoxGeometry(0.03, 0.03, 1.0), s * 8.93, 2.62, -0.5, SCHWARZ, -0.5, 0, 0);
  }
  f.mit('stahl').rund(-1.2, 4.1, 0, 3.2, 0.2, 1.5, '#6d7175', 0.05).rund(3.4, 4.1, 0, 2.2, 0.18, 1.6, '#6d7175', 0.05).mit('guss').rohr(1.2, 4.28, 0, 0.22, 0.3, '#3a3f43', 'y', 0.2, 14);
  return f.geometrie();
}

/** Stirn eines Steuerwagens (Blick nach −x) aus Ringen [x, y, halbe Breite vorn, halbe Breite an der Seite, Eckentiefe] mit gerundeten Ecken; farbe(i, vorn) je Ring. */
function stirn(f, R, xb, farbe) {
  const ring = ([x, y, b, B, c]) => { const h = [[xb, B], [x + c, B], [x + c * 0.42, b + (B - b) * 0.78], [x + c * 0.1, b + (B - b) * 0.36], [x, b]]; return [...h, ...h.map(([p, q]) => [p, -q]).reverse()].map(([p, q]) => [p, y, q]); }, P = R.map(ring);
  for (let i = 0; i + 1 < R.length; i++) for (let j = 0; j < 9; j++) { const [art, c] = farbe(i, j > 0 && j < 8, j); f.mit(art).viereck(P[i][j + 1], P[i][j], P[i + 1][j], P[i + 1][j + 1], c); }
  const [x, y, b, B] = R.at(-1); f.viereck([x, y, b], [xb, y, B], [xb, y, -B], [x, y, -b], farbe(R.length - 2, true)[1]);
  /** Fläche auf der Stirn zwischen zwei Höhen, d Meter davor. */
  return (art, y0, y1, a0, b0, a1, b1, c, d = 0.012) => { const at = y => { let k = 0; while (k < R.length - 2 && y > R[k + 1][1]) k++; const p = R[k], q = R[k + 1]; return p[0] + (q[0] - p[0]) * (y - p[1]) / (q[1] - p[1]) - d; }; f.mit(art).viereck([at(y0), y0, a0], [at(y0), y0, b0], [at(y1), y1, b1], [at(y1), y1, a1], c); };
}
const ZIFFERN = { R: '110101110101101', E: '111100110100111', 6: '011100111101111' };
/** Zugzielanzeige aus Leuchtpunkten: „RE 6“. */
function anzeige(platz, y0, y1, farbe) { const h = (y1 - y0) / 5, w = h * 0.95; [['R', -5], ['E', -1], ['6', 4]].forEach(([z, s]) => { for (let i = 0; i < 15; i++) if (ZIFFERN[z][i] === '1') { const y = y1 - h * (Math.floor(i / 3) + 1), q = (s + i % 3) * w; platz('licht', y + h * 0.1, y + h * 0.9, q, q + w * 0.9, q, q + w * 0.9, farbe, 0.03); } }); }
Object.assign(ZIFFERN, { S: '011100010001110', 2: '110001010100111', B: '110101110101110', 3: '111001011001111', 4: '101101111001001', 0: '111101101101111', 9: '111101111001110', 1: '010110010010111', 7: '111001010010010', 8: '111101111101111', 5: '111100110001110', X: '101101010101101', C: '011100100100011', I: '111010010010111', J: '001001001101010', K: '101101110101101', U: '101101101101111' });
/** Betriebsnummer aus Punkten der Größe w: vorn (Blick auf +x) oder an der Seite. */
function schild(f, x, y, text, w, c) { const n = text.length * 4 - 1; f.mit('lack'); [...text].forEach((z, i) => { for (let q = 0; q < 15; q++) if (ZIFFERN[z]?.[q] === '1') { const v = (n / 2 - i * 4 - q % 3) * w, h = y + (4 - Math.floor(q / 3)) * w * 1.15; f.viereck([x, h, v], [x, h, v - w], [x, h + w * 1.15, v - w], [x, h + w * 1.15, v], c); } }); }
function schildSeite(f, x, y, z, text, w, c, s) { const n = text.length * 4 - 1; f.mit('lack'); [...text].forEach((t, i) => { for (let q = 0; q < 15; q++) if (ZIFFERN[t]?.[q] === '1') { const u = x + s * (i * 4 + q % 3 - n / 2) * w, h = y + (4 - Math.floor(q / 3)) * w * 1.15; f.viereck([u, h, z], [u + s * w, h, z], [u + s * w, h + w * 1.15, z], [u, h + w * 1.15, z], c); } }); }
const bogenBreite = (b, y0, h, y) => y <= y0 ? b : b * Math.cos(Math.asin(Math.min(1, ((y - y0) / h) ** 1.25)));

// ---------- Baureihe 1440 ----------
const ETB = 1.46, ET = '#989d9d', HOLM = '#b0b4b3', ETD = '#6d7376', TUER = '#1a5f40', ETLICHT = new THREE.Color().setRGB(0.0526, 0.056, 0.056), SCHEIBE = new THREE.Color().setRGB(0.0475, 0.053, 0.058), // Rot steuert, ob ein Fenster nachts leuchtet
  MASKE = '#0f1113', N0 = -12.1, NL = 2.8; // Spitze liegt bei −x, NL ist die Länge des Bugs
const stufe = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Bug: [Rücksprung der Mitte, Höhe, halbe Breite, Tiefe der Ecke]. Unten steht er fast senkrecht, ab der Scheibe biegt er in einem Bogen ins Dach. */
const NASE = [[0.24, 0.28, 1.34, 1.45], [0.04, 0.72, 1.4, 1.5], [0, 1.05, ETB, 1.5], [0.03, 1.5, ETB, 1.5], [0.12, 1.95, ETB, 1.6], [0.35, 2.45, ETB, 1.8], [0.62, 2.85, ETB, 1.9], [0.93, 3.22, 1.38, 1.8], [1.42, 3.62, 1.17, 1.35], [1.85, 3.79, 0.98, 0.95], [NL, 3.9, 0.86, 0.01]], NP = 0.8;
const naseBei = y => { let i = 0; while (i < NASE.length - 2 && y > NASE[i + 1][1]) i++; const p = NASE[Math.max(0, i - 1)], a = NASE[i], b = NASE[i + 1], q = NASE[Math.min(NASE.length - 1, i + 2)], h = b[1] - a[1], t = Math.max(0, Math.min(1, (y - a[1]) / h)); return [0, 2, 3].map(k => { const m0 = (b[k] - p[k]) / (b[1] - p[1] || 1) * h, m1 = (q[k] - a[k]) / (q[1] - a[1] || 1) * h, t2 = t * t, t3 = t2 * t; return a[k] * (2 * t3 - 3 * t2 + 1) + m0 * (t3 - 2 * t2 + t) + b[k] * (3 * t2 - 2 * t3) + m1 * (t3 - t2); }); };
/** Grundfläche: u −1…1 läuft von der einen Seite über die Front zur anderen, Querschnitt ist eine Superellipse. */
const naseGrund = (y, u) => { const [x, B, c] = naseBei(y), w = Math.min(1, Math.abs(u)) * Math.PI / 2; const q = Math.sin(w) ** NP; return [N0 + x + c * (1 - Math.max(0, Math.cos(w)) ** NP), y + 0.18 * stufe(3.1, 3.75, y) * (1 - 0.55 * stufe(3.78, 3.9, y)) * (1 - q * q), Math.sign(u) * B * q]; }; // die Dachkappe ist in der Mitte leicht gewölbt
/** Gegenstück dazu: welches u bei der Höhe y den seitlichen Abstand z hat. */
const naseU = (y, z) => Math.sign(z) * Math.asin(Math.min(1, (Math.abs(z) / naseBei(y)[1]) ** (1 / NP))) / (Math.PI / 2);
const senkrecht = (o, y, u) => { const e = 0.015, y0 = Math.max(0.28, y - 0.02), y1 = Math.min(3.9, y + 0.02), a = o(y, Math.max(-1, u - e)), b = o(y, Math.min(1, u + e)), p = o(y0, u), q = o(y1, u), x = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], z = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], n = [x[1] * z[2] - x[2] * z[1], x[2] * z[0] - x[0] * z[2], x[0] * z[1] - x[1] * z[0]], l = Math.hypot(...n) || 1; return n.map(v => v / l); };
/** Punkt d Meter vor der Grundfläche. */
const naseOrt = (y, u, d = 0) => { const p = naseGrund(y, u); if (!d) return p; const n = senkrecht(naseGrund, y, u); return [p[0] + n[0] * d, p[1] + n[1] * d, p[2] + n[2] * d]; };
/** Gewölbtes Feld auf dem Bug mit weichen Kanten im Licht. u0, u1 und d dürfen vom Ort abhängen. */
function nase(f, art, y0, y1, u0, u1, c, d = 0, ny = 6, nu = 8) { const bunt = typeof c === 'function' ? c : null; if (bunt) c = ET;
  if (!Form.fein) { ny = Math.max(1, ny >> 1); nu = Math.max(2, nu >> 1); } const F = new THREE.Color(c), U0 = typeof u0 === 'function' ? u0 : () => u0, U1 = typeof u1 === 'function' ? u1 : () => u1, D = typeof d === 'function' ? d : () => d, o = (y, u) => naseOrt(y, u, D(y, u)); f.mit(art);
  const R = Array.from({ length: ny + 1 }, (_, i) => { const y = y0 + (y1 - y0) * i / ny; return Array.from({ length: nu + 1 }, (_, j) => { const u = U0(y) + (U1(y) - U0(y)) * j / nu; return [o(y, u), senkrecht(o, y, u), bunt ? bunt(y, u) : F]; }); });
  for (let i = 0; i < ny; i++) for (let j = 0; j < nu; j++) { const A = R[i][j], B = R[i][j + 1], C = R[i + 1][j + 1], E = R[i + 1][j]; for (const [p, n, F] of [A, B, C, A, C, E]) { f.p.push(...p); f.n.push(...n); f.c.push(F.r, F.g, F.b); f.a.push(f.art); } }
}
// Schwarze Maske: unten rund wie ein U, nach oben breiter, läuft als dunkle Kappe ins Dach
const M0 = 1.94, KANTE = [[2.1, 0.53], [2.38, 0.7], [2.8, 0.87], [3.2, 1.0], [3.45, 1.05], [3.6, 1.02], [3.75, 0.89], [3.9, 0.74]];
const maske = y => { if (y < 2.1) return 0.53 * Math.max(0, (y - M0) / 0.16) ** 0.45; let i = 0; while (i < KANTE.length - 2 && y > KANTE[i + 1][0]) i++; const [a, b] = KANTE[i], [c, e] = KANTE[i + 1]; return b + (e - b) * Math.min(1, (y - a) / (c - a)); };
/** So weit stehen die silbernen Holme neben der Scheibe vor der Maske. */
const holm = (y, u) => { const e = naseU(y, maske(y)), t = Math.max(0, Math.min(1, (Math.abs(u) - e) / (1 - e))); return 0.085 * stufe(M0, 2.35, y) * (1 - 0.75 * stufe(3.45, 3.9, y)) * (1 - t) ** 1.6; };
/** Vorn helleres Silber, zur Seite hin der dunklere Ton des Wagenkastens. */
const HELL = new THREE.Color(HOLM), DUNKEL = new THREE.Color(ET), bugfarbe = (y, u) => HELL.clone().lerp(DUNKEL, stufe(0.62, 0.86, Math.abs(u)) * (1 - stufe(3.3, 3.8, y)));
/** Leuchtende oder helle Schrift in Punkten auf dem Bug, oben bei y. */
function nasenschrift(f, text, y, w, h, c, d) { const n = [...text].reduce((s, z) => s + (z === ' ' ? 2 : 4), -1), x = (y, z) => naseOrt(y, naseU(y, z), d); let o = 0; for (const z of text) { if (z === ' ') { o += 2; continue; } for (let q = 0; q < 15; q++) if (ZIFFERN[z]?.[q] === '1') { const a = y - h * (Math.floor(q / 3) + 1), v = (o + q % 3 - n / 2) * w; f.viereck(x(a, v), x(a, v + w * 0.92), x(a + h * 0.92, v + w * 0.92), x(a + h * 0.92, v), c); } o += 4; } }
const RUMPF = [[1.38, 0.72], [ETB, 0.95], [ETB, 2.85], [1.38, 3.22], [1.17, 3.62], [0.86, 3.88]], rumpfRing = [...RUMPF, ...RUMPF.map(([z, y]) => [-z, y]).reverse()];
/** Getöntes Fensterband mit Türen auf beiden Seiten; erste: gelber Rahmen um die erste Klasse. */
function seiten(f, x0, x1, tueren, erste = false) {
  for (const s of [-1, 1]) {
    const X = []; let a = x0; for (const t of [...tueren, x1 + 0.78]) { const b = t - 0.78, n = Math.max(1, Math.round((b - a - 0.3) / 1.55)), w = (b - a - 0.3) / n; if (b - a > 0.7) { f.mit('guss').box((a + b) / 2, 1.72, s * (ETB + 0.004), b - a - 0.18, 1.04, 0.012, '#24282a'); for (let i = 0; i < n; i++) X.push([a + 0.15 + (i + 0.5) * w, w - 0.16]); if (erste && a === x0) { f.mit('lack'); for (const y of [1.63, 2.78]) f.box((a + b) / 2, y, s * (ETB + 0.006), b - a - 0.06, 0.055, 0.014, '#d9b21c'); for (const x of [a + 0.05, b - 0.05]) f.box(x, 1.63, s * (ETB + 0.006), 0.055, 1.2, 0.014, '#d9b21c'); } } a = t + 0.78; }
    for (const [x, w] of X) f.mit('guss').rund(x, 1.76, s * (ETB + 0.004), w + 0.07, 0.96, 0.024, '#1a1d20', 0.01).mit('fenster').rund(x, 1.8, s * (ETB + 0.012), w, 0.88, 0.024, ETLICHT, 0.01);
    for (const x of tueren) { f.mit('lack').box(x, 0.58, s * (ETB + 0.004), 1.36, 2.32, 0.03, TUER); for (const q of [-1, 1]) f.mit('guss').rund(x + q * 0.32, 1.42, s * (ETB + 0.012), 0.36, 1.26, 0.026, '#17201c', 0.012).mit('fenster').rund(x + q * 0.32, 1.46, s * (ETB + 0.018), 0.29, 1.18, 0.026, ETLICHT, 0.012); f.mit('guss').box(x, 0.58, s * (ETB + 0.012), 0.03, 2.3, 0.02, SCHWARZ).box(x, 2.9, s * (ETB + 0.01), 1.42, 0.05, 0.03, '#5c6265').box(x, 0.5, s * (ETB - 0.06), 1.34, 0.05, 0.2, EISEN); }
  }
}
const kasten = (f, x0, x1) => { f.mit('lack'); laengs(f, rumpfRing, x0, x1, ET); for (const z of [-0.9, 0.9]) { const v = x0 < -8.5 ? 1.1 : 0.05; f.rund((x0 + v + x1) / 2, 3.72, z, x1 - x0 - v - 0.05, 0.31, 0.15, HOLM, 0.05); if (v > 1) f.koerper(new THREE.BoxGeometry(1.2, 0.12, 0.13), x0 + 0.56, 3.9, z, HOLM, 0, 0, 0.11); } f.mit('stahl').box((x0 + x1) / 2, 3.86, 0, x1 - x0, 0.05, 1.7, '#7b8184'); };
/** Dachaufbauten: Klimageräte und Stromrichter, beim Akkuzug dazu die Batterien. */
function dach(f, x0, x1, akku) {
  const n = Math.max(2, Math.round((x1 - x0) / 2.7)), w = (x1 - x0) / n; for (let i = 0; i < n; i++) { const x = x0 + (i + 0.5) * w; if (akku) { f.mit('stahl').rund(x, 3.9, 0, w - 0.22, 0.44, 1.75, i % 3 ? '#a9adad' : '#6f767a', 0.05); f.mit('guss'); for (const q of [-0.5, 0, 0.5]) f.box(x + q * w * 0.5, 4.33, 0, 0.07, 0.04, 1.6, '#555b5f'); } else if (i % 2) f.mit('stahl').rund(x, 3.9, 0, w - 0.5, 0.33, 1.55, '#5e6468', 0.06).mit('guss').box(x, 4.23, 0, w - 1.0, 0.03, 1.1, '#3a3f42'); else f.mit('guss').box(x, 3.9, 0.35, w - 0.7, 0.2, 0.5, '#4b5155').box(x, 3.9, -0.4, w - 1.1, 0.14, 0.35, '#61686c'); }
}
/** Endwagen mit Führerstand. */
function etkopf(akku, erste) {
  const f = new Form(), n = N0, xb = n + NL, h = 7.62, silber = y => naseU(y, maske(y));
  kasten(f, xb, h); seiten(f, n + 4.5, h - 0.3, [n + 8.4], erste);
  // Bug: unten geschlossen, oben links und rechts der Maske je ein Holm mit Kante zur Scheibe
  nase(f, 'lack', 0.28, M0, -1, 1, bugfarbe, 0, 14, 28); for (const s of [-1, 1]) { nase(f, 'lack', M0, 3.9, s > 0 ? silber : -1, s > 0 ? 1 : y => -silber(y), bugfarbe, holm, 24, 14); const m = Form.fein ? 26 : 12, K = Array.from({ length: m + 1 }, (_, i) => { const y = M0 + (3.9 - M0) * (i / m) ** 1.5, u = s * silber(y); return [naseOrt(y, u, holm(y, u)), naseOrt(y, u, -0.01)]; }); for (let i = 0; i < m; i++) if (s > 0) f.viereck(K[i][1], K[i][0], K[i + 1][0], K[i + 1][1], '#8d9291'); else f.viereck(K[i][0], K[i][1], K[i + 1][1], K[i + 1][0], '#8d9291'); }
  for (const s of [-1, 1]) { const S = Array.from({ length: 25 }, (_, i) => 0.28 + 3.62 * i / 24).map(y => { const p = naseOrt(y, s); return [p, [xb + 0.02, y, p[2]]]; }); for (let i = 0; i + 1 < S.length; i++) if (s > 0) f.viereck(S[i][0], S[i][1], S[i + 1][1], S[i + 1][0], ET); else f.viereck(S[i][1], S[i][0], S[i + 1][0], S[i + 1][1], ET); }
  f.mit('guss').box(n + 1.85, 0.36, 0, 1.4, 0.5, 1.9, '#1a1d1f');
  nase(f, 'lack', M0, 3.9, y => -silber(y), silber, MASKE, 0.004, 24, 14); const glas = y => naseU(y, Math.max(0.05, maske(y) - 0.075)); nase(f, 'fenster', 2.27, 3.46, y => -glas(y), glas, SCHEIBE, 0.016, 12, 12);
  f.mit('lack'); nasenschrift(f, '1440', 2.17, 0.02, 0.021, '#d5d8d8', 0.014);
  f.mit('guss'); for (const [a, b] of [[[2.34, 0.12], [2.98, -0.42]]]) f.leitung([0, 0.5, 1].map(t => { const y = a[0] + (b[0] - a[0]) * t; return naseOrt(y, naseU(y, a[1] + (b[1] - a[1]) * t), 0.05); }), 0.014, SCHWARZ, 5, 6);
  // Scheinwerfer als schräge Tropfen, Öffnung mit Kupplung, Lippe darunter
  for (const s of [-1, 1]) { const L = (a, b) => s > 0 ? [y => naseU(y, a(y)), y => naseU(y, b(y))] : [y => naseU(y, -b(y)), y => naseU(y, -a(y))], t = y => (y - 1.46) / 0.6, i = y => 0.665 + 0.13 * t(y) + 0.05 * t(y) ** 8, a = y => 0.685 + 0.37 * Math.sin(Math.min(1, t(y) * 1.25) * Math.PI / 2) - 0.13 * t(y) ** 7; const d = (y, u) => 0.012 + holm(y, u); nase(f, 'fenster', 1.46, 2.06, ...L(i, a), '#111417', d, 10, 5);
    nase(f, 'licht', 1.76, 1.94, ...L(y => i(y) + 0.045, y => i(y) + 0.045 + 0.13), '#ffe9b8', (y, u) => d(y, u) + 0.012, 3, 3); nase(f, 'guss', 1.6, 1.71, ...L(y => i(y) + 0.035, y => i(y) + 0.13), '#9a1c15', (y, u) => d(y, u) + 0.012, 2, 2); }
  nase(f, 'guss', 0.46, 1.38, y => naseU(y, -0.56 - 0.08 * y), y => naseU(y, 0.56 + 0.08 * y), '#0b0c0d', 0.008, 6, 6); f.mit('guss').rohr(n - 0.02, 1.0, 0, 0.1, 0.5, '#2b2f32', 'x', 0.1, 10).rund(n - 0.3, 0.84, 0, 0.3, 0.34, 0.86, '#25292b', 0.03).box(n - 0.46, 0.9, 0.18, 0.05, 0.2, 0.3, '#3b4043').rohr(n - 0.47, 1.0, -0.2, 0.09, 0.07, '#4a5053', 'x', 0.06, 12);
  // Fuge, Führerstandstür mit Griffstangen, Klappe
  for (const s of [-1, 1]) { f.mit('guss').box(xb, 0.72, s * (ETB + 0.001), 0.022, 2.2, 0.012, '#6d7374').box(n + 3.38, 0.86, s * (ETB + 0.001), 0.72, 2.18, 0.012, '#7d8384').mit('lack').box(n + 3.38, 0.88, s * (ETB + 0.005), 0.68, 2.14, 0.014, ET).mit('guss').rund(n + 3.38, 2.03, s * (ETB + 0.008), 0.42, 0.84, 0.024, '#1a1d20', 0.012).rund(n + 3.38, 1.4, s * (ETB + 0.008), 0.4, 0.48, 0.024, '#1a1d20', 0.012).mit('fenster').rund(n + 3.38, 2.07, s * (ETB + 0.014), 0.34, 0.76, 0.024, SCHEIBE, 0.012).rund(n + 3.38, 1.44, s * (ETB + 0.014), 0.32, 0.4, 0.024, SCHEIBE, 0.012).mit('guss'); for (const q of [-1, 1]) f.box(n + 3.38 + q * 0.46, 0.95, s * (ETB + 0.012), 0.035, 1.75, 0.03, '#2b2f31'); }
  // Schürzen zwischen den Drehgestellen, vorn schräg abgeschnitten, Faltenbalg am Gelenk
  f.mit('lack').box(0.1, 0.32, 0, 10.4, 0.45, 2.8, ETD); for (const s of [-1, 1]) { const z = s * 1.4, P = [[-5.6, 0.74, z], [-5.1, 0.32, z], [-5.1, 0.76, z]]; f.viereck(...(s > 0 ? [P[0], P[1], P[2], P[2]] : [P[1], P[0], P[2], P[2]]), ETD); }
  f.mit('guss').box(h + 0.1, 0.75, 0, 0.36, 2.95, 2.3, '#1b1e20'); dach(f, n + 3.4, h - 0.6, akku);
  return f.geometrie();
}
/** Mittelwagen; buegel: trägt den Stromabnehmer. */
function etmitte(akku, buegel) {
  const f = new Form(), h = 8.22; kasten(f, -h, h); seiten(f, -h + 0.3, h - 0.3, [-3.6, 3.6]); f.mit('lack').box(0, 0.32, 0, 12.2, 0.45, 2.8, ETD); for (const s of [-1, 1]) f.mit('guss').box(s * (h + 0.09), 0.75, 0, 0.36, 2.95, 2.3, '#1b1e20'); dach(f, -h + 0.7, buegel ? 2.6 : h - 0.7, akku);
  if (buegel) { f.mit('stahl').box(5.2, 3.9, 0, 3.6, 0.07, 1.5, '#6a7175'); for (const x of [4.35, 6.05]) for (const z of [-0.5, 0.5]) f.mit('guss').rohr(x, 4.02, z, 0.06, 0.2, '#6b3324', 'y', 0.05, 8); f.mit('stahl').box(5.2, 4.12, 0.5, 1.9, 0.05, 0.06, EISEN).box(5.2, 4.12, -0.5, 1.9, 0.05, 0.06, EISEN).box(6.0, 4.12, 0, 0.08, 0.06, 1.1, EISEN); }
  return f.geometrie();
}
/** Zugzielanzeige über der Frontscheibe des S-Bahn-Steuerwagens. */
function dostoZiel(text) { const f = new Form(), n = -13.45, X = y => n + 0.36 + (y - 3.0) / 0.42 * 0.19 - 0.036, w = 0.042, h = 0.046, m = [...text].reduce((s, z) => s + (z === ' ' ? 2 : 4), -1); let o = 0; f.mit('licht'); for (const z of text) { if (z === ' ') { o += 2; continue; } for (let q = 0; q < 15; q++) if (ZIFFERN[z]?.[q] === '1') { const a = 3.32 - h * (Math.floor(q / 3) + 1), v = (o + q % 3 - m / 2) * w; f.viereck([X(a), a, v], [X(a), a, v + w * 0.9], [X(a + h * 0.9), a + h * 0.9, v + w * 0.9], [X(a + h * 0.9), a + h * 0.9, v], '#e9ecdf'); } o += 4; } return f.geometrie(); }
/** Zugzielanzeige oben in der Frontscheibe. */
function linienschild(text) { const f = new Form(); nase(f, 'guss', 3.18, 3.42, y => naseU(y, -0.68), y => naseU(y, 0.68), '#0b0d0e', 0.022, 2, 6); f.mit('licht'); nasenschrift(f, text, 3.385, 0.034, 0.034, '#ffab3a', 0.032); return f.geometrie(); }
/** Einholm-Stromabnehmer aus Unterarm, Oberarm und Schleifleiste. */
const ARM = [1.72, 1.9], unterarm = () => { const f = new Form('stahl'); f.box(ARM[0] / 2, -0.04, 0, ARM[0], 0.08, 0.1, '#5a6165').box(ARM[0] / 2, -0.1, 0.12, ARM[0] * 0.92, 0.03, 0.03, '#474d51'); return f.geometrie(); }, oberarm = () => { const f = new Form('stahl'); for (const s of [-1, 1]) f.koerper(new THREE.BoxGeometry(ARM[1], 0.045, 0.045), ARM[1] / 2, 0, s * 0.2, '#6b7377', 0, -s * 0.12, 0); f.rohr(0, 0, 0, 0.05, 0.5, EISEN, 'z', 0.05, 8); return f.geometrie(); }, wippe = () => { const f = new Form('stahl'); for (const x of [-0.16, 0.16]) { f.mit('guss').box(x, -0.05, 0, 0.06, 0.05, 1.1, '#25282a').mit('stahl'); for (const s of [-1, 1]) f.leitung([[x, -0.03, s * 0.55], [x, -0.05, s * 0.75], [x, -0.17, s * 0.93], [x, -0.3, s * 0.99]], 0.018, '#7d8589', 5, 5); } f.box(0, -0.12, 0, 0.3, 0.04, 0.5, '#5a6165'); return f.geometrie(); };
export const DRAHT = 5.3; // Höhe des Fahrdrahts über Schienenoberkante

/** Drehgestellwagen 26,4 m: Fensterband, Türen, Dach. */
function rumpf(f, L, A, kopf = 0) {
  const B = 1.41, h = L / 2, m = kopf / 2, l = L - kopf; f.mit('lack').box(m, 1.02, 0, l, 0.93, B * 2, A.unten).box(m, 1.95, 0, l, 1.12, B * 2 - 0.02, A.band).box(m, 3.07, 0, l, 0.2, B * 2, A.oben).mit('stahl'); laengs(f, kreisbogen(B, 3.24, 0.8), -h + kopf, h, A.dach);
  f.mit('stahl').box(0, 0.7, 0, L - 0.6, 0.34, 2.3, '#3b3f42').mit('guss'); for (const [x, l, w] of [[-3.4, 2.2, 1.9], [0.4, 1.6, 2.1], [3.6, 2.6, 1.8]]) f.rund(x, 0.32, 0, l, 0.5, w, '#2c3033', 0.05);
  for (const s of kopf ? [1] : [-1, 1]) { f.mit('guss').box(s * (h + 0.1), 1.0, 0, 0.24, 2.5, 1.5, SCHWARZ); puffer(f, s * h, 1.05, 0.875); }
  return B;
}
function fenster(f, B, X, y, b, h, rahmen) { for (const s of [-1, 1]) for (const x of X) { if (rahmen) f.mit('stahl').box(x, y - 0.05, s * (B + 0.004), b + 0.1, h + 0.1, 0.014, rahmen); f.mit('fenster').box(x, y, s * (B + 0.012), b, h, 0.014, ETLICHT); } }
function tuer(f, B, x, y0, b, h, c, fensterH = 0.8) { for (const s of [-1, 1]) { f.mit('lack').box(x, y0, s * (B + 0.008), b, h, 0.02, c); for (const q of [-1, 1]) f.mit('fenster').box(x + q * b / 4, y0 + h - fensterH - 0.2, s * (B + 0.02), b * 0.3, fensterH, 0.014, ETLICHT); f.mit('guss').box(x, y0, s * (B + 0.02), 0.03, h, 0.012, SCHWARZ).box(x, y0 - 0.5, s * (B - 0.12), b * 0.85, 0.05, 0.26, EISEN); } }
const ALT = { unten: '#c9cbc9', band: '#2c49a3', oben: '#c9cbc9', dach: '#a5a6a5' }, GELB = '#e8c51c', GRUEN = { unten: '#2c4a2e', band: '#2c4a2e', oben: '#2c4a2e', dach: '#7b7f7e', rahmen: '#8d9188', tuer: '#2a472c', linie: '#c8b56a' };
/** Abteilwagen der Reichsbahn aus den 1980er Jahren in der Farbgebung des RE 6. */
function abteil(F = ALT) { const f = new Form(), L = 26.1, B = rumpf(f, L, F); fenster(f, B, Array.from({ length: 11 }, (_, i) => -9.6 + i * 1.92), 2.05, 1.32, 0.92, F.rahmen ?? '#d9dbd9'); for (const s of [-1, 1]) tuer(f, B, s * 12.25, 1.1, 0.95, 2.1, F.tuer ?? GELB); if (F.linie) for (const s of [-1, 1]) for (const y of [1.66, 3.1]) f.mit('lack').box(0, y, s * (B + 0.004), L - 0.1, 0.035, 0.012, F.linie); f.mit('stahl'); for (const x of [-9, -5, -1, 3, 7, 10]) f.rund(x, 3.98, 0, 0.5, 0.14, 0.5, '#77736c', 0.04); return f.geometrie(); }
/** Steuerwagen dazu: Mitteleinstiege und Führerstand am Zugende (−x). */
function steuer() {
  const f = new Form(), L = 26.1, n = -L / 2, B = rumpf(f, L, ALT, 1.85), xb = n + 1.88, H = '#c3cad0', U = '#8f969b', br = y => bogenBreite(1.41, 3.24, 0.8, y);
  fenster(f, B, [-9.3, -7.6, -3.4, -1.7, 0, 1.7, 3.4, 7.4, 9.1, 10.8], 2.05, 1.3, 0.92, '#d9dbd9'); for (const x of [-5.5, 5.4]) tuer(f, B, x, 0.95, 1.5, 2.25, GELB);
  // Wittenberger Kopf: unten fast senkrecht, ab dem gelben Streifen nach hinten geneigt, gerundete Ecken, oben die Zugzielanzeige
  const R = [[n + 0.06, 0.92, 1.12, B, 0.34], [n - 0.05, 1.62, 1.14, B, 0.34], [n - 0.08, 1.95, 1.14, B, 0.34], [n + 0.42, 3.17, 1.12, B, 0.36], [n + 0.56, 3.5, 1.02, br(3.5), 0.4], [n + 0.8, 3.72, 0.86, br(3.72), 0.45], [n + 1.2, 3.9, 0.62, br(3.9), 0.4], [xb - 0.05, 4.02, 0.2, br(4.02), 0.03]];
  const p = stirn(f, R, xb, (i, vorn) => i < 1 ? ['lack', vorn ? U : ALT.unten] : i < 4 ? ['lack', vorn ? H : ALT.unten] : ['stahl', i === 4 ? H : ALT.dach]);
  p('lack', 1.64, 1.94, -1.13, 1.13, -1.13, 1.13, '#ecd21d'); p('guss', 2.36, 3.13, -1.12, 1.12, -1.08, 1.08, '#3c4247', 0.01); for (const s of [-1, 1]) { const q = [s * 0.035, s * 1.07, s * 0.035, s * 1.03]; p('fenster', 2.42, 3.08, Math.min(q[0], q[1]), Math.max(q[0], q[1]), Math.min(q[2], q[3]), Math.max(q[2], q[3]), GLAS, 0.022); }
  p('guss', 3.2, 3.47, -1.06, 1.06, -0.98, 0.98, '#15181b', 0.014); anzeige(p, 3.24, 3.43, '#ff9a2e');
  f.mit('guss'); for (const s of [-1, 1]) f.leitung([[n + 0.06, 2.3, s * 0.18], [n + 0.08, 2.4, s * 0.45], [n + 0.13, 2.52, s * 0.88]], 0.016, SCHWARZ, 5, 6); f.rohr(n + 0.0, 2.16, 0, 0.12, 0.05, U, 'x', 0.12, 16).rohr(n - 0.03, 2.16, 0, 0.085, 0.03, '#2a2f33', 'x', 0.085, 16);
  for (const s of [-1, 1]) f.box(n - 0.02, 2.13, s * 0.3, 0.06, 0.12, 0.09, '#d5d8da');
  for (const s of [-1, 1]) { f.mit('guss').rohr(n - 0.03, 1.36, s * 0.98, 0.13, 0.08, '#d5d8da', 'x', 0.13, 16).rohr(n - 0.03, 1.36, s * 0.7, 0.115, 0.08, '#d5d8da', 'x', 0.115, 16).rohr(n - 0.075, 1.36, s * 0.98, 0.095, 0.02, '#7a1712', 'x', 0.095, 14).mit('licht').rohr(n - 0.075, 1.36, s * 0.7, 0.085, 0.02, '#ffe9b8', 'x', 0.085, 14); } f.mit('licht').rohr(n + 0.62, 3.6, 0, 0.07, 0.04, '#ffe9b8', 'x', 0.07, 12);
  f.mit('stahl').box(n + 0.14, 0.38, 0, 0.16, 0.56, 2.5, '#9aa1a5').mit('guss').box(n - 0.02, 0.88, 0, 0.3, 0.1, 1.1, EISEN); for (const s of [-1, 1]) f.box(n - 0.06, 1.12, s * 0.98, 0.3, 0.03, 0.42, '#7c8388').box(n + 0.12, 0.42, s * 1.18, 0.34, 0.04, 0.24, EISEN);
  for (const s of [-1, 1]) f.mit('guss').box(n + 1.22, 1.96, s * (B + 0.004), 0.62, 1.12, 0.014, '#3c4247').mit('fenster').box(n + 1.22, 2.02, s * (B + 0.012), 0.52, 1.0, 0.014, GLAS).mit('stahl').rohr(n + 1.72, 1.85, s * (B + 0.06), 0.018, 1.2, BLANK, 'y', 0.018, 6); puffer(f, n); return f.geometrie();
}

/** Doppelstockwagen, rot, mit tiefem Unterdeck zwischen den Drehgestellen. */
function dosto(kopf, sbahn, ic) {
  const f = new Form(), L = kopf ? 26.9 : 26.5, h = L / 2, B = 1.39, R = ic ? '#dcdedc' : '#c01a22', D = ic ? '#b4b8b8' : '#7d8184', H = ic ? '#c8242b' : '#d9dad6'; const SEITE = [[-B, 1.15], [B, 1.15], [B, 3.0], [B - 0.12, 3.75], [-B + 0.12, 3.75], [-B, 3.0]];
  const x0 = kopf ? -h + 2.0 : -h; f.mit('lack'); laengs(f, SEITE, x0, h, R); f.box(0, 0.42, 0, 15.2, 0.76, B * 2, R).box(0, 0.36, 0, 15.2, 0.1, B * 2 + 0.02, H); f.mit('stahl'); laengs(f, kreisbogen(B - 0.12, 3.72, 0.88), x0, h, D); f.mit('guss').box(9.9, 0.62, 0, 5.4, 0.54, 2.2, '#303437').box(-9.9, 0.62, 0, 5.2, 0.54, 2.2, '#303437');
  f.mit('lack'); for (const s of [-1, 1]) f.box((x0 + h) / 2, ic ? 2.5 : 2.52, s * (B + 0.004), h - x0 - (ic ? 0.02 : 0.3), ic ? 0.2 : 0.07, 0.012, H);
  const OBEN = Array.from({ length: kopf ? 12 : 13 }, (_, i) => -9.5 + i * 1.68 + (kopf ? 1.2 : 0)), UNTEN = Array.from({ length: 6 }, (_, i) => -4.2 + i * 1.68);
  for (const s of [-1, 1]) { for (const x of OBEN) f.mit('fenster').viereck(...(q => s > 0 ? q : [q[1], q[0], q[3], q[2]])([[x - 0.62, 2.96, s * (B + 0.008)], [x + 0.62, 2.96, s * (B + 0.008)], [x + 0.62, 3.62, s * (B - 0.09)], [x - 0.62, 3.62, s * (B - 0.09)]]), ETLICHT); }
  fenster(f, B, UNTEN, 1.02, 1.26, 0.86, null); fenster(f, B, [10.4, 11.9, ...(kopf ? [] : [-10.4, -11.9])], 1.72, 1.1, 0.8, null); for (const x of [-6.6, 6.6]) tuer(f, B, x, 0.52, 1.7, 2.05, '#dfe0dc', 0.95);
  for (const s of [-1, 1]) { if (kopf && s < 0) continue; f.mit('guss').box(s * (h + 0.1), 1.2, 0, 0.24, 2.4, 1.5, SCHWARZ); puffer(f, s * h); }
  if (kopf) {
    const n = -h, br = y => y < 3 ? B : y < 3.75 ? B - 0.12 * (y - 3) / 0.75 : bogenBreite(B - 0.12, 3.72, 0.88, y), xb = x0 + 0.02, Q = [[n + 0.04, 1.1, 1.08, B, 0.36], [n - 0.05, 1.6, 1.1, B, 0.36], [n - 0.04, 2.0, 1.12, B, 0.36], [n + 0.36, 3.0, 1.12, B, 0.38], [n + 0.55, 3.42, 1.08, br(3.42), 0.42], [n + 0.72, 3.74, 1.0, br(3.74), 0.46], [n + 0.98, 4.05, 0.82, br(4.05), 0.5], [n + 1.32, 4.32, 0.55, br(4.32), 0.45], [xb - 0.05, 4.52, 0.2, br(4.52), 0.03]];
    const p = stirn(f, Q, xb, i => i < 5 ? ['lack', R] : ['stahl', D]);
    // Dunkle Maske mit großer Frontscheibe und Zugzielanzeige darüber
    p('guss', 2.0, 3.0, -1.0, 1.0, -1.13, 1.13, '#4b5157', 0.012); p('guss', 3.0, 3.42, -1.13, 1.13, -1.1, 1.1, '#4b5157', 0.012); p('fenster', 2.14, 2.99, -0.98, 0.98, -1.06, 1.06, GLAS, 0.024); p('guss', 3.05, 3.37, -1.04, 1.04, -1.0, 1.0, '#101315', 0.024); if (!sbahn) anzeige(p, 3.1, 3.32, '#e9ecdf');
    f.mit('guss').leitung([[n - 0.02, 2.12, 0.1], [n + 0.05, 2.24, 0.45], [n + 0.13, 2.42, 0.82]], 0.018, SCHWARZ, 5, 6); f.leitung([[n - 0.02, 2.12, -0.75], [n + 0.05, 2.24, -0.4], [n + 0.13, 2.42, -0.05]], 0.018, SCHWARZ, 5, 6);
    p('lack', 1.1, 1.26, -1.06, 1.06, -1.07, 1.07, H); for (const s of [-1, 1]) f.mit('guss').rund(n - 0.04, 1.36, s * 0.92, 0.08, 0.24, 0.46, '#22272a', 0.03).mit('licht').rohr(n - 0.09, 1.48, s * 0.82, 0.085, 0.02, '#ffe9b8', 'x', 0.085, 14).mit('guss').rohr(n - 0.09, 1.48, s * 1.04, 0.075, 0.02, '#7a1712', 'x', 0.075, 14); f.rohr(n - 0.05, 1.86, 0, 0.11, 0.05, '#22272a', 'x', 0.11, 14).mit('licht').rohr(n - 0.085, 1.86, 0, 0.08, 0.02, '#ffe9b8', 'x', 0.08, 14);
    f.mit('guss').box(n + 0.1, 0.42, 0, 0.24, 0.7, 2.62, '#2b3034').box(n + 0.02, 0.88, 0, 0.28, 0.14, 2.3, '#33383c'); puffer(f, n - 0.02);
    for (const s of [-1, 1]) f.mit('guss').box(n + 1.3, 1.92, s * (B + 0.004), 0.72, 1.0, 0.014, '#3c4247').mit('fenster').box(n + 1.3, 1.98, s * (B + 0.012), 0.62, 0.88, 0.014, GLAS);
  }
  return f.geometrie();
}

/** Tenderlok für 750 mm in der Art der Baureihe 99.77: fünf Kuppelachsen, große Wasserkästen. */
function dampf(alt = false) {
  const f = new Form('lack'), K = 2.2, RK = 0.79, R2 = '#b3261c', M = '#1d2023', NR = alt ? '99 1734' : '99 1785', RO = '#c22d20';
  // Rahmen rot, darunter frei liegendes Triebwerk
  for (const s of [-1, 1]) { f.mit('lack').box(0, 0.5, s * 0.3, 10.1, 0.56, 0.07, R2).box(-0.55, 1.06, s * 0.86, 5.9, 0.12, 0.34, R2); f.mit('guss').nieten([-4.8, 0.98, s * 0.34], [4.8, 0.98, s * 0.34], 34, '#8c1d16', 0.018); }
  f.mit('lack').box(-0.2, 0.98, 0, 7.6, 0.1, 1.5, M);
  // Kessel und die große Rauchkammer mit Tür, Handkreuz und Schild
  f.mit('lack').rohr(0.95, K, 0, 0.68, 3.9, M, 'x', 0.68, 32).mit('guss').rohr(3.5, K, 0, RK, 1.5, '#202326', 'x', RK, 36).rohr(4.27, K, 0, RK + 0.025, 0.08, '#2a2e31', 'x', RK + 0.025, 36).dreh(4.3, K, 0, [[RK - 0.03, 0], [RK - 0.07, 0.05], [0.6, 0.1], [0.36, 0.17], [0, 0.2]], '#24272a', 36, 0, -Math.PI / 2);
  for (const w of [0.4, 1.0, 1.7, 2.3, 3.0, 3.6, 4.3, 4.9, 5.6]) f.box(4.34, K + Math.sin(w) * 0.73 - 0.05, Math.cos(w) * 0.73, 0.08, 0.1, 0.1, '#34393c'); f.box(4.4, K + 0.22, 0.3, 0.05, 0.06, 0.8, '#34393c').box(4.4, K - 0.3, 0.3, 0.05, 0.06, 0.8, '#34393c').mit('stahl').koerper(new THREE.TorusGeometry(0.1, 0.014, 5, 16), 4.54, K - 0.12, 0, '#7d8285', 0, Math.PI / 2);
  f.mit('lack').box(4.52, K + 0.06, 0, 0.02, 0.21, 0.86, '#111315'); if (Form.fein) schild(f, 4.533, K + 0.1, NR, 0.026, '#e6e6e0'); f.mit('messing'); for (const x of [-0.4, 0.8, 2.0]) f.mit('stahl').rohr(x, K, 0, 0.69, 0.05, '#3c4144', 'x', 0.69, 32);
  // Schornstein, vier Dome dicht hintereinander, Pfeife, Lichtmaschine
  f.mit('guss').dreh(3.55, K + 0.7, 0, alt ? [[0.34, 0], [0.26, 0.1], [0.225, 0.2], [0.255, 0.66], [0.295, 0.68], [0.295, 0.78], [0.23, 0.78], [0.2, 0.5]] : [[0.34, 0], [0.27, 0.1], [0.235, 0.2], [0.235, 0.72], [0.265, 0.74], [0.265, 0.82], [0.2, 0.82], [0.18, 0.5]], '#25282b', 24);
  if (alt) { f.rund(0.35, K + 0.56, 0, 0.72, 0.42, 0.62, M, 0.05).rund(0.35, K + 0.96, 0, 0.5, 0.06, 0.4, '#2c3033', 0.02).dreh(2.62, K + 0.6, 0, [[0.16, 0], [0.13, 0.08], [0.17, 0.12], [0.17, 0.3], [0.08, 0.36], [0.08, 0.46], [0, 0.48]], '#2c3033', 14); for (const x of [0.95, 1.15]) f.rohr(x, K + 0.74, 0.12, 0.05, 0.22, '#4a4f52', 'y', 0.05, 10).rohr(x, K + 0.86, 0.12, 0.09, 0.03, '#4a4f52', 'y', 0.09, 12); }
  for (const [x, r, h] of alt ? [[1.75, 0.46, 0.6]] : [[2.35, 0.37, 0.56], [1.52, 0.27, 0.5], [0.86, 0.3, 0.5], [0.18, 0.25, 0.44]]) f.dreh(x, K + 0.58, 0, [[r + 0.06, 0], [r, 0.08], [r, h - 0.06], [r - 0.07, h], [0, h + 0.03]], M, 24);
  f.rohr(-0.32, K + 0.86, 0.16, 0.05, 0.36, '#4a4f52', 'y', 0.05, 10).rohr(-0.32, K + 0.86, -0.16, 0.05, 0.36, '#4a4f52', 'y', 0.05, 10).rund(4.05, K + 0.78, -0.35, 0.36, 0.26, 0.26, '#2c3033', 0.06).dreh(3.05, K + 0.74, 0.3, [[0.16, 0], [0.14, 0.12], [0.07, 0.2], [0, 0.22]], '#2c3033', 14);
  for (const s of [-1, 1]) {
    if (alt) { f.mit('lack').rund(0.82, 1.42, s * 0.94, 3.4, 1.16, 0.53, M, 0.02); f.mit('guss'); for (const y of [1.5, 2.5]) f.nieten([-0.82, y, s * 1.208], [2.46, y, s * 1.208], 40, '#34393c', 0.013); for (const x of [0.28, 1.4, 2.48]) f.nieten([x, 1.5, s * 1.208], [x, 2.5, s * 1.208], 13, '#34393c', 0.013); }
    // Hohe Wasserkästen, darunter rote Leitungen und Umlauf
    f.mit('lack').rund(0.78, 1.45, s * 0.93, 3.1, 1.03, 0.54, M, 0.03).box(-0.4, 1.18, s * 0.93, 0.75, 0.3, 0.54, M); f.mit('guss').nieten([-0.7, 1.53, s * 1.205], [2.26, 1.53, s * 1.205], 30, '#2f3336', 0.013).nieten([-0.7, 2.4, s * 1.205], [2.26, 2.4, s * 1.205], 30, '#2f3336', 0.013);
    f.mit('lack'); for (const [y, x] of [[1.36, 2.2], [1.28, 2.05]]) f.leitung([[-0.7, 1.08, s * 1.12], [0.05, 1.1, s * 1.12], [0.15, y, s * 1.12], [0.5, y, s * 1.12], [x, y, s * 1.12]], 0.024, RO, 6, 14); f.mit('stahl').leitung([[-0.7, 2.62, s * 0.66], [2.7, 2.62, s * 0.66], [4.2, 2.72, s * 0.7]], 0.02, '#8f9497', 6, 6);
    // Zylinder zwischen Laufachse und erster Kuppelachse, Kreuzkopfbahnen
    f.mit('lack').rohr(2.88, 0.62, s * 0.98, 0.33, 0.82, M, 'x', 0.33, 24).rund(2.88, 0.86, s * 0.95, 0.78, 0.5, 0.5, M, 0.06).rohr(2.88, 1.2, s * 0.95, 0.17, 0.98, '#26292c', 'x', 0.17, 16).mit('guss').rohr(3.31, 0.62, s * 0.98, 0.27, 0.06, '#2c3033', 'x', 0.27, 20).rohr(3.42, 0.62, s * 0.98, 0.06, 0.22, '#54595c', 'x', 0.06, 10).mit('stahl').box(2.05, 0.75, s * 0.98, 0.95, 0.05, 0.08, BLANK).box(2.05, 0.44, s * 0.98, 0.95, 0.05, 0.08, BLANK).mit('lack').box(1.55, 0.44, s * 0.98, 0.08, 0.72, 0.1, R2).box(1.0, 1.0, s * 1.02, 1.1, 0.07, 0.08, R2);
    // Luftpumpe rechts, Speisepumpe links
    if (s > 0) { f.mit('guss').rohr(2.72, 2.06, s * 0.98, 0.19, 0.42, '#2b2f32', 'y', 0.19, 16).rohr(2.72, 1.62, s * 0.98, 0.2, 0.38, '#2b2f32', 'y', 0.2, 16).rohr(2.72, 2.34, s * 0.98, 0.08, 0.16, '#3a3f42', 'y', 0.08, 10); for (let q = 0; q < 5; q++) f.rohr(2.72, 1.46 + q * 0.08, s * 0.98, 0.235, 0.025, '#34393c', 'y', 0.235, 16); } else f.mit('guss').rohr(2.72, 1.78, s * 0.96, 0.16, 0.7, '#2b2f32', 'y', 0.16, 14).rund(2.72, 2.12, s * 0.96, 0.4, 0.22, 0.34, '#2b2f32', 0.05);
    // Roter Luftbehälter, Aschkasten, Tritte
    f.mit('lack').rohr(-2.75, 0.84, s * 0.82, 0.2, 1.1, R2, 'x', 0.2, 18).box(-4.35, 0.62, s * 0.95, 1.1, 0.5, 0.12, R2).mit('guss').box(-2.0, 0.42, s * 1.05, 0.42, 0.04, 0.2, EISEN).box(-2.0, 0.74, s * 1.05, 0.42, 0.04, 0.2, EISEN).box(-2.2, 0.42, s * 1.08, 0.03, 0.75, 0.05, EISEN).box(-1.8, 0.42, s * 1.08, 0.03, 0.75, 0.05, EISEN);
    // Vordere Bühne: Streben und Stufen vor der Rauchkammer
    f.box(4.55, 1.04, s * 0.72, 1.0, 0.05, 0.62, '#34393c').leitung([[4.25, 1.72, s * 0.45], [4.98, 1.08, s * 0.5]], 0.03, EISEN, 5, 2); lampen(f, 5.12, 1.28, 0.86, 1); lampen(f, -5.1, 1.34, 0.78, -1);
    // Führerhaus mit Tür und zwei Fenstern
    f.mit('lack').box(-1.93, 1.18, s * 1.17, 2.36, 0.92, 0.05, M).box(-1.93, 2.78, s * 1.17, 2.36, 0.3, 0.05, M); for (const x of [-3.02, -2.18, -1.52, -0.83]) f.box(x, 2.08, s * 1.17, 0.18, 0.72, 0.05, M); f.mit('fenster').box(-1.18, 2.1, s * 1.16, 0.52, 0.68, 0.02, GLAS).mit('guss').box(-2.6, 1.2, s * 1.2, 0.02, 1.55, 0.02, '#4a4f52').mit('stahl').rohr(-2.98, 1.75, s * 1.23, 0.017, 1.1, '#8f9497', 'y', 0.017, 6).rohr(-2.16, 1.75, s * 1.23, 0.017, 1.1, '#8f9497', 'y', 0.017, 6);
    if (alt) f.mit('lack').box(-1.18, 2.06, s * 1.2, 0.66, 0.76, 0.012, M).mit('fenster').koerper(new THREE.CylinderGeometry(0.2, 0.2, 0.02, 20), -1.18, 2.44, s * 1.212, GLAS, Math.PI / 2, 0, 0).mit('messing').koerper(new THREE.TorusGeometry(0.205, 0.014, 5, 22), -1.18, 2.44, s * 1.216, '#6d7073');
    f.mit('lack').box(-1.52, 1.62, s * 1.2, 0.6, 0.15, 0.015, '#111315'); if (Form.fein) schildSeite(f, -1.52, 1.65, s * 1.212, NR, 0.018, '#e6e6e0', s);
  }
  for (const y of [1.16, 1.34, 1.52]) f.mit('guss').box(4.92 - (y - 1.16) * 1.1, y, 0, 0.2, 0.04, 0.6, '#34393c');
  // Pufferbohlen, Schienenräumer, Mittelkupplung
  for (const s of [-1, 1]) f.mit('lack').box(s * 5.12, 0.6, 0, 0.12, 0.46, 2.1, RO).mit('guss').box(s * 5.4, 0.62, 0, 0.5, 0.2, 0.22, SCHWARZ).rohr(s * 5.6, 0.73, 0, 0.2, 0.1, EISEN, 'x', 0.2, 14).box(s * 5.0, 0.14, 0, 0.06, 0.4, 1.9, '#24272a').leitung([[s * 5.18, 0.75, 0.45], [s * 5.34, 0.42, 0.46], [s * 5.4, 0.34, 0.45]], 0.03, SCHWARZ, 5, 8);
  // Führerhaus: Stirnwände, Dach; Kohlenkasten etwas schmaler
  f.mit('lack').box(-0.77, 2.5, 0, 0.05, 0.6, 2.3, M).box(-3.1, 1.18, 0, 0.05, 1.3, 2.3, M).box(-3.1, 2.86, 0, 0.05, 0.25, 2.3, M).mit('fenster').box(-0.74, 2.56, 0.8, 0.02, 0.36, 0.44, GLAS).box(-0.74, 2.56, -0.8, 0.02, 0.36, 0.44, GLAS); f.mit('stahl'); laengs(f, [...kreisbogen(1.24, 3.05, 0.36), [-1.18, 3.0], [1.18, 3.0]], -3.35, -0.55, '#2b2e31'); f.mit('guss').box(-1.9, 3.38, 0, 1.0, 0.1, 0.9, '#33373a');
  f.mit('lack').rund(-4.05, 1.1, 0, 1.85, 1.42, 2.16, M, 0.03).mit('kohle').rund(-4.05, 2.44, 0, 1.6, 0.24, 1.9, '#33353a', 0.08).mit('holz').box(-1.93, 1.14, 0, 2.3, 0.06, 2.1, '#6b4d33').mit('guss').rohr(-0.95, K, 0, 0.66, 0.3, '#24272a', 'x', 0.66, 24); f.mit('licht').rohr(4.42, K + 0.92, 0, 0.12, 0.05, '#ffe9b8', 'x', 0.12, 14).mit('guss').rohr(4.32, K + 0.92, 0, 0.15, 0.16, '#24272a', 'x', 0.15, 14);
  if (Form.fein) for (let i = 0; i < 60; i++) f.mit('kohle').koerper(new THREE.IcosahedronGeometry(0.07 + (i % 5) * 0.014, 0), -4.05 + ((i * 0.618) % 1 - 0.5) * 1.45, 2.69, ((i * 0.414) % 1 - 0.5) * 1.7, ['#3a3c42', '#2c2e33', '#474a51'][i % 3], i, i * 2);
  return f.geometrie();
}
/** Personenwagen der Schmalspurbahn mit offenen Bühnen; die untere Hälfte trägt die Zugfarbe. */
function schmalwagen(gepaeck) {
  const f = new Form(), L = gepaeck ? 9.2 : 13, h = L / 2, i = h - 0.85, B = 1.04; f.mit('stahl').box(0, 0.62, 0, L, 0.2, 1.5, EISEN).mit('holz').box(0, 0.82, 0, L, 0.08, 2.05, '#6b5138');
  f.mit('holz', true).box(0, 0.88, 0, i * 2, 0.85, B * 2, W).mit('holz', true).box(0, 1.73, 0, i * 2, 0.95, B * 2 - 0.01, W).mit('lack').box(0, 1.7, 0, i * 2 + 0.02, 0.04, B * 2 + 0.03, '#22301f'); f.mit('stahl'); laengs(f, [...kreisbogen(1.16, 2.68, 0.42), [-1.1, 2.62], [1.1, 2.62]], -h, h, '#5b5f60');
  if (gepaeck) { fenster(f, B, [-i + 0.7, i - 0.7], 1.85, 0.6, 0.62, '#5a4632'); for (const s of [-1, 1]) f.mit('holz', true).box(0, 0.92, s * (B + 0.02), 1.7, 1.72, 0.03, W).mit('stahl').box(0, 2.62, s * (B + 0.05), 3.4, 0.06, 0.04, EISEN); } else fenster(f, B, Array.from({ length: 9 }, (_, q) => -4.8 + q * 1.2), 1.82, 0.82, 0.76, '#5a4632');
  for (const s of [-1, 1]) { f.mit('stahl'); for (const z of [-0.95, -0.4, 0.4, 0.95]) f.rohr(s * (h - 0.06), 1.4, z, 0.022, 1.05, SCHWARZ, 'y', 0.022, 6); for (const z of [-0.95, 0.95]) f.rohr(s * (h - 0.06), 1.8, z, 0.03, 1.75, SCHWARZ, 'y', 0.03, 6); f.box(s * (h - 0.06), 1.88, 0.68, 0.04, 0.05, 0.56, SCHWARZ).box(s * (h - 0.06), 1.88, -0.68, 0.04, 0.05, 0.56, SCHWARZ).mit('holz').box(s * (i + 0.01), 0.9, 0, 0.04, 1.75, 0.66, '#5b4028').mit('guss').box(s * (h + 0.12), 0.62, 0, 0.3, 0.18, 0.2, SCHWARZ).rohr(s * (h + 0.22), 0.72, 0, 0.17, 0.08, EISEN, 'x', 0.17, 12); for (const z of [-0.95, 0.95]) f.box(s * (h - 0.42), 0.3, z, 0.6, 0.04, 0.24, '#5d6062').box(s * (h - 0.42), 0.55, z, 0.6, 0.04, 0.24, '#5d6062'); }
  f.mit('stahl'); for (const s of [-1, 1]) f.leitung([[-2.4, 0.62, s * 0.7], [-1.2, 0.34, s * 0.7], [1.2, 0.34, s * 0.7], [2.4, 0.62, s * 0.7]], 0.024, EISEN, 5, 10); f.mit('guss'); for (const x of gepaeck ? [0] : [-3.4, 0, 3.4]) f.dreh(x, 3.06, 0, [[0.11, 0], [0.1, 0.1], [0.17, 0.14], [0.14, 0.2], [0, 0.24]], '#4d5153', 10); return f.geometrie();
}
/** Drehgestell: Achsstand a, Spur z, Raddurchmesser steckt in den Achsen. */
function gestell(a, z, y, c = '#2f3336') { const f = new Form('stahl'); for (const s of [-1, 1]) { f.box(0, y, s * z, a + 1.1, 0.2, 0.12, c).mit('guss'); for (const x of [-a / 2, a / 2]) f.rund(x, y - 0.18, s * (z + 0.03), 0.34, 0.36, 0.2, '#24282a', 0.05); f.rund(0, y - 0.12, s * (z + 0.05), 0.6, 0.26, 0.16, '#3c4144', 0.05).mit('stahl'); } f.box(0, y + 0.02, 0, 0.5, 0.2, z * 2, c); return f.geometrie(); }
function achse(r, z, c = '#6f7274') { const f = new Form('stahl'); for (const s of [-1, 1]) f.rohr(0, 0, s * z, r, 0.13, '#83878a', 'z', r, 24).rohr(0, 0, s * (z - 0.055), r + 0.028, 0.03, '#83878a', 'z', r + 0.028, 24).mit('guss').rohr(0, 0, s * (z + 0.07), r * 0.82, 0.02, c, 'z', r * 0.82, 20).rohr(0, 0, s * (z + 0.09), r * 0.3, 0.04, '#4b4f52', 'z', r * 0.3, 10).mit('stahl'); f.rohr(0, 0, 0, 0.08, z * 2, EISEN, 'z', 0.08, 8); return f.geometrie(); }
function speichenrad(r, z, n, g) {
  const f = new Form(); if (!Form.fein) { for (const s of [-1, 1]) f.mit('lack').rohr(0, 0, s * z, r, 0.1, ROT, 'z', r, 20); return f.geometrie(); }
  for (const s of [-1, 1]) { f.mit('stahl').koerper(new THREE.TorusGeometry(r - 0.035, 0.04, 6, 26), 0, 0, s * z, '#8b8d8e').koerper(new THREE.TorusGeometry(r + 0.005, 0.022, 5, 26), 0, 0, s * (z - 0.05), '#8b8d8e').mit('lack').koerper(new THREE.TorusGeometry(r - 0.085, 0.03, 5, 22), 0, 0, s * z, ROT); for (let i = 0; i < n; i++) { const w = i / n * 6.2832; f.koerper(new THREE.BoxGeometry(r - 0.12, 0.05, 0.045), Math.cos(w) * (r - 0.05) / 2, Math.sin(w) * (r - 0.05) / 2, s * z, ROT, 0, 0, w); } f.rohr(0, 0, s * z, 0.09, 0.13, ROT, 'z', 0.09, 12); if (g) { const w = s > 0 ? 0 : Math.PI / 2; f.koerper(new THREE.CylinderGeometry(r - 0.09, r - 0.09, 0.055, 14, 1, false, 0, 1.4), 0, 0, s * z, ROT, Math.PI / 2, 0, w + Math.PI / 2 + 0.87 + Math.PI).mit('stahl').rohr(Math.cos(w) * 0.2, Math.sin(w) * 0.2, s * (z + 0.12), 0.05, 0.2, BLANK, 'z', 0.05, 10); } }
  f.mit('stahl').rohr(0, 0, 0, 0.07, z * 2, EISEN, 'z', 0.07, 8); return f.geometrie();
}
const stange = (l, X) => { const f = new Form('stahl'); f.rund(0, -0.05, 0, l, 0.1, 0.05, BLANK, 0.015); for (const x of X) f.rohr(x, 0, 0, 0.1, 0.075, '#a8acae', 'z', 0.1, 14); return f.geometrie(); };
const treib = (l = 2.2) => { const f = new Form('stahl'); f.koerper(new THREE.BoxGeometry(l, 0.11, 0.05), l / 2, 0, 0, BLANK).rohr(0, 0, 0, 0.12, 0.08, '#a8acae', 'z', 0.12, 14).rund(l, -0.13, 0, 0.24, 0.26, 0.14, '#a8acae', 0.02); return f.geometrie(); };

// ---------- Flotte ----------
const BAU = {
  er20: () => er20(1), er20b: () => er20(2), abteil: () => abteil(), steuer, dosto: () => dosto(false), dostoS: () => dosto(true), dostoSB: () => dosto(true, true), mireokopf: () => mireo(false), mireokopfP: () => mireo(true), desirokopf: () => desiro(false), desirokopfS: () => desiro(true), deskopf1: () => desiro(false, 1), deskopf1S: () => desiro(true, 1), mireomitte: () => mireoMitte(false), mireomitteP: () => mireoMitte(true), shuttle0: () => shuttle(0), shuttle1: () => shuttle(1), talentkopf: talent, talentmitte: () => talentMitte(false), talentmitteP: () => talentMitte(true), traxxP: () => traxx(0), traxxGP: () => traxx(1), contA: () => containerwagen(false), contB: () => containerwagen(true), kessel: kesselwagen, dampf, schmalwagen: () => schmalwagen(false), schmalgepaeck: () => schmalwagen(true),
  etkopf: () => etkopf(false, false), etkopfS: () => etkopf(false, true), akkukopf: () => etkopf(true, false), akkukopfS: () => etkopf(true, true), etmitte: () => etmitte(false), akkumitte: () => etmitte(true), etmitteP: () => etmitte(false, true), akkumitteP: () => etmitte(true, true), unterarm, oberarm, wippe,
  traxxIP: () => traxx(2), dostoI: () => dosto(false, false, true), dostoIS: () => dosto(true, false, true), dampf7: () => dampf(true), dampf4: ivk, br232: b232, v100, abteilG: () => abteil(GRUEN), icekopf: iceKopf, icemitte: () => iceMitte(false), icemitteP: () => iceMitte(true), vectronP: vectron, komfort: () => komfort(false), komfortS: () => komfort(true),
  g_ivk: ivkGestell, g_drei: gestell3, a_drei: () => achse(0.525, 0.75), g_v100: () => gestell(2.3, 1.06, 0.6, '#8a8f91'), a_v100: () => achse(0.5, 0.75), g_ice: () => gestell(2.5, 1.0, 0.46, '#5f666a'), rad4: () => speichenrad(0.38, 0.4, 8, true), kuppel4: () => stange(1.62, [-0.7, 0.7]), treib4: () => treib(1.62),
  g_lok: () => gestell(2.7, 1.02, 0.5), g_wagen: () => gestell(2.5, 1.0, 0.46), g_schmal: () => gestell(1.3, 0.62, 0.36), a_lok: () => achse(0.55, 0.75), a_wagen: () => achse(0.46, 0.75), a_schmal: () => achse(0.375, 0.4), rad: () => speichenrad(0.4, 0.4, 9, true), lauf: () => speichenrad(0.275, 0.4, 8, false), kuppel: () => stange(4.15, [-2, -1, 0, 1, 2]), treib: () => treib(),
};
STADTBAHN.forEach((C, i) => { BAU[`tram${i}k`] = () => tramKopf(i, false); BAU[`tram${i}q`] = () => tramKopf(i, true); BAU[`tram${i}m`] = () => tramMitte(i, false); BAU[`tram${i}p`] = () => tramMitte(i, true); });
const ET_WAGEN = ['etkopf', 'etkopfS', 'akkukopf', 'akkukopfS', 'etmitte', 'akkumitte', 'etmitteP', 'akkumitteP'];
const NEU4 = ['mireokopf', 'mireokopfP', 'desirokopf', 'desirokopfS', 'dostoSB', 'contA', 'contB', 'kessel', 'deskopf1', 'deskopf1S', 'mireomitte', 'mireomitteP', 'shuttle0', 'shuttle1', 'talentkopf', 'talentmitte', 'talentmitteP'];
const NEU6 = ['abteilG', 'icekopf', 'icemitte', 'icemitteP', 'komfort', 'komfortS', 'dostoI', 'dostoIS'];
const PLATZ = { ...Object.fromEntries(STADTBAHN.flatMap((_, i) => 'kqmp'.split('').map(c => [`tram${i}${c}`, 60]))), ...Object.fromEntries(NEU6.map(n => [n, 48])), g_ivk: 40, rad4: 80, kuppel4: 80, treib4: 80, g_drei: 40, a_drei: 120, g_v100: 40, a_v100: 80, g_ice: 160, ...Object.fromEntries(NEU4.map(n => [n, 40])), contA: 90, contB: 90, kessel: 150, traxxP: 24, traxxGP: 24, unterarm: 60, oberarm: 60, wippe: 60, ...Object.fromEntries(ET_WAGEN.map(n => [n, 48])), er20: 24, er20b: 24, abteil: 96, steuer: 24, dosto: 72, dostoS: 24, dampf: 20, schmalwagen: 80, schmalgepaeck: 20, g_lok: 160, g_wagen: 520, g_schmal: 200, a_lok: 320, a_wagen: 1040, a_schmal: 400, rad: 100, lauf: 40, kuppel: 40, treib: 40 };
/** Achsen je Drehgestell: [Drehgestell, Achse, Radius, halber Achsstand] */
const UNTEN = { ...Object.fromEntries(NEU6.map(n => [n, [n.startsWith('ice') ? 'g_ice' : 'g_wagen', 'a_wagen', 0.46, 1.25]])), traxxIP: ['g_lok', 'a_lok', 0.55, 1.3], vectronP: ['g_lok', 'a_lok', 0.55, 1.5], br232: ['g_drei', 'a_drei', 0.525, 1.85, true], v100: ['g_v100', 'a_v100', 0.5, 1.15], ...Object.fromEntries(NEU4.map(n => [n, ['g_wagen', 'a_wagen', 0.46, 1.25]])), traxxP: ['g_lok', 'a_lok', 0.55, 1.3], traxxGP: ['g_lok', 'a_lok', 0.55, 1.3], ...Object.fromEntries(ET_WAGEN.map(n => [n, ['g_wagen', 'a_wagen', 0.46, 1.25]])), er20: ['g_lok', 'a_lok', 0.55, 1.35], er20b: ['g_lok', 'a_lok', 0.55, 1.35], abteil: ['g_wagen', 'a_wagen', 0.46, 1.25], steuer: ['g_wagen', 'a_wagen', 0.46, 1.25], dosto: ['g_wagen', 'a_wagen', 0.46, 1.25], dostoS: ['g_wagen', 'a_wagen', 0.46, 1.25], schmalwagen: ['g_schmal', 'a_schmal', 0.375, 0.65], schmalgepaeck: ['g_schmal', 'a_schmal', 0.375, 0.65] };
const lack = new THREE.Color(), M = new THREE.Matrix4(), T = new THREE.Matrix4(), K = new THREE.Matrix4(), A = [], B = [];
export const WAGENFARBEN = ['#33502f', '#2f4a30', '#374f2c', '#2c4631'], KISTEN = ['#7a2f22', '#27507a', '#b9bcb8', '#2f6b48', '#c06a1f', '#4b5257', '#8f1f24', '#d0c9b4', '#1f6f86'];
/** Zugzielanzeigen: Name des Netzes „L:<Kopf>:<Linie>“. */
const ZIELE = { mireokopf: mireoZiel, mireokopfP: mireoZiel, desirokopf: desiroZiel, desirokopfS: desiroZiel, dostoSB: dostoZiel, deskopf1: desiroZiel, deskopf1S: desiroZiel, shuttle0: shuttleZiel(0), shuttle1: shuttleZiel(1), talentkopf: talentZiel, ...Object.fromEntries(STADTBAHN.map((_, i) => [`tram${i}k`, t => tramZiel(i)(t)])) };
export class Flotte {
  constructor(szene) {
    this.szene = szene; this.netze = {}; this.nahweite = 220;
  }
  /** Baut eine Bauart erst, wenn sie gebraucht wird. */
  netz(n, fein) {
    const name = fein ? n : n + '_f'; if (this.netze[name]) return this.netze[name];
    for (const q of [false, true]) { Form.fein = q; const g = n.startsWith('L:') ? (ZIELE[n.split(':')[1]] ?? linienschild)(n.split(':')[2]) : BAU[n](), z = PLATZ[n] ?? 24, m = new THREE.InstancedMesh(g, stoffFlotte, z); m.livree = new THREE.InstancedBufferAttribute(new Float32Array(z * 3).fill(1), 3); g.setAttribute('livree', m.livree); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.count = 0; this.szene.add(m); this.netze[q ? n : n + '_f'] = m; }
    const nah = this.netze[n], g = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(this.netze[n + '_f'].geometry.attributes)) g.setAttribute(k, k === 'livree' ? nah.livree : a); g.setIndex(this.netze[n + '_f'].geometry.index); this.szene.add(vertreten(nah, g)); return this.netze[name];
  }
  dazu(n, matrix, farbe) { const m = this.netz(n, this.fein); if (m.count >= m.instanceMatrix.count) return; if (farbe) { lack.set(farbe); m.livree.setXYZ(m.count, lack.r, lack.g, lack.b); } m.setMatrixAt(m.count++, matrix); }
  /** Lage eines Körpers auf zwei Punkten der Schiene. */
  lage(a, b, aus) { const dx = a[0] - b[0], dy = a[1] - b[1], dz = a[2] - b[2], l = Math.hypot(dx, dy, dz) || 1, x = dx / l, y = dy / l, z = dz / l, h = Math.hypot(x, z) || 1; return aus.set(x, -x * y / h, -z / h, (a[0] + b[0]) / 2 - U.x, y, h, 0, (a[1] + b[1]) / 2, z, -z * y / h, x / h, (a[2] + b[2]) / 2 - U.z, 0, 0, 0, 1); }
  zeichnen(zuege, blick, mehr) {
    for (const m of Object.values(this.netze)) m.count = 0; const p = blick.p;
    for (const z of zuege) {
      z.mitte(A); const d = Math.hypot(A[0] - p.x, A[2] - p.z); z.weit = d; if (d > 3200) continue; const farbe = WAGENFARBEN[z.id % 4], umZ = z.um ? -1 : 1;
      z.T.wagen.forEach((w, i) => { const um = z.T.gueter || z.T.umsetzen ? (i ? z.gedreht : z.lokRueck) ? -1 : 1 : umZ;
        z.fahrzeug(i, A, B); const mx = (A[0] + B[0]) / 2, my = (A[1] + B[1]) / 2, mz = (A[2] + B[2]) / 2; if (!blick.sieht(mx, my + 2, mz, 18)) return; const e = Math.hypot(mx - p.x, my - p.y, mz - p.z); this.fein = e < this.nahweite; if (w[4]) for (let q = 0; q < 5; q++) [A[q], B[q]] = [B[q], A[q]]; this.lage(A, B, M); this.dazu(w[0], M, w[0].startsWith('cont') ? KISTEN[(z.id * 5 + i * 7) % KISTEN.length] : w[0] === 'kessel' ? KESSEL[(z.id * 3 + (i * i >> 1)) % KESSEL.length] : farbe); if (e > 900) return;
        if (z.T.strom) { if (w[0].endsWith('P')) this.buegel(z); } if ((w[0].includes('kopf') || ZIELE[w[0]]) && e < 260) { const l = 'L:' + (ZIELE[w[0]] ? w[0] : 'et') + ':' + z.linie; this.dazu(l, M); if (w[0].startsWith('shuttle')) { T.makeRotationY(Math.PI); T.premultiply(M); this.dazu(l, T); } }
        if (w[0] === 'dampf' || w[0] === 'dampf7') return this.raeder(z, um); if (w[0] === 'dampf4') return this.raeder4(z, um, e);
        const [g, a, r, h, drei] = UNTEN[w[0]], win = -z.winkel / r * um; for (const q of w[5] === undefined || w[5] === 'AB' ? [A, B] : w[5] === 'B' ? [B] : []) { const s = Math.sign((A[0] - B[0]) * q[3] + (A[2] - B[2]) * q[4]) || 1; K.set(q[3] * s, 0, -q[4] * s, q[0] - U.x, 0, 1, 0, q[1], q[4] * s, 0, q[3] * s, q[2] - U.z, 0, 0, 0, 1); this.dazu(g, K); if (e < 400) for (const x of drei ? [-h, 0, h] : [-h, h]) { T.makeRotationZ(win).setPosition(x, r, 0); T.premultiply(K); this.dazu(a, T); } }
      });
    }
    mehr?.(this);
    for (const m of Object.values(this.netze)) { m.visible = m.count > 0; if (m.count) for (const a of [m.instanceMatrix, m.livree]) { a.clearUpdateRanges(); a.addUpdateRange(0, m.count * a.itemSize); a.needsUpdate = true; } }
  }
  /** Stromabnehmer: Die Schleifleiste liegt am Draht an oder ruht auf dem Dach. */
  buegel(z) {
    const x0 = 6.0, y0 = 4.16, b = z.buegel * z.buegel * (3 - 2 * z.buegel), Y = 4.36 + (DRAHT - 4.36) * b, X = 5.15 + 0.15 * (1 - b), dx = X - x0, dy = Y - 0.1 - y0, d = Math.hypot(dx, dy), [l1, l2] = ARM, a = Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)))), w = Math.atan2(dy, dx), u = w - a > -0.02 && dx > 0 ? w - a : w + (dx < 0 ? a : -a), k = Math.max(0.02, Math.sin(u) * l1), kx = x0 + Math.cos(u) * l1, ky = y0 + k; // Knie zeigt zur Zugmitte
    const an = (n, x, y, dreh) => { T.makeRotationZ(dreh).setPosition(x, y, 0); T.premultiply(M); this.dazu(n, T); }; an('unterarm', x0, y0, Math.atan2(k, kx - x0)); an('oberarm', kx, ky, Math.atan2(Y - 0.1 - ky, X - kx)); an('wippe', X, Y, 0);
  }
  /** IV K: zwei Triebgestelle, jedes mit zwei gekuppelten Achsen; das vordere steht gedreht, damit die Zylinder in der Mitte liegen. */
  raeder4(z, um, e) {
    for (const [q, vorn] of [[A, 1], [B, -1]]) { const s = (Math.sign((A[0] - B[0]) * q[3] + (A[2] - B[2]) * q[4]) || 1) * -vorn; K.set(q[3] * s, 0, -q[4] * s, q[0] - U.x, 0, 1, 0, q[1], q[4] * s, 0, q[3] * s, q[2] - U.z, 0, 0, 0, 1); this.dazu('g_ivk', K); const w = z.winkel / 0.38 * um * vorn * (z.lokRueck ? -1 : 1), an = (n, x, y, t, dreh) => { T.makeRotationZ(dreh).setPosition(x, y, t); T.premultiply(K); this.dazu(n, T); }; for (const x of [-0.7, 0.7]) an('rad4', x, 0.38, 0, w); if (e > 400) continue; for (const t of [-1, 1]) { const p = w + (t > 0 ? 0 : Math.PI / 2), cx = Math.cos(p) * 0.18, cy = Math.sin(p) * 0.18; an('kuppel4', cx, 0.38 + cy, t * 0.56, 0); const kx = cx + Math.sqrt(1.62 * 1.62 - (0.05 - cy) ** 2); an('treib4', cx - 0.7, 0.38 + cy, t * 0.64, Math.atan2(0.05 - cy, kx - cx)); } }
  }
  raeder(z, um) {
    if (z.lokRueck) um = -um; const w = -z.winkel / 0.4 * um, an = (n, x, y, q, dreh = 0) => { T.makeRotationZ(dreh).setPosition(x, y, q); T.premultiply(M); this.dazu(n, T); }; for (const x of [-2, -1, 0, 1, 2]) an('rad', x, 0.4, 0, w); for (const x of [-3.8, 3.8]) an('lauf', x, 0.275, 0, -z.winkel / 0.275 * um);
    for (const s of [-1, 1]) { const p = w + (s > 0 ? 0 : Math.PI / 2), cx = Math.cos(p) * 0.2, cy = Math.sin(p) * 0.2; an('kuppel', cx, 0.4 + cy, s * 0.56); const kx = cx + Math.sqrt(2.2 * 2.2 - (0.22 - cy) ** 2); an('treib', cx, 0.4 + cy, s * 0.64, Math.atan2(0.22 - cy, kx - cx)); }
  }
}
export { lampen, schild, schildSeite, fenster, ZIFFERN, laengs, puffer, stirn, kreisbogen, SCHWARZ, EISEN, BLANK, ETLICHT, SCHEIBE };
