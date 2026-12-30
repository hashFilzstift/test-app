// Das echte Sachsen als Rechnung: Höhen aus dem Raster, Flüsse und Seen eingegraben, Bodenbedeckung und feines Rauschen.
import { klemme, weich, misch } from './form.js';

export const ZELLE = 2.5, KANTE = 40, FELD = ZELLE * KANTE; // ein Feld ist 100 x 100 Einheiten groß
export const DECKE = { feld: 0, wald: 1, ort: 2, werk: 3, tagebau: 4, heide: 5, gruen: 6, gleisfeld: 7 };
const UFER = 16, G = 200;
const key = (i, j) => i * 100003 + j;

export class Erde {
  constructor(land) {
    this.land = land; this.sm = Math.imul(1839, 69069); // 1839 fuhr der erste Zug von Leipzig nach Dresden
    // Flussstücke und Seen je 100er-Feld, damit nur Nahes geprüft wird
    this.fl = new Map(); this.se = new Map();
    const dazu = (m, i, j, o) => { const k = key(i, j); let l = m.get(k); if (!l) m.set(k, l = []); l.push(o); };
    for (const f of land.fluesse) for (let i = 0; i + 1 < f.P.length; i++) {
      const a = f.P[i], b = f.P[i + 1], r = Math.max(a.h, b.h) + UFER + 4, dx = b.x - a.x, dz = b.z - a.z, s = { x: a.x, z: a.z, y: a.y, dx, dz, dy: b.y - a.y, l: dx * dx + dz * dz || 1, h: a.h, dh: b.h - a.h };
      for (let q = Math.floor((Math.min(a.x, b.x) - r) / G); q <= Math.floor((Math.max(a.x, b.x) + r) / G); q++) for (let p = Math.floor((Math.min(a.z, b.z) - r) / G); p <= Math.floor((Math.max(a.z, b.z) + r) / G); p++) {
        const mx = (q + 0.5) * G, mz = (p + 0.5) * G, t = klemme(((mx - a.x) * dx + (mz - a.z) * dz) / s.l, 0, 1); if (Math.hypot(a.x + dx * t - mx, a.z + dz * t - mz) < r + 142) dazu(this.fl, q, p, s);
      }
    }
    for (const s of land.seen) {
      let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const p of s.P) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); }
      Object.assign(s, { x0: x0 - UFER, x1: x1 + UFER, z0: z0 - UFER, z1: z1 + UFER });
      for (let q = Math.floor(s.x0 / G); q <= Math.floor(s.x1 / G); q++) for (let p = Math.floor(s.z0 / G); p <= Math.floor(s.z1 / G); p++) dazu(this.se, q, p, s);
    }
  }
  h2(i, j) { let n = (Math.imul(i, 374761393) + Math.imul(j, 668265263) + this.sm) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; }
  rausch(x, z) {
    const i = Math.floor(x), j = Math.floor(z); let u = x - i, v = z - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
    const a = this.h2(i, j), b = this.h2(i + 1, j), c = this.h2(i, j + 1), d = this.h2(i + 1, j + 1), o = a + (b - a) * u;
    return o + (c + (d - c) * u - o) * v;
  }
  /** Fester Zufallswert für ein Gitterfeld und einen Zweck. */
  wurf(i, j, k) { let n = (Math.imul(i, 73856093) ^ Math.imul(j, 19349663) ^ Math.imul(k + 7, 83492791) ^ this.sm) | 0; n = Math.imul(n ^ (n >>> 15), 2246822519); n = Math.imul(n ^ (n >>> 13), 3266489917); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; }

  /** Geländehöhe aus dem Raster, weich zwischen den Stützstellen. */
  raster(x, z) {
    const H = this.land.hoehen, B = H.b, w = H.w, fx = klemme((x - H.x0) / H.s - 0.5, 1, B - 3), fz = klemme((z - H.z0) / H.s - 0.5, 1, H.h - 3), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j;
    const a0 = (1 - u) ** 3 / 6, a1 = (3 * u ** 3 - 6 * u * u + 4) / 6, a2 = (-3 * u ** 3 + 3 * u * u + 3 * u + 1) / 6, a3 = u ** 3 / 6, z_ = k => w[k - 1] * a0 + w[k] * a1 + w[k + 1] * a2 + w[k + 2] * a3, k = j * B + i;
    return (z_(k - B) * (1 - v) ** 3 / 6 + z_(k) * (3 * v ** 3 - 6 * v * v + 4) / 6 + z_(k + B) * (-3 * v ** 3 + 3 * v * v + 3 * v + 1) / 6 + z_(k + 2 * B) * v ** 3 / 6) / 5;
  }
  /** Nächster Fluss als [Abstand vom Ufer, Wasserhöhe] oder null; negativ heißt im Wasser. */
  fluss(x, z) {
    const l = this.fl.get(key(Math.floor(x / G), Math.floor(z / G))); if (!l) return null; let d = 1e9, y = 0;
    for (const s of l) { const t = klemme(((x - s.x) * s.dx + (z - s.z) * s.dz) / s.l, 0, 1), q = Math.hypot(s.x + s.dx * t - x, s.z + s.dz * t - z) - s.h - s.dh * t; if (q < d) { d = q; y = s.y + s.dy * t; } }
    return d < UFER + 2 ? (this.fd = d, this.fy = y, this) : null;
  }
  see(x, z) {
    const l = this.se.get(key(Math.floor(x / G), Math.floor(z / G))); if (!l) return null; let d = 1e9;
    for (const s of l) { if (x < s.x0 || x > s.x1 || z < s.z0 || z > s.z1) continue; const q = this.seeAbstand(s, x, z); if (q < d) { d = q; this.sy = s.y; } }
    return d < UFER ? (this.sd = d, this) : null;
  }
  /** Abstand zum Seeufer aus einem kleinen Raster, das beim ersten Zugriff entsteht. */
  seeAbstand(s, x, z) {
    if (!s.r) {
      const w = s.w = Math.max(2.5, Math.max(s.x1 - s.x0, s.z1 - s.z0) / 200), b = s.b = Math.ceil((s.x1 - s.x0) / w) + 2, h = s.h = Math.ceil((s.z1 - s.z0) / w) + 2, r = s.r = new Float32Array(b * h), R = [s.P, ...s.loecher];
      for (let j = 0, k = 0; j < h; j++) for (let i = 0; i < b; i++, k++) {
        const px = s.x0 + i * w, pz = s.z0 + j * w; let d = 1e9, innen = false;
        for (const P of R) for (let a = 0, c = P.length - 1; a < P.length; c = a++) { const A = P[a], C = P[c], dx = C.x - A.x, dz = C.z - A.z, t = klemme(((px - A.x) * dx + (pz - A.z) * dz) / (dx * dx + dz * dz || 1), 0, 1); d = Math.min(d, (A.x + dx * t - px) ** 2 + (A.z + dz * t - pz) ** 2); if (A.z > pz !== C.z > pz && px < (C.x - A.x) * (pz - A.z) / (C.z - A.z) + A.x) innen = !innen; }
        r[k] = innen ? -Math.sqrt(d) : Math.sqrt(d);
      }
    }
    const fx = klemme((x - s.x0) / s.w, 0, s.b - 1.001), fz = klemme((z - s.z0) / s.w, 0, s.h - 1.001), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, k = j * s.b + i, r = s.r;
    return misch(misch(r[k], r[k + 1], u), misch(r[k + s.b], r[k + s.b + 1], u), v);
  }
  /** Höhe des Bodens ohne Gleise. */
  grund(x, z) {
    let h = this.raster(x, z) + (this.rausch(x / 46 + 40, z / 46) - 0.5) * 1.2 + (this.rausch(x / 9, z / 9 + 90) - 0.5) * 0.35;
    const f = this.fluss(x, z);
    if (f) { const d = this.fd, y = this.fy; h = d < 0 ? y - 0.35 - Math.min(2.6, -d * 0.42) : misch(y - 0.35 + Math.min(0.9, d * 0.42), Math.max(h, y + 0.55), weich(0, UFER, d)); }
    if (this.see(x, z)) { const d = this.sd, y = this.sy; h = d < 0 ? Math.min(h, y - 0.3 - Math.min(4, -d * 0.2)) : misch(Math.min(Math.max(h, y - 0.3), y - 0.3 + d * 0.25), Math.max(h, y + 0.5), weich(0, UFER, d)); }
    return h;
  }
  /** Wie tief das Wasser hier steht; null an Land. */
  wasserHoehe(x, z) { if (this.fluss(x, z) && this.fd < 0) return this.fy; if (this.see(x, z) && this.sd < 0) return this.sy; return null; }
  /** Abstand zum nächsten Ufer, höchstens 16. */
  trocken(x, z) { let d = UFER; if (this.fluss(x, z)) d = Math.min(d, this.fd); if (this.see(x, z)) d = Math.min(d, this.sd); return d; }
  /** Bodenbedeckung; die Grenzen sind leicht verwackelt, damit man das Raster nicht sieht. */
  decke(x, z) {
    const D = this.land.decke, i = Math.floor((x + (this.rausch(x / 7, z / 7) - 0.5) * 9 + (this.rausch(x / 34, z / 34 + 7) - 0.5) * 26 - D.x0) / D.s), j = Math.floor((z + (this.rausch(x / 7 + 50, z / 7) - 0.5) * 9 + (this.rausch(x / 34 + 20, z / 34) - 0.5) * 26 - D.z0) / D.s);
    if (i < 0 || j < 0 || i >= D.b || j >= D.h) return 0;
    const k = j * (D.b >> 1) + (i >> 1); return i & 1 ? D.w[k] >> 4 : D.w[k] & 15;
  }
  /** Wie dicht der Wald steht, 0 bis 1. */
  wald(x, z) { const d = this.decke(x, z); return d === 1 ? 1 : d === 5 ? 0.12 : 0; }
}
