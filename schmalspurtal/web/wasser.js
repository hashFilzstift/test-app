// Wasser: echte Spiegelung der Umgebung, Wellen, Tiefe, Fresnel-Effekt und Uferschaum.
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { LUFT, uni, ART, vertreter } from './stoffe.js';

export class Wasser {
  constructor(gruppe, welt, HALB, N) {
    this.welt = welt; this.anteil = 0.5;
    const tiefe = this.tiefe = new THREE.DataTexture(new Float32Array(N * N), N, N, THREE.RedFormat, THREE.FloatType);
    const shader = {
      name: 'Wasser',
      uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, tTiefe: { value: null }, spiegel: { value: 1 }, halb: { value: HALB } },
      vertexShader: 'uniform mat4 textureMatrix; varying vec4 vUv4; varying vec3 vWelt; void main() { vUv4 = textureMatrix * vec4(position, 1.0); vec4 w = modelMatrix * vec4(position, 1.0); vWelt = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: /* glsl */`
precision highp sampler2DArray;
uniform sampler2D tDiffuse, tTiefe; uniform sampler2DArray tNorm; uniform float zeit, spiegel, halb; varying vec4 vUv4; varying vec3 vWelt;
${LUFT}
float tiefe(vec2 p) { // bilinear, Fließkommatexturen lassen sich auf dem iPhone nicht filtern
  vec2 g = (p + halb) / (halb * 2.0) * float(${N - 1}); ivec2 i = ivec2(clamp(floor(g), vec2(0.0), vec2(${N - 2}.0))); vec2 f = clamp(g - vec2(i), 0.0, 1.0);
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
  vec3 grund = mix(vec3(0.075, 0.135, 0.105), vec3(0.012, 0.05, 0.058), smoothstep(0.0, 2.6, t)) * 1.25;
  vec3 c = mix(grund, bild, clamp(f * 1.12 + 0.1, 0.0, 1.0));
  c += vec3(1.0, 0.86, 0.62) * pow(max(dot(normalize(v + sonne), n), 0.0), 520.0) * 9.0;
  float s = texture(tNorm, vec3(p * 0.33 + w * 0.05, ${ART.schotter}.0)).b, saum = smoothstep(0.34, 0.02, t + sin(zeit * 0.9 + p.x * 0.5 + p.y * 0.35) * 0.05) * smoothstep(0.2, 0.62, s + 0.18);
  c = mix(c, vec3(0.82, 0.86, 0.84), saum * 0.62);
  float a = mix(smoothstep(-0.1, 0.9, t) * 0.55 + 0.36, 1.0, max(f, smoothstep(0.6, 2.2, t)));
  gl_FragColor = vec4(dunstMischen(c, weg), max(a, saum * 0.8));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
    };
    this.netz = new Reflector(new THREE.PlaneGeometry(HALB * 2, HALB * 2), { shader, textureWidth: 512, textureHeight: 512, clipBias: 0.02, multisample: 0 });
    Object.assign(this.netz.material.uniforms, uni); this.netz.material.uniforms.tTiefe.value = tiefe; this.netz.material.transparent = true;
    this.netz.rotation.x = -Math.PI / 2; this.netz.renderOrder = 2;
    gruppe.add(this.netz);
    // Spiegelbild nur zeichnen, wenn Wasser im Bild ist.
    const zeichnen = this.netz.onBeforeRender;
    this.netz.onBeforeRender = (r, s, k) => { if (this.an && k.isPerspectiveCamera && !this.innen) { this.innen = true; for (const v of vertreter) v.spiegeln.an(); zeichnen.call(this.netz, r, s, k); for (const v of vertreter) v.spiegeln.aus(); this.innen = false; } };
    this.punkte = []; this.an = true;
  }
  hoehen(H, HALB, ZELLE, N) {
    this.tiefe.image.data.set(H); this.tiefe.needsUpdate = true;
    this.punkte = [];
    for (let j = 3; j < N; j += 6) for (let i = 3; i < N; i += 6) if (H[j * N + i] < 0) this.punkte.push(new THREE.Vector3(-HALB + i * ZELLE, 0, -HALB + j * ZELLE));
  }
  aktuell(kamera, frustum) {
    const k = new THREE.Sphere(new THREE.Vector3(), 12);
    this.netz.visible = this.punkte.some(p => { k.center.copy(p); return p.distanceToSquared(kamera.position) < 250000 && frustum.intersectsSphere(k); });
  }
  groesse(b, h) { this.netz.getRenderTarget().setSize(Math.max(64, Math.round(b * this.anteil)), Math.max(64, Math.round(h * this.anteil))); }
  stufe(anteil) { this.an = anteil > 0; this.anteil = anteil || 0.1; this.netz.material.uniforms.spiegel.value = this.an ? 1 : 0; }
}
