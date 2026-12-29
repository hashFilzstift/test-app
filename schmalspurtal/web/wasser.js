// Wasser: echte Spiegelung der Umgebung, Wellen, Tiefe, Fresnel-Effekt und Uferschaum.
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { LUFT, uni, ART, vertreter } from './stoffe.js';

export class Wasser {
  constructor(gruppe, welt) {
    const N = this.N = 241; this.mitte = new THREE.Vector2(1e9, 0); this.schmutz = true;
    this.welt = welt; this.anteil = 0.5;
    const tiefe = this.tiefe = new THREE.DataTexture(new Float32Array(N * N), N, N, THREE.RedFormat, THREE.FloatType);
    const shader = {
      name: 'Wasser',
      uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, tTiefe: { value: null }, spiegel: { value: 1 }, mitte: { value: this.mitte } },
      vertexShader: 'uniform mat4 textureMatrix; varying vec4 vUv4; varying vec3 vWelt; void main() { vUv4 = textureMatrix * vec4(position, 1.0); vec4 w = modelMatrix * vec4(position, 1.0); vWelt = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: /* glsl */`
precision highp sampler2DArray;
uniform sampler2D tDiffuse, tTiefe; uniform sampler2DArray tNorm; uniform float zeit, spiegel; uniform vec2 mitte; uniform vec3 licht, lichtFarbe; uniform float lichtStark; varying vec4 vUv4; varying vec3 vWelt;
${LUFT}
float tiefe(vec2 p) { // bilinear, Fließkommatexturen lassen sich auf dem iPhone nicht filtern
  vec2 g = (p - mitte) / 2.5 + ${(N - 1) / 2}.0; if (g.x < 0.0 || g.y < 0.0 || g.x > ${N - 1}.0 || g.y > ${N - 1}.0) return -2.5; // außerhalb des Fensters: tief, Land verdeckt es ohnehin
  ivec2 i = ivec2(clamp(floor(g), vec2(0.0), vec2(${N - 2}.0))); vec2 f = clamp(g - vec2(i), 0.0, 1.0);
  return mix(mix(texelFetch(tTiefe, i, 0).r, texelFetch(tTiefe, i + ivec2(1, 0), 0).r, f.x), mix(texelFetch(tTiefe, i + ivec2(0, 1), 0).r, texelFetch(tTiefe, i + ivec2(1, 1), 0).r, f.x), f.y);
}
vec2 welle(vec2 p, float s) { return texture(tNorm, vec3(p, s)).xy * 2.0 - 1.0; }
void main() {
  vec2 p = vWelt.xz; float t = -tiefe(p); if (t < -0.12) discard;
  vec3 weg = vWelt - cameraPosition; float l = length(weg); vec3 v = -weg / l;
  float nah = exp(-l * 0.012);
  vec2 w = welle(p * 0.045 + vec2(zeit * 0.011, zeit * 0.007), ${ART.sand}.0) * 1.1 + welle(p.yx * 0.13 - vec2(zeit * 0.02, -zeit * 0.013), ${ART.sand}.0) * 0.9 + welle(p * 0.41 + vec2(-zeit * 0.03, zeit * 0.035), ${ART.putz}.0) * 0.5 * nah;
  vec3 n = normalize(vec3(w.x * 0.16, 1.0, w.y * 0.16));
  float f = 0.025 + 0.975 * pow(1.0 - max(dot(n, v), 0.0), 5.0);
  vec3 r = reflect(-v, n); r.y = abs(r.y);
  vec3 bild = himmelFarbe(r);
  if (spiegel > 0.5) { vec4 u = vUv4; u.xy += n.xz * u.w * 0.11; bild = mix(bild, texture2DProj(tDiffuse, u).rgb, 0.95); }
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
    this.netz = new Reflector(new THREE.PlaneGeometry(6400, 6400), { shader, textureWidth: 512, textureHeight: 512, clipBias: 0.02, multisample: 0 });
    Object.assign(this.netz.material.uniforms, uni); this.netz.material.uniforms.tTiefe.value = tiefe; this.netz.material.uniforms.mitte.value = this.mitte; this.netz.material.transparent = true;
    this.netz.rotation.x = -Math.PI / 2; this.netz.renderOrder = 2;
    gruppe.add(this.netz);
    // Spiegelbild nur zeichnen, wenn Wasser im Bild ist.
    const zeichnen = this.netz.onBeforeRender;
    this.netz.onBeforeRender = (r, s, k) => { if (this.an && k.isPerspectiveCamera && !this.innen) { this.innen = true; for (const v of vertreter) v.spiegeln.an(); zeichnen.call(this.netz, r, s, k); for (const v of vertreter) v.spiegeln.aus(); this.innen = false; } };
    this.an = true;
  }
  /** Schiebt die Wasserfläche und das Fenster mit den Wassertiefen mit der Kamera mit. */
  aktuell(kamera, blick) {
    this.netz.visible = this.welt.nass;
    if (!this.welt.nass) return;
    const f = blick.f, h = Math.hypot(f.x, f.z) || 1, v = Math.min(200, 60 + kamera.position.y * 0.6), x = kamera.position.x + f.x / h * v, z = kamera.position.z + f.z / h * v;
    if (!this.schmutz && Math.hypot(x - this.mitte.x, z - this.mitte.y) < 90) return;
    if (this.schmutz && this.uhr && performance.now() - this.uhr < 120) return; // beim Formen des Geländes nicht jedes Bild
    this.uhr = performance.now(); this.schmutz = false;
    const N = this.N, H = (N - 1) / 2, i0 = Math.round(x / 2.5) - H, j0 = Math.round(z / 2.5) - H, D = this.tiefe.image.data, W = this.welt;
    this.mitte.set((i0 + H) * 2.5, (j0 + H) * 2.5); this.netz.position.set(this.mitte.x, 0, this.mitte.y);
    for (let b = Math.floor(j0 / 40); b * 40 < j0 + N; b++) for (let a = Math.floor(i0 / 40); a * 40 < i0 + N; a++) {
      const F = W.feld(a, b).hoehen, von = Math.max(i0, a * 40), bis = Math.min(i0 + N, a * 40 + 40);
      for (let j = Math.max(j0, b * 40); j < Math.min(j0 + N, b * 40 + 40); j++) { const q = (j - b * 40 + 1) * 43 - a * 40 + 1; D.set(F.subarray(q + von, q + bis), (j - j0) * N + von - i0); }
    }
    this.tiefe.needsUpdate = true;
  }
  groesse(b, h) { this.netz.getRenderTarget().setSize(Math.max(64, Math.round(b * this.anteil)), Math.max(64, Math.round(h * this.anteil))); }
  stufe(anteil) { this.an = anteil > 0; this.anteil = anteil || 0.1; this.netz.material.uniforms.spiegel.value = this.an ? 1 : 0; }
}
