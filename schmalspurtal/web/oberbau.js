// Darstellung der Gleise: Schotterbett und Schienen als ein Netz, Schwellen mit Kleineisen gebündelt, Brücken.
import * as THREE from 'three';
import { Form, klemme, misch } from './form.js';
import { ART, stoff, uni, vertreter } from './stoffe.js';

export const SPUR = 0.56, KOPF = 0.06, ABSTAND = 0.68;
const f0 = new THREE.Color();
const ton = c => { f0.set(c); return [f0.r, f0.g, f0.b]; };
/** Querschnitt als Flächen [v0, y0, v1, y1, art, farbe], Normale zeigt nach links von (0 → 1). */
const schiene = v => {
  const k = 0.042, s = 0.012, u = 0.075, o = KOPF, blank = ton('#c9cccd'), rost = ton('#6d4f3e');
  return [[v + k, o, v - k, o, ART.stahl, blank], [v - k, o, v - k, o - 0.045, ART.stahl, ton('#8d8783')], [v + k, o - 0.045, v + k, o, ART.stahl, ton('#8d8783')], [v - k, o - 0.045, v - s, o - 0.06, ART.guss, rost], [v + s, o - 0.06, v + k, o - 0.045, ART.guss, rost], [v - s, o - 0.06, v - s, o - 0.125, ART.guss, rost], [v + s, o - 0.125, v + s, o - 0.06, ART.guss, rost], [v - s, o - 0.125, v - u, o - 0.15, ART.guss, rost], [v + u, o - 0.15, v + s, o - 0.125, ART.guss, rost]];
};
const BETT = [[-1.12, -0.17], [-1.32, -0.21], [-1.75, -0.42], [-2.15, -0.62]], SO = ton('#a59a8a'), SD = ton('#8f8474');
const bett = [[1.12, -0.17, -1.12, -0.17, ART.schotter, SO]];
for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const a = [s * -BETT[i][0], BETT[i][1]], b = [s * -BETT[i + 1][0], BETT[i + 1][1]]; bett.push(s > 0 ? [...b, ...a, ART.schotter, SD] : [...a, ...b, ART.schotter, SD]); }
const SCHIENEN = [...schiene(-SPUR), ...schiene(SPUR)];

// Einfache Fassung für die Ferne: Schienenkopf mit Flanken und drei Bettflächen
const GROB = [...[-SPUR, SPUR].flatMap(v => schiene(v).slice(0, 1).concat([[v - 0.042, KOPF, v - 0.05, -0.09, ART.guss, ton('#6d4f3e')], [v + 0.05, -0.09, v + 0.042, KOPF, ART.guss, ton('#6d4f3e')]]))];
const grobBett = [bett[0], [-1.12, -0.17, -2.15, -0.62, ART.schotter, SD], [2.15, -0.62, 1.12, -0.17, ART.schotter, SD]];
function strang(P, mitBett, fein) {
  const F = fein ? (mitBett ? [...SCHIENEN, ...bett] : SCHIENEN) : mitBett ? [...GROB, ...grobBett] : GROB, n = P.length;
  const p = new Float32Array(n * F.length * 6), N = new Float32Array(p.length), C = new Float32Array(p.length), A = new Float32Array(n * F.length * 2), I = new Uint32Array((n - 1) * F.length * 6);
  let q = 0, a = 0, i6 = 0;
  F.forEach(([v0, y0, v1, y1, art, c], f) => {
    const dv = v1 - v0, dy = y1 - y0, l = Math.hypot(dv, dy), nv = dy / l, ny = -dv / l;
    P.forEach((o, i) => {
      for (const [v, y] of [[v0, y0], [v1, y1]]) { p[q] = o.x - o.tz * v; p[q + 1] = o.y + y; p[q + 2] = o.z + o.tx * v; N[q] = -o.tz * nv; N[q + 1] = ny; N[q + 2] = o.tx * nv; C[q] = c[0]; C[q + 1] = c[1]; C[q + 2] = c[2]; q += 3; A[a++] = art; }
      if (i < n - 1) { const k = (f * n + i) * 2; I.set([k, k + 2, k + 1, k + 1, k + 2, k + 3], i6); i6 += 6; }
    });
  });
  return { p, N, C, A, I };
}
/** Dünnt die Punkte auf Geraden aus. */
function ausduennen(P) {
  const l = [P[0]]; let v = 0;
  for (let i = 1; i < P.length - 1; i++) { const a = l.at(-1), b = P[i + 1]; if (P[i].bruecke !== P[i - 1].bruecke || i - v >= 6 || a.tx * b.tx + a.tz * b.tz < 0.9994) { l.push(P[i]); v = i; } }
  l.push(P.at(-1)); return l;
}

function schwelle(fein) {
  const f = new Form('holz');
  if (!fein) { // nur Oberseite und Flanken
    const c = '#7a614c', x = 0.12, z = 0.975, o = -0.095, u = -0.2;
    f.viereck([-x, o, z], [x, o, z], [x, o, -z], [-x, o, -z], c).viereck([x, o, z], [x, u, z], [x, u, -z], [x, o, -z], c).viereck([-x, o, -z], [-x, u, -z], [-x, u, z], [-x, o, z], c); return f.geometrie();
  }
  f.box(0, -0.27, 0, 0.24, 0.175, 1.95, '#7a614c');
  for (const s of [-1, 1]) {
    f.mit('guss').box(0, -0.095, s * SPUR, 0.2, 0.014, 0.3, '#5d463a');
    for (const q of [-1, 1]) f.box(0, -0.085, s * SPUR + q * 0.095, 0.075, 0.03, 0.05, '#4c3b33').box(0, -0.055, s * SPUR + q * 0.105, 0.036, 0.034, 0.036, '#5a4a42');
  }
  return f.geometrie();
}
function lasche() { const f = new Form('guss'); for (const q of [-1, 1]) { f.box(0, KOPF - 0.125, q * 0.024, 0.5, 0.06, 0.02, '#594338'); for (const x of [-0.17, -0.06, 0.06, 0.17]) f.rohr(x, KOPF - 0.094, q * 0.045, 0.017, 0.03, '#4a3d36', 'z', 0.017, 6); } f.mit('guss').box(0, KOPF - 0.01, 0, 0.012, 0.012, 0.086, '#15130f'); return f.geometrie(); }
export function prellbock() {
  const f = new Form('holz');
  for (const s of [-1, 1]) f.box(0.1, -0.3, s * SPUR, 0.26, 1.5, 0.26, '#6f5642').koerper(new THREE.BoxGeometry(0.22, 1.75, 0.22), 0.72, 0.28, s * SPUR, '#6f5642', 0, 0, 0.75);
  f.rund(-0.1, 0.66, 0, 0.24, 0.46, 2.1, '#a3231b', 0.03).mit('lack').box(-0.225, 0.68, 0, 0.012, 0.42, 0.5, '#f1ede2');
  f.mit('schotter').box(1.0, -0.6, 0, 1.6, 0.45, 2.6, '#a59a8a');
  return f.geometrie();
}
function weichenbock() {
  const f = new Form('guss');
  f.box(0, -0.25, 0, 0.6, 0.12, 0.5, '#4a4644').rund(0, -0.13, 0, 0.3, 0.32, 0.26, '#2f3436', 0.03).koerper(new THREE.CylinderGeometry(0.025, 0.03, 0.95, 8), 0.24, 0.45, 0, '#c9c4b6', 0, 0, -0.5).koerper(new THREE.SphereGeometry(0.075, 10, 8), 0.47, 0.87, 0, '#a3231b');
  f.rohr(-0.05, 0.62, 0, 0.03, 0.95, '#2f3436', 'y', 0.03, 8).rund(-0.05, 1.05, 0, 0.27, 0.32, 0.27, '#23282a', 0.03).rohr(-0.05, 1.42, 0, 0.08, 0.1, '#23282a', 'y', 0.05, 8).mit('licht'); for (const s of [-1, 1]) f.box(-0.05 + s * 0.137, 1.11, 0, 0.012, 0.2, 0.18, '#fff3cf').box(-0.05, 1.11, s * 0.137, 0.18, 0.2, 0.012, '#fff3cf');
  return f.geometrie();
}
/** Blechträger auf gemauerten Pfeilern, mit Laufsteg und Geländer. */
function bruecke(P, welt) {
  const f = new Form(), n = P.length;
  const quer = (o, v, y) => [o.x - o.tz * v, o.y + y, o.z + o.tx * v];
  const band = (v0, y0, v1, y1, art, c, bis = n) => { f.mit(art); for (let i = 0; i < bis - 1; i++) f.viereck(quer(P[i], v0, y0), quer(P[i], v1, y1), quer(P[i + 1], v1, y1), quer(P[i + 1], v0, y0), c); };
  const kasten = (v0, v1, y0, y1, art, c) => { band(v1, y1, v0, y1, art, c); band(v0, y1, v0, y0, art, c); band(v1, y0, v1, y1, art, c); band(v0, y0, v1, y0, art, c); };
  const S = '#6c3a2f';
  for (const s of [-1, 1]) { kasten(s * 0.56 - 0.03, s * 0.56 + 0.03, -1.3, -0.3, 'lack', S); kasten(s * 0.56 - 0.17, s * 0.56 + 0.17, -0.34, -0.27, 'lack', S); kasten(s * 0.56 - 0.17, s * 0.56 + 0.17, -1.36, -1.29, 'lack', S); kasten(s * 1.18 - 0.22, s * 1.18 + 0.22, -0.2, -0.13, 'holz', '#86694d'); }
  for (const s of [-1, 1]) for (const y of [0.42, 0.88]) kasten(s * 1.44 - 0.02, s * 1.44 + 0.02, y, y + 0.04, 'guss', '#3b4442');
  const L = P.at(-1).s - P[0].s;
  const bei = s => { const q = klemme((s) / (L || 1), 0, 1) * (n - 1), i = Math.min(n - 2, Math.floor(q)), t = q - i, a = P[i], b = P[i + 1]; return { x: misch(a.x, b.x, t), y: misch(a.y, b.y, t), z: misch(a.z, b.z, t), tx: a.tx, tz: a.tz }; };
  for (let s = 0; s <= L; s += 1.5) {
    const o = bei(s), ry = -Math.atan2(o.tz, o.tx), t = new Form('guss');
    for (const q of [-1, 1]) t.box(0, -0.3, q * 1.44, 0.05, 1.22, 0.05, '#3b4442').box(0, -0.38, q * 1.1, 0.09, 0.1, 0.9, '#5d352b').mit('lack').box(0, -1.29, q * 0.66, 0.05, 0.96, 0.17, S).box(0, -1.29, q * 0.46, 0.05, 0.96, 0.17, S).mit('guss');
    t.box(0, -1.2, 0, 0.07, 0.09, 1.1, S);
    f.form(t, o.x, o.y, o.z, ry);
  }
  const pfeiler = [0, L]; const felder = Math.max(1, Math.round(L / 11)); for (let i = 1; i < felder; i++) pfeiler.push(L * i / felder);
  for (const [k, s] of pfeiler.entries()) {
    const o = bei(s), ry = -Math.atan2(o.tz, o.tx), oben = o.y - 1.36, grund = Math.min(welt.hoehe(o.x, o.z), oben - 0.6) - 1.2, h = oben - grund, t = new Form('mauer'), rand = k < 2, c = '#b3a797';
    const g = new THREE.CylinderGeometry(1, 1 + h * 0.03, h, 4, 1); g.rotateY(Math.PI / 4); g.scale((rand ? 1.5 : 0.95), 1, 2.0); const flach = g.toNonIndexed(); flach.computeVertexNormals();
    t.koerper(flach, 0, grund + h / 2 - o.y, 0, c).mit('fels').rund(0, oben - 0.22 - o.y, 0, rand ? 2.4 : 1.6, 0.24, 3.2, '#c4bba9', 0.03);
    if (rand) { const d = k ? 1 : -1; t.mit('mauer').box(d * 1.1, oben - o.y - 0.02, 0, 0.8, 1.0, 3.2, c).box(d * 1.9, oben - o.y - 1.8, 0, 2.4, 2.72, 3.4, c); }
    else if (welt.hoehe(o.x, o.z) < 0.6) t.mit('fels').rund(0, -0.9 - o.y, 0, 2.5 + h * 0.05, 1.25, 4.1 + h * 0.08, '#a79e8e', 0.2);
    f.form(t, o.x, o.y, o.z, ry);
  }
  return f;
}

function vereinen(S) {
  let v = 0, i = 0;
  for (const s of S) { v += s.A.length; i += s.I.length; }
  const p = new Float32Array(v * 3), N = new Float32Array(v * 3), C = new Float32Array(v * 3), A = new Float32Array(v), I = new Uint32Array(i); v = i = 0;
  for (const s of S) { p.set(s.p, v * 3); N.set(s.N, v * 3); C.set(s.C, v * 3); A.set(s.A, v); for (let k = 0; k < s.I.length; k++) I[i + k] = s.I[k] + v; v += s.A.length; i += s.I.length; }
  const g = new THREE.BufferGeometry();
  for (const [n, a, z] of [['position', p, 3], ['normal', N, 3], ['color', C, 3], ['art', A, 1]]) g.setAttribute(n, new THREE.BufferAttribute(a, z));
  g.setIndex(new THREE.BufferAttribute(I, 1));
  return g;
}

// ---------- Tunnel ----------
const BOGEN = [[-2.35, -0.55], [-2.35, 2.3], [-2.1, 3.2], [-1.5, 3.95], [-0.75, 4.35], [0, 4.5], [0.75, 4.35], [1.5, 3.95], [2.1, 3.2], [2.35, 2.3], [2.35, -0.55]];
/** Gemauerte Röhre, nur von innen zu sehen. */
function roehre(P) {
  const f = new Form('mauer'), q = (o, [v, y]) => [o.x - o.tz * v, o.y + y, o.z + o.tx * v];
  for (let i = 0; i < P.length - 1; i++) { for (let k = 0; k < BOGEN.length - 1; k++) f.viereck(q(P[i], BOGEN[k + 1]), q(P[i], BOGEN[k]), q(P[i + 1], BOGEN[k]), q(P[i + 1], BOGEN[k + 1]), '#6d655b'); f.viereck(q(P[i], BOGEN[0]), q(P[i], BOGEN[10]), q(P[i + 1], BOGEN[10]), q(P[i + 1], BOGEN[0]), '#4a443d'); }
  return f;
}
/** Portal; +x zeigt in den Berg. */
function portal() {
  const f = new Form('mauer'), u = [[-5.6, -1.4], [5.6, -1.4], [5.6, 5.4], [3.6, 7.3], [-3.6, 7.3], [-5.6, 5.4]], loch = BOGEN.map(([v, y]) => [v, y]);
  f.platte(u, [loch], 2.6, -0.1, 0, 0, '#a5988a', Math.PI / 2);
  f.mit('fels'); const b = BOGEN.slice(1, 10); // Bogensteine
  for (let i = 0; i < b.length - 1; i++) { const [v0, y0] = b[i], [v1, y1] = b[i + 1], m = Math.hypot(v1 - v0, y1 - y0); f.koerper(new THREE.BoxGeometry(0.34, m * 1.04, 0.62), -1.42, (y0 + y1) / 2 + ((y0 + y1) / 2 - 2.2) * 0.07, -(v0 + v1) / 2 * 1.09, i % 2 ? '#c9c0ae' : '#b8ae9c', Math.atan2(-(v1 - v0), y1 - y0) , 0, 0); }
  f.box(-0.1, 7.2, 0, 3.0, 0.36, 7.8, '#c4bba9').box(-1.45, 5.3, 0, 0.3, 0.9, 0.8, '#d2c9b6');
  for (const s of [-1, 1]) f.koerper(new THREE.BoxGeometry(3.0, 0.34, 2.95), -0.1, 6.45, s * 4.65, '#c4bba9', s * 0.76).mit('mauer').box(-3.0, -1.4, s * 5.3, 3.6, 3.6, 0.7, '#a5988a').mit('fels').box(-3.0, 2.15, s * 5.3, 3.8, 0.24, 0.9, '#c4bba9');
  return f.geometrie();
}

const RASTER = 100;
export class Oberbau {
  constructor(gruppe, welt) {
    this.gruppe = gruppe; this.welt = welt; this.teile = new Map(); this.felder = new Map(); this.schmutz = true; this.weite = 60;
    const I = (g, n, schatten) => { const m = new THREE.InstancedMesh(g, stoff, n); m.count = 0; m.frustumCulled = false; m.receiveShadow = true; m.castShadow = schatten; gruppe.add(m); return m; };
    this.fern = I(schwelle(false), 9000, false); this.nah = I(schwelle(true), 700, false); this.laschen = I(lasche(), 400, false); this.boecke = I(prellbock(), 600, true); this.weichen = I(weichenbock(), 900, true); this.portale = I(portal(), 300, true);
    for (const m of [this.nah, this.fern, this.laschen, this.boecke, this.weichen]) m.layers.set(1); // nicht im Spiegelbild
  }
  feld(p) { const k = Math.floor(p.x / RASTER) + '/' + Math.floor(p.z / RASTER); let f = this.felder.get(k); if (!f) this.felder.set(k, f = { teile: new Set(), alt: true, lagen: [], stoesse: [], x: (Math.floor(p.x / RASTER) + 0.5) * RASTER, z: (Math.floor(p.z / RASTER) + 0.5) * RASTER }); return f; }
  /** Merkt eine Kante vor; gebaut werden nur die Felder, die sich ändern. */
  dazu(e) {
    this.weg(e.id);
    const f = this.feld(e.punkte[e.punkte.length >> 1]), t = { e, f }; f.teile.add(t); f.alt = true;
    this.teile.set(e.id, t); this.schmutz = true;
  }
  weg(id) { const t = this.teile.get(id); if (t) { t.f.teile.delete(t); t.f.alt = true; this.teile.delete(id); } this.schmutz = true; }
  /** Schwellen an Weichen hängen vom Nachbargleis ab: dessen Feld ebenfalls erneuern. */
  form(t) {
    if (t.straenge) return;
    const e = t.e, P = ausduennen(e.punkte); t.straenge = []; t.bauten = null; let von = 0;
    for (let i = 1; i < P.length; i++) { // Abschnitte mit und ohne Brücke
      const auf = !!(P[i - 1].bruecke && P[i].bruecke);
      if (i === P.length - 1 || !!(P[i].bruecke && P[i + 1].bruecke) !== auf) { const Q = P.slice(von, i + 1); t.straenge.push([strang(Q, !auf, true), strang(Q, !auf, false)]); von = i; }
    }
    for (const [was, bau] of [['bruecke', l => bruecke(l, this.welt)], ['tunnel', roehre]]) {
      let l = []; const ab = () => { if (l.length > 2) { t.bauten ??= new Form(); t.bauten.form(bau(l), 0, 0, 0); } l = []; };
      for (const p of e.punkte) if (p[was]) l.push(p); else ab();
      ab();
    }
  }
  feldBauen(f, netz) {
    f.alt = false; const L = [...f.teile]; for (const t of L) this.form(t);
    for (const m of [f.fein, f.grob, f.bau]) if (m) { this.gruppe.remove(m); m.geometry.dispose(); if (m.isInstancedMesh) m.dispose(); }
    f.fein = f.grob = f.bau = null; f.lagen = []; f.stoesse = [];
    if (!L.length) return;
    const S = L.flatMap(t => t.straenge), fein = f.fein = new THREE.Mesh(vereinen(S.map(s => s[0])), stoff), grob = f.grob = new THREE.InstancedMesh(vereinen(S.map(s => s[1])), stoff, 1); fein.receiveShadow = grob.receiveShadow = true; fein.layers.set(1);
    grob.setMatrixAt(0, new THREE.Matrix4()); let nah = false;
    f.stelle = v => { nah = v; fein.visible = v; grob.count = v ? 0 : 1; }; f.stelle(false); grob.spiegeln = { an: () => { grob.count = 1; }, aus: () => { grob.count = nah ? 0 : 1; } };
    vertreter.add(grob); grob.addEventListener('dispose', () => vertreter.delete(grob));
    fein.geometry.computeBoundingSphere(); f.kugel = fein.geometry.boundingSphere; grob.boundingSphere = f.kugel; this.gruppe.add(fein, grob);
    if (L.some(t => t.bauten)) { const b = new Form(); for (const t of L) if (t.bauten) b.form(t.bauten, 0, 0, 0); f.bau = new THREE.Mesh(b.geometrie(), stoff); f.bau.castShadow = f.bau.receiveShadow = true; this.gruppe.add(f.bau); }
    // Schwellen und Schienenstöße; vor Weichen teilen sich zwei Gleise lange Schwellen.
    const partner = (e, o) => { const l = netz.knoten.get(o.n).seiten[o.s]; return l.length === 2 ? netz.kanten.get(l[0] === e.id ? l[1] : l[0]) : null; };
    for (const { e } of L) {
      const n = Math.max(2, Math.round(e.laenge / ABSTAND)), A = partner(e, e.a), B = partner(e, e.b);
      for (let k = 0; k < n; k++) {
        const s = (k + 0.5) * e.laenge / n, o = netz.ort(e, s); let dv = 0, sz = 1, aus = false;
        for (const [g, d, an] of [[A, s, e.a], [B, e.laenge - s, e.b]]) {
          if (!g || d > 24 || d > g.laenge) continue;
          const vorn = g.a.n === an.n && g.a.s === an.s, r = netz.ort(g, vorn ? d : g.laenge - d), a = -(r.x - o.x) * o.tz + (r.z - o.z) * o.tx;
          if (Math.abs(a) < 1.75 && Math.abs(r.y - o.y) < 0.05) { // bei verschiedener Höhe verdeckt das höhere Bett gemeinsame Schwellen, dann behält jedes Gleis eigene
            if (e.id > g.id) aus = true; else { dv = a / 2; sz = 1 + Math.abs(a) / 1.95; } }
        }
        if (!aus) f.lagen.push(lage(o, dv, sz));
      }
      const st = Math.max(1, Math.round(e.laenge / 8)); for (let k = 0; k < st; k++) { const o = netz.ort(e, k * e.laenge / st); for (const v of [-SPUR, SPUR]) f.stoesse.push(lage(o, v, 1)); }
    }
  }
  bauen(netz) {
    this.schmutz = false;
    for (const f of [...this.felder.values()]) if (f.alt) for (const t of f.teile) for (const o of [t.e.a, t.e.b]) for (const id of netz.knoten.get(o.n)?.seiten.flat() ?? []) { const q = this.teile.get(id); if (q && q.f !== f && !q.f.alt) q.f.neu = true; }
    for (const [k, f] of this.felder) if (f.alt || f.neu) { f.neu = false; this.feldBauen(f, netz); if (!f.teile.size) this.felder.delete(k); }
    let b1 = 0, w1 = 0, p1 = 0; this.loecher = [];
    for (const k of netz.knoten.values()) for (const s of [0, 1]) {
      const r = s ? -1 : 1, o = { x: k.x, y: k.y, z: k.z, tx: Math.cos(k.w) * r, tz: Math.sin(k.w) * r };
      if (!k.seiten[s].length && b1 < 600) this.boecke.instanceMatrix.array.set(lage({ ...o, x: o.x + o.tx * 0.1, z: o.z + o.tz * 0.1 }, 0, 1), 16 * b1++);
      if (k.seiten[s].length === 2 && w1 < 900) {
        // Der Hebel steht auf der Seite, zu der das abzweigende Gleis nicht führt.
        const m = k.seiten[s].reduce((a, id) => { const e = netz.kanten.get(id), v = e.a.n === k.id && e.a.s === s, p = netz.ort(e, v ? Math.min(12, e.laenge) : Math.max(0, e.laenge - 12)); return a - (p.x - o.x) * o.tz + (p.z - o.z) * o.tx; }, 0);
        this.weichen.instanceMatrix.array.set(lage({ ...o, x: o.x + o.tx * 1.2, z: o.z + o.tz * 1.2 }, m > 0 ? -1.75 : 1.75, 1), 16 * w1++);
      }
    }
    // Portale an den Enden jedes Tunnels, außer dort, wo er im nächsten Gleisstück weitergeht
    for (const e of netz.kanten.values()) for (const [v, n] of netz.laeufe(e.punkte, 'tunnel')) for (const [i, r] of [[v, 1], [n, -1]]) {
      const rand = i === 0 ? e.a : i === e.punkte.length - 1 ? e.b : null;
      if (rand && netz.knoten.get(rand.n).seiten[1 - rand.s].some(id => { const q = netz.kanten.get(id), P = q.punkte; return (q.a.n === rand.n && q.a.s === 1 - rand.s ? P[0] : P.at(-1)).tunnel; })) continue;
      const p = e.punkte[i], o = { x: p.x, y: p.y, z: p.z, tx: p.tx * r, tz: p.tz * r };
      if (p1 < 300) { this.portale.instanceMatrix.array.set(lage(o, 0, 1), 16 * p1++); this.loecher.push(o); }
    }
    for (const [m, n] of [[this.boecke, b1], [this.weichen, w1], [this.portale, p1]]) { m.count = n; m.visible = n > 0; m.instanceMatrix.needsUpdate = true; }
  }
  aktuell(blick, netz) {
    if (this.schmutz) { this.bauen(netz); this.nr = -1; }
    if (this.nr === blick.nr) return;
    this.nr = blick.nr; const p = blick.p, R = this.weite ** 2, W = 420 ** 2; let a = 0, b = 0, c = 0;
    const nah = this.nah.instanceMatrix.array, fern = this.fern.instanceMatrix.array, st = this.laschen.instanceMatrix.array;
    for (const f of this.felder.values()) {
      if (!f.kugel || !f.fein) continue;
      const d0 = f.kugel.distanceToPoint(p), da = d0 < 1500; f.stelle(da && d0 < this.weite * 0.9); if (!da) f.grob.count = 0; if (f.bau) f.bau.visible = da;
      if (d0 > 420 || !blick.sieht(f.kugel.center.x, f.kugel.center.y, f.kugel.center.z, f.kugel.radius)) continue;
      for (const m of f.lagen) { const d = (m[12] - p.x) ** 2 + (m[13] - p.y) ** 2 + (m[14] - p.z) ** 2; if (d > W || !blick.sieht(m[12], m[13], m[14], 2)) continue; if (d < R && a < 700) nah.set(m, 16 * a++); else if (b < 9000) fern.set(m, 16 * b++); }
      if (d0 < this.weite) for (const m of f.stoesse) if ((m[12] - p.x) ** 2 + (m[13] - p.y) ** 2 + (m[14] - p.z) ** 2 < R * 0.5 && c < 400) st.set(m, 16 * c++);
    }
    for (const [m, n] of [[this.nah, a], [this.fern, b], [this.laschen, c]]) { m.count = n; m.visible = n > 0; m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, n * 16); m.instanceMatrix.needsUpdate = true; }
    // Die nächsten Tunnelöffnungen schneidet der Geländeshader aus.
    const l = this.loecher.length > 6 ? [...this.loecher].sort((q, r) => (q.x - p.x) ** 2 + (q.z - p.z) ** 2 - (r.x - p.x) ** 2 - (r.z - p.z) ** 2) : this.loecher;
    for (let i = 0; i < 6; i++) { const o = l[i]; uni.loch.value[i].set(o?.x ?? 1e7, o?.y ?? 0, o?.z ?? 1e7); uni.lochRichtung.value[i].set(o?.tx ?? 1, o?.tz ?? 0); }
  }
}
const M = new THREE.Matrix4(), QU = new THREE.Quaternion(), OBEN = new THREE.Vector3(0, 1, 0), ORT = new THREE.Vector3(), GR = new THREE.Vector3();
function lage(o, dv, sz) { QU.setFromAxisAngle(OBEN, -Math.atan2(o.tz, o.tx)); ORT.set(o.x - o.tz * dv, o.y, o.z + o.tx * dv); GR.set(1, 1, sz); return M.compose(ORT, QU, GR).toArray(); }
