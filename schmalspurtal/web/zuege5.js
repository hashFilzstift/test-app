// Weitere Triebzüge für Sachsen: Dieseltriebwagen nach Stadler Regio-Shuttle und Elektrozug nach Bombardier Talent 2. Form und Farben an Fotos angelehnt, ohne Logos.
import * as THREE from 'three';
import { Form } from './form.js';
import { laengs, SCHWARZ, EISEN, ETLICHT, SCHEIBE } from './fahrzeuge.js';
import { Bug, buegelRahmen, fahrerTuer, ring, spiegeln, lippe } from './zuege4.js';

// ---------- Regio-Shuttle: ein Wagen mit zwei Führerständen ----------
export const SHUTTLE = { lang: 25.5, zapfen: 17.2 };
const SB = 1.45, SN = -SHUTTLE.lang / 2 + 0.25, SQ = [[1.42, 0.5], [SB, 0.75], [SB, 2.85], [1.38, 3.15], [1.12, 3.5], [0.8, 3.68]];
/** 0 weiß und grün mit orangen Türen wie im Vogtland, 1 gelb und petrol wie in der Lausitz. */
const SF = [{ haut: '#d3d6d5', seite: '#d3d6d5', rock: '#2f7f4b', tuer: '#d98a1c', unten: '#555c60' }, { haut: '#dfa313', seite: '#cfd2d1', rock: '#1f6a66', tuer: '#dfa313', unten: '#1f6a66' }];
const SBUG = new Bug(SN, [[0.16, 0.28, 1.28, 0.7], [0.04, 0.7, 1.4, 0.7], [0, 1.15, 1.44, 0.75], [0.05, 1.6, SB, 0.8], [0.3, 2.3, SB, 0.9], [0.68, 3.0, 1.42, 0.95], [0.92, 3.32, 1.28, 0.85], [1.35, 3.56, 1.02, 0.5], [2.1, 3.7, 0.8, 0.01]], 1.66, [[1.72, 1.2], [2.3, 1.24], [2.9, 1.2], [3.2, 1.1], [3.36, 0.95], [3.7, 0.5]], 0.0, 0.1);
export function shuttle(art) {
  const C = SF[art], f = new Form(), k = new Form(), b = SBUG, n = SN, xb = n + b.tief, B = SB, rock = new THREE.Color(C.rock), haut = new THREE.Color(C.haut), unten = new THREE.Color(C.unten);
  f.mit('lack'); if (art) { laengs(f, ring(SQ), xb, n + 3.5, C.haut); laengs(f, ring(SQ), n + 3.5, -n - 3.5, C.seite); laengs(f, ring(SQ), -n - 3.5, -xb, C.haut); } else laengs(f, ring(SQ), xb, -xb, C.seite); for (const s of [-1, 1]) f.box(0, 0.42, s * (B - 0.01), -xb * 2, 0.42, 0.05, C.rock); f.mit('stahl').box(0, 3.64, 0, -xb * 2, 0.06, 1.6, '#a9afb0');
  // Führerstand: große, fast gerade Scheibe, runde Lampen, darunter die offene Kupplung
  b.huelle(k, xb, (y, u) => y < 0.62 ? unten : y < 0.86 ? rock : haut, C.haut, C.haut); const g = (y, q) => b.u(y, Math.max(0.05, b.maske(y) - q)); b.feld(k, 'guss', 1.7, 3.36, y => -g(y, 0.0), y => g(y, 0.0), '#15191b', 0.01, 12, 12); b.feld(k, 'fenster', 2.06, 3.1, y => -g(y, 0.07), y => g(y, 0.07), SCHEIBE, 0.018, 9, 12); b.feld(k, 'guss', 1.78, 2.02, y => -g(y, 0.07), y => g(y, 0.07), '#2b3236', 0.018, 2, 8);
  b.feld(k, 'guss', 0.66, 1.16, y => b.u(y, -0.78), y => b.u(y, 0.78), '#0a0b0c', 0.012, 4, 8); k.mit('guss').rund(n - 0.06, 0.74, 0, 0.5, 0.3, 0.46, '#4b5256', 0.04).rohr(n - 0.34, 0.9, 0.07, 0.11, 0.1, '#767d80', 'x', 0.06, 12); lippe(k, n + 0.16, 0.2, 0.34, 1.22, C.unten); b.feld(k, 'guss', 1.36, 1.5, y => b.u(y, -0.56), y => b.u(y, -0.12), '#6c7477', 0.012, 2, 3); if (Form.fein) for (let i = 0; i < 4; i++) b.feld(k, 'guss', 1.375 + i * 0.03, 1.39 + i * 0.03, y => b.u(y, -0.53), y => b.u(y, -0.15), '#2b3033', 0.018, 1, 3);
  for (const s of [-1, 1]) { const P = (z, y, r, c, a, d) => { const q = b.ort(y, b.u(y, s * z), d); k.mit(a).rohr(q[0], q[1], q[2], r, 0.03, c, 'x', r, 16); }; P(0.98, 1.47, 0.135, '#1b1f21', 'guss', 0.012); P(0.98, 1.47, 0.1, '#fff0c8', 'licht', 0.03); b.feld(k, 'guss', 1.2, 1.3, ...(s > 0 ? [y => b.u(y, 0.86), y => b.u(y, 1.1)] : [y => b.u(y, -1.1), y => b.u(y, -0.86)]), '#1b1f21', 0.012, 1, 3); P(0.98, 1.25, 0.04, '#8e1a14', 'guss', 0.03); }
  { const q = b.ort(3.24, 0, 0.03); k.mit('licht').rohr(q[0], q[1], 0, 0.055, 0.03, '#fff0c8', 'x', 0.055, 10); } if (Form.fein) k.mit('guss').leitung([0, 0.5, 1].map(t => { const y = 1.82 + 0.95 * t; return b.ort(y, b.u(y, 0.2 + 0.75 * t), 0.06); }), 0.02, '#0d0f10', 5, 8);
  if (art) b.band(k, 'lack', C.rock, n + 0.9, n + 3.5, 1.32, 1.47, 0.008, 8, 1), b.band(k, 'lack', C.rock, n + 0.9, n + 3.5, 1.17, 1.22, 0.008, 8, 1);
  b.band(k, 'guss', '#15191b', n + 1.25, n + 2.1, x => 2.02, x => 2.55 + Math.min(0.42, (x - n - 1.25) * 1.1), 0.01, 6, 2); b.band(k, 'fenster', SCHEIBE, n + 1.33, n + 2.03, x => 2.09, x => 2.5 + Math.min(0.4, (x - n - 1.33) * 1.1), 0.016, 5, 2);
  f.form(k, 0, 0, 0, 0); f.form(k, 0, 0, 0, Math.PI);
  // Zwei breite Türen je Seite, dazwischen das Fensterband mit den schrägen Streben dahinter
  const T = 5.3, BA = [[n + 3.55, -T - 0.8], [-T + 0.8, T - 0.8], [T + 0.8, -n - 3.55]];
  for (const s of [-1, 1]) {
    for (const [a, e] of BA) { f.mit('guss').box((a + e) / 2, 1.42, s * (B + 0.002), e - a, 1.24, 0.012, '#14181a'); const m = Math.max(1, Math.round((e - a) / 1.75)), w = (e - a) / m; for (let i = 0; i < m; i++) { const x = a + (i + 0.5) * w, z = s * (B + 0.01), v = i % 2 ? 0.16 : -0.16, W = w / 2 - 0.07; f.mit('fenster').viereck(...spiegeln(s, [[x - W + Math.max(0, v), 1.5, z], [x + W + Math.min(0, v), 1.5, z], [x + W - Math.max(0, v), 2.58, z], [x - W - Math.min(0, v), 2.58, z]]), ETLICHT); } }
    for (const x of [-T, T]) { f.mit('lack').box(x, 0.5, s * (B + 0.003), 1.62, 2.72, 0.016, C.tuer); for (const q of [-1, 1]) f.mit('guss').rund(x + q * 0.34, 1.06, s * (B + 0.014), 0.4, 1.6, 0.02, '#15191b', 0.01).mit('fenster').rund(x + q * 0.34, 1.1, s * (B + 0.02), 0.32, 1.52, 0.02, ETLICHT, 0.01); f.mit('guss').box(x, 0.52, s * (B + 0.014), 0.025, 2.3, 0.014, SCHWARZ).box(x, 0.4, s * (B - 0.06), 1.3, 0.05, 0.2, EISEN); }
  }
  f.mit('guss').box(0, 0.22, 0, 8.6, 0.36, 2.5, '#2c3134'); for (const x of [-8, 8]) f.box(x, 0.66, 0, 6, 0.2, 2.4, '#2c3134'); for (const [x, l] of [[-7.4, 4.2], [6.6, 4.8]]) { f.mit('stahl').rund(x, 3.66, 0, l, 0.26, 1.6, '#c3c7c6', 0.1); if (Form.fein) for (const q of [-1, 0, 1]) f.mit('guss').rohr(x + q * 1.2, 3.93, 0, 0.4, 0.03, '#565d61', 'y', 0.4, 16); } f.mit('guss').rohr(-3.2, 3.9, 0.5, 0.08, 0.5, '#2b2f31', 'y', 0.08, 10); return f.geometrie();
}
export const shuttleZiel = art => t => SBUG.anzeige(t, 1.8, 2.0, 0.6, art ? '#d7dc3c' : '#ff9a2e', 0.024);

// ---------- Talent 2 in Rot, vierteilig ----------
export const TALENT = { lang: 20.1, zapfen: 15.9, mitte: 12.15 }, TALENT_MITTE = 16.0;
const AB = 1.44, AN = -TALENT.mitte, AR = ring([[1.4, 0.55], [AB, 0.8], [AB, 2.85], [1.36, 3.15], [1.14, 3.5], [0.82, 3.74]]), AH = '#ad161c', AW = '#d0d2d0', AG = '#5d656a', AS = '#14181a';
const ABUG = new Bug(AN, [[0.3, 0.55, 1.28, 1.2], [0.1, 0.85, 1.38, 1.25], [0, 1.25, 1.43, 1.35], [0.06, 1.7, AB, 1.45], [0.32, 2.2, AB, 1.5], [0.72, 2.75, 1.42, 1.5], [1.08, 3.12, 1.32, 1.3], [1.5, 3.42, 1.14, 1.0], [2.0, 3.63, 0.95, 0.5], [2.7, 3.76, 0.82, 0.01]], 1.86, [[1.92, 0.68], [2.05, 0.84], [2.6, 1.02], [3.0, 1.12], [3.3, 1.08], [3.55, 0.95], [3.76, 0.8]], 0.03, 0.12);
function talentSeite(f, x0, x1, T) {
  const B = AB, G = []; let a = x0; for (const t of [...T, null]) { const e = t === null ? x1 : t - 0.74; if (e - a > 0.5) G.push([a, e]); a = t + 0.74; }
  for (const s of [-1, 1]) { f.mit('lack').box((x0 + x1) / 2, 0.55, s * (B - 0.012), x1 - x0, 0.42, 0.05, AW); for (const [p, e] of G) { f.mit('guss').box((p + e) / 2, 1.5, s * (B + 0.002), e - p, 1.22, 0.012, AS); const m = Math.max(1, Math.round((e - p) / 1.15)), w = (e - p) / m; for (let i = 0; i < m; i++) f.mit('fenster').rund(p + (i + 0.5) * w, 1.6, s * (B + 0.008), w - 0.1, 1.02, 0.018, ETLICHT, 0.008); } for (const x of T) { f.mit('lack').box(x, 0.56, s * (B + 0.005), 1.42, 2.3, 0.024, '#c9ccca'); for (const q of [-1, 1]) f.mit('guss').rund(x + q * 0.34, 1.1, s * (B + 0.014), 0.4, 1.56, 0.02, AS, 0.01).mit('fenster').rund(x + q * 0.34, 1.14, s * (B + 0.02), 0.32, 1.48, 0.02, ETLICHT, 0.01); f.mit('guss').box(x, 0.56, s * (B + 0.014), 0.025, 2.28, 0.014, SCHWARZ).box(x, 0.46, s * (B - 0.06), 1.3, 0.05, 0.2, EISEN); } f.mit('lack').box((x0 + x1) / 2, 2.84, s * (B + 0.002), x1 - x0, 0.06, 0.012, AW); }
}
function talentDach(f, x0, x1) { const k = Math.max(1, Math.round((x1 - x0) / 2.7)), w = (x1 - x0) / k; for (let i = 0; i < k; i++) { const x = x0 + (i + 0.5) * w; f.mit('stahl').rund(x, 3.72, 0, w - 0.35, 0.42, 1.75, ['#5a5f5c', '#666b67', '#50565a'][i % 3], 0.12); if (Form.fein) for (const s of [-1, 1]) for (let j = 0; j < 6; j++) f.mit('guss').box(x - w * 0.32 + j * w * 0.125, 3.84, s * 0.88, 0.14, 0.2, 0.02, '#2b3033'); } }
export function talent() {
  const f = new Form(), b = ABUG, n = AN, xb = n + b.tief, h = TALENT.zapfen / 2 - 0.12, B = AB, rot = new THREE.Color(AH), weiss = new THREE.Color(AW); f.mit('lack'); laengs(f, AR, xb, h, AH); f.mit('stahl').box((xb + h) / 2, 3.7, 0, h - xb, 0.06, 1.6, '#4b5155');
  b.huelle(f, xb, y => y < 0.72 ? weiss : rot, AG, AG); const g = (y, q) => b.u(y, Math.max(0.05, b.maske(y) - q)); // graue Haube, darin die dunkle Scheibe
  b.feld(f, 'guss', 1.98, 3.24, y => -g(y, 0.17), y => g(y, 0.17), AS, 0.012, 11, 12); b.feld(f, 'fenster', 2.06, 2.96, y => -g(y, 0.24), y => g(y, 0.24), SCHEIBE, 0.02, 9, 12);
  for (const s of [-1, 1]) { const L = (a, e) => s > 0 ? [y => b.u(y, a(y)), y => b.u(y, e(y))] : [y => b.u(y, -e(y)), y => b.u(y, -a(y))], t = y => (y - 1.42) / 0.48; b.feld(f, 'guss', 1.42, 1.9, ...L(y => 0.72 + 0.1 * t(y), y => 1.0 + 0.16 * t(y)), AS, 0.014, 5, 5); for (const y of [1.55, 1.73]) { const q = b.ort(y, b.u(y, s * (0.9 + 0.1 * t(y))), 0.03); f.mit('licht').rohr(q[0], q[1], q[2], 0.075, 0.03, '#fff0c8', 'x', 0.075, 12); } b.feld(f, 'guss', 0.74, 1.06, ...L(y => 0.78, y => 1.14), '#23282b', 0.014, 3, 4); if (Form.fein) for (let i = 0; i < 5; i++) b.feld(f, 'guss', 0.77 + i * 0.058, 0.795 + i * 0.058, ...L(y => 0.8, y => 1.12), '#6a7276', 0.022, 1, 3); b.feld(f, 'guss', 1.28, 1.35, ...L(y => 0.3, y => 0.55), AS, 0.014, 1, 2); }
  b.feld(f, 'guss', 0.66, 1.18, y => b.u(y, -0.66), y => b.u(y, 0.66), '#090a0b', 0.012, 4, 8); f.mit('guss').rund(n - 0.06, 0.78, 0, 0.5, 0.34, 0.5, '#31373a', 0.04).rohr(n - 0.34, 0.95, 0.1, 0.12, 0.1, '#5d6468', 'x', 0.07, 12).rohr(n - 0.33, 0.95, -0.12, 0.1, 0.06, '#121415', 'x', 0.1, 12).box(n + 1.6, 0.3, 0, 2.2, 0.4, 2.3, '#1c1f21');
  lippe(f, n + 0.02, 0.22, 0.56, 1.2, '#1c1f21'); { const q = b.ort(3.38, 0, 0.03); b.feld(f, 'guss', 3.28, 3.46, -0.13, 0.13, AS, 0.014, 2, 3); f.mit('licht').rohr(q[0], q[1], 0, 0.07, 0.03, '#fff0c8', 'x', 0.07, 12); } if (Form.fein) { f.mit('guss').leitung([0, 0.5, 1].map(t => { const y = 1.98 + 0.75 * t; return b.ort(y, b.u(y, -0.02 + 0.5 * t), 0.055); }), 0.02, '#0d0f10', 5, 8); b.fuge(f, [[1.86, 0.34], [1.62, 0.31], [1.36, 0.3]], '#5c0d11', 0.009); }
  // Graues Feld hinter dem Führerstand, schräg begrenzt, dann das Fensterband
  b.band(f, 'guss', '#4a5257', n + 2.75, n + 4.5, 1.5, x => 1.6 + 1.24 * Math.min(1, (x - n - 2.75) / 0.9), 0.005, 9, 3); fahrerTuer(f, B, n + 3.95, AH, 0.84); talentSeite(f, n + 4.55, h - 0.1, [n + 9.2, n + 15.4]); for (const s of [-1, 1]) f.mit('lack').box(n + 6.6, 2.92, s * (B - 0.005), 3.6, 0.07, 0.03, '#d9b21c');
  f.mit('guss').box(h + 0.1, 0.72, 0, 0.36, 2.9, 2.2, '#1b1e20').box(1.6, 0.28, 0, 9.4, 0.4, 2.4, '#2c3134'); talentDach(f, n + 3.2, h - 0.5); return f.geometrie();
}
export function talentMitte(buegel) {
  const f = new Form(), h = TALENT_MITTE / 2 - 0.12; f.mit('lack'); laengs(f, AR, -h, h, AH); f.mit('stahl').box(0, 3.7, 0, h * 2, 0.06, 1.6, '#4b5155'); talentSeite(f, -h + 0.1, h - 0.1, [-3.4, 3.4]); f.mit('guss').box(h + 0.1, 0.72, 0, 0.36, 2.9, 2.2, '#1b1e20').box(0, 0.28, 0, 10.4, 0.4, 2.4, '#2c3134'); talentDach(f, -h + 0.5, buegel ? 2.4 : h - 0.5); if (buegel) buegelRahmen(f); return f.geometrie();
}
export const talentZiel = t => ABUG.anzeige(t, 3.0, 3.2, 0.62, '#ff8a22', 0.022);
