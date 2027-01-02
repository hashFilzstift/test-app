// Zeigt die Landschaft in Kacheln um die Kamera: Gelände, Wasser, Pflanzen und Häuser.
import * as THREE from 'three';
import { klemme, weich, misch } from './form.js';
import { stoffGelaende } from './stoffe.js';
import { Natur } from './natur.js';
import { Wasser } from './wasser.js';
import { Haeuser } from './haeuser.js';
import { U } from './ursprung.js';
import { Erde, ZELLE, KANTE, FELD, DECKE } from './erde.js';

export { ZELLE, FELD };

const M = KANTE + 3, STUFEN = 6; // Gitter je Kachel mit Rand, Kachelgrößen 100 bis 3200
const schluessel = (l, i, j) => (l * 100003 + i) * 200003 + j;

// Alle Kacheln teilen sich ein Dreiecksnetz; der äußerste Ring hängt als Schürze nach unten und verdeckt Fugen.
const dreiecke = new THREE.BufferAttribute(new Uint16Array((M - 1) * (M - 1) * 6), 1);
for (let j = 0, q = 0; j < M - 1; j++) for (let i = 0; i < M - 1; i++) { const k = j * M + i; for (const v of [k, k + M, k + 1, k + 1, k + M, k + M + 1]) dreiecke.array[q++] = v; }
const artNull = new THREE.BufferAttribute(new Float32Array(M * M), 1);

export class Welt {
  constructor(land, szene) {
    this.land = land; this.erde = new Erde(land);
    this.gruppe = new THREE.Group(); szene.add(this.gruppe);
    this.felder = new Map(); this.kacheln = new Map(); this.vorrat = []; this.auftraege = new Map(); this.bildNr = 0; this.sichtweite = 4200; this.gleise = null; this.gleisbild = null; this.strassen = null;
    this.c = new THREE.Color(); this.d = new THREE.Color();
    this.wasser = new Wasser(this.gruppe, this);
    this.natur = new Natur(this.gruppe, this);
    this.haeuser = new Haeuser(this.gruppe, this);
  }

  // ---------- Höhen ----------
  /** Genaue Höhen eines Felds von 100 x 100, mit Rand; entsteht beim ersten Zugriff. */
  feld(i, j) {
    const k = schluessel(0, i, j); let f = this.felder.get(k);
    if (!f) { f = { i, j, basis: new Float32Array(M * M), hoehen: new Float32Array(M * M), naehe: new Float32Array(M * M), weg: new Float32Array(M * M), platz: new Float32Array(M * M) }; this.grundFeld(f); this.gleisFeld(f); this.felder.set(k, f); }
    f.alt = this.bildNr;
    return f;
  }
  grundFeld(f) { for (let b = 0, k = 0; b < M; b++) for (let a = 0; a < M; a++, k++) f.basis[k] = this.erde.grund((f.i * KANTE + a - 1) * ZELLE, (f.j * KANTE + b - 1) * ZELLE); }
  gleisFeld(f) { this.anGleise(f.basis, f.hoehen, f.naehe, f.i * FELD - ZELLE, f.j * FELD - ZELLE, ZELLE); this.anStrassen(f.hoehen, f.naehe, f.weg, f.i * FELD - ZELLE, f.j * FELD - ZELLE, ZELLE); this.anBauten(f.hoehen, f.naehe, f.weg, f.platz, f.i * FELD - ZELLE, f.j * FELD - ZELLE, ZELLE); }
  /** Passt Höhen an Gleise an: Dämme und Einschnitte mit Böschung; auf Brücken und in Tunneln bleibt der Boden, wie er ist, außer eine Brücke läge im Boden. */
  anGleise(basis, aus, naehe, x0, z0, s) {
    naehe.fill(99); aus.set(basis); const G = this.gleise; if (!G) return;
    const R = Math.max(26, s * 1.7), innen = Math.max(3.4, s * 0.75), x1 = x0 + s * (M - 1), z1 = z0 + s * (M - 1), sink = s > ZELLE ? 0.75 + s * 0.05 : 0.66, schritt = Math.max(24, s * 3), r = Math.min(R, 26 + s) / s; let ziel = null;
    for (const i of G.im(x0 - R, z0 - R, x1 + R, z1 + R)) {
      const e = G.kanten[G.wem[i]]; if (e.tunnel || s > 20 && e.kl > 1) continue; if (e.bruecke && this.strassen?.unten((G.X[i] + G.X[i + 1]) / 2, (G.Z[i] + G.Z[i + 1]) / 2, 10 + Math.hypot(G.X[i + 1] - G.X[i], G.Z[i + 1] - G.Z[i]) / 2) !== null && this.strassen) continue; const ax = G.X[i], az = G.Z[i]; if (e.bruecke && this.erde.grund((ax + G.X[i + 1]) / 2, (az + G.Z[i + 1]) / 2) < (G.Y[i] + G.Y[i + 1]) / 2 - 1.1) continue; const dx = G.X[i + 1] - ax, dz = G.Z[i + 1] - az, l = Math.hypot(dx, dz), n = Math.max(1, Math.ceil(l / schritt)), ay = G.Y[i], dy = G.Y[i + 1] - ay; ziel ??= new Float32Array(M * M);
      for (let q = 0; q < n; q++) { // Abstand zu Teilstrecken statt zu Punkten, sonst wird der Schotterrand wellig
        const ta = q / n, tb = (q + 1) / n, px = ax + dx * ta, pz = az + dz * ta, ex = dx / n, ez = dz / n, ee = ex * ex + ez * ez || 1, fx = (px - x0) / s, fz = (pz - z0) / s, gx = fx + ex / s, gz = fz + ez / s;
        const a0 = Math.max(0, Math.ceil(Math.min(fx, gx) - r)), a1 = Math.min(M - 1, Math.floor(Math.max(fx, gx) + r)), b0 = Math.max(0, Math.ceil(Math.min(fz, gz) - r)), b1 = Math.min(M - 1, Math.floor(Math.max(fz, gz) + r));
        for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) { const k = b * M + a, wx = x0 + a * s - px, wz = z0 + b * s - pz, t = klemme((wx * ex + wz * ez) / ee, 0, 1), d = (wx - ex * t) ** 2 + (wz - ez * t) ** 2; if (d < naehe[k] * naehe[k]) { naehe[k] = Math.sqrt(d); ziel[k] = ay + dy * (ta + (tb - ta) * t) - sink; } }
      }
    }
    if (!ziel) return;
    for (let k = 0; k < aus.length; k++) { const d = naehe[k]; if (d > R) continue; const h = basis[k], z = ziel[k], b = innen + Math.max(2.5, s * 0.8, Math.abs(h - z) * 1.7); if (d < b) aus[k] = misch(z, h, weich(innen, b, d)); }
  }
  /** Unter Bahnsteigen und Hallen liegt Schotter statt Wiese, um Bahnhofsgebäude ein befestigter Platz. platz bekommt dessen Anteil. */
  anBauten(aus, naehe, weg, platz, x0, z0, s) {
    platz.fill(0); const B = this.gleisbild, G = this.gleise; if (!B || s > 16) return; const g = s * (M - 1);
    for (const b of B.umkreis(x0 + g / 2, z0 + g / 2, g * 0.71 + 34)) {
      if (b.art === 4) continue; const haus = b.art === 2 || b.art === 3, R = haus ? Math.min(30, 8 + b.r * 0.3) : b.art === 5 ? 3 : 9, r = b.r + R, a0 = Math.max(0, Math.ceil((b.x - r - x0) / s)), a1 = Math.min(M - 1, Math.floor((b.x + r - x0) / s)), b0 = Math.max(0, Math.ceil((b.z - r - z0) / s)), b1 = Math.min(M - 1, Math.floor((b.z + r - z0) / s));
      for (let j = b0; j <= b1; j++) for (let i = a0; i <= a1; i++) {
        const k = j * M + i, x = x0 + i * s, z = z0 + j * s, d = B.abstandZu(b, x, z); if (d > R || weg[k] < 0.5) continue; if (haus) { if (naehe[k] > 5) platz[k] = Math.max(platz[k], weich(R, R * 0.7, d)); continue; }
        if (d < 1.2 + s * 0.3 || b.art === 5) { if (naehe[k] > 3) { const y = (G?.naechstes(x, z, 30)?.y ?? b.y) - 0.66; if (aus[k] > y || d <= 0) aus[k] = Math.min(aus[k], y); naehe[k] = 3; } } else if (naehe[k] > 3.3 && naehe[k] < 9) naehe[k] = 3.3 + Math.max(0, d - 5);
      }
    }
  }
  /** Legt das Gelände flach unter die Straßen; am Gleis behält der Bahndamm Vorrang. weg bekommt den Abstand zum Straßenrand. */
  anStrassen(aus, naehe, weg, x0, z0, s) {
    weg.fill(99); const S = this.strassen; if (!S || s > 12) return; const R = 14 + s, x1 = x0 + s * (M - 1), z1 = z0 + s * (M - 1), sink = 0.1 + s * 0.035, schritt = Math.max(16, s * 3), vor = s * 0.75 + 0.5, r = (R + 7) / s; let ziel = null, unten = null;
    // Straßen und dazu die Straßenbahngleise auf eigenem Bahnkörper
    const T = this.tram, teile = [...S.im(x0 - R - 7, z0 - R - 7, x1 + R + 7, z1 + R + 7)]; if (T) for (const q of T.im(x0 - R, z0 - R, x1 + R, z1 + R)) { const [e, j] = q; if (!e.tunnel && !e.bahn && !(e.drin[j] && e.drin[j + 1])) teile.push(q); }
    for (const i of teile) {
      const e = typeof i === 'number' ? null : i[0], j = e ? i[1] : i, w = e ? -1 : S.wem[i]; if (!e && S.tunnel(w)) continue; const X = e ? e.X : S.X, Z_ = e ? e.Z : S.Z, ax = X[j], az = Z_[j], dx = X[j + 1] - ax, dz = Z_[j + 1] - az, l = Math.hypot(dx, dz); if (Math.max(ax, ax + dx) < x0 - R - 7 || Math.min(ax, ax + dx) > x1 + R + 7 || Math.max(az, az + dz) < z0 - R - 7 || Math.min(az, az + dz) > z1 + R + 7) continue; const auf = e ? e.bruecke : S.bruecke(w), n = Math.max(1, Math.ceil(l / schritt)), hb = e ? 1.35 : S.hb[w]; ziel ??= new Float32Array(M * M); let ya = e ? T.hoehe(e, j, 0, ax, az) : S.hoehe(i);
      for (let q = 0; q < n; q++) {
        const ta = q / n, tb = (q + 1) / n, px = ax + dx * ta, pz = az + dz * ta, ex = dx / n, ez = dz / n, ee = ex * ex + ez * ez || 1, yb = e ? T.hoehe(e, j, tb, ax + dx * tb, az + dz * tb) : S.auf(i, tb, ax + dx * tb, az + dz * tb), y0 = ya; ya = yb; if (auf && this.erde.grund(px + ex / 2, pz + ez / 2) < (y0 + yb) / 2 - 1.2) continue; const hohl = s < 6 && S.unten(px + ex / 2, pz + ez / 2, 9 + Math.sqrt(ee) / 2) !== null; if (hohl) unten ??= new Uint8Array(M * M); const fx = (px - x0) / s, fz = (pz - z0) / s, gx = fx + ex / s, gz = fz + ez / s;
        const a0 = Math.max(0, Math.ceil(Math.min(fx, gx) - r)), a1 = Math.min(M - 1, Math.floor(Math.max(fx, gx) + r)), b0 = Math.max(0, Math.ceil(Math.min(fz, gz) - r)), b1 = Math.min(M - 1, Math.floor(Math.max(fz, gz) + r));
        for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) { const k = b * M + a, wx = x0 + a * s - px, wz = z0 + b * s - pz, t = klemme((wx * ex + wz * ez) / ee, 0, 1), d = Math.sqrt((wx - ex * t) ** 2 + (wz - ez * t) ** 2) - hb; if (d < weg[k]) { weg[k] = d; ziel[k] = y0 + (yb - y0) * t - sink; if (unten) unten[k] = hohl && Math.abs(t - 0.5) < 0.5 ? 1 : 0; } }
      }
    }
    if (!ziel) return;
    for (let k = 0; k < aus.length; k++) { const d = weg[k]; if (d > R) continue; const h = aus[k], z = ziel[k]; if (unten?.[k] && h > z && naehe[k] < 5) { aus[k] = misch(z, h, weich(1.2 + s * 0.35, 1.8 + s * 0.8, d)); continue; } const innen = vor + 1.6, b = innen + Math.max(1.5, s * 0.8, Math.abs(h - z) * 1.5); if (d < b) aus[k] = misch(h, misch(z, h, weich(innen, b, d)), weich(2.4, 5, naehe[k])); }
  }
  hoehe(x, z, natur = false) {
    const fx = x / ZELLE, fz = z / ZELLE, i = Math.floor(fx), j = Math.floor(fz), a = Math.floor(i / KANTE), b = Math.floor(j / KANTE), f = this.feld(a, b), h = natur ? f.basis : f.hoehen;
    const k = (j - b * KANTE + 1) * M + i - a * KANTE + 1, u = fx - i, v = fz - j, h00 = h[k], h10 = h[k + 1], h01 = h[k + M], h11 = h[k + M + 1];
    return u + v < 1 ? h00 + (h10 - h00) * u + (h01 - h00) * v : h11 + (h01 - h11) * (1 - u) + (h10 - h11) * (1 - v);
  }
  /** Schnelle Höhe, ohne dafür ein Feld zu laden. */
  ungefaehr(x, z) { return this.felder.has(schluessel(0, Math.floor(x / FELD), Math.floor(z / FELD))) ? this.hoehe(x, z) : this.erde.grund(x, z); }
  /** Boden oder Wasseroberfläche, was höher liegt. */
  oben(x, z) { return Math.max(this.ungefaehr(x, z), this.erde.wasserHoehe(x, z) ?? -1e9); }
  strahl(o, d) {
    let t = 0, vor = 0; const H = (x, z) => Math.max(this.ungefaehr(x, z), this.erde.wasserHoehe(x, z) ?? -1e9);
    for (let i = 0; i < 700; i++) {
      const y = o.y + d.y * t, g = H(o.x + d.x * t, o.z + d.z * t);
      if (y <= g) {
        let a = vor, b = t;
        for (let k = 0; k < 14; k++) { const m = (a + b) / 2; if (o.y + d.y * m <= H(o.x + d.x * m, o.z + d.z * m)) b = m; else a = m; }
        return new THREE.Vector3(o.x + d.x * b, o.y + d.y * b, o.z + d.z * b);
      }
      vor = t; t += Math.max(0.6, (y - g) * 0.5);
      if (t > 6000) break;
    }
    return null;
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
    this.fuellen(t); this.stellen(t); t.netz.visible = false; this.gruppe.add(t.netz);
    this.kacheln.set(schluessel(l + 1, i, j), t);
    return t;
  }
  stellen(t) { t.netz.matrix.makeTranslation(t.x0 - U.x, 0, t.z0 - U.z); t.netz.updateMatrixWorld(true); }
  /** Der Nullpunkt der Darstellung ist gewandert. */
  verschieben() { for (const t of this.kacheln.values()) this.stellen(t); this.natur.ort.x = this.natur.grasOrt.x = 1e9; this.haeuser.nr = -1; this.wasser.verschieben(); this.gleisbild?.verschieben(); this.strassenbild?.verschieben(); this.trambild?.verschieben(); }
  fuellen(t) {
    const s = ZELLE * 2 ** t.l, x0 = t.x0 - s, z0 = t.z0 - s; let H, NA, PL;
    let WE; if (t.l === 0) { const f = this.feld(t.i, t.j); H = f.hoehen; NA = f.naehe; WE = f.weg; PL = f.platz; } else { PL = this.pl ??= new Float32Array(M * M); WE = this.we ??= new Float32Array(M * M);
      const B = this.b ??= new Float32Array(M * M); H = this.h ??= new Float32Array(M * M); NA = this.n ??= new Float32Array(M * M);
      for (let b = 0, k = 0; b < M; b++) for (let a = 0; a < M; a++, k++) B[k] = this.erde.grund(x0 + a * s, z0 + b * s);
      this.anGleise(B, H, NA, x0, z0, s); this.anStrassen(H, NA, WE, x0, z0, s); this.anBauten(H, NA, WE, PL, x0, z0, s);
    }
    const A = t.netz.geometry.attributes, P = A.position.array, Q = A.normal.array, C = A.color.array, G = A.gewicht.array; let lo = 1e9, hi = -1e9;
    for (let b = 0, k = 0; b < M; b++) for (let a = 0; a < M; a++, k++) {
      const ia = klemme(a, 1, M - 2), ib = klemme(b, 1, M - 2), q = ib * M + ia, x = x0 + ia * s, z = z0 + ib * s, h = H[q], rand = q !== k;
      P[k * 3] = x - t.x0; P[k * 3 + 1] = rand ? h - s * 1.6 - 1 : h; P[k * 3 + 2] = z - t.z0;
      if (rand && !(a === 0 || b === 0 || a === M - 1 || b === M - 1)) continue;
      const sx = H[q + 1] - H[q - 1], sz = H[q + M] - H[q - M], l = 1 / Math.sqrt(sx * sx + 4 * s * s + sz * sz);
      Q[k * 3] = -sx * l; Q[k * 3 + 1] = 2 * s * l; Q[k * 3 + 2] = -sz * l;
      if (h < lo) lo = h; if (h > hi) hi = h;
      this.faerben(C, G, k, x, z, h, Math.sqrt(sx * sx + sz * sz) / (2 * s), NA[q], t.l, WE[q], PL[q]);
    }
    for (const n of ['position', 'normal', 'color', 'gewicht']) A[n].needsUpdate = true;
    t.alt = false;
    const k = t.netz.geometry.boundingSphere; k.center.set(t.g / 2, (lo + hi) / 2, t.g / 2); k.radius = Math.hypot(t.g * 0.7072, (hi - lo) / 2 + 2);
  }
  faerben(C, G, k, x, z, h, steil, n, stufe, strasse = 99, platz = 0) {
    const c = this.c, d = this.d, E = this.erde, r = E.rausch(x / 26 + 7, z / 26 + 3), f = E.rausch(x / 7, z / 7), was = E.decke(x, z), hoch = weich(420, 800, h), ufer = E.trocken(x, z);
    c.setRGB(...(r > 0.66 ? TON.trocken : TON.wiese)); c.lerp(d.setRGB(...TON.hell), weich(0.35, 0.66, r) * 0.8).lerp(d.setRGB(...TON.satt), f * 0.4);
    let erde = 0, sand = weich(2.2, 0.2, ufer) * 0.8, schotter = 0;
    if (was === DECKE.feld && ufer > 6) { // Äcker; oben im Erzgebirge eher Wiesen
      const dreh = E.rausch(x / 3000 + 3, z / 3000) * 1.6, cs = Math.cos(dreh), sn = Math.sin(dreh), u = x * cs + z * sn, v = z * cs - x * sn, a = Math.floor(u / 210), b = Math.floor(v / 120 + E.wurf(a, 0, 5) * 0.8), q = E.wurf(a, b, 6), ru = u / 210 - a, rv = v / 120 + E.wurf(a, 0, 5) * 0.8 - b;
      if (q < 0.72 - hoch * 0.6 && ru > 0.012 && ru < 0.988 && rv > 0.02 && rv < 0.98) { const streif = 0.9 + 0.1 * Math.sin(v * (q * 0.8 + 0.6)); c.lerp(d.setRGB(...ACKER[Math.floor(q / 0.72 * 6.99)]).multiplyScalar(streif), 0.85 * weich(6, 9, ufer)); }
      else c.lerp(d.setRGB(...TON.feucht), hoch * 0.3);
    } else if (was === DECKE.ort) c.lerp(d.setRGB(...TON.garten), 0.35 + f * 0.25);
    else if (was === DECKE.werk) { c.lerp(d.setRGB(...TON.beton), 0.75); schotter = 0.35 + f * 0.2; }
    else if (was === DECKE.gleisfeld) { c.lerp(d.setRGB(...TON.beton), 0.45); schotter = 0.5 + f * 0.3; erde = 0.25; }
    else if (was === DECKE.tagebau) { c.lerp(d.setRGB(...TON.sand), 0.9); sand = Math.max(sand, 0.55 + f * 0.4); erde = 0.3; }
    else if (was === DECKE.heide) c.lerp(d.setRGB(...TON.heide), 0.55 + f * 0.25);
    else if (was === DECKE.wald) { c.lerp(d.setRGB(...TON.wald), stufe > 2 ? 0.85 : stufe > 1 ? 0.55 : 0.2); erde = stufe < 2 ? 0.3 : 0; }
    if (platz > 0) { c.lerp(d.setRGB(...TON.beton), platz * 0.9); schotter = Math.max(schotter, platz * 0.3); erde *= 1 - platz; }
    if (ufer < 6) c.lerp(d.setRGB(...TON.feucht), weich(6, 0, ufer) * 0.6);
    if (ufer < 0 && stufe > 1) c.lerp(d.setRGB(...TON.wasser), weich(0, -1.5, ufer)); // weit weg liegt das Wasser manchmal knapp unter der groben Kachel
    C[k * 3] = c.r; C[k * 3 + 1] = c.g; C[k * 3 + 2] = c.b;
    G[k * 4] = Math.max(weich(9, 3.5, n) * 0.45, weich(1.6, 0.2, ufer) * 0.5, erde, weich(3.2, 0.6, strasse) * 0.55); G[k * 4 + 1] = weich(0.62, 1.0, steil); G[k * 4 + 2] = sand; G[k * 4 + 3] = Math.max(weich(7.6, 2.2, n) * 0.92, schotter);
  }

  /** Wählt die Kacheln für die Kamera aus und lädt höchstens `budget` Millisekunden lang nach. */
  aktuell(kamera, sicht, budget = 4) {
    this.bodenHoehe = this.erde.raster(kamera.position.x, kamera.position.z); const p = kamera.position, nr = ++this.bildNr, wunsch = this.auftraege; wunsch.clear();
    for (const t of this.kacheln.values()) t.soll = false;
    const fern = (l, i, j) => { const g = FELD * 2 ** l, dx = Math.max(i * g - p.x, 0, p.x - (i + 1) * g), dz = Math.max(j * g - p.z, 0, p.z - (j + 1) * g), dy = Math.max(0, p.y - this.bodenHoehe - 40); return Math.sqrt(dx * dx + dz * dz + dy * dy); };
    const da = (l, i, j) => { const k = schluessel(l + 1, i, j), t = this.kacheln.get(k); if (t) { t.zuletzt = nr; if (t.alt) wunsch.set(k, { d: fern(l, i, j) + 5, t }); return t; } wunsch.set(k, { d: fern(l, i, j) - l * 400, l, i, j }); return null; };
    const besuche = (l, i, j) => {
      const t = da(l, i, j); if (!t) return;
      if (l && fern(l, i, j) < FELD * 2 ** l * 1.05) { let alle = true; for (let q = 0; q < 4; q++) if (!da(l - 1, i * 2 + (q & 1), j * 2 + (q >> 1))) alle = false; if (alle) { for (let q = 0; q < 4; q++) besuche(l - 1, i * 2 + (q & 1), j * 2 + (q >> 1)); return; } }
      t.soll = true;
    };
    const W = FELD * 2 ** (STUFEN - 1), WEIT = this.sichtweite;
    for (let j = Math.floor((p.z - WEIT) / W); j <= Math.floor((p.z + WEIT) / W); j++) for (let i = Math.floor((p.x - WEIT) / W); i <= Math.floor((p.x + WEIT) / W); i++) if (fern(STUFEN - 1, i, j) < WEIT) besuche(STUFEN - 1, i, j);
    for (const t of this.kacheln.values()) { t.netz.visible = t.soll; if (t.soll) t.netz.material = stoffGelaende; }
    // Pflanzen brauchen genaue Höhen in ihrem Umkreis
    const R = this.natur.weite;
    for (let j = Math.floor((p.z - R) / FELD); j <= Math.floor((p.z + R) / FELD); j++) for (let i = Math.floor((p.x - R) / FELD); i <= Math.floor((p.x + R) / FELD); i++) {
      const d = Math.hypot((i + 0.5) * FELD - p.x, (j + 0.5) * FELD - p.z); if (d > R) continue;
      const f = this.felder.get(schluessel(0, i, j)); if (f?.pflanzen) f.alt = nr; else wunsch.set('f' + i + '/' + j, { d: d + 60, feld: [i, j] });
    }
    const ende = performance.now() + budget, l = [...wunsch.values()].sort((a, b) => a.d - b.d);
    this.offen = l.length;
    for (const a of l) {
      if (a.feld) { const f = this.feld(...a.feld); this.haeuser.saeen(f); this.natur.saeen(f); } else if (a.t) this.fuellen(a.t); else this.kachelNeu(a.l, a.i, a.j);
      this.offen--;
      if (performance.now() > ende) break;
    }
    if (this.gleisbild) this.offen += this.haeuser.ferne(p, budget > 1000 ? budget : Math.max(0.6, ende - performance.now()));
    if (nr % 40 === 0) this.aufraeumen(nr, p);
  }
  /** Lädt alles, was gerade zu sehen wäre, in einem Rutsch (Start und Sprünge auf der Karte). */
  vollLaden(kamera, sicht) { for (let i = 0; i < 12; i++) { this.aktuell(kamera, sicht, 1e6); if (!this.offen && i > 5) break; } }
  /** Gelände, Pflanzen und Häuser an neuen Gleisen neu aufbauen. */
  neuAn(kanten) { const G = this.gleise, F = new Set(), H = this.haeuser; for (const id of kanten) { const e = G.kanten[id]; for (let i = e.von; i <= e.bis; i++) for (const dx of [-30, 0, 30]) for (const dz of [-30, 0, 30]) F.add(Math.floor((G.X[i] + dx) / FELD) + '/' + Math.floor((G.Z[i] + dz) / FELD)); }
    for (const q of F) { const [i, j] = q.split('/').map(Number), k = schluessel(0, i, j), f = this.felder.get(k); if (f) { this.natur.weg(f); H.weg(f); this.felder.delete(k); } const S = (i + 5000) * 16384 + j + 5000, g = H.fern?.get(S); if (g) { H.weg(g); H.fern.delete(S); } for (const t of this.kacheln.values()) if (t.x0 <= (i + 1) * FELD && t.x1 >= i * FELD && t.z0 <= (j + 1) * FELD && t.z1 >= j * FELD) t.alt = true; }
    this.natur.ort.x = this.natur.grasOrt.x = 1e9; H.nr = -1; if (H.fernOrt) H.fernOrt.x = 1e9; }
  aufraeumen(nr, p) {
    for (const [k, t] of this.kacheln) if (nr - t.zuletzt > 240 && this.kacheln.size > 120) { this.kacheln.delete(k); this.gruppe.remove(t.netz); if (this.vorrat.length < 40) this.vorrat.push(t); else t.netz.geometry.dispose(); }
    for (const [k, f] of this.felder) if (nr - f.alt > 300 && Math.hypot((f.i + 0.5) * FELD - p.x, (f.j + 0.5) * FELD - p.z) > this.natur.weite + 260) { this.natur.weg(f); this.haeuser.weg(f); this.felder.delete(k); }
  }

  // ---------- Auskünfte für die Pflanzen ----------
  stelle(x, z) { const i = Math.round(x / ZELLE), j = Math.round(z / ZELLE), a = Math.floor(i / KANTE), b = Math.floor(j / KANTE); this.sf = this.feld(a, b); return (j - b * KANTE + 1) * M + i - a * KANTE + 1; }
  naeheBei(x, z) { const k = this.stelle(x, z); return this.sf.naehe[k]; }
  bewachsen(x, z) {
    const k = this.stelle(x, z), f = this.sf;
    if (f.naehe[k] < 3.8 || f.platz[k] > 0.3 || f.weg[k] < 1.6 || Math.hypot(f.hoehen[k + 1] - f.hoehen[k - 1], f.hoehen[k + M] - f.hoehen[k - M]) > 2 * ZELLE * 0.6 || this.erde.trocken(x, z) < 1.5) return false;
    const d = this.erde.decke(x, z); return d !== DECKE.werk && d !== DECKE.gleisfeld && d !== DECKE.tagebau;
  }
  wiese(x, z) { return this.erde.rausch(x / 14 + 31, z / 14) > 0.5; }
  grasFarbe(x, z, C, o) { const c = this.gc ??= new Float32Array(3), g = this.gg ??= new Float32Array(4); this.faerben(c, g, 0, x, z, this.hoehe(x, z), 0, 99, 0); for (let i = 0; i < 3; i++) C[o + i] = c[i] * 1.6; }
}
const lin = s => { const c = new THREE.Color(s); return [c.r, c.g, c.b]; };
const TON = { trocken: lin('#949650'), wiese: lin('#6b843c'), hell: lin('#83964a'), satt: lin('#5a7a38'), feucht: lin('#5f8f45'), wald: lin('#34502a'), garten: lin('#8f9a6a'), beton: lin('#a3a198'), sand: lin('#c2a778'), heide: lin('#8a7a62'), wasser: lin('#3f5f6a') };
const ACKER = ['#b8a04c', '#c9b25a', '#8a6a42', '#a3a548', '#7fa03e', '#6f963a', '#d0bb55'].map(lin);
