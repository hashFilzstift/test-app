// Empfangsgebäude: Chemnitz, Dresden, Leipzig, Zwickau und Oberwiesenthal nach Fotos, alle übrigen auf ihrem echten Grundriss in fünf sächsischen Bauweisen. Dazu Lokschuppen und die Maße der großen Hallen.
import { Form } from './form.js';
import { scheibe } from './bauten.js';
import { wand, fenster, reihe, koerper, sattel, walm, flach, gaube, schornstein, uhr } from './fassade.js';

const GRAD = Math.PI / 180;
/** Vordach an der Wand v, das in Richtung s (±1) ragt: Stützen, Träger, geneigtes Dach. */
function vordach(f, u0, u1, v, s, y, o = {}) {
  const t = o.tief ?? 3.2, h = o.h ?? 3.7, a = v + s * t, n = Math.max(1, Math.round((u1 - u0) / 5.5)), c = o.farbe ?? '#5b6266', g = o.stahl ?? '#3f4b46', d = 0.14, P = [[u0, v], [u1, v], [u1, a], [u0, a]], y0 = y + h + 0.35, y1 = y + h; if (s < 0) P.reverse();
  const H = p => (Math.abs(p[1] - v) < 0.01 ? y0 : y1), q = (p, e) => [p[0], H(p) + e, p[1]];
  f.mit(o.glas ? 'glas' : 'dach').viereck(q(P[3], d), q(P[2], d), q(P[1], d), q(P[0], d), c); f.mit('holz').viereck(q(P[0], 0), q(P[1], 0), q(P[2], 0), q(P[3], 0), o.unten ?? '#a5947a'); f.mit('lack'); for (let i = 0; i < 4; i++) { const A = P[i], B = P[(i + 1) % 4]; f.viereck(q(A, d), q(A, -0.08), q(B, -0.08), q(B, d), g); f.viereck(q(B, d), q(B, -0.08), q(A, -0.08), q(A, d), g); }
  f.mit('guss'); for (let i = 0; i <= n; i++) { const u = u0 + 0.3 + (u1 - u0 - 0.6) * i / n; f.box(u, y1 - 0.2, (v + a) / 2, 0.12, 0.3, t, g); if (!o.frei) f.rohr(u, y + h / 2 - 0.1, a - s * 0.35, 0.09, h, g, 'y', 0.07, 8); if (i < n) f.mit('licht').box(u + (u1 - u0 - 0.6) / n / 2, y1 - 0.02, v + s * t * 0.5, 1.1, 0.05, 0.14, '#ffe9c0').mit('guss'); }
}
const oberlichter = (f, u0, u1, v0, v1, y) => { const laengs = u1 - u0 > v1 - v0, l = laengs ? u1 - u0 : v1 - v0, b = laengs ? v1 - v0 : u1 - u0, n = Math.floor(l / 9); for (let i = 0; i < n; i++) { const p = (i + 0.5) * l / n, x = laengs ? u0 + p : (u0 + u1) / 2, z = laengs ? (v0 + v1) / 2 : v0 + p, B = b * 0.45; f.mit('putz').box(x, y, z, laengs ? 3 : B, 0.5, laengs ? B : 3, '#a9a59b').mit('glas').box(x, y + 0.5, z, laengs ? 2.7 : B - 0.3, 0.12, laengs ? B - 0.3 : 2.7, '#8fa3ab'); } };
const E = (h, b, hoch, o = {}) => ({ h, ab: o.ab, br: o.br, gesims: o.gesims, quader: o.quader, farbe: o.farbe, art: o.art, wahl: o.wahl, fenster: b && { b, h: hoch, ...o.f } });
/** Tür statt Fenster in der Mitte der Seite k. */
const mitTuer = (k, f, t) => (i, n, s) => s === k && (t.zahl ?? 1) > Math.abs(2 * i - n + 1) ? { ...f, ...t, tuer: true, y: -(t.br ?? 0.95) + 0.05 } : f;

function chemnitz(f) {
  const c = '#e3d6b2', st = '#bfa577', d = '#4b4d51', B = { bogen: true, stein: st }, eg = { b: 1.5, h: 3.3, ...B }, W = { farbe: c, stein: st, ecken: true, sockel: 0.9 };
  const fl = (u0, u1, drei) => { const k = koerper(f, u0, u1, -6.8, drei ? 12 : 10.5, 0, { ...W, ab: 2.9, blind: [2], etagen: [E(5.3, 1.5, 3.3, { f: B, gesims: true, quader: true, wahl: drei ? mitTuer(0, eg, { b: 2.3, h: 4.4, zahl: 4 }) : null, ab: drei ? 4 : 2.9 }), E(4.3, 1.1, 2.3, { f: { stein: st, krone: 1 }, ab: drei ? 2.05 : 2.9 }), ...(drei ? [E(3.8, 1.0, 1.9, { f: { stein: st }, ab: 2.05 })] : [])] }); walm(f, u0, u1, -6.8, drei ? 12 : 10.5, k.h, { h: drei ? 4.6 : 3.4, farbe: d, ueber: 0.7 }); return k; };
  fl(-80, -59); fl(-26, -6.5); const m = fl(-59, -26, true); fl(-100, -80); fl(-6.5, 22.5);
  uhr(f, -42.5, m.h - 2.0 + 0.1, -7, 1.15, 0, -1); vordach(f, -56, -29, -7, -1, 0, { tief: 4.4, h: 5.3, glas: true, farbe: '#86a796', stahl: '#4f6b5c', unten: '#9db8a8' });
  for (const u of [-91, -70, -50, -35, -16, 8]) schornstein(f, u, u < -58 || u > -27 ? 11.5 : 16, 4, 2.2);
  koerper(f, -100, 22.5, 10.5, 38, 0, { farbe: '#d9cfb4', stein: st, blind: [0], ab: 3.6, etagen: [E(5.6, 1.5, 2.8, { f: { stein: st } })] }); flach(f, -100, 22.5, 10.5, 38, 5.6); oberlichter(f, -98, 20, 12.5, 36.5, 5.7);
  // Querbahnsteig und Westflügel
  koerper(f, 22.5, 70, -6, 36, 0, { farbe: '#cfd3d2', art: 'lack', stein: '#8f979a', sockel: 0.3, ab: 3.2, etagen: [E(5, 2.9, 3.9, { br: 0.4, f: { sprosse: '#7d868a', bank: false } }), E(5, 2.9, 3.4, { br: 0.8, f: { sprosse: '#7d868a', bank: false } })] }); flach(f, 22.5, 70, -6, 36, 10, { farbe: '#9ba1a2' }); oberlichter(f, 25, 68, -4, 34, 10.1);
  const w = koerper(f, 28, 181, -53, -25, 0, { ...W, ab: 3.3, etagen: [E(5, 1.4, 3, { f: B, gesims: true, quader: true }), E(4.1, 1.1, 2.2, { f: { stein: st } })] }); walm(f, 28, 181, -53, -25, w.h, { h: 5, farbe: d, ueber: 0.6, kurz: 0.5 }); koerper(f, 28, 70, -25, -6, 0, { farbe: '#cfd3d2', art: 'lack', stein: '#8f979a', blind: [0, 2, 3], ab: 3.2, etagen: [E(8, 2.9, 5.5, { br: 1, f: { sprosse: '#7d868a', bank: false } })] }); flach(f, 28, 70, -25, -6, 8, { farbe: '#9ba1a2' });
}
function dresden(f) {
  const c = '#bda680', st = '#d1bd97', d = '#565f63', B = { bogen: true, stein: st }, eg = { b: 1.6, h: 3.9, ...B }, W = { farbe: c, stein: st, ecken: true, sockel: 1.1, sockelfarbe: '#8f8067' };
  for (const [u0, u1, v0, v1, blind] of [[-34, 2, -29, -12, [2, 1]], [20, 57, -29, -12, [2, 3]], [-34, 2, 10, 26.5, [0, 1]], [20, 57, 10, 26.5, [0, 3]]]) { const k = koerper(f, u0, u1, v0, v1, 0, { ...W, blind, ab: 3.4, etagen: [E(6, 1.6, 3.9, { f: B, gesims: true, quader: true, wahl: (i, n, s) => s === 1 && Math.abs(2 * i - n + 1) < 2 ? { ...eg, tuer: true, y: -0.9 } : eg }), E(5, 1.3, 2.9, { f: { stein: st, krone: 2 } })] }); flach(f, u0, u1, v0, v1, k.h, { farbe: '#7d8482', rand: st, attika: 1 }); oberlichter(f, u0 + 2, u1 - 2, v0 + 2, v1 - 2, k.h); }
  // Langhaus und Querhaus mit großen Bogenfenstern
  const H = 15.5; for (const [u0, u1, v0, v1, l] of [[-36, 58.3, -12, 10, true], [2, 20, -30, 27.3, false]]) { const e = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]; for (let k = 0; k < 4; k++) { const w = wand(f, e[k], e[(k + 1) % 4], 0, H, c); w.band(H - 0.6, H, 0.35, st, 'putz'); if (l === (k % 2 === 1)) { fenster(w, w.l / 2, 4.9, { b: l ? 12 : 9, h: 12.6 - (l ? 0 : 2), ...B, rand: 0.9, teilung: [-0.66, -0.33, 0, 0.33, 0.66].map(q => [q]), sprosse: '#6d7678' }); for (const q of l ? [-4, -1.35, 1.35, 4] : [-2.6, 0, 2.6]) fenster(w, w.l / 2 + q, 0.1, { b: 1.9, h: 3.6, tuer: true, stein: st }); for (const s of [1.3, w.l - 1.3]) w.flaeche(s - 1, 0, s + 1, H - 0.6, 0.25, st, 'putz'); } else for (let s = 4; s < w.l - 3; s += 5.5) fenster(w, s, 11.6, { b: 2.4, h: 2.6, ...B, bank: false }); } sattel(f, u0, u1, v0, v1, H, { h: 5, farbe: d, wand: c, ueber: 0.4, holz: st }, l); }
  // Glaskuppel
  const N = 20, R = 10.5, x = 11, z = -1; f.mit('putz').rohr(x, 20.4, z, R + 0.6, 4, st, 'y', R + 0.6, N); const P = (i, j) => { const a = i / N * 2 * Math.PI, b = j / 6 * Math.PI / 2; return [x + Math.cos(a) * Math.cos(b) * R, 22.4 + Math.sin(b) * R * 0.92, z + Math.sin(a) * Math.cos(b) * R]; };
  f.mit('glas'); for (let i = 0; i < N; i++) for (let j = 0; j < 6; j++) f.viereck(P(i, j + 1), P(i + 1, j + 1), P(i + 1, j), P(i, j), j % 2 ? '#93aab3' : '#a5bac1'); f.mit('stahl'); for (let i = 0; i < N; i += 2) for (let j = 0; j < 6; j++) { const a = P(i, j), b = P(i, j + 1), s = i / N * 2 * Math.PI, k = [-Math.sin(s) * 0.13, 0, Math.cos(s) * 0.13], o = (q, e) => [q[0] + Math.cos(s) * 0.08 + k[0] * e, q[1] + 0.08, q[2] + Math.sin(s) * 0.08 + k[2] * e]; f.viereck(o(b, -1), o(b, 1), o(a, 1), o(a, -1), '#6b7579'); } f.mit('guss').rohr(x, 33, z, 1.2, 2, '#59676a', 'y', 1.2, 10).dreh(x, 34, z, [[1.5, 0], [0.9, 0.8], [0.1, 2.4]], '#59676a', 12);
  // Uhrturm an der Nordostecke
  const t = koerper(f, 48.5, 57.5, -30, -21.5, 0, { ...W, ab: 3, etagen: [E(11, 1.2, 6, { br: 2, f: B, gesims: true }), E(9, 1, 3, { br: 1.4, f: B, gesims: true }), E(7, 0, 0)] }); walm(f, 48.5, 57.5, -30, -21.5, t.h, { h: 9, farbe: '#5d7a6c', ueber: 0.6 }); for (const [u, v, a, b] of [[57.5, -25.75, 1, 0], [53, -30, 0, -1], [48.5, -25.75, -1, 0], [53, -21.5, 0, 1]]) uhr(f, u, 23.3, v, 1.7, a, b);
  const q = new Form(); vordach(q, -12, 12, 0, 1, 0, { tief: 5, h: 4.6, glas: true, farbe: '#93a7ad', stahl: '#5c686c', unten: '#9fb0b5' }); f.form(q, 58.3, 0, -1, Math.PI / 2);
}
function leipzig(f) {
  const c = '#b3a388', st = '#a08f72', d = '#8b4936', B = { bogen: true, stein: st }, W = { farbe: c, stein: st, ecken: true, sockel: 1.4, sockelfarbe: '#837761' }, vier = (ab = 3.6) => [E(6, 1.9, 3.9, { f: B, gesims: true, quader: true, br: 1, ab }), E(4.6, 1.3, 2.9, { f: { stein: st }, ab }), E(4.2, 1.3, 2.5, { f: { stein: st }, ab }), E(3.8, 1.3, 2, { f: { stein: st }, ab })];
  const pfeiler = (w, a, h) => { for (let s = a / 2; s < w.l; s += a) { w.flaeche(s - 0.42, 6, s + 0.42, h - 0.5, 0.3, st, 'putz'); } };
  // Fassade zum Willy-Brandt-Platz, dahinter die Querbahnsteighalle
  const m = koerper(f, 24, 46, -131, 167, 0, { ...W, blind: [3], etagen: vier() }); walm(f, 24, 46, -131, 167, m.h, { h: 8, farbe: d, ueber: 0.8 }); { const w = m.W[1], n = Math.floor((w.l - 0.8) / 3.6), a = w.l / n; for (let i = 1; i < n; i++) { const s = i * a; w.flaeche(s - 0.4, 6, s + 0.4, m.h - 0.5, 0.3, st, 'putz'); } }
  const q = koerper(f, -23, 24, -131, 112, 0, { ...W, ohne: [1], blind: [0, 2], ab: 9, etagen: [E(19, 5.6, 13, { br: 5, f: { bogen: true, stein: st, teilung: [[-0.5], [0], [0.5]] } })] }); sattel(f, -23, 24, -131, 112, q.h, { h: 6.5, farbe: '#767d80', wand: c, holz: st }, false); f.mit('glas'); for (const s of [-1, 1]) for (let v = -124; v < 104; v += 11) { const A = [0.5 + s * 5, q.h + 5.35, v], Z = [0.5 + s * 13, q.h + 3.15, v], e = p => [p[0], p[1], p[2] + 8]; if (s > 0) f.viereck(A, e(A), e(Z), Z, '#93a8b0'); else f.viereck(e(A), A, Z, e(Z), '#93a8b0'); }
  // Zwei Eingangshallen
  for (const [v0, v1] of [[-74, -26], [61.5, 110]]) { const k = koerper(f, 46, 82, v0, v1, 0, { ...W, blind: [3], ab: 5.8, etagen: [E(6.2, 2.5, 4.6, { f: { stein: st }, br: 0.1, gesims: true, quader: true, wahl: (i, n, s) => s === 1 ? { b: 2.6, h: 4.8, tuer: true, stein: st } : { b: 2, h: 3.6, bogen: true, stein: st, y: 1 } }), E(18, 3.2, 14, { br: 1.4, f: { bogen: true, stein: st, rand: 0.35, teilung: [[-0.34], [0.34]] } })] }); pfeiler(k.W[1], k.W[1].l / 8, k.h); walm(f, 46, 82, v0, v1, k.h, { h: 9, farbe: d, ueber: 0.9 }); uhr(f, 82.1, 22.4, (v0 + v1) / 2, 1.3, 1, 0); }
  const a = koerper(f, 46, 54, -26, 61.5, 0, { ...W, blind: [3], ab: 5, etagen: [E(6.4, 3.4, 4.9, { br: 0.2, f: B })] }); flach(f, 46, 54, -26, 61.5, a.h, { rand: st }); for (const [v0, v1] of [[-131, -116], [112, 167]]) { const e = koerper(f, 42, 50, v0, v1, 0, { ...W, blind: [3], etagen: [...vier(), E(3, 0, 0)] }); walm(f, 42, 50, v0, v1, e.h, { h: 5, farbe: d }); }
  // Seitenflügel
  const w = koerper(f, -225, 24, 141, 167, 0, { ...W, blind: [0, 1], etagen: vier(4) }); walm(f, -225, 24, 141, 167, w.h, { h: 8, farbe: d, ueber: 0.8 }); const g = koerper(f, -225, -23, 114, 141, 0, { ...W, blind: [0, 2], ab: 4, etagen: vier(4).slice(0, 2) }); flach(f, -225, -23, 114, 141, g.h, { rand: st }); oberlichter(f, -222, -26, 116, 139, g.h); koerper(f, -23, 24, 112, 141, 0, { ...W, blind: [0, 1, 2], etagen: vier(4) }); flach(f, -23, 24, 112, 141, 18.6, { rand: st });
  const o = koerper(f, -225, -61, -129, -112, 0, { ...W, blind: [2], etagen: vier(4).slice(0, 3) }); walm(f, -225, -61, -129, -112, o.h, { h: 6, farbe: d, ueber: 0.7 }); const p = koerper(f, -61, -23, -131, -104, 0, { ...W, blind: [1, 2], etagen: vier(4) }); walm(f, -61, -23, -131, -104, p.h, { h: 7, farbe: d, ueber: 0.7 });
}
function zwickau(f) {
  const c = '#5a3a31', st = '#85695b', d = '#4b4344', W = { farbe: c, art: 'mauer', stein: st, sockel: 1, sockelfarbe: '#6f675d' }, kl = { b: 1.15, h: 1.5, stein: '#e7e2d6', rand: 0.1 };
  const e = koerper(f, -15, 17, -35, -9, 0, { ...W, blind: [3], ab: 3, etagen: [E(4.6, 2.2, 3.4, { br: 0.1, f: { stein: '#d9cfbd', rand: 0.12 }, wahl: (i, n, s) => s ? { b: 1.6, h: 2.6, stein: '#d9cfbd', y: 0.9 } : { b: 2.3, h: 3.3, tuer: true, stein: '#d9cfbd' } }), E(12.6, 1.0, 9.6, { br: 0.9, f: { stein: '#d9cfbd', rand: 0.1, teilung: [[0]] } })] }); walm(f, -15, 17, -35, -9, e.h, { h: 6, farbe: d, ueber: 0.9 }); uhr(f, 1, 15.9, -35.1, 1.25, 0, -1); vordach(f, -13, 15, -35, -1, 0, { tief: 3.4, h: 4, farbe: '#6a6560', frei: true });
  const w = koerper(f, -48, -15, -34.5, -15, 0, { ...W, blind: [1], ab: 2.7, etagen: [E(4, 1.15, 1.7, { f: kl }), E(3.5, 1.15, 1.5, { f: kl }), E(3.5, 1.15, 1.5, { f: kl })] }), D = (walm(f, -48, -15, -34.5, -15, w.h, { h: 5, farbe: d, ueber: 0.7 }), koerper(f, -48, -15, -15, 19, 0, { ...W, blind: [0, 1], ab: 3.4, etagen: [E(4.8, 1.5, 2, { f: { ...kl, b: 1.5, h: 2 } })] })); flach(f, -48, -15, -15, 19, D.h, { rand: st }); oberlichter(f, -46, -17, -13, 17, D.h);
  const r = koerper(f, -15, 15, -9, 12.5, 0, { ...W, blind: [0, 3], ab: 3.4, etagen: [E(7.5, 1.7, 4, { f: { ...kl, b: 1.7, h: 4 } })] }); flach(f, -15, 15, -9, 12.5, r.h, { rand: st }); oberlichter(f, -13, 13, -7, 10, r.h); koerper(f, -48, -40, 19, 29, 0, { ...W, ab: 3, blind: [0], etagen: [E(4.8, 1.2, 1.6, { f: kl })] }); flach(f, -48, -40, 19, 29, 4.8, { rand: st });
  const s = koerper(f, 17, 37, -18.8, 4, 0, { ...W, ab: 2.8, blind: [3], etagen: [E(4, 1.15, 1.7, { f: kl }), E(3.5, 1.15, 1.5, { f: kl })] }); walm(f, 17, 37, -18.8, 4, s.h, { h: 5, farbe: d, ueber: 0.7 }); koerper(f, 17, 29, -25, -18.8, 0, { ...W, ab: 2.8, blind: [2, 3], etagen: [E(4, 1.15, 1.7, { f: kl })] }); flach(f, 17, 29, -25, -18.8, 4, { rand: st }); vordach(f, -12, 14, 12.5, 1, 0, { tief: 3, h: 3.8 });
}
function oberwiesenthal(f) {
  const w = '#ece7da', d = '#6f7376', st = '#b9b0a0', F = { b: 1.1, h: 1.5, stein: '#8b5a42', rand: 0.08 }, niedrig = (u0, u1, v0, v1, blind, h) => { const k = koerper(f, u0, u1, v0, v1, 0, { farbe: w, stein: '#8a8478', sockel: 0.7, blind, ab: 2.6, etagen: [E(3.5, 1.1, 1.5, { f: F, wahl: (i, n, s) => s === 0 && i === (n >> 1) ? { b: 1.1, h: 2.3, tuer: true, y: -0.9 } : F })] }); walm(f, u0, u1, v0, v1, k.h, { h, farbe: d, ueber: 0.6 }); };
  const r = { b: 1.1, h: 1.7, stein: '#d8d0bf', rand: 0.1 }, k = koerper(f, 1, 10.9, -6.8, 7.6, 0, { farbe: '#7d3c31', art: 'mauer', stein: st, sockel: 0.9, ab: 2.4, etagen: [E(3.7, 1.2, 2, { f: r, gesims: true, wahl: mitTuer(0, { ...r, h: 2 }, { b: 1.4, h: 2.7 }) }), E(3.4, 1.1, 1.7, { f: r }), E(3.2, 1.1, 1.6, { f: r })] }); const D = sattel(f, 1, 10.9, -6.8, 7.6, k.h, { h: 4.6, farbe: d, wand: '#7d3c31', wandart: 'mauer', ueber: 0.7, holz: '#6a4a36' }, false); schornstein(f, 7.9, k.h + 2, 2, 3); uhr(f, 5.95, k.h + 1.4, -6.9, 0.6, 0, -1); void D;
  niedrig(10.9, 36.8, -4.3, 6, [3], 2.8); niedrig(-20.5, 1, -5.2, 7.4, [1], 3); vordach(f, 11.4, 24, -4.5, -1, 0, { tief: 2.2, h: 3, farbe: '#6f7376', stahl: '#4b3d30' });
}
const GROSS = [[-33111.8, 17775.5, -75.6, chemnitz], [23309.3, -4516.4, 27.2, dresden], [-70968.2, -38844.4, 124.5, leipzig], [-65231, 31285.7, 145.1, zwickau], [-30437, 64319.2, -12.5, oberwiesenthal]];
/** Die großen Hallen: Mitte, Gleisrichtung und je Schiff [u0, u1, v0, v1, Kämpfer, Stich]; haut: Farbe der Dachhaut, glas: welche der acht Felder Glas sind. */
export const HALLEN = [
  { x: 23243.5, z: -4515.3, w: 27, haut: '#e9ebe8', innen: '#f4f4ee', glas: [], stahl: '#6d787a', schiffe: [[-141, 121, -96, -60.5, 7.5, 7], [-131, 22, -59.5, -4.5, 9, 15], [-141, 121, -3, 37, 7.5, 7.5]] },
  { x: -70884.7, z: -38864.8, w: 124.4, haut: '#767d80', innen: '#8d9391', glas: [3, 4], stahl: '#59666a', schiffe: [0, 1, 2, 3, 4, 5].map(i => [-161, 36, -54 + i * 37.33, -54 + (i + 1) * 37.33, 7.8, 11]) },
  { x: -33061.9, z: 17723.8, w: 104.5, kasten: true, haut: '#a9b1b3', innen: '#c5cbcb', stahl: '#8b9193', schiffe: [[-119, -8, -54, 59, 15], [-8, 98, -54, -4, 15]] },
];

// ---------- alle übrigen Empfangsgebäude ----------
/** Zerlegt einen Grundriss in Rechtecke längs seiner Hauptrichtung. */
export function zerlegen(P) {
  const n = P.length, K = P.map((a, i) => { const c = P[(i + 1) % n]; return [Math.hypot(c.x - a.x, c.z - a.z), Math.atan2(c.z - a.z, c.x - a.x)]; }), V = Math.PI / 2; let w = 0, best = 0;
  for (const [l, a] of K) { if (l < 2) continue; let s = l * 0.001; for (const [m, b] of K) { const d = ((b - a) % V + V) % V; if (Math.min(d, V - d) < 0.07) s += m; } if (s > best) { best = s; w = a; } }
  const cx = P.reduce((s, p) => s + p.x, 0) / n, cz = P.reduce((s, p) => s + p.z, 0) / n; let Q; const um = () => { const c = Math.cos(w), s = Math.sin(w); Q = P.map(p => [(p.x - cx) * c + (p.z - cz) * s, -(p.x - cx) * s + (p.z - cz) * c]); }; um();
  const span = k => Math.max(...Q.map(q => q[k])) - Math.min(...Q.map(q => q[k])); if (span(1) > span(0) * 1.05) { w += V; um(); }
  const U = []; for (const u of Q.map(q => q[0]).sort((a, b) => a - b)) if (!U.length || u - U.at(-1) > 2.2) U.push(u); U[U.length - 1] = Math.max(...Q.map(q => q[0]));
  const schnitt = u => { const S = []; Q.forEach((a, i) => { const b = Q[(i + 1) % n]; if (a[0] > u !== b[0] > u) S.push(a[1] + (b[1] - a[1]) * (u - a[0]) / (b[0] - a[0])); }); S.sort((a, b) => a - b); let r = null; for (let i = 0; i + 1 < S.length; i += 2) if (!r || S[i + 1] - S[i] > r[1] - r[0]) r = [S[i], S[i + 1]]; return r; }, R = [];
  for (let i = 0; i + 1 < U.length; i++) { const l = U[i + 1] - U[i], s = [0.15, 0.5, 0.85].map(t => schnitt(U[i] + l * t)).filter(Boolean); if (!s.length) continue; const v0 = Math.max(...s.map(q => q[0])), v1 = Math.min(...s.map(q => q[1])); if (v1 - v0 < 2.5) continue; const a = R.at(-1); if (a && Math.abs(a[1] - U[i]) < 0.1 && Math.abs(a[2] - v0) < 1.3 && Math.abs(a[3] - v1) < 1.3) { a[1] = U[i + 1]; a[2] = Math.max(a[2], v0); a[3] = Math.min(a[3], v1); } else R.push([U[i], U[i + 1], v0, v1]); }
  return { cx, cz, w, R };
}
const STILE = [
  { farbe: '#a3634a', art: 'mauer', stein: '#cdb791', dach: '#54575b', bogen: true }, { farbe: '#8d4f3c', art: 'mauer', stein: '#b9a88a', dach: '#4d5054', bogen: true },
  { farbe: '#e4d8b6', art: 'putz', stein: '#c0a679', dach: '#8a4934', bogen: true }, { farbe: '#d8c08c', art: 'putz', stein: '#b79c70', dach: '#6b4a40', bogen: false }, { farbe: '#e9e4d6', art: 'putz', stein: '#a98f74', dach: '#57595c', bogen: true },
  { farbe: '#efe9db', art: 'putz', stein: '#7a5238', dach: '#7c4535', holz: true }, { farbe: '#dccaa6', art: 'putz', stein: '#6b4a33', dach: '#5a5a5d', holz: true },
  { farbe: '#cfcabf', art: 'putz', stein: '#9a958b', dach: '#8a867c', neu: true },
];
/** frei(u, v): ist dort Platz neben dem Gleis? seite: auf welcher Seite (±v) die Gleise liegen. */
function allgemein(f, R, F, wuerfel, seite, frei) {
  const klein = F < 190, N = Math.floor(wuerfel * 997), S = STILE[F > 900 && N % 4 === 0 ? 7 : klein && N % 5 < 3 ? 5 + N % 2 : N % 5], flaeche = r => (r[1] - r[0]) * (r[3] - r[2]), haupt = R.reduce((a, b) => flaeche(b) * (1 + (b[3] - b[2]) / 60) > flaeche(a) * (1 + (a[3] - a[2]) / 60) ? b : a), G = F < 75 ? 1 : F < 650 ? 2 : 3, gl = seite > 0 ? 2 : 0;
  R.forEach((r, i) => {
    const [u0, u1, v0, v1] = r, H = r === haupt, n = H || R.length === 1 ? G : flaeche(r) < 40 || N % 3 && v1 - v0 < (haupt[3] - haupt[2]) * 0.93 ? Math.max(1, G - 1) : Math.max(1, G - (i % 2)), b = v1 - v0, l = u1 - u0, blind = []; if (Math.abs((R[i - 1]?.[1] ?? 1e9) - u0) < 0.1) blind.push(3); if (Math.abs((R[i + 1]?.[0] ?? 1e9) - u1) < 0.1) blind.push(1);
    const eg = S.neu ? { b: 2.2, h: 2.1, sprosse: '#5f676b', bank: false } : { b: 1.15, h: klein ? 1.8 : 2.6, bogen: S.bogen && !klein, stein: S.stein }, og = S.neu ? { ...eg, h: 1.7 } : { b: 1.05, h: klein ? 1.5 : 1.9, stein: S.stein, krone: !klein && N % 2 ? 1 : 0 }, tuer = { b: S.neu ? 2.4 : 1.5, h: klein ? 2.5 : 3.5 };
    const etagen = [E(klein ? 3.4 : 4.4, 1, 1, { f: eg, gesims: !klein && !S.neu, quader: S.art === 'putz' && !klein && !S.neu, wahl: H ? (q, m, s) => (s === 0 || s === 2) && q === m >> 1 ? { ...eg, ...tuer, tuer: true, y: -0.9 } : eg : null })]; for (let q = 1; q < n; q++) etagen.push(E(klein ? 3.1 : 3.7, 1, 1, { f: q === 2 ? { ...og, h: og.h - 0.3, krone: 0 } : og, farbe: S.holz && q === n - 1 ? '#7b5638' : null, art: 'holz' }));
    const k = koerper(f, u0, u1, v0, v1, 0, { ...S, ecken: !klein && !S.neu, blind, ab: S.neu ? 3 : klein ? 2.5 : 2.9, sockel: 0.7, traufe: !S.holz, etagen }), kurz = Math.min(b, l);
    if (S.neu || kurz > 21) { flach(f, u0, u1, v0, v1, k.h, { rand: S.stein }); if (kurz > 9) oberlichter(f, u0 + 1.5, u1 - 1.5, v0 + 1.5, v1 - 1.5, k.h); }
    else { const quer = R.length > 2 && H && l < b * 1.9 || l < b * 0.8, h = Math.min(6.5, kurz * (S.holz ? 0.42 : 0.33)); if (!quer && !S.holz && (N + i) % 3 === 0) walm(f, u0, u1, v0, v1, k.h, { h, farbe: S.dach, ueber: 0.55 }); else { const D = sattel(f, u0, u1, v0, v1, k.h, { h: quer ? Math.min(6.5, l * 0.4) : h, farbe: S.dach, wand: S.holz ? '#7b5638' : S.farbe, wandart: S.holz ? 'holz' : S.art, ueber: S.holz ? 1.05 : 0.5, holz: S.holz ? '#5f412a' : S.stein }, !quer); if (!quer && l > 11 && !S.holz && b > 8) for (let q = 0, m = Math.floor(l / 5); q < m; q++) for (const s of [-1, 1]) gaube(f, D, u0 + (q + 0.5) * l / m, s, { wand: S.farbe, art: S.art, farbe: S.dach }); for (const s of [-1, 1]) if (Form.fein && !blind.includes(quer ? 0 : s > 0 ? 1 : 3)) { const e = quer ? s > 0 ? [[u1, v1], [u0, v1]] : [[u0, v0], [u1, v0]] : s > 0 ? [[u1, v0], [u1, v1]] : [[u0, v1], [u0, v0]], w = wand(f, e[0], e[1], 0, -1, S.farbe); fenster(w, w.l / 2, k.h + 0.5, { b: 0.9, h: Math.min(1.6, h * 0.45), stein: S.stein }); } }
      schornstein(f, u0 + l * 0.28, k.h + h * 0.35, (v0 + v1) / 2 + b * 0.12, h * 0.65 + 1); if (l > 14) schornstein(f, u0 + l * 0.74, k.h + h * 0.35, (v0 + v1) / 2 - b * 0.1, h * 0.65 + 1); }
    // Zum Bahnsteig hin Vordach und Uhr
    const v = seite > 0 ? v1 : v0; if (l > 6 && F > 60) { let ok = true; for (let u = u0; ok && u <= u1; u += 3) ok = frei(u, v + seite * 3.4); if (ok) vordach(f, u0 + 0.6, u1 - 0.6, v, seite, 0, { tief: 3, h: klein ? 2.95 : 3.65, farbe: S.neu ? '#7f8588' : S.dach, stahl: S.holz ? '#5f412a' : '#3f5148' }); } if (H && F > 60) { uhr(f, (u0 + u1) / 2, (klein ? 3.4 : 4.4) + (n > 1 ? 0.35 : -0.35) + (G > 1 ? 0.3 : 0), v + seite * 0.12, 0.42, 0, seite); } void gl;
  });
}
/** Baut das Empfangsgebäude b; liefert Form, Mitte und Drehung. */
export function empfang(b, P, G) {
  const g = GROSS.find(q => Math.hypot(q[0] - b.x, q[1] - b.z) < 12), f = new Form(); if (g) { g[3](f); return { f, x: g[0], z: g[1], w: g[2] * GRAD, gross: true }; }
  const { cx, cz, w, R } = zerlegen(P); if (!R.length) return null; let F = 0; for (const r of R) F += (r[1] - r[0]) * (r[3] - r[2]); const c = Math.cos(w), s = Math.sin(w), ort = (u, v) => [cx + u * c - v * s, cz + u * s + v * c], m = G.naechstes(cx, cz, 90), x = Math.sin(b.x * 12.9898 + b.z * 78.233) * 43758.5453; let seite = 1; if (m) { const i = m.i ?? 0; seite = -(G.X[i] - cx) * s + (G.Z[i] - cz) * c >= 0 ? 1 : -1; }
  allgemein(f, R, F, x - Math.floor(x), seite, (u, v) => { const o = ort(u, v); return !G.nah(o[0], o[1], 1.9); }); return { f, x: cx, z: cz, w };
}
/** Lokschuppen: Ziegelwände mit Segmentbogenfenstern, Tore zur Gleisseite, Rauchabzüge. P in Kachelkoordinaten. */
export function lokschuppen(f, P, y, tor) {
  P.forEach((p, i) => {
    const c = P[(i + 1) % P.length], l = Math.hypot(c.x - p.x, c.z - p.z); if (l < 0.3) return; const w = wand(f, [p.x, p.z], [c.x, c.z], y - 3, y + 7, '#9a5a45', 'mauer'); w.flaeche(0, y - 3, l, y + 0.7, 0.06, '#837c70', 'fels'); w.band(y + 6.6, y + 7, 0.22, '#b6a486', 'putz'); if (l < 3.5) return;
    reihe(w, y + 1.3, 4.6, { b: 1.9, h: 3.9, bogen: false, stein: '#b6a486', teilung: [[-0.34], [0.34]], sprosse: '#3e5148' }, (k, n) => { const s = (k + 0.5) * l / n, q = w.q(s, 0, 2); return tor(q[0], q[2]) ? { b: 3.7, h: 5.0, tuer: true, stein: '#b6a486', y: -1.25, teilung: [[0]] } : { b: 1.9, h: 3.9, stein: '#b6a486', teilung: [[-0.34], [0.34]], sprosse: '#3e5148' }; });
  });
}
void scheibe;
