// Rauch und Dampf als weiche, durchsichtige Schwaden.
import * as THREE from 'three';
import { LUFT, uni } from './stoffe.js';

const ZAHL = 260;
export class Rauch {
  constructor(szene) {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.ort = new THREE.InstancedBufferAttribute(new Float32Array(ZAHL * 4), 4); this.wert = new THREE.InstancedBufferAttribute(new Float32Array(ZAHL * 4), 4);
    g.setAttribute('ort', this.ort); g.setAttribute('wert', this.wert); g.instanceCount = ZAHL;
    const z = 128, d = new Uint8Array(z * z * 4);
    const h = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); }, r = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (h(i, j) * (1 - a) + h(i + 1, j) * a) * (1 - b) + (h(i, j + 1) * (1 - a) + h(i + 1, j + 1) * a) * b; };
    for (let y = 0; y < z; y++) for (let x = 0; x < z; x++) {
      const u = x / z * 2 - 1, v = y / z * 2 - 1, n = r(x / 14, y / 14) * 0.5 + r(x / 7, y / 7) * 0.3 + r(x / 3.5, y / 3.5) * 0.2, l = Math.max(0, 1 - Math.hypot(u, v) * (0.82 + n * 0.62)), k = (y * z + x) * 4;
      d[k] = d[k + 1] = d[k + 2] = Math.min(255, (0.55 + n * 0.45 + v * 0.16) * 255); d[k + 3] = Math.min(255, Math.pow(l, 1.15) * 1.5 * 255);
    }
    const t = new THREE.DataTexture(d, z, z); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
    this.netz = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { ...uni, bild: { value: t } },
      vertexShader: 'attribute vec4 ort, wert; varying vec2 vUv; varying vec3 vWelt; varying vec2 vW; void main() { vUv = position.xy * 0.5 + 0.5; vW = wert.yz; float c = cos(wert.x), s = sin(wert.x); vec2 q = mat2(c, s, -s, c) * position.xy * ort.w; vec4 m = viewMatrix * vec4(ort.xyz, 1.0); m.xy += q; vWelt = ort.xyz; gl_Position = projectionMatrix * m; }',
      fragmentShader: `uniform sampler2D bild; varying vec2 vUv; varying vec3 vWelt; varying vec2 vW; ${LUFT}
void main() { vec4 t = texture2D(bild, vUv); float a = t.a * vW.x; if (a < 0.004) discard; vec3 c = mix(vec3(0.95, 0.94, 0.91), vec3(0.16, 0.155, 0.15), vW.y) * (0.45 + t.r * 0.62) * mix(0.07, 1.0, tag) * mix(vec3(1.0), vec3(1.0, 0.72, 0.6), abend * 0.6); gl_FragColor = vec4(dunstMischen(c, vWelt - cameraPosition), a);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`,
    }));
    this.netz.frustumCulled = false; this.netz.renderOrder = 6; szene.add(this.netz);
    this.teil = Array.from({ length: ZAHL }, () => ({ t: 9, ende: 1 })); this.nr = 0;
  }
  /** p Ort, v Geschwindigkeit, o: gr(öße), dunkel 0..1, dicht 0..1, ende (s) */
  puff(p, v, o) { Object.assign(this.teil[this.nr++ % ZAHL], { t: 0, x: p.x, y: p.y, z: p.z, vx: v.x + (Math.random() - 0.5) * 0.5, vy: v.y, vz: v.z + (Math.random() - 0.5) * 0.5, w: Math.random() * 6.3, dw: (Math.random() - 0.5) * 0.9, gr: 0.4, wachs: 1.3, dunkel: 0, dicht: 0.5, ende: 3, ...o }); }
  aktuell(dt) {
    const A = this.ort.array, B = this.wert.array;
    this.teil.forEach((p, i) => {
      p.t += dt; const k = i * 4;
      if (p.t >= p.ende) { A[k + 3] = 0; B[k + 1] = 0; return; }
      const b = Math.exp(-dt * 1.1); p.vx = p.vx * b + 0.7 * (1 - b); p.vz = p.vz * b + 0.25 * (1 - b); p.vy = p.vy * b + 0.9 * (1 - b);
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.w += p.dw * dt;
      const q = p.t / p.ende;
      A[k] = p.x; A[k + 1] = p.y; A[k + 2] = p.z; A[k + 3] = p.gr + p.wachs * Math.sqrt(p.t);
      B[k] = p.w; B[k + 1] = p.dicht * Math.min(1, p.t * 9) * Math.pow(1 - q, 1.4); B[k + 2] = p.dunkel * (1 - q * 0.6);
    });
    this.ort.needsUpdate = this.wert.needsUpdate = true;
  }
}
