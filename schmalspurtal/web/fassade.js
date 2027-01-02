// Baukasten für Fassaden und Dächer: Wände mit Fensterreihen, Gewänden und Gesimsen, dazu Sattel-, Walm- und Flachdächer. Alles in örtlichen Koordinaten (u, Höhe, v).
import { Form } from './form.js';
import { scheibe } from './bauten.js';

/** Wand von A nach B ([u, v]), außen liegt rechts davon. Liefert Helfer, um Flächen davor zu setzen. */
export function wand(f, A, B, y0, y1, farbe, art = 'putz', livree = false) {
  const l = Math.hypot(B[0] - A[0], B[1] - A[1]), tx = (B[0] - A[0]) / l, tz = (B[1] - A[1]) / l, nx = tz, nz = -tx;
  const q = (s, y, d = 0) => [A[0] + tx * s + nx * d, y, A[1] + tz * s + nz * d];
  const flaeche = (s0, a, s1, b, d, c, kunst, liv) => { if (kunst) f.mit(kunst, liv); return f.viereck(q(s1, b, d), q(s1, a, d), q(s0, a, d), q(s0, b, d), c); };
  /** Vorstehendes Band mit Ober- und Unterseite */
  const band = (a, b, d, c, kunst, s0 = -d, s1 = l + d) => { f.mit(kunst); flaeche(s0, a, s1, b, d, c); f.viereck(q(s1, b, 0), q(s1, b, d), q(s0, b, d), q(s0, b, 0), c).viereck(q(s0, a, 0), q(s0, a, d), q(s1, a, d), q(s1, a, 0), c); };
  if (y1 > y0) flaeche(0, y0, l, y1, 0, farbe, art, livree);
  return { l, q, flaeche, band, f, n: [nx, nz], t: [tx, tz] };
}
/** Ein Fenster oder eine Tür in der Wand W, Mitte bei s. o: b Breite, h Höhe, bogen, tuer, stein Farbe des Gewändes, sprosse Farbe der Rahmen, krone Verdachung */
export function fenster(W, s, y, o) {
  const { f, q, flaeche } = W, b = o.b / 2, r = o.rand ?? 0.16, fein = Form.fein, R = o.sprosse ?? '#ece9e0', N = fein ? 6 : 4, glas = o.tuer ? '#4a3324' : null, h = o.bogen ? o.h - b : o.h, e = fein ? [0.05, 0.09, 0.12] : [0.07, 0.12, 0];
  const fan = (rad, d, c) => { for (let i = 0; i < N; i++) { const w = Math.PI * i / N, v = Math.PI * (i + 1) / N, a = q(s, y + h, d), g = q(s + Math.cos(w) * rad, y + h + Math.sin(w) * rad, d), k = q(s + Math.cos(v) * rad, y + h + Math.sin(v) * rad, d); f.viereck(k, g, a, a, c); } };
  if (o.stein) { f.mit(o.steinart ?? 'putz'); flaeche(s - b - r, y - (o.tuer ? 0 : r), s + b + r, y + h + (o.bogen ? 0 : r), e[0], o.stein); if (o.bogen) fan(b + r, e[0], o.stein); }
  const c = glas ?? scheibe(); f.mit(o.tuer ? 'holz' : 'fenster'); flaeche(s - b, y, s + b, y + h, e[1], c); if (o.bogen) { if (o.tuer) f.mit('fenster'); fan(b, e[1], o.tuer ? scheibe() : c); }
  if (!fein || o.glatt) return;
  f.mit('lack'); const d = e[2], z = 0.035; for (const [a, k] of o.teilung ?? [[0, 1]]) flaeche(s + a * b - z, y, s + a * b + z, y + h, d, R); if (!o.tuer && o.h > 1.5) flaeche(s - b, y + h * 0.66 - z, s + b, y + h * 0.66 + z, d, R); for (const k of [-1, 1]) flaeche(s + k * (b - z) - z, y, s + k * (b - z) + z, y + h, d, R); flaeche(s - b, y, s + b, y + 0.08, d, R); flaeche(s - b, y + h - 0.07, s + b, y + h, d, R);
  if (!o.tuer && o.bank !== false) { f.mit('putz'); const a = s - b - r - 0.05, g = s + b + r + 0.05, u = y - r, t = 0.2; flaeche(a, u - 0.09, g, u, t, o.stein ?? '#b5aea0'); f.viereck(q(g, u, 0), q(g, u, t), q(a, u, t), q(a, u, 0), o.stein ?? '#b5aea0'); }
  if (o.krone) { f.mit('putz'); const a = s - b - r - 0.12, g = s + b + r + 0.12, u = y + o.h + r, t = 0.22; flaeche(a, u, g, u + 0.16, t, o.stein); f.viereck(q(g, u + 0.16, 0), q(g, u + 0.16, t), q(a, u + 0.16, t), q(a, u + 0.16, 0), o.stein); if (o.krone > 1) f.viereck(q(s, u + 0.62, t), q(g, u + 0.16, t), q(a, u + 0.16, t), q(a, u + 0.16, t), o.stein); }
}
/** Reihe gleicher Fenster; w(i, n) darf einzelne ersetzen oder weglassen (null). */
export function reihe(W, y, ab, o, w) { const n = Math.max(1, Math.floor((W.l - 0.8) / ab)), a = W.l / n; for (let i = 0; i < n; i++) { const p = w ? w(i, n) : o; if (p) fenster(W, (i + 0.5) * a, y + (p.y ?? 0), p); } return n; }

/** Rechteckiger Baukörper: vier Wände, Sockel, Geschosse, Gesimse, Ecken. seiten: welche Wände Fenster haben (0 −v, 1 +u, 2 +v, 3 −u). */
export function koerper(f, u0, u1, v0, v1, y0, S) {
  const E = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], h = S.etagen.reduce((s, e) => s + e.h, 0), W = [];
  for (let k = 0; k < 4; k++) {
    if (S.ohne?.includes(k)) continue; const w = wand(f, E[k], E[(k + 1) % 4], y0, y0 + h, S.farbe, S.art, S.livree); W[k] = w; if (w.l < 0.5) continue;
    w.flaeche(-0.08, y0 - 3, w.l + 0.08, y0 + (S.sockel ?? 0.6), 0.08, S.sockelfarbe ?? '#8d877c', 'fels');
    let y = y0; S.etagen.forEach((e, i) => {
      if (e.farbe) w.flaeche(0, y, w.l, y + e.h, 0.03, e.farbe, e.art ?? S.art); if (e.quader && Form.fein) for (let g = 0.75; g < e.h - 0.2; g += 0.62) w.flaeche(0, y + g, w.l, y + g + 0.05, 0.045, '#7f7766', 'putz');
      if (e.fenster && !(S.blind?.includes(k))) reihe(w, y + (e.br ?? 0.95), e.ab ?? S.ab ?? 2.8, e.fenster, e.wahl ? (a, n) => e.wahl(a, n, k, i) : null);
      y += e.h; if (e.gesims) w.band(y - 0.3, y, 0.16, S.stein ?? '#c9bda4', 'putz');
    });
    if (S.ecken) for (const s of [0, w.l - 0.7]) w.flaeche(s, y0 + 0.6, s + 0.7, y0 + h - 0.1, 0.06, S.stein, 'putz'); if (S.traufe !== false) w.band(y0 + h - 0.42, y0 + h, 0.3, S.stein ?? '#c9bda4', 'putz');
  }
  return { h, W };
}
/** Satteldach; laengs = true: First entlang u. o: h Höhe, farbe, wand Giebelfarbe, ueber Überstand, giebel Fenster im Giebel */
export function sattel(f, u0, u1, v0, v1, y, o, laengs = true) {
  const ue = o.ueber ?? 0.5, P = laengs ? (a, h, b) => [a, h, b] : (a, h, b) => [b, h, a], [a0, a1, b0, b1] = laengs ? [u0, u1, v0, v1] : [v0, v1, u0, u1], m = (b0 + b1) / 2, H = o.h, n = H / (m - b0), d = 0.2, V = (p, q, r, s, c) => laengs ? f.viereck(p, q, r, s, c) : f.viereck(s, r, q, p, c);
  // Giebel
  f.mit(o.wandart ?? 'putz', !!o.livree); V(P(a1, y + H, m), P(a1, y, b1), P(a1, y, b0), P(a1, y + H, m), o.wand); V(P(a0, y + H, m), P(a0, y, b0), P(a0, y, b1), P(a0, y + H, m), o.wand);
  const A0 = a0 - ue, A1 = a1 + ue, t = y - ue * n; for (const s of [-1, 1]) { const b = m + s * (m - b0 + ue); f.mit('dach'); const p = [P(A0, y + H + d, m), P(A1, y + H + d, m), P(A1, t + d, b), P(A0, t + d, b)]; if (s > 0) V(p[1], p[0], p[3], p[2], o.farbe); else V(p[0], p[1], p[2], p[3], o.farbe);
    f.mit('holz'); const r = [P(A0, t + d, b), P(A1, t + d, b), P(A1, t, b), P(A0, t, b)], u = [P(A0, y + H, m), P(A1, y + H, m), P(A1, t, b), P(A0, t, b)], K = o.holz ?? '#d8d2c4'; if (s > 0) { V(r[1], r[0], r[3], r[2], K); V(u[0], u[1], u[2], u[3], '#7d6f5e'); } else { V(r[0], r[1], r[2], r[3], K); V(u[1], u[0], u[3], u[2], '#7d6f5e'); }
    for (const [a, e] of [[A0, -1], [A1, 1]]) { const w = [P(a, y + H + d, m), P(a, t + d, b), P(a, t, b), P(a, y + H, m)]; if (s * e > 0) V(w[0], w[1], w[2], w[3], K); else V(w[1], w[0], w[3], w[2], K); } }
  return { y: (b, e = 0) => y + H - Math.abs(b - m) * n + d + e, P, m, a0, a1, b0, b1, laengs };
}
/** Walmdach mit First entlang der längeren Seite. */
export function walm(f, u0, u1, v0, v1, y, o) {
  const ue = o.ueber ?? 0.45, a0 = u0 - ue, a1 = u1 + ue, b0 = v0 - ue, b1 = v1 + ue, L = a1 - a0, B = b1 - b0, k = o.kurz ?? 0.5, d = Math.min(L, B) * k, mu = (a0 + a1) / 2, mv = (b0 + b1) / 2, r = L >= B ? [[a0 + d, mv], [a1 - d, mv]] : [[mu, b0 + d], [mu, b1 - d]], H = y + o.h, e = [[a0, b0], [a1, b0], [a1, b1], [a0, b1]], V = (p, h) => [p[0], h, p[1]], c = o.farbe, [R, S] = r;
  f.mit('dach'); const fl = (a, b, p, q) => f.viereck(V(p, H), V(q, H), V(b, y + 0.1), V(a, y + 0.1), c); // a, b Traufpunkte im Umlauf; p über a, q über b
  if (L >= B) { fl(e[0], e[1], R, S); f.viereck(V(S, H), V(S, H), V(e[2], y + 0.1), V(e[1], y + 0.1), c); fl(e[2], e[3], S, R); f.viereck(V(R, H), V(R, H), V(e[0], y + 0.1), V(e[3], y + 0.1), c); } else { f.viereck(V(R, H), V(R, H), V(e[1], y + 0.1), V(e[0], y + 0.1), c); fl(e[1], e[2], R, S); f.viereck(V(S, H), V(S, H), V(e[3], y + 0.1), V(e[2], y + 0.1), c); fl(e[3], e[0], S, R); }
  f.mit('stahl'); for (let i = 0; i < 4; i++) { const a = e[i], b = e[(i + 1) % 4]; f.viereck(V(b, y + 0.12), V(b, y - 0.1), V(a, y - 0.1), V(a, y + 0.12), '#8b8f92'); } f.mit('putz').viereck(V(e[0], y - 0.1), V(e[1], y - 0.1), V(e[2], y - 0.1), V(e[3], y - 0.1), '#b9b2a4');
  return { mu, mv };
}
/** Flachdach mit Attika. */
export function flach(f, u0, u1, v0, v1, y, o = {}) { const c = o.farbe ?? '#8f8b82', r = o.rand ?? '#b9b4a8', h = o.attika ?? 0.5; f.mit('schotter').viereck([u0, y + 0.12, v1], [u1, y + 0.12, v1], [u1, y + 0.12, v0], [u0, y + 0.12, v0], c).mit('putz'); for (const [a, b, l, t] of [[(u0 + u1) / 2, v0, u1 - u0 + 0.3, 0.3], [(u0 + u1) / 2, v1, u1 - u0 + 0.3, 0.3], [u0, (v0 + v1) / 2, 0.3, v1 - v0], [u1, (v0 + v1) / 2, 0.3, v1 - v0]]) f.box(a, y - 0.05, b, l, h, t, r); }
/** Dachgaube auf einer Dachseite: D vom Satteldach, a Stelle längs, s Seite. */
export function gaube(f, D, a, s, o) { const b = D.m + s * (D.b1 - D.m) * (o.lage ?? 0.62), y = D.y(b), w = o.b ?? 1.4, h = o.h ?? 1.5, t = (D.b1 - D.m) * 0.5, bx = (q, yy, r, sx, sy, sz, c) => { const p = D.P(q, yy, r); return D.laengs ? f.box(p[0], yy, p[2], sx, sy, sz, c) : f.box(p[0], yy, p[2], sz, sy, sx, c); };
  f.mit(o.art ?? 'putz', !!o.livree); bx(a, y - 0.6, b - s * t / 2, w, h + 0.6, t, o.wand); f.mit('dach'); bx(a, y + h, b - s * (t / 2 - 0.15), w + 0.4, 0.14, t + 0.3, o.farbe); f.mit('lack'); bx(a, y + 0.22, b + s * 0.03, w - 0.34, h - 0.4, 0.04, '#ece9e0'); f.mit('fenster'); bx(a, y + 0.3, b + s * 0.06, w - 0.5, h - 0.56, 0.04, scheibe()); }
export function schornstein(f, u, y, v, h, c = '#9a5a44') { f.mit('mauer').box(u, y, v, 0.95, h, 0.7, c).mit('fels').box(u, y + h, v, 1.15, 0.14, 0.9, '#8f897e'); if (Form.fein) f.mit('guss').rohr(u - 0.2, y + h + 0.3, v, 0.11, 0.4, '#3a3532', 'y', 0.11, 7).rohr(u + 0.2, y + h + 0.3, v, 0.11, 0.4, '#3a3532', 'y', 0.11, 7); }
/** Runde Uhr, die in Richtung (nx, nz) zeigt. */
export function uhr(f, u, y, v, r, nx, nz) { const w = Math.atan2(nx, nz), c = Math.cos(w), s = Math.sin(w), p = (a, b, d) => [u + a * c + d * s, y + b, v - a * s + d * c], k = new Form(); for (const [R, d, F] of [[r, 0.06, '#22282c'], [r * 0.9, 0.1, '#f4f2e8']]) { f.mit('lack'); const N = 16; for (let i = 0; i < N; i++) { const a = i / N * 6.2832, b = (i + 1) / N * 6.2832; f.viereck(p(Math.cos(b) * R, Math.sin(b) * R, d), p(0, 0, d), p(Math.cos(a) * R, Math.sin(a) * R, d), p(Math.cos(a) * R, Math.sin(a) * R, d), F); } } for (const [w2, l, b] of [[0.9, r * 0.5, r * 0.07], [2.6, r * 0.75, r * 0.05]]) { const dx = Math.cos(w2), dy = Math.sin(w2), nx2 = -dy * b, ny2 = dx * b; f.viereck(p(dx * l + nx2, dy * l + ny2, 0.13), p(nx2, ny2, 0.13), p(-nx2, -ny2, 0.13), p(dx * l - nx2, dy * l - ny2, 0.13), '#1c2023'); } }
