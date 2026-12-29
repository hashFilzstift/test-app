// Darstellung der Gleise: Schotterbett und Schienen als ein Netz, Schwellen mit Kleineisen gebündelt, Brücken.
import * as THREE from 'three';
import { Form, klemme, misch } from './form.js';
import { ART, stoff, vertreter } from './stoffe.js';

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
function prellbock() {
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

export class Oberbau {
  constructor(gruppe, welt) {
    this.gruppe = gruppe; this.welt = welt; this.teile = new Map(); this.schmutz = true; this.weite = 60;
    const I = (g, n, schatten) => { const m = new THREE.InstancedMesh(g, stoff, n); m.count = 0; m.frustumCulled = false; m.receiveShadow = true; m.castShadow = schatten; gruppe.add(m); return m; };
    this.fern = I(schwelle(false), 9000, false); this.nah = I(schwelle(true), 700, false); this.laschen = I(lasche(), 400, false); this.boecke = I(prellbock(), 160, true); this.weichen = I(weichenbock(), 200, true);
    for (const m of [this.nah, this.fern, this.laschen, this.boecke, this.weichen]) m.layers.set(1); // nicht im Spiegelbild
    this.felder = [];
    this.brueckenNetz = new THREE.Mesh(new THREE.BufferGeometry(), stoff); this.brueckenNetz.receiveShadow = true; gruppe.add(this.brueckenNetz);
    this.brueckenNetz.castShadow = true;
  }
  /** Bereitet eine Kante vor; gezeichnet wird gesammelt in aktuell(). */
  dazu(e) {
    const P = ausduennen(e.punkte), t = { straenge: [], bruecken: null };
    let von = 0;
    for (let i = 1; i < P.length; i++) { // Abschnitte mit und ohne Brücke
      const auf = P[i - 1].bruecke && P[i].bruecke;
      if (i === P.length - 1 || (P[i].bruecke && P[i + 1].bruecke) !== auf) { const Q = P.slice(von, i + 1); t.straenge.push([strang(Q, !auf, true), strang(Q, !auf, false), Q[Q.length >> 1]]); von = i; }
    }
    let l = [];
    const ab = () => { if (l.length > 2) { t.bruecken ??= new Form(); t.bruecken.form(bruecke(l, this.welt), 0, 0, 0); } l = []; };
    for (const p of e.punkte) if (p.bruecke) l.push(p); else ab();
    ab();
    this.teile.set(e.id, t); this.schmutz = true;
  }
  weg(id) { this.teile.delete(id); this.schmutz = true; }
  bauen(netz) {
    this.schmutz = false;
    // Gleise je Feld von 100 x 100, einmal fein und einmal einfach
    for (const f of this.felder) { for (const m of [f.fein, f.grob]) { this.gruppe.remove(m); m.geometry.dispose(); } f.grob.dispose(); }
    this.felder = [];
    const F = new Map();
    for (const t of this.teile.values()) for (const s of t.straenge) { const k = Math.floor(s[2].x / 100) + '/' + Math.floor(s[2].z / 100); if (!F.has(k)) F.set(k, []); F.get(k).push(s); }
    for (const l of F.values()) {
      const fein = new THREE.Mesh(vereinen(l.map(s => s[0])), stoff), grob = new THREE.InstancedMesh(vereinen(l.map(s => s[1])), stoff, 1); fein.receiveShadow = grob.receiveShadow = true; fein.layers.set(1);
      grob.setMatrixAt(0, new THREE.Matrix4()); let nah = false;
      const f = { fein, grob, stelle: v => { nah = v; fein.visible = v; grob.count = v ? 0 : 1; } }; grob.spiegeln = { an: () => { grob.count = 1; }, aus: () => { grob.count = nah ? 0 : 1; } };
      vertreter.add(grob); grob.addEventListener('dispose', () => vertreter.delete(grob));
      fein.geometry.computeBoundingSphere(); f.kugel = fein.geometry.boundingSphere; grob.boundingSphere = f.kugel; this.gruppe.add(fein, grob); this.felder.push(f);
    }
    const b = new Form(); for (const t of this.teile.values()) if (t.bruecken) b.form(t.bruecken, 0, 0, 0);
    this.brueckenNetz.geometry.dispose(); this.brueckenNetz.geometry = b.geometrie(); this.brueckenNetz.visible = b.p.length > 0;
    // Schwellen und Schienenstöße aller Kanten; vor Weichen teilen sich zwei Gleise lange Schwellen.
    this.lagen = []; this.stoesse = [];
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), Z = new THREE.Vector3(1, 1, 1);
    const lage = (o, dv, sz) => { q.setFromAxisAngle(Y, -Math.atan2(o.tz, o.tx)); P.set(o.x - o.tz * dv, o.y, o.z + o.tx * dv); Z.set(1, 1, sz); return M.compose(P, q, Z).toArray(); };
    const partner = (e, o) => { const l = netz.knoten.get(o.n).seiten[o.s]; return l.length === 2 ? netz.kanten.get(l[0] === e.id ? l[1] : l[0]) : null; };
    for (const e of netz.kanten.values()) {
      const n = Math.max(2, Math.round(e.laenge / ABSTAND)), A = partner(e, e.a), B = partner(e, e.b);
      for (let k = 0; k < n; k++) {
        const s = (k + 0.5) * e.laenge / n, o = netz.ort(e, s); let dv = 0, sz = 1, aus = false;
        for (const [f, d, an] of [[A, s, e.a], [B, e.laenge - s, e.b]]) {
          if (!f || d > 24 || d > f.laenge) continue;
          const vorn = f.a.n === an.n && f.a.s === an.s, r = netz.ort(f, vorn ? d : f.laenge - d), a = -(r.x - o.x) * o.tz + (r.z - o.z) * o.tx;
          if (Math.abs(a) < 1.75) { if (e.id > f.id) aus = true; else { dv = a / 2; sz = 1 + Math.abs(a) / 1.95; } }
        }
        if (!aus) this.lagen.push(lage(o, dv, sz));
      }
      const st = Math.max(1, Math.round(e.laenge / 8)); for (let k = 0; k < st; k++) { const o = netz.ort(e, k * e.laenge / st); for (const v of [-SPUR, SPUR]) this.stoesse.push(lage(o, v, 1)); }
    }
    let b1 = 0, w1 = 0;
    for (const k of netz.knoten.values()) for (const s of [0, 1]) {
      const r = s ? -1 : 1, o = { x: k.x, y: k.y, z: k.z, tx: Math.cos(k.w) * r, tz: Math.sin(k.w) * r };
      if (!k.seiten[s].length && b1 < 160) this.boecke.instanceMatrix.array.set(lage({ ...o, x: o.x + o.tx * 0.1, z: o.z + o.tz * 0.1 }, 0, 1), 16 * b1++);
      if (k.seiten[s].length === 2 && w1 < 200) {
        // Der Hebel steht auf der Seite, zu der das abzweigende Gleis nicht führt.
        const m = k.seiten[s].reduce((a, id) => { const e = netz.kanten.get(id), v = e.a.n === k.id && e.a.s === s, p = netz.ort(e, v ? Math.min(12, e.laenge) : Math.max(0, e.laenge - 12)); return a - (p.x - o.x) * o.tz + (p.z - o.z) * o.tx; }, 0);
        this.weichen.instanceMatrix.array.set(lage({ ...o, x: o.x + o.tx * 1.2, z: o.z + o.tz * 1.2 }, m > 0 ? -1.75 : 1.75, 1), 16 * w1++);
      }
    }
    this.boecke.count = b1; this.weichen.count = w1; this.boecke.visible = b1 > 0; this.weichen.visible = w1 > 0;
    this.boecke.instanceMatrix.needsUpdate = this.weichen.instanceMatrix.needsUpdate = true;
  }
  aktuell(blick, netz) {
    if (this.schmutz) { this.bauen(netz); this.nr = -1; }
    if (this.nr === blick.nr) return;
    this.nr = blick.nr; const p = blick.p;
    for (const f of this.felder) f.stelle(f.kugel.distanceToPoint(p) < this.weite * 0.9);
    const R = this.weite ** 2, W = 420 ** 2; let a = 0, b = 0, c = 0;
    const nah = this.nah.instanceMatrix.array, fern = this.fern.instanceMatrix.array, st = this.laschen.instanceMatrix.array;
    for (const m of this.lagen) { const d = (m[12] - p.x) ** 2 + (m[13] - p.y) ** 2 + (m[14] - p.z) ** 2; if (d > W || !blick.sieht(m[12], m[13], m[14], 2)) continue; if (d < R && a < 700) nah.set(m, 16 * a++); else if (b < 9000) fern.set(m, 16 * b++); }
    for (const m of this.stoesse) if ((m[12] - p.x) ** 2 + (m[13] - p.y) ** 2 + (m[14] - p.z) ** 2 < R * 0.5 && c < 400) st.set(m, 16 * c++);
    for (const [m, n] of [[this.nah, a], [this.fern, b], [this.laschen, c]]) { m.count = n; m.visible = n > 0; m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, n * 16); m.instanceMatrix.needsUpdate = true; }
  }
}
