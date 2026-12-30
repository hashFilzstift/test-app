// Zweigleisiger Ausbau: legt neben eingleisige Abschnitte ein zweites Gleis, mit Weichen an beiden Enden und Bahnsteigen an den Haltepunkten.
import { Gleise } from './gleise.js';
import { klemme } from './form.js';

Object.assign(Gleise.prototype, {
  punkteDazu(l) {
    const n = this.zahl ??= this.X.length, m = n + l.length; if (m > this.X.length) { const g = Math.ceil(m * 1.1); for (const k of ['X', 'Z', 'Y', 'wem']) { const a = new this[k].constructor(g); a.set(this[k]); this[k] = a; } }
    l.forEach((p, i) => { this.X[n + i] = p[0]; this.Y[n + i] = p[1]; this.Z[n + i] = p[2]; }); this.zahl = m; return n;
  },
  zellenVon(e, f) { const Z = 200, X = this.X, Q = this.Z; for (let i = e.von; i < e.bis; i++) for (let p = Math.floor(Math.min(X[i], X[i + 1]) / Z); p <= Math.floor(Math.max(X[i], X[i + 1]) / Z); p++) for (let q = Math.floor(Math.min(Q[i], Q[i + 1]) / Z); q <= Math.floor(Math.max(Q[i], Q[i + 1]) / Z); q++) f((p + 2000) * 4096 + q + 2000, i); },
  verlegen(e, l) { if (e.bis > e.von) this.zellenVon(e, (k, i) => { const z = this.zellen.get(k), j = z ? z.indexOf(i) : -1; if (j >= 0) z.splice(j, 1); }); e.von = this.punkteDazu(l); e.bis = e.von + l.length - 1; this.wem.fill(e.id, e.von, e.bis + 1); this.zellenVon(e, (k, i) => { let z = this.zellen.get(k); if (!z) this.zellen.set(k, z = []); z.push(i); }); e.laenge = 0; for (let i = 1; i < l.length; i++) e.laenge += Math.hypot(l[i][0] - l[i - 1][0], l[i][2] - l[i - 1][2]); e.T = e.lr = null; return e; },
  knotenNeu(p) { const n = { id: this.knoten.length, x: p[0], y: p[1], z: p[2], ende: 0, arme: [] }; this.knoten.push(n); return n; },
  gleisNeu(a, b, l, wie, t0, t1) { const e = { ...wie, id: this.kanten.length, a: a.id, b: b.id, t0, t1, von: 0, bis: 0, T: null, lr: null }; this.kanten.push(e); this.verlegen(e, l); a.arme.push([e.id, 0]); b.arme.push([e.id, 1]); return e; },
  /** Teilt ein Gleis u Meter nach seinem Anfang; liefert den neuen Knoten und das hintere Stück. */
  teilen(e, u, ort) {
    const P = [], Q = []; let s = 0; const N = [ort[0], ort[1], ort[2]], w = Math.round(Math.atan2(ort[4], ort[3]) * 1000); for (let i = e.von; i <= e.bis; i++) { if (i > e.von) s += Math.hypot(this.X[i] - this.X[i - 1], this.Z[i] - this.Z[i - 1]); const p = [this.X[i], this.Y[i], this.Z[i]]; if (s < u - 0.5) P.push(p); else if (s > u + 0.5) Q.push(p); }
    const n = this.knotenNeu(N), B = this.knoten[e.b], t1 = e.t1, j = B.arme.findIndex(([k, s]) => k === e.id && s === 1); B.arme.splice(j, 1); e.b = n.id; e.t1 = w; const h = this.gleisNeu(n, B, [N, ...Q], e, w, t1); this.verlegen(e, [...P, N]); n.arme.unshift([e.id, 1]); return { n, h };
  },
});
/** Eingleisige Ketten auf dem Fahrweg zwischen zwei Bahnhöfen: [[Läufe]]. */
export function ketten(B, a, b, schmal) {
  const G = B.G, w = G.weg(a, b, schmal ? 0.75 : 1.435)?.weg ?? [], l = []; let c = null; const eng = schmal ? 3.4 : 4;
  for (const [id, r] of w) { const e = G.kanten[id], k = id * 2 + (r > 0 ? 1 : 0), i = (e.von + e.bis) >> 1, x = (G.X[i] + G.X[i + 1]) / 2, z = (G.Z[i] + G.Z[i + 1]) / 2, q = G.L2 = Math.hypot(G.X[i + 1] - G.X[i], G.Z[i + 1] - G.Z[i]) || 1, tx = (G.X[i + 1] - G.X[i]) / q, tz = (G.Z[i + 1] - G.Z[i]) / q; const neben = v => !!G.naechstes(x - tz * v, z + tx * v, 2.4, f => f !== e && f.kl < 3 && f.spur === e.spur);
    const allein = e.kl < 2 && !neben(eng + 0.4) && !neben(-eng - 0.4); if (!allein) { c = null; continue; } if (c && G.knoten[B.anfang(k)].arme.length === 2) c.push(k); else l.push(c = [k]); }
  return l.map(k => ({ keys: k, lang: k.reduce((s, q) => s + B.laenge(q), 0) })).filter(k => k.lang > 420);
}
/** Baut die zweiten Gleise. Liefert { neu: Gleise, alt: geänderte Gleise, steige }. */
export function ausbauen(B, a, b, schmal) {
  const G = B.G, D = schmal ? 3.4 : 4, neu = [], alt = [], steige = [], O = []; const nachbar = new Set();
  for (const { keys, lang } of ketten(B, a, b, schmal)) {
    const an = []; { let s = 0; for (const k of keys) { an.push(s); s += B.laenge(k); } } const E = keys.map(k => G.kanten[k >> 1]), ort = u => { let i = keys.length - 1; while (i && an[i] > u) i--; const k = keys[i], L = B.laenge(k), v = klemme(u - an[i], 0, L), p = B.ort(k >> 1, k & 1 ? v : L - v, []); if (!(k & 1)) { p[3] = -p[3]; p[4] = -p[4]; } p[5] = i; return p; };
    // Freie Seite wählen: möglichst wenige Bahnsteige, Gebäude und Gleise im Weg
    const stoert = s => { let n = 0; for (let u = 60; u < lang - 60; u += 30) { const p = ort(u), x = p[0] - p[4] * D * s, z = p[2] + p[3] * D * s; if (B.steigNah(x, z, 1.7)) n += 3; if (G.naechstes(x, z, 2.8, f => !keys.some(k => k >> 1 === f.id) && !f.tunnel)) n += 2; } return n; }, S = stoert(1) <= stoert(-1) ? 1 : -1;
    const u0 = 18, u1 = lang - 18, rampe = Math.min(80, lang / 4), P = []; const U = new Set([u0, u1]); for (let u = u0; u < u1; u += u < u0 + rampe || u > u1 - rampe - 8 ? 8 : 22) U.add(u); for (const s of an.slice(1)) U.add(s); // auch an Brückenenden
    const weich = t => t * t * t * (t * (t * 6 - 15) + 10); for (const u of [...U].sort((x, y) => x - y)) { const p = ort(u), d = D * S * weich(klemme(Math.min(u - u0, u1 - u) / rampe, 0, 1)); P.push({ u, p: [p[0] - p[4] * d, p[1], p[2] + p[3] * d], i: p[5], w: Math.round(Math.atan2(p[4], p[3]) * 1000) }); }
    // Weichen in das alte Gleis setzen, vom Ende her, damit die Längen stimmen
    const erst = ort(u0), letzt = ort(u1); let N0, N1; { const k = keys.at(-1), L = B.laenge(k), v = u1 - an.at(-1), o = B.ort(k >> 1, k & 1 ? v : L - v, []), t = G.teilen(G.kanten[k >> 1], k & 1 ? v : L - v, o); N1 = t.n; alt.push(k >> 1, t.h.id); neu.push(t.h.id); if (keys.length === 1) { const v0 = u0, L0 = k & 1 ? u1 : L - u0, id = k & 1 ? k >> 1 : t.h.id, basis = k & 1 ? 0 : L - v; const o0 = B.ortFrei(G.kanten[id], k & 1 ? v0 : L - v0 - basis); const t0 = G.teilen(G.kanten[id], k & 1 ? v0 : L - v0 - basis, o0); N0 = t0.n; alt.push(t0.h.id); neu.push(t0.h.id); } }
    if (keys.length > 1) { const k = keys[0], L = B.laenge(k), v = k & 1 ? u0 : L - u0, t = G.teilen(G.kanten[k >> 1], v, B.ort(k >> 1, v, [])); N0 = t.n; alt.push(k >> 1, t.h.id); neu.push(t.h.id); }
    P[0].p = [N0.x, N0.y, N0.z]; P.at(-1).p = [N1.x, N1.y, N1.z]; let von = N0, j = 0;
    for (let q = 1; q < P.length; q++) { const ende = q === P.length - 1, wechsel = an.includes(P[q].u) && P[q].u > 0; if (!ende && !wechsel) continue; const n = ende ? N1 : G.knotenNeu(P[q].p), e = E[P[q - 1].i]; const g = G.gleisNeu(von, n, P.slice(j, q + 1).map(p => p.p), { spur: e.spur, kl: e.kl, draht: e.draht, bruecke: e.bruecke, tunnel: e.tunnel, v: e.v, vor: 0 }, P[j].w, P[q].w); neu.push(g.id); von = n; j = q; }
    for (const e of E) e.lr = null;
    // Bahnsteige an Haltepunkten neben dem neuen Gleis
    for (const h of B.S.halte) { if (schmal ? !h.schmal : h.schmal === 1) continue; let bu = -1, d = 90; for (let u = 90; u < lang - 90; u += 15) { const p = ort2(u); const w = Math.hypot(p[0] - h.x, p[2] - h.z); if (w < d) { d = w; bu = u; } } if (bu < 0) continue; const Q = [], R = [], l = schmal ? 40 : 65; for (let u = Math.max(85, bu - l); u <= Math.min(lang - 85, bu + l); u += 10) { const p = ort2(u), f = v => ({ x: p[0] - p[4] * v * S, z: p[2] + p[3] * v * S }); Q.push(f(D + 1.75)); R.unshift(f(D + 4.75)); } if (Q.length > 2) steige.push({ art: 0, y: ort2(bu)[1], P: [...Q, ...R] }); }
    function ort2(u) { let i = P.length - 1; while (i && P[i].u > u) i--; const p = P[i], q = P[Math.min(P.length - 1, i + 1)], t = klemme((u - p.u) / (q.u - p.u || 1), 0, 1), dx = q.p[0] - p.p[0], dz = q.p[2] - p.p[2], g = Math.hypot(dx, dz) || 1; return [p.p[0] + dx * t + dz / g * D * S, p.p[1] + (q.p[1] - p.p[1]) * t, p.p[2] + dz * t - dx / g * D * S, dx / g, dz / g]; }
  }
  return { neu, alt, steige };
}
