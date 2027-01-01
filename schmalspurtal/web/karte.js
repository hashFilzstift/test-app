// Übersichtskarte: echtes Gelände, Gewässer, Grenzen, alle Trassen und Bahnhöfe. Zum Schieben, Zoomen und Antippen.
import { GUETER } from './fahrt.js';
import { klemme } from './form.js';
import { DECKE } from './erde.js';

const $ = id => document.getElementById(id), SCHRIFT = '"DIN Alternate","Bahnschrift","Avenir Next",system-ui,sans-serif';
const ROST = '#8a5740';
export const FARBEN = { draht: '#c8231b', diesel: '#27313f', schmal: '#d97a00' };
const BODEN = { [DECKE.feld]: [226, 226, 190], [DECKE.wald]: [172, 199, 148], [DECKE.ort]: [214, 203, 194], [DECKE.werk]: [203, 193, 204], [DECKE.tagebau]: [226, 203, 160], [DECKE.heide]: [206, 188, 164], [DECKE.gruen]: [212, 217, 186], [DECKE.gleisfeld]: [208, 203, 200] };
const MIN = 0.0012, MAX = 4, GENAU = 0.045; // Bildpunkte je Meter; ab GENAU erscheint jedes einzelne Gleis
export class Karte {
  constructor(spiel) {
    this.sp = spiel; this.c = $('k-bild'); this.g = this.c.getContext('2d'); this.offen = false; this.x = 0; this.z = 0; this.m = 0.005; this.alt = '';
    const f = new Map(); let weg = 0;
    this.c.addEventListener('pointerdown', e => { this.c.setPointerCapture(e.pointerId); f.set(e.pointerId, [e.clientX, e.clientY]); weg = f.size > 1 ? 99 : 0; });
    this.c.addEventListener('pointermove', e => {
      const p = f.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; weg += Math.hypot(dx, dy); if (f.size === 1 && weg < 6) return;
      if (f.size === 1) { this.x -= dx / this.m; this.z -= dy / this.m; }
      else if (f.size === 2) { const q = [...f].find(([i]) => i !== e.pointerId)[1], a = Math.hypot(p[0] - q[0], p[1] - q[1]), b = Math.hypot(e.clientX - q[0], e.clientY - q[1]); this.x -= dx / 2 / this.m; this.z -= dy / 2 / this.m; this.zoom(b / Math.max(20, a), (q[0] + e.clientX) / 2, (q[1] + e.clientY) / 2); }
      p[0] = e.clientX; p[1] = e.clientY; this.rand();
    });
    const hoch = e => { const da = f.delete(e.pointerId); if (da && !f.size && weg < 9 && e.type === 'pointerup') this.tippen(e.clientX, e.clientY); };
    this.c.addEventListener('pointerup', hoch); this.c.addEventListener('pointercancel', hoch);
    this.c.addEventListener('wheel', e => { e.preventDefault(); this.zoom(Math.exp(-e.deltaY * 0.0014), e.clientX, e.clientY); this.rand(); }, { passive: false });
  }
  zoom(v, x, y) { const [a, b] = this.welt(x, y); this.m = klemme(this.m * v, MIN, MAX); const [c, d] = this.welt(x, y); this.x += a - c; this.z += b - d; }
  rand() { this.x = klemme(this.x, -115000, 119000); this.z = klemme(this.z, -82000, 87000); }
  welt(x, y) { return [this.x + (x - innerWidth / 2) / this.m, this.z + (y - innerHeight / 2) / this.m]; }
  bild(x, z) { return [(x - this.x) * this.m + innerWidth / 2, (z - this.z) * this.m + innerHeight / 2]; }
  /** Öffnet die Karte an einer Stelle; ohne Angabe ist ganz Sachsen zu sehen. */
  auf(o = null) {
    if (o) { this.x = o.x; this.z = o.z; this.m = Math.max(this.m, o.m ?? 0.012); } else { this.x = 4500; this.z = 0; this.m = Math.min(innerWidth / 232000, innerHeight / 170000); }
    this.offen = true; this.alt = ''; $('karte').hidden = false; document.body.classList.add('karte');
  }
  zu() { this.offen = false; $('karte').hidden = true; document.body.classList.remove('karte'); }
  /** Reliefbild von ganz Sachsen, ein Bildpunkt je 100 m. */
  grund() {
    const { hoehen: H, decke: D } = this.sp.land, B = H.b, b = B >> 1, h = H.h >> 1, c = document.createElement('canvas'); c.width = b; c.height = h; const g = c.getContext('2d'), d = g.createImageData(b, h), p = new Uint32Array(d.data.buffer), w = H.w, f = H.s * 2 / D.s;
    for (let j = 0, k = 0; j < h; j++) for (let i = 0; i < b; i++, k++) {
      const v = j * 2 * B + i * 2, y = w[v], x_ = (i + 0.5) * f | 0, q = ((j + 0.5) * f | 0) * (D.b >> 1) + (x_ >> 1), t = BODEN[x_ & 1 ? D.w[q] >> 4 : D.w[q] & 15], a = i && j ? y - w[v - 2 * B - 2] : 0, l = klemme(1 - a * 0.0085 * 0.4, 0.62, 1.22), o = klemme(y / 6000, 0, 1);
      p[k] = 0xff000000 | (Math.min(255, (t[2] - o * 14) * l) << 16) | (Math.min(255, (t[1] - o * 10) * l) << 8) | Math.min(255, (t[0] + o * 12) * l);
    }
    g.putImageData(d, 0, 0); return c;
  }
  linie(P, zu = false) { const g = this.g, m = this.m; let vx = 1e9, vy = 1e9; P.forEach((p, i) => { const x = (p.x - this.x) * m + this.hb, y = (p.z - this.z) * m + this.hh; if (i && i < P.length - 1 && Math.abs(x - vx) + Math.abs(y - vy) < 1.6) return; i ? g.lineTo(x, y) : g.moveTo(x, y); vx = x; vy = y; }); if (zu) g.closePath(); }
  /** Jedes Gleis im Bild, dazu Bahnsteige und Bahnhofsgebäude; wie auf OpenRailwayMap nach Oberleitung gefärbt. */
  gleisplan(x0, z0, x1, z1) {
    const sp = this.sp, g = this.g, m = this.m, G = sp.gleise, X = G.X, Z = G.Z, T = new Map();
    if (m > 0.12) { for (const b of this.sp.land.bauten) { if (b.x + b.r < x0 || b.x - b.r > x1 || b.z + b.r < z0 || b.z - b.r > z1) continue; g.beginPath(); this.linie(b.P, b.art !== 1); if (b.art === 1) { g.strokeStyle = '#8f8a80'; g.lineWidth = Math.max(1.5, 2.8 * m); g.stroke(); } else { g.fillStyle = b.art === 0 ? '#aaa59a' : b.art === 4 ? '#c9c4b8' : b.art === 5 ? '#d9cfc6' : '#b5654a'; g.fill(); } } }
    for (const i of G.im(x0, z0, x1, z1)) { const e = G.kanten[G.wem[i]], k = (e.spur < 1.3 ? 'schmal' : sp.bahn.draht[e.id] ? 'draht' : 'diesel') + (e.kl < 2 ? 1 : 0) + (sp.bahn.an[e.id] < 2 ? 'x' : '') + (e.tunnel ? 't' : ''); let l = T.get(k); if (!l) T.set(k, l = []); l.push(i); }
    g.lineCap = 'round'; for (const eigen of [false, true]) for (const haupt of ['0', '1']) for (const [k, l] of T) { if (!k.includes(haupt) || k.includes('x') === eigen) continue; g.strokeStyle = eigen ? FARBEN[k.replace(/[01]x?t?$/, '')] : ROST; g.globalAlpha = (haupt === '1' ? 1 : 0.62) * (eigen ? 1 : 0.7); g.lineWidth = Math.max(haupt === '1' ? 1.5 : 0.8, Math.min(5, m * 1.7)); g.setLineDash(k.endsWith('t') ? [6, 6] : []); g.beginPath(); for (const i of l) { g.moveTo((X[i] - this.x) * m + this.hb, (Z[i] - this.z) * m + this.hh); g.lineTo((X[i + 1] - this.x) * m + this.hb, (Z[i + 1] - this.z) * m + this.hh); } g.stroke(); } g.globalAlpha = 1; g.setLineDash([]);
  }
  /** Straßen nach Wichtigkeit: von weitem nur Autobahnen, ganz nah jede Gasse und jedes Haus. */
  strassen(x0, z0, x1, z1) {
    const g = this.g, m = this.m, S = this.sp.strassen, X = S.X, Z = S.Z, kl = m < 0.0042 ? 0 : m < 0.01 ? 2 : m < 0.02 ? 3 : m < 0.045 ? 4 : m < 0.09 ? 5 : 7; g.setLineDash([]); g.lineJoin = g.lineCap = 'round';
    if (m > 0.2) { const D = this.sp.welt.haeuser.daten; g.fillStyle = '#b9a99c'; g.beginPath(); for (let i = Math.floor(x0 / 100); i <= Math.floor(x1 / 100); i++) for (let j = Math.floor(z0 / 100); j <= Math.floor(z1 / 100); j++) D.im(i, j, k => { const w = D.dreh[k] / 64 * Math.PI, c = Math.cos(w) * m, s = Math.sin(w) * m, l = D.L[k] / 4, b = D.B[k] / 4, x = (D.X[k] / 2 - this.x) * m + this.hb, y = (D.Z[k] / 2 - this.z) * m + this.hh; g.moveTo(x + c * l + s * b, y - s * l + c * b); g.lineTo(x - c * l + s * b, y + s * l + c * b); g.lineTo(x - c * l - s * b, y + s * l - c * b); g.lineTo(x + c * l - s * b, y - s * l - c * b); }); g.fill(); }
    const P = [0, 1, 2, 3, 4, 5].map(() => new Path2D()), art = k => k < 5 ? k : 5;
    if (m < 0.03) { const G = this.grob ??= this.grobBauen(); for (const q of G) { if (q.kl > kl || q.x1 < x0 || q.x0 > x1 || q.z1 < z0 || q.z0 > z1) continue; const p = P[q.kl], W = q.P; for (let i = 0; i < W.length; i += 2) { const x = (W[i] - this.x) * m + this.hb, y = (W[i + 1] - this.z) * m + this.hh; i ? p.lineTo(x, y) : p.moveTo(x, y); } } }
    else for (const i of S.im(x0, z0, x1, z1)) { const w = S.wem[i], k = S.kl[w]; if (k > kl || S.tunnel(w)) continue; const p = P[art(k)]; p.moveTo((X[i] - this.x) * m + this.hb, (Z[i] - this.z) * m + this.hh); p.lineTo((X[i + 1] - this.x) * m + this.hb, (Z[i + 1] - this.z) * m + this.hh); }
    const F = ['#f0a04b', '#f4bd62', '#f7d774', '#fbeeb0', '#ffffff', '#ffffff'], R = ['#c26a1c', '#c98a2c', '#c9a437', '#b9a86a', '#b4aea4', '#c4beb4'], B = [11, 8, 7.5, 7, 6, 5].map((b, k) => Math.max(b * m, [m < 0.0042 ? 1.1 : 2, 1.9, 1.5, 1.2, 1.1, 0.9][k])); g.globalAlpha = m < 0.0042 ? 0.6 : m < 0.03 ? 0.7 : 0.9;
    for (let k = Math.min(5, kl); k >= 0; k--) { if (B[k] > 1.4) { g.strokeStyle = R[k]; g.lineWidth = B[k] + 1.3; g.stroke(P[k]); } } for (let k = Math.min(5, kl); k >= 0; k--) { g.strokeStyle = B[k] > 1.4 ? F[k] : R[k]; g.lineWidth = B[k]; g.stroke(P[k]); } g.globalAlpha = 1;
  }
  /** Straßenbahngleise, aus der Nähe auch Haltestellen und fahrende Bahnen mit Liniennummer. */
  trams(x0, z0, x1, z1) {
    const g = this.g, m = this.m, T = this.sp.tram; g.setLineDash([]); g.lineJoin = g.lineCap = 'round'; g.strokeStyle = '#a8327d'; g.globalAlpha = m < 0.03 ? 0.65 : 0.9; g.lineWidth = klemme(m * 9, 0.9, 2.4); g.beginPath(); for (const e of T.gleise) { if (e.bahn || e.tunnel || Math.max(e.X[0], e.X[e.n - 1]) < x0 - 900 || Math.min(e.X[0], e.X[e.n - 1]) > x1 + 900 || Math.max(e.Z[0], e.Z[e.n - 1]) < z0 - 900 || Math.min(e.Z[0], e.Z[e.n - 1]) > z1 + 900) continue; for (let i = 0; i < e.n; i++) { const x = (e.X[i] - this.x) * m + this.hb, y = (e.Z[i] - this.z) * m + this.hh; i ? g.lineTo(x, y) : g.moveTo(x, y); } } g.stroke(); g.globalAlpha = 1;
    if (m > 0.06) { g.fillStyle = '#fff'; g.lineWidth = 1.4; for (const h of T.halte) { if (h.x < x0 || h.x > x1 || h.z < z0 || h.z > z1) continue; const [x, y] = this.bild(h.x, h.z); g.beginPath(); g.arc(x, y, 2.6, 0, 7); g.fill(); g.stroke(); } }
    if (m > 0.03) { g.font = `bold 10px ${SCHRIFT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; for (const w of this.sp.trambild.nahe) { const [x, y] = this.bild(w.x, w.z); if (x < -10 || y < -10 || x > innerWidth + 10 || y > innerHeight + 10) continue; const b = g.measureText(w.l.ref).width / 2 + 4; g.fillStyle = '#a8327d'; g.beginPath(); g.roundRect(x - b, y - 7, b * 2, 14, 3); g.fill(); g.fillStyle = '#fff'; g.fillText(w.l.ref, x, y + 0.5); } }
  }
  /** Wichtige Straßen mit wenigen Punkten für die weite Ansicht, dazu Stellen für die Nummernschilder. */
  grobBauen() {
    const S = this.sp.strassen, G = []; this.schilder = []; for (let w = 0; w < S.zahl; w++) { const kl = S.kl[w]; if (kl > 4 || S.merk[w] & 8 && kl > 0) continue; const a = S.von[w], b = S.von[w + 1] - 1, P = [S.X[a], S.Z[a]]; let x0 = P[0], x1 = P[0], z0 = P[1], z1 = P[1]; for (let i = a + 1; i <= b; i++) { const x = S.X[i], z = S.Z[i]; if (i < b && Math.hypot(x - P.at(-2), z - P.at(-1)) < 90) continue; P.push(x, z); x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); } G.push({ kl, P, x0, x1, z0, z1 }); const n = S.nummern[S.nr[w]]; if (n && /^[AB] ?\d/.test(n) && !(S.merk[w] & 8)) { const i = (a + b) >> 1; this.schilder.push([S.X[i], S.Z[i], n.split(';')[0], kl]); } } return G;
  }
  /** Nummern der Autobahnen und Bundesstraßen, je Nummer mit Abstand. */
  nummern(frei, belegt, B, H) {
    const g = this.g, m = this.m, da = new Map(); g.font = `bold 11px ${SCHRIFT}`; if (m < 0.0028) return; for (const a of [true, false]) { if (!a && m < 0.0075) break; for (const [x_, z_, n] of this.schilder ?? []) { if (n[0] === 'A' !== a) continue; const [x, y] = this.bild(x_, z_); if (x < 20 || y < 60 || x > B - 20 || y > H - 90) continue; const l = da.get(n) ?? da.set(n, []).get(n); if (l.some(q => Math.hypot(q[0] - x, q[1] - y) < 210)) continue; const t = a ? n.replace(/^A ?/, 'A ') : n.replace(/^B ?/, ''), b = g.measureText(t).width / 2 + 5, r = [x - b, y - 8, x + b, y + 8]; if (!frei(r)) continue; l.push([x, y]); belegt.push(r); g.beginPath(); g.roundRect(r[0], r[1], b * 2, 16, a ? 5 : 2); g.fillStyle = a ? '#1f5fae' : '#f5cf2e'; g.fill(); g.lineWidth = 1.2; g.strokeStyle = a ? '#fff' : '#2a2a22'; g.stroke(); g.fillStyle = a ? '#fff' : '#1c1c18'; g.fillText(t, x, y + 0.5); } }
  }
  zeichnen() {
    const B = innerWidth, H = innerHeight, D = Math.min(devicePixelRatio || 1, 2), sp = this.sp, wahl = sp.markiert, jetzt = [this.x, this.z, this.m, B, H, D, wahl?.id, wahl?.name, sp.bahn.nr, sp.vorschau?.length, sp.leitung.zuege.map(z => Math.round(z.s * this.m)).join('/'), sp.stoer?.von].join(); if (jetzt === this.alt) return; this.alt = jetzt;
    const g = this.g, m = this.m, L = sp.land, S = sp.strecken; this.hb = B / 2; this.hh = H / 2; if (this.c.width !== Math.round(B * D) || this.c.height !== Math.round(H * D)) { this.c.width = Math.round(B * D); this.c.height = Math.round(H * D); }
    g.setTransform(D, 0, 0, D, 0, 0); g.fillStyle = '#dfe3d4'; g.fillRect(0, 0, B, H); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; this.relief ??= this.grund();
    const [x0, z0] = this.welt(0, 0), [x1, z1] = this.welt(B, H), q = L.hoehen, [bx, by] = this.bild(q.x0, q.z0); g.drawImage(this.relief, bx, by, q.b * q.s * m, q.h * q.s * m);
    // Gewässer
    g.fillStyle = '#7fb4d6'; g.beginPath(); for (const s of L.seen) if (s.x1 > x0 && s.x0 < x1 && s.z1 > z0 && s.z0 < z1 && (s.x1 - s.x0) * m > 1.5) { this.linie(s.P, true); for (const l of s.loecher) this.linie(l, true); } g.fill('evenodd');
    g.strokeStyle = '#7fb4d6'; g.lineJoin = g.lineCap = 'round'; for (const f of L.fluesse) { const h = f.P[f.P.length >> 1].h, b = h * 2 * m; if (h < (m < 0.004 ? 8 : m < 0.01 ? 5 : 0)) continue; if (b < 4) { g.lineWidth = Math.max(0.9, b); g.beginPath(); this.linie(f.P); g.stroke(); continue; } for (let i = 0; i + 1 < f.P.length; i++) { const p = f.P[i], q = f.P[i + 1]; if (Math.max(p.x, q.x) < x0 - 80 || Math.min(p.x, q.x) > x1 + 80 || Math.max(p.z, q.z) < z0 - 80 || Math.min(p.z, q.z) > z1 + 80) continue; g.lineWidth = (p.h + q.h) * m; g.beginPath(); this.linie([p, q]); g.stroke(); } }
    g.save(); g.beginPath(); g.rect(bx, by, q.b * q.s * m, q.h * q.s * m); g.clip();
    for (const r of L.grenzen) { g.strokeStyle = r.art ? '#8c8f94aa' : '#0f3d7a66'; g.lineWidth = r.art ? 1.4 : 3; g.setLineDash(r.art ? [6, 5] : []); g.beginPath(); this.linie(r.P, true); g.stroke(); } g.setLineDash([]); g.restore();
    this.strassen(x0, z0, x1, z1);
    if (m > 0.011) this.trams(x0, z0, x1, z1);
    // Trassen: weißer Rand, dann nach Art gefärbt; zweigleisige dicker
    if (m >= GENAU) this.gleisplan(x0, z0, x1, z1);
    const da = (m >= GENAU ? [] : S.kanten).filter(e => e.x1 > x0 && e.x0 < x1 && e.z1 > z0 && e.z0 < z1), dick = klemme(m * 70, 0.55, 1.5);
    // Fremde Strecken blass und rostfarben, eigene kräftig, im Bau gestrichelt
    for (const st of [0, 1, 2]) for (const rand of [true, false]) for (const art of ['diesel', 'draht', 'schmal']) for (const gl of [1, 2]) { const l = da.filter(e => sp.bahn.kStand[e.id] === st && (e.schmal ? 'schmal' : sp.bahn.drahtS(e) ? 'draht' : 'diesel') === art && (e.gleise > 1 ? 2 : 1) === gl); if (!l.length || rand && !st) continue; g.strokeStyle = rand ? '#ffffffe6' : st ? FARBEN[art] : art === 'schmal' ? '#c99a62' : ROST; g.globalAlpha = st ? 1 : 0.85; g.setLineDash(st === 1 && !rand ? [7, 5] : []); g.lineWidth = Math.max(st ? gl > 1 ? 4.6 : 3.6 : 0, (gl > 1 ? 3.4 : 2.1) * dick * (st ? 1.35 : 0.8)) + (rand ? 3 : 0); g.beginPath(); for (const e of l) this.linie(e.P); g.stroke(); } g.globalAlpha = 1; g.setLineDash([]);
    if (sp.vorschau) { g.strokeStyle = '#ffd23f'; g.lineWidth = 8; g.globalAlpha = 0.6; g.beginPath(); for (const i of sp.vorschau) this.linie(S.kanten[i].P); g.stroke(); g.globalAlpha = 1; }
    if (wahl && wahl.P) { g.strokeStyle = '#ffd23f'; g.lineWidth = 11; g.globalAlpha = 0.5; g.beginPath(); this.linie(wahl.P); g.stroke(); g.globalAlpha = 1; }
    // Bahnhöfe: wichtige zuerst, Namen nur wo Platz ist
    this.punkte = []; const belegt = [], frei = r => !belegt.some(b => b[0] < r[2] && b[2] > r[0] && b[1] < r[3] && b[3] > r[1]); g.textAlign = 'center'; g.textBaseline = 'middle';
    const alle = this.sortiert ??= [...S.halte].sort((a, b) => a.wert - b.wert), grenze = m < 0.003 ? 4 : m < 0.0055 ? 5.2 : m < 0.009 ? 6.2 : 99, sicht = [];
    for (const n of alle) { if (n.wert > grenze && n !== wahl) continue; const [x, y] = this.bild(n.x, n.z); if (x < -70 || y < -20 || x > B + 70 || y > H + 40) continue; sicht.push([x, y, n]); }
    for (const [x, y, n] of [...sicht].reverse()) { const r = n === wahl ? 8 : n.wert < 3 ? 5.5 : m > 0.009 || n.wert < 4.6 ? 4 : 2.6; g.fillStyle = n === wahl ? '#ffd23f' : '#fbfaf6'; g.strokeStyle = '#0f3d7a'; g.lineWidth = r > 3 ? 2.4 : 1.4; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.stroke(); }
    for (const [x, y, n] of sicht) { const gross = n.wert < 3 || n === wahl, p = gross ? 14 : 12; g.font = `bold ${p}px ${SCHRIFT}`; const b = g.measureText(n.name).width / 2 + 6, r = [x - b, y - 12 - p, x + b, y - 6]; if (!frei(r) && n !== wahl) { if (m > 0.009 || n.wert < 4) this.punkte.push([x, y, n]); continue; } belegt.push(r); this.punkte.push([x, y, n]); g.fillStyle = '#0f3d7a'; g.beginPath(); g.roundRect(r[0], r[1], b * 2, p + 5, 3); g.fill(); g.fillStyle = '#fff'; g.fillText(n.name, x, r[1] + (p + 5) / 2 + 0.5); }
    this.nummern(frei, belegt, B, H);
    if (m > 0.0045) { g.font = `italic 13px ${SCHRIFT}`; g.fillStyle = '#1d5b86'; for (const s of L.seen) if (s.name && (s.x1 - s.x0) * m > 60) { const [x, y] = this.bild((s.x0 + s.x1) / 2, (s.z0 + s.z1) / 2), b = g.measureText(s.name).width / 2, r = [x - b, y - 8, x + b, y + 8]; if (frei(r)) { belegt.push(r); g.fillText(s.name, x, y); } } }
    // Züge
    // Güterbahnhöfe: orange Kiste neben dem Bahnhof, nah auch mit Namen
    if (m > 0.0016) for (const q of GUETER) { const h = sp.halt(q.ort); if (!h) continue; const [x, y] = this.bild(h.x, h.z); if (x < -80 || y < -20 || x > B + 80 || y > H + 20) continue; g.fillStyle = '#d9771e'; g.strokeStyle = '#fff'; g.lineWidth = 1.6; g.setLineDash([]); g.beginPath(); g.rect(x + 7, y + 3, 12, 8); g.fill(); g.stroke(); g.beginPath(); g.moveTo(x + 13, y + 3); g.lineTo(x + 13, y + 11); g.stroke(); if (m > 0.014) { g.font = `600 11px ${SCHRIFT}`; g.textAlign = 'left'; g.lineWidth = 3; g.strokeStyle = '#fbfaf6'; g.strokeText(q.name, x + 23, y + 8); g.fillStyle = '#9c4d08'; g.fillText(q.name, x + 23, y + 8); g.textAlign = 'center'; } }
    if (sp.stoer) { const [x, y] = this.bild(sp.stoer.x, sp.stoer.z); g.fillStyle = '#ffc12e'; g.strokeStyle = '#14243c'; g.lineWidth = 2; g.lineJoin = 'round'; g.beginPath(); g.moveTo(x, y - 15); g.lineTo(x + 14, y + 9); g.lineTo(x - 14, y + 9); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#14243c'; g.font = `bold 15px ${SCHRIFT}`; g.fillText('!', x, y + 2); }
    this.zugPunkte = []; for (const z of sp.leitung.zuege) { const p = z.mitte([]), [x, y] = this.bild(p[0], p[2]); if (x < -20 || y < -20 || x > B + 20 || y > H + 20) continue; this.zugPunkte.push([x, y, z]); g.fillStyle = z.farbe; g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.roundRect(x - 9, y - 6, 18, 12, 4); g.fill(); g.stroke(); }
    // Blickpunkt der 3D-Ansicht
    if (sp.laeuft) { const k = sp.kam, [x, y] = this.bild(k.x, k.z); g.save(); g.translate(x, y); g.rotate(-k.dreh); g.fillStyle = '#ffd23f'; g.strokeStyle = '#14243c'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, -13); g.lineTo(8, 8); g.lineTo(0, 3); g.lineTo(-8, 8); g.closePath(); g.fill(); g.stroke(); g.restore(); }
    let l = 10; while (l * m < 60) l *= l.toString()[0] === '2' ? 2.5 : 2; const s = l * m; $('k-mass').style.width = s + 'px'; $('k-mass').textContent = l >= 1000 ? (l / 1000).toLocaleString('de-DE') + ' km' : l + ' m';
  }
  tippen(x, y) {
    let best = null, d = 26; for (const p of this.punkte ?? []) { const q = Math.min(Math.hypot(p[0] - x, p[1] - y), Math.abs(p[0] - x) < 34 && y < p[1] && y > p[1] - 30 ? 22 : 99); if (q < d) { d = q; best = p[2]; } }
    for (const [a, b, z] of this.zugPunkte ?? []) if (Math.hypot(a - x, b - y) < Math.min(d, 20)) return this.sp.zeigeZug(z);
    if (best) return this.sp.zeigeHalt(best);
    if (this.sp.stoer) { const [a, b] = this.bild(this.sp.stoer.x, this.sp.stoer.z); if (Math.hypot(a - x, b - y) < 24) return this.sp.zeigeStoerung(); }
    const [a, b] = this.welt(x, y), e = this.sp.strecken.bei(a, b, 14 / this.m); if (e) return this.sp.zeigeAbschnitt(e);
    this.sp.zeigeStelle(a, b);
  }
}
