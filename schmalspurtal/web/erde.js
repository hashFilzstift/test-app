// Die endlose Welt als reine Rechnung: Höhen, Regionen, Wald und Orte folgen allein aus dem Seed.
import { zufall, klemme, weich, misch } from './form.js';

export const ZELLE = 2.5, KANTE = 40, FELD = ZELLE * KANTE; // ein Feld ist 100 x 100 Einheiten groß
export const REGIONEN = ['Ebene', 'Hügelland', 'Waldland', 'Gebirge', 'Seenland'];
const HALB = 300, N = 241, GEBIET = 460;
const ORTE = ['Moosbach', 'Tannau', 'Kleinwiesen', 'Hinterfels', 'Birkenried', 'Steinach', 'Lerchental', 'Wolfsgrund', 'Erlenbrück', 'Rabenau', 'Grünhain', 'Ottersbach'];
const VOR = ['Ahorn', 'Alten', 'Buchen', 'Dachs', 'Eichen', 'Falken', 'Fuchs', 'Hasel', 'Hirsch', 'Hohen', 'Kalten', 'Klein', 'Kranich', 'Linden', 'Mühl', 'Neuen', 'Ober', 'Reh', 'Rosen', 'Sand', 'Schön', 'Schwarz', 'Silber', 'Sonnen', 'Unter', 'Weiden', 'Wiesen', 'Winter'];
const NACH = ['au', 'bach', 'berg', 'brunn', 'dorf', 'eck', 'feld', 'furt', 'grund', 'hagen', 'hain', 'hausen', 'rode', 'see', 'stein', 'tal', 'walde', 'winkel'];

export class Erde {
  /** tal: Lage der sechs Startorte aus einem Spielstand, { alt: true } bei Ständen der ersten Version. */
  constructor(seed, tal = null) {
    this.seed = seed; this.sm = Math.imul(seed, 69069);
    const r = this.rnd = zufall(seed);
    // Gleiche Reihenfolge der Zufallszahlen wie in der ersten Version, damit alte Spielstände passen.
    this.fluss = { x: (r() - 0.5) * 120, p: r() * 6 };
    const sz = (r() - 0.5) * 240;
    this.see = { x: this.fluss.x + Math.sin(sz / 70 + this.fluss.p) * 28, z: sz, r: 34 + r() * 14 };
    this.kuppen = [];
    for (let i = 0; i < 7; i++) this.kuppen.push({ x: (r() - 0.5) * 460, z: (r() - 0.5) * 460, h: 9 + r() * 14, r: 24 + r() * 20 });
    this.start = this.orteSuchen(!!tal?.alt);
    // Gespeicherte Lagen gehen vor: Die alte Ortssuche hing davon ab, wie der Browser sortiert.
    tal?.orte.forEach((o, i) => o && Object.assign(this.start[i], o));
    this.gebiete = new Map(); this.eigene = []; this.um = new Map(); this.delta = new Map(); this.w = new Float64Array(5);
  }
  h2(i, j) { let n = (Math.imul(i, 374761393) + Math.imul(j, 668265263) + this.sm) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; }
  rausch(x, z) {
    const i = Math.floor(x), j = Math.floor(z); let u = x - i, v = z - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
    const a = this.h2(i, j), b = this.h2(i + 1, j), c = this.h2(i, j + 1), d = this.h2(i + 1, j + 1), o = a + (b - a) * u;
    return o + (c + (d - c) * u - o) * v;
  }
  /** Fester Zufallswert für ein Gitterfeld und einen Zweck. */
  wurf(i, j, k) { let n = (Math.imul(i, 73856093) ^ Math.imul(j, 19349663) ^ Math.imul(k + 7, 83492791) ^ this.sm) | 0; n = Math.imul(n ^ (n >>> 15), 2246822519); n = Math.imul(n ^ (n >>> 13), 3266489917); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; }

  flussMitte(z) { return this.fluss.x + Math.sin(z / 70 + this.fluss.p) * 28 + Math.sin(z / 31 + this.fluss.p * 2) * 7; }
  /** Anteile der fünf Regionen; im Starttal sind alle null. */
  regionen(x, z) {
    const w = this.w, m = Math.max(Math.abs(x), Math.abs(z)), aus = weich(215, 420, m);
    if (aus === 0) { w.fill(0); return 0; }
    // Gedreht und verzerrt, damit man dem Rauschen sein Gitter nicht ansieht.
    const vx = (this.rausch(x / 160 + 21, z / 160 + 4) - 0.5) * 190, vz = (this.rausch(x / 160 + 61, z / 160 + 44) - 0.5) * 190, X = this.X = x * 0.82 + z * 0.57 + vx, Z = this.Z = z * 0.82 - x * 0.57 + vz;
    const a = this.rausch(X / 520 + 11.3, Z / 520 - 7.1) * 0.75 + this.rausch(X / 210 + 3.3, Z / 210 + 9.1) * 0.25, b = this.rausch(X / 430 - 31.7, Z / 430 + 17.2);
    const g = weich(0.53, 0.64, a), t = weich(0.47, 0.38, a), q = weich(0.43, 0.57, b), m2 = 1 - g - t;
    w[0] = t * (1 - q); w[1] = m2 * (1 - q); w[2] = m2 * q; w[3] = g; w[4] = t * q;
    return aus;
  }
  regionName(x, z) { if (this.regionen(x, z) < 0.5) return 'Starttal'; let b = 0; for (let i = 1; i < 5; i++) if (this.w[i] > this.w[b]) b = i; return REGIONEN[b]; }
  /** Natürliche Höhe ohne Orte und Bauten. */
  roh(x, z) {
    const n140 = this.rausch(x / 140, z / 140) - 0.5, n46 = this.rausch(x / 46 + 40, z / 46) - 0.5, fein = (this.rausch(x / 9, z / 9 + 90) - 0.5) * 0.5;
    const aus = this.regionen(x, z), w = this.w; let h = 5.5 + n140 * 12 + n46 * 3 + fein, see = 0;
    if (aus < 1) for (const k of this.kuppen) { const dx = x - k.x, dz = z - k.z, d = (dx * dx + dz * dz) / (k.r * k.r); if (d < 4.84) h += k.h * Math.exp(-d * 1.6); }
    if (aus > 0) {
      let g = w[0] * (5.2 + n140 * 4 + n46) + w[1] * (9 + n140 * 20 + n46 * 9) + w[2] * (8 + n140 * 14 + n46 * 6);
      if (w[3] > 0) { const X = this.X, Z = this.Z, a = 1 - Math.abs(this.rausch(X / 235 + 5, Z / 235 + 71) * 2 - 1), c = 1 - Math.abs(this.rausch(X / 88 + 15, Z / 88 + 31) * 2 - 1); g += w[3] * (9 + n140 * 6 + weich(0.36, 1, a) * (50 + c * 30) + (c - 0.5) * 6 + n46 * 5); }
      if (w[4] > 0) { see = w[4] * aus; g += w[4] * (3.4 + (this.rausch(this.X / 98 + 55, this.Z / 98 + 13) - 0.5) * 19 + n46 * 3); }
      h = h + (g + fein - h) * aus;
    }
    h = Math.max(h, misch(1.6, -4.5, weich(0.1, 0.7, see)));
    // Flüsse graben sich ein; durch Berge entstehen breitere Täler.
    const breit = 17 + aus * Math.max(0, h - 7) * 1.5, d = Math.abs(x - this.flussMitte(z)) * 0.9;
    if (d < breit) h = misch(-2.6, h, weich(4, breit, d));
    if (aus > 0) { const k = Math.round((z - 700) / 1400), m = 700 + 1400 * k + Math.sin(x / 92 + this.fluss.p * 3 + k) * 42 + Math.sin(x / 37 + k) * 8, e = Math.abs(z - m) * 0.9; if (e < breit) h = misch(-2.6, h, weich(4, breit, e)); }
    const s = this.see, ds = Math.hypot(x - s.x, z - s.z);
    if (ds < s.r + 17) h = misch(-3.4, h, weich(s.r - 10, s.r + 16, ds + this.rausch(x / 22, z / 22) * 10));
    return h;
  }

  // ---------- Orte ----------
  /** Die sechs Orte im Starttal, unverändert aus der ersten Version. */
  orteSuchen(alt) {
    const basis = new Float32Array(N * N);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = -HALB + i * ZELLE, z = -HALB + j * ZELLE;
      let h = 5.5 + (this.rausch(x / 140, z / 140) - 0.5) * 12 + (this.rausch(x / 46 + 40, z / 46) - 0.5) * 3 + (this.rausch(x / 9, z / 9 + 90) - 0.5) * 0.5;
      for (const k of this.kuppen) { const d = Math.hypot(x - k.x, z - k.z) / k.r; if (d < 2.2) h += k.h * Math.exp(-d * d * 1.6); }
      h += weich(225, 300, Math.max(Math.abs(x), Math.abs(z))) * (26 + this.rausch(x / 38 + 9, z / 38 + 9) * 34);
      h = Math.max(h, 1.6);
      h = misch(-2.6, h, weich(4, 17, Math.abs(x - this.flussMitte(z)) * 0.9));
      basis[j * N + i] = misch(-3.4, h, weich(this.see.r - 10, this.see.r + 16, Math.hypot(x - this.see.x, z - this.see.z) + this.rausch(x / 22, z / 22) * 10));
    }
    const hoehe = (x, z) => {
      const fx = klemme((x + HALB) / ZELLE, 0, N - 1.001), fz = klemme((z + HALB) / ZELLE, 0, N - 1.001), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, k = j * N + i;
      const a = basis[k], b = basis[k + 1], c = basis[k + N], d = basis[k + N + 1];
      return u + v < 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v);
    }, seite = (x, z) => Math.sign(x - (this.fluss.x + Math.sin(z / 70 + this.fluss.p) * 28));
    const r = this.rnd, liste = [], namen = [...ORTE];
    if (alt) namen.sort(() => r() - 0.5); else for (let i = namen.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [namen[i], namen[j]] = [namen[j], namen[i]]; }
    for (const art of ['wald', 'saege', 'dorf', 'dorf', 'bruch', 'zeche']) {
      let best = null, wert = -1e9;
      for (let v = 0; v < 900; v++) {
        const x = (r() - 0.5) * 390, z = (r() - 0.5) * 390, w = r() * Math.PI, cx = Math.cos(w), cz = Math.sin(w);
        let p = r() * 8;
        const nah = Math.min(...liste.map(b => Math.hypot(b.x - x, b.z - z)), 400);
        if (nah < 105) p -= (105 - nah) * 3;
        if (art === 'saege') { const d = Math.hypot(liste[0].x - x, liste[0].z - z); p -= Math.abs(d - 160) * 0.5; if (seite(x, z) !== seite(liste[0].x, liste[0].z)) p -= 60; }
        for (const u of [-62, -38, 0, 38, 62]) {
          const px = x + cx * u, pz = z + cz * u, f = Math.abs(px - this.flussMitte(pz)) * 0.9, s = Math.hypot(px - this.see.x, pz - this.see.z) - this.see.r;
          if (f < 34) p -= (34 - f) * 4;
          if (s < 32) p -= (32 - s) * 4;
          p -= Math.abs(hoehe(px, pz) - hoehe(x, z)) * 3;
          if (Math.max(Math.abs(px), Math.abs(pz)) > 222) p -= 80;
        }
        if (p > wert) { wert = p; best = { x, z, w }; }
      }
      liste.push({ id: liste.length, art, ...best, y: klemme(hoehe(best.x, best.z), 2.4, 40), ort: namen.pop(), hu: 46, hv: 25, lager: {} });
    }
    return liste;
  }
  /** Der Ort eines Gebiets außerhalb des Starttals oder null. */
  gebiet(a, b) {
    const key = a + '/' + b;
    if (this.gebiete.has(key)) return this.gebiete.get(key);
    let ort = null;
    if (Math.max(Math.abs(a), Math.abs(b)) > 0 && this.wurf(a, b, 1) < 0.88) {
      const r = zufall((this.wurf(a, b, 2) * 4294967296) >>> 0); let wert = -1e9, best = null;
      for (let v = 0; v < 34; v++) {
        const x = (a + (r() - 0.5) * 0.66) * GEBIET, z = (b + (r() - 0.5) * 0.66) * GEBIET, w = r() * Math.PI, c = Math.cos(w), s = Math.sin(w), h0 = this.roh(x, z);
        let p = r() * 6 - Math.max(0, 2.4 - h0) * 30 - Math.max(0, h0 - 34) * 2; if (Math.max(Math.abs(x), Math.abs(z)) < 395) p -= 1e6;
        for (const [u, q] of [[-64, 0], [-38, 0], [38, 0], [64, 0], [-30, 24], [30, 24], [0, -20]]) { const h = this.roh(x + c * u - s * q, z + s * u + c * q); p -= Math.abs(h - h0) * 2 + Math.max(0, 1.8 - h) * 12; }
        if (p > wert) { wert = p; best = { x, z, w, y: klemme(h0, 2.4, 60) }; }
      }
      if (wert > -75) {
        this.regionen(best.x, best.z); let g = 0; for (let i = 1; i < 5; i++) if (this.w[i] > this.w[g]) g = i;
        const wahl = [['dorf', 'dorf', 'saege', 'dorf'], ['dorf', 'zeche', 'wald', 'bruch'], ['wald', 'saege', 'wald', 'dorf'], ['bruch', 'zeche', 'zeche', 'dorf'], ['dorf', 'saege', 'dorf', 'wald']][g];
        const art = wahl[Math.floor(r() * 4)], v = VOR[Math.floor(r() * VOR.length)], n = NACH[Math.floor(r() * NACH.length)];
        ort = { art, ...best, ort: v + n, hu: 46, hv: 25, lager: {}, gebiet: [a, b] };
      }
    }
    this.gebiete.set(key, ort);
    return ort;
  }
  /** Alle Orte und eigenen Bahnhöfe, die einen Punkt beeinflussen können. */
  orteUm(x, z) {
    const i = Math.floor(x / 100), j = Math.floor(z / 100), key = i * 100003 + j;
    let l = this.um.get(key);
    if (!l) {
      l = []; const mx = i * 100 + 50, mz = j * 100 + 50, nah = b => b && !b.weg && Math.abs(b.x - mx) < 170 && Math.abs(b.z - mz) < 170 && l.push(b);
      this.start.forEach(nah);
      const a = Math.round(mx / GEBIET), b = Math.round(mz / GEBIET);
      for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) nah(this.gebiet(a + p, b + q));
      this.eigene.forEach(nah);
      if (this.um.size > 6000) this.um.clear();
      this.um.set(key, l);
    }
    return l;
  }
  /** Orte der Gebiete im Umkreis, entdeckt oder nicht. */
  gebieteUm(x, z, r) {
    const l = []; for (let b = Math.round((z - r) / GEBIET); b <= Math.round((z + r) / GEBIET); b++) for (let a = Math.round((x - r) / GEBIET); a <= Math.round((x + r) / GEBIET); a++) { const o = this.gebiet(a, b); if (o && Math.hypot(o.x - x, o.z - z) < r) l.push(o); }
    return l;
  }
  eigenDazu(b) { this.eigene.push(b); this.um.clear(); }
  eigenWeg(b) { this.eigene = this.eigene.filter(o => o !== b); this.um.clear(); }

  // ---------- Von Hand geformtes Gelände ----------
  deltaBei(i, j) { const d = this.delta.get(Math.floor(i / KANTE) * 100003 + Math.floor(j / KANTE)); return d ? d[(((j % KANTE) + KANTE) % KANTE) * KANTE + ((i % KANTE) + KANTE) % KANTE] : 0; }
  deltaSetzen(i, j, v) {
    const key = Math.floor(i / KANTE) * 100003 + Math.floor(j / KANTE); let d = this.delta.get(key);
    if (!d) this.delta.set(key, d = new Float32Array(KANTE * KANTE));
    d[(((j % KANTE) + KANTE) % KANTE) * KANTE + ((i % KANTE) + KANTE) % KANTE] = v;
  }
  /** Höhe mit Handarbeit und geebneten Orten, aber ohne Gleise. (x, z) liegt auf dem Gitter. */
  grund(x, z) {
    let h = this.roh(x, z);
    if (this.delta.size) h += this.deltaBei(Math.round(x / ZELLE), Math.round(z / ZELLE));
    for (const b of this.orteUm(x, z)) {
      const c = b.c ??= Math.cos(b.w), s = b.s ??= Math.sin(b.w), dx = x - b.x, dz = z - b.z, u = Math.abs(dx * c + dz * s) - b.hu, v = Math.abs(-dx * s + dz * c) - b.hv;
      const d = Math.hypot(Math.max(0, u), Math.max(0, v));
      if (d < 24) h = misch(b.y, h, weich(0, 24, d));
    }
    return h;
  }
  /** Wie dicht der Wald steht, 0 bis 1. */
  wald(x, z) {
    const aus = this.regionen(x, z), w = this.w, t = 0.6 * (1 - aus) + aus * (w[0] * 0.74 + w[1] * 0.58 + w[2] * 0.36 + w[3] * 0.47 + w[4] * 0.56);
    let d = weich(t, t + 0.1, this.rausch(x / 42 + 60, z / 42 + 11));
    for (const b of this.orteUm(x, z)) if (b.art === 'wald') d = Math.max(d, weich(92, 70, Math.hypot(b.x - x, b.z - z)));
    return d;
  }
  sichernDelta() {
    const l = [];
    for (const [k, d] of this.delta) { const v = []; let leer = 0; for (const h of d) { const q = Math.round(h * 20); if (!q) { leer++; continue; } if (leer) { v.push('_' + leer); leer = 0; } v.push(q); } if (v.length) l.push([k, v.join(' ')]); }
    return l;
  }
  ladenDelta(l) {
    this.delta.clear();
    for (const [k, t] of l ?? []) { const d = new Float32Array(KANTE * KANTE); let i = 0; for (const s of t.split(' ')) if (s[0] === '_') i += +s.slice(1); else d[i++] = s / 20; this.delta.set(k, d); }
  }
}
