// Himmel mit Sonne und Wolken; liefert auch das Umgebungslicht für Spiegelungen auf Lack und Metall.
import * as THREE from 'three';
import { SunLight } from 'three/addons/lights/SunLight.js';
import { LUFT, uni, sonne, ART } from './stoffe.js';

export class Himmel {
  constructor(renderer, szene) {
    const stoff = (wolken, sterne) => new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, uniforms: uni, defines: { ...(wolken ? { WOLKEN: 1 } : {}), ...(sterne ? { STERNE: 1 } : {}) },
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
    float w = smoothstep(0.49 - wolken * 0.3, 0.7 - wolken * 0.2, a) * smoothstep(0.02, 0.2, d.y), tief = smoothstep(0.5, 0.85, a), s = max(dot(d, sonne), 0.0);
    vec3 vorn = c; c = mix(c, mix(vec3(1.02, 1.0, 0.97), mix(vec3(0.62, 0.68, 0.76), vec3(0.36, 0.39, 0.44), wolken), max(tief * 0.75, wolken * (0.4 + tief * 0.5))) + vec3(1.0, 0.8, 0.5) * pow(s, 8.0) * 0.35, w * 0.8);
    // Wolken am Abend rötlich, nachts nur als dunkle Schleier
    c = mix(mix(vorn, vec3(0.012, 0.017, 0.03), w * 0.7), mix(c, c * vec3(1.05, 0.62, 0.5), abend * 0.8), tag);
  }
  #endif
  c += mix(vec3(1.0, 0.45, 0.16), vec3(1.0, 0.9, 0.7), smoothstep(0.0, 0.35, sonne.y)) * smoothstep(0.99955, 0.99985, dot(d, sonne)) * 22.0 * (1.0 - min(1.0, wolken * 1.3)) * smoothstep(-0.03, 0.02, d.y);
  #ifdef STERNE
  if (nacht > 0.0 && d.y > 0.0) {
    vec3 q = d * 190.0, z = floor(q), f = fract(q) - 0.5; float h = fract(sin(dot(z, vec3(127.1, 311.7, 74.7))) * 43758.5453);
    c += (1.0 - wolken) * vec3(0.8, 0.88, 1.0) * step(0.988, h) * smoothstep(0.42, 0.05, length(f)) * (0.25 + fract(h * 91.0)) * nacht * smoothstep(0.0, 0.2, d.y) * 0.9;
    vec3 m = normalize(vec3(-0.45, 0.68, 0.4)); float l = dot(d, m); // Mond mit dunklen Flecken
    c += (vec3(0.9, 0.93, 1.0) * smoothstep(0.99935, 0.9995, l) * (0.75 + 0.5 * r(d.xy * 5.0)) * 1.3 + vec3(0.1, 0.13, 0.2) * pow(max(l, 0.0), 260.0)) * nacht * (1.0 - wolken * 0.9);
  }
  #endif
  #ifdef STERNE
  // Unter dem Horizont die Farbe des Dunsts, damit das Ende der Landschaft nicht zu sehen ist
  c = mix(c, himmelFarbe(vec3(d.x, abs(d.y) * 0.25, d.z)) * 0.94, smoothstep(0.045, 0.0, d.y));
  #else
  if (d.y < 0.0) c = mix(c, vec3(0.2, 0.24, 0.12) * hell, smoothstep(0.0, -0.12, d.y));
  #endif
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
    });
    const kugel = new THREE.SphereGeometry(1, 32, 20);
    this.netz = new THREE.Mesh(kugel, stoff(true, true)); this.netz.frustumCulled = false; this.netz.renderOrder = 1; // zuletzt, nur wo nichts davor steht
    szene.add(this.netz);
    this.probe = new THREE.Scene(); const m = new THREE.Mesh(kugel, stoff(true)); m.frustumCulled = false; this.probe.add(m); this.pmrem = new THREE.PMREMGenerator(renderer);
    this.umgebung(renderer, szene); szene.environmentIntensity = 0.92;
    this.licht = new SunLight('#ffe9c8', 4.1);
    this.licht.position.copy(sonne); this.licht.castShadow = true;
    Object.assign(this.licht.shadow, { bias: -0.0004, normalBias: 0.06, radius: 2.2 });
    this.licht.shadow.camera.near = 0.5;
    szene.add(this.licht);
  }
  /** Umgebungslicht zum aktuellen Himmel neu berechnen. */
  umgebung(renderer, szene) { const alt = this.ziel; this.ziel = this.pmrem.fromScene(this.probe, 0.012, 0.1, 10); szene.environment = this.ziel.texture; alt?.dispose(); }
}
