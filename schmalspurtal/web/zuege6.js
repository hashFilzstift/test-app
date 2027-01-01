// Historische Loks und Fernverkehr: sächsische IV K, Baureihe 232, V 100 der Reichsbahn, ICE 4, Vectron und blaue Reisezugwagen nach Prag. Nach Fotos modelliert, ohne Logos und Schriftzüge.
import * as THREE from 'three';
import { Form } from './form.js';
import { laengs, kreisbogen, puffer, lampen, stirn, schild, schildSeite, fenster, SCHWARZ, EISEN, BLANK, ETLICHT, SCHEIBE } from './fahrzeuge.js';
import { Bug, buegelRahmen, ring, spiegeln, scheiben } from './zuege4.js';

const GLAS = '#10161b', LICHT = '#fff0c8', beide = F => { for (const s of [-1, 1]) F(s); };

// ---------- IV K: Gelenklok nach Meyer, 9 m lang, zwei Triebgestelle mit den Zylindern in der Mitte ----------
export const IVK = { lang: 9.0, zapfen: 4.8, rad: 0.38 };
export function ivk() {
  const f = new Form('lack'), K = 1.74, RK = 0.56, M = '#1b1e21', RO = '#c8281d', R2 = '#a8241b';
  // Rahmen: rotes Band unter den Wasserkästen, hinten unter dem Führerhaus tiefer
  beide(s => { f.mit('lack').box(0.45, 1.06, s * 0.86, 6.5, 0.13, 0.2, RO).box(-3.3, 0.94, s * 0.86, 1.4, 0.13, 0.2, RO); f.viereck(...spiegeln(s, [[-2.65, 0.94, s * 0.963], [-2.1, 1.06, s * 0.963], [-2.1, 1.19, s * 0.963], [-2.65, 1.07, s * 0.963]]), RO); }); f.box(0, 1.0, 0, 7.6, 0.12, 1.5, M);
  // Kessel, Rauchkammer mit Tür, Handrad und Schild
  f.rohr(0.9, K, 0, RK - 0.04, 3.4, M, 'x', RK - 0.04, 28).mit('guss').rohr(2.62, K, 0, RK, 0.95, '#212427', 'x', RK, 30).rohr(3.11, K, 0, RK + 0.03, 0.06, '#2b2f32', 'x', RK + 0.03, 30).dreh(3.13, K, 0, [[RK - 0.04, 0], [RK - 0.1, 0.05], [0.34, 0.12], [0, 0.16]], '#25282b', 30, 0, -Math.PI / 2).nieten([2.2, K + 0.42, 0.37], [3.05, K + 0.42, 0.37], 10, '#3a3f42', 0.012);
  f.box(3.24, K + 0.1, 0.14, 0.04, 0.05, 0.62, '#34393c').box(3.24, K - 0.2, 0.14, 0.04, 0.05, 0.62, '#34393c').mit('stahl').koerper(new THREE.TorusGeometry(0.08, 0.013, 5, 16), 3.33, K - 0.06, 0, '#85898c', 0, Math.PI / 2);
  f.mit('lack').box(3.29, K + 0.05, 0, 0.02, 0.2, 0.78, '#111315'); if (Form.fein) schild(f, 3.305, K + 0.09, '99 1542', 0.024, '#e6e6e0');
  // Hoher, schlanker Schornstein mit Kranz, Glocke davor, Dampfdom, Ventile
  f.mit('guss').dreh(2.42, K + 0.5, 0, [[0.27, 0], [0.19, 0.1], [0.165, 0.18], [0.175, 0.78], [0.215, 0.8], [0.215, 0.88], [0.17, 0.9], [0.14, 0.9], [0.13, 0.5]], '#232629', 22).dreh(2.96, K + 0.5, 0, [[0.07, 0], [0.07, 0.08], [0.17, 0.1], [0.165, 0.22], [0.12, 0.33], [0.04, 0.38], [0.03, 0.42], [0, 0.43]], '#26292c', 18);
  f.dreh(0.2, K + 0.42, 0, [[0.36, 0], [0.31, 0.08], [0.31, 0.64], [0.29, 0.68], [0, 0.7]], M, 26).mit('messing').dreh(1.35, K + 0.5, 0, [[0.07, 0], [0.05, 0.08], [0.05, 0.2], [0.08, 0.22], [0.08, 0.26], [0, 0.28]], '#a8843c', 12).mit('guss').dreh(1.0, K + 0.48, 0.12, [[0.1, 0], [0.09, 0.14], [0.05, 0.2], [0, 0.22]], '#3a3f42', 12);
  beide(s => {
    // Lange Wasserkästen bis kurz hinter die Rauchkammer
    f.mit('lack').rund(0.42, 1.19, s * 0.77, 3.6, 0.76, 0.42, M, 0.02); f.mit('guss').nieten([-1.3, 1.24, s * 0.985], [2.15, 1.24, s * 0.985], 34, '#33383b', 0.011).nieten([-1.3, 1.9, s * 0.985], [2.15, 1.9, s * 0.985], 34, '#33383b', 0.011).nieten([2.17, 1.26, s * 0.985], [2.17, 1.88, s * 0.985], 7, '#33383b', 0.011); f.box(0.9, 1.95, s * 0.78, 0.5, 0.06, 0.3, '#2c3033');
    f.mit('stahl').leitung([[-1.3, 2.06, s * 0.62], [1.9, 2.06, s * 0.62], [2.9, 2.0, s * 0.56]], 0.018, '#8f9497', 6, 6); f.mit('guss').leitung([[-1.35, 2.22, s * 0.2], [-0.5, 2.3, s * 0.4], [0.9, 2.12, s * 0.45], [2.2, 2.16, s * 0.4]], 0.03, '#3a3f42', 6, 12);
    // Luftpumpe rechts, große Laternen
    if (s > 0) { f.mit('guss').rohr(2.62, 1.95, 0.72, 0.13, 0.3, '#2b2f32', 'y', 0.13, 14).rohr(2.62, 1.6, 0.72, 0.15, 0.32, '#2b2f32', 'y', 0.15, 14); for (let q = 0; q < 4; q++) f.rohr(2.62, 1.48 + q * 0.07, 0.72, 0.175, 0.022, '#363b3e', 'y', 0.175, 14); }
    f.mit('guss').rohr(3.36, 1.66, s * 0.66, 0.14, 0.24, '#202326', 'x', 0.11, 16).rohr(3.49, 1.66, s * 0.66, 0.155, 0.03, '#4a4f52', 'x', 0.155, 16).mit('licht').rohr(3.51, 1.66, s * 0.66, 0.12, 0.02, '#ffe9b8', 'x', 0.12, 14).mit('guss').box(3.3, 1.2, s * 0.66, 0.05, 0.36, 0.05, EISEN); lampen(f, -4.02, 1.62, 0.5, -1);
    // Vordere Bühne mit Tritten und Griffstangen
    f.box(3.45, 1.14, s * 0.55, 1.1, 0.04, 0.7, '#34393c').mit('lack').box(3.82, 0.72, s * 0.9, 0.06, 0.44, 0.1, RO).mit('guss').box(3.66, 0.42, s * 0.86, 0.34, 0.04, 0.26, EISEN).box(3.66, 0.78, s * 0.86, 0.34, 0.04, 0.26, EISEN).mit('stahl').rohr(3.84, 1.55, s * 0.88, 0.014, 0.8, '#8f9497', 'y', 0.014, 6);
    // Führerhaus: Seitenwand, Fenster mit Vorhang, Tür hinten
    f.mit('lack').box(-2.28, 1.1, s * 0.965, 1.86, 0.86, 0.04, M).box(-2.28, 2.52, s * 0.965, 1.86, 0.2, 0.04, M); for (const [x, b] of [[-1.47, 0.24], [-2.33, 0.18], [-3.14, 0.14]]) f.box(x, 1.95, s * 0.965, b, 0.6, 0.04, M); f.mit('fenster').box(-1.9, 1.97, s * 0.955, 0.66, 0.56, 0.02, GLAS).mit('guss').box(-2.42, 1.12, s * 0.99, 0.02, 1.3, 0.02, '#4a4f52').mit('stahl').rohr(-2.38, 1.6, s * 1.02, 0.014, 0.9, '#8f9497', 'y', 0.014, 6).rohr(-3.1, 1.6, s * 1.02, 0.014, 0.9, '#8f9497', 'y', 0.014, 6);
    f.mit('lack').box(-1.86, 1.52, s * 0.99, 0.56, 0.15, 0.015, '#111315'); if (Form.fein) schildSeite(f, -1.86, 1.55, s * 1.0, '99 1542', 0.017, '#e6e6e0', s); f.mit('guss').box(-2.76, 0.42, s * 0.92, 0.42, 0.04, 0.22, EISEN).box(-2.76, 0.72, s * 0.92, 0.42, 0.04, 0.22, EISEN).mit('lack').box(-2.76, 0.42, s * 0.84, 0.5, 0.56, 0.03, RO);
    // Dampfleitungen zu den beweglichen Triebwerken
    f.mit('lack').rohr(0, 0.86, s * 0.5, 0.15, 0.34, R2, 'y', 0.15, 14).mit('guss').leitung([[0.3, 0.98, s * 0.9], [-0.2, 0.9, s * 0.95], [-0.9, 0.94, s * 0.94], [-2.2, 0.98, s * 0.94]], 0.03, '#2b2f32', 6, 10);
  });
  // Führerhausfront mit runden Fenstern, Rückwand, Tonnendach, Kohlenkasten
  f.mit('lack').box(-1.35, 1.1, 0, 0.04, 1.62, 1.9, M).box(-3.2, 1.1, 0, 0.04, 0.98, 1.9, M).box(-3.2, 2.5, 0, 0.04, 0.22, 1.9, M); beide(s => f.mit('fenster').rohr(-1.32, 2.28, s * 0.66, 0.17, 0.03, GLAS, 'x', 0.17, 18).mit('fenster').box(-3.2, 2.1, s * 0.55, 0.03, 0.36, 0.5, GLAS)); f.mit('stahl'); laengs(f, [...kreisbogen(1.05, 2.68, 0.26), [-1.0, 2.64], [1.0, 2.64]], -3.42, -1.12, '#2b2e31'); f.mit('guss').box(-2.25, 2.92, 0, 0.8, 0.08, 0.7, '#33373a');
  f.mit('lack').rund(-3.58, 1.06, 0, 0.72, 1.0, 1.7, M, 0.02).mit('kohle').rund(-3.58, 1.98, 0, 0.62, 0.2, 1.5, '#33353a', 0.06).mit('holz').box(-2.28, 1.08, 0, 1.8, 0.05, 1.8, '#6b4d33');
  f.mit('guss').rohr(3.2, 2.26, 0, 0.13, 0.2, '#202326', 'x', 0.11, 16).mit('licht').rohr(3.31, 2.26, 0, 0.1, 0.02, '#ffe9b8', 'x', 0.1, 14);
  for (const s of [-1, 1]) f.mit('lack').box(s * 3.97, 0.6, 0, 0.1, 0.5, 1.9, RO).mit('guss').box(s * 4.22, 0.62, 0, 0.5, 0.18, 0.2, SCHWARZ).rohr(s * 4.42, 0.72, 0, 0.17, 0.1, EISEN, 'x', 0.17, 14).box(s * 3.85, 0.14, 0, 0.06, 0.42, 1.5, '#24272a').leitung([[s * 4.02, 0.72, 0.5], [s * 4.16, 0.44, 0.52], [s * 4.22, 0.36, 0.5]], 0.028, SCHWARZ, 5, 8);
  return f.geometrie();
}
/** Triebgestell der IV K, Zylinder auf der Seite +x; das vordere steht gedreht. */
export function ivkGestell() {
  const f = new Form('lack'), R2 = '#b3261c', M = '#1d2023'; f.box(0.1, 0.5, 0.26, 3.0, 0.4, 0.05, R2).box(0.1, 0.5, -0.26, 3.0, 0.4, 0.05, R2).box(-1.2, 0.5, 0, 0.1, 0.4, 0.5, R2);
  beide(s => { f.mit('guss').rohr(1.52, 0.44, s * 0.76, 0.25, 0.56, M, 'x', 0.25, 20).rund(1.52, 0.6, s * 0.72, 0.5, 0.36, 0.38, M, 0.04).rohr(1.52, 0.86, s * 0.72, 0.11, 0.62, '#2b2f32', 'x', 0.11, 14).rohr(1.22, 0.44, s * 0.76, 0.2, 0.06, '#34393c', 'x', 0.2, 18).mit('stahl').box(0.95, 0.55, s * 0.76, 0.56, 0.04, 0.06, BLANK).box(0.95, 0.31, s * 0.76, 0.56, 0.04, 0.06, BLANK).mit('lack').box(0.66, 0.3, s * 0.78, 0.06, 0.6, 0.08, R2).box(0.95, 0.82, s * 0.74, 0.7, 0.05, 0.07, R2); f.mit('stahl').koerper(new THREE.BoxGeometry(0.05, 0.5, 0.03), 0.5, 0.6, s * 0.78, '#9a9ea0', 0, 0, 0.25); });
  return f.geometrie();
}

// ---------- Baureihe 232 „Ludmilla“: sechsachsig, 20,82 m ----------
export const B232 = { lang: 20.82, zapfen: 11.98 };
export function b232() {
  const f = new Form('lack'), B = 1.47, n = -9.83, x0 = n + 1.3, R = '#bb1a1f', D = '#5d6366', U = '#3d4346', H = '#d8d8d2', Q = [[B, 1.32], [B, 3.05], [1.42, 3.28]], DP = [[1.42, 3.28], [1.22, 3.66], [0.86, 3.96], [0.45, 4.1]];
  laengs(f, ring(Q), x0, -x0, R); f.mit('stahl'); laengs(f, ring(DP), x0, -x0, D);
  beide(s => {
    f.mit('lack').box(0, 1.34, s * (B + 0.002), -x0 * 2, 0.17, 0.012, H).mit('guss').box(0, 0.98, s * (B - 0.02), 19.0, 0.36, 0.08, U);
    // Sicken in der Seitenwand
    if (Form.fein) { f.mit('lack'); for (const [a, b] of [[-6.3, -2.6], [-2.2, 1.9], [2.3, 4.1]]) for (let i = 0; i < 5; i++) f.box((a + b) / 2, 1.68 + i * 0.3 + (i > 2 ? 0.12 : 0), s * (B + 0.006), b - a - (i > 2 ? 1.2 : 0), 0.035, 0.022, '#c9262b'); }
    // Lüftergitter der einen Maschinenraumhälfte, kleine Fenster mit gerundeten Ecken
    for (const x of [4.6, 5.25, 5.9]) for (const y of [1.66, 2.34]) { f.mit('guss').box(x, y, s * (B + 0.008), 0.6, 0.62, 0.016, '#7d1216'); if (Form.fein) for (let k = 1; k < 6; k++) f.box(x, y + k * 0.103, s * (B + 0.018), 0.58, 0.03, 0.02, '#4d0d10').box(x - 0.3 + k * 0.1, y, s * (B + 0.018), 0.02, 0.6, 0.02, '#4d0d10'); }
    scheiben(f, B, [[-3.9, 0.72], [-1.5, 0.5], [-0.7, 0.5], [2.2, 0.5], [3.0, 0.5]], 2.42, 0.52, '#8d1418'); f.mit('guss').box(0.8, 1.7, s * (B + 0.008), 0.6, 0.46, 0.016, '#5d1013');
    // Dachschräge mit Lüfterklappen
    const P = y => { let i = 0; while (i < DP.length - 2 && y > DP[i + 1][1]) i++; const [a, u] = DP[i], [b, o] = DP[i + 1]; return s * (a + (b - a) * (y - u) / (o - u)); }; for (let i = 0; i < 7; i++) { const x = -5.6 + i * 1.5, y0 = 3.68, y1 = 3.94, d = 0.014, q = (a, y) => [a, y + d, P(y) + s * d]; f.mit('guss').viereck(...spiegeln(s, [q(x - 0.64, y0), q(x + 0.64, y0), q(x + 0.64, y1), q(x - 0.64, y1)]), '#2e3336'); }
    // Kästen unter dem Rahmen, Luftbehälter
    f.mit('guss').rund(1.0, 0.36, s * 1.05, 3.0, 0.62, 0.6, '#353b3e', 0.05).rohr(-1.5, 0.6, s * 1.05, 0.22, 1.5, '#353b3e', 'x', 0.22, 14); for (const x of [0.1, 1.0, 1.9]) f.box(x, 0.44, s * 1.36, 0.78, 0.46, 0.02, '#4a5154');
  });
  f.mit('guss').box(0, 0.5, 0, 5.0, 0.5, 1.6, '#2c3134').box(0, 0.98, 0, 19.2, 0.34, 2.8, U).mit('stahl').rund(-1.0, 4.08, 0, 9.5, 0.1, 1.2, '#686e71', 0.04).mit('guss').rund(-5.9, 4.06, 0, 1.9, 0.34, 1.7, '#454b4e', 0.05); for (const x of [4.6, 6.2]) f.mit('guss').rohr(x, 4.2, 0, 0.72, 0.34, '#4a5053', 'y', 0.78, 26).rohr(x, 4.38, 0, 0.64, 0.02, '#17191b', 'y', 0.64, 24); f.rund(3.4, 4.1, 0, 1.0, 0.24, 0.7, '#3a4043', 0.04);
  // Führerstand: gerundete Front, zwei große geneigte Scheiben, runder Mittelscheinwerfer
  const k = new Form(), F = [[n + 0.1, 1.3, 1.12, B, 1.0], [n + 0.02, 1.75, 1.12, B, 1.0], [n, 2.25, 1.12, B, 0.98], [n + 0.14, 2.5, 1.12, B, 0.95], [n + 0.52, 3.3, 1.02, 1.42, 0.8], [n + 0.66, 3.55, 0.92, 1.29, 0.66], [n + 0.92, 3.82, 0.7, 1.06, 0.4], [n + 1.2, 4.0, 0.4, 0.74, 0.1]];
  const p = stirn(k, F, x0 + 0.02, i => i < 4 ? ['lack', R] : ['stahl', i < 5 ? R : D]);
  p('lack', 1.72, 2.02, -1.1, 1.1, -1.11, 1.11, H, 0.012); beide(s => { const a = 0.07, e = 1.0, q = (u, v) => s > 0 ? [u, v] : [-v, -u]; p('guss', 2.5, 3.28, ...q(a - 0.04, e + 0.05), ...q(a - 0.04, e - 0.02), '#2a0c0e', 0.01); p('fenster', 2.56, 3.22, ...q(a, e), ...q(a, e - 0.07), SCHEIBE, 0.02);
    // Rundung der Front: Scheibe reicht bis in die Ecke
    k.mit('guss').rund(n + 0.2, 1.02, s * 1.12, 0.5, 0.3, 0.52, U, 0.05).mit('licht').rohr(n - 0.06, 1.17, s * 1.1, 0.085, 0.03, LICHT, 'x', 0.085, 14).mit('guss').rohr(n - 0.06, 1.17, s * 0.9, 0.07, 0.03, '#8e1a14', 'x', 0.07, 12);
    k.mit('guss').rund(n + 1.72, 2.3, s * (B + 0.004), 1.15, 0.78, 0.02, '#8d1418', 0.01).mit('fenster').rund(n + 1.72, 2.35, s * (B + 0.012), 1.05, 0.68, 0.02, SCHEIBE, 0.01).mit('guss').box(n + 1.95, 2.35, s * (B + 0.026), 0.035, 0.68, 0.01, '#8d1418');
    k.mit('lack').box(n + 2.95, 1.5, s * (B + 0.008), 0.72, 1.72, 0.018, '#a8161b').mit('fenster').rund(n + 2.95, 2.45, s * (B + 0.02), 0.44, 0.58, 0.018, SCHEIBE, 0.01).mit('stahl').rohr(n + 2.5, 2.1, s * (B + 0.06), 0.02, 1.5, BLANK, 'y', 0.02, 6).rohr(n + 3.4, 2.1, s * (B + 0.06), 0.02, 1.5, BLANK, 'y', 0.02, 6).mit('guss').box(n + 2.95, 0.42, s * 1.36, 0.6, 0.05, 0.2, EISEN).box(n + 2.95, 0.72, s * 1.36, 0.6, 0.05, 0.2, EISEN);
    if (Form.fein) k.mit('guss').leitung([[n + 0.1, 2.5, s * 0.2], [n + 0.24, 2.78, s * 0.42], [n + 0.38, 3.05, s * 0.55]], 0.014, '#0d0f10', 5, 6).leitung([[n - 0.02, 2.2, s * 1.05], [n - 0.08, 2.16, s * 0.8], [n - 0.03, 2.3, s * 0.4]], 0.016, '#d8d8d2', 5, 8); });
  k.mit('guss').rohr(n - 0.03, 2.26, 0, 0.19, 0.12, '#d3d2ca', 'x', 0.19, 20).mit('licht').rohr(n - 0.1, 2.26, 0, 0.14, 0.02, LICHT, 'x', 0.14, 18).mit('guss').box(n + 0.1, 0.62, 0, 0.3, 0.74, 2.5, U).box(n + 0.06, 0.16, 0, 0.1, 0.42, 2.0, '#2c3134').mit('lack').box(n - 0.07, 1.05, 0, 0.02, 0.2, 0.9, '#2c3134'); if (Form.fein) { const t = new Form(); schild(t, 0, 0, '232 583', 0.026, '#dcdcd6'); k.form(t, n - 0.085, 1.1, 0, Math.PI); } puffer(k, n + 0.02);
  f.form(k, 0, 0, 0, 0); f.form(k, 0, 0, 0, Math.PI); return f.geometrie();
}
/** Dreiachsiges Drehgestell mit großen Schraubenfedern. */
export function gestell3() {
  const f = new Form('stahl'), D = '#3a4043'; beide(s => { f.mit('stahl').box(0, 0.68, s * 1.06, 4.9, 0.22, 0.14, D); for (const x of [-1.85, 0, 1.85]) { f.mit('guss').rund(x, 0.36, s * 1.1, 0.4, 0.38, 0.2, '#2b3033', 0.05); for (const q of [-0.36, 0.36]) { for (let i = 0; i < (Form.fein ? 4 : 1); i++) f.rohr(x + q, 0.5 + i * 0.07, s * 1.12, 0.1, 0.045, '#596064', 'y', 0.1, 10); } } f.rohr(-0.92, 0.82, s * 1.2, 0.07, 0.5, '#4c5356', 'x', 0.07, 8).rohr(0.92, 0.82, s * 1.2, 0.07, 0.5, '#4c5356', 'x', 0.07, 8); }); f.mit('stahl').box(0, 0.7, 0, 0.7, 0.2, 2.1, D); return f.geometrie();
}

// ---------- V 100 der Reichsbahn: weinrot mit elfenbeinfarbenem Band, Führerhaus außermittig ----------
export const V100 = { lang: 13.94, zapfen: 7.0 };
export function v100() {
  const f = new Form('lack'), R = '#8f1420', E = '#dcd3a4', S = '#16181a', G = '#8d9294', B = 1.34, C = 1.52, x1 = 6.0, c0 = -1.9, c1 = 0.55;
  const haube = (a, b) => { f.mit('lack'); laengs(f, ring([[B, 1.4], [B, 3.3], [B - 0.1, 3.42], [0.35, 3.62]]), a, b, R); beide(s => f.mit('lack').box((a + b) / 2, 1.68, s * (B + 0.003), b - a, 0.34, 0.012, E)); };
  haube(c1, x1); haube(-x1, c0); f.mit('lack'); laengs(f, ring([[C, 1.4], [C, 2.72]]), c0, c1, R); beide(s => f.box((c0 + c1) / 2, 1.68, s * (C + 0.003), c1 - c0, 0.34, 0.012, E));
  // Umlauf und Rahmen schwarz, darunter graue Aggregate
  f.mit('guss').box(0, 1.16, 0, 13.0, 0.24, 2.9, S).rund(0, 0.3, 0, 3.0, 0.86, 2.5, G, 0.06); beide(s => { f.mit('guss').leitung([[-5.5, 1.1, s * 1.36], [-1, 1.04, s * 1.38], [5.5, 1.1, s * 1.36]], 0.03, '#22262a', 5, 4).rohr(0.9, 0.72, s * 1.28, 0.1, 0.7, '#a7acae', 'x', 0.1, 10).rohr(0.9, 0.95, s * 1.28, 0.1, 0.7, '#a7acae', 'x', 0.1, 10); });
  beide(s => {
    // Klappen der langen Haube, Lüftergitter der kurzen
    if (Form.fein) { f.mit('lack'); for (let i = 0; i <= 8; i++) f.box(c1 + 0.35 + i * 0.6, 1.5, s * (B + 0.004), 0.016, 1.76, 0.012, '#5e0c14'); for (let i = 0; i < 4; i++) f.box(c0 - 0.4 - i * 0.5, 1.5, s * (B + 0.004), 0.016, 1.76, 0.012, '#5e0c14'); }
    f.mit('guss').box(-4.95, 2.1, s * (B + 0.006), 1.5, 1.05, 0.016, '#5a0d15'); if (Form.fein) { for (let i = 1; i < 9; i++) f.box(-4.95, 2.1 + i * 0.116, s * (B + 0.018), 1.46, 0.045, 0.02, '#74121b'); f.box(-4.95, 2.1, s * (B + 0.03), 0.05, 1.05, 0.01, R); }
    f.mit('stahl').rohr(3.1, 3.5, s * (B - 0.14), 0.022, 4.9, '#6b0f18', 'x', 0.022, 6);
    // Führerhaus: oben nach innen geneigte Scheiben
    const q = (x, y) => [x, y, s * (C - (y - 2.72) * 0.3)]; f.mit('lack').viereck(...spiegeln(s, [q(c0, 2.72), q(c1, 2.72), q(c1 - 0.1, 3.72), q(c0 + 0.1, 3.72)]), R); f.mit('guss').viereck(...spiegeln(s, [[c0 + 0.24, 2.8, s * (C - 0.008)], [c1 - 0.2, 2.8, s * (C - 0.008)], [c1 - 0.3, 3.58, s * (C - 0.242)], [c0 + 0.34, 3.58, s * (C - 0.242)]]), '#d4d2c8'); for (const [a, b] of [[c0 + 0.32, -1.1], [-1.02, -0.3], [-0.22, c1 - 0.3]]) f.mit('fenster').viereck(...spiegeln(s, [[a, 2.87, s * (C - 0.01)], [b, 2.87, s * (C - 0.01)], [b, 3.5, s * (C - 0.2)], [a, 3.5, s * (C - 0.2)]]), SCHEIBE);
    f.mit('lack').box(c0 + 0.62, 1.44, s * (C + 0.006), 0.66, 1.28, 0.02, '#7a101a').mit('stahl').rohr(c0 + 0.22, 2.0, s * (C + 0.06), 0.02, 1.1, BLANK, 'y', 0.02, 6).rohr(c0 + 1.02, 2.0, s * (C + 0.06), 0.02, 1.1, BLANK, 'y', 0.02, 6).mit('lack').box(-0.2, 2.18, s * (C + 0.008), 0.66, 0.2, 0.016, '#101214'); if (Form.fein) schildSeite(f, -0.2, 2.22, s * (C + 0.02), '112 481', 0.021, '#e6e6e0', s); f.mit('guss').box(c0 + 0.62, 0.45, s * 1.4, 0.55, 0.05, 0.2, EISEN).box(c0 + 0.62, 0.8, s * 1.4, 0.55, 0.05, 0.2, EISEN).box(-0.5, 1.5, s * (C + 0.006), 0.5, 0.14, 0.014, '#5a0d15');
  });
  // Stirnseiten des Führerhauses über den Hauben, Dach mit Überstand
  for (const [x, e] of [[c0, -1], [c1, 1]]) { const P = (y, z) => [x - e * (y - 2.72) * 0.1, y, z], v = (a, b, c, d, F) => e > 0 ? f.viereck(b, a, d, c, F) : f.viereck(a, b, c, d, F); f.mit('lack'); v(P(2.7, -C), P(2.7, C), P(3.72, C - 0.3), P(3.72, -C + 0.3), R); f.mit('fenster'); for (const s of [-1, 1]) { const a = s > 0 ? 0.75 : -C + 0.16, b = s > 0 ? C - 0.16 : -0.75; const w = (y, z) => { const t = P(y, z); t[0] += e * 0.012; return t; }, m = 0.2; v(w(2.95, a), w(2.95, b), w(3.56, s > 0 ? b - m : b), w(3.56, s > 0 ? a : a + m), SCHEIBE); } }
  f.mit('stahl'); laengs(f, [[-1.34, 3.7], [1.34, 3.7], [1.34, 3.78], [0.8, 3.96], [0, 4.02], [-0.8, 3.96], [-1.34, 3.78]], c0 - 0.16, c1 + 0.16, '#7d1a24'); f.mit('guss').rohr(1.15, 3.7, 0.0, 0.16, 0.5, '#3b1216', 'y', 0.13, 14).rohr(-4.95, 3.62, 0, 0.62, 0.12, '#3b4043', 'y', 0.62, 24).rohr(-4.95, 3.69, 0, 0.54, 0.02, '#15181a', 'y', 0.54, 22).rund(2.6, 3.56, 0, 1.6, 0.14, 0.8, '#7a111b', 0.04);
  // Haubenenden mit abgeschrägten Kanten, je zwei Lampen übereinander, Nummernschild
  const k = new Form(), x = -x1 - 0.34; for (const s of [-1, 1]) { k.mit('lack').viereck(...spiegeln(s, [[-x1, 1.4, s * B], [x, 1.4, s * (B - 0.2)], [x, 3.36, s * (B - 0.2)], [-x1, 3.36, s * B]].reverse().map((q, i, l) => l[(i + 2) % 4])), R); k.viereck(...spiegeln(-s, [[-x1, 1.4, s * B], [x, 1.4, s * (B - 0.2)], [x, 3.36, s * (B - 0.2)], [-x1, 3.36, s * B]]), R); }
  k.mit('lack').box(x + 0.17, 1.4, 0, 0.34, 1.96, (B - 0.2) * 2, R).box(x - 0.004, 1.68, 0, 0.012, 0.34, (B - 0.2) * 2 + 0.01, E); k.viereck([x, 3.36, -(B - 0.2)], [x, 3.36, B - 0.2], [x + 0.1, 3.6, 0.35], [x + 0.1, 3.6, -0.35], R); k.viereck([x, 3.36, B - 0.2], [-x1, 3.36, B], [-x1, 3.62, 0.35], [x + 0.1, 3.6, 0.35], R); k.viereck([-x1, 3.36, -B], [x, 3.36, -(B - 0.2)], [x + 0.1, 3.6, -0.35], [-x1, 3.62, -0.35], R); k.viereck([x + 0.1, 3.6, -0.35], [x + 0.1, 3.6, 0.35], [-x1, 3.62, 0.35], [-x1, 3.62, -0.35], R);
  beide(s => { for (const [y, r, c, a] of [[1.72, 0.15, LICHT, 'licht'], [2.08, 0.12, '#8e1a14', 'guss']]) k.mit('guss').rohr(x - 0.03, y, s * 0.9, r + 0.035, 0.06, '#e8e6da', 'x', r + 0.035, 18).mit(a).rohr(x - 0.065, y, s * 0.9, r - 0.03, 0.02, c, 'x', r - 0.03, 16); k.mit('stahl').leitung([[x - 0.02, 2.35, s * 0.82], [x - 0.09, 2.4, s * 0.82], [x - 0.09, 2.68, s * 0.82], [x - 0.02, 2.72, s * 0.82]], 0.018, '#15181a', 5, 8); });
  k.mit('guss').rohr(x - 0.05, 3.18, 0, 0.14, 0.1, '#8d1822', 'x', 0.14, 16).mit('licht').rohr(x - 0.11, 3.18, 0, 0.1, 0.02, LICHT, 'x', 0.1, 14).mit('lack').box(x - 0.012, 2.6, 0, 0.02, 0.24, 0.82, '#101214'); if (Form.fein) { const t = new Form(); schild(t, 0, 0, '112 481', 0.027, '#e6e6e0'); k.form(t, x - 0.026, 2.65, 0, Math.PI); }
  k.mit('guss').box(-6.4, 0.72, 0, 0.22, 0.5, 2.7, S).box(-6.25, 0.16, 0, 0.08, 0.5, 1.9, '#2c3134'); beide(s => k.box(-6.1, 0.42, s * 1.25, 0.5, 0.05, 0.28, EISEN).box(-6.1, 0.8, s * 1.25, 0.5, 0.05, 0.28, EISEN).mit('stahl').rohr(-6.4, 1.75, s * 1.3, 0.016, 0.9, '#22262a', 'y', 0.016, 6).mit('guss')); puffer(k, -6.38);
  f.form(k, 0, 0, 0, 0); f.form(k, 0, 0, 0, Math.PI); return f.geometrie();
}

// ---------- ICE 4, siebenteilig ----------
export const ICE = { kopf: 29.1, mitte: 28.75, zapfen: 19.5 };
const stufe = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); }, IB = 1.426, IN = -14.55, IW = '#dfe1e0', IR = '#c8242b', IG = '#4f9e35', ID = '#14181b', IQ = ring([[1.24, 0.3], [1.36, 0.52], [IB, 0.85], [IB, 2.85], [1.38, 3.2], [1.2, 3.6], [0.85, 3.9], [0.5, 4.0]]);
const IBUG = new Bug(IN, [[0.9, 0.3, 1.24, 4.6], [0.22, 0.58, 1.37, 4.9], [0.02, 0.9, IB, 5.0], [0.0, 1.2, IB, 5.0], [0.16, 1.48, IB, 5.0], [0.55, 1.8, IB, 4.9], [1.1, 2.2, IB, 4.6], [1.8, 2.65, IB, 4.1], [2.55, 3.08, 1.396, 3.5], [3.35, 3.42, 1.281, 2.8], [4.3, 3.7, 1.083, 2.0], [5.4, 3.86, 0.897, 1.0], [6.4, 3.92, 0.82, 0.01]], 2.12, [[2.18, 0.98], [2.7, 0.96], [3.2, 0.86], [3.5, 0.74], [3.7, 0.62], [3.92, 0.45]], 0.0, 0.14);
/** Fensterband, Zierstreifen und Türen auf beiden Seiten. */
function iceSeite(f, x0, x1, T, fen, gruen) {
  beide(s => { f.mit('guss').box((x0 + x1) / 2, 1.98, s * (IB + 0.001), x1 - x0, 0.8, 0.01, ID).mit('stahl').box((x0 + x1) / 2, 0.52, s * (IB - 0.04), x1 - x0, 0.14, 0.05, '#8d9396'); for (const [a, b] of fen) { const k = Math.max(1, Math.round((b - a) / 1.95)), w = (b - a) / k; for (let i = 0; i < k; i++) f.mit('fenster').rund(a + (i + 0.5) * w, 2.05, s * (IB + 0.004), w - 0.3, 0.66, 0.016, ETLICHT, 0.008); } for (const x of T) f.mit('guss').box(x, 0.66, s * (IB + 0.004), 1.0, 2.36, 0.012, '#53595c').mit('lack').box(x, 0.68, s * (IB + 0.01), 0.92, 2.3, 0.014, IW).mit('guss').rund(x, 1.72, s * (IB + 0.016), 0.34, 1.02, 0.016, ID, 0.008).mit('fenster').rund(x, 1.76, s * (IB + 0.022), 0.26, 0.94, 0.014, ETLICHT, 0.007).mit('lack').box(x, 1.24, s * (IB + 0.019), 0.92, 0.2, 0.008, x === gruen ? IG : IR); });
}
const iceDach = (f, x0, x1) => { const k = Math.round((x1 - x0) / 3.4), w = (x1 - x0) / k; for (let i = 0; i < k; i++) f.mit('stahl').rund(x0 + (i + 0.5) * w, 3.95, 0, w - 0.25, 0.14, 1.15, ['#b9bdbd', '#a9aeaf', '#b1b6b6'][i % 3], 0.04); };
export function iceKopf() {
  const f = new Form(), b = IBUG, n = IN, xb = n + 6.4, h = 14.4, weiss = new THREE.Color(IW); f.mit('lack'); laengs(f, IQ, xb, h, IW);
  b.huelle(f, xb, () => weiss, '#70777b', '#9aa0a2'); const g = (y, q) => b.u(y, Math.max(0.05, b.maske(y) - q));
  // Dunkles Feld mit einer großen Scheibe, Lampen in schrägen Nischen darunter
  b.feld(f, 'guss', 2.2, 3.72, y => -g(y, 0.13), y => g(y, 0.13), ID, 0.01, 12, 12); b.feld(f, 'fenster', 2.42, 3.34, y => -g(y, 0.2), y => g(y, 0.2), SCHEIBE, 0.018, 9, 12); { const q = b.ort(3.55, 0, 0.03); f.mit('licht').rohr(q[0], q[1], 0, 0.07, 0.03, LICHT, 'x', 0.07, 12); }
  beide(s => { const L = (a, e) => s > 0 ? [y => b.u(y, a(y)), y => b.u(y, e(y))] : [y => b.u(y, -e(y)), y => b.u(y, -a(y))], t = y => (y - 1.5) / 0.6; b.feld(f, 'guss', 1.52, 2.12, ...L(y => 0.93 - 0.05 * t(y), y => 1.13 - 0.03 * t(y)), '#4a5054', 0.01, 6, 3); for (const y of [1.66, 1.82]) { const q = b.ort(y, b.u(y, s * 1.02), 0.03); f.mit('licht').rohr(q[0], q[1], q[2], 0.06, 0.04, LICHT, 'x', 0.06, 12); } if (Form.fein) for (let i = 0; i < 4; i++) b.feld(f, 'guss', 1.94 + i * 0.045, 1.96 + i * 0.045, ...L(() => 0.93, () => 1.09), '#15191b', 0.02, 1, 2); });
  // Grüner Streifen an der Spitze, dahinter rot; Fuge der Bugklappe
  b.feld(f, 'lack', 0.98, 1.13, -1, 1, IG, 0.008, 2, 30); b.band(f, 'lack', IG, n + 5.0, n + 11.5, x => 0.98 + 0.26 * stufe((x - n - 5.0) / 3), x => 1.13 + 0.31 * stufe((x - n - 5.0) / 3), 0.007, 22, 1); beide(s => f.mit('lack').box((n + 11.5 + h) / 2, 1.24, s * (IB + 0.004), h - n - 11.5, 0.2, 0.01, IR));
  b.fuge(f, [[1.42, 0], [1.42, 0.4], [1.4, 0.72], [1.1, 0.8], [0.6, 0.78], [0.36, 0.7]], '#6d7376', 0.01); b.feld(f, 'guss', 0.62, 0.95, y => b.u(y, -0.09), y => b.u(y, 0.09), '#1a1d1f', 0.01, 3, 2); if (Form.fein) f.mit('guss').leitung([0, 0.5, 1].map(t => { const y = 2.3 + 0.55 * t; return b.ort(y, b.u(y, -0.1 + 0.52 * t), 0.05); }), 0.022, '#0d0f10', 5, 8);
  // Seitenfenster des Führerstands laufen spitz zu
  b.band(f, 'guss', ID, n + 4.3, n + 7.1, x => 1.98, x => 1.99 + 0.79 * Math.min(1, (x - n - 4.3) / 2.2) ** 0.7, 0.007, 14, 3); iceSeite(f, n + 7.1, h - 1.0, [n + 9.3, h - 1.9], [[n + 7.3, n + 8.7], [n + 10.2, h - 2.7]], n + 9.3); b.band(f, 'fenster', SCHEIBE, n + 5.5, n + 6.4, 2.06, x => 2.5 + 0.12 * (x - n - 5.5), 0.014, 5, 2);
  f.mit('guss').box(h + 0.1, 0.62, 0, 0.3, 3.2, 2.4, '#1b1e20').box(0.4, 0.3, 0, 13.4, 0.36, 2.5, '#70767a').box(n + 4.9, 0.3, 0, 2.4, 0.3, 2.2, '#3a4043'); iceDach(f, n + 9.5, h - 0.6); return f.geometrie();
}
export function iceMitte(buegel) {
  const f = new Form(), h = 14.24; f.mit('lack'); laengs(f, IQ, -h, h, IW); beide(s => f.box(0, 1.24, s * (IB + 0.003), h * 2, 0.2, 0.01, IR)); iceSeite(f, -h + 0.9, h - 0.9, [-h + 1.75, h - 1.75], [[-h + 2.5, h - 2.5]]); f.mit('guss').box(h + 0.12, 0.62, 0, 0.28, 3.2, 2.4, '#1b1e20').box(0, 0.3, 0, 14.0, 0.36, 2.5, '#70767a'); iceDach(f, -h + 0.6, buegel ? 2.6 : h - 0.6); if (buegel) buegelRahmen(f); return f.geometrie();
}

// ---------- Vectron und ComfortJet nach Prag: hellblau, dunkelblau und hellgrau ----------
export const VECTRON = { lang: 18.98, zapfen: 9.9 }, KOMFORT = { lang: 26.5, zapfen: 19 };
const VB = '#1d79bf', VD = '#1c3a78', VG = '#d6d9da', VU = '#3a4044';
/** Gemeinsamer Kopf von Lok und Steuerwagen, Spitze bei x = n, Anschluss bei n + 1.9. */
function vectronKopf(n, B, hoch) {
  const k = new Form(), xb = n + 1.9, D = hoch - 3.95, F = [[n + 0.1, 1.05, 1.16, B, 0.75], [n, 1.35, 1.2, B, 0.78], [n + 0.03, 2.05, 1.2, B, 0.8], [n + 0.12, 2.28, 1.2, B, 0.8], [n + 0.82, 3.3, 1.1, B - 0.06, 0.72], [n + 1.02, 3.52, 1.0, 1.32, 0.62], [n + 1.35, 3.78 + D * 0.7, 0.8, 1.12, 0.45], [n + 1.8, 3.95 + D, 0.5, 0.8, 0.08]];
  const p = stirn(k, F, xb, (i, vorn, j) => ['lack', i < 2 ? VB : i < 3 ? VG : VD]), L = (s, a, b) => s > 0 ? [a, b] : [-b, -a];
  // Helles Mittelfeld, das nach unten spitz zuläuft, daneben Lüfterlamellen
  p('lack', 1.95, 2.2, -1.18, 1.18, -1.18, 1.18, VG, 0.008); p('lack', 1.35, 1.95, -0.42, 0.42, -0.62, 0.62, VB, 0.01); p('lack', 1.62, 1.95, -0.3, 0.3, -1.0, 1.0, VG, 0.011);
  p('guss', 2.34, 3.3, -1.12, 1.12, -1.02, 1.02, '#101417', 0.01); beide(s => { p('fenster', 2.4, 3.24, ...L(s, 0.04, 1.07), ...L(s, 0.04, 0.98), SCHEIBE, 0.022); for (let i = 0; i < 4; i++) p('guss', 1.4 + i * 0.11, 1.435 + i * 0.11, ...L(s, 0.45 + i * 0.05, 1.0), ...L(s, 0.45 + i * 0.05, 1.0), '#0e2f4e', 0.016);
    // Hohe schmale Lampen an den Kanten
    p('guss', 1.32, 1.98, ...L(s, 1.0, 1.2), ...L(s, 1.02, 1.2), '#16191b', 0.02); k.mit('licht').rohr(n - 0.03, 1.72, s * 1.1, 0.07, 0.03, LICHT, 'x', 0.07, 14).mit('guss').rohr(n - 0.03, 1.5, s * 1.1, 0.06, 0.03, '#a5201a', 'x', 0.06, 12);
    if (Form.fein) k.leitung([[n + 0.1, 2.3, s * 0.1], [n + 0.3, 2.62, s * 0.3], [n + 0.48, 2.9, s * 0.42]], 0.018, '#0c0e0f', 5, 6).mit('stahl').rohr(n + 0.01, 2.16, s * 0.7, 0.016, 0.6, '#c9ced0', 'z', 0.016, 6); k.mit('guss').rohr(n + 1.1, hoch - 0.12, s * 0.5, 0.07, 0.3, '#2b2f32', 'x', 0.1, 12);
    // Weißer Bogen und dunkle Maske am Seitenfenster
    const q = P => k.mit('lack').viereck(...spiegeln(s, P.map(([x, y]) => [x, y, s * (B + 0.004)]))); });
  p('guss', 3.5, 3.52, -0.1, 0.1, -0.1, 0.1, VD, 0.01); { k.mit('licht').rohr(n + 1.08, 3.62 + D * 0.4, 0, 0.07, 0.05, LICHT, 'x', 0.07, 12); }
  k.mit('guss').rund(n + 0.16, 0.66, 0, 0.5, 0.42, 2.72, VU, 0.05).box(n + 0.2, 0.18, 0, 0.14, 0.5, 2.3, '#4a5154'); puffer(k, n + 0.0); return k;
}
/** Seitliche Bemalung am Führerstand: dunkles Fensterfeld, heller Bogen, dunkelblaue Spitze. */
function vectronSeite(f, n, B, lok) { beide(s => { const e = B + 0.003, v = (P, c, d = 0) => f.mit('lack').viereck(...spiegeln(s, P.map(([x, y]) => [x, y, s * (e + d)])), c); v([[n + 1.88, 1.0], [n + 2.5, 1.0], [n + 2.1, 3.2], [n + 1.88, 3.2]], VD); v([[n + 2.5, 1.0], [n + 3.0, 1.0], [n + 2.5, 3.2], [n + 2.1, 3.2]], VG); f.mit('guss').rund(n + 2.75, 2.1, s * (B + 0.008), 0.95, 0.98, 0.02, '#14181a', 0.01).mit('fenster').rund(n + 2.7, 2.24, s * (B + 0.016), 0.5, 0.74, 0.02, SCHEIBE, 0.01); if (lok) f.mit('guss').box(n + 4.0, 1.08, s * (B + 0.004), 0.76, 2.0, 0.012, '#12233f').mit('lack').box(n + 4.0, 1.1, s * (B + 0.009), 0.7, 1.95, 0.014, VB).mit('stahl').rohr(n + 3.55, 2.0, s * (B + 0.06), 0.02, 1.8, BLANK, 'y', 0.02, 6).rohr(n + 4.45, 2.0, s * (B + 0.06), 0.02, 1.8, BLANK, 'y', 0.02, 6).mit('guss').box(n + 4.0, 0.42, s * 1.36, 0.55, 0.05, 0.2, EISEN).box(n + 4.0, 0.74, s * 1.36, 0.55, 0.05, 0.2, EISEN); }); }
export function vectron() {
  const f = new Form(), n = -8.95, B = 1.48, x = -n - 1.88, k = vectronKopf(n, B, 3.95); f.mit('lack'); laengs(f, ring([[B, 1.0], [B, 3.1], [B - 0.06, 3.3], [1.1, 3.72], [0.8, 3.86]]), -x, x, VB);
  beide(s => { f.mit('lack').box(0, 1.0, s * (B + 0.001), x * 2, 0.5, 0.008, VG).box(0, 1.5, s * (B + 0.001), x * 2, 0.14, 0.01, VD); f.mit('lack').box(0, 0.9, s * (B - 0.02), 17.0, 0.2, 0.06, VU); for (let i = 0; i < 6; i++) { const a = -4.0 + i * 1.6, q = y => [0, y + 0.006, s * (B - 0.06 - (y - 3.3) / 0.42 * 0.32 + 0.014)], P = (u, y) => { const t = q(y); return [u, t[1], t[2]]; }; f.mit('guss').viereck(...spiegeln(s, [P(a - 0.7, 3.32), P(a + 0.7, 3.32), P(a + 0.7, 3.68), P(a - 0.7, 3.68)]), '#2b3b55'); if (Form.fein) for (let j = 1; j < 5; j++) { const t = q(3.32 + j * 0.072); f.box(a, t[1], t[2], 1.36, 0.02, 0.03, '#16243c'); } } });
  vectronSeite(f, n, B, true); { const t = new Form(); vectronSeite(t, n, B, true); f.form(t, 0, 0, 0, Math.PI); } f.form(k, 0, 0, 0, 0); f.form(k, 0, 0, 0, Math.PI);
  f.mit('guss').rund(0, 0.3, 0, 4.6, 0.72, 2.6, '#33393c', 0.1).box(0, 0.86, 0, 17.2, 0.2, 2.5, '#2f3437').mit('stahl').box(0, 3.82, 0, x * 2, 0.06, 1.5, '#6e7a90').rund(-0.2, 3.86, 0, 4.2, 0.18, 1.5, '#5c667a', 0.05); buegelRahmen(f); f.mit('stahl').box(-5.2, 3.88, 0, 3.4, 0.07, 1.5, '#5d6468').box(-5.2, 4.12, 0.5, 1.9, 0.05, 0.06, EISEN).box(-5.2, 4.12, -0.5, 1.9, 0.05, 0.06, EISEN).box(-5.3, 4.28, 0, 1.7, 0.07, 0.1, '#5a6165').box(-5.15, 4.36, 0, 0.3, 0.04, 1.6, '#3a3f42'); return f.geometrie();
}
/** Reisezugwagen mit geripptem Dach; kopf = Steuerwagen mit Spitze bei −x. */
export function komfort(kopf) {
  const f = new Form(), h = 13.1, B = 1.41, n = -h, x0 = kopf ? n + 1.88 : -h, m = (x0 + h) / 2, l = h - x0; f.mit('lack'); laengs(f, ring([[1.36, 0.6], [B, 0.85], [B, 2.95], [1.36, 3.15], [1.2, 3.42]]), x0, h, VB); f.mit('stahl'); laengs(f, ring([[1.2, 3.42], [0.72, 3.86], [0.4, 3.95]]), x0, h, '#8b97b0');
  beide(s => {
    f.mit('lack').box(m, 0.86, s * (B + 0.001), l, 0.76, 0.01, VG).box(m, 1.62, s * (B + 0.002), l, 0.16, 0.012, VD); { const P = (x, y) => [x, y, s * (1.36 - (y - 3.15) / 0.27 * 0.16 + 0.006)]; f.viereck(...spiegeln(s, [P(x0, 3.16), P(h, 3.16), P(h, 3.4), P(x0, 3.4)]), VG); }
    if (Form.fein) for (let i = 0; i < 5; i++) { const y = 3.48 + i * 0.075; f.mit('stahl').box(m, y, s * (1.2 - (y - 3.42) / 0.44 * 0.48 + 0.01), l - 3.2, 0.03, 0.05, '#77839d'); }
    const a = kopf ? n + 7.3 : -9.6, b = 9.6; f.mit('guss').box((a + b) / 2, 1.9, s * (B + 0.003), b - a, 0.92, 0.012, '#171c20'); const k = Math.round((b - a) / 1.75), w = (b - a) / k; for (let i = 0; i < k; i++) f.mit('fenster').rund(a + (i + 0.5) * w, 1.97, s * (B + 0.008), w - 0.3, 0.78, 0.018, ETLICHT, 0.009);
    for (const x of kopf ? [n + 5.9, 11.9] : [-11.9, 11.9]) f.mit('lack').box(x, 0.66, s * (B + 0.008), 0.95, 2.3, 0.02, VD).mit('guss').rund(x, 1.42, s * (B + 0.016), 0.34, 1.3, 0.02, '#12161a', 0.01).mit('fenster').rund(x, 1.48, s * (B + 0.022), 0.26, 1.18, 0.018, ETLICHT, 0.009).mit('guss').box(x, 0.36, s * (B - 0.1), 0.8, 0.05, 0.26, EISEN);
    f.mit('lack').box(m + 0.4, 0.42, s * (B - 0.06), 13.0, 0.3, 0.06, '#b9bec0');
  });
  f.mit('guss').box(m, 0.34, 0, 12.6, 0.5, 2.3, '#3a4043').box(0, 0.62, 0, l - 1.5, 0.3, 2.2, '#2f3437'); for (const s of kopf ? [1] : [-1, 1]) { f.mit('guss').box(s * (h + 0.06), 0.95, 0, 0.2, 2.6, 1.5, SCHWARZ); puffer(f, s * h); } if (kopf) { vectronSeite(f, n, B, false); f.form(vectronKopf(n, B, 3.97), 0, 0, 0, 0); } return f.geometrie();
}
