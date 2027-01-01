// Straßenbahnen in Leipzig, Dresden, Chemnitz, Zwickau, Plauen, Görlitz und im Kirnitzschtal: echte Gleise, Linien und Haltestellen aus der Karte. Die Bahnen fahren nach Takt, halten Abstand und bremsen vor Autos.
import * as THREE from 'three';
import { Form, klemme } from './form.js';
import { ART, stoff, gemeinsam } from './stoffe.js';
import { STADTBAHN, laengeVon } from './stadtbahn.js';
import { drahtStoff, stab } from './oberleitung.js';
import { U } from './ursprung.js';
import { ton } from './ton.js';

const Z = 200, KACHEL = 960, WEIT = 950, NAH = 1400, DRAHT = 5.4, key = (i, j) => (i + 5000) * 16384 + j + 5000;

/** Netz mit Höhen und die Umläufe der Linien. */
export class Tram {
  constructor(land, erde) {
    const D = land.tram; this.erde = erde; this.staedte = D.staedte; this.zellen = new Map();
    this.gleise = D.gleise.map((g, nr) => { const n = (g.length - 3) / 3, e = { nr, bruecke: !!(g[0] & 1), tunnel: !!(g[0] & 2), bahn: !!(g[0] & 4), spur: g[1] / 1000, stadt: g[2], n, X: new Float32Array(n), Z: new Float32Array(n), ab: new Float32Array(n), drin: new Uint8Array(n) }; let x = 0, z = 0; for (let i = 0; i < n; i++) { x += g[3 + i * 3]; z += g[4 + i * 3]; const h = g[5 + i * 3]; e.X[i] = x / 10; e.Z[i] = z / 10; e.ab[i] = (h >> 1) / 20; e.drin[i] = h & 1; } return e; });
    for (const e of this.gleise) for (let i = 0; i + 1 < e.n; i++) for (let p = Math.floor(Math.min(e.X[i], e.X[i + 1]) / Z); p <= Math.floor(Math.max(e.X[i], e.X[i + 1]) / Z); p++) for (let q = Math.floor(Math.min(e.Z[i], e.Z[i + 1]) / Z); q <= Math.floor(Math.max(e.Z[i], e.Z[i + 1]) / Z); q++) { const k = key(p, q); let l = this.zellen.get(k); if (!l) this.zellen.set(k, l = []); l.push([e, i]); }
    this.linien = D.linien.map(([stadt, ref, farbe, von, nach, U, H], nr) => ({ nr, stadt, ref, farbe: farbe || '#b8323c', von, nach, U, H })); this.mitte = this.staedte.map((_, s) => { const l = this.gleise.filter(e => e.stadt === s && !e.bahn); return l.length ? { x: l.reduce((a, e) => a + e.X[0], 0) / l.length, z: l.reduce((a, e) => a + e.Z[0], 0) / l.length } : null; });
    this.radius = this.mitte.map((m, s) => m ? Math.max(...this.gleise.filter(e => e.stadt === s).map(e => Math.hypot(e.X[0] - m.x, e.Z[0] - m.z))) : 0); const da = new Set(); this.halte = []; for (const l of this.linien) for (const [name, x, z] of l.H) { const k = Math.round(x / 6) + '/' + Math.round(z / 6); if (da.has(k)) continue; da.add(k); this.halte.push({ name, x, z, stadt: l.stadt }); }
  }
  /** Stücke [Gleis, Anfangspunkt] in einem Rechteck. */
  im(x0, z0, x1, z1) { const l = new Set(); for (let p = Math.floor(x0 / Z); p <= Math.floor(x1 / Z); p++) for (let q = Math.floor(z0 / Z); q <= Math.floor(z1 / Z); q++) for (const s of this.zellen.get(key(p, q)) ?? []) l.add(s); return l; }
  nah(x, z, r, ausser) { for (const [e, i] of this.im(x - r, z - r, x + r, z + r)) { if (e === ausser || e.tunnel) continue; const dx = e.X[i + 1] - e.X[i], dz = e.Z[i + 1] - e.Z[i], t = klemme(((x - e.X[i]) * dx + (z - e.Z[i]) * dz) / (dx * dx + dz * dz || 1), 0, 1); if ((e.X[i] + dx * t - x) ** 2 + (e.Z[i] + dz * t - z) ** 2 < r * r) return e; } return null; }
  /** Höhe auf dem Stück i bei t: Brücken gerade, sonst folgt das Gleis dem Gelände. */
  hoehe(e, i, t, x, z) { const a = e.ab[i] + (e.ab[i + 1] - e.ab[i]) * t; if (!e.bruecke) return this.erde.raster(x, z) + a; const y0 = this.erde.raster(e.X[i], e.Z[i]) + e.ab[i], y1 = this.erde.raster(e.X[i + 1], e.Z[i + 1]) + e.ab[i + 1]; return y0 + (y1 - y0) * t; }
  /** Fahrweg und Fahrplan einer Linie: Ort und Zeit an jedem Punkt des Umlaufs. */
  umlauf(l) {
    if (l.T) return l; const C = STADTBAHN[l.stadt], L = laengeVon(C), P = [], sprung = new Set(); let neu = false;
    for (const k of l.U) { if (!k) { neu = true; continue; } const e = this.gleise[Math.abs(k) - 1], r = k > 0; for (let j = 0; j < e.n; j++) { const i = r ? j : e.n - 1 - j, v = P.at(-1); if (v && !neu && Math.hypot(v[0] - e.X[i], v[1] - e.Z[i]) < 0.15) continue; if (neu) { sprung.add(P.length); neu = false; } const s = r ? i - 1 : i; P.push([e.X[i], e.Z[i], e, s]); } }
    // P[i] gehört zum Stück P[i−1]–P[i]
    const n = P.length, X = l.X = new Float32Array(n), Zz = l.Z = new Float32Array(n), S = l.S = new Float64Array(n), E = l.E = P.map(p => p[2]), I = l.I = P.map(p => p[3]); for (let i = 0; i < n; i++) { X[i] = P[i][0]; Zz[i] = P[i][1]; S[i] = i ? S[i - 1] + (sprung.has(i) ? 0 : Math.hypot(X[i] - X[i - 1], Zz[i] - Zz[i - 1])) : 0; }
    l.schluss = neu || Math.hypot(X[0] - X[n - 1], Zz[0] - Zz[n - 1]) > 1; l.sprung = sprung; l.lang = S[n - 1]; l.wagen = L;
    // Erlaubte Geschwindigkeit alle 8 m aus Krümmung und Haltestellen
    const D = 8, m = Math.max(2, Math.ceil(l.lang / D)), V = new Float32Array(m + 1).fill(13.9), Q = [0, 0, 0, 0], R = [0, 0, 0, 0], halt = new Uint8Array(m + 1); for (let i = 0; i <= m; i++) { this.ort(l, i * D - 7, Q); this.ort(l, i * D + 7, R); const c = klemme(Q[2] * R[2] + Q[3] * R[3], -1, 1), w = Math.acos(c); V[i] = Math.min(13.9, Math.max(3.2, Math.sqrt(0.7 * 14 / Math.max(w, 0.03)))); }
    const H = new Map(); for (const [name, x, z] of l.H) { let g = []; for (const weite of [1.6, 7]) { let b = null; for (let i = 1; i < n; i++) { if (sprung.has(i)) continue; const dx = X[i] - X[i - 1], dz = Zz[i] - Zz[i - 1], t = klemme(((x - X[i - 1]) * dx + (z - Zz[i - 1]) * dz) / (dx * dx + dz * dz || 1), 0, 1), d = Math.hypot(X[i - 1] + dx * t - x, Zz[i - 1] + dz * t - z), s = S[i - 1] + (S[i] - S[i - 1]) * t; if (d < weite) { if (!b || s - b[1] > 80) g.push(b = [d, s]); else if (d < b[0]) { b[0] = d; b[1] = s; } } } if (g.length) break; } for (const [, s] of g) H.set(Math.round(klemme(s + L / 2, 6, l.lang - 4) / D), name); }
    l.halte = [...H].sort((a, b) => a[0] - b[0]).filter((h, i, a) => !i || h[0] - a[i - 1][0] > 8); for (const [i] of l.halte) { V[i] = 0; halt[i] = 1; } V[0] = V[m] = l.schluss ? 0 : V[0]; for (const q of sprung) { const a = Math.floor(S[q] / D); V[a] = 0; for (let i = a + 1; i <= Math.min(m, a + Math.ceil(L / D)); i++) V[i] = Math.min(V[i], 4); halt[a] = 2; }
    for (let i = 1; i <= m; i++) V[i] = Math.min(V[i], Math.sqrt(V[i - 1] ** 2 + 2 * 0.95 * D)); for (let i = m - 1; i >= 0; i--) V[i] = Math.min(V[i], Math.sqrt(V[i + 1] ** 2 + 2 * 1.05 * D));
    const T = l.T = new Float64Array(m + 1); l.V = V; l.D = D; for (let i = 1; i <= m; i++) T[i] = T[i - 1] + (halt[i - 1] === 1 ? 17 : halt[i - 1] === 2 ? 45 : 0) + 2 * D / Math.max(1.2, V[i] + V[i - 1]); l.haltAn = halt; l.dauer = T[m] + (l.schluss ? 60 : 0); l.zahl = Math.max(1, Math.round(l.dauer / 600)); return l;
  }
  /** Strecke zur Zeit t im Umlauf, dazu die Geschwindigkeit. */
  bei(l, t, aus) { const T = l.T, m = T.length - 1; let a = 0, b = m; if (t >= T[m]) { aus[0] = l.lang; aus[1] = 0; return aus; } while (b - a > 1) { const c = (a + b) >> 1; if (T[c] <= t) a = c; else b = c; } const steht = l.haltAn[a] === 1 ? 17 : l.haltAn[a] === 2 ? 45 : 0, u = t - T[a] - steht; if (u <= 0) { aus[0] = a * l.D; aus[1] = 0; return aus; } const d = T[a + 1] - T[a] - steht, v0 = Math.max(0.3, l.V[a]), v1 = Math.max(0.3, l.V[a + 1]), q = klemme(u / d, 0, 1), f = (v0 * q + (v1 - v0) * q * q / 2) / ((v0 + v1) / 2); aus[0] = Math.min(l.lang, (a + f) * l.D); aus[1] = v0 + (v1 - v0) * q; return aus; }
  /** Punkt des Fahrwegs: [x, z, tx, tz, Abschnitt, Anteil]. */
  ort(l, s, aus) { const S = l.S, n = S.length; if (!l.schluss) s = ((s % l.lang) + l.lang) % l.lang; else s = klemme(s, 0, l.lang); let a = 0, b = n - 1; while (b - a > 1) { const c = (a + b) >> 1; if (S[c] <= s) a = c; else b = c; } while (b < n - 1 && S[b] - S[a] < 1e-6) { a++; b++; } const d = S[b] - S[a] || 1, t = klemme((s - S[a]) / d, 0, 1), dx = l.X[b] - l.X[a], dz = l.Z[b] - l.Z[a], q = Math.hypot(dx, dz) || 1; aus[0] = l.X[a] + dx * t; aus[1] = l.Z[a] + dz * t; aus[2] = dx / q; aus[3] = dz / q; aus[4] = b; aus[5] = t; return aus; }
  hoeheBei(l, o) { const e = l.E[o[4]], i = klemme(l.I[o[4]], 0, e.n - 2), dx = e.X[i + 1] - e.X[i], dz = e.Z[i + 1] - e.Z[i], t = klemme(((o[0] - e.X[i]) * dx + (o[1] - e.Z[i]) * dz) / (dx * dx + dz * dz || 1), 0, 1); return this.hoehe(e, i, t, o[0], o[1]); }
}

// ---------- Gleise ----------
const gleisStoff = (() => {
  const m = gemeinsam(new THREE.MeshStandardMaterial({ polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), { v: 'attribute vec4 gl; varying vec4 vGl;', f: 'varying vec4 vGl;', b: 'vGl = gl;' }, /* glsl */`
{
  float v = vGl.x, s = vGl.y, a = abs(abs(v) - vGl.z * 0.5), fv = max(fwidth(v), 1e-4), fs = max(fwidth(s), 1e-4), innen = step(abs(v), vGl.z * 0.5), d = distance(vWelt, cameraPosition); vec2 p = vWelt.xz; vec3 c = vec3(0.2); float r = 0.9; if (d > ${WEIT}.0) discard;
  float kopf = clamp((0.042 - a) / fv + 0.5, 0.0, 1.0) * min(1.0, 0.1 / fv), rille = innen * clamp((0.085 - a) / fv + 0.5, 0.0, 1.0) * min(1.0, 0.05 / fv);
  if (vGl.w < 0.5) { if (a > max(0.11, fv * 0.8)) discard; c = vec3(0.15, 0.148, 0.145); }
  else if (vGl.w < 1.5) { vec3 g = texture(tFarbe, vec3(p * 0.45, ${ART.erde}.0)).rgb; float h = texture(tNorm, vec3(p * 0.05, ${ART.erde}.0)).b; c = mix(vec3(0.13, 0.2, 0.06), vec3(0.2, 0.25, 0.09), h) * g * 1.9; c = mix(c, vec3(0.36, 0.35, 0.33), clamp((0.19 - a) / fv + 0.5, 0.0, 1.0)); }
  else { vec4 g = texture(tFarbe, vec3(p * 0.6, ${ART.schotter}.0)); vec4 n = texture(tNorm, vec3(p * 0.6, ${ART.schotter}.0)); c = vec3(0.3, 0.285, 0.265) * g.rgb * 1.9; float q = abs(fract(s / 0.65) - 0.5) * 0.65, schw = clamp((q - 0.215) / fs + 0.5, 0.0, 1.0) * step(abs(v), vGl.z * 0.5 + 0.48) * step(fs, 0.3); c = mix(c, vec3(0.36, 0.35, 0.33), schw); normal = beulen(normal, (n.xy * 2.0 - 1.0) * (0.6 - 0.5 * schw), dFdx(p), dFdy(p)); rille = clamp((0.1 - a) / fv + 0.5, 0.0, 1.0) * min(1.0, 0.13 / fv); c = mix(c, vec3(0.16, 0.085, 0.045), rille * 0.85); rille = 0.0; }
  c = mix(c, vec3(0.03), rille * 0.8); c = mix(c, vGl.w < 0.5 ? vec3(0.33, 0.32, 0.31) : vec3(0.55, 0.53, 0.5), kopf); r = mix(r, 0.35, kopf); diffuseColor.rgb = c; roughnessFactor = r; metalnessFactor = kopf * 0.6;
}`, { SCHNEE: '0.5' }), alt = m.onBeforeCompile;
  m.onBeforeCompile = s => { alt(s); s.vertexShader = s.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n{ vec3 w = (modelMatrix * vec4(transformed, 1.0)).xyz, r = cameraPosition - w; float d = length(r), k = min(15.0, 0.04 + max(0.0, d - 15.0) * 0.0025 + max(0.0, d - 90.0) * 0.0125); vec4 q = projectionMatrix * viewMatrix * vec4(w + r / d * k, 1.0); gl_Position.z = q.z / q.w * gl_Position.w; }'); };
  return m;
})();

export class Trambild {
  constructor(gruppe, welt, tram, strassen, verkehr) { this.welt = welt; this.N = tram; this.S = strassen; this.verkehr = verkehr; this.gruppe = new THREE.Group(); gruppe.add(this.gruppe); this.teile = new Map(); this.wagen = new Map(); this.nahe = []; this.P = []; this.Q = []; this.M = new THREE.Matrix4(); }
  stellen(m) { m.matrix.makeTranslation(m.ox - U.x, 0, m.oz - U.z); m.updateMatrixWorld(true); }
  verschieben() { for (const t of this.teile.values()) for (const m of t.netze) this.stellen(m); }
  weg(k) { const t = this.teile.get(k); for (const m of t.netze) { this.gruppe.remove(m); m.geometry.dispose(); } this.teile.delete(k); }
  dazu(t, geo, material, extra) { const m = new THREE.Mesh(geo, material); m.matrixAutoUpdate = false; m.receiveShadow = true; Object.assign(m, extra); m.ox = t.x; m.oz = t.z; this.stellen(m); this.gruppe.add(m); t.netze.push(m); return m; }
  /** Freier Platz neben dem Gleis, rechts zuerst: Abstand mit Vorzeichen oder null. */
  platz(x, z, tx, tz, von, bis, frei) { for (let w = von; w <= bis; w += 0.7) for (const s of [1, -1]) { const X = x - tz * w * s, Zz = z + tx * w * s; if (!this.S.nah(X, Zz, frei) && !this.N.nah(X, Zz, 1.75) && !this.welt.gleise.nah(X, Zz, 2.6) && !this.welt.haeuser.daten.nah(X, Zz, 0.3)) return w * s; } return null; }
  bauen(i, j) {
    const N = this.N, W = this.welt, t = { x: i * KACHEL, z: j * KACHEL, netze: [], mx: (i + 0.5) * KACHEL, mz: (j + 0.5) * KACHEL }, p = [], n = [], gl = [], I = [], f = new Form(), LP = [], LE = [], LA = [], LI = [], maste = [];
    const ecke = (x, y, z, v, s, g, a) => { p.push(x - t.x, y, z - t.z); n.push(0, 1, 0); gl.push(v, s, g, a); return p.length / 3 - 1; }, draht = (a, b, dick) => { const k = LP.length / 3; for (const [q, r, s] of [[a, b, 1], [a, b, -1], [b, a, -1], [b, a, 1]]) { LP.push(q[0] - t.x, q[1], q[2] - t.z); LE.push(r[0] - t.x, r[1], r[2] - t.z); LA.push(s, dick); } LI.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); };
    const gruen = (x, z) => W.erde.rausch(Math.floor(x / 1100) * 3.7 + 3, Math.floor(z / 1100) * 2.3 + 8) > 0.5 ? 1 : 2, L = new Map(); for (const [e, q] of N.im(t.x, t.z, t.x + KACHEL, t.z + KACHEL)) { if (e.tunnel || e.bahn || Math.floor((e.X[q] + e.X[q + 1]) / 2 / KACHEL) !== i || Math.floor((e.Z[q] + e.Z[q + 1]) / 2 / KACHEL) !== j) continue; let l = L.get(e); if (!l) L.set(e, l = []); l.push(q); }
    for (const [e, l] of L) {
      l.sort((a, b) => a - b); let s = 0, vor = -1, letzt = -9, uhr = 14 + (e.nr * 13) % 20, ende = null; const tang = k => { const a = Math.max(0, k - 1), b = Math.min(e.n - 1, k + 1), dx = e.X[b] - e.X[a], dz = e.Z[b] - e.Z[a], q = Math.hypot(dx, dz) || 1; return [dx / q, dz / q]; };
      for (const q of l) {
        const ax = e.X[q], az = e.Z[q], dx = e.X[q + 1] - ax, dz = e.Z[q + 1] - az, len = Math.hypot(dx, dz) || 0.01, k = Math.max(1, Math.ceil(len / 15)), T0 = tang(q), T1 = tang(q + 1), art = e.drin[q] || e.drin[q + 1] ? 0 : e.bruecke ? 2 : gruen(ax, az), b = art ? 1.3 : e.spur / 2 + 0.16; if (letzt !== q || this.art !== art) { vor = -1; if (letzt !== q) ende = null; } this.art = art;
        for (let c = vor < 0 ? 0 : 1; c <= k; c++) { const u = c / k, x = ax + dx * u, z = az + dz * u, y = N.hoehe(e, q, u, x, z) + (art ? 0.03 : 0.012), tx = T0[0] + (T1[0] - T0[0]) * u, tz = T0[1] + (T1[1] - T0[1]) * u, o = p.length / 3, R = art ? [[-b - 0.35, -0.4], [-b, 0], [b, 0], [b + 0.35, -0.4]] : [[-b, 0], [b, 0]]; for (const [v, h] of R) ecke(x - tz * v, y + h, z + tx * v, v, s + len * u, e.spur, art); if (vor >= 0) for (let g = 0; g + 1 < R.length; g++) I.push(vor + g, vor + g + 1, o + g, o + g, vor + g + 1, o + g + 1); vor = o; const P = [x, y + DRAHT, z]; if (ende) draht(ende, P, 0.016); ende = P; }
        letzt = q + 1;
        // Maste mit Ausleger oder Querdraht
        while (uhr < s + len) { const u = (uhr - s) / len, x = ax + dx * u, z = az + dz * u, tx = dx / len, tz = dz / len; uhr += 34; if (e.bruecke || maste.some(m => Math.hypot(m[0] - x, m[1] - z) < 13)) continue; const w = this.platz(x, z, tx, tz, 2.2, 13, 0.5); if (w === null) continue; maste.push([x, z]); const X = x - tz * w - t.x, Zz = z + tx * w - t.z, y = N.hoehe(e, q, u, x, z), g = W.hoehe(x - tz * w, z + tx * w), v = Math.sign(w), an = (a, h) => [X + tz * a * v, y + h, Zz - tx * a * v]; f.mit('stahl').rohr(X, (g + y + 6.6) / 2 - 0.3, Zz, 0.09, y + 7.2 - g, '#7c8487', 'y', 0.13, 8); if (Math.abs(w) < 5) { stab(f, an(0.05, 6.1), an(Math.abs(w) + 0.35, 6.1), 0.03, '#6d7478'); stab(f, an(0.05, 6.5), an(Math.abs(w) * 0.7, 6.13), 0.015, '#6d7478'); stab(f, an(Math.abs(w) - 0.1, 6.1), an(Math.abs(w), DRAHT + 0.02), 0.014, '#6d7478'); } else draht([X + t.x, y + 6.3, Zz + t.z], [x, y + DRAHT + 0.12, z], 0.01); }
        s += len;
      }
      if (e.bruecke) this.brueckeBauen(f, t, e, l);
    }
    // Haltestellen: Schild, Wartehäuschen, wo Platz ist
    for (const h of N.halte) { if (Math.floor(h.x / KACHEL) !== i || Math.floor(h.z / KACHEL) !== j) continue; let b = null; for (const [e, q] of N.im(h.x - 9, h.z - 9, h.x + 9, h.z + 9)) { const dx = e.X[q + 1] - e.X[q], dz = e.Z[q + 1] - e.Z[q], u = klemme(((h.x - e.X[q]) * dx + (h.z - e.Z[q]) * dz) / (dx * dx + dz * dz || 1), 0, 1), d = Math.hypot(e.X[q] + dx * u - h.x, e.Z[q] + dz * u - h.z); if (!b || d < b[0]) b = [d, e, q, u, dx, dz]; } if (!b) continue; const [, e, q, u, dx, dz] = b, l = Math.hypot(dx, dz) || 1, tx = dx / l, tz = dz / l, x = e.X[q] + dx * u, z = e.Z[q] + dz * u, w = this.platz(x, z, tx, tz, 2.3, 12, 0.9); if (w === null) continue; const s = Math.sign(w), hoch = N.hoehe(e, q, u, x, z), ry = -Math.atan2(tz, tx), O = (a, v) => [x + tx * a - tz * v - t.x, z + tz * a + tx * v - t.z], y0 = (a, v) => { const o = O(a, v); return Math.max(hoch - 0.3, W.hoehe(o[0] + t.x, o[1] + t.z)); };
      const [X, Zz] = O(9, w + s * 0.3), y = y0(9, w); f.mit('stahl').rohr(X, y + 1.35, Zz, 0.035, 2.9, '#8b9397', 'y', 0.035, 8); f.koerper(new THREE.CylinderGeometry(0.24, 0.24, 0.03, 18), X, y + 2.75, Zz, '#f2c917', 0, ry + Math.PI / 2, Math.PI / 2).koerper(new THREE.TorusGeometry(0.22, 0.03, 5, 18), X, y + 2.75, Zz, '#1f8a4c', 0, ry + Math.PI / 2, 0); for (const [a, b2, c] of [[-0.07, 0.03, 0.24], [0.07, 0.03, 0.24], [0, 0.14, 0.035]]) { const q_ = [X + tz * a * 0, 0, Zz]; f.mit('lack').box(q_[0] - tz * a, y + 2.75 - c / 2, q_[2] + tx * a, 0.05, c, b2, '#1f8a4c', ry); }
      if (Math.abs(w) < 7 && !this.N.nah(x - tz * (w + s * 1.5), z + tx * (w + s * 1.5), 2.6)) { const [a, b2] = O(0, w + s * 1.5), g = y0(0, w + s * 1.5); f.mit('stahl').box(a, g + 2.35, b2, 4.2, 0.1, 1.6, '#5c6468', ry); for (const [c, v] of [[-2, 0.7], [2, 0.7], [-2, -0.6], [2, -0.6]]) { const o = O(c, w + s * (1.5 + v)); f.box(o[0], g - 0.3, o[1], 0.07, 2.7, 0.07, '#5c6468', ry); } const o = O(0, w + s * 2.2), k = O(0, w + s * 1.85); f.mit('glas').box(o[0], g + 0.25, o[1], 4, 2.0, 0.03, '#9fb4ba', ry).mit('holz').box(k[0], g + 0.45, k[1], 2.6, 0.06, 0.4, '#7b5a3a', ry); } }
    const geo = (P, extra) => { const g = new THREE.BufferGeometry(); for (const [k, [a, z]] of Object.entries(extra)) g.setAttribute(k, new THREE.Float32BufferAttribute(a, z)); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); return g; };
    if (p.length) { const g = geo(p, { normal: [n, 3], gl: [gl, 4] }); g.setIndex(I); g.computeBoundingSphere(); this.dazu(t, g, gleisStoff); } if (f.p.length) this.dazu(t, f.geometrie(), stoff, { castShadow: true }).fern = 520; if (LP.length) { const g = geo(LP, { ende: [LE, 3], art: [LA, 2] }); g.setIndex(LI); g.computeBoundingSphere(); const m = this.dazu(t, g, drahtStoff); m.layers.set(1); m.receiveShadow = false; m.fern = 420; } return t;
  }
  /** Schmale Brücke für Gleise, die nicht auf einer Straßenbrücke liegen. */
  brueckeBauen(f, t, e, l) { const N = this.N; for (const q of l) { if (e.drin[q] && e.drin[q + 1]) continue; const dx = e.X[q + 1] - e.X[q], dz = e.Z[q + 1] - e.Z[q], len = Math.hypot(dx, dz) || 1, nx = -dz / len * 1.75, nz = dx / len * 1.75, y0 = N.hoehe(e, q, 0, 0, 0) - 0.02, y1 = N.hoehe(e, q, 1, 0, 0) - 0.02, P = (k, v, h) => [e.X[q + k] + nx * v - t.x, (k ? y1 : y0) + h, e.Z[q + k] + nz * v - t.z]; if (Math.max(y0, y1) - this.welt.erde.grund((e.X[q] + e.X[q + 1]) / 2, (e.Z[q] + e.Z[q + 1]) / 2) < 1) continue; f.mit('putz').viereck(P(0, 1, 0), P(0, 1, -0.9), P(1, 1, -0.9), P(1, 1, 0), '#a5a29a').viereck(P(0, -1, -0.9), P(0, -1, 0), P(1, -1, 0), P(1, -1, -0.9), '#a5a29a').viereck(P(0, 1, -0.9), P(0, -1, -0.9), P(1, -1, -0.9), P(1, 1, -0.9), '#8d8a83').viereck(P(0, -1, 0), P(0, 1, 0), P(1, 1, 0), P(1, -1, 0), '#98958d'); } }
  aktuell(kamera, budget = 2) {
    const c = kamera.position, ende = performance.now() + budget, g = KACHEL, l = []; this.offen = 0; if (!this.stadt(c.x, c.z, 2500)) { if (this.teile.size) for (const k of [...this.teile.keys()]) this.weg(k); return; }
    for (let i = Math.floor((c.x - WEIT) / g); i <= Math.floor((c.x + WEIT) / g); i++) for (let j = Math.floor((c.z - WEIT) / g); j <= Math.floor((c.z + WEIT) / g); j++) { const d = Math.hypot(Math.max(i * g - c.x, 0, c.x - (i + 1) * g), Math.max(j * g - c.z, 0, c.z - (j + 1) * g)); if (d < WEIT && !this.teile.has(key(i, j))) l.push([d, i, j]); }
    l.sort((a, b) => a[0] - b[0]); let n = 0; for (const [, i, j] of l) { this.teile.set(key(i, j), this.bauen(i, j)); n++; if (performance.now() > ende) break; } this.offen = l.length - n;
    const hoch = c.y - this.welt.hoehe(c.x, c.z); for (const [k, t] of this.teile) { const d = Math.hypot(Math.max(Math.abs(t.mx - c.x) - g / 2, 0), Math.max(Math.abs(t.mz - c.z) - g / 2, 0)); if (d > WEIT + g) this.weg(k); else for (const m of t.netze) m.visible = Math.hypot(d, hoch) < (m.fern ?? WEIT); }
  }
  /** Nummern der Städte, deren Netz in der Nähe liegt. */
  stadt(x, z, r) { const l = []; this.N.mitte.forEach((m, s) => { if (m && Math.hypot(m.x - x, m.z - z) < this.N.radius[s] + r) l.push(s); }); return l.length ? l : null; }

  // ---------- Betrieb ----------
  tick(dt, kam, auge, minute, zeit, zu = []) {
    const N = this.N, da = this.nahe = [], t = minute * 60, st = this.stadt(kam.x, kam.z, NAH), O = [0, 0], A = this.P; if (!st || auge.y - this.welt.hoehe(kam.x, kam.z) > 1100) { this.verkehr.bahnen = null; return; } const std = (minute / 60) % 24, nacht = std < 4.3 || std >= 23.5 ? 3 : std < 5.5 || std > 20.5 ? 2 : 1;
    let neu = false; for (const l of N.linien) { if (!st.includes(l.stadt)) continue; if (!l.T) { if (neu) continue; neu = true; N.umlauf(l); } for (let k = 0; k < l.zahl; k++) { const id = l.nr * 64 + k; let w = this.wagen.get(id); if (!w) this.wagen.set(id, w = { id, l, k, d: 0, f: 1, an: true, blockt: 0, blind: 0 }); N.bei(l, (((t - w.d + k * l.dauer / l.zahl) % l.dauer) + l.dauer) % l.dauer, O); w.s = O[0]; w.v = O[1] * w.f; N.ort(l, w.s - l.wagen / 2, A); w.x = A[0]; w.z = A[1]; w.weit = Math.hypot(A[0] - kam.x, A[1] - kam.z); if (w.weit > NAH) { w.an = nacht === 1 || nacht === 2 && k % 2 === 0; w.f = 1; w.P = null; continue; } if (w.an) da.push(w); } }
    // Ort jeder Bahn als Punktreihe, alle 4,5 m
    for (const w of da) { const l = w.l, n = Math.ceil(l.wagen / 4.5); w.P ??= []; w.P.length = 0; for (let i = 0; i <= n; i++) { const o = N.ort(l, w.s - i * l.wagen / n, []); o[6] = N.hoeheBei(l, o); w.P.push(o); } w.treff = null; }
    const autos = this.verkehr.autos, Q = this.Q, schnell = zeit > 6;
    for (const w of da) { if (schnell) { w.f = 1; continue; } let frei = 99, wer = null; const l = w.l, bis = Math.min(60, w.v * 3 + 12); if (w.blind > 0) w.blind -= dt; else for (let g = 1.5; g < bis && !wer; g += 3) { if (l.schluss && w.s + g > l.lang) break; N.ort(l, w.s + g, Q); for (const b of da) { if (b === w) continue; if (Math.hypot(b.x - Q[0], b.z - Q[1]) > b.l.wagen) continue; for (const o of b.P) if (Math.abs(o[0] - Q[0]) < 2.3 && Math.abs(o[1] - Q[1]) < 2.3 && Math.abs(o[6] - w.P[0][6]) < 3) { wer = b; break; } if (wer) break; } if (!wer) for (const b of autos) if (Math.abs(b.x - Q[0]) < 1.9 && Math.abs(b.z - Q[1]) < 1.9 && Math.abs(b.y - w.P[0][6]) < 2.5) { wer = b; break; } if (!wer) for (const u of zu) if (Math.hypot(u.x - Q[0], u.z - Q[1]) < u.b / 2 + 3 && g > 3) { wer = u; break; } if (wer) frei = g; } w.treff = wer; w.frei = frei; }
    for (const w of da) { if (schnell) continue; let ziel = 1; const b = w.treff; if (b && !(b.l && b.treff === w && w.id < b.id)) { ziel = w.frei < 5 ? 0 : klemme((w.frei - 4) / Math.max(4, w.v / Math.max(w.f, 0.1) * 2.2), 0, 1); } const schritt = dt; w.f += klemme(ziel - w.f, -1.3 * schritt, 0.5 * schritt); w.blockt = w.f < 0.05 ? w.blockt + dt : 0; if (w.blockt > 40) { w.blind = 25; w.blockt = 0; } if (w.blockt > 2 && b && !b.l && !w.gebimmelt && w.weit < 160) { ton.klingel(Math.max(0, 1 - w.weit / 160)); w.gebimmelt = 8; } if (w.gebimmelt) w.gebimmelt = Math.max(0, w.gebimmelt - dt); w.d += dt * (1 - w.f); if (w.f > 0.95 && w.d > 0) w.d = Math.max(0, w.d - dt * 0.1); w.d = Math.min(w.d, 900); const faehrt = w.v > 0.4; if (faehrt && !w.fuhr && w.weit < 90) ton.klingel(Math.max(0, 1 - w.weit / 90) * 0.7); w.fuhr = faehrt; }
    // Für die Autos ist jede Bahn eine Reihe langsamer Vordermänner
    const B = this.verkehr.bahnen = []; for (const w of da) for (let i = 0; i < w.P.length; i += 2) { const o = w.P[i]; B.push({ x: o[0], z: o[1], y: o[6], tx: o[2], tz: o[3], v: w.v, lang: 9, steht: 0 }); }
  }
  /** Stellt die Wagenteile auf das Gleis. */
  zeichnen(F, blick) {
    const N = this.N, p = blick.p, A = [], B = [], M = this.M; for (const w of this.nahe) {
      const C = STADTBAHN[w.l.stadt], i = w.l.stadt; if (!w.P || !blick.sieht(w.x, w.P[0][6] + 2, w.z, 30)) continue; F.fein = w.weit < 200; let s = w.s; const teil = (len, name, gedreht) => { N.ort(w.l, s, this.P); const a = this.P; A[0] = a[0]; A[2] = a[1]; A[1] = N.hoeheBei(w.l, a) + 0.05; N.ort(w.l, s - len, this.P); B[0] = a[0]; B[2] = a[1]; B[1] = N.hoeheBei(w.l, a) + 0.05; if (gedreht) F.lage(A, B, M); else F.lage(B, A, M); F.dazu(name, M); s -= len; };
      teil(C.kopf, `tram${i}${C.teile ? 'k' : 'q'}`, false); if (w.weit < 150) { F.lage(B, A, M); F.dazu(`L:tram${i}k:${w.l.ref}`, M); } for (let q = 0; q < C.teile; q++) teil(C.mitte, `tram${i}${q === (C.teile >> 1) ? 'p' : 'm'}`, true); teil(C.kopf, `tram${i}k`, true);
    }
  }
  /** Bahn unter dem Finger oder null. */
  bei(x, z, r) { for (const w of this.nahe) for (const o of w.P ?? []) if (Math.hypot(o[0] - x, o[1] - z) < r) return w; return null; }
  ziel(w) { const l = w.l, m = Math.round(w.s / l.D), h = l.halte.find(q => q[0] >= m) ?? l.halte[0]; return { linie: l.ref, stadt: this.N.staedte[l.stadt], halt: h?.[1] ?? '' }; }
}
