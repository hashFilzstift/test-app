// Wetter und Jahreszeiten: Wolken, Regen, Nebel und Schnee. Ohne eigene Wahl wechselt das Wetter alle vier Stunden, die Jahreszeit alle vier Tage.
import * as THREE from 'three';
import { uni } from './stoffe.js';
import { klemme, misch } from './form.js';
import { ton } from './ton.js';

export const WETTER = { klar: 'Klar', wolken: 'Wolken', regen: 'Regen', nebel: 'Nebel', schnee: 'Schnee' }, JAHR = { fruehling: 'Frühling', sommer: 'Sommer', herbst: 'Herbst', winter: 'Winter' };
const LOS = { fruehling: [0.45, 0.7, 0.95, 1], sommer: [0.55, 0.77, 0.95, 1], herbst: [0.3, 0.55, 0.8, 1], winter: [0.3, 0.52, 0.52, 0.64, 1] }, FOLGE = ['klar', 'wolken', 'regen', 'nebel', 'schnee'], REIHE = ['sommer', 'herbst', 'winter', 'fruehling'];
const wurf = n => { let h = Math.imul(n | 0, 374761393) ^ 0x5bd1e995; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const ZIEL = { klar: [0, 0, 0, 0], wolken: [0.72, 0, 0.1, 0], regen: [0.95, 1, 0.28, 0], nebel: [0.6, 0, 1, 0], schnee: [0.9, 0, 0.42, 1] };

export class Wetter {
  constructor(szene) {
    this.wahl = null; this.jahrWahl = null; this.w = { wolken: 0, regen: 0, nebel: 0, flocken: 0, decke: 0, nass: 0, herbst: 0, kahl: 0 }; this.himmelAlt = -1;
    const N = this.N = 2600, s = new Float32Array(N * 6), e = new Float32Array(N * 2); for (let i = 0; i < N; i++) { const a = [Math.random(), Math.random(), Math.random()]; s.set(a, i * 6); s.set(a, i * 6 + 3); e[i * 2 + 1] = 1; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(s, 3)); g.setAttribute('ende', new THREE.BufferAttribute(e, 1));
    const kasten = 'vec3 B = vec3(26.0, 18.0, 26.0), p = mod(position * B + zug - cameraPosition, B) - B * 0.5; float d = length(p);', U0 = { zug: { value: new THREE.Vector3() }, menge: { value: 0 }, schraeg: { value: new THREE.Vector3() }, groesse: { value: 1 }, hell: uni.hell, nacht: uni.nacht }; this.U = U0;
    this.regen = new THREE.LineSegments(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: U0, vertexShader: `attribute float ende; uniform vec3 zug, schraeg; uniform float menge; varying float vA; void main() { ${kasten} p += schraeg * ende; vA = position.x + position.z * 0.01 < menge ? smoothstep(13.0, 6.0, d) * smoothstep(0.4, 1.6, d) * (1.0 - ende * 0.7) : 0.0; gl_Position = projectionMatrix * viewMatrix * vec4(p + cameraPosition, 1.0); }`, fragmentShader: 'varying float vA; uniform float hell; void main() { if (vA < 0.01) discard; gl_FragColor = vec4(vec3(0.62, 0.68, 0.75) * (0.12 + 0.88 * hell), vA * 0.6); }' }));
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3).map(() => Math.random()), 3));
    this.flocken = new THREE.Points(q, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: U0, vertexShader: `uniform vec3 zug; uniform float menge, groesse; varying float vA; void main() { ${kasten} p.x += sin(zug.y * 0.7 + position.z * 40.0) * 0.4; vA = position.x + position.y * 0.01 < menge ? smoothstep(13.0, 8.0, d) * smoothstep(0.5, 1.5, d) : 0.0; gl_Position = projectionMatrix * viewMatrix * vec4(p + cameraPosition, 1.0); gl_PointSize = groesse * (0.6 + position.y * 0.8) / max(0.6, d); }`, fragmentShader: 'varying float vA; uniform float hell; void main() { float r = length(gl_PointCoord - 0.5); if (r > 0.5 || vA < 0.01) discard; gl_FragColor = vec4(vec3(0.93, 0.95, 1.0) * (0.4 + 0.6 * hell), vA * smoothstep(0.5, 0.15, r) * 0.9); }' }));
    for (const m of [this.regen, this.flocken]) { m.frustumCulled = false; m.visible = false; m.renderOrder = 6; m.layers.set(1); szene.add(m); }
  }
  jahr(minute) { return this.jahrWahl ?? REIHE[Math.floor(Math.max(0, minute) / 1440 / 4) % 4]; }
  art(minute) { if (this.wahl) return this.wahl; const j = this.jahr(minute), n = Math.floor(minute / 240), r = wurf(n); return n < 4 ? 'klar' : FOLGE[LOS[j].findIndex(v => r < v)] ?? 'klar'; }
  /** Übernimmt eine Wahl sofort statt langsam. */
  sofort() { this.sprung = true; }
  aktuell(dt, minute, sp) {
    const W = this.w, art = this.art(minute), j = this.jahr(minute), [wo, re, ne, fl] = ZIEL[art], dm = klemme(minute - (this.minute ?? minute), 0, 60); this.minute = minute; const f = this.sprung ? 1 : Math.min(1, dt * 0.03 + dm / 18), zu = (k, z, v = 1) => { W[k] = misch(W[k], z, this.sprung ? 1 : Math.min(1, f * v)); };
    zu('wolken', wo); zu('regen', re); zu('nebel', ne); zu('flocken', fl); zu('nass', re, re > W.nass ? 2 : 0.4); zu('decke', j === 'winter' ? fl ? 1 : 0.72 : fl ? 0.55 : 0, 0.5); zu('herbst', j === 'herbst' ? 1 : j === 'winter' ? 0.6 : 0, 0.4); zu('kahl', j === 'winter' ? 1 : 0, 0.4); this.sprung = false;
    uni.wolken.value = W.wolken; uni.nass.value = W.nass * (1 - W.decke); uni.schnee.value = W.decke; uni.herbst.value = W.herbst; uni.kahl.value = W.kahl; uni.dunst.value = (sp.grundDunst ?? 0.0006) * (1 + W.nebel * 5.5);
    if (Math.abs(W.wolken - this.himmelAlt) > 0.12) { this.himmelAlt = W.wolken; sp.tageslauf.hoeheAlt = 9; sp.tageslauf.uhr = 9; }
    // Tropfen und Flocken rund um die Kamera; bei Fahrt kommen sie schräg entgegen
    const P = sp.auge.position, O = this.ort ??= P.clone(), v = this.tempo ??= new THREE.Vector3(); if (dt > 0) { const n = (this.neu ??= new THREE.Vector3()).copy(P).sub(O).divideScalar(dt); if (n.length() > 90) n.set(0, 0, 0); v.lerp(n, Math.min(1, dt * 5)); } O.copy(P);
    const regen = W.regen > 0.03, schnee = W.flocken > 0.03; this.regen.visible = regen; this.flocken.visible = schnee && !regen; if (regen || schnee) { const fall = regen ? 9.5 : 1.3; this.U.zug.value.y -= fall * dt; this.U.zug.value.x += (regen ? 1.2 : 0.7) * dt; this.U.zug.value.y = ((this.U.zug.value.y % 180) + 180) % 180; this.U.zug.value.x %= 26; this.U.menge.value = regen ? W.regen : W.flocken; this.U.schraeg.value.set(-1.2 + v.x * 0.9, 9.5, v.z * 0.9).multiplyScalar(0.065); this.U.groesse.value = innerHeight * sp.renderer.getPixelRatio() * 0.05; }
    ton.regen(W.regen * (sp.zeit < 30 ? 1 : 0.3));
  }
}
