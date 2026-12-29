// Gelände, Wasser, Bäume und Betriebe.
import * as THREE from 'three';
import { Form, zufall, klemme, weich, misch } from './form.js';
import { stoffGelaende, stoff, vertreten } from './stoffe.js';
import { betriebBauen } from './bauten.js';
import { stationsschild } from './schilder.js';
import { Natur } from './natur.js';
import { Wasser } from './wasser.js';

export const HALB = 300, ZELLE = 2.5, N = 241;

export const GUETER = {
  personen: { name: 'Fahrgäste', preis: 7, farbe: '#ffd23f' },
  holz: { name: 'Holz', preis: 14, farbe: '#a9713f' },
  bretter: { name: 'Bretter', preis: 26, farbe: '#e5b873' },
  stein: { name: 'Stein', preis: 14, farbe: '#b9bec4' },
  kohle: { name: 'Kohle', preis: 16, farbe: '#4a4f57' },
};
export const BETRIEBE = {
  dorf: { name: 'Dorf', gibt: { personen: 1.1 }, nimmt: ['personen', 'bretter', 'stein', 'kohle'] },
  wald: { name: 'Forst', gibt: { holz: 0.9 }, nimmt: [] },
  saege: { name: 'Sägewerk', gibt: {}, nimmt: ['holz'], macht: { aus: 'holz', wird: 'bretter', rate: 1.2 } },
  bruch: { name: 'Steinbruch', gibt: { stein: 0.8 }, nimmt: [] },
  zeche: { name: 'Zeche', gibt: { kohle: 0.8 }, nimmt: [] },
};
const ORTE = ['Moosbach', 'Tannau', 'Kleinwiesen', 'Hinterfels', 'Birkenried', 'Steinach', 'Lerchental', 'Wolfsgrund', 'Erlenbrück', 'Rabenau', 'Grünhain', 'Ottersbach'];

export class Welt {
  constructor(seed, szene) {
    this.seed = seed;
    this.gruppe = new THREE.Group();
    szene.add(this.gruppe);
    this.rnd = zufall(seed);
    this.basis = new Float32Array(N * N);
    this.hoehen = new Float32Array(N * N);
    this.naehe = new Float32Array(N * N).fill(99);
    this.formen();
    this.betriebe = this.orteSuchen();
    for (const b of this.betriebe) this.ebnen(b);
    this.hoehen.set(this.basis);
    this.gelaendeNetz();
    this.wasser = new Wasser(this.gruppe, this, HALB, N);
    this.wasser.hoehen(this.hoehen, HALB, ZELLE, N);
    for (const b of this.betriebe) b.netze = [true, false].map(fein => { Form.fein = fein; const m = betriebBauen(b, seed); m.position.set(b.x, b.y, b.z); m.rotation.y = -b.w; this.gruppe.add(m); return m; });
    Form.fein = true;
    for (const b of this.betriebe) { // feine Fassung als Bündel mit einem Stück, damit der Stellvertreter ihre Lage teilt
      const [f, e] = b.netze, m = new THREE.InstancedMesh(f.geometry, stoff, 1); f.updateMatrix(); m.setMatrixAt(0, f.matrix); m.frustumCulled = true; m.receiveShadow = true;
      this.gruppe.remove(f); this.gruppe.add(m, vertreten(m, e.geometry)); b.netze[0] = m;
      const o = new THREE.Group(); o.position.copy(f.position); o.rotation.copy(f.rotation); o.add(stationsschild(b.ort)); this.gruppe.add(o);
    }
    this.baeume();
  }

  // ---------- Höhen ----------
  rausch(x, z) {
    const h = (i, j) => {
      let n = Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(this.seed, 69069);
      n = Math.imul(n ^ (n >>> 13), 1274126177);
      return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
    };
    const i = Math.floor(x), j = Math.floor(z), u = weich(0, 1, x - i), v = weich(0, 1, z - j);
    return misch(misch(h(i, j), h(i + 1, j), u), misch(h(i, j + 1), h(i + 1, j + 1), u), v);
  }
  flussAbstand(x, z) {
    const mitte = this.fluss.x + Math.sin(z / 70 + this.fluss.p) * 28 + Math.sin(z / 31 + this.fluss.p * 2) * 7;
    return Math.abs(x - mitte) * 0.9;
  }
  formen() {
    const r = this.rnd;
    this.fluss = { x: (r() - 0.5) * 120, p: r() * 6 };
    const sz = (r() - 0.5) * 240;
    this.see = { x: this.fluss.x + Math.sin(sz / 70 + this.fluss.p) * 28, z: sz, r: 34 + r() * 14 };
    this.kuppen = [];
    for (let i = 0; i < 7; i++) this.kuppen.push({ x: (r() - 0.5) * 460, z: (r() - 0.5) * 460, h: 9 + r() * 14, r: 24 + r() * 20 });
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = -HALB + i * ZELLE, z = -HALB + j * ZELLE;
      let h = 5.5 + (this.rausch(x / 140, z / 140) - 0.5) * 12 + (this.rausch(x / 46 + 40, z / 46) - 0.5) * 3 + (this.rausch(x / 9, z / 9 + 90) - 0.5) * 0.5;
      for (const k of this.kuppen) {
        const d = Math.hypot(x - k.x, z - k.z) / k.r;
        if (d < 2.2) h += k.h * Math.exp(-d * d * 1.6);
      }
      const rand = weich(225, 300, Math.max(Math.abs(x), Math.abs(z)));
      h += rand * (26 + this.rausch(x / 38 + 9, z / 38 + 9) * 34);
      h = Math.max(h, 1.6);
      h = misch(-2.6, h, weich(4, 17, this.flussAbstand(x, z)));
      const w = this.rausch(x / 22, z / 22) * 10;
      h = misch(-3.4, h, weich(this.see.r - 10, this.see.r + 16, Math.hypot(x - this.see.x, z - this.see.z) + w));
      this.basis[j * N + i] = h;
    }
  }
  hoehe(x, z, feld = this.hoehen) {
    const fx = klemme((x + HALB) / ZELLE, 0, N - 1.001), fz = klemme((z + HALB) / ZELLE, 0, N - 1.001);
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, k = j * N + i;
    const h00 = feld[k], h10 = feld[k + 1], h01 = feld[k + N], h11 = feld[k + N + 1];
    return u + v < 1 ? h00 + (h10 - h00) * u + (h01 - h00) * v : h11 + (h01 - h11) * (1 - u) + (h10 - h11) * (1 - v);
  }
  strahl(o, d) {
    let t = 0, vor = 0;
    for (let i = 0; i < 700; i++) {
      const y = o.y + d.y * t, g = Math.max(0, this.hoehe(o.x + d.x * t, o.z + d.z * t));
      if (y <= g) {
        let a = vor, b = t;
        for (let k = 0; k < 14; k++) {
          const m = (a + b) / 2;
          if (o.y + d.y * m <= Math.max(0, this.hoehe(o.x + d.x * m, o.z + d.z * m))) b = m; else a = m;
        }
        return new THREE.Vector3(o.x + d.x * b, o.y + d.y * b, o.z + d.z * b);
      }
      vor = t; t += Math.max(0.6, (y - g) * 0.4);
      if (t > 1600) break;
    }
    return null;
  }

  // ---------- Betriebe ----------
  orteSuchen() {
    const r = this.rnd, liste = [], namen = [...ORTE].sort(() => r() - 0.5);
    for (const art of ['wald', 'saege', 'dorf', 'dorf', 'bruch', 'zeche']) {
      let best = null, wert = -1e9;
      for (let v = 0; v < 900; v++) {
        const x = (r() - 0.5) * 390, z = (r() - 0.5) * 390, w = r() * Math.PI;
        const cx = Math.cos(w), cz = Math.sin(w);
        let p = r() * 8;
        const nah = Math.min(...liste.map(b => Math.hypot(b.x - x, b.z - z)), 400);
        if (nah < 105) p -= (105 - nah) * 3;
        if (art === 'saege') { const d = Math.hypot(liste[0].x - x, liste[0].z - z); p -= Math.abs(d - 160) * 0.5; if (this.seite(x, z) !== this.seite(liste[0].x, liste[0].z)) p -= 60; }
        for (const u of [-62, -38, 0, 38, 62]) {
          const px = x + cx * u, pz = z + cz * u;
          const f = this.flussAbstand(px, pz), s = Math.hypot(px - this.see.x, pz - this.see.z) - this.see.r;
          if (f < 34) p -= (34 - f) * 4;
          if (s < 32) p -= (32 - s) * 4;
          const h = this.hoehe(px, pz, this.basis);
          p -= Math.abs(h - this.hoehe(x, z, this.basis)) * 3;
          if (Math.max(Math.abs(px), Math.abs(pz)) > 222) p -= 80;
        }
        if (p > wert) { wert = p; best = { x, z, w }; }
      }
      const ort = namen.pop();
      const y = klemme(this.hoehe(best.x, best.z, this.basis), 2.4, 40);
      liste.push({ id: liste.length, art, ...best, y, ort, name: art === 'dorf' ? ort : BETRIEBE[art].name + ' ' + ort, lager: {} });
    }
    return liste;
  }
  seite(x, z) { return Math.sign(x - (this.fluss.x + Math.sin(z / 70 + this.fluss.p) * 28)); }
  lokal(b, u, v) {
    const c = Math.cos(b.w), s = Math.sin(b.w);
    return { x: b.x + c * u - s * v, z: b.z + s * u + c * v };
  }
  ebnen(b) {
    const c = Math.cos(b.w), s = Math.sin(b.w);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const dx = -HALB + i * ZELLE - b.x, dz = -HALB + j * ZELLE - b.z;
      const u = Math.abs(dx * c + dz * s), v = Math.abs(-dx * s + dz * c);
      const d = Math.hypot(Math.max(0, u - 46), Math.max(0, v - 25));
      if (d < 24) this.basis[j * N + i] = misch(b.y, this.basis[j * N + i], weich(0, 24, d));
    }
  }

  // ---------- Darstellung ----------
  gelaendeNetz() {
    const p = new Float32Array(N * N * 3);
    this.farben = new Float32Array(N * N * 3);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const k = j * N + i;
      p[k * 3] = -HALB + i * ZELLE; p[k * 3 + 1] = this.hoehen[k]; p[k * 3 + 2] = -HALB + j * ZELLE;
    }
    const g = new THREE.BufferGeometry();
    this.normalen = new Float32Array(N * N * 3); this.gewicht = new Float32Array(N * N * 4);
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(this.normalen, 3));
    g.setAttribute('color', new THREE.BufferAttribute(this.farben, 3));
    g.setAttribute('gewicht', new THREE.BufferAttribute(this.gewicht, 4));
    g.setAttribute('art', new THREE.BufferAttribute(new Float32Array(N * N), 1));
    this.geo = g;
    this.faerben(0, 0, N - 1, N - 1);
    // In Feldern gezeichnet, damit nur Sichtbares Arbeit macht; alle teilen sich dieselben Ecken.
    const T = 6, F = (N - 1) / T;
    for (let b = 0; b < T; b++) for (let a = 0; a < T; a++) {
      const t = new THREE.BufferGeometry(), I = new Uint32Array(F * F * 6); let q = 0;
      for (const [n, w] of Object.entries(g.attributes)) t.setAttribute(n, w);
      for (let j = b * F; j < (b + 1) * F; j++) for (let i = a * F; i < (a + 1) * F; i++) { const k = j * N + i; I.set([k, k + N, k + 1, k + 1, k + N, k + N + 1], q); q += 6; }
      t.setIndex(new THREE.BufferAttribute(I, 1));
      t.boundingSphere = new THREE.Sphere(new THREE.Vector3((a + 0.5) * F * ZELLE - HALB, 20, (b + 0.5) * F * ZELLE - HALB), F * ZELLE * 0.72 + 22);
      const m = new THREE.Mesh(t, stoffGelaende); m.receiveShadow = true; this.gruppe.add(m);
    }
    this.fernland();
  }
  /** Höhenzüge jenseits des Kartenrands, damit das Tal nicht im Nichts endet. */
  fernland() {
    const R = [], W = 960, p = [], n = [], c = [], gw = [], idx = [], f = new THREE.Color();
    for (let k = 0; k <= 9; k++) R.push(k ? HALB + 30 * Math.pow(k, 1.75) : HALB);
    const H = (x, z) => { const m = Math.max(Math.abs(x), Math.abs(z)); return m <= HALB ? this.hoehe(x, z, this.basis) : 30 + (m - HALB) * 0.05 + this.rausch(x / 160 + 5, z / 160 + 5) * (30 + (m - HALB) * 0.11) + this.rausch(x / 50, z / 50) * 16; };
    const ort = (i, r) => { const s = Math.floor(i / (W / 4)) % 4, t = (i % (W / 4)) / (W / 4) * 2 - 1; return [[t, -1], [1, t], [-t, 1], [-1, -t]][s].map(v => v * r); };
    for (const r of R) for (let i = 0; i < W; i++) {
      const [x, z] = ort(i, r), h = H(x, z), e = 8, nx = H(x - e, z) - H(x + e, z), nz = H(x, z - e) - H(x, z + e), l = Math.hypot(nx, 2 * e, nz);
      p.push(x, h, z); n.push(nx / l, 2 * e / l, nz / l); f.set('#5f8a3e').lerp(new THREE.Color('#6f8f58'), this.rausch(x / 90, z / 90)); c.push(f.r, f.g, f.b); gw.push(0, weich(0.75, 0.55, 2 * e / l), 0, 0);
    }
    for (let k = 0; k < R.length - 1; k++) for (let i = 0; i < W; i++) { const a = k * W + i, b = k * W + (i + 1) % W; idx.push(a, b, a + W, b, b + W, a + W); }
    const g = new THREE.BufferGeometry();
    for (const [k, v, q] of [['position', p, 3], ['normal', n, 3], ['color', c, 3], ['gewicht', gw, 4], ['art', new Array(p.length / 3).fill(0), 1]]) g.setAttribute(k, new THREE.Float32BufferAttribute(v, q));
    g.setIndex(idx);
    const m = new THREE.Mesh(g, stoffGelaende); m.material.side = THREE.FrontSide; this.gruppe.add(m);
  }
  faerben(i0, j0, i1, j1) {
    const c = new THREE.Color(), d = new THREE.Color(), H = this.hoehen;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const k = j * N + i, h = H[k], x = -HALB + i * ZELLE, z = -HALB + j * ZELLE;
      const sx = H[j * N + Math.min(N - 1, i + 1)] - H[j * N + Math.max(0, i - 1)], sz = H[Math.min(N - 1, j + 1) * N + i] - H[Math.max(0, j - 1) * N + i];
      const l = Math.hypot(sx, 2 * ZELLE, sz), steil = Math.hypot(sx, sz) / (2 * ZELLE), r = this.rausch(x / 26 + 7, z / 26 + 3), f = this.rausch(x / 7, z / 7);
      this.normalen.set([-sx / l, 2 * ZELLE / l, -sz / l], k * 3);
      c.set(r > 0.66 ? '#949650' : '#6b843c').lerp(d.set('#83964a'), weich(0.35, 0.66, r) * 0.8).lerp(d.set('#5a7a38'), f * 0.4);
      if (h > 26) c.lerp(d.set('#7d8a5c'), weich(26, 46, h));
      this.farben.set([c.r, c.g, c.b], k * 3);
      const n = this.naehe[k];
      this.gewicht.set([
        Math.max(weich(8.5, 4, n) * 0.75, weich(2.6, 1.2, h) * 0.5), // Erde
        Math.max(weich(0.5, 0.85, steil), weich(38, 58, h) * 0.55), // Fels
        weich(1.5, 0.45, h), // Sand
        weich(3.6, 1.6, n) * 0.55], k * 4); // Schotter
    }
  }
  /** Ferne Orte in vereinfachter Fassung zeichnen. */
  aktuell(kamera) { for (const b of this.betriebe) { const nah = Math.hypot(b.x - kamera.position.x, b.y - kamera.position.y, b.z - kamera.position.z) < 125; b.netze[0].visible = nah; b.netze[1].visible = !nah; } }
  // ---------- Auskünfte für die Pflanzen ----------
  naeheBei(x, z) { return this.naehe[klemme(Math.round((z + HALB) / ZELLE), 0, N - 1) * N + klemme(Math.round((x + HALB) / ZELLE), 0, N - 1)]; }
  bewachsen(x, z) {
    if (Math.abs(x) > HALB - 4 || Math.abs(z) > HALB - 4) return false;
    const k = Math.round((z + HALB) / ZELLE) * N + Math.round((x + HALB) / ZELLE), g = this.gewicht;
    if (this.hoehen[k] < 0.9 || this.naehe[k] < 3.4 || g[k * 4 + 1] > 0.22) return false;
    for (const b of this.betriebe) { const dx = x - b.x, dz = z - b.z; if (dx * dx + dz * dz < 3600) { const c = Math.cos(b.w), s = Math.sin(b.w), u = dx * c + dz * s, v = -dx * s + dz * c; if (this.kahl(b, u, v)) return false; } }
    return true;
  }
  /** Bahnsteig, Gleise, Straßen und Höfe tragen kein Gras. */
  kahl(b, u, v) {
    if (v <= 5) return Math.abs(u) < 25 && ((v > -7 && Math.abs(u) < 21) || v > -4 || (u > -13 && u < -3 && v > -13.3));
    return b.art === 'dorf' ? Math.abs(u) < 45 && v > 17.6 && v < 21.8 : this.belegtLokal(b, u, v);
  }
  /** Platz um das Empfangsgebäude, der frei von Bäumen bleibt. */
  amHaus(x, z) { return this.betriebe.some(b => { const [u, v] = this.zuLokal(b, x, z); return Math.abs(u + 8) < 9 && v > -17.5 && v < 0; }); }
  wiese(x, z) { return this.rausch(x / 14 + 31, z / 14) > 0.5; }
  grasFarbe(x, z, C, o) { const k = (Math.round((z + HALB) / ZELLE) * N + Math.round((x + HALB) / ZELLE)) * 3; for (let i = 0; i < 3; i++) C[o + i] = this.farben[k + i] * 1.6; }
  /** Passt das Gelände an alle Gleise an, die den Bereich berühren. */
  anpassen(kanten, box) {
    const R = 13;
    const i0 = klemme(Math.floor((box.x0 - R + HALB) / ZELLE), 0, N - 1), i1 = klemme(Math.ceil((box.x1 + R + HALB) / ZELLE), 0, N - 1);
    const j0 = klemme(Math.floor((box.z0 - R + HALB) / ZELLE), 0, N - 1), j1 = klemme(Math.ceil((box.z1 + R + HALB) / ZELLE), 0, N - 1);
    const ziel = new Map();
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) this.naehe[j * N + i] = 99;
    for (const e of kanten) {
      if (e.box.x1 < box.x0 - 2 * R || e.box.x0 > box.x1 + 2 * R || e.box.z1 < box.z0 - 2 * R || e.box.z0 > box.z1 + 2 * R) continue;
      for (const s of e.punkte) {
        if (s.bruecke) continue;
        const a0 = Math.max(i0, Math.ceil((s.x - 12 + HALB) / ZELLE)), a1 = Math.min(i1, Math.floor((s.x + 12 + HALB) / ZELLE));
        const b0 = Math.max(j0, Math.ceil((s.z - 12 + HALB) / ZELLE)), b1 = Math.min(j1, Math.floor((s.z + 12 + HALB) / ZELLE));
        for (let j = b0; j <= b1; j++) for (let i = a0; i <= a1; i++) {
          const k = j * N + i, d = Math.hypot(-HALB + i * ZELLE - s.x, -HALB + j * ZELLE - s.z);
          if (d < this.naehe[k]) { this.naehe[k] = d; ziel.set(k, s.y - 0.38); }
        }
      }
    }
    const p = this.geo.attributes.position;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const k = j * N + i, d = this.naehe[k];
      this.hoehen[k] = d < 12 ? misch(ziel.get(k), this.basis[k], weich(4.6, 12, d)) : this.basis[k];
      p.array[k * 3 + 1] = this.hoehen[k];
    }
    this.faerben(Math.max(0, i0 - 1), Math.max(0, j0 - 1), Math.min(N - 1, i1 + 1), Math.min(N - 1, j1 + 1));
    for (const n of ['position', 'normal', 'color', 'gewicht']) this.geo.attributes[n].needsUpdate = true;
    this.wasser?.hoehen(this.hoehen, HALB, ZELLE, N);
    this.natur?.stellen(box, R);
  }
  baeume() {
    // Lage und Zahl der Bäume kommen wie bisher aus dem Seed, nur die Arten sind vielfältiger.
    const r = this.rnd, liste = [], wald = this.betriebe[0];
    for (let v = 0; v < 26000 && liste.length < 2900; v++) {
      const x = (r() - 0.5) * 590, z = (r() - 0.5) * 590, h = this.hoehe(x, z, this.basis);
      if (h < 1.7 || h > 58) continue;
      const nahWald = Math.hypot(x - wald.x, z - wald.z) < 78, dicht = this.rausch(x / 42 + 60, z / 42 + 11);
      if (!nahWald && dicht < 0.6 && r() > 0.05) continue;
      if (this.betriebe.some(b => { const [u, q] = this.zuLokal(b, x, z); return Math.abs(u) < 50 && q > -13 && q < (b.art === 'wald' ? 15 : 30); })) continue;
      const nadel = nahWald || h > 14 || this.rausch(x / 60, z / 60 + 70) > 0.5, g = 0.75 + r() * 0.65, d = r() * 6, w = (d * 7.31) % 1;
      liste.push({ art: nadel ? (w < 0.42 ? 'fichte' : w < 0.82 ? 'fichte2' : 'kiefer') : (w < 0.62 ? 'buche' : 'birke'), x, z, g: g * 0.95, d });
    }
    const q = zufall(this.seed + 99), steine = [];
    for (let v = 0; v < 5200; v++) {
      const x = (q() - 0.5) * 580, z = (q() - 0.5) * 580, h = this.hoehe(x, z, this.basis), g = 0.6 + q() * 0.8, d = q() * 6, a = q();
      if (h < 1.1 || this.betriebe.some(b => { const [u, w] = this.zuLokal(b, x, z); return Math.abs(u) < 48 && w > -15 && w < 32; })) continue;
      if (a < 0.62 && this.rausch(x / 30 + 12, z / 30 + 44) > 0.42) liste.push({ art: 'busch', x, z, g, d });
      else if (a > 0.86) steine.push({ x, z, g: g * (0.5 + q() * 1.3), d });
    }
    this.natur = new Natur(this.gruppe, this);
    this.natur.setzen(liste, steine);
  }
  zuLokal(b, x, z) { const dx = x - b.x, dz = z - b.z, c = Math.cos(b.w), s = Math.sin(b.w); return [dx * c + dz * s, -dx * s + dz * c]; }
  belegtLokal(b, u, v) {
    const hinten = { dorf: 32, wald: 13, saege: 20, bruch: 34, zeche: 24 }[b.art], seite = b.art === 'dorf' || b.art === 'bruch' ? 45 : 33;
    return (Math.abs(u) < 25 && v > -15 && v <= 5) || (Math.abs(u) < seite && v > 5 && v < hinten);
  }
  /** Steht an dieser Stelle etwas im Weg? */
  bebaut(x, z) { return this.betriebe.some(b => this.belegtLokal(b, ...this.zuLokal(b, x, z))); }
}
