// Übersichtskarte: echtes Gelände, Gewässer, Grenzen, alle Trassen und Bahnhöfe. Zum Schieben, Zoomen und Antippen.
import { klemme } from './form.js';
import { DECKE } from './erde.js';

const $ = id => document.getElementById(id), SCHRIFT = '"DIN Alternate","Bahnschrift","Avenir Next",system-ui,sans-serif';
export const FARBEN = { draht: '#c8231b', diesel: '#27313f', schmal: '#d97a00' };
const BODEN = { [DECKE.feld]: [226, 226, 190], [DECKE.wald]: [172, 199, 148], [DECKE.ort]: [214, 203, 194], [DECKE.werk]: [203, 193, 204], [DECKE.tagebau]: [226, 203, 160], [DECKE.heide]: [206, 188, 164] };
const MIN = 0.012, MAX = 1.6; // Bildpunkte je Einheit
export class Karte {
  constructor(spiel) {
    this.sp = spiel; this.c = $('k-bild'); this.g = this.c.getContext('2d'); this.offen = false; this.x = 0; this.z = 0; this.m = 0.05; this.alt = '';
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
  rand() { this.x = klemme(this.x, -11500, 11900); this.z = klemme(this.z, -8200, 8700); }
  welt(x, y) { return [this.x + (x - innerWidth / 2) / this.m, this.z + (y - innerHeight / 2) / this.m]; }
  bild(x, z) { return [(x - this.x) * this.m + innerWidth / 2, (z - this.z) * this.m + innerHeight / 2]; }
  /** Öffnet die Karte an einer Stelle; ohne Angabe ist ganz Sachsen zu sehen. */
  auf(o = null) {
    if (o) { this.x = o.x; this.z = o.z; this.m = Math.max(this.m, o.m ?? 0.12); } else { this.x = 450; this.z = 0; this.m = Math.min(innerWidth / 23200, innerHeight / 17000); }
    this.offen = true; this.alt = ''; $('karte').hidden = false; document.body.classList.add('karte');
  }
  zu() { this.offen = false; $('karte').hidden = true; document.body.classList.remove('karte'); }
  /** Reliefbild von ganz Sachsen, ein Bildpunkt je 100 m. */
  grund() {
    const { hoehen: H, decke: D } = this.sp.land, B = H.b, h = H.h, c = document.createElement('canvas'); c.width = B; c.height = h; const g = c.getContext('2d'), d = g.createImageData(B, h), p = new Uint32Array(d.data.buffer), w = H.w;
    for (let j = 0, k = 0; j < h; j++) for (let i = 0; i < B; i++, k++) {
      const q = (j * 2) * (D.b >> 1) + i, t = BODEN[D.w[q] & 15], a = i && j ? w[k] - w[k - B - 1] : 0, l = klemme(1 - a * 0.0085, 0.62, 1.22), o = klemme(w[k] / 2400, 0, 1);
      p[k] = 0xff000000 | (Math.min(255, (t[2] - o * 14) * l) << 16) | (Math.min(255, (t[1] - o * 10) * l) << 8) | Math.min(255, (t[0] + o * 12) * l);
    }
    g.putImageData(d, 0, 0); return c;
  }
  linie(P, zu = false) { const g = this.g, m = this.m; let vx = 1e9, vy = 1e9; P.forEach((p, i) => { const x = (p.x - this.x) * m + this.hb, y = (p.z - this.z) * m + this.hh; if (i && i < P.length - 1 && Math.abs(x - vx) + Math.abs(y - vy) < 1.6) return; i ? g.lineTo(x, y) : g.moveTo(x, y); vx = x; vy = y; }); if (zu) g.closePath(); }
  gleis(e) { const g = this.g, m = this.m, P = e.P, n = P.length / 3 - 1, s = Math.max(1, Math.round(1.6 / (m * e.ds))); for (let i = 0; ; i = Math.min(n, i + s)) { const x = (P[i * 3] - this.x) * m + this.hb, y = (P[i * 3 + 2] - this.z) * m + this.hh; i ? g.lineTo(x, y) : g.moveTo(x, y); if (i === n) break; } }
  zeichnen() {
    const B = innerWidth, H = innerHeight, D = Math.min(devicePixelRatio || 1, 2), sp = this.sp, wahl = sp.markiert, jetzt = [this.x, this.z, this.m, B, H, D, wahl?.id, wahl?.name].join(); if (jetzt === this.alt) return; this.alt = jetzt;
    const g = this.g, m = this.m, L = sp.land, S = sp.strecken; this.hb = B / 2; this.hh = H / 2; if (this.c.width !== Math.round(B * D) || this.c.height !== Math.round(H * D)) { this.c.width = Math.round(B * D); this.c.height = Math.round(H * D); }
    g.setTransform(D, 0, 0, D, 0, 0); g.fillStyle = '#dfe3d4'; g.fillRect(0, 0, B, H); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; this.relief ??= this.grund();
    const [x0, z0] = this.welt(0, 0), [x1, z1] = this.welt(B, H), q = L.hoehen, [bx, by] = this.bild(q.x0, q.z0); g.drawImage(this.relief, bx, by, q.b * q.s * m, q.h * q.s * m);
    // Gewässer
    g.fillStyle = '#7fb4d6'; g.beginPath(); for (const s of L.seen) if (s.x1 > x0 && s.x0 < x1 && s.z1 > z0 && s.z0 < z1 && (s.x1 - s.x0) * m > 1.5) { this.linie(s.P, true); for (const l of s.loecher) this.linie(l, true); } g.fill('evenodd');
    g.strokeStyle = '#7fb4d6'; g.lineJoin = g.lineCap = 'round'; for (const f of L.fluesse) { const b = f.breit * m; if (b < 0.35) continue; g.lineWidth = Math.max(0.9, b); g.beginPath(); this.linie(f.P); g.stroke(); }
    g.save(); g.beginPath(); g.rect(bx, by, q.b * q.s * m, q.h * q.s * m); g.clip();
    for (const r of L.grenzen) { g.strokeStyle = r.art ? '#8c8f94aa' : '#0f3d7a66'; g.lineWidth = r.art ? 1.4 : 3; g.setLineDash(r.art ? [6, 5] : []); g.beginPath(); this.linie(r.P, true); g.stroke(); } g.setLineDash([]); g.restore();
    // Trassen: weißer Rand, dann nach Art gefärbt; zweigleisige dicker
    const da = [...S.kanten, ...(m > 0.1 ? S.boegen : [])].filter(e => e.x1 > x0 && e.x0 < x1 && e.z1 > z0 && e.z0 < z1), dick = klemme(m * 7, 0.55, 1.5);
    for (const rand of [true, false]) for (const art of ['diesel', 'draht', 'schmal']) for (const gl of [1, 2]) { const l = da.filter(e => (e.schmal ? 'schmal' : e.draht ? 'draht' : 'diesel') === art && e.gleise === gl); if (!l.length) continue; g.strokeStyle = rand ? '#ffffffcc' : FARBEN[art]; g.lineWidth = (gl > 1 ? 3.6 : 2.1) * dick + (rand ? 2.4 : 0); g.beginPath(); for (const e of l) this.gleis(e); g.stroke(); }
    if (wahl && wahl.P) { g.strokeStyle = '#ffd23f'; g.lineWidth = 9; g.globalAlpha = 0.75; g.beginPath(); this.gleis(wahl); g.stroke(); g.globalAlpha = 1; }
    // Bahnhöfe: wichtige zuerst, Namen nur wo Platz ist
    this.punkte = []; const belegt = [], frei = r => !belegt.some(b => b[0] < r[2] && b[2] > r[0] && b[1] < r[3] && b[3] > r[1]); g.textAlign = 'center'; g.textBaseline = 'middle';
    const alle = this.sortiert ??= [...S.halte].sort((a, b) => a.wert - b.wert), grenze = m < 0.03 ? 4 : m < 0.055 ? 5.2 : m < 0.09 ? 6.2 : 99, sicht = [];
    for (const n of alle) { if (n.wert > grenze && n !== wahl) continue; const [x, y] = this.bild(n.x, n.z); if (x < -70 || y < -20 || x > B + 70 || y > H + 40) continue; sicht.push([x, y, n]); }
    for (const [x, y, n] of [...sicht].reverse()) { const r = n === wahl ? 8 : n.wert < 3 ? 5.5 : m > 0.09 || n.wert < 4.6 ? 4 : 2.6; g.fillStyle = n === wahl ? '#ffd23f' : '#fbfaf6'; g.strokeStyle = '#0f3d7a'; g.lineWidth = r > 3 ? 2.4 : 1.4; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.stroke(); }
    for (const [x, y, n] of sicht) { const gross = n.wert < 3 || n === wahl, p = gross ? 14 : 12; g.font = `bold ${p}px ${SCHRIFT}`; const b = g.measureText(n.name).width / 2 + 6, r = [x - b, y - 12 - p, x + b, y - 6]; if (!frei(r) && n !== wahl) { if (m > 0.09 || n.wert < 4) this.punkte.push([x, y, n]); continue; } belegt.push(r); this.punkte.push([x, y, n]); g.fillStyle = '#0f3d7a'; g.beginPath(); g.roundRect(r[0], r[1], b * 2, p + 5, 3); g.fill(); g.fillStyle = '#fff'; g.fillText(n.name, x, r[1] + (p + 5) / 2 + 0.5); }
    if (m > 0.045) { g.font = `italic 13px ${SCHRIFT}`; g.fillStyle = '#1d5b86'; for (const s of L.seen) if (s.name && (s.x1 - s.x0) * m > 60) { const [x, y] = this.bild((s.x0 + s.x1) / 2, (s.z0 + s.z1) / 2), b = g.measureText(s.name).width / 2, r = [x - b, y - 8, x + b, y + 8]; if (frei(r)) { belegt.push(r); g.fillText(s.name, x, y); } } }
    // Blickpunkt der 3D-Ansicht
    if (sp.laeuft) { const k = sp.kam, [x, y] = this.bild(k.x, k.z); g.save(); g.translate(x, y); g.rotate(-k.dreh); g.fillStyle = '#ffd23f'; g.strokeStyle = '#14243c'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, -13); g.lineTo(8, 8); g.lineTo(0, 3); g.lineTo(-8, 8); g.closePath(); g.fill(); g.stroke(); g.restore(); }
    let l = 100; while (l * m / 10 < 60) l *= l.toString()[0] === '2' ? 2.5 : 2; const s = l * m / 10; $('k-mass').style.width = s + 'px'; $('k-mass').textContent = l >= 1000 ? (l / 1000).toLocaleString('de-DE') + ' km' : l + ' m';
  }
  tippen(x, y) {
    let best = null, d = 26; for (const p of this.punkte ?? []) { const q = Math.min(Math.hypot(p[0] - x, p[1] - y), Math.abs(p[0] - x) < 34 && y < p[1] && y > p[1] - 30 ? 22 : 99); if (q < d) { d = q; best = p[2]; } }
    if (best) return this.sp.zeigeHalt(best);
    const [a, b] = this.welt(x, y), e = this.sp.strecken.bei(a, b, 14 / this.m); if (e) return this.sp.zeigeAbschnitt(e);
    this.sp.zeigeStelle(a, b);
  }
}
