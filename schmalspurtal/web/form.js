// Kleiner Baukasten: sammelt Grundkörper mit Farbe und Oberfläche in einer einzigen Geometrie.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { ART, stoff } from './stoffe.js';

const farbe = new THREE.Color(), matrix = new THREE.Matrix4(), normalen = new THREE.Matrix3(), punkt = new THREE.Vector3(), eu = new THREE.Euler();

/** Legt gleiche Ecken zusammen; der Grafikchip berechnet sie dann nur einmal. */
export function zusammen(g) {
  const A = Object.values(g.attributes), n = A[0].count, w = A.reduce((s, a) => s + a.itemSize, 0), K = new Int32Array(n * w); let o = 0;
  for (const a of A) { const z = a.itemSize, q = a.array; for (let i = 0; i < n; i++) for (let k = 0; k < z; k++) K[i * w + o + k] = Math.round(q[i * z + k] * 8192); o += z; }
  let m = 4; while (m < n * 2) m *= 2;
  const T = new Int32Array(m).fill(-1), I = new (n > 65535 ? Uint32Array : Uint16Array)(n), von = []; let zahl = 0;
  for (let i = 0; i < n; i++) {
    let h = 17; for (let k = 0; k < w; k++) h = Math.imul(h ^ K[i * w + k], 0x5bd1e995) ^ (h >>> 13);
    h = (h ^ (h >>> 15)) & (m - 1);
    for (;;) { const j = T[h]; if (j < 0) { T[h] = zahl; I[i] = zahl++; von.push(i); break; } const q = von[j]; let gleich = true; for (let k = 0; k < w; k++) if (K[q * w + k] !== K[i * w + k]) { gleich = false; break; } if (gleich) { I[i] = j; break; } h = (h + 1) & (m - 1); }
  }
  for (const [name, a] of Object.entries(g.attributes)) { const z = a.itemSize, N = new Float32Array(zahl * z); for (let i = 0; i < zahl; i++) for (let k = 0; k < z; k++) N[i * z + k] = a.array[von[i] * z + k]; g.setAttribute(name, new THREE.BufferAttribute(N, z)); }
  g.setIndex(new THREE.BufferAttribute(I, 1));
  return g;
}

export class Form {
  /** Für weit entfernte Fassungen: ohne Nieten und Leitungen, mit weniger Kanten. */
  static fein = true;
  constructor(art = 'glatt') { this.p = []; this.n = []; this.c = []; this.a = []; this.art = ART[art]; }
  /** Oberfläche für alles Folgende; mit livree = true kommt die Farbe später vom Fahrzeug. */
  mit(art, livree = false) { this.art = ART[art] + (livree ? 50 : 0); return this; }

  koerper(geo, x, y, z, f, rx = 0, ry = 0, rz = 0) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    matrix.makeRotationFromEuler(eu.set(rx, ry, rz)).setPosition(x, y, z);
    normalen.getNormalMatrix(matrix);
    farbe.set(f);
    const a = g.attributes.position, b = g.attributes.normal;
    for (let i = 0; i < a.count; i++) {
      punkt.fromBufferAttribute(a, i).applyMatrix4(matrix); this.p.push(punkt.x, punkt.y, punkt.z);
      punkt.fromBufferAttribute(b, i).applyMatrix3(normalen).normalize(); this.n.push(punkt.x, punkt.y, punkt.z);
      this.c.push(farbe.r, farbe.g, farbe.b); this.a.push(this.art);
    }
    return this;
  }
  /** Fügt eine fertige Form gedreht (um y) und verschoben ein. */
  form(t, x, y, z, ry = 0) {
    const c = Math.cos(ry), s = Math.sin(ry);
    for (let i = 0; i < t.p.length; i += 3) {
      this.p.push(x + t.p[i] * c + t.p[i + 2] * s, y + t.p[i + 1], z - t.p[i] * s + t.p[i + 2] * c);
      this.n.push(t.n[i] * c + t.n[i + 2] * s, t.n[i + 1], -t.n[i] * s + t.n[i + 2] * c);
    }
    for (const v of t.c) this.c.push(v);
    for (const v of t.a) this.a.push(v);
    return this;
  }
  /** Quader, (x, y, z) ist die Mitte der Unterseite. */
  box(x, y, z, sx, sy, sz, f, ry = 0) { return this.koerper(new THREE.BoxGeometry(sx, sy, sz), x, y + sy / 2, z, f, 0, ry, 0); }
  /** Quader mit gerundeten Kanten. */
  rund(x, y, z, sx, sy, sz, f, r = 0.05, ry = 0) { if (!Form.fein) return this.box(x, y, z, sx, sy, sz, f, ry); return this.koerper(new RoundedBoxGeometry(sx, sy, sz, 1, Math.min(r, sx / 2.01, sy / 2.01, sz / 2.01)), x, y + sy / 2, z, f, 0, ry, 0); }
  /** Zylinder längs einer Achse, Mitte bei (x, y, z). */
  rohr(x, y, z, r, l, f, achse = 'y', r2 = r, n = 16) {
    if (!Form.fein) { if (r < 0.05) return this; n = Math.max(5, Math.ceil(n * 0.45)); }
    return this.koerper(new THREE.CylinderGeometry(r2, r, l, n), x, y, z, f, achse === 'z' ? Math.PI / 2 : 0, 0, achse === 'x' ? -Math.PI / 2 : 0);
  }
  /** Drehkörper um y aus Punkten [r, y]. */
  dreh(x, y, z, profil, f, n = 20, rx = 0, rz = 0) { if (!Form.fein) n = Math.ceil(n * 0.4); return this.koerper(new THREE.LatheGeometry(profil.map(q => new THREE.Vector2(q[0], q[1])), n), x, y, z, f, rx, 0, rz); }
  /** Gebogene Leitung durch Punkte. */
  leitung(punkte, r, f, n = 6, teile = 0) {
    if (!Form.fein) return this;
    const k = new THREE.CatmullRomCurve3(punkte.map(q => new THREE.Vector3(...q)), false, 'catmullrom', 0.15);
    return this.koerper(new THREE.TubeGeometry(k, teile || punkte.length * 4, r, n), 0, 0, 0, f);
  }
  /** Reihe von Nieten zwischen zwei Punkten. */
  nieten(a, b, zahl, f, r = 0.024) {
    if (!Form.fein) return this;
    for (let i = 0; i < zahl; i++) { const t = zahl > 1 ? i / (zahl - 1) : 0; this.koerper(new THREE.OctahedronGeometry(r, 1), a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, f); }
    return this;
  }
  /** Platte aus einem Umriss mit Löchern in der xy-Ebene, Dicke längs z. */
  platte(umriss, loecher, dicke, x, y, z, f, ry = 0) {
    const s = new THREE.Shape(umriss.map(q => new THREE.Vector2(...q)));
    for (const l of loecher) s.holes.push(new THREE.Path(l.map(q => new THREE.Vector2(...q))));
    const g = new THREE.ExtrudeGeometry(s, { depth: dicke, bevelEnabled: false }); g.translate(0, 0, -dicke / 2);
    return this.koerper(g, x, y, z, f, 0, ry, 0);
  }
  viereck(a, b, c, d, f) {
    farbe.set(f);
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    let x = u[1] * v[2] - u[2] * v[1], y = u[2] * v[0] - u[0] * v[2], z = u[0] * v[1] - u[1] * v[0];
    const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l;
    for (const q of [a, b, c, a, c, d]) { this.p.push(q[0], q[1], q[2]); this.n.push(x, y, z); this.c.push(farbe.r, farbe.g, farbe.b); this.a.push(this.art); }
    return this;
  }
  geometrie() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('art', new THREE.Float32BufferAttribute(this.a, 1));
    return zusammen(g);
  }
  netz(schatten = true) {
    const m = new THREE.Mesh(this.geometrie(), stoff);
    m.castShadow = schatten; m.receiveShadow = true;
    return m;
  }
}

export function zufall(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const klemme = (v, a, b) => Math.max(a, Math.min(b, v));
export const weich = (a, b, v) => { const t = klemme((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const misch = (a, b, t) => a + (b - a) * t;

/** Sichtkegel der Kamera: sortiert vorab aus, was sicher nicht im Bild ist. */
export class Blick {
  constructor() { this.p = new THREE.Vector3(1e9, 0, 0); this.f = new THREE.Vector3(); this.nr = 0; }
  /** Liefert true, wenn sich der Blick spürbar geändert hat. */
  neu(k) {
    const f = new THREE.Vector3(0, 0, -1).transformDirection(k.matrixWorld), e = k.projectionMatrixInverse; let t = 0;
    for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const q = new THREE.Vector3(x, y, 0.5).applyMatrix4(e); t = Math.max(t, Math.hypot(q.x, q.y) / -q.z); }
    if (k.position.distanceToSquared(this.p) < 9 && f.dot(this.f) > 0.9985 && t < this.t * 1.03) return false;
    this.p.copy(k.position); this.f.copy(f); this.t = t; this.nr++;
    return true;
  }
  sieht(x, y, z, r) {
    const f = this.f, a = x - this.p.x, b = y - this.p.y, c = z - this.p.z, v = a * f.x + b * f.y + c * f.z;
    return Math.sqrt(Math.max(0, a * a + b * b + c * c - v * v)) < v * (this.t + 0.07) + r * 1.4;
  }
}
