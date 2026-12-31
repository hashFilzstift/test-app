// Fahrzeuge der Etappe 4: Akku-Triebzug Mireo, Desiro 642, Ellok der TRAXX-Familie, Container- und Kesselwagen. Form und Farben an Fotos angelehnt, ohne Logos.
import * as THREE from 'three';
import { Form } from './form.js';
import { DRAHT, ZIFFERN, laengs, puffer, stirn, kreisbogen, SCHWARZ, EISEN, BLANK, ETLICHT, SCHEIBE } from './fahrzeuge.js';

const stufe = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, NP = 0.8;
/** Gewölbter Bug nach −x. N: [Rücksprung der Mitte, Höhe, halbe Breite, Tiefe der Ecke], K: Rand der dunklen Maske [Höhe, halbe Breite], M0: ihre Unterkante. */
class Bug {
  constructor(n0, N, M0, K, holm = 0.08, kuppe = 0.16) { Object.assign(this, { n0, N, M0, K, holmMax: holm, kuppe }); this.y0 = N[0][1]; this.y1 = N.at(-1)[1]; this.tief = N.at(-1)[0]; }
  bei(y) { const N = this.N; let i = 0; while (i < N.length - 2 && y > N[i + 1][1]) i++; const p = N[Math.max(0, i - 1)], a = N[i], b = N[i + 1], q = N[Math.min(N.length - 1, i + 2)], h = b[1] - a[1], t = Math.max(0, Math.min(1, (y - a[1]) / h)); return [0, 2, 3].map(k => { const m0 = (b[k] - p[k]) / (b[1] - p[1] || 1) * h, m1 = (q[k] - a[k]) / (q[1] - a[1] || 1) * h, t2 = t * t, t3 = t2 * t; return a[k] * (2 * t3 - 3 * t2 + 1) + m0 * (t3 - 2 * t2 + t) + b[k] * (3 * t2 - 2 * t3) + m1 * (t3 - t2); }); }
  grund(y, u) { const [x, B, c] = this.bei(y), w = Math.min(1, Math.abs(u)) * Math.PI / 2, q = Math.sin(w) ** NP, o = this.y1; return [this.n0 + x + c * (1 - Math.max(0, Math.cos(w)) ** NP), y + this.kuppe * stufe(o - 0.8, o - 0.15, y) * (1 - 0.55 * stufe(o - 0.12, o, y)) * (1 - q * q), Math.sign(u) * B * q]; }
  u(y, z) { return Math.sign(z) * Math.asin(Math.min(1, (Math.abs(z) / this.bei(y)[1]) ** (1 / NP))) / (Math.PI / 2); }
  richtung(o, y, u) { const e = 0.015, a0 = Math.max(this.y0, y - 0.02), a1 = Math.min(this.y1, y + 0.02), a = o(y, Math.max(-1, u - e)), b = o(y, Math.min(1, u + e)), p = o(a0, u), q = o(a1, u), x = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], z = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], n = [x[1] * z[2] - x[2] * z[1], x[2] * z[0] - x[0] * z[2], x[0] * z[1] - x[1] * z[0]], l = Math.hypot(...n) || 1; return n.map(v => v / l); }
  ort(y, u, d = 0) { const p = this.grund(y, u); if (!d) return p; const n = this.richtung((a, b) => this.grund(a, b), y, u); return [p[0] + n[0] * d, p[1] + n[1] * d, p[2] + n[2] * d]; }
  feld(f, art, y0, y1, u0, u1, c, d = 0, ny = 6, nu = 8) {
    if (!Form.fein) { ny = Math.max(1, ny >> 1); nu = Math.max(2, nu >> 1); } const bunt = typeof c === 'function' ? c : null, F = bunt ? null : new THREE.Color(c), w = v => typeof v === 'function' ? v : () => v, U0 = w(u0), U1 = w(u1), D = w(d), o = (y, u) => this.ort(y, u, D(y, u)); f.mit(art);
    const R = Array.from({ length: ny + 1 }, (_, i) => { const y = y0 + (y1 - y0) * i / ny; return Array.from({ length: nu + 1 }, (_, j) => { const u = U0(y) + (U1(y) - U0(y)) * j / nu; return [o(y, u), this.richtung(o, y, u), F ?? bunt(y, u)]; }); });
    for (let i = 0; i < ny; i++) for (let j = 0; j < nu; j++) { const A = R[i][j], B = R[i][j + 1], C = R[i + 1][j + 1], E = R[i + 1][j]; for (const [p, n, q] of [A, B, C, A, C, E]) { f.p.push(...p); f.n.push(...n); f.c.push(q.r, q.g, q.b); f.a.push(f.art); } }
  }
  /** Halbe Breite der Maske; unten je nach rund bogenförmig. */
  maske(y) { const K = this.K, [a0, b0] = K[0]; if (y < a0) return b0 * Math.max(0, (y - this.M0) / (a0 - this.M0)) ** 0.45; let i = 0; while (i < K.length - 2 && y > K[i + 1][0]) i++; const [a, b] = K[i], [c, e] = K[i + 1]; return b + (e - b) * Math.min(1, (y - a) / (c - a)); }
  rand(y) { return this.u(y, this.maske(y)); }
  holm(y, u) { const e = this.rand(y), t = Math.max(0, Math.min(1, (Math.abs(u) - e) / (1 - e))); return this.holmMax * stufe(this.M0, this.M0 + 0.4, y) * (1 - 0.75 * stufe(this.y1 - 0.45, this.y1, y)) * (1 - t) ** 1.6; }
  /** Hülle: unten geschlossen, neben der Maske die Holme, seitlich bis xb verlängert, dazu die Maske selbst. */
  huelle(f, xb, farbe, maskenfarbe, kante) {
    const { y0, y1, M0 } = this, r = y => this.rand(y), h = (y, u) => this.holm(y, u); this.feld(f, 'lack', y0, M0, -1, 1, farbe, 0, 12, 26);
    for (const s of [-1, 1]) {
      this.feld(f, 'lack', M0, y1, s > 0 ? r : -1, s > 0 ? 1 : y => -r(y), farbe, h, 22, 12); const m = Form.fein ? 24 : 10, K = Array.from({ length: m + 1 }, (_, i) => { const y = M0 + (y1 - M0) * (i / m) ** 1.5, u = s * r(y); return [this.ort(y, u, h(y, u)), this.ort(y, u, -0.01)]; });
      for (let i = 0; i < m; i++) if (s > 0) f.viereck(K[i][1], K[i][0], K[i + 1][0], K[i + 1][1], kante); else f.viereck(K[i][0], K[i][1], K[i + 1][1], K[i + 1][0], kante);
      const S = Array.from({ length: 23 }, (_, i) => y0 + (y1 - y0) * i / 22).map(y => { const p = this.ort(y, s); return [p, [xb + 0.02, y, p[2]]]; }), c = y => typeof farbe === 'function' ? farbe(y, 1) : farbe; for (let i = 0; i + 1 < S.length; i++) { const q = c((S[i][0][1] + S[i + 1][0][1]) / 2); if (s > 0) f.viereck(S[i][0], S[i][1], S[i + 1][1], S[i + 1][0], q); else f.viereck(S[i][1], S[i][0], S[i + 1][0], S[i + 1][1], q); }
    }
    this.feld(f, 'lack', M0, y1, y => -r(y), r, maskenfarbe, 0.004, 22, 14);
  }
  schrift(f, text, y, w, h, c, d) { const n = [...text].reduce((s, z) => s + (z === ' ' ? 2 : 4), -1), x = (a, z) => this.ort(a, this.u(a, z), d); let o = 0; for (const z of text) { if (z === ' ') { o += 2; continue; } for (let q = 0; q < 15; q++) if (ZIFFERN[z]?.[q] === '1') { const a = y - h * (Math.floor(q / 3) + 1), v = (o + q % 3 - n / 2) * w; f.viereck(x(a, v), x(a, v + w * 0.92), x(a + h * 0.92, v + w * 0.92), x(a + h * 0.92, v), c); } o += 4; } }
  anzeige(text, y0, y1, b) { const f = new Form(); this.feld(f, 'guss', y0, y1, y => this.u(y, -b), y => this.u(y, b), '#0b0d0e', 0.03, 2, 6); f.mit('licht'); this.schrift(f, text, y1 - 0.035, 0.032, (y1 - y0 - 0.07) / 5, '#ffab3a', 0.042); return f.geometrie(); }
}
const spiegeln = (s, P) => s > 0 ? P : [P[1], P[0], P[3], P[2]];
const ring = R => [...R, ...R.map(([z, y]) => [-z, y]).reverse()];
/** Einzelnes Fenster mit dunklem Rahmen auf beiden Seiten. */
function scheiben(f, B, X, y, h, rahmen = '#15181a') { for (const s of [-1, 1]) for (const [x, b] of X) f.mit('guss').rund(x, y - 0.03, s * (B + 0.002), b + 0.08, h + 0.08, 0.024, rahmen, 0.01).mit('fenster').rund(x, y, s * (B + 0.01), b, h, 0.024, ETLICHT, 0.01); }
function fahrerTuer(f, B, x, c, y0 = 0.9) { for (const s of [-1, 1]) { f.mit('guss').box(x, y0 - 0.02, s * (B + 0.001), 0.74, 2.0, 0.012, '#8d9394').mit('lack').box(x, y0, s * (B + 0.005), 0.69, 1.96, 0.014, c).mit('guss').rund(x + 0.06, y0 + 1.12, s * (B + 0.008), 0.36, 0.66, 0.024, '#15181a', 0.012).mit('fenster').rund(x + 0.06, y0 + 1.15, s * (B + 0.014), 0.3, 0.6, 0.024, SCHEIBE, 0.012).mit('guss').box(x - 0.24, y0 + 0.5, s * (B + 0.016), 0.03, 0.7, 0.025, '#5c6265').box(x, y0 - 0.32, s * (B - 0.12), 0.5, 0.05, 0.22, EISEN); } }

// ---------- Mireo mit Akku ----------
export const MIREO = { lang: 23.28, zapfen: 18.93, mitte: 13.815 };
const MB = 1.4, MW = '#c9cdcf', MG = '#5b9c3a', MN = -MIREO.mitte, MR = ring([[1.3, 0.62], [MB, 0.85], [MB, 2.9], [1.33, 3.2], [1.12, 3.55], [0.8, 3.8]]);
const MBUG = new Bug(MN, [[0.36, 0.46, 1.16, 1.5], [0.14, 0.8, 1.3, 1.5], [0, 1.2, 1.37, 1.5], [0.05, 1.55, MB, 1.55], [0.24, 1.9, MB, 1.65], [0.58, 2.28, MB, 1.75], [0.98, 2.68, MB, 1.75], [1.38, 3.05, 1.37, 1.6], [1.85, 3.42, 1.2, 1.2], [2.35, 3.66, 0.98, 0.7], [3.0, 3.82, 0.8, 0.01]], 2.06, [[2.16, 0.5], [2.45, 0.66], [2.9, 0.88], [3.2, 0.99], [3.42, 1.0], [3.6, 0.88], [3.82, 0.66]], 0.09);
export function mireo(buegel) {
  const f = new Form(), b = MBUG, n = MN, xb = n + b.tief, h = MIREO.zapfen / 2 - 0.12, B = MB; f.mit('lack'); laengs(f, MR, xb, h, MW); f.mit('stahl').box((xb + h) / 2, 3.78, 0, h - xb, 0.05, 1.5, '#5b6165');
  b.huelle(f, xb, MW, '#14181b', '#aeb4b6'); const g = y => b.u(y, Math.max(0.05, b.maske(y) - 0.07)); b.feld(f, 'fenster', 2.2, 3.16, y => -g(y), g, SCHEIBE, 0.016, 10, 12);
  // Maul mit Kupplung, schwarzer Räumer, schmale Scheinwerfer
  b.feld(f, 'guss', 0.62, 1.56, y => b.u(y, -0.5 - 0.17 * y), y => b.u(y, 0.5 + 0.17 * y), '#0c0d0e', 0.008, 6, 8); f.mit('guss').rohr(n + 0.02, 1.02, 0, 0.1, 0.5, '#2b2f32', 'x', 0.1, 10).rund(n - 0.24, 0.84, 0, 0.3, 0.36, 0.62, '#23272a', 0.04).rohr(n - 0.41, 1.02, 0.1, 0.1, 0.08, '#4a5053', 'x', 0.07, 12).box(n + 0.95, 0.24, 0, 1.0, 0.3, 2.1, '#141618').box(n + 2.1, 0.42, 0, 1.6, 0.4, 2.0, '#1a1d1f');
  for (const s of [-1, 1]) { const L = (a, e) => s > 0 ? [y => b.u(y, a(y)), y => b.u(y, e(y))] : [y => b.u(y, -e(y)), y => b.u(y, -a(y))], t = y => (y - 1.68) / 0.2, a = y => 0.72 + 0.12 * t(y) ** 2, e = y => 0.86 + 0.34 * t(y) ** 0.6, d = 0.014; b.feld(f, 'fenster', 1.68, 1.88, ...L(a, e), '#22282b', d, 5, 6); b.feld(f, 'licht', 1.74, 1.83, ...L(y => 0.8, y => 0.95), '#ffefc6', d + 0.01, 2, 3); b.feld(f, 'guss', 1.79, 1.85, ...L(y => 0.98, y => 1.08), '#9a1c15', d + 0.01, 2, 2); }
  if (Form.fein) f.leitung([0, 0.5, 1].map(t => { const y = 2.24 + 0.6 * t; return b.ort(y, b.u(y, 0.12 - 0.5 * t), 0.05); }), 0.014, SCHWARZ, 5, 6);
  fahrerTuer(f, B, n + 3.55, '#c4c8ca'); f.mit('guss'); for (const s of [-1, 1]) f.box(xb, 0.7, s * (B + 0.001), 0.02, 2.4, 0.012, '#8d9394');
  // Vier Fenster, zwei Türen, Lüftungsschürze über dem vorderen Drehgestell
  const T = [n + 11.6, n + 17.0], F = []; for (let i = 0; i < 4; i++) F.push([n + 5.35 + i * 1.6, 1.32]); F.push([n + 13.3, 1.0], [n + 14.45, 1.0], [n + 15.55, 0.85], [n + 18.6, 1.1], [n + 20.3, 1.2]); scheiben(f, B, F, 1.72, 0.92);
  for (const s of [-1, 1]) { for (const x of T) { f.mit('lack').box(x, 0.56, s * (B + 0.004), 1.42, 2.28, 0.03, '#dfe2e3').box(x, 0.58, s * (B + 0.01), 1.3, 2.2, 0.03, MG); for (const q of [-1, 1]) f.mit('guss').rund(x + q * 0.32, 1.42, s * (B + 0.018), 0.36, 1.16, 0.026, '#17201c', 0.012).mit('fenster').rund(x + q * 0.32, 1.46, s * (B + 0.024), 0.29, 1.08, 0.026, ETLICHT, 0.012); f.mit('guss').box(x, 0.58, s * (B + 0.018), 0.03, 2.18, 0.02, SCHWARZ).box(x, 0.48, s * (B - 0.06), 1.3, 0.05, 0.2, EISEN); } f.mit('lack').rund(-9.4, 0.72, s * (B + 0.01), 3.0, 0.26, 0.1, '#b9bec0', 0.04).box(1.2, 0.34, s * (B - 0.08), 11.6, 0.5, 0.06, '#a9aeb0'); }
  // Akkus und Technik: unter dem Boden und als dunkle Reihe auf dem Dach
  f.mit('guss').box(1.2, 0.3, 0, 11.4, 0.5, 2.5, '#2a2e31').box(h + 0.1, 0.72, 0, 0.36, 2.9, 2.2, '#1b1e20'); const D0 = n + 3.6, D1 = buegel ? 1.6 : h - 0.5, k = Math.round((D1 - D0) / 2.4), w = (D1 - D0) / k; for (const s of [-1, 1]) f.mit('guss').box((D0 + D1) / 2, 3.78, s * 0.92, D1 - D0, 0.3, 0.1, '#25292c'); for (let i = 0; i < k; i++) f.mit('stahl').rund(D0 + (i + 0.5) * w, 3.82, 0, w - 0.25, i % 3 === 1 ? 0.28 : 0.4, 1.6, i % 2 ? '#3a4044' : '#2e3336', 0.06);
  if (buegel) buegelRahmen(f); return f.geometrie();
}
export const mireoZiel = t => MBUG.anzeige(t, 3.2, 3.4, 0.62);
/** Unterbau des beweglichen Stromabnehmers, passend zu Flotte.buegel. */
function buegelRahmen(f, x = 5.2) { f.mit('stahl').box(x, 3.88, 0, 3.4, 0.07, 1.5, '#5d6468'); for (const a of [x - 0.85, x + 0.85]) for (const z of [-0.5, 0.5]) f.mit('guss').rohr(a, 4.02, z, 0.06, 0.2, '#6b3324', 'y', 0.05, 8); f.mit('stahl').box(x, 4.12, 0.5, 1.9, 0.05, 0.06, EISEN).box(x, 4.12, -0.5, 1.9, 0.05, 0.06, EISEN).box(x + 0.8, 4.12, 0, 0.08, 0.06, 1.1, EISEN); }

// ---------- Desiro 642 ----------
export const DESIRO = { lang: 20.85, zapfen: 16, mitte: 12.85 };
const DB = 1.415, DR = '#a5161c', DW = '#cfd1cf', DG = '#565d61', DN = -DESIRO.mitte, DQ = [[1.39, 0.95], [DB, 1.0], [DB, 2.75], [1.33, 3.05], [1.1, 3.38], [0.82, 3.55]];
const DBUG = new Bug(DN, [[0.3, 0.4, 1.18, 1.35], [0.08, 0.72, 1.3, 1.45], [0, 1.05, 1.37, 1.55], [0.12, 1.45, DB, 1.7], [0.42, 1.95, DB, 1.9], [0.86, 2.4, DB, 2.0], [1.36, 2.8, 1.4, 1.9], [1.9, 3.13, 1.29, 1.55], [2.5, 3.38, 1.1, 0.95], [3.4, 3.57, 0.82, 0.01]], 0.98, [[1.03, 0.98], [1.5, 1.04], [2.0, 1.1], [2.5, 1.14], [2.9, 1.1], [3.2, 0.98], [3.4, 0.82], [3.57, 0.66]], 0.05, 0.13);
/** Seitenfarbe von unten nach oben: graue Schürze, weißer Streifen, rot. */
const desiroFarbe = (() => { const g = new THREE.Color(DG), w = new THREE.Color(DW), r = new THREE.Color(DR); return y => y < 0.94 ? g : y < 1.06 ? w : r; })();
export function desiro(erste) {
  const f = new Form(), b = DBUG, n = DN, xb = n + b.tief, h = DESIRO.zapfen / 2 - 0.12, B = DB; f.mit('lack'); laengs(f, ring(DQ), xb, h, DR); f.mit('stahl').box((xb + h) / 2, 3.5, 0, h - xb, 0.08, 1.75, '#8d9599'); for (const s of [-1, 1]) f.mit('lack').box((xb + h) / 2, 0.98, s * (B + 0.003), h - xb, 0.11, 0.014, DW).box((xb + h) / 2, 0.5, s * (B - 0.02), h - xb, 0.48, 0.05, DG);
  b.huelle(f, xb, desiroFarbe, '#6f777b', '#7d1013'); const g = (y, q) => b.u(y, Math.max(0.05, b.maske(y) - q)); b.feld(f, 'fenster', 1.86, 3.04, y => -g(y, 0.1), y => g(y, 0.1), SCHEIBE, 0.016, 12, 14); b.feld(f, 'guss', 1.12, 1.8, y => -g(y, 0.12), y => g(y, 0.12), '#1b1f22', 0.014, 6, 12); b.feld(f, 'lack', 0.5, 0.94, -0.62, 0.62, '#26292c', 0.02, 4, 10);
  for (const s of [-1, 1]) { const L = (a, e) => s > 0 ? [y => b.u(y, a), y => b.u(y, e)] : [y => b.u(y, -e), y => b.u(y, -a)]; b.feld(f, 'licht', 1.22, 1.34, ...L(0.6, 0.78), '#ffe9b8', 0.03, 2, 3); b.feld(f, 'guss', 1.4, 1.48, ...L(0.66, 0.78), '#9a1c15', 0.03, 2, 3); }
  f.mit('guss').rohr(n - 0.05, 0.98, 0, 0.1, 0.4, '#2b2f32', 'x', 0.1, 10).rund(n - 0.26, 0.82, 0, 0.26, 0.32, 0.6, '#23272a', 0.04).box(n + 1.6, 0.2, 0, 1.9, 0.4, 1.9, '#1c1f21'); if (Form.fein) for (const q of [-1, 1]) f.leitung([0, 0.5, 1].map(t => { const y = 1.9 + 0.55 * t; return b.ort(y, b.u(y, q * 0.15 + 0.35 - 0.6 * t), 0.045); }), 0.014, SCHWARZ, 5, 6);
  // Dreieckfenster am Führerstand, dann das durchgehende dunkle Band; Tür mit hohen Scheiben
  const T = n + 12.2, BA = [[n + 4.7, T - 0.85], [T + 0.85, h - 0.35]]; for (const s of [-1, 1]) {
    const z = s * (B + 0.006); f.mit('fenster').viereck(...spiegeln(s, [[n + 2.55, 1.72, z], [n + 4.35, 1.72, z], [n + 4.35, 2.62, z], [n + 3.45, 2.62, z]]), SCHEIBE);
    for (const [a, e] of BA) { const m = Math.round((e - a) / 1.5), w = (e - a) / m; f.mit('guss').box((a + e) / 2, 1.6, s * (B + 0.002), e - a, 1.12, 0.012, '#15181a'); for (let i = 0; i < m; i++) f.mit('fenster').rund(a + (i + 0.5) * w, 1.68, s * (B + 0.008), w - 0.12, 0.96, 0.02, ETLICHT, 0.01); }
    if (erste) f.mit('lack').box(n + 7.2, 2.76, s * (B + 0.004), 4.9, 0.07, 0.014, '#d9b21c');
    f.mit('lack').box(T, 0.52, s * (B + 0.004), 1.42, 2.3, 0.03, '#b9bcbb'); for (const q of [-1, 1]) f.mit('guss').rund(T + q * 0.33, 0.98, s * (B + 0.012), 0.42, 1.66, 0.026, '#15181a', 0.012).mit('fenster').rund(T + q * 0.33, 1.02, s * (B + 0.018), 0.34, 1.58, 0.026, ETLICHT, 0.012); f.mit('guss').box(T, 0.54, s * (B + 0.014), 0.03, 2.24, 0.02, SCHWARZ);
  }
  f.mit('guss').box(h + 0.1, 0.72, 0, 0.36, 2.7, 2.2, '#1b1e20').box(-0.5, 0.26, 0, 8.6, 0.3, 2.4, '#2c3134').rohr(1.2, 3.72, 0.4, 0.09, 0.5, '#2b2f31', 'y', 0.08, 10); for (const x of [-6.4, 0.2, 5.4]) f.mit('stahl').rund(x, 3.55, 0, x < -6 ? 3.2 : 2.6, 0.22, 1.6, '#a9a7a4', 0.07).mit('guss').rohr(x - 0.6, 3.78, 0, 0.42, 0.03, '#4b5053', 'y', 0.42, 16).rohr(x + 0.6, 3.78, 0, 0.42, 0.03, '#4b5053', 'y', 0.42, 16);
  return f.geometrie();
}
export const desiroZiel = t => DBUG.anzeige(t, 2.84, 3.04, 0.6);

// ---------- Ellok der TRAXX-Familie: 146 im Nahverkehr, 185 im Güterverkehr ----------
const LOK = [{ haut: '#b3151c', stirn: '#b3151c', band: '#d5d6d2', nr: '146 017', dach: '#8b9195', unten: '#3b4145', seite: '#b3151c' }, { haut: '#93b31c', stirn: '#a9aead', band: null, nr: '185 532', dach: '#85898b', unten: '#3f4548', seite: '#8f9595' }];
export function traxx(art) {
  const F = LOK[art], f = new Form(), n = -8.93, B = 1.475, x0 = n + 1.15, Q = [[B, 1.0], [B, 3.0], [1.33, 3.5], [1.02, 3.78]]; f.mit('lack'); laengs(f, ring(Q), x0, -x0, F.haut);
  if (F.seite !== F.haut) for (const s of [-1, 1]) f.box(0, 1.2, s * (B + 0.003), 12.6, 1.78, 0.012, F.seite); for (const s of [-1, 1]) f.mit('lack').box(0, 0.92, s * (B - 0.01), 17.0, 0.26, 0.05, F.unten);
  // Dachschräge mit Lüftergittern
  for (const s of [-1, 1]) for (let i = 0; i < 8; i++) { const x = -5.6 + i * 1.6, P = (y, d) => [0, y, s * (y < 3.5 ? B - (y - 3) / 0.5 * 0.145 : 1.33 - (y - 3.5) / 0.28 * 0.31) + s * d]; const q = (a, y) => { const p = P(y, 0.012); return [a, p[1] + 0.004, p[2]]; }; f.mit('guss').viereck(...spiegeln(s, [q(x - 0.74, 3.05), q(x + 0.74, 3.05), q(x + 0.74, 3.5), q(x - 0.74, 3.5)]), i % 3 ? '#4d5357' : '#5c6367'); if (Form.fein) for (let k = 1; k < 6; k++) { const y = 3.05 + k * 0.075, p = P(y, 0.022); f.box(x, p[1] - 0.012, p[2], 1.44, 0.02, 0.03, '#33383b'); } }
  const kopf = new Form(), R = [[n + 0.03, 0.98, 1.1, B, 0.9], [n, 1.35, 1.12, B, 0.92], [n + 0.05, 2.1, 1.13, B, 0.94], [n + 0.36, 3.12, 1.08, B - 0.02, 0.8], [n + 0.52, 3.42, 1.0, 1.36, 0.66], [n + 0.75, 3.62, 0.9, 1.22, 0.5], [n + 1.05, 3.76, 0.8, 1.04, 0.12]];
  const p = stirn(kopf, R, x0 + 0.02, (i, vorn) => ['lack', vorn && i < 3 && F.stirn !== F.haut ? F.haut : F.haut]);
  if (F.stirn !== F.haut) { p('lack', 1.52, 2.1, -1.02, 1.02, -1.02, 1.02, F.stirn, 0.01); p('lack', 2.1, 2.24, -1.02, 1.02, -1.02, 1.02, F.stirn, 0.01); } if (F.band) for (const s of [-1, 1]) { const a = 0.24, e = 1.02; p('lack', 1.62, 1.92, s > 0 ? a : -e, s > 0 ? e : -a, s > 0 ? a : -e, s > 0 ? e : -a, F.band, 0.012); }
  p('guss', 2.26, 3.14, -1.04, 1.04, -1.0, 1.0, '#191c1f', 0.01); for (const s of [-1, 1]) { const a = 0.045, e = 0.98; p('fenster', 2.32, 3.06, s > 0 ? a : -e, s > 0 ? e : -a, s > 0 ? a : -(e - 0.05), s > 0 ? e - 0.05 : -a, SCHEIBE, 0.022); p('guss', 1.28, 1.48, s > 0 ? 0.6 : -1.04, s > 0 ? 1.04 : -0.6, s > 0 ? 0.6 : -1.04, s > 0 ? 1.04 : -0.6, '#20262a', 0.014); kopf.mit('licht').rohr(n - 0.03, 1.38, s * 0.9, 0.07, 0.03, '#ffe9b8', 'x', 0.07, 12).rohr(n - 0.03, 1.38, s * 0.73, 0.055, 0.03, '#c8261c', 'x', 0.055, 12); if (Form.fein) kopf.mit('guss').koerper(new THREE.BoxGeometry(0.02, 0.62, 0.02), n + 0.13, 2.5, s * 0.42, SCHWARZ, s * -0.42, 0, -0.29); }
  p('guss', 2.12, 2.24, -0.14, 0.14, -0.14, 0.14, '#20262a', 0.014); kopf.mit('licht').rohr(n + 0.02, 2.18, 0, 0.05, 0.03, '#ffe9b8', 'x', 0.05, 12); nummer(p, F.nr, art ? 1.46 : 1.5, 0.017, art ? '#1b1e21' : '#e4e4df');
  kopf.mit('guss').box(n + 0.12, 0.62, 0, 0.3, 0.38, 2.7, '#2b3034').box(n + 0.1, 0.16, 0, 0.12, 0.46, 2.3, '#33393d'); puffer(kopf, n + 0.02);
  for (const s of [-1, 1]) { kopf.mit('guss').box(n + 2.05, 1.06, s * (B + 0.002), 0.72, 1.98, 0.012, '#2b2f32').mit('lack').box(n + 2.05, 1.08, s * (B + 0.006), 0.67, 1.94, 0.014, F.haut).mit('fenster').box(n + 1.4, 2.2, s * (B + 0.004), 0.42, 0.66, 0.014, SCHEIBE).mit('stahl').rohr(n + 1.62, 1.95, s * (B + 0.06), 0.02, 1.7, BLANK, 'y', 0.02, 6).rohr(n + 2.48, 1.95, s * (B + 0.06), 0.02, 1.7, BLANK, 'y', 0.02, 6).mit('guss').box(n + 2.05, 0.4, s * 1.36, 0.55, 0.05, 0.2, EISEN).box(n + 2.05, 0.7, s * 1.36, 0.55, 0.05, 0.2, EISEN); }
  f.form(kopf, 0, 0, 0, 0); f.form(kopf, 0, 0, 0, Math.PI);
  f.mit('guss').rund(0, 0.3, 0, 5.2, 0.72, 2.6, '#2c3033', 0.1).box(0, 0.86, 0, 17.4, 0.2, 2.5, '#2f3437'); f.mit('stahl').box(0, 3.72, 0, -x0 * 2, 0.08, 2.0, F.dach).rund(0.2, 3.8, 0, 5.4, 0.16, 1.7, '#6f767a', 0.05); buegelRahmen(f);
  // Zweiter Stromabnehmer, abgesenkt
  f.mit('stahl').box(-5.2, 3.88, 0, 3.4, 0.07, 1.5, '#5d6468').box(-5.2, 4.12, 0.5, 1.9, 0.05, 0.06, EISEN).box(-5.2, 4.12, -0.5, 1.9, 0.05, 0.06, EISEN).box(-5.3, 4.24, 0, 1.7, 0.07, 0.1, '#5a6165').box(-5.3, 4.32, 0, 1.7, 0.05, 0.08, '#6a7175').box(-5.15, 4.36, 0, 0.3, 0.04, 1.6, '#3a3f42'); for (const x of [-6.05, -4.35]) for (const z of [-0.5, 0.5]) f.mit('guss').rohr(x, 4.02, z, 0.06, 0.2, '#6b3324', 'y', 0.05, 8);
  if (Form.fein) f.mit('guss').leitung([[-3.6, 4.05, 0.4], [0, 4.12, 0.4], [3.6, 4.05, 0.4]], 0.03, '#7a5a3a', 6, 8); return f.geometrie();
}
function nummer(p, text, y, w, c) { if (!Form.fein) return; const n = [...text].reduce((s, z) => s + (z === ' ' ? 2 : 4), -1); let o = 0; for (const z of text) { if (z === ' ') { o += 2; continue; } for (let q = 0; q < 15; q++) if (ZIFFERN[z]?.[q] === '1') { const a = y - w * 1.15 * (Math.floor(q / 3) + 1) + 0.03, v = (o + q % 3 - n / 2) * w; p('lack', a, a + w * 1.08, v, v + w * 0.94, v, v + w * 0.94, c, 0.02); } o += 4; } }

// ---------- Güterwagen ----------
export function containerwagen(drei) {
  const f = new Form(), h = 9.25; f.mit('stahl'); for (const s of [-1, 1]) f.box(0, 0.86, s * 1.18, h * 2, 0.28, 0.14, '#4a4038').box(s * h, 0.86, 0, 0.2, 0.3, 2.5, '#4a4038'); f.box(0, 0.84, 0, h * 2, 0.22, 0.5, '#3f3730'); for (let i = -4; i <= 4; i++) f.box(i * 2.1, 0.92, 0, 0.16, 0.14, 2.3, '#4a4038'); for (const s of [-1, 1]) puffer(f, s * h);
  const kiste = (x, l, c, livree) => { const b = 1.22, y = 1.16, t = 2.55; f.mit('lack', livree).box(x, y, 0, l, t, b * 2, c); if (!Form.fein) return; f.mit('lack', livree); const m = Math.round(l / 0.42); for (const s of [-1, 1]) for (let i = 1; i < m; i++) f.box(x - l / 2 + i * l / m, y + 0.16, s * (b + 0.004), 0.16, t - 0.32, 0.03, c); for (const e of [-1, 1]) { for (const z of [-1, 1]) f.box(x + e * (l / 2 - 0.07), y, z * (b - 0.05), 0.17, t + 0.02, 0.16, c); f.mit('stahl'); for (const z of [-0.75, -0.3, 0.3, 0.75]) f.rohr(x + e * (l / 2 + 0.03), y + t / 2, z, 0.022, t - 0.3, '#9da3a5', 'y', 0.022, 6); f.mit('lack', livree); } };
  if (drei) { kiste(-6.15, 6.02, '#ffffff', true); kiste(0, 6.02, '#8b3a24', false); kiste(6.15, 6.02, '#ffffff', true); } else { kiste(-3.08, 12.15, '#ffffff', true); kiste(6.15, 6.02, '#8d8a80', false); } return f.geometrie();
}
export function kesselwagen() {
  const f = new Form(), h = 7.75, r = 1.42, y = 2.66, c = '#a5a49c'; f.mit('stahl'); for (const s of [-1, 1]) f.box(0, 0.86, s * 0.95, h * 2, 0.26, 0.14, '#3a3f42').box(s * h, 0.86, 0, 0.18, 0.3, 2.4, '#3a3f42'); f.box(0, 0.86, 0, h * 2, 0.2, 0.4, '#33383b'); for (const s of [-1, 1]) puffer(f, s * h);
  f.mit('lack').rohr(0, y, 0, r, 13.4, c, 'x', r, 28); for (const s of [-1, 1]) f.dreh(s * 6.7, y, 0, [[r, 0], [r * 0.96, 0.16], [r * 0.8, 0.36], [r * 0.5, 0.5], [0, 0.56]], c, 24, 0, s * -Math.PI / 2); for (const x of [-4.4, -1.5, 1.5, 4.4]) f.rohr(x, y, 0, r + 0.015, 0.09, '#8b8a84', 'x', r + 0.015, 28); f.mit('stahl'); for (const s of [-1, 1]) f.box(s * 5.2, 1.08, 0, 0.7, 0.72, 2.2, '#3a3f42');
  f.mit('guss').rohr(0, y + r + 0.12, 0, 0.36, 0.26, '#5d5f5c', 'y', 0.36, 14).box(0, y + r - 0.02, 0.42, 5.6, 0.05, 0.5, '#4d5254').box(0, y + r - 0.02, -0.42, 5.6, 0.05, 0.5, '#4d5254'); if (Form.fein) { for (const s of [-1, 1]) for (const z of [-0.2, 0.2]) f.rohr(-0.6 + z, 2.1, s * (r + 0.1), 0.02, 2.4, '#4d5254', 'y', 0.02, 6); for (const s of [-1, 1]) for (let i = 0; i < 7; i++) f.box(-0.6, 1.1 + i * 0.32, s * (r + 0.1), 0.4, 0.025, 0.03, '#4d5254'); f.mit('lack'); for (const s of [-1, 1]) f.box(3.0, 1.95, s * (r - 0.12), 0.6, 0.42, 0.24, '#d8761c'); } return f.geometrie();
}
