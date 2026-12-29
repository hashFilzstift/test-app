// Gelände, Wasser, Bäume und Betriebe.
import * as THREE from 'three';
import { Form, zufall, klemme, weich, misch, stoff } from './form.js';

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
    this.wasser();
    for (const b of this.betriebe) this.gebaeude(b);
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
    const p = new Float32Array(N * N * 3), idx = new Uint32Array((N - 1) * (N - 1) * 6);
    this.farben = new Float32Array(N * N * 3);
    let q = 0;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const k = j * N + i;
      p[k * 3] = -HALB + i * ZELLE; p[k * 3 + 1] = this.hoehen[k]; p[k * 3 + 2] = -HALB + j * ZELLE;
      if (i < N - 1 && j < N - 1) { idx.set([k, k + N, k + 1, k + 1, k + N, k + N + 1], q); q += 6; }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    g.setAttribute('color', new THREE.BufferAttribute(this.farben, 3));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    g.computeVertexNormals();
    this.geo = g;
    this.faerben(0, 0, N - 1, N - 1);
    const m = new THREE.Mesh(g, stoff);
    m.receiveShadow = true; m.castShadow = true;
    this.gruppe.add(m);
    const f = new Form(), w = 1500;
    for (const [x, z, sx, sz] of [[0, -HALB - w / 2, w * 2, w], [0, HALB + w / 2, w * 2, w], [-HALB - w / 2, 0, w, HALB * 2], [HALB + w / 2, 0, w, HALB * 2]])
      f.viereck([x - sx / 2, 24, z - sz / 2], [x - sx / 2, 24, z + sz / 2], [x + sx / 2, 24, z + sz / 2], [x + sx / 2, 24, z - sz / 2], '#5d8a45');
    this.gruppe.add(f.netz(false));
  }
  faerben(i0, j0, i1, j1) {
    const c = new THREE.Color(), d = new THREE.Color(), H = this.hoehen;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const k = j * N + i, h = H[k], x = -HALB + i * ZELLE, z = -HALB + j * ZELLE;
      const sx = H[j * N + Math.min(N - 1, i + 1)] - H[j * N + Math.max(0, i - 1)];
      const sz = H[Math.min(N - 1, j + 1) * N + i] - H[Math.max(0, j - 1) * N + i];
      const steil = Math.hypot(sx, sz) / (2 * ZELLE), r = this.rausch(x / 26 + 7, z / 26 + 3), f = this.rausch(x / 4, z / 4);
      c.set(r > 0.62 ? '#a9b657' : r > 0.35 ? '#7cab4c' : '#639a45');
      c.lerp(d.set('#8dbb58'), f * 0.35);
      if (h > 30) c.lerp(d.set('#8f9a80'), weich(30, 48, h));
      c.lerp(d.set('#8c8577'), weich(0.55, 0.95, steil));
      if (h < 1.5) c.lerp(d.set('#d8c58d'), weich(1.5, 0.5, h));
      if (h < -0.4) c.lerp(d.set('#5d7f78'), weich(-0.4, -2.2, h));
      if (this.naehe[k] < 9) c.lerp(d.set('#a08c62'), weich(9, 4, this.naehe[k]) * 0.75);
      this.farben.set([c.r, c.g, c.b], k * 3);
    }
  }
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
    p.needsUpdate = true; this.geo.attributes.color.needsUpdate = true;
    if (this.baumListe) this.baeumeStellen(box, R);
  }
  wasser() {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(HALB * 2, HALB * 2), new THREE.MeshPhongMaterial({ color: '#3f8fa8', transparent: true, opacity: 0.86, shininess: 90, specular: '#9fd4e6' }));
    m.rotation.x = -Math.PI / 2;
    m.receiveShadow = true;
    this.gruppe.add(m);
  }

  baeume() {
    const r = this.rnd, tanne = new Form(), laub = new Form();
    tanne.rohr(0, 0.6, 0, 0.28, 1.4, '#6b4a2f', 'y', 0.22, 5);
    tanne.koerper(new THREE.ConeGeometry(1.75, 2.8, 7), 0, 2.4, 0, '#2f6b3c');
    tanne.koerper(new THREE.ConeGeometry(1.35, 2.5, 7), 0, 3.9, 0, '#37793f');
    tanne.koerper(new THREE.ConeGeometry(0.9, 2.1, 7), 0, 5.3, 0, '#438747');
    laub.rohr(0, 0.8, 0, 0.3, 1.8, '#7a5838', 'y', 0.22, 5);
    laub.koerper(new THREE.IcosahedronGeometry(1.7, 0), 0, 2.9, 0, '#5b9a3e');
    laub.koerper(new THREE.IcosahedronGeometry(1.15, 0), 0.8, 3.9, 0.3, '#6cab47');
    const liste = [[], []], wald = this.betriebe[0];
    for (let v = 0; v < 26000 && liste[0].length + liste[1].length < 2900; v++) {
      const x = (r() - 0.5) * 590, z = (r() - 0.5) * 590, h = this.hoehe(x, z, this.basis);
      if (h < 1.7 || h > 58) continue;
      const nahWald = Math.hypot(x - wald.x, z - wald.z) < 78;
      const dicht = this.rausch(x / 42 + 60, z / 42 + 11);
      if (!nahWald && dicht < 0.6 && r() > 0.05) continue;
      if (this.betriebe.some(b => {
        const dx = x - b.x, dz = z - b.z, u = dx * Math.cos(b.w) + dz * Math.sin(b.w), q = -dx * Math.sin(b.w) + dz * Math.cos(b.w);
        return Math.abs(u) < 50 && q > -13 && q < (b.art === 'wald' ? 15 : 30);
      })) continue;
      const art = nahWald || h > 14 || this.rausch(x / 60, z / 60 + 70) > 0.5 ? 0 : 1;
      liste[art].push({ x, z, g: 0.75 + r() * 0.65, d: r() * 6 });
    }
    this.baumListe = liste;
    this.baumNetze = [tanne, laub].map((f, i) => {
      const m = new THREE.InstancedMesh(f.geometrie(), stoff, Math.max(1, liste[i].length));
      m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false;
      this.gruppe.add(m);
      return m;
    });
    this.baeumeStellen({ x0: -HALB, x1: HALB, z0: -HALB, z1: HALB }, 0);
  }
  baeumeStellen(box, R) {
    const o = new THREE.Object3D();
    this.baumListe.forEach((l, a) => {
      l.forEach((b, i) => {
        if (b.x < box.x0 - R || b.x > box.x1 + R || b.z < box.z0 - R || b.z > box.z1 + R) return;
        const n = this.naehe[Math.round((b.z + HALB) / ZELLE) * N + Math.round((b.x + HALB) / ZELLE)];
        o.position.set(b.x, this.hoehe(b.x, b.z) - 0.15, b.z);
        o.rotation.y = b.d;
        o.scale.setScalar(n < 5.6 ? 0.0001 : b.g);
        o.updateMatrix();
        this.baumNetze[a].setMatrixAt(i, o.matrix);
      });
      this.baumNetze[a].instanceMatrix.needsUpdate = true;
    });
  }

  gebaeude(b) {
    const f = new Form(), r = zufall(this.seed + b.id * 77);
    const haus = (x, z, sx, sz, h, wand, dach, ry = 0) => {
      const t = new Form();
      t.box(0, 0, 0, sx, h, sz, wand).dach(0, h, 0, sx + 0.8, sz * 0.42, sz + 1, dach);
      t.box(sx * 0.22, h + sz * 0.12, sz * 0.18, 0.6, sz * 0.4, 0.6, '#8a5a4a');
      for (let i = -1; i <= 1; i++) {
        t.box(i * sx * 0.29, h * 0.36, sz / 2, sx * 0.13, h * 0.34, 0.12, '#33485c');
        t.box(i * sx * 0.29, h * 0.36, -sz / 2, sx * 0.13, h * 0.34, 0.12, '#33485c');
      }
      f.koerper(t.geometrie(), x, 0, z, '#fff', 0, ry, 0);
      const n = t.p.length; f.c.splice(f.c.length - n, n, ...t.c);
    };
    // Bahnsteig, Ladestraße und Empfangsgebäude gibt es überall.
    f.box(0, 0, -5.5, 40, 0.75, 2.6, '#b8b2a6').box(0, 0.75, -4.35, 40, 0.06, 0.3, '#f2f0ea');
    haus(-8, -10.4, 9, 5, 3.4, '#e9e4d8', '#a34a32');
    f.box(5, 0.75, -6.1, 8, 0.15, 0.25, '#6b4a2f').box(1.4, 0.75, -6.1, 0.25, 2.8, 0.25, '#0f3d7a').box(8.6, 0.75, -6.1, 0.25, 2.8, 0.25, '#0f3d7a').box(5, 3.1, -6.1, 7.6, 1, 0.2, '#0f3d7a');
    if (b.art === 'dorf') {
      const w = ['#f1ead9', '#e8d3b0', '#d9e2e3', '#f3dfc9', '#ead0c4'], d = ['#a34a32', '#8c3f2e', '#5a5f68', '#b05a3a'];
      for (let i = 0; i < 13; i++) {
        const reihe = i % 2, x = -40 + Math.floor(i / 2) * 13 + r() * 2;
        haus(x, reihe ? 25.5 : 14, 6 + r() * 2.4, 5 + r() * 1.4, 3.1 + r() * 1.6, w[i % 5], d[(i * 7) % 4], (r() - 0.5) * 0.3 + (reihe ? Math.PI : 0));
      }
      f.box(38, 0, 15, 5, 10, 5, '#efe9dc').koerper(new THREE.ConeGeometry(4, 8, 4), 38, 14, 15, '#4d5a66', 0, Math.PI / 4, 0);
      haus(38, 23, 7, 11, 5, '#efe9dc', '#4d5a66');
      f.box(-2, 0.02, 19.7, 88, 0.06, 3.2, '#b9b1a0');
    } else if (b.art === 'wald') {
      for (let s = 0; s < 4; s++) for (let l = 0; l < 3; l++) for (let i = 0; i < 4 - l; i++)
        f.rohr(-14 + s * 9, 0.5 + l * 0.85, 7.2 + i + l * 0.5, 0.5, 7.6, ['#9a6a3e', '#a97a4b', '#8b5f38'][(i + l + s) % 3], 'x', 0.46, 8);
      f.box(25, 0, 9, 5, 2.8, 4, '#8a6039').dach(25, 2.8, 9, 6, 1.7, 5, '#5e4027');
      f.box(-24, 0, 8.5, 0.5, 6, 0.5, '#d9a21b').box(-22, 5.8, 8.5, 6, 0.4, 0.4, '#d9a21b').box(-19.4, 3.4, 8.5, 0.1, 2.5, 0.1, '#333');
    } else if (b.art === 'saege') {
      haus(2, 14, 26, 9, 4.6, '#b98952', '#7b3b2b');
      f.box(-19, 0, 14, 7, 7, 7, '#a9764a').dach(-19, 7, 14, 8, 2.6, 8, '#7b3b2b').rohr(-25, 5.5, 15, 0.9, 11, '#9c5743', 'y', 0.65, 8);
      for (let s = 0; s < 5; s++) for (let l = 0; l < 4; l++) f.box(-12 + s * 6.4, l * 0.55, 7.2, 4.6, 0.42, 1.9, l % 2 ? '#e5b873' : '#d6a661');
      f.koerper(new THREE.ConeGeometry(3, 2.6, 9), 24, 1.3, 13, '#d9b57a');
    } else if (b.art === 'bruch') {
      for (let i = 0; i < 11; i++) f.koerper(new THREE.DodecahedronGeometry(3 + r() * 4, 0), -34 + i * 7, 2 + r() * 2, 24 + r() * 7, ['#a5a29a', '#b7b3a8', '#94928b'][i % 3], r() * 3, r() * 3);
      f.box(-4, 0, 9.5, 6, 8, 6, '#7d8590').box(-4, 8, 9.5, 7, 0.5, 7, '#59616b').box(6, 3.6, 13, 17, 0.5, 1.4, '#59616b').box(13, 0, 13, 0.5, 3.6, 0.5, '#59616b');
      f.koerper(new THREE.ConeGeometry(4, 3.4, 8), 18, 1.7, 11, '#b9b6ad').koerper(new THREE.ConeGeometry(3, 2.6, 8), 25, 1.3, 9.5, '#c4c1b8');
    } else if (b.art === 'zeche') {
      for (const q of [-1, 1]) for (const p of [-1, 1]) f.koerper(new THREE.BoxGeometry(0.5, 17, 0.5), -6 + q * 2, 8.2, 15 + p * 2, '#a3302a', -p * 0.12, 0, q * 0.12);
      f.box(-6, 15.6, 15, 5, 0.6, 4, '#7d2520').rohr(-6, 17.4, 14, 2, 0.35, '#33383f', 'z', 2, 14).box(-6, 6.6, 15, 3.6, 0.35, 3.6, '#7d2520');
      haus(9, 15, 16, 9, 5.6, '#a5604a', '#4c4f55');
      f.rohr(20.5, 7, 17, 1.2, 14, '#8f4a3a', 'y', 0.85, 10);
      f.koerper(new THREE.ConeGeometry(7, 5.5, 9), -25, 2.7, 17, '#3a3d43').koerper(new THREE.ConeGeometry(4.4, 3.2, 8), -17, 1.6, 10.5, '#2d3035');
      f.box(-1, 0, 8, 6, 6.4, 3.4, '#6b4a3a');
    }
    const m = f.netz();
    m.position.set(b.x, b.y, b.z);
    m.rotation.y = -b.w;
    this.gruppe.add(m);
  }
  /** Steht an dieser Stelle etwas im Weg? */
  bebaut(x, z) {
    for (const b of this.betriebe) {
      const dx = x - b.x, dz = z - b.z, c = Math.cos(b.w), s = Math.sin(b.w), u = dx * c + dz * s, v = -dx * s + dz * c;
      const hinten = { dorf: 32, wald: 13, saege: 20, bruch: 34, zeche: 24 }[b.art];
      const seite = b.art === 'dorf' || b.art === 'bruch' ? 45 : 33;
      if ((Math.abs(u) < 25 && v > -15 && v <= 5) || (Math.abs(u) < seite && v > 5 && v < hinten)) return true;
    }
    return false;
  }
}
