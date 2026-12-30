// Lädt die endlose Welt in Kacheln um die Kamera: Gelände, Wasser, Pflanzen und Orte.
import * as THREE from 'three';
import { Form, klemme, weich, misch } from './form.js';
import { stoffGelaende, stoffGelaendeLoch, stoff, vertreten, uni } from './stoffe.js';
import { betriebBauen, bahnhofBauen, lagerhausBauen, laternenVon } from './bauten.js';
import { stationsschild } from './schilder.js';
import { Natur } from './natur.js';
import { Wasser } from './wasser.js';
import { Erde, ZELLE, KANTE, FELD } from './erde.js';

export { ZELLE, FELD };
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
  halt: { name: 'Eigener Bahnhof', gibt: {}, nimmt: [] },
};
const M = KANTE + 3, STUFEN = 5, WEIT = 2300; // Gitter je Kachel mit Rand, Kachelgrößen 100 bis 1600
const schluessel = (l, i, j) => (l * 100003 + i) * 200003 + j;

// Alle Kacheln teilen sich ein Dreiecksnetz; der äußerste Ring hängt als Schürze nach unten und verdeckt Fugen.
const dreiecke = new THREE.BufferAttribute(new Uint16Array((M - 1) * (M - 1) * 6), 1);
for (let j = 0, q = 0; j < M - 1; j++) for (let i = 0; i < M - 1; i++) { const k = j * M + i; for (const v of [k, k + M, k + 1, k + 1, k + M, k + M + 1]) dreiecke.array[q++] = v; }
const artNull = new THREE.BufferAttribute(new Float32Array(M * M), 1);

export class Welt {
  constructor(seed, szene, tal) {
    this.seed = seed; this.erde = new Erde(seed, tal);
    this.gruppe = new THREE.Group(); szene.add(this.gruppe);
    this.betriebe = this.erde.start.map(b => this.benennen(b));
    this.felder = new Map(); this.kacheln = new Map(); this.vorrat = []; this.auftraege = new Map(); this.bilder = new Map(); this.bildNr = 0; this.netz = null;
    this.wasser = new Wasser(this.gruppe, this);
    this.natur = new Natur(this.gruppe, this);
    this.c = new THREE.Color(); this.d = new THREE.Color();
    for (let i = 0; i < 4; i++) vorlage({ art: 'dorf', x: 0, z: 0, nr: i }); // vorab, sonst ruckelt es beim ersten neuen Dorf
  }
  benennen(b) { b.name = b.art === 'dorf' || b.art === 'halt' ? b.ort : BETRIEBE[b.art].name + ' ' + b.ort; return b; }

  // ---------- Höhen ----------
  /** Genaue Höhen eines Felds von 100 x 100, mit Rand; entsteht beim ersten Zugriff. */
  feld(i, j) {
    const k = schluessel(0, i, j); let f = this.felder.get(k);
    if (!f) { f = { i, j, basis: new Float32Array(M * M), hoehen: new Float32Array(M * M), naehe: new Float32Array(M * M) }; this.grundFeld(f); this.gleisFeld(f); this.felder.set(k, f); }
    f.alt = this.bildNr;
    return f;
  }
  grundFeld(f) { for (let b = 0, k = 0; b < M; b++) for (let a = 0; a < M; a++, k++) f.basis[k] = this.erde.grund((f.i * KANTE + a - 1) * ZELLE, (f.j * KANTE + b - 1) * ZELLE); }
  gleisFeld(f) { this.anGleise(f.basis, f.hoehen, f.naehe, f.i * FELD - ZELLE, f.j * FELD - ZELLE, ZELLE); }
  /** Passt Höhen an Gleise an: In Einschnitten und auf Dämmen liegt der Boden knapp unter dem Gleis, im Tunnel und unter Brücken bleibt er. */
  anGleise(basis, aus, naehe, x0, z0, s) {
    naehe.fill(99); aus.set(basis);
    if (!this.netz) return;
    const innen = Math.max(4.6, s * 0.8), aussen = Math.max(12, s * 1.7), x1 = x0 + s * (M - 1), z1 = z0 + s * (M - 1), sink = s > ZELLE ? 0.75 + s * 0.05 : 0.38; let ziel = null;
    for (const e of this.netz.kanten.values()) {
      if (e.box.x1 < x0 - aussen || e.box.x0 > x1 + aussen || e.box.z1 < z0 - aussen || e.box.z0 > z1 + aussen) continue;
      ziel ??= new Float32Array(M * M);
      for (const p of e.punkte) {
        if (p.bruecke) continue;
        const a0 = Math.max(0, Math.ceil((p.x - aussen - x0) / s)), a1 = Math.min(M - 1, Math.floor((p.x + aussen - x0) / s)), b0 = Math.max(0, Math.ceil((p.z - aussen - z0) / s)), b1 = Math.min(M - 1, Math.floor((p.z + aussen - z0) / s));
        for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) { const k = b * M + a, dx = x0 + a * s - p.x, dz = z0 + b * s - p.z, d = Math.sqrt(dx * dx + dz * dz); if (d < naehe[k]) { naehe[k] = d; ziel[k] = p.tunnel ? NaN : p.y - sink; } }
      }
    }
    if (!ziel) return;
    for (let k = 0; k < aus.length; k++) { if (naehe[k] > aussen) continue; if (ziel[k] !== ziel[k]) naehe[k] = 99; else aus[k] = misch(ziel[k], basis[k], weich(innen, aussen, naehe[k])); }
  }
  hoehe(x, z, natur = false) {
    const fx = x / ZELLE, fz = z / ZELLE, i = Math.floor(fx), j = Math.floor(fz), a = Math.floor(i / KANTE), b = Math.floor(j / KANTE), f = this.feld(a, b), h = natur ? f.basis : f.hoehen;
    const k = (j - b * KANTE + 1) * M + i - a * KANTE + 1, u = fx - i, v = fz - j, h00 = h[k], h10 = h[k + 1], h01 = h[k + M], h11 = h[k + M + 1];
    return u + v < 1 ? h00 + (h10 - h00) * u + (h01 - h00) * v : h11 + (h01 - h11) * (1 - u) + (h10 - h11) * (1 - v);
  }
  /** Schnelle Höhe, ohne dafür ein Feld zu laden. */
  ungefaehr(x, z) { return this.felder.has(schluessel(0, Math.floor(x / FELD), Math.floor(z / FELD))) ? this.hoehe(x, z) : this.erde.grund(x, z); }
  strahl(o, d) {
    let t = 0, vor = 0; const H = (x, z) => Math.max(0, this.ungefaehr(x, z));
    for (let i = 0; i < 700; i++) {
      const y = o.y + d.y * t, g = H(o.x + d.x * t, o.z + d.z * t);
      if (y <= g) {
        let a = vor, b = t;
        for (let k = 0; k < 14; k++) { const m = (a + b) / 2; if (o.y + d.y * m <= H(o.x + d.x * m, o.z + d.z * m)) b = m; else a = m; }
        return new THREE.Vector3(o.x + d.x * b, o.y + d.y * b, o.z + d.z * b);
      }
      vor = t; t += Math.max(0.6, (y - g) * 0.4);
      if (t > 2400) break;
    }
    return null;
  }
  /** Nach dem Bau oder Abriss von Gleisen: Höhen im Bereich neu berechnen. */
  anpassen(_, box, neuerGrund = false) {
    const R = 14;
    for (const f of this.felder.values()) {
      if ((f.i + 1) * FELD < box.x0 - R || f.i * FELD > box.x1 + R || (f.j + 1) * FELD < box.z0 - R || f.j * FELD > box.z1 + R) continue;
      if (neuerGrund) this.grundFeld(f);
      this.gleisFeld(f); if (f.pflanzen) { if (neuerGrund) this.natur.saeen(f); else this.natur.stellen(f); }
    }
    for (const t of this.kacheln.values()) {
      if (t.x1 < box.x0 - R || t.x0 > box.x1 + R || t.z1 < box.z0 - R || t.z0 > box.z1 + R) continue;
      if (t.l === 0 && t.netz.visible) this.fuellen(t); else t.alt = true;
    }
    this.natur.ort.x = this.natur.grasOrt.x = 1e9; this.wasser.schmutz = true;
  }

  // ---------- Kacheln ----------
  kachelNeu(l, i, j) {
    const g = FELD * 2 ** l, t = this.vorrat.pop() ?? (() => {
      const a = n => new THREE.BufferAttribute(new Float32Array(M * M * n), n), geo = new THREE.BufferGeometry();
      for (const [n, w] of [['position', a(3)], ['normal', a(3)], ['color', a(3)], ['gewicht', a(4)], ['art', artNull]]) geo.setAttribute(n, w);
      geo.setIndex(dreiecke); geo.boundingSphere = new THREE.Sphere();
      const netz = new THREE.Mesh(geo, stoffGelaende); netz.receiveShadow = true; netz.matrixAutoUpdate = false; netz.renderOrder = 0.5; // nach Bäumen und Häusern: Verdeckter Boden kostet dann nichts
      return { netz };
    })();
    Object.assign(t, { l, i, j, x0: i * g, z0: j * g, x1: (i + 1) * g, z1: (j + 1) * g, g, alt: false, zuletzt: this.bildNr });
    this.fuellen(t); t.netz.visible = false; this.gruppe.add(t.netz);
    this.kacheln.set(schluessel(l + 1, i, j), t);
    return t;
  }
  fuellen(t) {
    const s = ZELLE * 2 ** t.l, x0 = t.x0 - s, z0 = t.z0 - s; let H, NA;
    if (t.l === 0) { const f = this.feld(t.i, t.j); H = f.hoehen; NA = f.naehe; } else {
      const B = this.b ??= new Float32Array(M * M); H = this.h ??= new Float32Array(M * M); NA = this.n ??= new Float32Array(M * M);
      for (let b = 0, k = 0; b < M; b++) for (let a = 0; a < M; a++, k++) B[k] = this.erde.grund(x0 + a * s, z0 + b * s);
      this.anGleise(B, H, NA, x0, z0, s);
    }
    const A = t.netz.geometry.attributes, P = A.position.array, Q = A.normal.array, C = A.color.array, G = A.gewicht.array; let lo = 1e9, hi = -1e9;
    for (let b = 0, k = 0; b < M; b++) for (let a = 0; a < M; a++, k++) {
      const ia = klemme(a, 1, M - 2), ib = klemme(b, 1, M - 2), q = ib * M + ia, x = x0 + ia * s, z = z0 + ib * s, h = H[q], rand = q !== k;
      P[k * 3] = x; P[k * 3 + 1] = rand ? h - s * 1.6 - 1 : h; P[k * 3 + 2] = z;
      if (rand && !(a === 0 || b === 0 || a === M - 1 || b === M - 1)) continue;
      const sx = H[q + 1] - H[q - 1], sz = H[q + M] - H[q - M], l = 1 / Math.sqrt(sx * sx + 4 * s * s + sz * sz);
      Q[k * 3] = -sx * l; Q[k * 3 + 1] = 2 * s * l; Q[k * 3 + 2] = -sz * l;
      if (h < lo) lo = h; if (h > hi) hi = h;
      this.faerben(C, G, k, x, z, h, Math.sqrt(sx * sx + sz * sz) / (2 * s), NA[q], t.l);
    }
    for (const n of ['position', 'normal', 'color', 'gewicht']) A[n].needsUpdate = true;
    t.nass = lo < 0; t.alt = false;
    const k = t.netz.geometry.boundingSphere; k.center.set((t.x0 + t.x1) / 2, (lo + hi) / 2, (t.z0 + t.z1) / 2); k.radius = Math.hypot(t.g * 0.7072, (hi - lo) / 2 + 2);
  }
  faerben(C, G, k, x, z, h, steil, n, stufe) {
    const c = this.c, d = this.d, E = this.erde, r = E.rausch(x / 26 + 7, z / 26 + 3), f = E.rausch(x / 7, z / 7), aus = E.regionen(x, z), w = E.w, see = w[4] * aus, berg = w[3] * aus, eben = w[0] * aus;
    c.setRGB(...(r > 0.66 ? TON.trocken : TON.wiese)); c.lerp(d.setRGB(...TON.hell), weich(0.35, 0.66, r) * 0.8).lerp(d.setRGB(...TON.satt), f * 0.4);
    if (see > 0) c.lerp(d.setRGB(...TON.feucht), see * 0.45);
    if (eben > 0.35 && h > 1.6) { // Äcker in der Ebene
      const u = x * 0.93 + z * 0.37, v = z * 0.93 - x * 0.37, a = Math.floor(u / 46), b = Math.floor(v / 30 + E.wurf(a, 0, 5) * 0.8), q = E.wurf(a, b, 6), ru = u / 46 - a, rv = v / 30 + E.wurf(a, 0, 5) * 0.8 - b;
      if (q < 0.5 && ru > 0.05 && ru < 0.95 && rv > 0.07 && rv < 0.93) { const streif = 0.9 + 0.1 * Math.sin(v * (q * 1.6 + 1.1)); c.lerp(d.setRGB(...ACKER[Math.floor(q * 10)]).multiplyScalar(streif), weich(0.35, 0.6, eben) * 0.85); }
    }
    if (h > 26) c.lerp(d.setRGB(...TON.alm), weich(26, 46, h));
    if (stufe > 1) { const W = E.wald(x, z) * weich(66, 56, h) * weich(1.5, 2.2, h); if (W > 0) c.lerp(d.setRGB(...TON.wald), W * (stufe > 2 ? 0.8 : 0.45)); }
    const schnee = weich(62, 74, h + (f - 0.5) * 8) * weich(1.25, 0.7, steil); if (schnee > 0) c.lerp(d.setRGB(1.7, 1.75, 1.85), schnee);
    C[k * 3] = c.r; C[k * 3 + 1] = c.g; C[k * 3 + 2] = c.b;
    G[k * 4] = Math.max(weich(8.5, 4, n) * 0.75, weich(2.6, 1.2, h) * 0.5) * (1 - schnee);
    G[k * 4 + 1] = Math.max(weich(0.5, 0.85, steil), weich(38, 58, h) * 0.55 * (0.4 + berg * 0.6)) * (1 - schnee);
    G[k * 4 + 2] = weich(1.5, 0.45, h); G[k * 4 + 3] = weich(3.6, 1.6, n) * 0.55;
  }

  /** Wählt die Kacheln für die Kamera aus und lädt höchstens `budget` Millisekunden lang nach. */
  aktuell(kamera, sicht, budget = 4) {
    const p = kamera.position, nr = ++this.bildNr, wunsch = this.auftraege; wunsch.clear();
    for (const t of this.kacheln.values()) t.soll = false;
    const fern = (l, i, j) => { const g = FELD * 2 ** l, dx = Math.max(i * g - p.x, 0, p.x - (i + 1) * g), dz = Math.max(j * g - p.z, 0, p.z - (j + 1) * g), dy = Math.max(0, p.y - 60); return Math.sqrt(dx * dx + dz * dz + dy * dy); };
    const da = (l, i, j) => { const k = schluessel(l + 1, i, j), t = this.kacheln.get(k); if (t) { t.zuletzt = nr; if (t.alt) wunsch.set(k, { d: fern(l, i, j) + 5, t }); return t; } wunsch.set(k, { d: fern(l, i, j) - l * 400, l, i, j }); return null; };
    const besuche = (l, i, j) => {
      const t = da(l, i, j); if (!t) return;
      if (l && fern(l, i, j) < FELD * 2 ** l * 1.05) { let alle = true; for (let q = 0; q < 4; q++) if (!da(l - 1, i * 2 + (q & 1), j * 2 + (q >> 1))) alle = false; if (alle) { for (let q = 0; q < 4; q++) besuche(l - 1, i * 2 + (q & 1), j * 2 + (q >> 1)); return; } }
      t.soll = true;
    };
    const W = FELD * 2 ** (STUFEN - 1);
    for (let j = Math.floor((p.z - WEIT) / W); j <= Math.floor((p.z + WEIT) / W); j++) for (let i = Math.floor((p.x - WEIT) / W); i <= Math.floor((p.x + WEIT) / W); i++) if (fern(STUFEN - 1, i, j) < WEIT) besuche(STUFEN - 1, i, j);
    this.nass = false;
    const L = uni.loch.value;
    for (const t of this.kacheln.values()) { t.netz.visible = t.soll; if (t.soll) t.netz.material = L.some(o => o.x > t.x0 - 9 && o.x < t.x1 + 9 && o.z > t.z0 - 9 && o.z < t.z1 + 9) ? stoffGelaendeLoch : stoffGelaende; if (t.soll && t.nass && !this.nass && sicht.intersectsSphere(t.netz.geometry.boundingSphere)) this.nass = true; }
    // Pflanzen brauchen genaue Höhen in ihrem Umkreis
    const R = this.natur.weite;
    for (let j = Math.floor((p.z - R) / FELD); j <= Math.floor((p.z + R) / FELD); j++) for (let i = Math.floor((p.x - R) / FELD); i <= Math.floor((p.x + R) / FELD); i++) {
      const d = Math.hypot((i + 0.5) * FELD - p.x, (j + 0.5) * FELD - p.z); if (d > R) continue;
      const f = this.felder.get(schluessel(0, i, j)); if (f?.pflanzen) f.alt = nr; else wunsch.set('f' + i + '/' + j, { d: d + 60, feld: [i, j] });
    }
    const ende = performance.now() + budget, l = [...wunsch.values()].sort((a, b) => a.d - b.d);
    this.offen = l.length;
    for (const a of l) {
      if (a.feld) this.natur.saeen(this.feld(...a.feld)); else if (a.t) this.fuellen(a.t); else this.kachelNeu(a.l, a.i, a.j);
      this.offen--;
      if (performance.now() > ende) break;
    }
    if (nr % 40 === 0) this.aufraeumen(nr, p);
    if (nr % 10 === 1) this.orteZeigen(p);
    for (const b of this.bilder.values()) { const nah = Math.hypot(b.ort.x - p.x, b.ort.y - p.y, b.ort.z - p.z) < 125; b.fein.visible = nah; b.grob.visible = !nah; }
  }
  /** Lädt alles, was gerade zu sehen wäre, in einem Rutsch (Start und Sprünge auf der Karte). */
  vollLaden(kamera, sicht) { for (let i = 0; i < 12; i++) { this.aktuell(kamera, sicht, 1e6); if (!this.offen && i > 5) break; } this.orteZeigen(kamera.position); }
  aufraeumen(nr, p) {
    for (const [k, t] of this.kacheln) if (nr - t.zuletzt > 240 && this.kacheln.size > 120) { this.kacheln.delete(k); this.gruppe.remove(t.netz); if (this.vorrat.length < 40) this.vorrat.push(t); else t.netz.geometry.dispose(); }
    for (const [k, f] of this.felder) if (nr - f.alt > 300 && Math.hypot((f.i + 0.5) * FELD - p.x, (f.j + 0.5) * FELD - p.z) > this.natur.weite + 260) { this.natur.weg(f); this.felder.delete(k); }
  }

  // ---------- Orte ----------
  /** Baut die Häuser naher Orte auf und entfernt ferne. */
  orteZeigen(p) {
    const nah = [...this.erde.start, ...this.erde.gebieteUm(p.x, p.z, 950), ...this.erde.eigene].filter(b => !b.weg && Math.hypot(b.x - p.x, b.z - p.z) < 950), soll = new Set(nah);
    for (const [b, o] of this.bilder) if (!soll.has(b) && Math.hypot(b.x - p.x, b.z - p.z) > 1050) this.bildWeg(b, o);
    for (const b of nah) if (!this.bilder.has(b)) { this.bildDazu(b); if (!b.start) return; } // einer je Durchgang, damit nichts ruckelt
  }
  bildWeg(b, o = this.bilder.get(b)) { if (!o) return; this.gruppe.remove(...o.alle); for (const m of o.alle) m.isInstancedMesh && m.dispose(); o.schild?.traverse(m => { m.material?.map?.dispose(); m.material?.dispose(); m.geometry?.dispose(); }); this.bilder.delete(b); }
  bildDazu(b) {
    const L = new THREE.Matrix4().makeRotationY(-b.w).setPosition(b.x, b.y, b.z), alle = [], [gf, gg] = vorlage(b);
    const m = new THREE.InstancedMesh(gf, stoff, 1); m.setMatrixAt(0, L); m.receiveShadow = true; m.computeBoundingSphere();
    const e = new THREE.Mesh(gg, stoff); e.castShadow = e.receiveShadow = true; e.applyMatrix4(L);
    alle.push(m, e, vertreten(m, gg));
    const o = new THREE.Group(); o.applyMatrix4(L); o.add(stationsschild(b.ort, b)); alle.push(o);
    if (b.lagerhaus) { const h = lagerhausBauen(b); h.applyMatrix4(L); alle.push(h); }
    this.gruppe.add(...alle); this.bilder.set(b, { ort: b, fein: m, grob: e, schild: o, alle });
  }
  lampenVon(b) { return laternenVon(b).map(([u, y, v]) => ({ ...this.lokal(b, u, v), y: b.y + y })); }
  neuZeigen(b) { this.bildWeg(b); this.bildDazu(b); }
  lokal(b, u, v) { const c = Math.cos(b.w), s = Math.sin(b.w); return { x: b.x + c * u - s * v, z: b.z + s * u + c * v }; }
  zuLokal(b, x, z) { const dx = x - b.x, dz = z - b.z, c = Math.cos(b.w), s = Math.sin(b.w); return [dx * c + dz * s, -dx * s + dz * c]; }

  // ---------- Auskünfte für die Pflanzen ----------
  belegtLokal(b, u, v) {
    const h = (b.laenge ?? 44) / 2, a = Math.abs(u - (b.vs ?? 0)); // Vor den Gleisenden ist frei, damit dort Strecken anschließen
    if (b.eigen) return Math.abs(v) < b.hv - 2 && a < (Math.abs(v) < (b.gleiseZahl - 1) * 2.2 + 1.8 ? h - 1 : h + 1);
    v = this.ohneGleise(b, v);
    const hinten = { dorf: 32, wald: 13, saege: 20, bruch: 34, zeche: 24 }[b.art], seite = b.art === 'dorf' || b.art === 'bruch' ? 45 : 33;
    return (a < (v > -3.8 ? h - 1 : h + 1) && v > -15 && v <= 5) || (Math.abs(u) < 23 && v > -15 && v < -3.8) || (Math.abs(u) < seite && v > 5 && v < hinten);
  }
  /** Zusätzliche Gleise schieben alles dahinter weg; für die Prüfungen wird das herausgerechnet. */
  ohneGleise(b, v) { return v > 5 && b.dz ? Math.max(5, v - b.dz) : v; }
  /** Steht an dieser Stelle etwas im Weg? */
  bebaut(x, z) { return this.erde.orteUm(x, z).some(b => this.belegtLokal(b, ...this.zuLokal(b, x, z))); }
  /** Umkreis der Orte, in dem keine Bäume wachsen. */
  gerodet(x, z) { return this.erde.orteUm(x, z).some(b => { let [u, v] = this.zuLokal(b, x, z); if (!b.eigen) v = this.ohneGleise(b, v); return b.eigen ? Math.abs(u) < b.hu && Math.abs(v) < b.hv : (Math.abs(u) < 50 && v > -13 && v < (b.art === 'wald' ? 15 : 34)) || (Math.abs(u) < 24 && v > -18 && v < 0); }); }
  stelle(x, z) { const i = Math.round(x / ZELLE), j = Math.round(z / ZELLE), a = Math.floor(i / KANTE), b = Math.floor(j / KANTE); this.sf = this.feld(a, b); return (j - b * KANTE + 1) * M + i - a * KANTE + 1; }
  naeheBei(x, z) { const k = this.stelle(x, z); return this.sf.naehe[k]; }
  bewachsen(x, z) {
    const k = this.stelle(x, z), f = this.sf, h = f.hoehen[k];
    if (h < 0.9 || h > 60 || f.naehe[k] < 3.4 || Math.hypot(f.hoehen[k + 1] - f.hoehen[k - 1], f.hoehen[k + M] - f.hoehen[k - M]) > 2 * ZELLE * 0.6) return false;
    return !this.erde.orteUm(x, z).some(b => this.kahl(b, ...this.zuLokal(b, x, z)));
  }
  /** Bahnsteig, Gleise, Straßen und Höfe tragen kein Gras. */
  kahl(b, u, v) {
    if (b.eigen) return Math.abs(u - (b.vs ?? 0)) < b.laenge / 2 && ((v > -b.hv + 12 && v < b.hv - (b.gleiseZahl > 2 ? 11 : 15)) || (u > -13 && u < -3 && v < 0) || (b.lagerhaus && u > 5 && v < 0));
    v = this.ohneGleise(b, v); const h = (b.laenge ?? 44) / 2 + Math.abs(b.vs ?? 0);
    if (v <= 5) return Math.abs(u) < h + 3 && ((v > -7 && Math.abs(u) < h - 1) || v > -4 || (u > -13 && u < -3 && v > -13.3) || (b.lagerhaus && u > 5 && v > -16));
    return b.art === 'dorf' ? Math.abs(u) < 45 && v > 17.6 && v < 21.8 : this.belegtLokal(b, u, v);
  }
  wiese(x, z) { return this.erde.rausch(x / 14 + 31, z / 14) > 0.5; }
  grasFarbe(x, z, C, o) { const c = this.gc ??= new Float32Array(3), g = this.gg ??= new Float32Array(4); this.faerben(c, g, 0, x, z, 10, 0, 99, 0); for (let i = 0; i < 3; i++) C[o + i] = c[i] * 1.6; }

  // ---------- Gelände von Hand formen ----------
  /** Pinselstrich; liefert das bewegte Volumen. art: 'ab', 'auf' oder 'glatt'. */
  pinseln(art, x, z, r, menge) {
    const E = this.erde, i0 = Math.ceil((x - r) / ZELLE), i1 = Math.floor((x + r) / ZELLE), j0 = Math.ceil((z - r) / ZELLE), j1 = Math.floor((z + r) / ZELLE), neu = []; let vol = 0, mittel = 0, n = 0;
    const G = (i, j) => this.hoehe(i * ZELLE, j * ZELLE, true);
    if (art === 'glatt') { for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (Math.hypot(i * ZELLE - x, j * ZELLE - z) < r) { mittel += G(i, j); n++; } mittel /= n || 1; }
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const X = i * ZELLE, Z = j * ZELLE, d = Math.hypot(X - x, Z - z) / r; if (d >= 1 || this.erde.orteUm(X, Z).some(b => { const [u, v] = this.zuLokal(b, X, Z); return Math.abs(u) < b.hu + 3 && Math.abs(v) < b.hv + 3; })) continue;
      const w = (1 - d * d) ** 2, h = G(i, j), a = E.deltaBei(i, j);
      let dh = art === 'glatt' ? ((G(i + 1, j) + G(i - 1, j) + G(i, j + 1) + G(i, j - 1)) / 4 * 0.5 + mittel * 0.5 - h) * Math.min(1, menge * 0.7) * w : (art === 'auf' ? 1 : -1) * menge * w;
      dh = klemme(h + dh, -6, 95) - h; dh = klemme(a + dh, -45, 45) - a;
      if (Math.abs(dh) < 0.002) continue;
      neu.push([i, j, a + dh]); vol += Math.abs(dh) * ZELLE * ZELLE;
    }
    for (const q of neu) E.deltaSetzen(...q);
    // Nur die betroffenen Punkte der Felder neu berechnen
    for (const f of this.felder.values()) { if ((f.i + 1) * FELD < x - r - 6 || f.i * FELD > x + r + 6 || (f.j + 1) * FELD < z - r - 6 || f.j * FELD > z + r + 6) continue; for (const [i, j] of neu) { const a = i - f.i * KANTE + 1, b = j - f.j * KANTE + 1; if (a >= 0 && b >= 0 && a < M && b < M) f.basis[b * M + a] = E.grund(i * ZELLE, j * ZELLE); } }
    if (neu.length) this.anpassen(null, { x0: x - r, x1: x + r, z0: z - r, z1: z + r });
    return vol;
  }
  leeren() { for (const [b, o] of this.bilder) this.bildWeg(b, o); for (const t of [...this.kacheln.values(), ...this.vorrat]) t.netz.geometry.dispose(); this.wasser.netz.dispose(); this.gruppe.traverse(o => { if (o.isInstancedMesh) { o.dispose(); } }); }
}
const lin = s => { const c = new THREE.Color(s); return [c.r, c.g, c.b]; };
const TON = { trocken: lin('#949650'), wiese: lin('#6b843c'), hell: lin('#83964a'), satt: lin('#5a7a38'), feucht: lin('#5f8f45'), alm: lin('#7d8a5c'), wald: lin('#34502a') };
const ACKER = ['#b8a04c', '#c9b25a', '#8a6a42', '#a3a548', '#7fa03e'].map(lin);

// Orte derselben Art teilen sich ihre Geometrie; von den Dörfern gibt es vier Fassungen.
const vorlagen = new Map();
function vorlage(b) {
  const nr = b.nr ?? (b.art === 'dorf' ? Math.abs(Math.round(b.x * 7 + b.z * 3)) % 4 : 0), key = b.eigen ? `eigen${b.gleiseZahl}/${b.laenge}/${b.vs ?? 0}` : `${b.art}${nr}/${b.dz ?? 0}/${b.laenge ?? 44}/${b.vs ?? 0}`;
  if (!vorlagen.has(key)) { const paar = [true, false].map(fein => { Form.fein = fein; return (b.eigen ? bahnhofBauen(b.gleiseZahl, b.laenge, b.vs) : betriebBauen({ art: b.art, id: nr, dz: b.dz, laenge: b.laenge, vs: b.vs }, 4711)).geometrie(); }); Form.fein = true; vorlagen.set(key, paar); }
  return vorlagen.get(key);
}
