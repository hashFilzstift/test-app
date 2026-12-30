// Wasser: echte Spiegelung der Umgebung, Wellen, Tiefe, Fresnel-Effekt und Uferschaum.
// Flüsse sind Bänder mit Gefälle, Seen ebene Flächen.
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { LUFT, uni, ART, vertreter } from './stoffe.js';
import { U } from './ursprung.js';

const RASTER = 1600, WEIT = 4400;
export class Wasser {
  constructor(gruppe, welt) {
    const N = this.N = 241; this.mitte = new THREE.Vector2(1e9, 0); this.schmutz = true;
    this.welt = welt; this.anteil = 0.5; this.hoehe = { value: -1e9 };
    const tiefe = this.tiefe = new THREE.DataTexture(new Float32Array(N * N), N, N, THREE.RedFormat, THREE.FloatType);
    const shader = {
      name: 'Wasser',
      uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, tTiefe: { value: null }, spiegel: { value: 1 }, mitte: { value: this.fenster = new THREE.Vector2() }, ebene: { value: 0 } },
      vertexShader: 'uniform mat4 textureMatrix; varying vec4 vUv4; varying vec3 vWelt; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vWelt = w.xyz; vUv4 = textureMatrix * w; float d = distance(w.xyz, cameraPosition); w.y += max(0.0, d - 250.0) * 0.003; gl_Position = projectionMatrix * viewMatrix * w; }', // weit weg etwas angehoben, weil das Gelände dort gröber ist
      fragmentShader: /* glsl */`
precision highp sampler2DArray;
uniform sampler2D tDiffuse, tTiefe; uniform sampler2DArray tNorm; uniform float zeit, spiegel, ebene; uniform vec2 mitte; uniform vec3 licht, lichtFarbe; uniform float lichtStark; varying vec4 vUv4; varying vec3 vWelt;
${LUFT}
float tiefe(vec2 p) { // bilinear, Fließkommatexturen lassen sich auf dem iPhone nicht filtern
  vec2 g = (p - mitte) / 2.5 + ${(N - 1) / 2}.0; if (g.x < 0.0 || g.y < 0.0 || g.x > ${N - 1}.0 || g.y > ${N - 1}.0) return vWelt.y - 2.5; // außerhalb des Fensters: tief, Land verdeckt es ohnehin
  ivec2 i = ivec2(clamp(floor(g), vec2(0.0), vec2(${N - 2}.0))); vec2 f = clamp(g - vec2(i), 0.0, 1.0);
  return mix(mix(texelFetch(tTiefe, i, 0).r, texelFetch(tTiefe, i + ivec2(1, 0), 0).r, f.x), mix(texelFetch(tTiefe, i + ivec2(0, 1), 0).r, texelFetch(tTiefe, i + ivec2(1, 1), 0).r, f.x), f.y);
}
vec2 welle(vec2 p, float s) { return texture(tNorm, vec3(p, s)).xy * 2.0 - 1.0; }
void main() {
  vec2 p = vWelt.xz; float t = vWelt.y - tiefe(p); if (t < -0.12) discard;
  vec3 weg = vWelt - cameraPosition; float l = length(weg); vec3 v = -weg / l;
  float nah = exp(-l * 0.012);
  vec2 w = welle(p * 0.045 + vec2(zeit * 0.011, zeit * 0.007), ${ART.sand}.0) * 1.1 + welle(p.yx * 0.13 - vec2(zeit * 0.02, -zeit * 0.013), ${ART.sand}.0) * 0.9 + welle(p * 0.41 + vec2(-zeit * 0.03, zeit * 0.035), ${ART.putz}.0) * 0.5 * nah;
  vec3 n = normalize(vec3(w.x * 0.16, 1.0, w.y * 0.16));
  float f = 0.025 + 0.975 * pow(1.0 - max(dot(n, v), 0.0), 5.0);
  vec3 r = reflect(-v, n); r.y = abs(r.y);
  vec3 bild = himmelFarbe(r);
  float eben = spiegel * smoothstep(1.4, 0.35, abs(vWelt.y - ebene)); // gespiegelt wird nur, was auf Höhe der Spiegelebene liegt
  if (eben > 0.01) { vec4 u = vUv4; u.xy += n.xz * u.w * 0.11; bild = mix(bild, texture2DProj(tDiffuse, u).rgb, 0.95 * eben); }
  float lh = tag * 0.94 + 0.06; vec3 grund = lh * mix(vec3(0.075, 0.135, 0.105), vec3(0.012, 0.05, 0.058), smoothstep(0.0, 2.6, t)) * 1.25;
  vec3 c = mix(grund, bild, clamp(f * 1.12 + 0.1, 0.0, 1.0));
  c += lichtFarbe * lichtStark * pow(max(dot(normalize(v + licht), n), 0.0), 520.0) * 9.0;
  float s = texture(tNorm, vec3(p * 0.33 + w * 0.05, ${ART.schotter}.0)).b, saum = smoothstep(0.34, 0.02, t + sin(zeit * 0.9 + p.x * 0.5 + p.y * 0.35) * 0.05) * smoothstep(0.2, 0.62, s + 0.18);
  c = mix(c, vec3(0.82, 0.86, 0.84) * lh, saum * 0.62);
  float a = mix(smoothstep(-0.1, 0.9, t) * 0.55 + 0.36, 1.0, max(f, smoothstep(0.6, 2.2, t)));
  gl_FragColor = vec4(dunstMischen(c, weg), max(a, saum * 0.8));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
    };
    this.netz = new Reflector(new THREE.PlaneGeometry(1, 1), { shader, textureWidth: 512, textureHeight: 512, clipBias: 0.02, multisample: 0 }); // nur die Spiegelebene, selbst nie im Bild
    const m = this.stoff = this.netz.material; Object.assign(m.uniforms, uni); m.uniforms.tTiefe.value = tiefe; m.uniforms.mitte.value = this.fenster; m.transparent = true; m.side = THREE.DoubleSide;
    this.netz.rotation.x = -Math.PI / 2; this.spiegelbild = this.netz.onBeforeRender; this.an = true;
    this.gruppe = new THREE.Group(); gruppe.add(this.gruppe); this.teile = new Map(); this.sammeln();
  }
  /** Verteilt Flüsse und Seen auf große Kacheln; ihre Netze entstehen erst in der Nähe. */
  sammeln() {
    const teil = (x, z) => { const k = Math.floor(x / RASTER) * 1000 + Math.floor(z / RASTER); let t = this.teile.get(k); if (!t) this.teile.set(k, t = { x: (Math.floor(x / RASTER) + 0.5) * RASTER, z: (Math.floor(z / RASTER) + 0.5) * RASTER, fluesse: [], seen: [], netz: null }); return t; };
    for (const f of this.welt.land.fluesse) { let von = 0, t = teil(f.P[0].x, f.P[0].z); for (let i = 1; i < f.P.length; i++) { const q = teil(f.P[i].x, f.P[i].z); if (q !== t || i === f.P.length - 1) { t.fluesse.push([f, von, i]); von = i; t = q; } } }
    for (const s of this.welt.land.seen) teil((s.x0 + s.x1) / 2, (s.z0 + s.z1) / 2).seen.push(s);
  }
  bauen(t) {
    const p = [], I = [];
    for (const [f, von, bis] of t.fluesse) {
      const P = f.P, o = p.length / 3;
      for (let i = von; i <= bis; i++) { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1, q = P[i], h = q.h + 2.2, nx = -(b.z - a.z) / l * h, nz = (b.x - a.x) / l * h; p.push(q.x + nx - t.x, q.y, q.z + nz - t.z, q.x - nx - t.x, q.y, q.z - nz - t.z); if (i < bis) { const k = o + (i - von) * 2; I.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); } }
    }
    for (const s of t.seen) {
      const R = [s.P, ...s.loecher].map((P, nr) => { let F = 0; P.forEach((a, i) => { const b = P[(i + 1) % P.length]; F += a.x * b.z - b.x * a.z; }); const v = (F > 0 ? 1 : -1) * 2.2; return P.map((q, i) => { const a = P[(i + P.length - 1) % P.length], b = P[(i + 1) % P.length], l = Math.hypot(b.x - a.x, b.z - a.z) || 1; return new THREE.Vector2(q.x + (b.z - a.z) / l * v * (nr ? -1 : 1), q.z - (b.x - a.x) / l * v * (nr ? -1 : 1)); }); });
      const o = p.length / 3; for (const r of R) for (const q of r) p.push(q.x - t.x, s.y, q.y - t.z);
      for (const d of THREE.ShapeUtils.triangulateShape(R[0], R.slice(1))) I.push(o + d[0], o + d[1], o + d[2]);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(I); g.computeBoundingSphere();
    t.netz = new THREE.Mesh(g, this.stoff); t.netz.renderOrder = 2; t.netz.matrixAutoUpdate = false; this.stellen(t); this.gruppe.add(t.netz);
  }
  stellen(t) { if (t.netz) { t.netz.matrix.makeTranslation(t.x - U.x, 0, t.z - U.z); t.netz.updateMatrixWorld(true); } }
  verschieben() { for (const t of this.teile.values()) this.stellen(t); this.fenster.set(this.mitte.x - U.x, this.mitte.y - U.z); }
  /** Wählt die sichtbaren Wasserflächen, schiebt das Fenster mit den Wassertiefen mit und zeichnet das Spiegelbild. */
  aktuell(kamera, blick, sicht, voll = false) {
    const c = kamera.position; let gebaut = voll ? -99 : 0; this.nass = false;
    for (const t of this.teile.values()) {
      const nah = Math.max(Math.abs(t.x - c.x), Math.abs(t.z - c.z)) - RASTER / 2 < WEIT;
      if (nah && !t.netz && gebaut < 1) { this.bauen(t); gebaut++; }
      if (t.netz) { t.netz.visible = nah; if (nah && !this.nass) { const k = this.kugel ??= new THREE.Sphere(); k.copy(t.netz.geometry.boundingSphere); k.center.x += t.x; k.center.z += t.z; if (sicht.intersectsSphere(k)) this.nass = true; } if (!nah && Math.hypot(t.x - c.x, t.z - c.z) > WEIT + 2400) { this.gruppe.remove(t.netz); t.netz.geometry.dispose(); t.netz = null; } }
    }
    const f = blick.f, h = Math.hypot(f.x, f.z) || 1, v = Math.min(200, 60 + (c.y - this.welt.bodenHoehe) * 0.6), x = c.x + f.x / h * v, z = c.z + f.z / h * v;
    if (!this.schmutz && Math.hypot(x - this.mitte.x, z - this.mitte.y) < 90) return;
    if (this.schmutz && this.uhr && performance.now() - this.uhr < 120) return;
    this.uhr = performance.now(); this.schmutz = false;
    const N = this.N, H = (N - 1) / 2, i0 = Math.round(x / 2.5) - H, j0 = Math.round(z / 2.5) - H, D = this.tiefe.image.data, W = this.welt;
    this.mitte.set((i0 + H) * 2.5, (j0 + H) * 2.5); this.fenster.set(this.mitte.x - U.x, this.mitte.y - U.z);
    for (let b = Math.floor(j0 / 40); b * 40 < j0 + N; b++) for (let a = Math.floor(i0 / 40); a * 40 < i0 + N; a++) {
      const F = W.feld(a, b).hoehen, von = Math.max(i0, a * 40), bis = Math.min(i0 + N, a * 40 + 40);
      for (let j = Math.max(j0, b * 40); j < Math.min(j0 + N, b * 40 + 40); j++) { const q = (j - b * 40 + 1) * 43 - a * 40 + 1; D.set(F.subarray(q + von, q + bis), (j - j0) * N + von - i0); }
    }
    this.tiefe.needsUpdate = true;
  }
  /** Höhe des Wassers, das dem Blickpunkt am nächsten liegt. */
  ebeneSuchen(ziel, kamera) {
    const E = this.welt.erde, k = Math.round(ziel.x / 25) + '/' + Math.round(ziel.z / 25) + '/' + Math.round(kamera.x / 25); if (k === this.wo) return this.spiegelY; this.wo = k; this.spiegelY = null;
    for (const [mx, mz] of [[ziel.x, ziel.z], [(ziel.x + kamera.x) / 2, (ziel.z + kamera.z) / 2]]) for (const r of [0, 14, 30, 50, 75, 110, 160, 220]) for (let i = 0; i < (r ? 14 : 1); i++) { const y = E.wasserHoehe(mx + Math.cos(i / 14 * 6.283) * r, mz + Math.sin(i / 14 * 6.283) * r); if (y !== null) return this.spiegelY = y; }
    return null;
  }
  spiegeln(renderer, szene, kamera, ziel, echt) {
    const u = this.stoff.uniforms, y = this.an && this.nass ? this.ebeneSuchen(ziel, echt) : null; u.spiegel.value = y === null ? 0 : 1;
    if (y === null || kamera.position.y < y + 0.2) { u.spiegel.value = 0; return; }
    const n = this.netz, S = renderer.shadowMap, neu = S.needsUpdate; u.ebene.value = y; n.position.set(kamera.position.x, y, kamera.position.z); n.updateMatrixWorld(); S.needsUpdate = false; this.gruppe.visible = false;
    for (const v of vertreter) v.spiegeln.an(); this.spiegelbild.call(n, renderer, szene, kamera); for (const v of vertreter) v.spiegeln.aus();
    this.gruppe.visible = true; S.needsUpdate = neu; u.textureMatrix.value.multiply(n.matrixWorld.clone().invert());
  }
  groesse(b, h) { this.netz.getRenderTarget().setSize(Math.max(64, Math.round(b * this.anteil)), Math.max(64, Math.round(h * this.anteil))); }
  stufe(anteil) { this.an = anteil > 0; this.anteil = anteil || 0.1; }
}
