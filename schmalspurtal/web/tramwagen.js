// Straßenbahnwagen: moderne Gelenkwagen in den Farben der Städte und kantige Tatra-Wagen. Form und Farben nach Fotos, ohne Logos und Namen.
import * as THREE from 'three';
import { Form } from './form.js';
import { laengs, SCHWARZ, EISEN, ETLICHT, SCHEIBE } from './fahrzeuge.js';
import { Bug, ring } from './zuege4.js';
import { STADTBAHN } from './stadtbahn.js';

const LICHT = '#fff0c8';
const beide = F => { for (const s of [-1, 1]) F(s); }, H = 3.05;
const schnitt = B => ring([[B - 0.05, 0.28], [B, 0.55], [B, H - 0.45], [B - 0.07, H - 0.15], [B - 0.3, H + 0.02]]);
/** Seitenwand: Fensterband, Türen, Schürze. */
function seite(f, C, x0, x1, T) {
  const B = C.B, mi = (x0 + x1) / 2, l = x1 - x0; beide(s => {
    f.mit('lack').box(mi, 0.28, s * (B - 0.02), l, C.art ? 0.5 : 0.2, 0.05, C.rock).mit('guss').box(mi, 1.02, s * (B + 0.002), l, 1.28, 0.012, '#14181a');
    if (C.strich) f.mit('lack').box(mi, C.art ? 0.86 : 2.34, s * (B + 0.006), l, C.art ? 0.09 : 0.06, 0.012, C.strich);
    const n = Math.max(1, Math.round(l / 1.5)), w = l / n; for (let i = 0; i < n; i++) { const x = x0 + (i + 0.5) * w; if (T.some(t => Math.abs(t - x) < 0.5 + w / 2 - 0.1)) continue; f.mit('fenster').box(x, 1.1, s * (B + 0.007), w - 0.16, 1.1, 0.014, ETLICHT); }
    for (const t of T) { f.mit('lack').box(t, 0.34, s * (B + 0.01), 1.3, 2.06, 0.016, C.tuer); for (const q of [-0.32, 0.32]) f.mit('fenster').box(t + q, 0.62, s * (B + 0.02), 0.46, 1.62, 0.014, ETLICHT); f.mit('guss').box(t, 0.34, s * (B + 0.024), 0.03, 2.06, 0.012, SCHWARZ); }
    if (C.art) for (let i = 0; i <= n; i++) f.mit('lack').box(x0 + i * w, 1.02, s * (B + 0.01), 0.1, 1.28, 0.014, C.haut);
  });
}
function fahrwerk(f, x, B) { beide(s => { f.mit('guss').box(x, 0.24, s * (B - 0.1), 2.3, 0.3, 0.1, '#34393c'); for (const q of [-0.9, 0.9]) f.mit('stahl').rohr(x + q, 0.32, s * 0.72, 0.31, 0.1, '#6c7072', 'z', 0.31, 14); }); }
function dachkasten(f, x, l, C) { f.mit('lack').rund(x, H, 0, l, C.art ? 0.28 : 0.42, C.B * 1.55, C.art ? '#7f8482' : C.dach === '#3a4046' ? '#4b5258' : C.dach, 0.06); if (!C.art && Form.fein) for (let i = 1; i < 5; i++) f.mit('guss').box(x - l / 2 + i * l / 5, H + 0.1, 0, 0.03, 0.26, C.B * 1.56, '#5d6366'); }
/** Einholmstromabnehmer, am Draht in 5,4 m Höhe. */
function buegel(f, x) { f.mit('stahl').leitung([[x, H + 0.35, 0], [x - 1.1, 4.35, 0], [x + 0.25, 5.33, 0]], 0.04, '#5d6468', 5, 2); f.box(x + 0.25, 5.33, 0, 0.26, 0.05, 1.35, '#3a3f42').box(x, H + 0.28, 0, 0.9, 0.08, 0.9, '#5d6468'); }
const BUG = C => new Bug(-C.kopf / 2, C.art ? [[0.12, 0.3, C.B - 0.1, 0.2], [0.02, 0.55, C.B - 0.03, 0.22], [0, 0.95, C.B, 0.24], [0.1, 1.2, C.B, 0.24], [0.34, 2.3, C.B - 0.03, 0.24], [0.42, 2.75, C.B - 0.1, 0.24], [0.62, H, C.B - 0.3, 0.06]] : [[0.5, 0.28, C.B - 0.14, 0.9], [0.14, 0.5, C.B - 0.05, 1.0], [0, 0.85, C.B, 1.05], [0.05, 1.15, C.B, 1.05], [0.3, 1.7, C.B, 1.0], [0.62, 2.3, C.B - 0.01, 0.95], [0.92, 2.72, C.B - 0.1, 0.8], [1.4, H + 0.02, C.B - 0.3, 0.3]], C.art ? 1.02 : 0.92, C.art ? [[1.06, C.B - 0.1], [2.3, C.B - 0.14], [2.8, C.B - 0.26], [H, 0.6]] : [[1.0, C.B - 0.14], [1.7, C.B - 0.1], [2.5, C.B - 0.2], [2.85, C.B - 0.4], [H + 0.02, 0.5]], 0, 0.05);
const BUEGE = STADTBAHN.map(BUG);
/** Wagenkopf, Spitze bei −x; mit = Stromabnehmer. */
export function tramKopf(i, mit) {
  const C = STADTBAHN[i], f = new Form(), b = BUEGE[i], n = -C.kopf / 2, xb = n + b.tief, h = C.kopf / 2 - 0.22, haut = new THREE.Color(C.haut), rock = new THREE.Color(C.rock); f.mit('lack'); laengs(f, schnitt(C.B), xb, h, C.haut); f.mit('lack').box((xb + h) / 2, H - 0.14, 0, h - xb, 0.17, C.B * 2 - 0.3, C.dach);
  b.huelle(f, xb, y => y < (C.art ? 0.62 : 0.46) ? rock : haut, C.art ? C.haut : C.maske, C.art ? C.haut : C.strich ?? C.maske); const g = (y, q) => b.u(y, Math.max(0.05, b.maske(y) - q));
  // Große Frontscheibe, darüber die Anzeige, darunter die Lampen
  b.feld(f, 'fenster', C.art ? 1.28 : 1.08, C.art ? 2.34 : 2.5, y => -g(y, 0.07), y => g(y, 0.07), SCHEIBE, 0.014, 9, 12); b.feld(f, 'guss', C.art ? 2.44 : 2.55, 2.74, y => -b.u(y, 0.62), y => b.u(y, 0.62), '#0c0e0f', 0.018, 2, 6);
  beide(s => { const y = C.art ? 0.86 : 0.8, L = z => b.ort(y, b.u(y, s * z), 0.02), q = L(C.B - 0.32); if (!C.art) b.feld(f, 'guss', 0.68, 0.92, ...(s > 0 ? [v => b.u(v, C.B - 0.62), v => b.u(v, C.B - 0.16)] : [v => b.u(v, -C.B + 0.16), v => b.u(v, -C.B + 0.62)]), '#1a1e20', 0.01, 2, 4); f.mit('licht').rohr(q[0], q[1], q[2], 0.09, 0.03, LICHT, 'x', 0.09, 14); const r = L(C.B - 0.52); f.mit('guss').rohr(r[0], r[1], r[2], 0.06, 0.03, '#8e1a14', 'x', 0.06, 10); });
  if (Form.fein) f.mit('guss').leitung([0, 0.5, 1].map(t => { const y = 1.12 + 0.75 * t; return b.ort(y, b.u(y, 0.55 * t - 0.05), 0.04); }), 0.014, '#0d0f10', 5, 6); if (C.art) f.mit('guss').box(n + 0.05, 0.3, 0, 0.16, 0.2, 1.6, EISEN);
  const x0 = xb + (C.art ? 0.1 : 0.25); seite(f, C, x0, h - 0.1, C.art ? [x0 + 0.9, h - 2.6] : [x0 + 1.0, h - 1.7]); fahrwerk(f, n + C.kopf * 0.36, C.B); dachkasten(f, n + C.kopf * 0.55, C.kopf * 0.5, C);
  f.mit('guss').box(h + 0.1, 0.4, 0, 0.3, H - 0.5, C.B * 2 - 0.24, '#1b1e20').box(0, 0.16, 0, C.kopf - 1.6, 0.16, 1.7, '#26292b'); if (mit) buegel(f, n + C.kopf * 0.6); return f.geometrie();
}
export function tramMitte(i, mit) {
  const C = STADTBAHN[i], f = new Form(), h = C.mitte / 2 - 0.22; f.mit('lack'); laengs(f, schnitt(C.B), -h, h, C.haut); f.mit('lack').box(0, H - 0.14, 0, h * 2, 0.17, C.B * 2 - 0.3, C.dach); seite(f, C, -h + 0.1, h - 0.1, C.mitte > 7.5 ? [-1.9, 1.9] : [1.4]); if (C.mitte > 7.5 || !mit) fahrwerk(f, 0, C.B); dachkasten(f, 0, C.mitte * 0.62, C);
  f.mit('guss').box(h + 0.1, 0.4, 0, 0.3, H - 0.5, C.B * 2 - 0.24, '#1b1e20').box(0, 0.16, 0, C.mitte - 1, 0.16, 1.7, '#26292b'); if (mit) buegel(f, 0.2); return f.geometrie();
}
/** Liniennummer über der Scheibe. */
export const tramZiel = i => t => BUEGE[i].anzeige(t, 2.52, 2.74, 0.4, '#ffb03a', 0.024);
