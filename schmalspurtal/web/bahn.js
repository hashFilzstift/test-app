// Bahnbetrieb auf dem echten Gleisnetz: Welche Strecken gehören dem Spieler, wohin führt welches Gleis, wo halten Züge, wer hat welches Gleis reserviert.
// Ein Gleis mit Fahrtrichtung heißt „Lauf“: Nummer * 2 + 1 vorwärts, Nummer * 2 rückwärts.
import { klemme } from './form.js';
import { ketten, ausbauen } from './zweitgleis.js';

const FAKTOR = [1, 1, 1.25, 3, 4, 1.15, 2.5], TEIL = 1500; // Streckengleise sind in Blöcke von etwa 1,5 km geteilt
export const PREIS = { schmal: 1500, eins: 2500, zwei: 4000, ausbau: 9000, draht: 6000, drahtZwei: 10000 }; // je km
export class Bahn {
  constructor(land, gleise, strecken) {
    this.land = land; this.G = gleise; this.S = strecken; this.steigGitter = new Map(); for (const b of land.bauten) if (b.art === 0) this.steigDazu(b); this.besitz = []; this.zwei = []; this.strom = []; this.haltGleise = new Map(); this.aufbauen(); this.zuordnen(); this.menschen(); this.betriebNeu();
  }
  // ---------- Netz ----------
  aufbauen() {
    const G = this.G, n = G.kanten.length, S = this.L = new Float64Array(G.X.length);
    for (const e of G.kanten) { let s = 0; S[e.von] = 0; for (let i = e.von + 1; i <= e.bis; i++) S[i] = s += Math.hypot(G.X[i] - G.X[i - 1], G.Z[i] - G.Z[i - 1]); e.laenge = s; }
    this.folge = new Array(n * 2); this.kost = new Float64Array(n * 2).fill(NaN); this.grenze = new Float32Array(n * 2).fill(-1); // Abstand vor der Weiche am Ende des Laufs
    this.teil0 = new Int32Array(n + 1); for (let i = 0; i < n; i++) this.teil0[i + 1] = this.teil0[i] + Math.max(1, Math.round(G.kanten[i].laenge / TEIL));
    this.wer = new Int32Array(this.teil0[n]); this.werK = new Int32Array(G.knoten.length); this.g = new Float64Array(n * 2).fill(Infinity); this.benutzt = []; this.vor = new Int32Array(n * 2); this.kb = new Int16Array(n), this.gb = new Int8Array(n * 2); this.nb = new Int16Array(G.knoten.length); this.auf = new Set();
  }
  /** Ort auf einem frisch geteilten Gleis, für das noch keine Längen vorliegen. */
  ortFrei(e, u) { const G = this.G; let s = 0; for (let i = e.von; i < e.bis; i++) { const l = Math.hypot(G.X[i + 1] - G.X[i], G.Z[i + 1] - G.Z[i]); if (s + l >= u || i === e.bis - 1) { const t = klemme((u - s) / (l || 1), 0, 1), a = G.tangente(e, i), b = G.tangente(e, i + 1), x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t, g = Math.hypot(x, z) || 1; return [G.X[i] + (G.X[i + 1] - G.X[i]) * t, G.Y[i] + (G.Y[i + 1] - G.Y[i]) * t, G.Z[i] + (G.Z[i + 1] - G.Z[i]) * t, x / g, z / g]; } s += l; } }
  // ---------- Zweites Gleis ----------
  /** Was ein zweigleisiger Ausbau kostet; null, wenn es nichts auszubauen gibt. */
  ausbauPlan(q) { if (this.zwei.some(z => z.a === q.a && z.b === q.b && z.schmal === q.schmal)) return null; const l = ketten(this, q.a, q.b, q.schmal), m = l.reduce((s, k) => s + k.lang, 0); return m > 500 ? { ...q, meter: m, preis: Math.round(m / 1000 * PREIS.ausbau / 100) * 100 } : null; }
  /** Legt die Gleise und richtet das Netz neu ein. */
  ausbauFertig(z) { const e = ausbauen(this, z.a, z.b, z.schmal); z.fertig = true; z.neu = e.neu; for (const b of e.steige) { this.land.bauten.push(b); this.steigDazu(b); } for (const i of this.S.weg(z.a, z.b)?.weg ?? []) this.S.kanten[i[0]].gleise = 2; for (const b of this.besitz) if (b.a === z.a && b.b === z.b || b.a === z.b && b.b === z.a) b.wege = null; this.aufbauen(); this.zuordnen(); this.zieleNeu(); this.betriebNeu(); return e; }
  /** Läufe, die niemand befahren darf, während gebaut wird. */
  ausbauGleise(z) { return new Set(ketten(this, z.a, z.b, z.schmal).flatMap(k => k.keys.map(q => q >> 1))); }
  /** Läufe, die ohne Wenden folgen. */
  weiter(k) { return this.folge[k] ??= this.G.weiter(k >> 1, k & 1 ? 1 : -1).filter(([f]) => Math.abs(this.G.kanten[f].spur - this.G.kanten[k >> 1].spur) < 0.2).map(([f, r]) => f * 2 + (r > 0 ? 1 : 0)); }
  ende(k) { const e = this.G.kanten[k >> 1]; return k & 1 ? e.b : e.a; }
  anfang(k) { const e = this.G.kanten[k >> 1]; return k & 1 ? e.a : e.b; }
  laenge(k) { return this.G.kanten[k >> 1].laenge; }
  weiche(n) { return this.G.knoten[n].arme.length > 2; }
  kosten(k) { let v = this.kost[k]; if (v !== v) { const e = this.G.kanten[k >> 1]; v = this.kost[k] = e.laenge * FAKTOR[e.kl] * this.G.links(e, k & 1 ? 1 : -1) + (e.kl === 5 ? 60 : 0) + 1; } return v; }
  tempo(k) { const e = this.G.kanten[k >> 1]; return (e.kl > 2 && e.kl !== 5 ? Math.min(e.v || 40, 40) : e.v || (e.spur < 1.3 ? 25 : e.kl < 2 ? 80 : 40)) / 3.6; }
  /** Ort u Meter nach dem Anfang des Gleises e: [x, y, z, tx, tz] in Gleisrichtung. */
  ort(id, u, aus) {
    const G = this.G, e = G.kanten[id], L = this.L; let a = e.von, b = e.bis - 1; while (a < b) { const m = (a + b + 1) >> 1; if (L[m] <= u) a = m; else b = m - 1; }
    const X = G.X, Z = G.Z, Y = G.Y, i = a, l = L[i + 1] - L[i] || 1, t = klemme((u - L[i]) / l, 0, 1), T = e.T ??= Array.from({ length: e.bis - e.von + 1 }, (_, q) => G.tangente(e, e.von + q)), [ax, az] = T[i - e.von], [bx, bz] = T[i - e.von + 1];
    const t2 = t * t, t3 = t2 * t, h0 = 2 * t3 - 3 * t2 + 1, h1 = t3 - 2 * t2 + t, h2 = 1 - h0, h3 = t3 - t2, d0 = 6 * t2 - 6 * t, d1 = 3 * t2 - 4 * t + 1, d3 = 3 * t2 - 2 * t, dx = (X[i] - X[i + 1]) * d0 / l + ax * d1 + bx * d3, dz = (Z[i] - Z[i + 1]) * d0 / l + az * d1 + bz * d3, g = Math.hypot(dx, dz) || 1;
    const st = j => j < e.von || j >= e.bis ? null : (Y[j + 1] - Y[j]) / (L[j + 1] - L[j] || 1), m = st(i), p = ((st(i - 1) ?? m) + m) / 2, q = ((st(i + 1) ?? m) + m) / 2;
    aus[0] = X[i] * h0 + ax * l * h1 + X[i + 1] * h2 + bx * l * h3; aus[1] = Y[i] * h0 + p * l * h1 + Y[i + 1] * h2 + q * l * h3; aus[2] = Z[i] * h0 + az * l * h1 + Z[i + 1] * h2 + bz * l * h3; aus[3] = dx / g; aus[4] = dz / g; return aus;
  }
  /** So weit vor dem Knoten am Ende des Laufs muss ein Zug stehen, damit auf den Nachbargleisen jemand vorbeikommt. */
  abstand(k) {
    let v = this.grenze[k]; if (v >= 0) return v; const n = this.G.knoten[this.ende(k)], r = this.G.raus([k >> 1, k & 1]); v = 8;
    if (n.arme.length > 2) { v = 14; const A = [], B = []; for (const [f, s] of n.arme) { const q = f * 2 + (s ? 0 : 1); if (f === k >> 1 && s === (k & 1)) continue; const w = this.G.raus([f, s]); if (w[0] * r[0] + w[1] * r[1] < 0.6) continue; // liegt auf derselben Seite
      let d = 8; const eng = this.G.kanten[k >> 1].spur < 1.3 ? 2.7 : 3.5; for (; d < 75; d += 3) { const a = this.voraus(k ^ 1, d, A), b = this.voraus(q, d, B); if (!a || !b || Math.hypot(a[0] - b[0], a[2] - b[2]) > eng) break; } v = Math.max(v, d + 1); } }
    return this.grenze[k] = v;
  }
  /** Punkt d Meter weit auf dem Lauf, auch über seine Enden hinaus. */
  voraus(k, d, aus) { for (let i = 0; i < 6; i++) { const l = this.laenge(k); if (d <= l) return this.ort(k >> 1, k & 1 ? d : l - d, aus); d -= l; const w = this.weiter(k); if (!w.length) return null; k = w[0]; } return null; }

  // ---------- Besitz ----------
  /** Ordnet jedes Gleis dem nächsten Streckenabschnitt und Bahnhof zu. */
  zuordnen() {
    const G = this.G, Z = 400, T = new Map(), key = (i, j) => (i + 2000) * 4096 + j + 2000; let i0 = 0;
    for (const e of this.S.kanten) for (let i = 0; i + 1 < e.P.length; i++) { const a = e.P[i], b = e.P[i + 1], q = [a.x, a.z, b.x, b.z, e.id, e.schmal]; for (let u = Math.floor(Math.min(a.x, b.x) / Z); u <= Math.floor(Math.max(a.x, b.x) / Z); u++) for (let v = Math.floor(Math.min(a.z, b.z) / Z); v <= Math.floor(Math.max(a.z, b.z) / Z); v++) { const k = key(u, v); let l = T.get(k); if (!l) T.set(k, l = []); l.push(q); } }
    const nah = (x, z, schmal) => { let d = 260 * 260, w = -1; const u = Math.floor(x / Z), v = Math.floor(z / Z); for (let p = -1; p <= 1; p++) for (let q = -1; q <= 1; q++) for (const s of T.get(key(u + p, v + q)) ?? []) { if (s[5] !== schmal) continue; const dx = s[2] - s[0], dz = s[3] - s[1], t = klemme(((x - s[0]) * dx + (z - s[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1), e = (s[0] + dx * t - x) ** 2 + (s[1] + dz * t - z) ** 2; if (e < d) { d = e; w = s[4]; } } return w; };
    const H = new Map(); for (const h of this.S.halte) { const k = key(Math.floor(h.x / 1000), Math.floor(h.z / 1000)); let l = H.get(k); if (!l) H.set(k, l = []); l.push(h); }
    const n = G.kanten.length; this.zuK = new Int32Array(n).fill(-1); this.zuH = new Int32Array(n).fill(-1);
    for (const e of G.kanten) { const m = (e.von + e.bis) >> 1, x = (G.X[m] + G.X[Math.min(e.bis, m + 1)]) / 2, z = (G.Z[m] + G.Z[Math.min(e.bis, m + 1)]) / 2, schmal = e.spur < 1.3; this.zuK[e.id] = nah(x, z, schmal); let d = e.kl < 2 ? 450 : 1000; const u = Math.floor(x / 1000), v = Math.floor(z / 1000); for (let p = -1; p <= 1; p++) for (let q = -1; q <= 1; q++) for (const h of H.get(key(u + p, v + q)) ?? []) { if (schmal ? h.schmal === 0 : h.schmal === 1) continue; const w = Math.hypot(h.x - x, h.z - z); if (w < d) { d = w; this.zuH[e.id] = h.id; } } }
    // Oberleitung je Streckenabschnitt aus den Gleisen selbst
    const da = new Float64Array(this.S.kanten.length), alle = new Float64Array(this.S.kanten.length); for (const e of G.kanten) if (e.kl < 2 && this.zuK[e.id] >= 0) { alle[this.zuK[e.id]] += e.laenge; if (e.draht) da[this.zuK[e.id]] += e.laenge; } for (const k of this.S.kanten) if (alle[k.id] > 30) { k.draht = da[k.id] > alle[k.id] * 0.5; k.ohne = k.draht && alle[k.id] - da[k.id] > 60 ? alle[k.id] - da[k.id] : 0; }
  }
  /** Stand eines Streckenabschnitts: 0 fremd, 1 im Bau, 2 in Betrieb. */
  standVon(id) { return this.kStand[id]; }
  /** Der Kaufabschnitt zu einer Strecke: von Bahnhof zu Bahnhof. */
  abschnitt(e) { const [a, b] = this.S.enden(e); if (!a || !b || a === b) return null; const w = this.S.weg(a, b); if (!w || w.weg.length > 12) return null; let ids = w.weg.map(([k]) => k); if (!ids.includes(e.id)) return null; const K = ids.map(i => this.S.kanten[i]), meter = K.reduce((s, k) => s + k.meter, 0), zwei = K.reduce((s, k) => s + (k.gleise > 1 ? k.meter : 0), 0) / meter; return { a, b, ids, meter, schmal: e.schmal, zwei: zwei > 0.6, preis: Math.round(K.reduce((s, k) => s + k.meter / 1000 * (k.schmal ? PREIS.schmal : k.gleise > 1 ? PREIS.zwei : PREIS.eins) * (this.kStand[k.id] ? 0 : 1), 0) / 100) * 100 }; }
  betriebNeu() {
    const G = this.G, K = this.kStand = new Uint8Array(this.S.kanten.length), H = [new Uint8Array(this.S.knoten.length), new Uint8Array(this.S.knoten.length)], an = new Uint8Array(G.kanten.length);
    for (const b of this.besitz) { const s = b.fertig ? 2 : 1; for (const i of b.ids) { K[i] = Math.max(K[i], s); } for (const n of [b.a, b.b]) H[b.schmal ? 1 : 0][n.id] = Math.max(H[b.schmal ? 1 : 0][n.id], s); for (const e of b.wege ??= this.wege(b.a, b.b, b.schmal)) an[e] = Math.max(an[e], s); }
    for (const e of G.kanten) { const s = Math.max(this.zuK[e.id] >= 0 ? K[this.zuK[e.id]] : 0, this.zuH[e.id] >= 0 ? H[e.spur < 1.3 ? 1 : 0][this.zuH[e.id]] : 0); if (s > an[e.id]) an[e.id] = s; }
    for (const p of this.zwei) for (const e of p.neu ?? []) an[e] = Math.max(an[e], p.fertig ? 2 : 1);
    this.an = an; this.hStand = H; this.drahtNeu(); this.nr = (this.nr ?? 0) + 1;
  }
  // ---------- Oberleitung ----------
  /** Welche Gleise einen Fahrdraht haben: die echten aus der Karte und die vom Spieler elektrifizierten. Benutzbar ist er nur, wo die Strecke in Betrieb ist. */
  drahtNeu() {
    const G = this.G, D = this.draht = new Uint8Array(G.kanten.length), gut = e => e.spur > 1.3 && e.kl !== 3 && e.kl !== 4 && e.kl !== 6; for (const e of G.kanten) if (e.draht && e.spur > 1.3) D[e.id] = 1;
    for (const q of this.strom) { if (!q.fertig) continue; const I = new Set(q.ids ??= this.S.weg(q.a, q.b)?.weg.map(([k]) => k) ?? []); for (const e of G.kanten) if (gut(e) && (I.has(this.zuK[e.id]) || this.zuH[e.id] === q.a.id || this.zuH[e.id] === q.b.id)) D[e.id] = 1; for (const e of q.wege ??= this.wege(q.a, q.b, false)) if (gut(G.kanten[e])) D[e] = 1; }
    // Lücken von einem Gleisstück schließen
    for (const e of G.kanten) if (!D[e.id] && gut(e) && e.laenge < 500 && this.weiter(e.id * 2 + 1).some(k => D[k >> 1]) && this.weiter(e.id * 2).some(k => D[k >> 1])) D[e.id] = 2;
    for (const e of G.kanten) if (!D[e.id] && gut(e) && e.laenge < 300) for (const r of [0, 1]) { const vor = this.weiter(e.id * 2 + 1 - r), nach = this.weiter(e.id * 2 + r); if (!nach.some(k => D[k >> 1])) continue; for (const k of vor) { const f = G.kanten[k >> 1]; if (!D[f.id] && gut(f) && f.laenge < 300 && this.weiter(k).some(q => D[q >> 1])) D[e.id] = D[f.id] = 2; } } // auch zwei kurze Stücke hintereinander
    for (let i = 0; i < D.length; i++) if (D[i]) D[i] = 1;
    const E = this.anStrom = new Uint8Array(this.an); for (let i = 0; i < E.length; i++) if (!D[i]) E[i] = 0;
  }
  /** Hat dieser Streckenabschnitt Oberleitung? */
  drahtS(e) { return e.draht || this.strom.some(q => q.fertig && q.ids?.includes(e.id)); }
  /** Was es kostet, einen Abschnitt zu elektrifizieren; null, wenn dort schon Draht hängt oder gebaut wird. */
  stromPlan(q) { // nur eigene Strecke ohne Draht; Stücke, die sich zwei Abschnitte teilen, zählen einmal, einzelne Gleise ohne Draht neben elektrischen nach Länge
    if (q.schmal) return null; const hat = new Set(this.strom.flatMap(s => s.ids ?? [])), ids = q.ids.filter(i => (!this.S.kanten[i].draht || this.S.kanten[i].ohne) && !hat.has(i) && this.kStand[i] === 2); let p = 0, m = 0;
    for (const i of ids) { const k = this.S.kanten[i], l = k.draht ? k.ohne : k.meter; m += l; p += l / 1000 * (!k.draht && k.gleise > 1 ? PREIS.drahtZwei : PREIS.draht); } return m ? { a: q.a, b: q.b, ids, meter: m, preis: Math.max(500, Math.round(p / 100) * 100) } : null;
  }
  /** Alle Gleise auf den üblichen Fahrwegen zwischen zwei Bahnhöfen, damit ein gekaufter Abschnitt wirklich befahrbar ist. */
  wege(a, b, schmal) { const s = new Set(), spur = schmal ? 0.75 : 1.435; for (const [x, y] of [[a, b], [b, a]]) for (const [e] of this.G.weg(x, y, spur)?.weg ?? []) s.add(e); return [...s]; }
  gehoert(n, schmal = null) { return schmal === null ? this.hStand[0][n.id] === 2 || this.hStand[1][n.id] === 2 : this.hStand[schmal ? 1 : 0][n.id] === 2; }

  // ---------- Haltestellen ----------
  steigDazu(b) { const x0 = Math.min(...b.P.map(p => p.x)) - 5, x1 = Math.max(...b.P.map(p => p.x)) + 5, z0 = Math.min(...b.P.map(p => p.z)) - 5, z1 = Math.max(...b.P.map(p => p.z)) + 5; for (let i = Math.floor(x0 / 100); i <= Math.floor(x1 / 100); i++) for (let j = Math.floor(z0 / 100); j <= Math.floor(z1 / 100); j++) { const k = i * 8192 + j; let l = this.steigGitter.get(k); if (!l) this.steigGitter.set(k, l = []); l.push(b); } }
  steigNah(x, z, r) { for (const b of this.steigGitter.get(Math.floor(x / 100) * 8192 + Math.floor(z / 100)) ?? []) { const P = b.P; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const dx = P[i].x - P[j].x, dz = P[i].z - P[j].z, t = klemme(((x - P[j].x) * dx + (z - P[j].z) * dz) / (dx * dx + dz * dz || 1), 0, 1); if (Math.hypot(P[j].x + dx * t - x, P[j].z + dz * t - z) < r) return true; } } return false; }
  /** Gleise mit Bahnsteig an einem Bahnhof: [{ e, u0, u1 }]. */
  steige(h, schmal) {
    const key = h.id * 2 + (schmal ? 1 : 0); let l = this.haltGleise.get(key); if (l) return l; const G = this.G, R = 420, M = new Map(), P = [], tief = h.name.includes('Tiefgleise'); // unterirdisch: nur Tunnelgleise zählen
    if (!tief) for (const i of G.im(h.x - R, h.z - R, h.x + R, h.z + R)) { const e = G.kanten[G.wem[i]]; if (e.tunnel || e.kl > 3 || e.spur < 1.3 !== !!schmal || M.has(e.id)) continue; M.set(e.id, 1); let a = Infinity, b = -Infinity; for (let u = Math.min(6, e.laenge / 2); u < e.laenge; u += 10) { this.ort(e.id, u, P); if (Math.hypot(P[0] - h.x, P[2] - h.z) > R || !this.steigNah(P[0], P[2], e.spur < 1.3 ? 2.6 : 3)) continue; a = Math.min(a, u); b = Math.max(b, u); } if (b > a + 15) M.set(e.id, [a, b]); }
    l = []; for (const [e, q] of M) if (q !== 1) { this.ort(e, (q[0] + q[1]) / 2, P); const x = P[0], z = P[2], d = Math.hypot(x - h.x, z - h.z); if (this.S.halte.some(o => o !== h && (schmal ? o.schmal : o.schmal !== 1) && Math.hypot(o.x - x, o.z - z) < d - 30)) continue; l.push({ e, u0: q[0], u1: q[1] }); }
    if (!l.length) { const n = G.naechstes(h.x, h.z, 330, e => e.kl < 3 && e.spur < 1.3 === !!schmal && (!tief || e.tunnel)); if (n) for (const e of tief ? [...new Set([...G.im(h.x - 90, h.z - 90, h.x + 90, h.z + 90)].map(i => G.kanten[G.wem[i]]))].filter(e => e.tunnel && e.kl < 3 && e.laenge > 95) : G.gleiseBei(h, schmal ? 0.75 : 1.435, n)) { const q = G.naechstes(h.x, h.z, 400, x => x === e); if (q) { const u = this.L[q.i] + q.t * (this.L[q.i + 1] - this.L[q.i]); l.push({ e: e.id, u0: Math.max(0, u - 45), u1: Math.min(e.laenge, u + 45) }); } } }
    this.haltGleise.set(key, l); return l;
  }
  /** Haltepunkte der Zugspitze für einen Zug der Länge lang: Lauf → { u, malus }; u zählt in Fahrtrichtung. */
  ziele(h, schmal, lang) {
    const C = this.zielTopf ??= new Map(), key = `${h.id}|${schmal ? 1 : 0}|${lang}`; let m = C.get(key); if (m) return m; m = new Map();
    for (const { e, u0, u1 } of this.steige(h, schmal)) for (const r of [0, 1]) {
      const k = e * 2 + r, L = this.laenge(k), a = r ? u0 : L - u1, b = r ? u1 : L - u0, end = L - this.abstand(k), u = Math.max(Math.min(12, L * 0.5), Math.min((a + b) / 2 + lang / 2, end)); if (end < 10) continue;
      const deckt = Math.max(0, Math.min(u, b) - Math.max(u - lang, a)); m.set(k, { u, malus: Math.max(0, Math.min(lang, b - a) - deckt) * 6 + Math.max(0, lang - (b - a)) * 2 + (this.G.kanten[e].kl > 2 ? 400 : 0) });
    }
    C.set(key, m); return m;
  }
  /** Gleise zum Laden für Güterzüge, das nächste zuerst: je Gleis beide Richtungen als [Lauf, { u, malus }]. */
  ladegleise(h, lang, netz) {
    const G = this.G, R = 2200, M = new Set(), l = [], P = []; for (const i of G.im(h.x - R, h.z - R, h.x + R, h.z + R)) M.add(G.wem[i]);
    for (const id of M) { const e = G.kanten[id], k = id * 2 + 1, L = this.laenge(k), a = this.abstand(k), b = this.abstand(k ^ 1); if (e.tunnel || e.spur < 1.3 || e.kl > 4 || netz[id] < 2 || L < lang + a + b + 4) continue; this.ort(id, L / 2, P); const d = Math.hypot(P[0] - h.x, P[2] - h.z), haupt = e.kl < 2 ? 5000 : this.steige(h, false).some(q => q.e === id) ? 2500 : 0; if (d > R) continue; l.push([d + haupt, [k, { u: Math.min(L - a, L / 2 + lang / 2), malus: 0 }], [k ^ 1, { u: Math.min(L - b, L / 2 + lang / 2), malus: 0 }]]); }
    return l.sort((p, q) => p[0] - q[0]).flatMap(q => { if (q[0] >= R) q[1][1].haupt = q[2][1].haupt = true; return [q[1], q[2]]; });
  }
  /** Haltegleise einer Linie, gemeinsam für alle Züge gleicher Bauart und gleicher Halte; gilt bis zum nächsten Umbau. */
  plaetze(key) { if (this.platzNr !== this.nr) { this.platzNr = this.nr; this.platzTopf = new Map(); } let l = this.platzTopf.get(key); if (!l) this.platzTopf.set(key, l = []); return l; }
  zieleNeu() { this.zielTopf = null; this.haltGleise.clear(); }

  // ---------- Wegsuche ----------
  /** Weg von einem der Läufe starts [{ k, d }] (d: Rest bis zum Laufende) zu einem Ziel. hart(k) sperrt, weich(k) verteuert. Liefert [Läufe ab dem Startlauf]. */
  suchen(starts, ziele, h, hart, weich = null, grenze = Infinity, netz = this.an) {
    const g = this.g, vor = this.vor, N = this.benutzt; for (const k of N) g[k] = Infinity; N.length = 0; const H = [], K = this.G.knoten, an = netz;
    const rein = (k, d, v) => { if (d >= g[k]) return; if (g[k] === Infinity) N.push(k); g[k] = d; vor[k] = v; const n = K[this.ende(k)]; let i = H.length; H.push([d + Math.hypot(n.x - h.x, n.z - h.z) * 0.99, k, d]); while (i) { const p = (i - 1) >> 1; if (H[p][0] <= H[i][0]) break; [H[p], H[i]] = [H[i], H[p]]; i = p; } };
    const raus = () => { const t = H[0], l = H.pop(); if (H.length) { H[0] = l; let i = 0; for (;;) { let c = i * 2 + 1; if (c >= H.length) break; if (c + 1 < H.length && H[c + 1][0] < H[c][0]) c++; if (H[i][0] <= H[c][0]) break; [H[c], H[i]] = [H[i], H[c]]; i = c; } } return t; };
    let best = Infinity, bk = -1, zahl = 0;
    for (const s of starts) { if (hart && (this.versperrt(s) || s.mal && this.falsch?.[s.k])) continue; const z = ziele.get(s.k); if (z && z.u >= this.laenge(s.k) - s.d + 5 && s.mal !== undefined) { const c = s.mal + z.u - (this.laenge(s.k) - s.d) + z.malus; if (c < best) { best = c; bk = s.k; if (g[s.k] === Infinity) N.push(s.k); g[s.k] = Math.min(g[s.k], s.d + s.mal); vor[s.k] = -1; } } rein(s.k, s.d + (s.mal ?? 0), -1); }
    while (H.length) {
      const [f, k, d] = raus(); if (d > g[k]) continue; if (f > Math.min(best, grenze) || ++zahl > 30000) break; if (hart && this.nb[this.ende(k)]) continue;
      for (const q of this.weiter(k)) { if (an[q >> 1] < 2 || q >> 1 === this.meiden || (hart || weich) && this.falsch?.[q] || hart && (this.kb[q >> 1] || this.gb[q])) continue; const c = d + this.kosten(q) + (weich ? weich(q) : 0), z = ziele.get(q); if (z) { const w = d + z.u + z.malus + (weich ? weich(q) : 0); if (w < best && c < g[q]) { best = w; bk = q; } } rein(q, c, k); }
    }
    if (bk < 0) return null; const l = []; for (let q = bk; q >= 0; q = vor[q]) { l.unshift(q); if (l.length > 6000) return null; } return { weg: l, kosten: best, u: ziele.get(bk).u };
  }

  /** Merkt sich für die gedachten Fahrten, wo ein Zug steht (d = 1), oder nimmt ihn wieder weg (d = -1). */
  stellen(l, d) { for (const k of l.keys) this.kb[k >> 1] += d; for (const n of l.N) this.nb[n] += d; if (d > 0) this.auf.add(l); else this.auf.delete(l); }
  /** Ein Zug, der nur vorrücken muss: Folgende dürfen hinter ihm her, entgegen darf niemand. */
  gegen(l, d) { for (const k of l.keys) this.gb[k ^ 1] += d; }
  leeren() { this.kb.fill(0); this.gb.fill(0); this.nb.fill(0); this.auf = new Set(); }
  /** Steht auf dem Startgleis schon jemand davor? */
  versperrt(s) { const e = s.k >> 1; if (!this.kb[e]) return false; const L = this.laenge(s.k), u = L - s.d; for (const l of this.auf) { const i = l.keys.findIndex(k => k >> 1 === e); if (i < 0) continue; let a = i ? 0 : l.hinten, b = i === l.keys.length - 1 ? l.u : L; if (l.keys[i] !== s.k) [a, b] = [L - b, L - a]; if (b > u) return true; } return false; }

  // ---------- Fahrgäste ----------
  /** Einwohner im Einzugsbereich jedes Bahnhofs. */
  menschen() {
    const W = this.leute = new Float64Array(this.S.knoten.length);
    for (const o of this.land.orte) { if (!o.ew || o.art === 3) continue; const r = Math.min(6000, 1300 + 6 * Math.sqrt(o.ew)), l = []; let nah = null, dn = 4500, sum = 0; for (const h of this.S.halte) { const d = Math.hypot(h.x - o.x, h.z - o.z); if (d < dn) { dn = d; nah = h; } if (d < r) { const g = (h.name.includes('Hbf') ? 6 : h.bf ? 2 : 1) / (1 + d / 1000); l.push([h, g]); sum += g; } } if (l.length) for (const [h, g] of l) W[h.id] += o.ew * g / sum; else if (nah) W[nah.id] += o.ew * 0.4; }
    for (const h of this.S.halte) W[h.id] = Math.max(150, W[h.id]);
  }
  /** Fahrgäste je Stunde zwischen zwei Bahnhöfen. */
  nachfrage(a, b, meter) { return 0.004 * Math.sqrt(this.leute[a.id] * this.leute[b.id]) / (1 + meter / 20000); }

  // ---------- Reservierung ----------
  teile(k, u0, u1, f) { const e = k >> 1, a = this.teil0[e], n = this.teil0[e + 1] - a, L = this.G.kanten[e].laenge, l = L / n; if (!(k & 1)) [u0, u1] = [L - u1, L - u0]; for (let i = klemme(Math.floor(u0 / l), 0, n - 1); i <= klemme(Math.ceil(u1 / l) - 1, 0, n - 1); i++) f(a + i, i); }
  blockLaenge(k) { const e = k >> 1; return this.G.kanten[e].laenge / (this.teil0[e + 1] - this.teil0[e]); }
}
