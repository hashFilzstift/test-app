// Straßen aus der Karte: Lage, Breite und Höhe jedes Wegs, dazu das Bild mit Fahrbahn, Markierung, Gehwegen und Brücken. Bahnübergänge schließen, wenn ein Zug kommt.
import * as THREE from 'three';
import { Form, klemme } from './form.js';
import { ART, stoff, gemeinsam } from './stoffe.js';
import { zahlen } from './land.js';
import { DECKE } from './erde.js';
import { U } from './ursprung.js';

const Z = 200, NAH = 640, FERN = 3200, key = (i, j) => (i + 5000) * 16384 + j + 5000;
const HALB = [5.6, 4, 3.75, 3.4, 3, 2.5, 2.7, 2.3];

/** Alle Straßen als Zahlenfelder, nach Kacheln sortiert. */
export class Strassen {
  constructor(land, erde) {
    const D = land.strassen, k = new Int32Array(D.buffer.slice(D.byteOffset, D.byteOffset + 16)), o = [16]; for (const n of k) o.push(o.at(-1) + n); this.erde = erde; this.nummern = land.strasse.nummern;
    const n = zahlen(D, o[1], o[2], new Int32Array(k[1])), X = zahlen(D, o[1], o[2], new Int32Array(this.laenge(D, o[1], o[2])), true), Zz = zahlen(D, o[2], o[3], new Int32Array(X.length), true), H = zahlen(D, o[3], o[4], new Int16Array(X.length)), K = zahlen(D, o[0], o[1], new Int32Array(k[0]));
    const m = this.zahl = K[0], N = X.length; this.X = new Float32Array(N); this.Z = new Float32Array(N); this.H = H; this.wem = new Int32Array(N); this.von = new Int32Array(m + 1); this.kl = new Uint8Array(m); this.merk = new Uint8Array(m); this.nr = new Uint16Array(m); this.hb = new Float32Array(m); this.y = new Float32Array(N).fill(NaN); void n;
    for (let i = 0; i < N; i++) { this.X[i] = X[i] / 5; this.Z[i] = Zz[i] / 5; }
    for (let i = 0, q = 1, p = 0; i < m; i++) { const a = K[q++], sp = K[q++]; this.nr[i] = K[q++]; const z = K[q++]; this.von[i] = p; this.wem.fill(i, p, p + z); p += z; this.von[i + 1] = p; const kl = this.kl[i] = a & 7, ein = a >> 6 & 1, link = a >> 3 & 1; this.merk[i] = (a >> 4 & 1) | (a >> 5 & 1) << 1 | ein << 2 | link << 3 | (a >> 7 & 3) << 4; this.hb[i] = link ? 2.6 : ein ? kl < 2 ? Math.max(2, sp || 2) * 1.85 + (kl ? 0.6 : 1.6) : kl < 5 ? Math.max(1, sp || 1) * 1.7 + 0.5 : 2.2 : Math.max(HALB[kl], kl < 5 && sp > 2 ? sp * 1.65 : 0); }
    // Stücke nach Kacheln von 200 m: erst zählen, dann einsortieren
    const h = land.hoehen; this.x0 = Math.floor(h.x0 / Z); this.z0 = Math.floor(h.z0 / Z); this.nx = Math.ceil(h.b * h.s / Z) + 2; this.nz = Math.ceil(h.h * h.s / Z) + 2; const C = this.start = new Int32Array(this.nx * this.nz + 1); this.teile = null;
    for (const fuellen of [false, true]) {
      if (fuellen) { let s = 0; for (let i = 0; i < C.length; i++) { const c = C[i]; C[i] = s; s += c; } this.teile = new Int32Array(s); } const zeiger = fuellen ? C.slice() : C;
      for (let i = 0; i + 1 < N; i++) { if (this.wem[i] !== this.wem[i + 1]) continue; const a = this.X[i], b = this.X[i + 1], c = this.Z[i], d = this.Z[i + 1], p0 = Math.floor(Math.min(a, b) / Z) - this.x0, p1 = Math.floor(Math.max(a, b) / Z) - this.x0, q0 = Math.floor(Math.min(c, d) / Z) - this.z0, q1 = Math.floor(Math.max(c, d) / Z) - this.z0; for (let q = q0; q <= q1; q++) for (let p = p0; p <= p1; p++) { const z = q * this.nx + p; if (fuellen) this.teile[zeiger[z]++] = i; else C[z]++; } }
    }
    this.uebergaenge = land.strasse.uebergaenge.map(([x, z, y, w, b, kl, s]) => ({ x, z, y, w, b, kl, schranke: s === 1 || s === 0 && kl < 6, zu: 0, soll: false })); this.ueKachel = new Map(); for (const u of this.uebergaenge) { const k = key(Math.floor(u.x / NAH), Math.floor(u.z / NAH)); let l = this.ueKachel.get(k); if (!l) this.ueKachel.set(k, l = []); l.push(u); }
    this.hohlKachel = new Map(); for (const q of land.strasse.hohl) for (let i = Math.floor((q[0] - 20) / 100); i <= Math.floor((q[0] + 20) / 100); i++) for (let j = Math.floor((q[1] - 20) / 100); j <= Math.floor((q[1] + 20) / 100); j++) { const k = key(i, j); let l = this.hohlKachel.get(k); if (!l) this.hohlKachel.set(k, l = []); l.push(q); }
  }
  laenge(D, a, b) { let n = 0; for (let i = a; i < b; i++) if (D[i] < 128) n++; return n; }
  /** Nummern der Stücke (Anfangspunkt) in einem Rechteck, jedes einmal. */
  im(x0, z0, x1, z1) { const l = [], s = this.stempel ??= new Int32Array(this.X.length), nr = this.stNr = (this.stNr ?? 0) + 1; for (let q = Math.max(0, Math.floor(z0 / Z) - this.z0); q <= Math.min(this.nz - 1, Math.floor(z1 / Z) - this.z0); q++) for (let p = Math.max(0, Math.floor(x0 / Z) - this.x0); p <= Math.min(this.nx - 1, Math.floor(x1 / Z) - this.x0); p++) { const c = q * this.nx + p; for (let i = this.start[c]; i < this.start[c + 1]; i++) { const t = this.teile[i]; if (s[t] !== nr) { s[t] = nr; l.push(t); } } } return l; }
  bruecke(r) { return !!(this.merk[r] & 1); }
  tunnel(r) { return !!(this.merk[r] & 2); }
  einbahn(r) { return !!(this.merk[r] & 4); }
  ab(i) { return (this.H[i] >> 1) / 10; }
  kreuzung(i) { return !!(this.H[i] & 1); }
  hoehe(i) { const y = this.y[i]; return y === y ? y : this.y[i] = this.erde.raster(this.X[i], this.Z[i]) + this.ab(i); }
  /** Höhe auf dem Stück i bei t; Brücken sind gerade, sonst folgt die Straße dem Gelände. */
  auf(i, t, x, z) { return this.merk[this.wem[i]] & 1 ? this.hoehe(i) + (this.hoehe(i + 1) - this.hoehe(i)) * t : t <= 0 ? this.hoehe(i) : t >= 1 ? this.hoehe(i + 1) : this.erde.raster(x, z) + this.ab(i) + (this.ab(i + 1) - this.ab(i)) * t; }
  /** Richtung am Punkt i des Wegs w, dazu die Gehrung für die Breite. */
  tangente(i, w) { const a = Math.max(this.von[w], i - 1), b = Math.min(this.von[w + 1] - 1, i + 1); let x0 = this.X[i] - this.X[a], z0 = this.Z[i] - this.Z[a], x1 = this.X[b] - this.X[i], z1 = this.Z[b] - this.Z[i], l = Math.hypot(x0, z0) || 1, m = Math.hypot(x1, z1) || 1; x0 = x0 / l + x1 / m; z0 = z0 / l + z1 / m; l = Math.hypot(x0, z0); if (l < 0.05) { x0 = x1 / m; z0 = z1 / m; l = 1; } return [x0 / l, z0 / l, Math.min(1.6, 1 / Math.max(0.55, a === i || b === i ? 1 : l / 2))]; }
  /** Punkt auf dem Stück i bei t, als weiche Kurve durch die Punkte: aus = [x, z, Richtung x, Richtung z]. */
  ort(i, t, aus) {
    const w = this.wem[i], x = this.X[i], z = this.Z[i], dx = this.X[i + 1] - x, dz = this.Z[i + 1] - z, l = Math.hypot(dx, dz) || 1, A = this.tangente(i, w), B = this.tangente(i + 1, w), ux = dx / l, uz = dz / l, a = A[0] * ux + A[1] * uz, b = B[0] * ux + B[1] * uz;
    if (a < 0.7 || b < 0.7 || a + b > 1.9995) { aus[0] = x + dx * t; aus[1] = z + dz * t; aus[2] = ux; aus[3] = uz; return Infinity; }
    const q = t * t, c = q * t, h1 = 3 * q - 2 * c, h2 = (c - 2 * q + t) * l, h3 = (c - q) * l, g1 = 6 * t - 6 * q, g2 = 3 * q - 4 * t + 1, g3 = 3 * q - 2 * t; aus[0] = x + dx * h1 + A[0] * h2 + B[0] * h3; aus[1] = z + dz * h1 + A[1] * h2 + B[1] * h3; const tx = ux * g1 + A[0] * g2 + B[0] * g3, tz = uz * g1 + A[1] * g2 + B[1] * g3, n = Math.hypot(tx, tz) || 1; aus[2] = tx / n; aus[3] = tz / n; return 2 + l / (1 + (2 - a - b) * 60);
  }
  /** Liegt die Stelle auf einer anderen Straße in gleicher Höhe? */
  belegt(w, x, z, y) { for (const i of this.im(x - 9, z - 9, x + 9, z + 9)) { const q = this.wem[i]; if (q === w || this.merk[q] & 2) continue; const dx = this.X[i + 1] - this.X[i], dz = this.Z[i + 1] - this.Z[i], t = klemme(((x - this.X[i]) * dx + (z - this.Z[i]) * dz) / (dx * dx + dz * dz || 1), 0, 1); if (Math.hypot(this.X[i] + dx * t - x, this.Z[i] + dz * t - z) < this.hb[q] + 0.2 && Math.abs(this.hoehe(i) + (this.hoehe(i + 1) - this.hoehe(i)) * t - y) < 1.3) return true; } return false; }
  /** Liegt die Stelle näher als r am Rand einer Straße? */
  nah(x, z, r) {
    const R = r + 12, X = this.X, Y = this.Z; for (let q = Math.floor((z - R) / Z) - this.z0; q <= Math.floor((z + R) / Z) - this.z0; q++) for (let p = Math.floor((x - R) / Z) - this.x0; p <= Math.floor((x + R) / Z) - this.x0; p++) { if (q < 0 || p < 0 || q >= this.nz || p >= this.nx) continue; const c = q * this.nx + p; for (let k = this.start[c]; k < this.start[c + 1]; k++) { const i = this.teile[k], w = this.wem[i], m = this.merk[w]; if (m & 2) continue; const h = this.hb[w] + r, dx = X[i + 1] - X[i], dz = Y[i + 1] - Y[i], t = klemme(((x - X[i]) * dx + (z - Y[i]) * dz) / (dx * dx + dz * dz || 1), 0, 1); if ((X[i] + dx * t - x) ** 2 + (Y[i] + dz * t - z) ** 2 < h * h) return true; } } return false;
  }
  /** Straßenlaternen am Gehweg der Ortsstraßen in einem Feld von 100 m. */
  lampen(f) {
    const l = [], x0 = f.i * 100, z0 = f.j * 100, W = this.welt; for (const i of this.im(x0, z0, x0 + 100, z0 + 100)) { const w = this.wem[i], kl = this.kl[w]; if (this.merk[w] & 3 || kl < 2) continue; const ax = this.X[i], az = this.Z[i], dx = this.X[i + 1] - ax, dz = this.Z[i + 1] - az, L = Math.hypot(dx, dz), v = this.hb[w] + 0.9; for (let s = (i * 13) % 34; s < L; s += 34) { const x = ax + dx * s / L - dz / L * v, z = az + dz * s / L + dx / L * v; if (x < x0 || z < z0 || x >= x0 + 100 || z >= z0 + 100 || this.erde.decke(x, z) !== DECKE.ort || W.gleise.nah(x, z, 4)) continue; l.push({ x, y: this.auf(i, s / L, x, z) + 3.75, z }); } } return l;
  }
  /** Straßenhöhe unter einer Bahnbrücke in der Nähe oder null. */
  unten(x, z, r = 14) { for (const q of this.hohlKachel.get(key(Math.floor(x / 100), Math.floor(z / 100))) ?? []) if (Math.hypot(q[0] - x, q[1] - z) < r) return q[2]; return null; }
}

// ---------- Oberfläche ----------
const KOPF = { v: 'attribute vec4 gl; attribute vec3 art2; varying vec4 vGl; varying vec3 vA; uniform float nahGrenze;', f: 'varying vec4 vGl; varying vec3 vA; uniform vec2 ring;' };
const MITTE = /* glsl */`
{
  float d = distance(vWelt, cameraPosition); if (d < ring.x || d > ring.y) discard;
  float v = vGl.x, s = vGl.y, b = vGl.z, kl = vGl.w, ort = vA.x, spur = vA.y, ein = mod(vA.z, 2.0), stein = step(1.5, vA.z), a = abs(v), fv = max(fwidth(v), 1e-4), fs = max(fwidth(s), 1e-4);
  vec2 p = vWelt.xz; vec4 f = texture(tFarbe, vec3(p * 0.9, ${ART.putz}.0)), n = texture(tNorm, vec3(p * 1.7, ${ART.schotter}.0)); float fleck = texture(tNorm, vec3(p * 0.021, ${ART.erde}.0)).b;
  vec3 c = mix(vec3(0.125, 0.127, 0.13), vec3(0.19, 0.185, 0.178), fleck) * f.rgb * 1.9; c *= 1.0 - 0.13 * smoothstep(0.55, 0.0, abs(abs(v - (ein > 0.5 ? 0.0 : sign(v) * b * 0.5)) - 0.8)); float r = 0.9, buckel = 0.35;
  if (stein > 0.5) { vec4 g = texture(tFarbe, vec3(vec2(v, s) * 0.55, ${ART.mauer}.0)), m = texture(tNorm, vec3(vec2(v, s) * 0.55, ${ART.mauer}.0)); c = vec3(0.24, 0.225, 0.205) * g.rgb * 1.9 * mix(0.6, 1.0, m.b); n = m; buckel = 0.8; }
  // Gehweg mit Bordstein im Ort, sonst ein staubiger Rand
  float rand = clamp((a - b) / fv + 0.5, 0.0, 1.0); vec3 weg = vec3(0.36, 0.35, 0.33) * texture(tFarbe, vec3(p * 0.8, ${ART.fels}.0)).rgb * 1.9; weg *= 1.0 - 0.18 * (1.0 - smoothstep(0.0, 0.05 + fv, abs(fract(s * 0.5) - 0.5))) * step(fs, 0.3);
  vec3 kante = vec3(0.46, 0.45, 0.42); float bord = clamp((0.16 - abs(a - b - 0.08)) / fv + 0.5, 0.0, 1.0); c = mix(c, mix(vec3(0.2, 0.18, 0.135) * f.rgb * 1.9, mix(weg, kante, bord), ort), rand);
  // Markierung: Mittellinie gestrichelt, Randlinien außerorts, Fahrstreifen auf mehrspurigen Straßen
  float w = 0.065, farbe = 0.0;
  #define LINIE(x, h) clamp((h - abs(x)) / fv + 0.5, 0.0, 1.0) * min(1.0, 2.0 * (h) / fv)
  if (kl < 4.5 && stein < 0.5) {
    float T = kl < 0.5 ? 18.0 : ort > 0.5 ? 9.0 : 12.0, an = kl < 0.5 ? 6.0 : ort > 0.5 ? 3.0 : 4.0, q = mod(s, T), strich = mix(clamp(min(q, an - q) / fs + 0.5, 0.0, 1.0), an / T, smoothstep(0.2, 0.6, fs / T));
    if (ein > 0.5) { if (spur > 1.5) { float e = kl < 0.5 ? 1.1 : 0.35, B = (b * 2.0 - e * 2.0) / spur, u = (v + b - e) / B, k = floor(u + 0.5); if (k > 0.5 && k < spur - 0.5) farbe = max(farbe, LINIE((u - k) * B, w) * strich); } }
    else if (kl < 3.5 || ort < 0.5) farbe = max(farbe, LINIE(v, w) * strich);
    if (ort < 0.5 || kl < 1.5) farbe = max(farbe, LINIE(a - b + (kl < 0.5 ? 0.75 : 0.25), w * (kl < 1.5 ? 1.6 : 1.0)));
  }
  c = mix(c, vec3(0.72, 0.72, 0.7), farbe * 0.82 * (1.0 - rand)); r = mix(r, 0.7, farbe);
  c *= mix(vec3(1.0), vec3(0.62, 0.56, 0.5), nacht);
  diffuseColor.rgb = c; roughnessFactor = r; metalnessFactor = 0.0;
  normal = beulen(normal, (n.xy * 2.0 - 1.0) * buckel, dFdx(p), dFdy(p));
}`;
/** Aus der Ferne rückt die Fahrbahn in der Tiefe nach vorn, damit grobes Gelände sie nicht verschluckt. */
function strassenStoff(von, bis) {
  const ring = { value: new THREE.Vector2(von, bis) }, m = gemeinsam(new THREE.MeshStandardMaterial({ polygonOffset: von > 0, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), { v: KOPF.v, f: KOPF.f, b: 'vGl = gl; vA = art2;' }, MITTE, { SCHNEE: '0.42' }), alt = m.onBeforeCompile;
  m.onBeforeCompile = s => { alt(s); s.uniforms.ring = ring; s.vertexShader = s.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n{ vec3 w = (modelMatrix * vec4(transformed, 1.0)).xyz, r = cameraPosition - w; float d = length(r), k = min(14.0, max(0.0, d - 90.0) * 0.012); vec4 q = projectionMatrix * viewMatrix * vec4(w + r / d * k, 1.0); gl_Position.z = q.z / q.w * gl_Position.w; }'); };
  m.ring = ring; return m;
}
const nahStoff = strassenStoff(0, 1500), fernStoff = strassenStoff(1380, 7000);

function schranke() { const f = new Form('lack'); for (let i = 0; i < 6; i++) f.box(0.55 + i * 0.62, -0.05, 0, 0.62, 0.1, 0.05, i % 2 ? '#e9e7df' : '#c3261d'); f.box(-0.35, -0.12, 0, 0.5, 0.24, 0.16, '#4a5054'); return f.geometrie(); }
function rotlicht() { const f = new Form('licht'); f.rohr(0, 0, 0.1, 0.1, 0.05, '#ff2a12', 'z', 0.1, 12); return f.geometrie(); }

export class Strassenbild {
  constructor(gruppe, welt, strassen) {
    this.welt = welt; this.S = strassen; this.gruppe = new THREE.Group(); gruppe.add(this.gruppe); this.nah = new Map(); this.fern = new Map(); this.offen = 0;
    const neu = (g, m, n, schatten = true) => { const q = new THREE.InstancedMesh(g, m, n); q.count = 0; q.frustumCulled = false; q.castShadow = schatten; this.gruppe.add(q); return q; }; this.arme = neu(schranke(), stoff, 48); this.rot = neu(rotlicht(), stoff, 48, false); this.rot.layers.set(1);
  }
  netz(t, geo, material, extra) { const m = new THREE.Mesh(geo, material); m.matrixAutoUpdate = false; m.receiveShadow = true; Object.assign(m, extra); m.ox = t.x; m.oz = t.z; this.stellen(m); this.gruppe.add(m); t.netze.push(m); }
  stellen(m) { m.matrix.makeTranslation(m.ox - U.x, 0, m.oz - U.z); m.updateMatrixWorld(true); }
  verschieben() { for (const k of [this.nah, this.fern]) for (const t of k.values()) for (const m of t.netze) this.stellen(m); }
  weg(m, k) { const t = m.get(k); for (const n of t.netze) { this.gruppe.remove(n); n.geometry.dispose(); } m.delete(k); }

  /** Zusammenhängende Läufe der Stücke, deren Mitte in der Kachel liegt. */
  laeufe(i, j, g, passt) { const S = this.S, l = S.im(i * g, j * g, (i + 1) * g, (j + 1) * g).filter(q => passt(S.wem[q]) && Math.floor((S.X[q] + S.X[q + 1]) / 2 / g) === i && Math.floor((S.Z[q] + S.Z[q + 1]) / 2 / g) === j).sort((a, b) => a - b), L = []; for (const q of l) { const v = L.at(-1); if (v && v.bis === q && S.wem[v.von] === S.wem[q]) v.bis = q + 1; else L.push({ w: S.wem[q], von: q, bis: q + 1 }); } return L; }
  bauen(i, j, g, fern) {
    const S = this.S, E = this.welt.erde, t = { x: i * g, z: j * g, netze: [], mx: (i + 0.5) * g, mz: (j + 0.5) * g }, p = [], n = [], gl = [], a2 = [], I = [], br = new Form(), kn = new Map(), A = [], schritt = fern ? 60 : 18;
    const ecke = (x, y, z, nx, ny, nz, v, s, b, kl, ort, sp, m) => { p.push(x - t.x, y, z - t.z); n.push(nx, ny, nz); gl.push(v, s, b, kl); a2.push(ort, sp, m); return p.length / 3 - 1; };
    const ue = []; if (!fern) for (let a = -1; a < 2; a++) for (let c = -1; c < 2; c++) ue.push(...S.ueKachel.get(key(i + a, j + c)) ?? []);
    for (const L of this.laeufe(i, j, g, w => !S.tunnel(w) && (!fern || S.kl[w] < 4))) {
      const w = L.w, kl = S.kl[w], b = S.hb[w], ein = S.einbahn(w), stein = S.merk[w] >> 4 === 1, sp = ein ? Math.max(1, Math.round((b * 2 - (kl ? 1 : 3)) / 3.5)) : 2, m = (ein ? 1 : 0) + (stein ? 2 : 0), auf = S.bruecke(w), P = []; let s = (w * 37) % 50, vor = -1;
      for (let q = L.von; q < L.bis; q++) {
        const ax = S.X[q], az = S.Z[q], dx = S.X[q + 1] - ax, dz = S.Z[q + 1] - az, l = Math.hypot(dx, dz), T0 = S.tangente(q, w), T1 = S.tangente(q + 1, w), am = ue.find(u => { const e = klemme(((u.x - ax) * dx + (u.z - az) * dz) / (l * l || 1), 0, 1); return Math.hypot(ax + dx * e - u.x, az + dz * e - u.z) < u.b / 2 + 4; }), k = Math.max(1, Math.ceil(l / Math.min(am ? 2.5 : 99, auf ? 12 : schritt, fern ? 60 : S.ort(q, 0, A))));
        for (let e = q === L.von ? 0 : 1; e <= k; e++) {
          const u = e / k; S.ort(q, u, A); const x = A[0], z = A[1], y_ = S.auf(q, u, x, z), y = am ? y_ + (am.y - 0.04 - y_) * klemme((am.b / 2 + 6 - Math.hypot(x - am.x, z - am.z)) / 3, 0, 1) : y_, T = e === 0 ? T0 : e === k ? T1 : [A[2], A[3], 1], tx = T[0], tz = T[1], was = kl > 1 && !auf ? E.decke(x, z) : 0, ort = was === DECKE.ort || was === DECKE.werk && kl > 3 ? 1 : 0, aussen = b + (ort ? kl > 5 ? 1.5 : 1.9 : auf ? 0.3 : 0.5), o = p.length / 3;
          const Q = fern ? [[-aussen, 0, 0], [aussen, 0, 0]] : [[-aussen - 0.5, -0.75, -0.5], [-aussen, 0, 0], [aussen, 0, 0], [aussen + 0.5, -0.75, 0.5]]; for (const [v, yy, ny] of Q) { const V = v * T[2]; ecke(x - tz * V, y + yy, z + tx * V, -tz * ny, Math.sqrt(1 - ny * ny), tx * ny, v, s + l * u, b, kl, ort, sp, m); }
          if (vor >= 0) for (let c = 0; c + 1 < Q.length; c++) I.push(vor + c, vor + c + 1, o + c, o + c, vor + c + 1, o + c + 1); vor = o; if (!fern) P.push({ x: x - t.x, y, z: z - t.z, tx, tz });
        } s += l;
      }
      if (!fern) { this.unterbau(br, P, t, b, auf, kl, w); for (let q = L.von; q <= L.bis; q++) if (S.kreuzung(q)) { const k = Math.round(S.X[q] * 5) + '/' + Math.round(S.Z[q] * 5), v = kn.get(k); if (!v) kn.set(k, { q, b, kl, m, auf, zahl: 1 }); else { v.zahl++; if (b > v.b) { v.b = b; v.m = m; } v.kl = Math.min(v.kl, kl); v.auf ||= auf; } } }
    }
    // Kreuzungen: glatte Scheibe ohne Linien über den Enden der Straßen
    for (const v of kn.values()) { if (v.auf || v.kl < 2) continue; const x = S.X[v.q], z = S.Z[v.q], y = S.hoehe(v.q) + 0.012, was = E.decke(x, z), ort = was === DECKE.ort ? 1 : 0, r = v.b + (ort ? 1.3 : 0.5), m = ecke(x, y, z, 0, 1, 0, 0.9, 0, 50, 7, ort, 1, v.m), N = 14; for (let q = 0; q < N; q++) { const c = q / N * 6.2832, X = x + Math.cos(c) * r, Zz = z + Math.sin(c) * r; ecke(X, E.raster(X, Zz) + S.ab(v.q) + 0.012, Zz, 0, 1, 0, 0.9, 0, 50, 7, ort, 1, v.m); } for (let q = 0; q < N; q++) I.push(m, m + 1 + (q + 1) % N, m + 1 + q); }
    if (!fern) for (const u of S.ueKachel.get(key(i, j)) ?? []) this.zeichen(br, u, t);
    if (p.length) { const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); G.setAttribute('gl', new THREE.Float32BufferAttribute(gl, 4)); G.setAttribute('art2', new THREE.Float32BufferAttribute(a2, 3)); G.setIndex(I); G.computeBoundingSphere(); this.netz(t, G, fern ? fernStoff : nahStoff); }
    if (br.p.length) this.netz(t, br.geometrie(), stoff, { castShadow: true }); return t;
  }
  /** Brückenplatte mit Geländer und Pfeilern; auch dort, wo eine Straße ohne eigenen Vermerk über ein Gleis im Einschnitt führt. */
  unterbau(f, P, t, b, auf, kl, w) {
    const W = this.welt, G = W.gleise, tief = P.map(o => { const g = G.naechstes(o.x + t.x, o.z + t.z, b + 4, e => !e.tunnel); return Math.max(o.y - W.erde.grund(o.x + t.x, o.z + t.z), g ? o.y - g.y + 0.6 : 0); }), q = (o, v, y) => [o.x - o.tz * v, o.y + y, o.z + o.tx * v], c = '#a5a29a', B = b + 0.45, D = kl < 2 ? 1.5 : 0.95; let s = 0, naechst = 11;
    for (let i = 0; i + 1 < P.length; i++) {
      const A = P[i], C = P[i + 1], l = Math.hypot(C.x - A.x, C.z - A.z), h = Math.max(tief[i], tief[i + 1]); if (h > (auf ? 1.4 : 3.4)) {
        f.mit('putz').viereck(q(A, B, 0.12), q(A, B, -D), q(C, B, -D), q(C, B, 0.12), c).viereck(q(A, -B, -D), q(A, -B, 0.12), q(C, -B, 0.12), q(C, -B, -D), c).viereck(q(A, B, -D), q(A, -B, -D), q(C, -B, -D), q(C, B, -D), '#8d8a83').viereck(q(A, B - 0.3, 0.12), q(A, B, 0.12), q(C, B, 0.12), q(C, B - 0.3, 0.12), c).viereck(q(A, -B, 0.12), q(A, -B + 0.3, 0.12), q(C, -B + 0.3, 0.12), q(C, -B, 0.12), c);
        f.mit('stahl'); for (const v of [B - 0.12, -B + 0.12]) { const m = q(A, v, 0), n = q(C, v, 0), r = 0.5 * Math.sign(v); if (this.S.belegt(w, (m[0] + n[0]) / 2 + t.x - A.tz * r, (m[2] + n[2]) / 2 + t.z + A.tx * r, (m[1] + n[1]) / 2)) continue; for (const y of [0.55, 1.0]) f.viereck(q(A, v, y), q(A, v, y - 0.07), q(C, v, y - 0.07), q(C, v, y), '#77828a').viereck(q(A, v, y - 0.07), q(A, v, y), q(C, v, y), q(C, v, y - 0.07), '#77828a'); const z = Math.max(1, Math.round(l / 2.6)); for (let k = 0; k < z; k++) { const u = (k + 0.5) / z, o = { x: A.x + (C.x - A.x) * u, y: A.y + (C.y - A.y) * u, z: A.z + (C.z - A.z) * u, tx: A.tx, tz: A.tz }, e = q(o, v, 0); f.box(e[0], e[1] + 0.1, e[2], 0.06, 0.9, 0.06, '#77828a'); } }
        while (naechst < s + l) { const u = (naechst - s) / l, x = A.x + (C.x - A.x) * u, z = A.z + (C.z - A.z) * u, y = A.y + (C.y - A.y) * u - D, g = W.erde.grund(x + t.x, z + t.z) - 2; if (y - g > 5 && !G.nah(x + t.x, z + t.z, 3.4) && !this.S.im(x + t.x - 1, z + t.z - 1, x + t.x + 1, z + t.z + 1).some(i => this.quer(i, x + t.x, z + t.z, A))) { f.mit('putz'); const n = b > 6 ? [-0.55, 0.55] : [0]; for (const v of n) f.box(x - A.tz * v * b, g, z + A.tx * v * b, 1.2, y - g, n.length > 1 ? 1.6 : b * 0.9, '#98958d', -Math.atan2(A.tz, A.tx)); } naechst += 24; }
      } s += l;
    }
  }
  /** Läge hier eine andere Straße unter der Brücke? */
  quer(i, x, z, A) { const S = this.S, w = S.wem[i], dx = S.X[i + 1] - S.X[i], dz = S.Z[i + 1] - S.Z[i], l = dx * dx + dz * dz || 1, t = klemme(((x - S.X[i]) * dx + (z - S.Z[i]) * dz) / l, 0, 1), d = Math.hypot(S.X[i] + dx * t - x, S.Z[i] + dz * t - z); return d < S.hb[w] + 1.2 && !S.bruecke(w) && Math.abs(dx * A.tx + dz * A.tz) / Math.sqrt(l) < 0.95; }
  /** Andreaskreuz und Antrieb beiderseits des Übergangs. */
  zeichen(f, u, t) {
    const c = Math.cos(u.w), s = Math.sin(u.w), G = this.welt.gleise, B = HALB[u.kl] + 1.4, q = u.b / 2 + 6;
    // Schienen mit Rille, die durch die Fahrbahn laufen
    for (const i of G.im(u.x - q, u.z - q, u.x + q, u.z + q)) { const e = G.kanten[G.wem[i]]; if (e.tunnel || e.bruecke) continue; const ax = G.X[i], az = G.Z[i], dx = G.X[i + 1] - ax, dz = G.Z[i + 1] - az, l = Math.hypot(dx, dz) || 1, v0 = -(ax - u.x) * s + (az - u.z) * c, dv = (-dx * s + dz * c); if (Math.abs(dv) < l * 0.2) continue; let a = (-B - v0) / dv, d = (B - v0) / dv; if (a > d) [a, d] = [d, a]; a = Math.max(0, a); d = Math.min(1, d); if (d - a < 1e-3 || Math.hypot(ax + dx * (a + d) / 2 - u.x, az + dz * (a + d) / 2 - u.z) > q + 4) continue;
      const nx = -dz / l, nz = dx / l, n = Math.max(1, Math.ceil((d - a) * l / 2.5)), H = k => { const t_ = a + (d - a) * k / n, x = ax + dx * t_, z = az + dz * t_; return [x, z, Math.max(G.naechstes(x, z, 0.6)?.y ?? u.y, u.y - 0.015)]; }; let A = H(0); for (let k = 1; k <= n; k++) { const C = H(k); for (const g of [-1, 1]) for (const [v0, v1, h, art, f_] of [[0, 0.07, 0.012, 'stahl', '#a8a39c'], [-0.07, 0, 0.004, 'guss', '#161616']]) { const m = e.spur / 2, o = g > 0 ? [m + v0, m + v1] : [-m - v1, -m - v0], P = (Q, v) => [Q[0] + nx * v - t.x, Q[2] + h, Q[1] + nz * v - t.z]; f.mit(art).viereck(P(A, o[0]), P(C, o[0]), P(C, o[1]), P(A, o[1]), f_); } A = C; } }
    const b = HALB[u.kl] + 0.9, r = u.b / 2 + 4.2; u.stellen = [];
    for (const e of [1, -1]) { const x = u.x - c * r * e - s * b * e, z = u.z - s * r * e + c * b * e, y = this.welt.hoehe(x, z), X = x - t.x, Zz = z - t.z, d = Math.PI / 2 - u.w + (e > 0 ? Math.PI : 0); f.mit('stahl').rohr(X, y + 1.35, Zz, 0.05, 2.9, '#8b9397', 'y', 0.05, 8).mit('lack'); for (const k of [-1, 1]) f.koerper(new THREE.BoxGeometry(1.15, 0.17, 0.03), X, y + 2.55, Zz, '#eeece4', 0, d, k * 0.55); f.mit('guss').box(X, y + 1.55, Zz, 0.34, 0.5, 0.14, '#1c2023', d); if (u.schranke) f.mit('lack').box(X + c * 0.55 * e, y - 0.3, Zz + s * 0.55 * e, 0.5, 1.35, 0.45, '#b9bdbd', d); u.stellen.push({ x: x + c * 0.55 * e, y: y + 1.0, z: z + s * 0.55 * e, lx: x, ly: y + 1.8, lz: z, d, e }); }
  }

  aktuell(kamera, budget = 2.5) {
    const c = kamera.position, ende = performance.now() + budget; this.offen = 0;
    for (const [m, g, r, fern] of [[this.nah, NAH, this.sicht ?? 1500, false], [this.fern, FERN, 5200, true]]) {
      const l = []; for (let i = Math.floor((c.x - r) / g); i <= Math.floor((c.x + r) / g); i++) for (let j = Math.floor((c.z - r) / g); j <= Math.floor((c.z + r) / g); j++) { const d = Math.hypot(Math.max(i * g - c.x, 0, c.x - (i + 1) * g), Math.max(j * g - c.z, 0, c.z - (j + 1) * g)); if (d < r && !m.has(key(i, j))) l.push([d, i, j]); }
      l.sort((a, b) => a[0] - b[0]); for (const [, i, j] of l) { m.set(key(i, j), this.bauen(i, j, g, fern)); if (performance.now() > ende) break; } this.offen += l.length;
      for (const [k, t] of m) { const d = Math.hypot(Math.max(Math.abs(t.mx - c.x) - g / 2, 0), Math.max(Math.abs(t.mz - c.z) - g / 2, 0)), D = Math.hypot(Math.abs(t.mx - c.x) + g / 2, Math.abs(t.mz - c.z) + g / 2); if (d > r + g * 1.5) this.weg(m, k); else for (const n of t.netze) n.visible = d < r + g * 0.3 && (!fern || D > 1380); }
    }
  }
  /** Übergänge in der Nähe: Schranken senken sich, wenn ein Zug naht. */
  uebergang(dt, zuege, p, zeit = 1) {
    const S = this.S, o = this.o ??= new THREE.Object3D(), l = this.nahe = []; let n = 0, r = 0; for (let i = Math.floor((p.x - 700) / NAH); i <= Math.floor((p.x + 700) / NAH); i++) for (let j = Math.floor((p.z - 700) / NAH); j <= Math.floor((p.z + 700) / NAH); j++) for (const u of S.ueKachel.get(key(i, j)) ?? []) if (u.stellen && Math.hypot(u.x - p.x, u.z - p.z) < 700) l.push(u);
    const A = []; for (const u of l) { u.soll = false; for (const z of zuege) { if (!(z.weit < 2600)) continue; const v = z.umweg?.v ?? z.v; for (let s = -z.lang; s <= Math.max(0, v * 26 * Math.max(1, zeit / 4)); s += 18) { const da = this.zugPunkt(z, s, A); if (!da) break; if (da < 2 && Math.hypot(A[0] - u.x, A[2] - u.z) < 13 + u.b / 2) { u.soll = true; break; } } if (u.soll) break; } u.zu = klemme(u.zu + (u.soll ? dt / 5 : -dt / 5), 0, 1); }
    const blink = performance.now() % 1000 < 560; for (const u of l) for (const q of u.stellen) { if (u.schranke && n < 48) { o.position.set(q.x - U.x, q.y, q.z - U.z); o.rotation.set(0, 0, 0); o.rotation.order = 'YXZ'; o.rotation.y = Math.PI / 2 - u.w + (q.e > 0 ? 0 : Math.PI); o.rotation.z = (1 - u.zu * u.zu * (3 - 2 * u.zu)) * 1.45; const L = HALB[u.kl] / 3.9 + 0.1; o.scale.set(L, 1, 1); o.updateMatrix(); o.matrix.toArray(this.arme.instanceMatrix.array, n++ * 16); } if (u.soll && blink && r < 48) { o.scale.set(1, 1, 1); o.position.set(q.lx - U.x, q.ly, q.lz - U.z); o.rotation.set(0, q.d, 0); o.updateMatrix(); o.matrix.toArray(this.rot.instanceMatrix.array, r++ * 16); } }
    for (const [m, k] of [[this.arme, n], [this.rot, r]]) { m.count = k; m.visible = k > 0; m.instanceMatrix.needsUpdate = true; }
  }
  /** Ort auf dem Fahrweg eines Zuges, s Meter vor der Spitze (negativ: dahinter). */
  zugPunkt(z, s, A) { const e = z.P.at(-1), q = z.s + s; if (!e || z.umweg && s > 0 || q > e.a + z.bahn.laenge(e.k)) return 0; if (q < z.P[0].a) return 2; z.bei(q, A); return 1; } // 0 Ende, 1 gefunden, 2 davor
}
