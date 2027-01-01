// Autos auf den Straßen rund um die Kamera: fahren rechts, halten Abstand und warten vor geschlossenen Bahnübergängen.
import * as THREE from 'three';
import { Form, klemme } from './form.js';
import { stoffFlotte, uni } from './stoffe.js';
import { DECKE } from './erde.js';
import { U } from './ursprung.js';

const TEMPO = [33, 27, 24, 21, 18, 13, 8, 4.5], ORT = [22, 16, 13, 13, 12, 10, 7.5, 3.5], DICHTE = [9, 7, 6, 4, 2.2, 1, 0.5, 0.05], GLAS = '#1d262c', REIFEN = '#191a1b';
const LACK = ['#e9e9e6', '#b9bdc0', '#8e9498', '#3c4145', '#1c1e21', '#1c1e21', '#23405f', '#a02a22', '#5d7082', '#d8d4c8', '#31503f', '#c9a13a'].map(c => new THREE.Color(c));

function raeder(f, r, b, Z) { for (const z of Z) for (const s of [-1, 1]) { f.mit('guss').rohr(s * (b / 2 - 0.1), r, z, r, 0.22, REIFEN, 'x', r, 14); if (Form.fein) f.mit('stahl').rohr(s * (b / 2 + 0.012), r, z, r * 0.62, 0.02, '#a9aeb1', 'x', r * 0.62, 10); } }
/** Personenwagen: l Länge, h Höhe, heck 0 Stufenheck, 1 Kombi, 2 Kompakt. */
function auto(l, b, h, heck) {
  const f = new Form(), v = l / 2, u = 0.28, g = h * 0.6, r = 0.33, vorn = v - l * 0.19, dachV = vorn - 0.75, hinten = heck === 1 ? -v + 0.12 : heck === 2 ? -v + 0.35 : -v + 0.95, dachH = hinten + (heck ? 0.28 : 0.55);
  // Rumpf bis zur Fensterkante, Aufbau mit Glas, Dach
  f.mit('lack', true); const P = [[v, u + 0.05], [v, g - 0.18], [v - 0.14, g - 0.06], [vorn, g + 0.03], [hinten, g + 0.05], [-v + 0.04, g - (heck ? 0 : 0.02)], [-v, g - 0.2], [-v, u + 0.05]];
  const S = s => P.map(p => [s * b / 2, p[1], p[0]]); for (let i = 0; i + 1 < P.length; i++) { const [A, B] = [S(1)[i], S(1)[i + 1]], [C, D] = [S(-1)[i], S(-1)[i + 1]]; f.viereck(B, D, C, A, '#fff').viereck(A, C, D, B, '#fff'); }
  for (const s of [-1, 1]) { const Q = S(s), n = Q.length; for (let i = 1; i + 2 < n; i++) { const t = [Q[0], Q[i], Q[i + 1], Q[i + 1]]; s > 0 ? f.viereck(t[0], t[2], t[1], t[1], '#fff') : f.viereck(t[0], t[1], t[2], t[2], '#fff'); const w = [Q[0], Q[n - 2], Q[n - 1], Q[n - 1]]; if (i === 1) s > 0 ? f.viereck(w[0], w[2], w[1], w[1], '#fff') : f.viereck(w[0], w[1], w[2], w[2], '#fff'); } }
  const e = 0.16, k = b / 2 - 0.03, d = b / 2 - e, y0 = g + 0.03, y1 = h - 0.05; f.mit('glas'); const glas = (A, B, C, D) => f.viereck(A, B, C, D, GLAS).viereck(D, C, B, A, GLAS);
  glas([-k, y0, vorn], [k, y0, vorn], [d, y1, dachV], [-d, y1, dachV]); glas([k, y0, hinten], [-k, y0, hinten], [-d, y1, dachH], [d, y1, dachH]); for (const s of [-1, 1]) glas([s * k, y0, vorn], [s * k, y0, hinten], [s * d, y1, dachH], [s * d, y1, dachV]);
  f.mit('lack', true).box(0, y1, (dachV + dachH) / 2, d * 2 + 0.03, 0.05, dachV - dachH + 0.06, '#fff'); if (Form.fein) { const z = (dachV + dachH) / 2 + 0.05, n = [z]; if (l > 4.2) n.push(z - 1.05); for (const s of [-1, 1]) { for (const m of n) f.box(s * (k + d) / 2, y0, m, 0.1, y1 - y0, 0.09, '#fff'); f.box(s * (b / 2 + 0.08), g + 0.02, vorn - 0.35, 0.16, 0.13, 0.1, '#fff'); } }
  f.mit('guss').box(0, 0.17, 0, b - 0.12, 0.2, l - 0.25, '#17191a').box(0, 0.24, v - 0.02, b * 0.62, 0.16, 0.06, '#17191a').mit('lack').box(0, 0.4, v + 0.005, 0.5, 0.11, 0.02, '#ecebe4').box(0, g - 0.42, -v - 0.005, 0.5, 0.11, 0.02, '#ecebe4');
  f.mit('licht'); for (const s of [-1, 1]) f.box(s * (b / 2 - 0.24), g - 0.3, v - 0.005, 0.36, 0.13, 0.04, '#fff3d8').box(s * (b / 2 - 0.17), g - 0.27, -v + 0.01, 0.28, 0.14, 0.05, '#c4160c'); raeder(f, r, b, [v - l * 0.19, -v + l * 0.2]); return f.geometrie();
}
function transporter() { const f = new Form(), b = 2, v = 2.7; f.mit('lack', true).rund(0, 0.35, -0.55, b, 2, 4.3, '#fff', 0.1).box(0, 0.35, 2.05, b - 0.04, 0.85, 1.25, '#fff'); f.mit('glas'); for (const q of [[[-0.94, 1.2, 2.5], [0.94, 1.2, 2.5], [0.85, 2.2, 1.6], [-0.85, 2.2, 1.6]]]) f.viereck(...q, GLAS); for (const s of [-1, 1]) { const A = [s * 0.97, 1.2, 2.45], B = [s * 0.97, 1.2, 1.6], C = [s * 0.88, 2.2, 1.6]; s > 0 ? f.viereck(A, B, C, C, GLAS) : f.viereck(B, A, C, C, GLAS); f.box(s * 1.0, 1.25, 1.1, 0.03, 0.75, 0.75, GLAS); } f.mit('guss').box(0, 0.18, 0, b - 0.1, 0.25, v * 2 - 0.2, '#17191a'); f.mit('licht'); for (const s of [-1, 1]) f.box(s * 0.76, 0.75, 2.68, 0.34, 0.2, 0.03, '#fff3d8').box(s * 0.92, 0.9, -2.71, 0.12, 0.4, 0.03, '#c4160c'); raeder(f, 0.36, b, [1.75, -1.75]); return f.geometrie(); }
function lastzug() { const f = new Form(), b = 2.5; f.mit('lack', true).rund(0, 0.9, 6.9, b, 2.75, 2.2, '#fff', 0.12).mit('glas').box(0, 2, 8.01, 2.2, 0.95, 0.03, GLAS); for (const s of [-1, 1]) f.box(s * 1.26, 2, 7.3, 0.03, 0.85, 0.95, GLAS); f.mit('guss').box(0, 0.45, 7.95, 2.4, 0.5, 0.15, '#24282a').box(0, 0.7, 0, 1.1, 0.35, 15, '#24282a').mit('lack').box(0, 1.15, -1.3, 2.55, 2.75, 13.4, '#dcdcd6').mit('putz').box(0, 1.0, -1.3, 2.58, 0.16, 13.45, '#6a7074'); f.mit('licht'); for (const s of [-1, 1]) f.box(s * 0.95, 0.65, 8.04, 0.4, 0.18, 0.03, '#fff3d8').box(s * 1.0, 0.8, -8.02, 0.4, 0.14, 0.04, '#c4160c'); raeder(f, 0.5, b, [7.1, 3.9, -3.6, -4.9, -6.2]); return f.geometrie(); }
function bus() { const f = new Form(), b = 2.55; f.mit('lack', true).rund(0, 0.35, 0, b, 2.65, 11.9, '#fff', 0.14).mit('glas').box(0, 1.15, 5.95, 2.3, 1.55, 0.04, GLAS).box(0, 1.6, -5.95, 2.1, 0.95, 0.04, GLAS); for (const s of [-1, 1]) f.box(s * 1.28, 1.35, 0, 0.03, 1.1, 11.2, GLAS); for (const z of [4.9, 0.6]) f.box(1.285, 0.5, z, 0.03, 2, 1.25, GLAS); f.mit('licht').box(0, 2.72, 5.97, 1.5, 0.2, 0.03, '#ffb52e'); for (const s of [-1, 1]) f.box(s * 0.95, 0.65, 5.96, 0.36, 0.18, 0.04, '#fff3d8').box(s * 1.05, 0.85, -5.96, 0.2, 0.4, 0.04, '#c4160c'); raeder(f, 0.48, b, [3.3, -3]); return f.geometrie(); }
const BAU = [[() => auto(4.05, 1.74, 1.47, 2), 4.05, 26], [() => auto(4.65, 1.82, 1.48, 1), 4.65, 22], [() => auto(4.75, 1.82, 1.43, 0), 4.75, 16], [() => auto(4.4, 1.86, 1.66, 2), 4.4, 18], [transporter, 5.5, 12], [lastzug, 16.3, 12], [bus, 12, 6]];
const MAX = 56, WEIT = 950;
/** Lichtkegel der Scheinwerfer auf der Fahrbahn, nur bei Dunkelheit. */
function kegel() {
  const g = new THREE.PlaneGeometry(9, 22, 1, 1).rotateX(-Math.PI / 2).translate(0, 0.09, 13), m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { nacht: uni.nacht }, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
    vertexShader: 'varying vec2 u; void main() { u = uv; vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0); float d = distance(w.xyz, cameraPosition); w.xyz += (cameraPosition - w.xyz) / d * min(14.0, d * 0.012); gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: 'varying vec2 u; uniform float nacht; void main() { float s = u.y, v = abs(u.x - 0.5) * 2.0, b = 0.28 + 0.6 * s, a = smoothstep(b, b * 0.25, v) * smoothstep(0.0, 0.1, s) * pow(1.0 - s, 1.4); gl_FragColor = vec4(vec3(1.0, 0.86, 0.62) * a * nacht * 0.42, 1.0); }' });
  const q = new THREE.InstancedMesh(g, m, MAX); q.frustumCulled = false; q.count = 0; q.visible = false; q.renderOrder = 2; return q;
}

export class Verkehr {
  constructor(gruppe, S, bild) {
    this.S = S; this.bild = bild; this.autos = []; this.o = new THREE.Object3D(); this.A = []; this.B = []; this.warten = 0;
    gruppe.add(this.kegel = kegel());
    this.netze = BAU.map(([bau, , n]) => { const m = new THREE.InstancedMesh(bau(), stoffFlotte, n); m.livree = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); m.geometry.setAttribute('livree', m.livree); m.count = 0; m.visible = false; m.castShadow = true; m.frustumCulled = false; gruppe.add(m); return m; });
  }
  laenge(i) { const S = this.S; return Math.hypot(S.X[i + 1] - S.X[i], S.Z[i + 1] - S.Z[i]) || 0.1; }
  /** Setzt ein Auto auf eine zufällige Straße im Umkreis, belebte zuerst. */
  setzen(x, z, nahOk) {
    const S = this.S, d = nahOk ? 25 + Math.random() ** 1.4 * 800 : 420 + Math.random() * 400, w = Math.random() * 6.283, px = x + Math.cos(w) * d, pz = z + Math.sin(w) * d, l = S.im(px - 90, pz - 90, px + 90, pz + 90).filter(i => !(S.merk[S.wem[i]] & 2)); if (!l.length) return; let s = 0; const g = l.map(i => s += DICHTE[S.kl[S.wem[i]]] * this.laenge(i)); if (Math.random() * 1500 > s) return;
    const q = Math.random() * s, i = l[g.findIndex(v => v >= q)], r = S.wem[i], kl = S.kl[r], vor = S.einbahn(r) || Math.random() < 0.5 ? 1 : -1, t = Math.random(), zx = S.X[i] + (S.X[i + 1] - S.X[i]) * t, zz = S.Z[i] + (S.Z[i + 1] - S.Z[i]) * t; if (this.bahnen?.some(b => Math.hypot(b.x - zx, b.z - zz) < 14) || Math.hypot(zx - x, zz - z) > WEIT || this.autos.some(a => Math.hypot(a.x - zx, a.z - zz) < 25)) return;
    const u = Math.random(), art = kl < 3 ? u < 0.24 ? 0 : u < 0.44 ? 1 : u < 0.58 ? 2 : u < 0.72 ? 3 : u < 0.82 ? 4 : u < 0.985 || !kl ? 5 : 6 : u < 0.36 ? 0 : u < 0.56 ? 1 : u < 0.68 ? 2 : u < 0.84 ? 3 : u < 0.95 ? 4 : kl < 5 ? u < 0.975 ? 5 : 6 : 0; if (this.autos.filter(a => a.art === art).length >= BAU[art][2]) return;
    const a = { i, t, vor, art, v: 6, f: Math.floor(Math.random() * LACK.length), lust: 0.88 + Math.random() * 0.22, x: zx, z: zz, y: S.hoehe(i), h: null, steht: 0, versatz: 0 }; a.v = this.tempo(a); this.stellen(a, 1); this.autos.push(a);
  }
  tempo(a) { const S = this.S, kl = S.kl[S.wem[a.i]], ort = kl && S.erde.decke(a.x, a.z) === DECKE.ort; return (ort ? ORT : TEMPO)[kl] * a.lust * (a.art === 5 ? 0.78 : 1) * (S.merk[S.wem[a.i]] & 8 ? 0.55 : 1); }
  /** Nächstes Stück hinter dem Ende; an Kreuzungen wird gewählt, am Ende der Welt verschwindet das Auto. */
  weiter(a) {
    const S = this.S, w = S.wem[a.i], n = a.vor > 0 ? a.i + 1 : a.i, ende = a.vor > 0 ? n === S.von[w + 1] - 1 : n === S.von[w], x = S.X[n], z = S.Z[n], gerade = ende ? null : { i: a.i + a.vor, vor: a.vor }; if (gerade && (!S.kreuzung(n) || Math.random() < 0.72)) return gerade;
    const L = []; let s = 0; for (const i of S.im(x - 1, z - 1, x + 1, z + 1)) { const q = S.wem[i]; if (S.merk[q] & 2) continue; for (const [p, v] of [[i, 1], [i + 1, -1]]) { if (Math.abs(S.X[p] - x) > 0.15 || Math.abs(S.Z[p] - z) > 0.15 || v < 0 && S.einbahn(q) || i === a.i || Math.abs(S.hoehe(p) - S.hoehe(n)) > 2) continue; const e = v > 0 ? i + 1 : i, dx = S.X[e] - x, dz = S.Z[e] - z, l = Math.hypot(dx, dz) || 1, c = (dx * a.tx + dz * a.tz) / l; if (c < -0.6) continue; const g = (c + 1.1) * DICHTE[S.kl[q]] * (q === w ? 2 : 1); s += g; L.push([s, { i, vor: v }]); } }
    if (!L.length) return gerade; const q = Math.random() * s; return L.find(e => e[0] >= q)[1];
  }
  stellen(a, dt) {
    const S = this.S, w = S.wem[a.i], A = this.A, l = this.laenge(a.i); S.ort(a.i, a.t, A); a.tx = A[2] * a.vor; a.tz = A[3] * a.vor; const b = S.hb[w], ein = S.einbahn(w), kl = S.kl[w], sp = ein ? Math.max(1, Math.round((b * 2 - (kl ? 1 : 3)) / 3.5)) : 2, ziel = ein ? sp > 1 ? b - (kl ? 0.5 : 1.1) - 1.75 - (a.art < 4 && a.lust > 1 ? 3.5 : 0) : 0 : Math.min(b * 0.5, b - 1.05); a.versatz += klemme(ziel - a.versatz, -dt * 1.6, dt * 1.6);
    a.x = A[0] - a.tz * a.versatz; a.z = A[1] + a.tx * a.versatz; const y = S.auf(a.i, a.t, A[0], A[1]), L = BAU[a.art][1] * 0.35, e = a.t + a.vor * L / l, q = klemme(e, 0, 1); let n = a.ny ?? 0; if (Math.abs(q - a.t) * l > 0.5) { S.ort(a.i, q, this.B); n = (S.auf(a.i, q, this.B[0], this.B[1]) - y) / (Math.abs(q - a.t) * l); } a.ny = (a.ny ?? n) + (n - (a.ny ?? n)) * Math.min(1, dt * 4); a.y = y;
    const h = Math.atan2(a.tx, a.tz); if (a.h === null) a.h = h; else { let d = h - a.h; d -= Math.round(d / 6.28319) * 6.28319; a.h += d * Math.min(1, dt * (1.2 + a.v * 0.35)); }
  }
  tick(dt, kam, auge) {
    const S = this.S, x = kam.x, z = kam.z, l = this.autos, an = auge.y - (this.S.welt.hoehe?.(x, z) ?? 0) < 900; let neu = this.warten > 0 ? 1 : 0; if (this.ox === undefined || Math.hypot(x - this.ox, z - this.oz) > 500) { l.length = 0; this.ox = x; this.oz = z; neu = 130; } else { this.ox = x; this.oz = z; neu = 2; } if (!an) { l.length = 0; for (const m of [...this.netze, this.kegel]) m.visible = false; this.ox = undefined; return; }
    for (let i = 0; i < neu && l.length < MAX; i++) this.setzen(x, z, neu > 2);
    const alle = this.bahnen?.length ? l.concat(this.bahnen) : l, zu = this.bild.nahe?.filter(u => u.soll || u.zu > 0.05) ?? [];
    for (let i = l.length - 1; i >= 0; i--) {
      const a = l[i]; if (Math.hypot(a.x - x, a.z - z) > WEIT + 60) { l.splice(i, 1); continue; } let v = this.tempo(a), frei = 999; const L = BAU[a.art][1] / 2;
      // Vordermann, querende Autos und geschlossene Übergänge
      for (const b of alle) { if (b === a) continue; const dx = b.x - a.x, dz = b.z - a.z; if (dx * dx + dz * dz > 4900) continue; const s = dx * a.tx + dz * a.tz, q = Math.abs(dz * a.tx - dx * a.tz), c = a.tx * b.tx + a.tz * b.tz; if (s > 0 && q < 1.7 + s * 0.03 && Math.abs(b.y - a.y) < 2.5 && (c > 0.3 || c > -0.5 && s < 14 && (a.steht < 4 || b.v > 1))) frei = Math.min(frei, s - L - (b.lang ?? BAU[b.art][1]) / 2 - 2); }
      for (const u of zu) { const dx = u.x - a.x, dz = u.z - a.z, s = dx * a.tx + dz * a.tz; if (s > 0 && s < 90 && Math.abs(dz * a.tx - dx * a.tz) < 5 + s * 0.15) { const r = s - u.b / 2 - 6 - L; if (r > -2.5) frei = Math.min(frei, r); } }
      // Vor Kurven und Ecken langsamer
      const n = a.vor > 0 ? a.i + 1 : a.i, rest = (a.vor > 0 ? 1 - a.t : a.t) * this.laenge(a.i); if (rest < 45) { const N = a.naechst ??= this.weiter(a) ?? { weg: true }; if (!N.weg) { const e = N.vor > 0 ? N.i + 1 : N.i, dx = S.X[e] - S.X[n], dz = S.Z[e] - S.Z[n], ax = (S.X[a.i + 1] - S.X[a.i]) * a.vor, az = (S.Z[a.i + 1] - S.Z[a.i]) * a.vor, c = (dx * ax + dz * az) / (Math.hypot(dx, dz) * Math.hypot(ax, az) || 1), kurz = c > 0.97 ? 99 : c > 0.8 ? 13 : c > 0.4 ? 8 : 5; v = Math.min(v, Math.sqrt(kurz * kurz + 2 * 2.2 * rest)); } }
      v = Math.min(v, frei <= 0.3 ? 0 : Math.sqrt(2 * 2.6 * frei)); a.v += klemme(v - a.v, -7 * dt, 1.9 * dt); if (a.v < 0.05) a.v = 0; a.steht = a.v < 0.2 ? a.steht + dt : 0; if (a.steht > 90 && !zu.length) { l.splice(i, 1); continue; }
      let s = a.v * dt, da = true; while (s > 0) { const g = this.laenge(a.i), r = (a.vor > 0 ? 1 - a.t : a.t) * g; if (s < r) { a.t += a.vor * s / g; break; } s -= r; const N = a.naechst ?? this.weiter(a); a.naechst = null; if (!N || N.weg || N.i < 0) { da = false; break; } a.i = N.i; a.vor = N.vor; a.t = N.vor > 0 ? 0 : 1; } if (!da) { l.splice(i, 1); continue; } this.stellen(a, dt);
    }
    const z_ = BAU.map(() => 0), o = this.o, K = this.kegel; K.count = 0; K.visible = uni.nacht.value > 0.15; for (const a of l) { const m = this.netze[a.art], k = z_[a.art]++; o.position.set(a.x - U.x, a.y, a.z - U.z); o.rotation.set(-Math.atan(a.ny), a.h, 0, 'YXZ'); o.updateMatrix(); o.matrix.toArray(m.instanceMatrix.array, k * 16); if (K.visible) { const e = BAU[a.art][1] / 2 - 2; o.translateZ(e); o.updateMatrix(); o.matrix.toArray(K.instanceMatrix.array, K.count++ * 16); } const c = LACK[a.art === 4 || a.art === 5 ? a.f % 4 : a.art === 6 ? 7 + a.f % 4 : a.f]; m.livree.setXYZ(k, c.r, c.g, c.b); } if (K.visible) K.instanceMatrix.needsUpdate = true; this.netze.forEach((m, i) => { m.count = z_[i]; m.visible = z_[i] > 0; if (z_[i]) m.instanceMatrix.needsUpdate = m.livree.needsUpdate = true; });
  }
}
