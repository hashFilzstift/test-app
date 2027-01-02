// Oberflächen: Farb-, Normal- und Rauheitstexturen entstehen beim Start im Gerät.
// Alle Bauteile teilen sich ein Material; das Attribut „art“ wählt die Schicht im Texturstapel.
import * as THREE from 'three';

// Schatten wahlweise mit einer statt fünf Abfragen (der Grafikchip glättet auch eine über vier Punkte)
THREE.ShaderChunk.shadowmap_pars_fragment = THREE.ShaderChunk.shadowmap_pars_fragment.replace(/(vec2 texelSize = vec2\( 1\.0 \) \/ shadowMapSize;[\s\S]*?\) \* 0\.2;)/, '#ifdef EINFACH\nshadow = texture(shadowMap, shadowCoord.xyz);\n#else\n$1\n#endif');
if (!THREE.ShaderChunk.shadowmap_pars_fragment.includes('EINFACH')) console.warn('Schattenteil des Shaders hat sich geändert');
// Matte Flächen (Blätter, Boden) brauchen keinen Glanz: nur Sonne, Schatten und Himmelslicht.
const MATT = /* glsl */`
#ifdef MATT
void RE_Direct_Matt(const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight) { reflectedLight.directDiffuse += saturate(dot(geometryNormal, directLight.direction)) * directLight.color * (material.diffuseColor * 0.97 + 0.006) * RECIPROCAL_PI; }
void RE_IndirectDiffuse_Matt(const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight) { reflectedLight.indirectDiffuse += irradiance * (material.diffuseColor * 0.95 + 0.035) * RECIPROCAL_PI; }
#undef RE_Direct
#undef RE_IndirectDiffuse
#undef RE_IndirectSpecular
#define RE_Direct RE_Direct_Matt
#define RE_IndirectDiffuse RE_IndirectDiffuse_Matt
#endif
`;

export const S = 512;
/** nr, Kachelgröße in Einheiten, Metall, Stärke der Normalen */
export const ART = {};
const LISTE = [
  ['glatt', 2.2, 0, 0.5], ['lack', 1.6, 0, 0.35], ['stahl', 0.9, 0.85, 0.5], ['messing', 0.8, 1, 0.3], ['holz', 1.5, 0, 0.9], ['rinde', 1.4, 0, 1.4],
  ['dach', 2.6, 0, 1.3], ['putz', 2.4, 0, 0.7], ['mauer', 1.9, 0, 1.1], ['fels', 7, 0, 1.5], ['schotter', 1.9, 0, 1.5], ['glas', 2, 0, 0.05],
  ['kohle', 0.95, 0.15, 1.6], ['erde', 3.4, 0, 1.2], ['gras', 3.2, 0, 1.0], ['sand', 3.6, 0, 0.7], ['guss', 1.1, 0.45, 0.8], ['licht', 1, 0, 0], ['fenster', 2, 0, 0.05],
];
LISTE.forEach(([n], i) => { ART[n] = i; });

// ---------- Rauschfelder ----------
function wuerfel(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function feld(fx, fy, okt, seed, rau = 0.5) {
  const o = new Float32Array(S * S);
  let a = 1, sum = 0;
  for (let k = 0; k < okt; k++) {
    const r = wuerfel(seed + k * 101), g = new Float32Array(fx * fy).map(() => r()), ix = new Int32Array(S), jx = new Int32Array(S), tx = new Float32Array(S);
    for (let x = 0; x < S; x++) { const p = x / S * fx, i = Math.floor(p), t = p - i; ix[x] = i; jx[x] = (i + 1) % fx; tx[x] = t * t * (3 - 2 * t); }
    for (let y = 0; y < S; y++) {
      const p = y / S * fy, j = Math.floor(p), t0 = p - j, t = t0 * t0 * (3 - 2 * t0), A = j * fx, B = ((j + 1) % fy) * fx;
      for (let x = 0; x < S; x++) {
        const i = ix[x], q = jx[x], u = tx[x], h = g[A + i] + (g[A + q] - g[A + i]) * u, l = g[B + i] + (g[B + q] - g[B + i]) * u;
        o[y * S + x] += (h + (l - h) * t) * a;
      }
    }
    sum += a; a *= rau; fx = Math.min(S, fx * 2); fy = Math.min(S, fy * 2);
  }
  for (let i = 0; i < o.length; i++) o[i] /= sum;
  return o;
}
function zellen(n, seed) {
  const r = wuerfel(seed), px = new Float32Array(n * n), py = new Float32Array(n * n), id = new Float32Array(n * n);
  for (let i = 0; i < n * n; i++) { px[i] = r(); py[i] = r(); id[i] = r(); }
  const nah = new Float32Array(S * S), rand = new Float32Array(S * S), wer = new Float32Array(S * S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = x / S * n, v = y / S * n, i = Math.floor(u), j = Math.floor(v);
    let a = 9, b = 9, w = 0;
    for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) {
      const c = ((j + q + n) % n) * n + (i + p + n) % n, dx = i + p + px[c] - u, dy = j + q + py[c] - v, d = dx * dx + dy * dy;
      if (d < a) { b = a; a = d; w = id[c]; } else if (d < b) b = d;
    }
    const k = y * S + x; nah[k] = Math.sqrt(a); rand[k] = Math.sqrt(b) - nah[k]; wer[k] = w;
  }
  return { nah, rand, wer };
}
const klemme = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
const weich = (a, b, v) => { const t = klemme((v - a) / (b - a)); return t * t * (3 - 2 * t); };

export function texturenErzeugen() {
  const n = LISTE.length, farbe = new Uint8Array(S * S * 4 * n), norm = new Uint8Array(S * S * 4 * n);
  const F = { grob: feld(4, 4, 5, 1), mittel: feld(14, 14, 4, 2), fein: feld(64, 64, 3, 3, 0.7), korn: feld(200, 200, 2, 4, 0.8), maser: feld(48, 5, 4, 5, 0.6), rinde: feld(26, 5, 4, 6, 0.6), kratz: feld(6, 190, 2, 7, 0.7), halm: feld(150, 34, 2, 8, 0.7) };
  const Z1 = zellen(15, 11), Z2 = zellen(9, 12), Z3 = zellen(26, 13);
  /** f(k, x, y) liefert [r, g, b, rauheit, höhe]; Farbe um 0,5 ist neutral. */
  const schicht = (nr, tief, f) => {
    const h = new Float32Array(S * S), o = nr * S * S * 4;
    for (let y = 0, k = 0; y < S; y++) for (let x = 0; x < S; x++, k++) {
      const c = f(k, x, y), q = o + k * 4;
      farbe[q] = klemme(c[0]) * 255; farbe[q + 1] = klemme(c[1]) * 255; farbe[q + 2] = klemme(c[2]) * 255; farbe[q + 3] = klemme(c[3], 0.03) * 255; h[k] = c[4];
    }
    for (let y = 0, k = 0; y < S; y++) for (let x = 0; x < S; x++, k++) {
      const dx = (h[y * S + (x + 1) % S] - h[y * S + (x + S - 1) % S]) * tief, dy = (h[((y + 1) % S) * S + x] - h[((y + S - 1) % S) * S + x]) * tief, l = 1 / Math.sqrt(dx * dx + dy * dy + 1), q = o + k * 4;
      norm[q] = (-dx * l * 0.5 + 0.5) * 255; norm[q + 1] = (-dy * l * 0.5 + 0.5) * 255; norm[q + 2] = klemme(h[k]) * 255; norm[q + 3] = 255;
    }
  };
  const g = (v, r, h) => [v, v, v, r, h];
  schicht(ART.glatt, 2, k => g(0.46 + F.mittel[k] * 0.08, 0.62 + F.fein[k] * 0.2, F.fein[k]));
  schicht(ART.lack, 1.5, k => { const s = weich(0.55, 0.8, F.grob[k]) * 0.1; return g(0.5 - s + F.fein[k] * 0.02, 0.24 + s * 2 + F.fein[k] * 0.12, F.mittel[k] * 0.6 + F.fein[k] * 0.2); });
  schicht(ART.stahl, 3, k => { const r = weich(0.55, 0.75, F.mittel[k]); return [0.52 - r * 0.06, 0.5 - r * 0.12, 0.49 - r * 0.18, 0.3 + F.kratz[k] * 0.22 + r * 0.25, F.kratz[k] * 0.4 + F.fein[k] * 0.5]; });
  schicht(ART.messing, 1.5, k => g(0.48 + F.mittel[k] * 0.05, 0.14 + F.mittel[k] * 0.16, F.fein[k] * 0.5));
  schicht(ART.holz, 5, (k, x) => { const b = Math.floor(x / S * 6), q = x / S * 6 - b, fuge = weich(0, 0.05, q) * weich(1, 0.95, q), m = F.maser[k], t = [0.02, -0.05, 0.05, -0.02, 0.04, -0.06][b], v = (0.36 + m * 0.3 + t) * (0.35 + 0.65 * fuge); return [v * 1.03, v, v * 0.95, 0.72 + m * 0.2, fuge * 0.75 + m * 0.25]; });
  schicht(ART.rinde, 7, k => { const m = F.rinde[k], v = 0.26 + weich(0.3, 0.7, m) * 0.42; return [v, v * 0.98, v * 0.95, 0.92, m]; });
  schicht(ART.dach, 7, (k, x, y) => { const R = 8, C = 10, r = Math.floor(y / S * R), v = y / S * R - r, u = x / S * C + (r % 2) * 0.5, c = Math.floor(u), q = u - c, bogen = 1 - Math.pow(Math.abs(q - 0.5) * 2, 3) * 0.35, kante = weich(0, 0.06, q) * weich(1, 0.94, q) * weich(1, 0.93, v / bogen > 1 ? 1 : v), t = Math.sin(c * 12.99 + r * 78.2) * 0.07, w = (0.44 + t + F.fein[k] * 0.12) * (0.4 + 0.6 * kante) * (0.78 + v * 0.3); return [w * 1.02, w, w * 0.97, 0.78, v * 0.8 * kante + F.fein[k] * 0.08]; });
  schicht(ART.putz, 4, k => g(0.45 + F.grob[k] * 0.1 - weich(0.62, 0.8, F.mittel[k]) * 0.07, 0.9, F.fein[k] * 0.6 + F.korn[k] * 0.4));
  schicht(ART.mauer, 6, (k, x, y) => { const R = 12, C = 6, r = Math.floor(y / S * R), v = y / S * R - r, u = x / S * C + (r % 2) * 0.5, c = Math.floor(u) % C, q = u - Math.floor(u), f = weich(0.02, 0.07, q) * weich(0.98, 0.93, q) * weich(0.05, 0.14, v) * weich(0.95, 0.86, v), t = Math.sin(c * 41.3 + r * 17.7) * 0.09, w = 0.44 + t + F.fein[k] * 0.12; const m = 0.66; return [m + (w - m) * f, m + (w * 0.98 - m) * f, m + (w * 0.96 - m) * f, 0.88, f * 0.8 + F.fein[k] * 0.2]; });
  schicht(ART.fels, 9, (k, x, y) => { const a = 1 - Math.abs(F.grob[k] * 2 - 1) * 1.6, c = 1 - Math.abs(F.mittel[k] * 2 - 1) * 1.5, riss = weich(0.86, 0.98, c) * 0.35 + weich(0.9, 1, a) * 0.3, h = F.grob[k] * 0.4 + (1 - c) * 0.35 + F.fein[k] * 0.25, v = (0.3 + h * 0.5 + (F.maser[k] - 0.5) * 0.1) * (1 - riss); return [v * 1.02, v, v * 0.97, 0.88, h * (1 - riss)]; });
  schicht(ART.schotter, 8, k => { const r = weich(0.02, 0.22, Z3.rand[k]), h = r * (1 - Z3.nah[k] * 0.7), t = Z3.wer[k], v = (0.32 + t * 0.34 + F.fein[k] * 0.1) * (0.3 + 0.7 * r); return [v * (1 + (t - 0.5) * 0.12), v, v * (1 - (t - 0.5) * 0.1), 0.9, h]; });
  schicht(ART.glas, 0, () => g(0.5, 0.04, 0.5));
  schicht(ART.kohle, 10, k => { const r = weich(0.02, 0.2, Z1.rand[k]), t = Z1.wer[k]; return g((0.4 + t * 0.25) * (0.35 + 0.65 * r), 0.32 + t * 0.4, r * (0.5 + t * 0.5) + F.fein[k] * 0.1); });
  schicht(ART.erde, 6, k => { const st = weich(0.3, 0.12, Z1.nah[k]) * (Z1.wer[k] > 0.55 ? 1 : 0), v = 0.34 + F.mittel[k] * 0.2 + F.korn[k] * 0.12 + st * 0.16; return [v * 1.02, v, v * 0.95, 0.95, F.mittel[k] * 0.45 + F.korn[k] * 0.2 + st * 0.35]; });
  schicht(ART.gras, 6, k => { const a = weich(0.35, 0.75, F.halm[k]), b = weich(0.4, 0.7, F.fein[k]), h = a * 0.55 + b * 0.45, t = F.mittel[k], v = 0.27 + h * 0.32 + F.grob[k] * 0.06; return [v * (0.94 + t * 0.2), v * 1.02, v * (0.86 - t * 0.12), 0.93, h * 0.85 + F.korn[k] * 0.15]; });
  schicht(ART.sand, 3, k => g(0.44 + F.mittel[k] * 0.1 + F.korn[k] * 0.06, 0.93, F.mittel[k] * 0.6 + F.korn[k] * 0.3));
  schicht(ART.guss, 4, k => { const r = weich(0.55, 0.8, F.mittel[k]) * 0.3; return [0.46 + r * 0.25, 0.46 - r * 0.02, 0.46 - r * 0.2, 0.5 + F.korn[k] * 0.2 + r * 0.5, F.korn[k] * 0.6 + F.mittel[k] * 0.3]; });
  schicht(ART.licht, 0, () => g(0.5, 0.4, 0.5));
  schicht(ART.fenster, 0, () => g(0.5, 0.04, 0.5));
  const stapel = d => {
    const t = new THREE.DataArrayTexture(d, S, S, n);
    Object.assign(t, { format: THREE.RGBAFormat, type: THREE.UnsignedByteType, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, anisotropy: 4, needsUpdate: true });
    return t;
  };
  uni.tFarbe.value = stapel(farbe); uni.tNorm.value = stapel(norm);
  // Mittlere Farbe und Höhe je Schicht: So sieht sie aus der Ferne aus.
  for (let i = 0; i < n; i++) { const m = [0, 0, 0, 0]; for (let k = 0; k < S * S; k += 7) { const q = (i * S * S + k) * 4; m[0] += farbe[q]; m[1] += farbe[q + 1]; m[2] += farbe[q + 2]; m[3] += norm[q + 2]; } const z = Math.ceil(S * S / 7) * 255; uni.mittel.value[i].set(m[0] / z, m[1] / z, m[2] / z, m[3] / z); }
}

// ---------- Gemeinsame Werte aller Shader ----------
export const sonne = new THREE.Vector3(0.52, 0.62, 0.4).normalize();
export const LAMPEN = 14;
const feldVon = (n, f) => ({ value: Array.from({ length: n }, f) });
export const uni = {
  tag: { value: 1 }, nacht: { value: 0 }, abend: { value: 0 }, hell: { value: 1 }, fensterAn: { value: 0.7 }, licht: { value: sonne.clone() }, lichtFarbe: { value: new THREE.Color('#ffe9c8') }, lichtStark: { value: 1 },
  wolken: { value: 0 }, nass: { value: 0 }, schnee: { value: 0 }, herbst: { value: 0 }, kahl: { value: 0 },
  lampen: { value: 0 }, lampeOrt: feldVon(LAMPEN, () => new THREE.Vector4()), lampeRichtung: feldVon(LAMPEN, () => new THREE.Vector4()),
  mittel: feldVon(LISTE.length, () => new THREE.Vector4(0.5, 0.5, 0.5, 0.5)), feinBis: { value: new THREE.Vector2(260, 380) }, tFarbe: { value: null }, tNorm: { value: null }, zeit: { value: 0 }, sonne: { value: sonne }, dunst: { value: 0.0006 }, waldWeite: { value: 560 }, loch: { value: Array.from({ length: 6 }, () => new THREE.Vector3(1e7, 0, 1e7)) }, lochRichtung: { value: Array.from({ length: 6 }, () => new THREE.Vector2(1, 0)) },
  auf: { value: 0 }, skala: { value: LISTE.map(l => 1 / l[1]) }, metall: { value: LISTE.map(l => l[2]) }, staerke: { value: LISTE.map(l => l[3]) },
};
export const LUFT = /* glsl */`
uniform vec3 sonne; uniform float dunst, tag, nacht, abend, hell, wolken;
vec3 himmelFarbe(vec3 d) {
  float h = max(d.y, 0.0), s = max(dot(d, sonne), 0.0);
  vec3 c = mix(vec3(0.5, 0.68, 0.88), vec3(0.06, 0.18, 0.48), pow(h, 0.5));
  c = mix(c, vec3(0.8, 0.83, 0.84), exp(-h * 9.0) * 0.45);
  c += vec3(1.0, 0.72, 0.42) * (pow(s, 7.0) * 0.16 + pow(s, 90.0) * 0.4);
  // Dämmerung: warmes Band am Horizont, am stärksten bei der Sonne
  vec2 a = normalize(d.xz + 1e-5), b = normalize(sonne.xz + 1e-5); float zu = 0.5 + 0.5 * dot(a, b);
  vec3 n = mix(vec3(0.016, 0.027, 0.052), vec3(0.004, 0.0075, 0.021), pow(h, 0.5));
  c = mix(c, mix(vec3(0.66, 0.69, 0.72), vec3(0.4, 0.44, 0.49), pow(h, 0.6)), wolken * 0.93); // bedeckter Himmel
  c = mix(n, c, tag * mix(1.0, 0.72, abend));
  c += (vec3(1.0, 0.36, 0.1) * exp(-h * 7.0) * (0.12 + 0.75 * zu * zu * zu) + vec3(0.55, 0.16, 0.24) * exp(-h * 2.6) * 0.16 * (0.4 + zu)) * abend * (0.35 + 0.65 * tag) * (1.0 - wolken * 0.85);
  return c;
}
/** Farbe und Dichte des Dunstes; ändert sich langsam, deshalb genügt ein Wert je Ecke. */
vec4 dunstWert(vec3 weg) { float l = max(length(weg), 0.01); return vec4(himmelFarbe(vec3(weg.x / l, abs(weg.y) / l * 0.25, weg.z / l)) * 0.94, 1.0 - exp(-pow(l * dunst, 1.7))); }
vec3 dunstMischen(vec3 c, vec3 weg) {
  float l = length(weg), f = 1.0 - exp(-pow(l * dunst, 1.7));
  return mix(c, himmelFarbe(vec3(weg.x / l, abs(weg.y) / l * 0.25, weg.z / l)) * 0.94, f);
}`;
const KOPF_V = /* glsl */`
attribute float art; varying float vArt; varying vec3 vOrt; varying vec3 vObjN; varying vec3 vWelt; varying vec4 vDunst;
${LUFT}
#ifdef LIVREE
attribute vec3 livree;
#endif
`;
const KOPF_F = /* glsl */`
precision highp sampler2DArray;
uniform float fensterAn, schnee, nass; uniform int lampen; uniform vec4 lampeOrt[${LAMPEN}], lampeRichtung[${LAMPEN}];
uniform sampler2DArray tFarbe, tNorm; uniform float skala[${LISTE.length}], metall[${LISTE.length}], staerke[${LISTE.length}];
varying float vArt; varying vec3 vOrt; varying vec3 vObjN; varying vec3 vWelt; varying vec4 vDunst;
${LUFT}
/** Licht der nächsten Laternen und Scheinwerfer; ort.w ist die Reichweite, richtung.w die Stärke. */
vec3 lampenLicht(vec3 p, vec3 n) {
  vec3 l = vec3(0.0);
  for (int i = 0; i < ${LAMPEN}; i++) {
    if (i >= lampen) break;
    vec3 d = lampeOrt[i].xyz - p; float q = dot(d, d), R = lampeOrt[i].w; if (q > R * R) continue;
    float w = sqrt(q), a = 1.0 - w / R; d /= max(w, 0.01); vec4 r = lampeRichtung[i];
    float k = max(dot(n, d) * 0.75 + 0.25, 0.0) * a * a;
    if (dot(r.xyz, r.xyz) > 0.1) k *= smoothstep(0.8, 0.97, dot(-d, r.xyz)) * (1.0 + 3.0 / (1.0 + w * 0.2)); else k *= 2.2 / (1.0 + q * 0.05);
    l += vec3(1.0, 0.7, 0.4) * k * r.w;
  }
  return l * nacht;
}
vec3 beulen(vec3 n, vec2 b, vec2 dx, vec2 dy) {
  vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition), a = cross(py, n), c = cross(n, px);
  vec3 T = a * dx.x + c * dy.x, B = a * dx.y + c * dy.y;
  float q = max(dot(T, T), dot(B, B));
  if (q <= 0.0) return n;
  return normalize(n + (T * b.x + B * b.y) * inversesqrt(q));
}`;

/** Schnee liegt auf allem, was nach oben zeigt, im Gebirge mehr; Nässe macht dunkel und glänzend. SCHNEE ist der Anteil, den eine Oberfläche annimmt. */
const WITTERUNG = /* glsl */`
if (schnee > 0.002 || nass > 0.002) {
  vec3 oben = inverseTransformDirection(normal, viewMatrix); float anteil = 1.0;
  #ifdef SCHNEE
  anteil = SCHNEE;
  #endif
  #ifdef LIVREE
  anteil *= int(vArt + 0.5) == ${ART.dach} ? 1.0 : 0.3;
  #endif
  if (int(vArt + 0.5) == ${ART.stahl} || int(vArt + 0.5) == ${ART.guss}) anteil *= 0.2;
  float rausch = texture(tNorm, vec3(vWelt.xz * 0.11, ${ART.erde}.0)).b * 0.6 + texture(tNorm, vec3(vWelt.zx * 0.017, ${ART.glatt}.0)).b * 0.4, q = clamp(schnee * 1.5 - 0.35 + (vWelt.y - 250.0) * 0.0011 * schnee, 0.0, 1.25) * anteil;
  float w = smoothstep(0.62, 0.82, oben.y * 0.55 + q * 0.5 + (rausch - 0.5) * 0.45) * smoothstep(0.0, 0.25, q);
  float n = nass * smoothstep(0.2, 0.9, oben.y); diffuseColor.rgb *= 1.0 - 0.34 * n; roughnessFactor = mix(roughnessFactor, roughnessFactor * 0.42, n);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.8, 0.84, 0.9), w); roughnessFactor = mix(roughnessFactor, 0.75, w); metalnessFactor *= 1.0 - w;
}`;
let schluessel = 0;
function gemeinsam(m, kopf, mitte, define = {}) {
  const nr = 'stoff' + schluessel++; m.customProgramCacheKey = () => nr; // sonst hält three.js alle für dasselbe Programm
  m.defines = { ...m.defines, ...define };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, uni);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + KOPF_V + (kopf.v ?? ''))
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvArt = art; vObjN = objectNormal;\n#ifdef LIVREE\nif (art > 49.5) { vArt = art - 50.0; vColor.rgb = livree; }\n#endif')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvOrt = position;\n' + (kopf.b ?? ''))
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n#ifdef USE_INSTANCING\nvWelt = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;\n#else\nvWelt = (modelMatrix * vec4(transformed, 1.0)).xyz;\n#endif\nvDunst = dunstWert(vWelt - cameraPosition);');
    s.fragmentShader = s.fragmentShader.replace('#include <lights_physical_pars_fragment>', '#include <lights_physical_pars_fragment>\n' + MATT).replace('#include <normal_pars_fragment>', '#include <normal_pars_fragment>\n' + KOPF_F + (kopf.f ?? ''))
      .replace('#include <normal_fragment_maps>', mitte + WITTERUNG)
      .replace('#include <opaque_fragment>', 'if (lampen > 0) outgoingLight += diffuseColor.rgb * lampenLicht(vWelt, inverseTransformDirection(normal, viewMatrix));\noutgoingLight = mix(outgoingLight, vDunst.rgb, vDunst.a);\n#include <opaque_fragment>');
  };
  return m;
}
const BAUTEIL = /* glsl */`
{
  int L = int(vArt + 0.5); vec3 a = abs(vObjN), dx = dFdx(vOrt), dy = dFdy(vOrt); vec2 uv, ux, uy;
  if (a.y > a.x && a.y > a.z) { uv = vOrt.xz; ux = dx.xz; uy = dy.xz; } else if (a.x > a.z) { uv = vOrt.zy; ux = dx.zy; uy = dy.zy; } else { uv = vOrt.xy; ux = dx.xy; uy = dy.xy; }
  float k = skala[L]; uv *= k; ux *= k; uy *= k;
  vec4 f = textureGrad(tFarbe, vec3(uv, vArt), ux, uy), n = textureGrad(tNorm, vec3(uv, vArt), ux, uy);
  diffuseColor.rgb *= f.rgb * 2.0 * mix(0.78, 1.0, n.b);
  roughnessFactor = f.a; metalnessFactor = metall[L];
  normal = beulen(normal, (n.xy * 2.0 - 1.0) * staerke[L], ux, uy);
  if (L == ${ART.licht}) totalEmissiveRadiance += vColor.rgb * mix(0.35, 3.2, nacht);
  if (L == ${ART.fenster} || L == ${ART.glas}) { // Scheiben spiegeln den Himmel; hinter manchen hängt ein heller Vorhang
    vec3 V = normalize(vWelt - cameraPosition), R = reflect(V, inverseTransformDirection(normal, viewMatrix)); float F = 0.13 + 0.75 * pow(1.0 - min(1.0, abs(dot(V, R - V)) * 0.5), 3.0), w = fract(vColor.r * 20.0 + 0.001);
    vec3 S = R.y > 0.0 ? himmelFarbe(R) : mix(vec3(0.2, 0.23, 0.17), himmelFarbe(vec3(R.x, 0.02, R.z)), exp(R.y * 9.0)) * mix(0.1, 1.0, tag); if (L == ${ART.fenster}) { diffuseColor.rgb = mix(vec3(0.028, 0.033, 0.038), vec3(0.24, 0.225, 0.2), step(0.74, fract(w * 23.0)) * (0.35 + 0.65 * fract(w * 57.0))); } totalEmissiveRadiance += S * F * 0.75;
  }
  if (L == ${ART.fenster}) { float w = fract(vColor.r * 20.0 + 0.001); if (w < fensterAn) totalEmissiveRadiance += mix(vec3(1.0, 0.55, 0.2), vec3(1.0, 0.74, 0.42), fract(w * 7.0)) * nacht * (0.26 + 0.42 * fract(w * 13.0)); }
}`;
export const stoff = gemeinsam(new THREE.MeshStandardMaterial({ vertexColors: true }), {}, BAUTEIL);
export const stoffFlotte = gemeinsam(new THREE.MeshStandardMaterial({ vertexColors: true }), {}, BAUTEIL, { LIVREE: 1 });

/** Häuser weit weg: ein Klotz, auf dessen Längswände die Fensterreihen gemalt sind. */
export const klotzStoff = gemeinsam(new THREE.MeshStandardMaterial({ vertexColors: true }), { v: 'varying vec3 vMass;', b: 'vMass = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));', f: 'varying vec3 vMass;' }, BAUTEIL + /* glsl */`
if (int(vArt + 0.5) == ${ART.putz} && vOrt.y < 1.0) {
  bool quer = abs(vObjN.x) > 0.5; float l = quer ? vMass.z : vMass.x; vec2 p = vec2((quer ? vOrt.z : vOrt.x) + 0.5, vOrt.y) * vec2(l, vMass.y), T = vec2(l / max(1.0, floor(l / 2.7)), vMass.y / max(1.0, floor(vMass.y / 2.95))), q = fract(p / T), d = fwidth(p) / T, m = clamp((vec2(0.2, 0.25) - abs(q - vec2(0.5, 0.54))) / max(d, 1e-4) + 0.5, 0.0, 1.0);
  float a = m.x * m.y * (quer ? 0.0 : 1.0) * step(0.0, vOrt.y), z = fract(sin(dot(floor(p / T), vec2(12.9898, 78.233)) + vColor.r * 91.0 + vMass.x * 3.7) * 43758.5); a = mix(a, 0.19 * (quer ? 0.0 : 1.0), smoothstep(0.35, 0.8, max(d.x, d.y)));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.055, 0.07, 0.085) + 0.13 * step(0.7, z), a * 0.92); totalEmissiveRadiance += a * (z < fensterAn * 0.8 ? vec3(1.0, 0.64, 0.3) * nacht * 0.5 : vec3(0.0));
}`, { LIVREE: 1 });
/** Dachhaut der Bahnhofshallen: von unten hell durchscheinend; auf = 1 blendet sie aus, damit man die Gleise sieht. */
export const hallenStoff = gemeinsam(new THREE.MeshStandardMaterial({ vertexColors: true }), { f: 'uniform float auf;' }, 'if (auf > 0.0 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) < auf) discard;\n' + BAUTEIL + 'if (vObjN.y < -0.05) totalEmissiveRadiance += vColor.rgb * (tag * 0.62 + nacht * 0.05);\n');

/** Gelände: Gewichte je Ecke (Erde, Fels, Sand, Schotter), Übergänge nach Texturhöhe. */
const gelaende = loecher => gemeinsam(new THREE.MeshStandardMaterial({ vertexColors: true }), {
  v: 'attribute vec4 gewicht; varying vec4 vGew;', b: 'vGew = gewicht;',
  f: /* glsl */`
varying vec4 vGew; uniform vec3 loch[6]; uniform vec2 lochRichtung[6];
uniform vec4 mittel[${LISTE.length}]; uniform vec2 feinBis; float fein;
/** Eine Bodenschicht; in der Ferne genügt ihr Mittelwert. */
void lage(int L, vec2 p, float k, vec2 dx, vec2 dy, inout vec4 f, inout vec4 n) {
  f = vec4(mittel[L].rgb, 1.0); n = vec4(0.5, 0.5, mittel[L].a, 1.0);
  if (fein > 0.0) { vec3 u = vec3(p * k, float(L)); f = mix(f, textureGrad(tFarbe, u, dx * k, dy * k), fein); n = mix(n, textureGrad(tNorm, u, dx * k, dy * k), fein); }
}`,
}, /* glsl */`
{
  #ifdef LOCH
  for (int i = 0; i < 6; i++) { // Tunnelöffnungen
    vec3 d = vWelt - loch[i]; float u = dot(d.xz, lochRichtung[i]), v = abs(dot(d.xz, vec2(-lochRichtung[i].y, lochRichtung[i].x)));
    if (u > -4.0 && u < 7.0 && v < 2.6 && d.y > -0.3 && d.y < 4.75 - v * v * 0.2) discard;
  }
  #endif
  float weg = length(vWelt - cameraPosition); fein = 1.0 - smoothstep(feinBis.x, feinBis.y, weg);
  vec2 p = vWelt.xz, dx = dFdx(p), dy = dFdy(p); vec4 f, n, f2, n2; float gross;
  gross = texture(tNorm, vec3(p * 0.012, ${ART.glatt}.0)).b * 0.6 + texture(tNorm, vec3(p.yx * 0.032, ${ART.erde}.0)).b * 0.4;
  lage(${ART.gras}, p, 0.31, dx, dy, f, n);
  #ifndef GROB
  { mat2 D = mat2(0.8, 0.6, -0.6, 0.8); lage(${ART.gras}, D * p, 0.0825, D * dx, D * dy, f2, n2); f = mix(f, f2, 0.42); n = mix(n, n2, 0.35); }
  #endif
  vec3 farbe = diffuseColor.rgb * f.rgb * 2.0 * (0.74 + gross * 0.52); float rau = 0.95, h = n.b; vec2 b = (n.xy * 2.0 - 1.0) * 0.8;
  vec4 g = vGew;
  g.x += smoothstep(0.62, 0.8, gross) * 0.25;
  if (g.x > 0.01) { lage(${ART.erde}, p, 0.29, dx, dy, f, n); float w = smoothstep(0.28, 0.72, g.x + (n.b - h) * 0.55); farbe = mix(farbe, vec3(0.235, 0.165, 0.1) * f.rgb * 2.0, w); b = mix(b, (n.xy * 2.0 - 1.0), w); h = mix(h, n.b, w); }
  if (g.z > 0.01) { lage(${ART.sand}, p, 0.28, dx, dy, f, n); float w = smoothstep(0.25, 0.75, g.z + (n.b - h) * 0.4); farbe = mix(farbe, mix(vec3(0.5, 0.4, 0.245), vec3(0.17, 0.15, 0.1), smoothstep(0.35, -0.6, vWelt.y)) * f.rgb * 2.0, w); b = mix(b, (n.xy * 2.0 - 1.0) * 0.6, w); h = mix(h, n.b, w); rau = mix(rau, mix(0.35, 0.95, smoothstep(0.1, 0.6, vWelt.y)), w); }
  if (g.y > 0.01) { vec3 a = abs(vObjN); vec2 q = a.y > 0.72 ? p : (a.x > a.z ? vWelt.zy : vWelt.xy); vec2 qx = dFdx(q), qy = dFdy(q); lage(${ART.fels}, q, 0.13, qx, qy, f, n); f2 = textureGrad(tFarbe, vec3((q + 3.7) * 0.037, ${ART.fels}.0), qx * 0.037, qy * 0.037); n2 = textureGrad(tNorm, vec3((q + 3.7) * 0.037, ${ART.fels}.0), qx * 0.037, qy * 0.037); float w = smoothstep(0.3, 0.6, g.y + (n.b - h) * 0.5); farbe = mix(farbe, vec3(0.3, 0.285, 0.26) * f.rgb * f2.rgb * 4.4, w); b = mix(b, (n.xy * 2.0 - 1.0) * 1.2 + (n2.xy * 2.0 - 1.0), w); h = mix(h, n.b, w); rau = mix(rau, 0.86, w); }
  if (g.w > 0.01) { lage(${ART.schotter}, p, 0.5, dx, dy, f, n); float w = smoothstep(0.35, 0.65, g.w + (n.b - h) * 0.5); farbe = mix(farbe, vec3(0.27, 0.245, 0.215) * f.rgb * 2.0, w); b = mix(b, (n.xy * 2.0 - 1.0) * 1.3, w); }
  diffuseColor.rgb = farbe * mix(0.72, 1.0, h); roughnessFactor = rau; metalnessFactor = 0.0;
  if (fein > 0.0 || g.y > 0.01) normal = beulen(normal, b, dx, dy);
}`, loecher ? { LOCH: 1 } : {});
/** Der Boden ohne Ausschnitte ist deckend, das spart dem Grafikchip verdeckte Flächen; mit Ausschnitten nur an Tunneln. */
export const stoffGelaende = gelaende(false), stoffGelaendeLoch = gelaende(true);
export { gemeinsam };
/** Rechenaufwand der Oberflächen: 0 volle Güte, 1 matter Boden und einfache Schatten, 2 zusätzlich weniger Bodenschichten. */
export function stoffStufe(n, weitere = []) {
  uni.feinBis.value.set(...[[260, 380], [170, 260], [90, 150]][n]);
  const setze = (m, d) => { for (const k of ['EINFACH', 'MATT', 'GROB']) delete m.defines[k]; Object.assign(m.defines, d); m.needsUpdate = true; };
  for (const m of [stoffGelaende, stoffGelaendeLoch]) setze(m, { ...(n ? { EINFACH: 1, MATT: 1 } : {}), ...(n > 1 ? { GROB: 1 } : {}) });
  for (const t of [uni.tFarbe.value, uni.tNorm.value]) { const a = n ? 2 : 4; if (t && t.anisotropy !== a) { t.anisotropy = a; t.needsUpdate = true; } }
}

// ---------- Vereinfachte Stellvertreter ----------
// Nahe, feine Teile werden im Schatten und im Spiegelbild durch ihre einfache Fassung ersetzt.
export const vertreter = new Set();
export function vertreten(nah, geometrie, material = nah.material) {
  const e = new THREE.InstancedMesh(geometrie, material, 1);
  e.instanceMatrix = nah.instanceMatrix; e.count = 0; e.frustumCulled = false; e.castShadow = true; e.receiveShadow = true;
  nah.castShadow = false; nah.layers.set(1);
  const an = () => { e.count = nah.visible ? nah.count : 0; }, aus = () => { e.count = 0; };
  e.onBeforeShadow = an; e.onAfterShadow = aus; e.spiegeln = { an, aus };
  vertreter.add(e); e.addEventListener('dispose', () => vertreter.delete(e));
  return e;
}
