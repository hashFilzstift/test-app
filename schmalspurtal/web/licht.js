// Tageslauf: Sonne, Mond, Dämmerung, Laternen und Scheinwerfer.
import * as THREE from 'three';
import { uni, LAMPEN } from './stoffe.js';
import { klemme, weich, misch } from './form.js';
import { U } from './ursprung.js';

const SONNE = [[-0.06, '#ff7a3a'], [0.08, '#ff9a55'], [0.22, '#ffc78a'], [0.45, '#ffe9c8'], [1, '#fff1da']].map(([h, f]) => [h, new THREE.Color(f)]);
const GRAU = new THREE.Color('#dfe5ec');
const HOEHE = 0.34; // Neigung der Sonnenbahn
export class Tageslauf {
  constructor(spiel) { this.sp = spiel; this.uhr = 9; this.hoeheAlt = 9; this.lampen = []; this.glanz = new Glanz(spiel.szene); }
  /** Minute des Tags; mit „Immer Tag“ bleibt die Sonne am Vormittag stehen. */
  aktuell(dt, minute) {
    const m = this.sp.immerTag ? 9.6 * 60 : ((minute % 1440) + 1440) % 1440, w = (m - 360) / 900 * Math.PI, tag = m > 300 && m < 1320 ? w : m >= 1320 ? misch(Math.PI * 1.067, Math.PI * 1.5, (m - 1320) / 240) : misch(-Math.PI * 0.5, -0.209, (m + 180 - 0) / 480); // 6 bis 21 Uhr über dem Horizont
    const s = uni.sonne.value; s.set(Math.cos(tag) * 0.92, Math.sin(tag), HOEHE + Math.abs(Math.cos(tag)) * 0.12).normalize();
    const h = s.y, hell = weich(-0.17, 0.13, h), nacht = 1 - weich(-0.1, 0.1, h);
    uni.tag.value = hell; uni.nacht.value = nacht; uni.abend.value = weich(-0.2, 0.02, h) * weich(0.42, 0.06, h); uni.hell.value = misch(0.05, 1, hell);
    uni.fensterAn.value = m > 1320 || m < 300 ? 0.16 : m < 480 ? 0.45 : 0.72;
    this.uhr += dt;
    if (this.uhr > 1.2) { // Schatten in kleinen Schritten, sonst flimmern sie dauernd
      this.uhr = 0; const L = this.sp.himmel.licht, mond = h < -0.03, d = uni.licht.value;
      if (mond) d.set(-0.45, 0.68, 0.4).normalize(); else d.set(s.x, Math.max(0.13, s.y), s.z).normalize();
      L.position.copy(d); const f = uni.lichtFarbe.value;
      if (mond) { f.set('#8fb0ff'); L.color.copy(f); L.intensity = 1.05 * weich(-0.04, -0.22, h); }
      else { let i = 1; while (i < SONNE.length - 1 && h > SONNE[i][0]) i++; f.copy(SONNE[i - 1][1]).lerp(SONNE[i][1], klemme((h - SONNE[i - 1][0]) / (SONNE[i][0] - SONNE[i - 1][0]), 0, 1)); L.color.copy(f); L.intensity = 4.1 * weich(-0.03, 0.2, h); } const wo = uni.wolken.value; L.intensity *= 1 - 0.86 * wo; L.color.lerp(GRAU, wo * 0.7); f.copy(L.color);
      uni.lichtStark.value = L.intensity / 4.1;
      this.sp.renderer.toneMappingExposure = misch(2.1, 0.92, hell) + uni.abend.value * 0.45; this.sp.szene.environmentIntensity = misch(3.2, 0.92, hell) * (1 + 0.25 * wo);
      const tief = Math.max(h, -0.4); // tiefer ändert sich der Himmel kaum noch
      if (Math.abs(tief - this.hoeheAlt) > 0.035 || this.hoeheAlt === 9) { this.hoeheAlt = tief; this.sp.himmel.umgebung(this.sp.renderer, this.sp.szene); }
    }
    this.lampenWaehlen(dt, nacht);
  }
  /** Die nächsten Laternen und Scheinwerfer leuchten wirklich auf ihre Umgebung. */
  lampenWaehlen(dt, nacht) {
    const sp = this.sp, k = sp.kam, W = sp.welt, zahl = sp.lampenZahl ?? 14; this.glanz.netz.visible = nacht > 0.02;
    if (nacht <= 0.02) { uni.lampen.value = 0; return; }
    this.takt = (this.takt ?? 9) + dt;
    if (this.takt > 0.4) {
      this.takt = 0; const x = k.x, z = k.z, l = [];
      for (const p of W.haeuser.lampen(x, z, 260)) l.push(p); for (const p of sp.gleisbild.lampen(x, z, 260)) l.push(p);
      this.alle = l; this.nahe = l.map(p => [(p.x - x) ** 2 + (p.z - z) ** 2, p]).sort((a, b) => a[0] - b[0]).slice(0, zahl).map(q => q[1]);
    }
    const P = uni.lampeOrt.value, R = uni.lampeRichtung.value; let n = 0;
    const scheinen = [];
    // Scheinwerfer an der Zugspitze, Schlusslichter hinten
    const spitzen = []; for (const q of sp.leitung?.zuege ?? []) { if (!(q.weit < 900)) continue; for (const [s, r] of [[q.s - 0.4, 1], [q.s - q.lang + 0.4, -1]]) { const p = q.bei(s, []), o = new THREE.Vector3(p[0] - U.x + p[3] * r * 0.5, p[1] + 1.5, p[2] - U.z + p[4] * r * 0.5); if (r > 0) scheinen.push([o, new THREE.Vector3(p[3], -0.07, p[4]).normalize()]); for (const v of [-0.85, 0.85]) spitzen.push([o.x - p[4] * v * (q.schmal ? 0.8 : 1), o.y, o.z + p[3] * v * (q.schmal ? 0.8 : 1), ...(r > 0 ? [1, 0.88, 0.64, 0.75] : [1, 0.1, 0.05, 0.35])]); } }
    for (const [o, d] of scheinen.slice(0, 4)) if (n < zahl) { P[n].set(o.x, o.y, o.z, 46); R[n++].set(d.x, d.y, d.z, 2.6); }
    for (const p of this.nahe ?? []) { if (n >= zahl) break; P[n].set(p.x - U.x, p.y, p.z - U.z, 13); R[n++].set(0, 0, 0, 1); }
    uni.lampen.value = n;
    this.glanz.setzen([...(this.alle ?? []).map(p => [p.x - U.x, p.y, p.z - U.z, 1, 0.72, 0.4, 0.75]), ...spitzen, ...(sp.signale?.sichtbar ?? []).map(([x, y, z, c]) => [x, y, z, c.r, c.g, c.b, 0.5])], nacht);
  }
}
/** Weicher Lichthof um jede Lampe. */
class Glanz {
  constructor(szene) {
    const N = this.N = 420, g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.ort = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); this.farbe = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3); g.setAttribute('ort', this.ort); g.setAttribute('farbe', this.farbe);
    this.netz = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { nacht: uni.nacht },
      vertexShader: 'attribute vec4 ort; attribute vec3 farbe; varying vec2 vU; varying vec3 vF; void main() { vU = position.xy; vF = farbe; vec4 m = viewMatrix * vec4(ort.xyz, 1.0); m.xyz += normalize(-m.xyz) * 0.5; m.xy += position.xy * (ort.w + min(1.6, -m.z * 0.004)); gl_Position = projectionMatrix * m; }',
      fragmentShader: 'uniform float nacht; varying vec2 vU; varying vec3 vF; void main() { float d = length(vU); if (d > 1.0) discard; float a = pow(1.0 - d, 2.6) * 0.55 + pow(1.0 - d, 9.0) * 0.8; gl_FragColor = vec4(vF * a * nacht, 1.0); }' }));
    this.netz.frustumCulled = false; this.netz.renderOrder = 5; szene.add(this.netz); g.instanceCount = 0;
  }
  setzen(l) { const n = Math.min(this.N, l.length); for (let i = 0; i < n; i++) { const p = l[i]; this.ort.setXYZW(i, p[0], p[1], p[2], p[6]); this.farbe.setXYZ(i, p[3], p[4], p[5]); } this.netz.geometry.instanceCount = n; this.ort.needsUpdate = this.farbe.needsUpdate = true; }
}
