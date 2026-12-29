// Kleiner Baukasten: sammelt eingefärbte Grundkörper in einer einzigen Geometrie.
import * as THREE from 'three';

const farbe = new THREE.Color();
const matrix = new THREE.Matrix4();
const punkt = new THREE.Vector3();

export class Form {
  constructor() { this.p = []; this.c = []; }

  koerper(geo, x, y, z, f, rx = 0, ry = 0, rz = 0) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    matrix.makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z);
    farbe.set(f);
    const a = g.attributes.position;
    for (let i = 0; i < a.count; i++) {
      punkt.fromBufferAttribute(a, i).applyMatrix4(matrix);
      this.p.push(punkt.x, punkt.y, punkt.z);
      this.c.push(farbe.r, farbe.g, farbe.b);
    }
    return this;
  }
  /** Quader, (x, y, z) ist die Mitte der Unterseite. */
  box(x, y, z, sx, sy, sz, f, ry = 0) {
    return this.koerper(new THREE.BoxGeometry(sx, sy, sz), x, y + sy / 2, z, f, 0, ry, 0);
  }
  /** Zylinder längs einer Achse, Mitte bei (x, y, z). */
  rohr(x, y, z, r, l, f, achse = 'y', r2 = r, n = 12) {
    const g = new THREE.CylinderGeometry(r2, r, l, n);
    return this.koerper(g, x, y, z, f, achse === 'z' ? Math.PI / 2 : 0, 0, achse === 'x' ? -Math.PI / 2 : 0);
  }
  /** Satteldach, First längs x. */
  dach(x, y, z, sx, h, sz, f) {
    const a = sx / 2, b = sz / 2;
    const v = [[-a, 0, -b], [a, 0, -b], [a, 0, b], [-a, 0, b], [-a, h, 0], [a, h, 0]];
    const t = [[0, 4, 5], [0, 5, 1], [3, 2, 5], [3, 5, 4], [0, 3, 4], [1, 5, 2], [0, 1, 2], [0, 2, 3]];
    farbe.set(f);
    for (const d of t) for (const i of d) {
      this.p.push(x + v[i][0], y + v[i][1], z + v[i][2]);
      this.c.push(farbe.r, farbe.g, farbe.b);
    }
    return this;
  }
  viereck(a, b, c, d, f) {
    farbe.set(f);
    for (const q of [a, b, c, a, c, d]) { this.p.push(q[0], q[1], q[2]); this.c.push(farbe.r, farbe.g, farbe.b); }
    return this;
  }
  geometrie() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.computeVertexNormals();
    return g;
  }
  netz(schatten = true) {
    const m = new THREE.Mesh(this.geometrie(), stoff);
    m.castShadow = schatten; m.receiveShadow = true;
    return m;
  }
}
export const stoff = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });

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
