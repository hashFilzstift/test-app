// Himmel mit Sonne und Wolken; liefert auch das Umgebungslicht für Spiegelungen auf Lack und Metall.
import * as THREE from 'three';
import { SunLight } from 'three/addons/lights/SunLight.js';
import { LUFT, uni, sonne, ART } from './stoffe.js';

export class Himmel {
  constructor(renderer, szene) {
    const stoff = wolken => new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: uni, defines: wolken ? { WOLKEN: 1 } : {},
      vertexShader: 'varying vec3 vD; void main() { vD = position; vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }',
      fragmentShader: /* glsl */`
precision highp sampler2DArray; uniform sampler2DArray tNorm; uniform float zeit; varying vec3 vD;
${LUFT}
float r(vec2 p) { return texture(tNorm, vec3(p, ${ART.glatt}.0)).b * 0.45 + texture(tNorm, vec3(p * 0.37 + 0.2, ${ART.fels}.0)).b * 0.55; }
void main() {
  vec3 d = normalize(vD), c = himmelFarbe(d);
  #ifdef WOLKEN
  if (d.y > 0.02) {
    vec2 p = d.xz / (d.y + 0.16) * 0.085 + zeit * 0.0004; float a = r(p) * 0.62 + r(p * 3.1 + 0.4) * 0.27 + r(p * 9.0) * 0.11;
    float w = smoothstep(0.49, 0.7, a) * smoothstep(0.02, 0.2, d.y), tief = smoothstep(0.5, 0.85, a), s = max(dot(d, sonne), 0.0);
    c = mix(c, mix(vec3(1.02, 1.0, 0.97), vec3(0.62, 0.68, 0.76), tief * 0.75) + vec3(1.0, 0.8, 0.5) * pow(s, 8.0) * 0.35, w * 0.8);
  }
  #endif
  c += vec3(1.0, 0.9, 0.7) * smoothstep(0.99955, 0.99985, dot(d, sonne)) * 22.0;
  if (d.y < 0.0) c = mix(c, vec3(0.2, 0.24, 0.12), smoothstep(0.0, -0.12, d.y));
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
    });
    const kugel = new THREE.SphereGeometry(1, 32, 20);
    this.netz = new THREE.Mesh(kugel, stoff(true)); this.netz.frustumCulled = false; this.netz.renderOrder = -10;
    szene.add(this.netz);
    const s = new THREE.Scene(), m = new THREE.Mesh(kugel, stoff(true)); m.frustumCulled = false; s.add(m);
    const p = new THREE.PMREMGenerator(renderer);
    szene.environment = p.fromScene(s, 0.012, 0.1, 10).texture; szene.environmentIntensity = 0.92;
    p.dispose();
    this.licht = new SunLight('#ffe9c8', 4.1);
    this.licht.position.copy(sonne); this.licht.castShadow = true;
    Object.assign(this.licht.shadow, { bias: -0.0004, normalBias: 0.06, radius: 2.2 });
    this.licht.shadow.camera.near = 0.5;
    szene.add(this.licht);
  }
}
