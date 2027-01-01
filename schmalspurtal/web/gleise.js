// Jedes Gleis Sachsens an seiner echten Stelle: Weichen als Knoten, dazwischen Gleisstücke mit weichen Bögen durch die Kartenpunkte.
import { klemme } from './form.js';

export const KLASSE = { haupt: 0, neben: 1, bahnhof: 2, abstell: 3, lade: 4, verbindung: 5, sonst: 6 };
const ZELLE = 200, key = (i, j) => (i + 2000) * 4096 + j + 2000, FAKTOR = [1, 1, 1.2, 2, 2.6, 1.15, 1.8];
export class Gleise {
  constructor(land) {
    const D = land.gleise; let o = 0; const L = () => { let v = 0, m = 1, b; do { b = D[o++]; v += (b & 127) * m; m *= 128; } while (b > 127); return v % 2 ? -(v + 1) / 2 : v / 2; };
    const n = L(); this.knoten = new Array(n); let x = 0, z = 0, y = 0; for (let i = 0; i < n; i++) { x += L(); z += L(); y += L(); this.knoten[i] = { id: i, x: x / 100, z: z / 100, y: y / 100, ende: L(), arme: [] }; }
    const m = L(), X = [], Z = [], Y = [], K = this.kanten = new Array(m); let a = 0;
    for (let i = 0; i < m; i++) {
      a += L(); const b = a + L(), spur = L(), kl = L(), f = L(), v = L(), vor = L(), t0 = L(), t1 = L(), zahl = L(), A = this.knoten[a], B = this.knoten[b], von = X.length; let px = Math.round(A.x * 100), pz = Math.round(A.z * 100), py = Math.round(A.y * 100);
      X.push(A.x); Z.push(A.z); Y.push(A.y); for (let q = 0; q < zahl; q++) { px += L(); pz += L(); py += L(); X.push(px / 100); Z.push(pz / 100); Y.push(py / 100); } X.push(B.x); Z.push(B.z); Y.push(B.y);
      let l = 0; for (let q = von + 1; q < X.length; q++) l += Math.hypot(X[q] - X[q - 1], Z[q] - Z[q - 1]);
      K[i] = { id: i, a, b, spur: spur / 1000, kl, draht: !!(f & 1), bruecke: !!(f & 2), tunnel: !!(f & 4), v, vor, t0, t1, von, bis: X.length - 1, laenge: l }; A.arme.push([i, 0]); B.arme.push([i, 1]);
    }
    // Nachgetragene Stücke: erst Höhen an Anschlüssen angleichen, dann neue Knoten und Gleise anhängen
    for (const [k, dy, weit] of land.netz.zusatz?.heben ?? []) { const N = this.knoten[k]; N.y += dy; for (const [i, s] of N.arme) { const e = K[i]; let l = 0; for (let q = 0; q <= e.bis - e.von; q++) { const c = s ? e.bis - q : e.von + q, v = s ? c + 1 : c - 1; if (q) l += Math.hypot(X[c] - X[v], Z[c] - Z[v]); if (l >= weit) break; Y[c] += dy * (1 - l / weit); } } }
    for (const [x, z, y, ende] of land.netz.zusatz?.knoten ?? []) this.knoten.push({ id: this.knoten.length, x, z, y, ende, arme: [] });
    for (const [a, b, spur, kl, f, v, Q = []] of land.netz.zusatz?.gleise ?? []) { const A = this.knoten[a], B = this.knoten[b], von = X.length, i = K.length; X.push(A.x); Z.push(A.z); Y.push(A.y); for (let q = 0; q < Q.length; q += 3) { X.push(Q[q]); Z.push(Q[q + 1]); Y.push(Q[q + 2]); } X.push(B.x); Z.push(B.z); Y.push(B.y); K.push({ id: i, a, b, spur: spur / 1000, kl, draht: !!(f & 1), bruecke: !!(f & 2), tunnel: !!(f & 4), v, vor: 0, t0: 9999, t1: 9999, von, bis: X.length - 1, laenge: X.reduce((l, x, q) => q > von ? l + Math.hypot(x - X[q - 1], Z[q] - Z[q - 1]) : 0, 0) }); A.arme.push([i, 0]); B.arme.push([i, 1]); for (const N of [A, B]) if (N.arme.length > 1) N.ende = 0; }
    // Dreischienengleis zwischen zwei Schmalspurstücken (Döllnitzbahn in Oschatz) gehört zur Schmalspur
    for (const e of K) if (e.spur > 1 && [[e.a, e], [e.b, e]].every(([k]) => { const l = this.knoten[k].arme.filter(q => q[0] !== e.id); return l.length && l.every(q => K[q[0]].spur < 1); })) e.spur = 0.75;
    this.X = Float64Array.from(X); this.Z = Float64Array.from(Z); this.Y = Float32Array.from(Y); this.wem = new Int32Array(X.length); for (const e of K) this.wem.fill(e.id, e.von, e.bis + 1);
    // Gleisstücke nach Kacheln, damit immer nur Nahes geprüft wird
    this.zellen = new Map(); for (const e of K) for (let i = e.von; i < e.bis; i++) { const i0 = Math.floor(Math.min(X[i], X[i + 1]) / ZELLE), i1 = Math.floor(Math.max(X[i], X[i + 1]) / ZELLE), j0 = Math.floor(Math.min(Z[i], Z[i + 1]) / ZELLE), j1 = Math.floor(Math.max(Z[i], Z[i + 1]) / ZELLE); for (let p = i0; p <= i1; p++) for (let q = j0; q <= j1; q++) { const k = key(p, q); let l = this.zellen.get(k); if (!l) this.zellen.set(k, l = []); l.push(i); } }
  }
  /** Alle Stücke (Nummer des Anfangspunkts) in einem Rechteck; einzelne können doppelt gemeldet werden, deshalb die Menge. */
  im(x0, z0, x1, z1) { const s = new Set(); for (let i = Math.floor(x0 / ZELLE); i <= Math.floor(x1 / ZELLE); i++) for (let j = Math.floor(z0 / ZELLE); j <= Math.floor(z1 / ZELLE); j++) { const l = this.zellen.get(key(i, j)); if (l) for (const q of l) s.add(q); } return s; }
  /** Nächstes Gleis: { d, i, t, e, y } oder null. passt(e) wählt aus. */
  naechstes(x, z, r, passt = null) {
    let d = r * r, b = null; const X = this.X, Z = this.Z;
    for (let p = Math.floor((x - r) / ZELLE); p <= Math.floor((x + r) / ZELLE); p++) for (let q = Math.floor((z - r) / ZELLE); q <= Math.floor((z + r) / ZELLE); q++) for (const i of this.zellen.get(key(p, q)) ?? []) { const dx = X[i + 1] - X[i], dz = Z[i + 1] - Z[i], t = klemme(((x - X[i]) * dx + (z - Z[i]) * dz) / (dx * dx + dz * dz || 1), 0, 1), w = (X[i] + dx * t - x) ** 2 + (Z[i] + dz * t - z) ** 2; if (w < d && (!passt || passt(this.kanten[this.wem[i]]))) { d = w; b = [i, t]; } }
    return b && { d: Math.sqrt(d), i: b[0], t: b[1], e: this.kanten[this.wem[b[0]]], y: this.Y[b[0]] + (this.Y[b[0] + 1] - this.Y[b[0]]) * b[1] };
  }
  nah(x, z, r) { const X = this.X, Z = this.Z, w = r * r; for (let p = Math.floor((x - r) / ZELLE); p <= Math.floor((x + r) / ZELLE); p++) for (let q = Math.floor((z - r) / ZELLE); q <= Math.floor((z + r) / ZELLE); q++) { const l = this.zellen.get(key(p, q)); if (l) for (const i of l) { const dx = X[i + 1] - X[i], dz = Z[i + 1] - Z[i], t = klemme(((x - X[i]) * dx + (z - Z[i]) * dz) / (dx * dx + dz * dz || 1), 0, 1); if ((X[i] + dx * t - x) ** 2 + (Z[i] + dz * t - z) ** 2 < w) return true; } } return false; }

  /** Kurze „Tunnel“ ohne Berg darüber sind Straßenbrücken über dem Gleis: Dort bleibt das Gleis sichtbar. */
  tunnelPruefen(erde) {
    const neu = new Set(); for (const e of this.kanten) if (e.tunnel && !neu.has(e)) {
      const l = [e]; neu.add(e); let meter = 0, tief = 0; for (let q = 0; q < l.length; q++) { const k = l[q]; meter = Math.max(meter, k.laenge + (q ? l[0].laenge : 0)); for (let i = k.von; i <= k.bis; i++) tief = Math.max(tief, erde.grund(this.X[i], this.Z[i]) - this.Y[i]); for (const n of [k.a, k.b]) for (const [m] of this.knoten[n].arme) { const f = this.kanten[m]; if (f.tunnel && !neu.has(f)) { neu.add(f); l.push(f); } } }
      if (tief < 3.2 || l.length < 4 && (meter < 160 && tief < 4.7 || meter < 60 && tief < 7)) for (const k of l) k.tunnel = false;
    }
  }

  // ---------- Bögen ----------
  /** Richtung in einem Kartenpunkt; an Weichen läuft sie im Stammgleis durch. */
  tangente(e, i) {
    const X = this.X, Z = this.Z, w = i === e.von ? e.t0 : i === e.bis ? e.t1 : 9999; if (w !== 9999) return [Math.cos(w / 1000), Math.sin(w / 1000)];
    const s = j => { const dx = X[j + 1] - X[j], dz = Z[j + 1] - Z[j], l = Math.hypot(dx, dz) || 1; return [dx / l, dz / l, l]; }; let x, z;
    if (i === e.von || i === e.bis) { const j = i === e.von ? i : i - 1, a = s(j); if (e.bis - e.von < 2) return a; const k = i === e.von ? i + 1 : i - 2, b = s(k), f = 0.5 * a[2] / (a[2] + b[2]); x = a[0] + (a[0] - b[0]) * f; z = a[1] + (a[1] - b[1]) * f; } // Bogen über das Ende hinaus fortsetzen
    else { const a = s(i - 1), b = s(i); x = a[0] * b[2] + b[0] * a[2]; z = a[1] * b[2] + b[1] * a[2]; }
    const l = Math.hypot(x, z) || 1; return [x / l, z / l];
  }
  /** Punkte eines Stücks i → i+1 von t0 bis t1, dicht genug für den Bogen: ruft f(x, y, z, tx, tz, s) auf; s zählt ab dem Stückanfang. */
  stueck(e, i, weit, f, ersten = true) {
    const X = this.X, Z = this.Z, Y = this.Y, l = Math.hypot(X[i + 1] - X[i], Z[i + 1] - Z[i]), [ax, az] = this.tangente(e, i), [bx, bz] = this.tangente(e, i + 1), w = Math.acos(klemme(ax * bx + az * bz, -1, 1)), n = Math.max(1, Math.ceil(l / weit), Math.min(24, Math.ceil(w / 0.03)));
    const st = j => j < e.von || j >= e.bis ? null : (Y[j + 1] - Y[j]) / (Math.hypot(X[j + 1] - X[j], Z[j + 1] - Z[j]) || 1), m = st(i), p = ((st(i - 1) ?? m) + m) / 2, q = ((st(i + 1) ?? m) + m) / 2;
    for (let k = ersten ? 0 : 1; k <= n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t, h0 = 2 * t3 - 3 * t2 + 1, h1 = t3 - 2 * t2 + t, h2 = -2 * t3 + 3 * t2, h3 = t3 - t2, d0 = 6 * t2 - 6 * t, d1 = 3 * t2 - 4 * t + 1, d3 = 3 * t2 - 2 * t;
      const dx = (X[i] - X[i + 1]) * d0 / l + ax * d1 + bx * d3, dz = (Z[i] - Z[i + 1]) * d0 / l + az * d1 + bz * d3, g = Math.hypot(dx, dz) || 1;
      f(X[i] * h0 + ax * l * h1 + X[i + 1] * h2 + bx * l * h3, Y[i] * h0 + p * l * h1 + Y[i + 1] * h2 + q * l * h3, Z[i] * h0 + az * l * h1 + Z[i + 1] * h2 + bz * l * h3, dx / g, dz / g, l * t);
    }
  }

  // ---------- Fahrwege ----------
  raus([id, s]) { const e = this.kanten[id], i = s ? e.bis : e.von, j = s ? i - 1 : i + 1, dx = this.X[j] - this.X[i], dz = this.Z[j] - this.Z[i], l = Math.hypot(dx, dz) || 1; return [dx / l, dz / l]; }
  /** Weiterfahrt ohne Wenden: [[Gleis, Richtung]]. */
  weiter(id, r) { const e = this.kanten[id], s = r > 0 ? 1 : 0, a = this.raus([id, s]); return this.knoten[s ? e.b : e.a].arme.filter(q => { if (q[0] === id && q[1] === s) return false; const b = this.raus(q); return a[0] * b[0] + a[1] * b[1] < -0.72; }).map(([k, q]) => [k, q ? -1 : 1]); }
  /** Aufschlag für das linke von zwei Streckengleisen: Züge fahren rechts. */
  links(e, r) {
    if (e.vor) return e.vor === r ? 1 : 1.6; if (e.kl > 1) return 1;
    if (!e.lr) { const i = (e.von + e.bis) >> 1, x = (this.X[i] + this.X[i + 1]) / 2, z = (this.Z[i] + this.Z[i + 1]) / 2, l = Math.hypot(this.X[i + 1] - this.X[i], this.Z[i + 1] - this.Z[i]) || 1, tx = (this.X[i + 1] - this.X[i]) / l, tz = (this.Z[i + 1] - this.Z[i]) / l, da = v => { const q = this.naechstes(x - tz * v, z + tx * v, 1.7, k => k !== e && k.kl < 2 && k.spur === e.spur); return !!q; }, re = da(4.3), li = da(-4.3); e.lr = [re && !li ? 1.5 : 1, li && !re ? 1.5 : 1]; }
    return e.lr[r > 0 ? 0 : 1];
  }
  /** Fahrweg zwischen zwei Orten auf Streckengleisen: { meter, weg: [[Gleis, Richtung]], von, bis } oder null. */
  weg(A, B, spur) {
    const gut = e => e.kl < 3 && Math.abs(e.spur - spur) < 0.2, a = this.naechstes(A.x, A.z, 330, e => e.kl < 2 && gut(e)) ?? this.naechstes(A.x, A.z, 330, gut), b = this.naechstes(B.x, B.z, 330, e => e.kl < 2 && gut(e)) ?? this.naechstes(B.x, B.z, 330, gut); if (!a || !b) return null;
    const ziel = new Set(); { const R = Math.max(30, b.d + 25), T = this.im(B.x - R, B.z - R, B.x + R, B.z + R); for (const i of T) { const e = this.kanten[this.wem[i]]; if (gut(e) && e.kl < 3 && Math.hypot((this.X[i] + this.X[i + 1]) / 2 - B.x, (this.Z[i] + this.Z[i + 1]) / 2 - B.z) < R + 40) ziel.add(e.id); } ziel.add(b.e.id); }
    const n = this.kanten.length * 2, best = this.best ??= new Float64Array(n), vor = this.vor ??= new Int32Array(n); best.fill(Infinity); const H = [], rein = (k, d, v, h) => { if (d >= best[k]) return; best[k] = d; vor[k] = v; let i = H.length; H.push([d + h, k, d]); while (i) { const p = (i - 1) >> 1; if (H[p][0] <= H[i][0]) break; [H[p], H[i]] = [H[i], H[p]]; i = p; } }, raus = () => { const t = H[0], l = H.pop(); if (H.length) { H[0] = l; let i = 0; for (;;) { let c = i * 2 + 1; if (c >= H.length) break; if (c + 1 < H.length && H[c + 1][0] < H[c][0]) c++; if (H[i][0] <= H[c][0]) break; [H[c], H[i]] = [H[i], H[c]]; i = c; } } return t; };
    const kost = (e, r) => e.laenge * FAKTOR[e.kl] * this.links(e, r) + (e.kl === 5 ? 60 : 0), rest = (e, r) => { const k = this.knoten[r > 0 ? e.b : e.a]; return Math.hypot(k.x - B.x, k.z - B.z) * 0.98; };
    for (const q of this.gleiseBei(A, spur, a)) for (const r of [1, -1]) rein(q.id * 2 + (r > 0 ? 1 : 0), kost(q, r) * 0.5 + (q === a.e ? 0 : 40), -1, rest(q, r));
    const davor = (e, r) => { const p = this.naechstes(A.x, A.z, 700, x => x === e), q = this.naechstes(B.x, B.z, 700, x => x === e); return p && q && (q.i + q.t - p.i - p.t) * r > 0; }; // Start und Ziel auf demselben Gleis: nur in der richtigen Richtung
    while (H.length) {
      const [, k, d] = raus(); if (d > best[k]) continue; const id = k >> 1, r = k & 1 ? 1 : -1, e = this.kanten[id];
      if (ziel.has(id) && (vor[k] !== -1 || davor(e, r))) { const l = []; let m = 0; for (let q = k; q >= 0; q = vor[q]) { l.unshift([q >> 1, q & 1 ? 1 : -1]); m += this.kanten[q >> 1].laenge; } return { meter: m, weg: l }; }
      for (const [f, q] of this.weiter(id, r)) { const g = this.kanten[f]; if (Math.abs(g.spur - spur) > 0.2) continue; rein(f * 2 + (q > 0 ? 1 : 0), d + kost(g, q), k, rest(g, q)); }
      if (e.kl < 3) rein(id * 2 + (r > 0 ? 0 : 1), d + 4000 + e.laenge, k, rest(e, -r)); // Kopf machen, nur wenn es nicht anders geht
    }
    return null;
  }
  gleiseBei(A, spur, a) { const R = Math.max(25, a.d + 20), l = new Set([a.e]); for (const i of this.im(A.x - R, A.z - R, A.x + R, A.z + R)) { const e = this.kanten[this.wem[i]]; if (e.kl < 3 && Math.abs(e.spur - spur) < 0.2 && Math.hypot((this.X[i] + this.X[i + 1]) / 2 - A.x, (this.Z[i] + this.Z[i + 1]) / 2 - A.z) < R + 40) l.add(e); } return [...l]; }
  /** Durchgehende Punktfolge eines Fahrwegs, an den Enden beim Bahnhof abgeschnitten: [{ x, y, z, s, e }]. */
  linie(weg, A, B) {
    let l = [], s = 0; const dazu = (x, y, z, e) => { const p = l.at(-1); if (p) { const d = Math.hypot(x - p.x, z - p.z); if (d < 0.02) return; s += d; } l.push({ x, y, z, s, e }); };
    let erste = 0, letzte = 0; weg.forEach(([id, r], w) => { const e = this.kanten[id]; letzte = l.length; if (r > 0) for (let i = e.von; i < e.bis; i++) this.stueck(e, i, 12, (x, y, z) => dazu(x, y, z, e)); else for (let i = e.bis - 1; i >= e.von; i--) { const T = []; this.stueck(e, i, 12, (x, y, z) => T.push([x, y, z])); for (let k = T.length - 1; k >= 0; k--) dazu(...T[k], e); } if (!w) erste = l.length; });
    // Bahnhof auf dem ersten und letzten Gleis suchen; diese können viele Kilometer lang sein. Dazu etwas Spielraum bis hinter die nächste Weiche
    const nah = (P, von, bis) => { let b = von, d = 1e9; for (let i = von; i < bis; i++) { const q = Math.hypot(l[i].x - P.x, l[i].z - P.z); if (q < d) { d = q; b = i; } } return b; }, e1 = l[Math.min(l.length, erste) - 1].s + 600, e2 = l[Math.min(letzte, l.length - 1)].s - 600; let h = l.findIndex(p => p.s > e1); if (h < 0) h = l.length; const i0 = nah(A, 0, h), i1 = nah(B, Math.max(i0 + 1, l.findIndex(p => p.s >= e2)), l.length);
    l = l.slice(i0, i1 + 1); const s0 = l[0].s; for (const p of l) p.s -= s0; return l;
  }
}
