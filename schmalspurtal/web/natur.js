// Bäume, Büsche, Steine und Gras. Nahe Bäume haben viele Blattflächen, ferne wenige große.
import * as THREE from 'three';
import { zufall, misch, weich, zusammen } from './form.js';
import { gemeinsam, stoff, uni, vertreten } from './stoffe.js';
import { Form } from './form.js';
import { DECKE } from './erde.js';
import { U } from './ursprung.js';

const Z = 256, SPALTEN = 4, ZEILEN = 2;
const FELD = { fichte: 0, buche: 1, birke: 2, kiefer: 3, busch: 4, gras: 5, blume: 6, rinde: 7 };

// ---------- Blattbilder ----------
function atlas() {
  const c = document.createElement('canvas'); c.width = Z * SPALTEN; c.height = Z * ZEILEN;
  const g = c.getContext('2d', { willReadFrequently: true }), r = zufall(7), grund = {};
  const in_ = (n, f) => { const i = FELD[n]; g.save(); g.beginPath(); g.rect((i % SPALTEN) * Z, Math.floor(i / SPALTEN) * Z, Z, Z); g.clip(); g.translate((i % SPALTEN) * Z, Math.floor(i / SPALTEN) * Z); f(); g.restore(); };
  const gruen = (h, s, l, v = 8) => `hsl(${h + (r() - 0.5) * 12},${s + (r() - 0.5) * 12}%,${l + (r() - 0.5) * v * 2}%)`;
  const strich = (x, y, a, l, b, f) => { g.strokeStyle = f; g.lineWidth = b; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); };
  const blatt = (x, y, a, l, b, f) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = f; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(l * 0.4, -b, l, 0); g.quadraticCurveTo(l * 0.4, b, 0, 0); g.fill(); g.strokeStyle = 'rgba(210,230,150,.28)'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(0, 0); g.lineTo(l * 0.9, 0); g.stroke(); g.restore(); };
  g.lineCap = 'round';
  in_('fichte', () => { // Zweig wächst von unten (Stamm) nach oben
    grund.fichte = [44, 70, 34];
    strich(128, 252, -Math.PI / 2, 236, 5, '#4b3a26');
    const zweig = (x, y, a, l) => { strich(x, y, a, l, 2.2, '#4d4028'); for (let t = 0; t < l; t += 2.1) for (const s of [-1, 1]) { const px = x + Math.cos(a) * t, py = y + Math.sin(a) * t; strich(px, py, a + s * (0.75 + r() * 0.35), 7 + r() * 5, 1.5, gruen(112, 30, 19 + 15 * (t / l), 6)); } };
    for (let y = 238; y > 20; y -= 19) { const l = (22 + 84 * Math.sin(Math.PI * Math.pow((y - 8) / 246, 0.75))) * (0.75 + r() * 0.4); zweig(128, y, -Math.PI / 2 - 0.85 - r() * 0.2, l); zweig(128, y - 8, -Math.PI / 2 + 0.85 + r() * 0.2, l * (0.8 + r() * 0.3)); }
    zweig(128, 40, -Math.PI / 2, 30);
  });
  const laub = (n, h, s, l, gr, zahl) => in_(n, () => {
    for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28 + r(); strich(128, 128, a, 60 + r() * 40, 2.4, '#55432c'); }
    for (let i = 0; i < zahl; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * 106, x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d; blatt(x, y, a + (r() - 0.5) * 2.4, gr * (0.7 + r() * 0.6), gr * 0.42, gruen(h, s, l + 14 * (i / zahl) - 4, 5)); }
  });
  grund.buche = [62, 92, 34]; laub('buche', 92, 48, 27, 25, 210);
  grund.birke = [96, 122, 48]; laub('birke', 78, 46, 36, 15, 300);
  grund.busch = [58, 84, 36]; laub('busch', 98, 38, 25, 17, 320);
  in_('kiefer', () => {
    grund.kiefer = [56, 80, 50];
    for (let i = 0; i < 40; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * 88, x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d; for (let k = 0; k < 26; k++) strich(x, y, r() * 6.283, 14 + r() * 16, 1.7, gruen(128, 26, 22 + 14 * (i / 40), 6)); }
  });
  const halme = (zahl, f) => { for (let i = 0; i < zahl; i++) { const x = 20 + r() * 216, l = 90 + r() * 140, n = (r() - 0.5) * 80; g.fillStyle = f(); g.beginPath(); g.moveTo(x - 4, 256); g.quadraticCurveTo(x + n * 0.2, 256 - l * 0.6, x + n, 256 - l); g.quadraticCurveTo(x + n * 0.3 + 5, 256 - l * 0.5, x + 5, 256); g.fill(); } };
  in_('gras', () => { grund.gras = [176, 184, 150]; halme(46, () => gruen(76, 14, 66, 13)); });
  in_('blume', () => { grund.blume = [84, 112, 44]; halme(26, () => gruen(92, 42, 33, 8)); const f = ['#f5f2e2', '#f3cf3b', '#c95a86', '#f5f2e2', '#8f7ad0']; for (let i = 0; i < 9; i++) { const x = 24 + r() * 208, y = 40 + r() * 130, c0 = f[i % 5]; strich(x, y, Math.PI / 2, 210 - y, 2, '#5c7a34'); for (let k = 0; k < 7; k++) blatt(x, y, k / 7 * 6.28, 15, 6, c0); g.fillStyle = '#d99a1c'; g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); } });
  in_('rinde', () => { grund.rinde = [120, 105, 85]; g.fillStyle = '#8a7a66'; g.fillRect(0, 0, Z, Z); for (let i = 0; i < 420; i++) { const x = r() * Z, y = r() * Z; strich(x, y, Math.PI / 2 + (r() - 0.5) * 0.25, 18 + r() * 40, 2 + r() * 3, `rgba(${r() > 0.5 ? '40,30,22' : '190,172,146'},.32)`); } });
  // Durchsichtige Pixel bekommen die Blattfarbe, sonst entstehen dunkle Säume.
  const d = g.getImageData(0, 0, c.width, c.height), a = new Uint8Array(d.data.length);
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) {
    const k = (y * c.width + x) * 4, n = Object.keys(FELD)[Math.floor(y / Z) * SPALTEN + Math.floor(x / Z)], q = ((c.height - 1 - y) * c.width + x) * 4, t = d.data[k + 3] / 255;
    for (let i = 0; i < 3; i++) a[q + i] = d.data[k + i] * t + grund[n][i] * (1 - t);
    a[q + 3] = d.data[k + 3];
  }
  const t = new THREE.DataTexture(a, c.width, c.height);
  Object.assign(t, { colorSpace: THREE.SRGBColorSpace, magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, anisotropy: 4, needsUpdate: true });
  return t;
}

// ---------- Baumformen ----------
class Laub {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.a = []; }
  karte(feld, mitte, rechts, hoch, normal, hell) {
    const x0 = (FELD[feld] % SPALTEN + 0.01) / SPALTEN, x1 = (FELD[feld] % SPALTEN + 0.99) / SPALTEN, z = Math.floor(FELD[feld] / SPALTEN), y0 = 1 - (z + 0.99) / ZEILEN, y1 = 1 - (z + 0.01) / ZEILEN;
    const e = (s, t) => [mitte.x + rechts.x * s + hoch.x * t, mitte.y + rechts.y * s + hoch.y * t, mitte.z + rechts.z * s + hoch.z * t];
    const E = [[-1, -1, x0, y0], [1, -1, x1, y0], [1, 1, x1, y1], [-1, 1, x0, y1]];
    for (const i of [0, 1, 2, 0, 2, 3]) { this.p.push(...e(E[i][0], E[i][1])); this.u.push(E[i][2], E[i][3]); this.n.push(normal.x, normal.y, normal.z); this.c.push(hell, hell, hell); this.a.push(1); }
  }
  stamm(a, b, r0, r1, f, n = 6) {
    const d = new THREE.Vector3().subVectors(b, a), l = d.length(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), v = new THREE.Vector3(), c = new THREE.Color(f);
    const x0 = 3.03 / 4, x1 = 3.97 / 4;
    const e = (i, t) => { const w = i / n * Math.PI * 2, r = misch(r0, r1, t); v.set(Math.cos(w) * r, l * t, Math.sin(w) * r).applyQuaternion(q).add(a); const m = new THREE.Vector3(Math.cos(w), 0, Math.sin(w)).applyQuaternion(q); this.p.push(v.x, v.y, v.z); this.n.push(m.x, m.y, m.z); this.u.push(misch(x0, x1, (i % 3) / 3), 0.02 + t * 0.46); this.c.push(c.r, c.g, c.b); this.a.push(0); };
    for (let i = 0; i < n; i++) { e(i, 0); e(i, 1); e(i + 1, 1); e(i, 0); e(i + 1, 1); e(i + 1, 0); }
  }
  geometrie() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('art', new THREE.Float32BufferAttribute(this.a, 1));
    return zusammen(g);
  }
}
const V = (x, y, z) => new THREE.Vector3(x, y, z);
function fichte(fein, seed) {
  const b = new Laub(), r = zufall(seed), H = 10.5, W = fein ? 21 : 6;
  if (fein) b.stamm(V(0, -0.4, 0), V(0, H * 0.96, 0), 0.24, 0.03, '#a08468');
  for (let i = 0; i < W; i++) {
    const t = i / W, y = misch(1.1, H * 0.93, Math.pow(t, 0.92)), l = misch(2.75, 0.55, Math.pow(t, 0.85)) * (0.9 + r() * 0.2), n = fein ? (t > 0.75 ? 4 : 6) : 5;
    for (let k = 0; k < n; k++) {
      const w = (k + (i % 2) * 0.5 + (r() - 0.5) * 0.35) / n * Math.PI * 2, fall = misch(-0.5, 0.35, t) + (r() - 0.5) * 0.34, aus = V(Math.cos(w) * Math.cos(fall), Math.sin(fall), Math.sin(w) * Math.cos(fall)), quer = V(-Math.sin(w), (r() - 0.5) * 1.5, Math.cos(w)).normalize();
      const L = l * (fein ? 1 : 1.18), m = V(0, y + (r() - 0.5) * 0.35, 0).addScaledVector(aus, L * 0.5);
      b.karte('fichte', m, quer.multiplyScalar(L * (fein ? 0.36 : 0.6)), aus.clone().multiplyScalar(L * 0.52), V(Math.cos(w), 0.75, Math.sin(w)).normalize(), 0.72 + t * 0.36);
    }
  }
  b.karte('fichte', V(0, H * 0.96, 0), V(0.32, 0, 0), V(0, 0.75, 0), V(0, 1, 0), 1.05); b.karte('fichte', V(0, H * 0.96, 0), V(0, 0, 0.32), V(0, 0.75, 0), V(0, 1, 0), 1.05);
  return b.geometrie();
}
function laubbaum(feld, o, fein, seed) {
  const b = new Laub(), r = zufall(seed), m = V(0, o.mitte, 0);
  if (fein) {
    b.stamm(V(0, -0.4, 0), V(0.1, o.mitte * 0.75, 0), o.dick, o.dick * 0.6, o.rinde, 7);
    for (let i = 0; i < o.aeste; i++) { const w = i / o.aeste * 6.28 + r(), h = o.mitte * (0.55 + r() * 0.3); b.stamm(V(0.05, h, 0), V(Math.cos(w) * o.rx * 0.62, h + o.ry * (0.35 + r() * 0.55), Math.sin(w) * o.rx * 0.62), o.dick * 0.42, 0.04, o.rinde, 4); }
  }
  else if (o.mitte > 7) b.stamm(V(0, -0.4, 0), V(0.05, o.mitte, 0), o.dick, o.dick * 0.7, o.rinde, 3);
  const n = fein ? o.karten : 15, g = o.gr * (fein ? 1 : 1.75);
  for (let i = 0; i < n; i++) {
    const h = 1 - 2 * (i + 0.5) / n, w = i * 2.39996 + r() * 0.5, q = Math.sqrt(1 - h * h), d = V(Math.cos(w) * q, h, Math.sin(w) * q), tief = fein && i % 4 === 0 ? 0.5 : 0.82 + r() * 0.16, buckel = 1 + Math.sin(w * 3 + h * 5) * 0.1;
    const p = V(d.x * o.rx * tief * buckel, d.y * o.ry * tief * buckel, d.z * o.rx * tief * buckel).add(m);
    const blick = d.clone().add(V((r() - 0.5) * 1.3, (r() - 0.5) * 1.3, (r() - 0.5) * 1.3)).normalize(), re = V(0, 1, 0).cross(blick).normalize(), ho = blick.clone().cross(re), s = g * (0.8 + r() * 0.45);
    b.karte(feld, p, re.multiplyScalar(s), ho.multiplyScalar(s), d.clone().add(V(0, 0.45, 0)).normalize(), (0.62 + (d.y * 0.5 + 0.5) * 0.45) * (tief < 0.6 ? 0.7 : 1));
  }
  return b.geometrie();
}
const ARTEN = {
  fichte: f => fichte(f, 3), fichte2: f => fichte(f, 17),
  kiefer: f => laubbaum('kiefer', { mitte: 7.6, rx: 1.9, ry: 1.5, dick: 0.24, rinde: '#c98a5c', aeste: 6, karten: 40, gr: 0.95 }, f, 5),
  buche: f => laubbaum('buche', { mitte: 5, rx: 2.7, ry: 2.6, dick: 0.3, rinde: '#b8b0a2', aeste: 7, karten: 88, gr: 0.9 }, f, 9),
  birke: f => laubbaum('birke', { mitte: 5.3, rx: 1.65, ry: 2.7, dick: 0.15, rinde: '#f4f1ea', aeste: 6, karten: 66, gr: 0.72 }, f, 12),
  busch: f => laubbaum('busch', { mitte: 0.75, rx: 1.1, ry: 0.8, dick: 0.06, rinde: '#8a7a60', aeste: 3, karten: 20, gr: 0.62 }, f, 21),
};

const feldIst = l => l.map(n => `f == ${FELD[n]}`).join(' || ');
/** Laub färbt sich im Herbst und fällt im Winter; Nadeln bleiben grün, Gras wird blass. */
const JAHRESZEIT = `if (herbst > 0.01 || kahl > 0.01) {
  int f = int(vMapUv.x * ${SPALTEN}.0) + int((1.0 - vMapUv.y) * ${ZEILEN}.0) * ${SPALTEN}; float hell = dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1));
  if (${feldIst(['buche', 'birke', 'busch'])}) {
    diffuseColor.rgb = mix(diffuseColor.rgb, hell * 2.1 * mix(vec3(1.0, 0.66, 0.13), vec3(0.95, 0.3, 0.09), smoothstep(0.25, 0.95, vBaum + (f == ${FELD.birke} ? -0.5 : 0.0))), herbst * (0.72 + 0.28 * vBaum));
    float h = fract(sin(dot(floor(vMapUv * vec2(${SPALTEN * 26}.0, ${ZEILEN * 26}.0)), vec2(12.9898, 78.233))) * 43758.5453); if (h < kahl * 0.66) discard; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.155, 0.12), kahl * 0.9);
  } else if (${feldIst(['gras', 'blume'])}) diffuseColor.rgb = mix(diffuseColor.rgb, hell * vec3(1.7, 1.45, 0.85), herbst * 0.5);
}`;
function laubStoff(karte, gras) {
  const m = new THREE.MeshStandardMaterial({ map: karte, vertexColors: true, alphaTest: gras ? 0.32 : 0.4, side: THREE.DoubleSide, roughness: 0.86 });
  m.alphaToCoverage = !gras; m.defines = { ...m.defines, MATT: 1, EINFACH: 1 };
  // Der Alphakanal des Bildes muss 1 bleiben, sonst scheint die Seite durch die Blattränder.
  Object.assign(m, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor });
  gemeinsam(m, {
    v: 'uniform float zeit, waldWeite; varying float vBaum;', f: 'uniform float herbst, kahl; varying float vBaum;',
    b: 'vBaum = fract(instanceMatrix[3].x * 0.73725 + instanceMatrix[3].z * 0.41325);' + (gras ? 'float w0 = position.y * position.y * 1.4; vec2 o0 = instanceMatrix[3].xz; transformed.xz += vec2(sin(zeit * 1.9 + o0.x * 0.35 + o0.y * 0.2), cos(zeit * 1.5 + o0.y * 0.4)) * w0 * 0.16;'
      : 'vec2 o0 = instanceMatrix[3].xz; transformed *= 1.0 - smoothstep(waldWeite * 0.86, waldWeite, distance(o0, cameraPosition.xz)); float w0 = position.y * 0.1; transformed.xz += vec2(sin(zeit * 0.9 + o0.x * 0.06 + o0.y * 0.03), cos(zeit * 0.7 + o0.y * 0.07)) * w0 * w0 * 0.1; if (art > 0.5) transformed += vec3(sin(zeit * 2.6 + position.y * 2.1 + position.x * 3.0 + o0.x), sin(zeit * 2.1 + position.z * 3.1 + o0.y), cos(zeit * 2.3 + position.x * 2.7 + o0.x)) * 0.035;'),
  }, '');
  const alt = m.onBeforeCompile;
  m.onBeforeCompile = s => {
    alt(s);
    // Blätter behalten auf beiden Seiten dieselbe, weiche Normale und lassen Gegenlicht durch.
    s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n{ vec2 g0 = vMapUv * vec2(1024.0, 512.0), gx = dFdx(g0), gy = dFdy(g0); diffuseColor.a *= 1.0 + max(0.0, 0.5 * log2(max(dot(gx, gx), dot(gy, gy)))) * 0.3; }\n' + JAHRESZEIT)
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nif (vArt > 0.5) normal = normalize(vNormal);')
      .replace('outgoingLight = mix(outgoingLight, vDunst.rgb', 'if (vArt > 0.5) { vec3 blick = normalize(vWelt - cameraPosition); outgoingLight += diffuseColor.rgb * vec3(1.0, 0.95, 0.5) * pow(max(dot(blick, sonne), 0.0), 3.0) * 0.3 * tag; }\noutgoingLight = mix(outgoingLight, vDunst.rgb');
  };
  m.customProgramCacheKey = () => gras ? 'gras' : 'laub';
  return m;
}

const ALLE = [...Object.keys(ARTEN), 'stein'];
let bild = null, form = null, stein = null;
function steinForm() {
  if (stein) return stein;
  const f = new Form('fels'), s = new THREE.IcosahedronGeometry(0.6, 2), a = s.attributes.position;
  for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i), k = 1 + Math.sin(x * 5 + 1) * 0.14 + Math.sin(z * 6 + y * 4) * 0.13; a.setXYZ(i, x * k * 1.25, y * k * 0.7, z * k); }
  s.computeVertexNormals(); f.koerper(s, 0, 0.12, 0, '#9d978b');
  return stein = f.geometrie();
}
export class Natur {
  constructor(gruppe, welt) {
    this.welt = welt; this.nahWeite = 70; this.schattenWeite = 200; this.grasZahl = 6000; this.netze = {}; this.weite = 560; this.felder = new Set(); this.ort = new THREE.Vector3(1e9, 0, 0); this.grasOrt = new THREE.Vector3(1e9, 0, 0);
    bild ??= atlas();
    form ??= Object.fromEntries(Object.entries(ARTEN).map(([n, f]) => [n, [f(true), f(false)]]));
    const m = laubStoff(bild, false);
    this.gruppe = gruppe; this.material = m;
    const g = new Laub();
    for (const [i, f] of ['gras', 'gras', 'blume'].entries()) { const w = i * 1.05; if (i < 2) g.karte(f, V(0, 0.3, 0), V(Math.cos(w) * 0.42, 0, Math.sin(w) * 0.42), V(0, 0.32, 0), V(0, 1, 0), 1); }
    this.gras = new THREE.InstancedMesh(g.geometrie(), laubStoff(bild, true), 9000);
    this.gras.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(27000), 3);
    const h = new Laub(); for (const w of [0.3, 1.9]) h.karte('blume', V(0, 0.34, 0), V(Math.cos(w) * 0.4, 0, Math.sin(w) * 0.4), V(0, 0.36, 0), V(0, 1, 0), 1);
    this.blumen = new THREE.InstancedMesh(h.geometrie(), this.gras.material, 900);
    this.blumen.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(2700).fill(0.85), 3);
    for (const q of [this.gras, this.blumen]) { q.frustumCulled = false; q.receiveShadow = true; q.count = 0; q.layers.set(1); gruppe.add(q); }
    for (const n of ALLE) {
      const paar = n === 'stein' ? [steinForm(), null] : form[n];
      this.netze[n] = paar.map((g, i) => {
        if (!g) return null;
        const q = new THREE.InstancedMesh(g, n === 'stein' ? stoff : m, i ? 4200 : n === 'stein' ? 900 : 1100);
        q.castShadow = q.receiveShadow = true; q.frustumCulled = false; q.count = 0; gruppe.add(q);
        if (i) { q.onBeforeShadow = (_, __, ___, k) => { q.voll = q.count; q.count = k === this.nahKamera ? Math.min(q.schatten, q.schattenNah ?? 1e9) : q.schatten; }; q.onAfterShadow = () => { q.count = q.voll; }; } // weit weg fällt kein sichtbarer Schatten
        return q;
      });
      if (n === 'stein') this.netze[n][0].layers.set(1); else gruppe.add(vertreten(this.netze[n][0], form[n][1]));
    }
  }
  /** Lässt auf einem Feld Pflanzen und Steine wachsen; Wald steht dort, wo er in Wirklichkeit steht. */
  saeen(f) {
    const W = this.welt, E = W.erde, T = 4.35, n = 23, l = Object.fromEntries(ALLE.map(a => [a, []]));
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const a = f.i * n + i, b = f.j * n + j, p = E.wurf(a, b, 20), x = f.i * 100 + (i + 0.1 + E.wurf(a, b, 21) * 0.8) * T, z = f.j * 100 + (j + 0.1 + E.wurf(a, b, 22) * 0.8) * T, was = E.decke(x, z);
      const g = 0.6 + E.wurf(a, b, 23) * 0.8, d = E.wurf(a, b, 24) * 6, dicht = was === DECKE.wald ? 0.52 : was === DECKE.ort ? 0.1 : was === DECKE.heide ? 0.06 : was === DECKE.gruen ? 0.05 : was === DECKE.feld ? 0.012 : was === DECKE.werk ? 0.02 : 0.004;
      if (p < dicht) {
        if (E.trocken(x, z) < 2.5 || W.haeuser.steht(f, x, z, 4) || W.gleise?.nah(x, z, 5.5) || W.strassen?.nah(x, z, 2.2) || W.tram?.nah(x, z, 3.2)) continue;
        // Erzgebirge und Elbsandstein: Fichten; Lausitz und Dübener Heide: Kiefern auf Sand; sonst Laubwald
        if (W.gleisbild?.bebaut(x, z, 4)) continue;
        const h = E.raster(x, z), berg = weich(310, 525, h), sand = weich(220, 150, h) * weich(-95000, -35000, x) * 0.75, q = E.wurf(a, b, 25), m = E.rausch(x / 60, z / 60 + 70), nadel = was === DECKE.wald && m > 0.62 - berg * 0.55 - sand * 0.45;
        l[nadel ? (q < sand * 0.9 ? 'kiefer' : q < 0.55 ? 'fichte' : 'fichte2') : q < 0.68 ? 'buche' : 'birke'].push(x, z, (0.72 + g * 0.42) * (was === DECKE.ort ? 0.72 : 1), d);
      } else if (p > 0.955 && was !== DECKE.werk && was !== DECKE.gleisfeld && was !== DECKE.tagebau && E.rausch(x / 30 + 12, z / 30 + 44) > 0.42 && E.trocken(x, z) > 1 && !W.haeuser.steht(f, x, z, 3) && !W.tram?.nah(x, z, 3) && !W.gleise?.nah(x, z, 4) && !W.strassen?.nah(x, z, 1.8) && !W.gleisbild?.bebaut(x, z, 2)) l.busch.push(x, z, g, d);
      else if (p > 0.95 && p < (was === DECKE.wald && E.raster(x, z) > 200 ? 0.965 : 0.952) && !W.haeuser.steht(f, x, z, 3) && !W.gleise?.nah(x, z, 3.5) && !W.strassen?.nah(x, z, 1.2) && !W.tram?.nah(x, z, 2.2) && !W.gleisbild?.bebaut(x, z, 1.5)) l.stein.push(x, z, g * (0.5 + E.wurf(a, b, 26) * 1.3), d);
    }
    f.pflanzen = {};
    for (const a of ALLE) { const L = l[a], k = L.length / 4; if (k) f.pflanzen[a] = { L: new Float32Array(L), M: new Float32Array(k * 16), n: k }; }
    this.felder.add(f); this.stellen(f); this.ort.x = 1e9;
  }
  weg(f) { this.felder.delete(f); f.pflanzen = null; }
  /** Stellt die Pflanzen eines Felds auf den Boden, auch nach Geländeänderungen. */
  stellen(f) {
    const o = new THREE.Object3D(), W = this.welt;
    for (const [a, q] of Object.entries(f.pflanzen)) for (let i = 0; i < q.n; i++) {
      const x = q.L[i * 4], z = q.L[i * 4 + 1], g = q.L[i * 4 + 2], d = q.L[i * 4 + 3], y = W.hoehe(x, z), da = W.naeheBei(x, z) >= 4.4;
      if (a === 'stein') { o.position.set(x, y - 0.1 * g, z); o.rotation.set(d, d * 3, 0); o.scale.setScalar(g); } else { o.position.set(x, y - 0.1, z); o.rotation.set((d % 0.1) - 0.05, d, 0); o.scale.set(g, g * (0.92 + (d % 0.17)), g); }
      o.updateMatrix(); o.matrix.toArray(q.M, i * 16); q.M[i * 16 + 15] = da ? 1 : 0;
    }
  }
  aktuell(blick, ziel, kamera) {
    const p = kamera.position;
    if (this.nr !== blick.nr || this.ort.x > 1e8) {
      this.nr = blick.nr; this.ort.copy(p);
      const R = this.nahWeite ** 2, S = this.schattenWeite ** 2, W = this.weite ** 2, z = Object.fromEntries(ALLE.map(n => [n, [0, 0]]));
      // Ferne Bäume mit Schatten kommen zuerst, damit sich ihre Zahl im Schattenbild begrenzen lässt.
      const nahe = [], weite = [];
      for (const f of this.felder) { const x = f.i * 100 + 50, q = f.j * 100 + 50, d = Math.hypot(x - p.x, q - p.z); if (d > this.weite + 71 || (d > 115 && !blick.sieht(x, f.hoehen[924] + 4, q, 80))) continue; if (d < this.schattenWeite + 71) nahe.push(f); if (d > this.schattenWeite - 71) weite.push(f); }
      // Von vorn nach hinten, damit verdeckte Blätter nicht berechnet werden
      const nach = (a, b) => (a.i * 100 + 50 - p.x) ** 2 + (a.j * 100 + 50 - p.z) ** 2 - (b.i * 100 + 50 - p.x) ** 2 - (b.j * 100 + 50 - p.z) ** 2; nahe.sort(nach); weite.sort(nach);
      for (const [runde, felder] of [[0, nahe], [1, weite]]) {
        let grenzeNah = !runde;
        for (const f of felder) {
          // Ab hier wirft nichts mehr einen Schatten in den nahen Bereich
          if (grenzeNah && Math.hypot(f.i * 100 + 50 - p.x, f.j * 100 + 50 - p.z) - 71 > this.schattenNah) { grenzeNah = false; for (const n of ALLE) if (this.netze[n][1]) this.netze[n][1].schattenNah = z[n][1]; }
          for (const n in f.pflanzen) {
          const q = f.pflanzen[n].M, N = f.pflanzen[n].n, [nah, fern] = this.netze[n], A = nah.instanceMatrix.array, B = fern?.instanceMatrix.array, c = z[n], grenze = n === 'stein' ? 19600 : n === 'busch' ? Math.min(W, R * 9) : W;
          for (let k = 0; k < N * 16; k += 16) {
            if (!q[k + 15]) continue;
            const x = q[k + 12], y = q[k + 13], u = q[k + 14], dx = x - p.x, dy = y - p.y, dz = u - p.z, d = dx * dx + dy * dy + dz * dz;
            if (d > grenze || (d < S) !== !runde || (d > 1600 && !blick.sieht(x, y + 4, u, 7))) continue;
            let Z, i; if (d < R || !B) { if (c[0] >= nah.instanceMatrix.count) continue; Z = A; i = c[0]++ * 16; } else { if (c[1] >= 4200) continue; Z = B; i = c[1]++ * 16; }
            for (let e = 0; e < 16; e++) Z[i + e] = q[k + e]; Z[i + 12] -= U.x; Z[i + 14] -= U.z;
          }
        }
        }
        if (grenzeNah) for (const n of ALLE) if (this.netze[n][1]) this.netze[n][1].schattenNah = z[n][1];
        if (!runde) for (const n of ALLE) if (this.netze[n][1]) this.netze[n][1].schatten = z[n][1];
      }
      for (const n of ALLE) this.netze[n].forEach((q, i) => { if (!q) return; const k = z[n][i]; q.count = k; q.visible = k > 0; q.instanceMatrix.clearUpdateRanges(); q.instanceMatrix.addUpdateRange(0, k * 16); q.instanceMatrix.needsUpdate = true; });
    }
    // Gras in einem Kreis um den Blickpunkt
    const hoch = p.y - this.welt.hoehe(p.x, p.z), an = this.grasZahl > 0 && hoch < 46 && uni.schnee.value < 0.6;
    this.gras.visible = this.blumen.visible = an;
    if (!an) return;
    const dx = ziel.x - p.x, dz = ziel.z - p.z, d = Math.hypot(dx, dz) || 1, v = Math.min(d, 26), mx = p.x + dx / d * v, mz = p.z + dz / d * v;
    if (Math.hypot(mx - this.grasOrt.x, mz - this.grasOrt.z) < 4) return;
    this.grasOrt.set(mx, 0, mz);
    const E = 0.78, r = Math.sqrt(this.grasZahl * E * E / Math.PI), W = this.welt, M = this.gras.instanceMatrix.array, C = this.gras.instanceColor.array, F = this.blumen.instanceMatrix.array;
    let n = 0, m = 0;
    const i0 = Math.floor((mx - r) / E), i1 = Math.ceil((mx + r) / E), j0 = Math.floor((mz - r) / E), j1 = Math.ceil((mz + r) / E);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
      const a = (h & 1023) / 1023, b = ((h >>> 10) & 1023) / 1023, c = ((h >>> 20) & 1023) / 1023, x = (i + a) * E, z = (j + b) * E, e = Math.hypot(x - mx, z - mz) / r;
      if (e > 1 || !W.bewachsen(x, z)) continue;
      const s = (0.55 + c * 0.75) * Math.min(1, (1 - e) * 5), w = c * 40, co = Math.cos(w) * s, si = Math.sin(w) * s, y = W.hoehe(x, z) - 0.04, bl = c > 0.93 && W.wiese(x, z);
      if (bl) { if (m >= 900) continue; } else if (n >= 9000) break;
      const T = bl ? F : M, k = (bl ? m++ : n) * 16;
      T[k] = co; T[k + 1] = 0; T[k + 2] = -si; T[k + 3] = 0; T[k + 4] = 0; T[k + 5] = s; T[k + 6] = 0; T[k + 7] = 0; T[k + 8] = si; T[k + 9] = 0; T[k + 10] = co; T[k + 11] = 0; T[k + 12] = x - U.x; T[k + 13] = y; T[k + 14] = z - U.z; T[k + 15] = 1;
      if (!bl) { W.grasFarbe(x, z, C, n * 3); n++; }
    }
    this.gras.count = n; this.blumen.count = m;
    this.gras.instanceMatrix.needsUpdate = this.gras.instanceColor.needsUpdate = this.blumen.instanceMatrix.needsUpdate = true;
  }
}
