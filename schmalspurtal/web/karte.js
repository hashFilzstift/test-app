// Übersichtskarte: erkundetes Gelände, Strecken, Orte und fahrende Züge.
import { klemme } from './form.js';

const T = 640, P = 64, ZELLE = 160, PAPIER = '#e9e4d6'; // eine Kartenkachel deckt 640 Einheiten mit 64 Bildpunkten ab
const $ = id => document.getElementById(id);
export class Karte {
  constructor(spiel) {
    this.sp = spiel; this.teile = new Map(); this.c = $('k-bild'); this.g = this.c.getContext('2d'); this.offen = false;
    this.x = this.z = 0; this.m = 0.25; // Bildpunkte je Einheit
    const f = new Map(); let weg = 0;
    this.c.addEventListener('pointerdown', e => { this.c.setPointerCapture(e.pointerId); f.set(e.pointerId, [e.clientX, e.clientY]); weg = f.size > 1 ? 99 : 0; });
    this.c.addEventListener('pointermove', e => {
      const p = f.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; weg += Math.hypot(dx, dy);
      if (f.size === 1) { this.x -= dx / this.m; this.z -= dy / this.m; }
      else if (f.size === 2) { const q = [...f].find(([i]) => i !== e.pointerId)[1], a = Math.hypot(p[0] - q[0], p[1] - q[1]), b = Math.hypot(e.clientX - q[0], e.clientY - q[1]); this.zoom(b / Math.max(20, a), q[0], q[1]); }
      p[0] = e.clientX; p[1] = e.clientY;
    });
    const hoch = e => { const da = f.delete(e.pointerId); if (da && !f.size && weg < 9 && e.type === 'pointerup') this.tippen(e.clientX, e.clientY); };
    this.c.addEventListener('pointerup', hoch); this.c.addEventListener('pointercancel', hoch);
    this.c.addEventListener('wheel', e => { e.preventDefault(); this.zoom(Math.exp(-e.deltaY * 0.0014), e.clientX, e.clientY); }, { passive: false });
  }
  zoom(v, x, y) { const [a, b] = this.welt(x, y); this.m = klemme(this.m * v, 0.035, 1.6); const [c, d] = this.welt(x, y); this.x += a - c; this.z += b - d; }
  welt(x, y) { return [this.x + (x - innerWidth / 2) / this.m, this.z + (y - innerHeight / 2) / this.m]; }
  bild(x, z) { return [(x - this.x) * this.m + innerWidth / 2, (z - this.z) * this.m + innerHeight / 2]; }
  neu() { this.teile.clear(); this.gesehen = new Set(); }
  /** Deckt die Karte im Umkreis eines Punkts auf. */
  erkunden(x, z, r = 330) { const a = Math.floor((x - r) / ZELLE), b = Math.floor((x + r) / ZELLE), c = Math.floor((z - r) / ZELLE), d = Math.floor((z + r) / ZELLE); for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) if (Math.hypot((i + 0.5) * ZELLE - x, (j + 0.5) * ZELLE - z) < r) this.gesehen.add((i + 5000) * 10000 + j + 5000); }
  sah(i, j) { return this.gesehen.has((i + 5000) * 10000 + j + 5000); }
  auf() { const k = this.sp.kam; this.x = k.x; this.z = k.z; this.offen = true; $('karte').hidden = false; document.body.classList.add('karte'); }
  zu() { this.offen = false; $('karte').hidden = true; document.body.classList.remove('karte'); }
  /** Geändertes Gelände neu zeichnen. */
  alt(x, z) { this.teile.delete(Math.floor(x / T) + '/' + Math.floor(z / T)); }
  teil(i, j) {
    const E = this.sp.welt.erde, c = document.createElement('canvas'), g = c.getContext('2d'), d = g.createImageData(P, P), s = T / P, H = new Float32Array((P + 1) * (P + 1)); c.width = c.height = P;
    for (let b = 0; b <= P; b++) for (let a = 0; a <= P; a++) H[b * (P + 1) + a] = E.grund(Math.round((i * T + a * s) / 2.5) * 2.5, Math.round((j * T + b * s) / 2.5) * 2.5);
    for (let b = 0; b < P; b++) for (let a = 0; a < P; a++) {
      const k = b * (P + 1) + a, h = H[k], q = (b * P + a) * 4; let r, u, v;
      if (h < 0) { const t = klemme(-h / 4, 0, 1); r = 118 - t * 40; u = 168 - t * 40; v = 200 - t * 25; } else {
        const w = h > 1.7 && h < 66 ? E.wald(i * T + a * s, j * T + b * s) : 0, f = klemme((h - 22) / 40, 0, 1), y = klemme((h - 64) / 12, 0, 1);
        r = 186 + f * 14 - w * 58; u = 200 - f * 18 - w * 42; v = 146 + f * 22 - w * 46; r += (246 - r) * y; u += (246 - u) * y; v += (246 - v) * y;
        const l = 1 + klemme((h - H[k + P + 2]) * -0.028, -0.3, 0.22); r *= l; u *= l; v *= l;
      }
      d.data[q] = r; d.data[q + 1] = u; d.data[q + 2] = v; d.data[q + 3] = 255;
    }
    g.putImageData(d, 0, 0);
    return c;
  }
  zeichnen() {
    const g = this.g, D = Math.min(devicePixelRatio || 1, 2), B = innerWidth, H = innerHeight, m = this.m, sp = this.sp, W = sp.welt;
    if (this.c.width !== Math.round(B * D) || this.c.height !== Math.round(H * D)) { this.c.width = Math.round(B * D); this.c.height = Math.round(H * D); }
    g.setTransform(D, 0, 0, D, 0, 0); g.fillStyle = PAPIER; g.fillRect(0, 0, B, H); g.imageSmoothingEnabled = true;
    const [x0, z0] = this.welt(0, 0), [x1, z1] = this.welt(B, H), ende = performance.now() + 9;
    for (let j = Math.floor(z0 / T); j <= Math.floor(z1 / T); j++) for (let i = Math.floor(x0 / T); i <= Math.floor(x1 / T); i++) {
      let da = 0; for (let q = 0; q < 16; q++) if (this.sah(i * 4 + (q & 3), j * 4 + (q >> 2))) da++;
      if (!da) continue;
      const k = i + '/' + j; let t = this.teile.get(k);
      if (!t) { if (performance.now() > ende) continue; this.teile.set(k, t = this.teil(i, j)); }
      const [x, y] = this.bild(i * T, j * T), s = T * m;
      if (da === 16) g.drawImage(t, x, y, s + 0.6, s + 0.6); else for (let q = 0; q < 16; q++) if (this.sah(i * 4 + (q & 3), j * 4 + (q >> 2))) g.drawImage(t, (q & 3) * 16, (q >> 2) * 16, 16, 16, x + (q & 3) * s / 4, y + (q >> 2) * s / 4, s / 4 + 0.6, s / 4 + 0.6);
    }
    // Strecken: Tunnel gestrichelt, Brücken mit hellem Rand
    g.lineJoin = 'round';
    for (const [breit, farbe, was] of [[5, '#fbfaf6', null], [2.6, '#23303f', 'offen'], [2.6, '#23303f', 'tunnel']]) {
      g.lineWidth = Math.max(breit * 0.7, breit * Math.min(1, m * 3)); g.strokeStyle = farbe; g.setLineDash(was === 'tunnel' ? [3, 4] : []); g.lineCap = was === 'tunnel' ? 'butt' : 'round'; g.beginPath();
      for (const e of sp.netz.kanten.values()) {
        if (e.box.x1 < x0 || e.box.x0 > x1 || e.box.z1 < z0 || e.box.z0 > z1) continue;
        const Q = e.punkte, schritt = m > 0.5 ? 2 : 5; let an = false;
        for (let i = 0; ; i = Math.min(Q.length - 1, i + schritt)) { const p = Q[i], d = was === 'tunnel' ? p.tunnel : was ? !p.tunnel : true; if (d) { const b = this.bild(p.x, p.z); an ? g.lineTo(...b) : g.moveTo(...b); } an = d; if (i === Q.length - 1) break; }
      }
      g.stroke();
    }
    g.setLineDash([]); g.textAlign = 'center'; g.textBaseline = 'middle';
    // Orte
    const belegt = []; this.punkte = [];
    for (const b of W.betriebe) {
      if (b.weg) continue; const [x, y] = this.bild(b.x, b.z); if (x < -60 || y < -30 || x > B + 60 || y > H + 30) continue;
      this.punkte.push([x, y, b]);
      g.fillStyle = '#fbfaf6'; g.strokeStyle = '#0f3d7a'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, 5.5, 0, 7); g.fill(); g.stroke();
      g.font = 'bold 13px "DIN Alternate","Bahnschrift","Avenir Next",system-ui,sans-serif'; const w = g.measureText(b.name).width / 2 + 7, r = [x - w, y - 29, x + w, y - 10];
      if (belegt.some(q => q[0] < r[2] && q[2] > r[0] && q[1] < r[3] && q[3] > r[1])) continue; belegt.push(r);
      g.fillStyle = '#0f3d7a'; g.beginPath(); g.roundRect(r[0], r[1], w * 2, 19, 3); g.fill(); g.fillStyle = '#fff'; g.fillText(b.name, x, y - 19);
    }
    for (const z of sp.zuege) { const o = z.netze[0].position, [x, y] = this.bild(o.x, o.z); this.punkte.push([x, y, null, z]); g.fillStyle = '#d5261c'; g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#fff'; g.font = 'bold 9px system-ui,sans-serif'; g.fillText(z.id, x, y + 0.5); }
    // Blickrichtung der Kamera
    const k = sp.kam, [x, y] = this.bild(k.x, k.z); g.save(); g.translate(x, y); g.rotate(-k.dreh); g.fillStyle = '#ffd23f'; g.strokeStyle = '#14243c'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, -13); g.lineTo(8, 8); g.lineTo(0, 3); g.lineTo(-8, 8); g.closePath(); g.fill(); g.stroke(); g.restore();
    // Maßstab: eine Einheit sind drei Meter
    let l = 100; while (l * m / 3 < 60) l *= l.toString()[0] === '2' ? 2.5 : 2; const s = l * m / 3, Y = H - 26 - this.unten;
    g.strokeStyle = '#14243c'; g.lineWidth = 2; g.beginPath(); g.moveTo(18, Y - 5); g.lineTo(18, Y); g.lineTo(18 + s, Y); g.lineTo(18 + s, Y - 5); g.stroke(); g.fillStyle = '#14243c'; g.textAlign = 'left'; g.font = 'bold 13px system-ui,sans-serif'; g.fillText(l >= 1000 ? (l / 1000).toLocaleString('de-DE') + ' km' : l + ' m', 24, Y - 11);
  }
  get unten() { return this.u ??= $('modi').offsetHeight; }
  tippen(x, y) {
    let best = null, d = 30; for (const p of this.punkte ?? []) { const q = Math.hypot(p[0] - x, p[1] - y); if (q < d) { d = q; best = p; } }
    if (best?.[3]) { this.zu(); this.sp.springen(best[3].netze[0].position.x, best[3].netze[0].position.z, 48); this.sp.zeigeZug(best[3]); return; }
    const [a, b] = best ? [best[2].x, best[2].z] : this.welt(x, y);
    if (!best && !this.sah(Math.floor(a / ZELLE), Math.floor(b / ZELLE))) return this.sp.melden('Dorthin musst du erst selbst kommen', 'karte');
    this.zu(); this.sp.springen(a, b, best ? 120 : 160); if (best) this.sp.zeigeBetrieb(best[2]);
  }
}
