// Häuser, Bahnhöfe und Industriebauten.
import * as THREE from 'three';
import { Form, zufall } from './form.js';
import { stoff } from './stoffe.js';

const RAHMEN = '#ece7da', GLASF = '#28323a';
// Der Rotanteil einer Scheibe legt fest, ob und wann abends Licht brennt.
let nummer = 0; export const scheibe = () => new THREE.Color().setRGB((((nummer++ * 0.618) % 1) * 0.94 + 0.02) * 0.05, 0.032, 0.042);

/** Haus um den Ursprung, Traufe längs x, Eingang auf der Seite +z. */
export function haus(sx, sz, h, o) {
  const f = new Form(), dh = sz * (o.steil ?? 0.46), ueber = 0.42, wand = o.wand, art = o.art ?? 'putz';
  f.mit('fels').box(0, -0.6, 0, sx + 0.16, 0.95, sz + 0.16, '#8d877c');
  f.mit(art, o.livree).box(0, 0.3, 0, sx, h - 0.3, sz, wand);
  // Giebeldreiecke
  f.mit(o.giebel ?? art, o.livree && !o.giebel);
  for (const s of [-1, 1]) { const x = s * sx / 2, a = [x, h, -sz / 2], b = [x, h, sz / 2], c = [x, h + dh, 0]; if (s > 0) f.viereck(a, c, b, b, o.giebelfarbe ?? wand); else f.viereck(b, c, a, a, o.giebelfarbe ?? wand); }
  // Dachflächen mit Dicke, First, Ortgang und Dachrinne
  const L = sx / 2 + ueber, n = Math.atan2(dh, sz / 2), T = Math.hypot(sz / 2, dh) + ueber, dick = 0.14;
  for (const s of [-1, 1]) {
    const g = new THREE.BoxGeometry(L * 2, dick, T), my = h + dh - Math.sin(n) * T / 2 + 0.07, mz = s * Math.cos(n) * T / 2;
    f.mit(o.dachart ?? 'dach').koerper(g, 0, my, mz, o.dach, s * n);
    const ty = h + dh - Math.sin(n) * T, tz = s * Math.cos(n) * T;
    f.mit('stahl').rohr(0, ty + 0.02, tz + s * 0.05, 0.075, L * 2, '#8b8f92', 'x', 0.075, 8);
    f.rohr(L - 0.5, h / 2 + 0.05, s * (sz / 2 + 0.07), 0.05, h, '#8b8f92', 'y', 0.05, 6);
    f.mit('holz'); for (const e of [-1, 1]) f.koerper(new THREE.BoxGeometry(0.09, 0.24, T), e * (L + 0.02), my - 0.05, mz, o.holz ?? '#5b4330', s * n);
  }
  f.mit('dach').rohr(0, h + dh + 0.12, 0, 0.13, L * 2, o.dach, 'x', 0.13, 8);
  if (o.schornstein !== false) { const x = sx * 0.24; f.mit('mauer').box(x, h + dh * 0.45, sz * 0.12, 0.62, dh * 0.62 + 0.7, 0.62, '#9a5a44').mit('fels').box(x, h + dh * 1.07 + 0.68, sz * 0.12, 0.78, 0.12, 0.78, '#8f897e').mit('guss').rohr(x, h + dh * 1.07 + 0.95, sz * 0.12, 0.13, 0.34, '#3a3532', 'y', 0.13, 8); }
  // Fenster und Türen
  const fenster = (x, y, z, b, q, seite) => {
    const p = (dx, dy, dz, wx, wy, wz, c) => seite ? f.box(z + Math.sign(z) * dz, y + dy, x + dx, wz, wy, wx, c) : f.box(x + dx, y + dy, z + Math.sign(z) * dz, wx, wy, wz, c);
    f.mit('fenster'); p(0, 0, 0.0, b, q, 0.05, scheibe());
    if (!Form.fein) { f.mit('lack'); p(0, -0.08, -0.02, b + 0.16, q + 0.16, 0.05, RAHMEN); return; }
    f.mit('lack'); p(0, -0.05, 0.03, b + 0.16, 0.08, 0.1, RAHMEN); p(0, q - 0.03, 0.03, b + 0.16, 0.08, 0.1, RAHMEN); for (const s of [-1, 1]) p(s * (b / 2 + 0.04), 0, 0.03, 0.08, q, 0.1, RAHMEN); p(0, 0, 0.035, 0.05, q, 0.05, RAHMEN); p(0, q * 0.62, 0.035, b, 0.045, 0.05, RAHMEN);
    f.mit('fels'); p(0, -0.13, 0.08, b + 0.3, 0.08, 0.22, '#b5aea0');
    if (o.laden) { f.mit('holz'); for (const s of [-1, 1]) p(s * (b * 0.78 + 0.08), 0, 0.03, b * 0.5, q, 0.05, o.laden); }
  };
  const zahl = Math.max(2, Math.round(sx / 2.2)), ab = sx / zahl, etagen = h > 4.2 ? 2 : 1;
  for (let e = 0; e < etagen; e++) for (const s of [-1, 1]) for (let i = 0; i < zahl; i++) {
    const x = -sx / 2 + ab * (i + 0.5), y = 0.95 + e * (h / etagen - 0.1), z = s * (sz / 2 + 0.01);
    if (s > 0 && !e && i === Math.floor(zahl / 2)) {
      f.mit('fels').box(x, 0, z + 0.45, 1.5, 0.32, 0.9, '#a29b8d').mit('holz').box(x, 0.32, z, 0.95, 1.95, 0.08, o.tuer ?? '#5a3a24').mit('lack').box(x, 2.27, z + 0.02, 1.15, 0.1, 0.12, RAHMEN);
      for (const q of [-1, 1]) f.box(x + q * 0.53, 0.32, z + 0.02, 0.1, 1.95, 0.12, RAHMEN);
      f.mit('messing').koerper(new THREE.SphereGeometry(0.045, 8, 6), x + 0.34, 1.25, z + 0.08, '#d8b25a');
    } else fenster(x, y, z, Math.min(0.95, ab * 0.42), 1.2, false);
  }
  for (const s of [-1, 1]) { if (sz > 4) for (const q of [-1, 1]) fenster(q * sz * 0.22, 0.95, s * (sx / 2 + 0.01), 0.8, 1.2, true); fenster(0, h + 0.12, s * (sx / 2 + 0.01), 0.62, Math.min(0.85, dh * 0.42), true); }
  if (Form.fein) { // Vordach über der Tür, Dachfenster, Antenne
    const x = -sx / 2 + ab * (Math.floor(zahl / 2) + 0.5); f.mit('dach').koerper(new THREE.BoxGeometry(1.7, 0.08, 1.05), x, 2.62, sz / 2 + 0.5, o.dach, 0.25).mit('holz'); for (const q of [-0.7, 0.7]) f.koerper(new THREE.BoxGeometry(0.08, 0.08, 0.9), x + q, 2.3, sz / 2 + 0.34, '#5b4330', -0.85);
    for (const [u, s] of [[-sx * 0.24, 1], [sx * 0.02, -1]]) { const t = T * 0.5, y = h + dh - Math.sin(n) * t + 0.16, z = s * Math.cos(n) * t; f.mit('stahl').koerper(new THREE.BoxGeometry(0.95, 0.07, 1.25), u, y, z, '#4c5154', s * n).mit('fenster').koerper(new THREE.BoxGeometry(0.76, 0.05, 1.05), u, y + 0.03, z, scheibe(), s * n); }
  }
  if (o.fachwerk) {
    f.mit('holz'); const c = '#4a3524';
    for (const s of [-1, 1]) { for (const y of [h * 0.52, h - 0.16]) f.box(0, y, s * (sz / 2 + 0.02), sx, 0.16, 0.08, c); for (let i = 0; i <= zahl; i++) f.box(-sx / 2 + ab * i, 0.35, s * (sz / 2 + 0.02), 0.16, h - 0.35, 0.08, c); }
  }
  return f;
}

export function laterne(f, x, z, h = 3.4) {
  f.mit('guss').rohr(x, h / 2, z, 0.07, h, '#2a3230', 'y', 0.045, 8).rohr(x, 0.2, z, 0.13, 0.4, '#2a3230', 'y', 0.09, 8).dreh(x, h, z, [[0.02, 0.5], [0.24, 0.36], [0.26, 0.32], [0.17, 0.3]], '#2a3230', 10);
  f.mit('licht').rohr(x, h + 0.16, z, 0.11, 0.3, '#ffe2a0', 'y', 0.16, 8);
}
function stapel(f, x, y, z, arten, lang) {
  f.mit('holz');
  for (let l = 0; l < 5; l++) for (let i = 0; i < 6; i++) f.box(x + ((l * 7 + i * 3) % 5 - 2) * 0.03, y + l * 0.3, z - 0.95 + i * 0.38, lang, 0.2, 0.34, arten[(l + i) % arten.length]);
  for (let l = 0; l < 4; l++) for (const s of [-1, 1]) f.box(x + s * lang * 0.35, y + 0.2 + l * 0.3, z, 0.12, 0.1, 2.3, '#a98a5c');
}
function haufen(f, x, z, r, h, art, c, seed) {
  const g = new THREE.SphereGeometry(1, 22, 9, 0, 6.2832, 0, Math.PI / 2), a = g.attributes.position, w = zufall(seed);
  const w1 = w() * 6, w2 = w() * 6;
  for (let i = 0; i < a.count; i++) { const px = a.getX(i), pz = a.getZ(i), d = Math.hypot(px, pz), q = Math.atan2(pz, px); a.setXYZ(i, px * r * (1 + Math.sin(q * 3 + w1) * 0.12), h * (1 - d) * (1 - d * 0.15) + Math.sin(q * 5 + w2) * 0.12 * (1 - d) - 0.05, pz * r * (1 + Math.cos(q * 2 + w2) * 0.12)); }
  g.computeVertexNormals(); f.mit(art).koerper(g, x, 0, z, c);
}

/** Bahnsteig mit Kante, Empfangsgebäude, Bank, Schild, Laternen und Wasserkran; dv verschiebt alles quer zum Gleis. */
function bahnsteig(f, L, dv, vs = 0) {
  const h = L / 2, z = v => v - dv;
  f.mit('mauer').box(vs, -0.3, z(-5.5), L, 0.95, 2.5, '#a08c7c').mit('fels').box(vs, 0.65, z(-4.36), L, 0.12, 0.42, '#c9c3b6').mit('schotter').box(vs, 0.6, z(-5.7), L, 0.13, 2.2, '#b3a48c').mit('lack').box(vs, 0.772, z(-4.62), L, 0.006, 0.09, '#f2efe6');
  f.form(haus(9, 5, 3.6, { wand: '#dccba8', dach: '#a5523a', art: 'mauer', giebel: 'holz', giebelfarbe: '#6f5138', laden: '#3f5c48' }), -8, 0, z(-10.4));
  f.mit('holz').box(-8, 2.95, z(-7.35), 9.4, 0.12, 1.5, '#6f5138'); for (const x of [-12.2, -8, -3.8]) f.box(x, 0.7, z(-6.75), 0.14, 2.3, 0.14, '#6f5138');
  f.mit('holz').box(5, 1.2, z(-6.2), 2.4, 0.07, 0.5, '#7a5a3c').box(5, 1.35, z(-6.45), 2.4, 0.42, 0.06, '#7a5a3c').mit('guss'); for (const x of [4, 6]) f.box(x, 0.72, z(-6.25), 0.07, 0.5, 0.45, '#2a3230');
  f.mit('lack').box(10.5, 2.5, z(-6.3), 5.6, 0.95, 0.1, '#0f3d7a');
  f.mit('stahl'); for (const x of [8.2, 12.8]) f.rohr(x, 2.05, z(-6.36), 0.06, 2.7, '#77797a', 'y', 0.06, 8);
  for (const x of h > 16 ? [-h + 2, 0.6, h - 3, ...(h > 26 ? [-h / 2 - 4, h / 2 + 3] : [])] : [0.6]) laterne(f, x + vs, z(-6.4), 3.3);
  // Wasserkran für die Dampfloks
  f.mit('guss').rohr(vs + h + 0.8, 1.6, z(-4.6), 0.16, 3.3, '#2e4238', 'y', 0.12, 10).rohr(vs + h + 0.8, 3.25, z(-3.7), 0.09, 1.9, '#2e4238', 'z', 0.09, 8).rohr(vs + h + 0.8, 2.9, z(-2.8), 0.1, 0.7, '#3a3532', 'y', 0.08, 8);
}
/** Eigener Bahnhof mit 1 bis 4 Gleisen; ab drei Gleisen auch mit Bahnsteig gegenüber. */
export function bahnhofBauen(gleise, laenge, vs = 0) {
  const f = new Form(), dv = (gleise - 1) * 2.2 - 2.2, L = laenge - 4; bahnsteig(f, L, dv, vs);
  if (gleise > 2) {
    const z = 5.5 + dv;
    f.mit('mauer').box(vs, -0.3, z, L, 0.95, 2.5, '#a08c7c').mit('fels').box(vs, 0.65, z - 1.14, L, 0.12, 0.42, '#c9c3b6').mit('schotter').box(vs, 0.6, z + 0.2, L, 0.13, 2.2, '#b3a48c').mit('lack').box(vs, 0.772, z - 0.88, L, 0.006, 0.09, '#f2efe6');
    f.mit('holz').box(0, 0.7, z + 1.1, 6.4, 2.4, 0.1, '#8a6a48').box(-3.2, 0.7, z + 0.55, 0.1, 2.4, 1.1, '#8a6a48').box(3.2, 0.7, z + 0.55, 0.1, 2.4, 1.1, '#8a6a48').box(0, 1.2, z + 0.75, 5.6, 0.07, 0.45, '#7a5a3c').mit('dach').box(0, 3.1, z + 0.35, 7.2, 0.14, 2.1, '#6b6a6c');
    for (const x of [-L / 2 + 3, L / 2 - 3]) laterne(f, x + vs, z + 0.9, 3.3);
  }
  return f;
}
let halle = null;
/** Lagerhaus mit Rampe und Toren hinter dem Bahnsteig. */
export function lagerhausBauen(b) {
  if (!halle) {
    const f = new Form(); f.form(haus(15, 7, 4.4, { wand: '#9a5a44', dach: '#6b6a6c', art: 'mauer', schornstein: false, steil: 0.4 }), 0, 0, 0);
    f.mit('fels').box(0, -0.2, 4.2, 14, 1.0, 1.5, '#a29b8d').mit('holz'); for (const x of [-4.4, 4.4]) { f.box(x, 0.8, 3.56, 2.8, 2.7, 0.12, '#6e3a30'); for (const y of [1.1, 2.9]) f.box(x, y, 3.64, 2.8, 0.16, 0.06, '#e6e0d2'); }
    f.mit('lack').box(0, 3.5, 3.56, 4.6, 0.7, 0.08, '#0f3d7a').box(0, 3.66, 3.61, 3.6, 0.12, 0.02, '#f4f2ec').box(0, 3.92, 3.61, 2.6, 0.12, 0.02, '#f4f2ec');
    f.mit('holz'); for (const [x, y, c] of [[-1.6, 0.8, '#b08a5a'], [-0.7, 0.8, '#a07c4e'], [-1.2, 1.55, '#bb966a'], [1.6, 0.8, '#a58052']]) f.box(x, y, 4.2, 0.75, 0.75, 0.75, c);
    halle = f.geometrie();
  }
  const m = new THREE.Mesh(halle, stoff); m.castShadow = m.receiveShadow = true;
  const g = new THREE.Group(); g.add(m); m.position.set(b.eigen && b.laenge < 44 ? 14 : 15, 0, -12.2 - (b.eigen ? (b.gleiseZahl - 1) * 2.2 - 2.2 : 0));
  return g;
}

/** Standorte der Laternen eines Orts in seinem eigenen Koordinatensystem. */
export function laternenVon(b) {
  const dv = b.eigen ? (b.gleiseZahl - 1) * 2.2 - 2.2 : 0, h = ((b.laenge ?? 44) - 4) / 2, y = 3.46, l = (h > 16 ? [-h + 2, 0.6, h - 3, ...(h > 26 ? [-h / 2 - 4, h / 2 + 3] : [])] : [0.6]).map(x => [x + (b.vs ?? 0), y, -6.4 - dv]);
  if (b.eigen && b.gleiseZahl > 2) for (const x of [-h + 3, h - 3]) l.push([x + (b.vs ?? 0), y, 6.4 + dv]);
  if (b.art === 'dorf') for (let i = 0; i < 6; i++) l.push([-38 + i * 15, 3.76, 17.7 + (b.dz ?? 0)]);
  return l;
}
export function betriebBauen(b, seed) {
  const alles = new Form(), f = new Form(), r = zufall(seed + b.id * 77);
  bahnsteig(alles, (b.laenge ?? 44) - 4, 0, b.vs);

  if (b.art === 'dorf') {
    const w = ['#e9dfc6', '#dcc49a', '#cfd8d6', '#ead2b6', '#dcbfae', '#e8e4d8'], d = ['#a5523a', '#8f4632', '#6b6a6c', '#b06045'], l = ['#3f5c48', '#6e3a30', '#40566e', null];
    for (let i = 0; i < 13; i++) {
      const reihe = i % 2, x = -40 + Math.floor(i / 2) * 13 + r() * 2;
      f.form(haus(6 + r() * 2.4, 5 + r() * 1.4, 3.3 + r() * 1.9, { wand: w[i % 6], dach: d[(i * 7) % 4], laden: l[(i * 5) % 4], fachwerk: i % 4 === 1, giebel: i % 3 === 0 ? 'holz' : undefined, giebelfarbe: i % 3 === 0 ? '#7a5c40' : undefined, tuer: ['#5a3a24', '#2f4c3a', '#5b2b26'][i % 3] }), x, 0, reihe ? 25.5 : 14, (r() - 0.5) * 0.3 + (reihe ? Math.PI : 0));
      if (reihe) { f.mit('holz'); for (let q = -4; q <= 4; q++) f.box(x + q * 0.75, 0, 21.9, 0.09, 0.85, 0.05, '#e6e0d2'); f.box(x, 0.55, 21.86, 6.2, 0.08, 0.05, '#e6e0d2'); }
    }
    // Kirche
    f.form(haus(7, 11, 5.4, { wand: '#ebe4d2', dach: '#58606a', schornstein: false, steil: 0.6 }), 38, 0, 23.4, Math.PI / 2 * 0);
    f.mit('fels').box(38, -0.6, 15, 5.2, 1.2, 5.2, '#8d877c').mit('putz').box(38, 0.5, 15, 5, 10, 5, '#ebe4d2').mit('fels').box(38, 10.4, 15, 5.4, 0.24, 5.4, '#a9a296').mit('stahl').koerper(new THREE.ConeGeometry(3.7, 8, 4), 38, 14.6, 15, '#55666a', 0, Math.PI / 4, 0).mit('messing').box(38, 18.5, 15, 0.09, 1.3, 0.09, '#d8b25a').box(38, 19.2, 15, 0.6, 0.09, 0.09, '#d8b25a');
    for (const [x, z, ry] of [[0, -2.53, 0], [0, 2.53, 0], [2.53, 0, 1], [-2.53, 0, 1]]) { f.mit('lack').rohr(38 + x, 8.4, 15 + z, 0.85, 0.08, '#f4f0e2', ry ? 'x' : 'z', 0.85, 24).mit('guss').box(38 + x * 1.02, 8.4, 15 + z * 1.02, ry ? 0.03 : 0.07, 0.6, ry ? 0.07 : 0.03, '#222'); f.mit('glas').box(38 + x, 5.2, 15 + z, ry ? 0.05 : 0.9, 1.9, ry ? 0.9 : 0.05, GLASF); }
    f.mit('schotter').box(-2, 0.0, 19.7, 88, 0.07, 3.2, '#b0a289'); for (let i = 0; i < 6; i++) laterne(f, -38 + i * 15, 17.7, 3.6);
  } else if (b.art === 'wald') {
    for (let s = 0; s < 4; s++) for (let l = 0; l < 3; l++) for (let i = 0; i < 4 - l; i++) {
      const x = -14 + s * 9 + ((i * 5 + l * 3) % 4) * 0.12, y = 0.5 + l * 0.85, z = 7.2 + i + l * 0.5;
      f.mit('rinde').rohr(x, y, z, 0.49, 7.6, ['#b08a66', '#a07c5c', '#bb966f'][(i + l + s) % 3], 'x', 0.45, 14);
      f.mit('holz'); for (const e of [-1, 1]) f.rohr(x + e * 3.81, y, z, 0.42, 0.02, '#e0b980', 'x', 0.42, 14);
    }
    f.form(haus(5, 4, 2.8, { wand: '#8a6440', dach: '#5e5148', art: 'holz', laden: '#7a3a2c' }), 25, 0, 9.4);
    f.mit('stahl').box(-24, 0, 8.5, 0.55, 6, 0.55, '#d9a21b').box(-22, 5.8, 8.5, 6.4, 0.42, 0.42, '#d9a21b').koerper(new THREE.BoxGeometry(0.12, 3.6, 0.12), -22.8, 4.5, 8.5, '#d9a21b', 0, 0, -0.95).rohr(-19.4, 4.5, 8.5, 0.02, 2.6, '#333', 'y', 0.02, 5).mit('guss').box(-19.4, 2.9, 8.5, 0.35, 0.4, 0.3, '#333').mit('fels').box(-24, -0.5, 8.5, 1.8, 0.75, 1.8, '#99948a');
  } else if (b.art === 'saege') {
    f.form(haus(26, 9, 4.8, { wand: '#a9804f', dach: '#8a4a38', art: 'holz', holz: '#4a3524' }), 2, 0, 14);
    f.form(haus(7, 7, 7, { wand: '#a0764a', dach: '#8a4a38', art: 'holz', schornstein: false }), -19, 0, 14);
    f.mit('mauer').rohr(-25.4, 6.4, 15, 0.95, 13.4, '#a4604a', 'y', 0.62, 18).mit('stahl').rohr(-25.4, 12.6, 15, 0.7, 0.3, '#5a5552', 'y', 0.7, 18);
    for (let s = 0; s < 5; s++) stapel(f, -12 + s * 6.4, 0.12, 7.2, ['#e3bd80', '#d6ab6a', '#eac88f'], 4.6);
    haufen(f, 24, 13, 3.3, 2.7, 'sand', '#e6bf82', 3);
    f.mit('rinde'); for (let i = 0; i < 9; i++) f.rohr(-31 + (i % 3) * 0.95, 0.45 + Math.floor(i / 3) * 0.8, 10.5, 0.44, 6, '#a88260', 'z', 0.4, 12);
  } else if (b.art === 'bruch') {
    for (let i = 0; i < 13; i++) {
      const g = new THREE.IcosahedronGeometry(3.4 + r() * 3.6, 4), a = g.attributes.position, w1 = r() * 9, w2 = r() * 9;
      for (let k = 0; k < a.count; k++) { const x = a.getX(k), y = a.getY(k), z = a.getZ(k), s = 1 + Math.sin(x * 0.9 + w1) * 0.1 + Math.sin(z * 1.1 + y * 0.7 + w2) * 0.12, t = Math.round(y / 1.1) * 1.1; a.setXYZ(k, x * s, y * 0.35 + t * 0.75 * s, z * s); }
      g.computeVertexNormals(); f.mit('fels').koerper(g, -36 + i * 6.2, 1.5 + r() * 2, 25 + r() * 7, ['#a8a297', '#b5aea1', '#98938a'][i % 3], 0, r() * 3, 0);
    }
    f.mit('stahl').box(-4, 2.6, 9.5, 5.6, 5.6, 5.6, '#7f8a92').box(-4, 8.2, 9.5, 6.6, 0.3, 6.6, '#59616b'); for (const x of [-6.5, -1.5]) for (const z of [7, 12]) f.box(x, 0, z, 0.4, 2.7, 0.4, '#59616b');
    f.mit('stahl').koerper(new THREE.BoxGeometry(17.5, 0.35, 1.5), 6.4, 5.2, 12, '#6a7278', 0, 0, -0.3); for (const [x, h] of [[5, 5.4], [10, 3.9], [14, 2.6]]) for (const z of [11.4, 12.6]) f.box(x, 0, z, 0.2, h, 0.2, '#59616b');
    f.mit('guss').koerper(new THREE.BoxGeometry(17.5, 0.1, 1.1), 6.4, 5.42, 12, '#24272a', 0, 0, -0.3);
    haufen(f, 18, 11.2, 4.3, 3.5, 'schotter', '#c9c4b8', 5); haufen(f, 25.5, 9.8, 3.2, 2.6, 'schotter', '#d6d1c5', 6); haufen(f, -14, 10, 2.6, 2, 'schotter', '#b5b0a5', 7);
    f.form(haus(5.5, 4.2, 2.9, { wand: '#b9b2a4', dach: '#6b6a6c' }), -23, 0, 10.4);
  } else if (b.art === 'zeche') {
    f.mit('stahl');
    const rot = '#8f2f27', strebe = (a, c, d = 0.42) => { const v = new THREE.Vector3(c[0] - a[0], c[1] - a[1], c[2] - a[2]), g = new THREE.BoxGeometry(d, v.length(), d); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize())); f.koerper(g, (a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2, rot); };
    const E = (q, p, y) => [-6 + q * (3 - y * 0.11), y, 15 + p * (3 - y * 0.11)];
    for (const q of [-1, 1]) for (const p of [-1, 1]) { strebe(E(q, p, 0), E(q, p, 16)); for (let y = 0; y < 15; y += 4) { strebe(E(q, p, y), E(-q, p, y + 4), 0.16); strebe(E(q, p, y), E(q, -p, y + 4), 0.16); } }
    for (let y = 4; y <= 16; y += 4) for (const p of [-1, 1]) { strebe(E(-1, p, y), E(1, p, y), 0.22); strebe(E(p, -1, y), E(p, 1, y), 0.22); }
    strebe([-6, 15.6, 15], [6, 0, 15], 0.5); f.box(-6, 16, 15, 4.6, 0.25, 3.6, rot);
    for (const z of [14.1, 15.9]) { f.mit('guss').koerper(new THREE.TorusGeometry(1.75, 0.13, 8, 32), -6, 18.2, z, '#2b2f33'); for (let i = 0; i < 6; i++) f.koerper(new THREE.BoxGeometry(3.4, 0.08, 0.06), -6, 18.2, z, '#2b2f33', 0, 0, i * Math.PI / 6); }
    f.form(haus(16, 9, 5.8, { wand: '#a5604a', dach: '#5d5b5c', art: 'mauer' }), 10.5, 0, 15.5);
    f.mit('mauer').rohr(22.5, 8, 17, 1.25, 17, '#96503c', 'y', 0.85, 20).mit('stahl').rohr(22.5, 16, 17, 0.95, 0.3, '#5a5552', 'y', 0.95, 20);
    haufen(f, -25, 17, 7, 5.5, 'kohle', '#4a4c52', 8); haufen(f, -17, 10.5, 4.2, 3, 'kohle', '#3e4046', 9);
    f.mit('holz').box(-1, 2.8, 8.2, 6, 4, 3.6, '#6f4f3a').mit('dach').box(-1, 6.8, 8.2, 6.6, 0.18, 4.2, '#5d5b5c').mit('stahl'); for (const x of [-3.6, 1.6]) for (const z of [6.8, 9.6]) f.box(x, 0, z, 0.28, 2.9, 0.28, '#4e5358');
    f.koerper(new THREE.BoxGeometry(0.9, 1.4, 0.9), -1, 2.3, 6.9, '#4e5358', 0.5);
  }
  return alles.form(f, 0, 0, b.dz ?? 0); // hinter weiteren Gleisen rücken die Gebäude ab
}
