// Zweites Gleis neben einer vorhandenen Strecke: gleicher Verlauf, fester Abstand, auf Wunsch mit Weichen an beiden Enden.
import { misch } from './form.js';
import { abtasten, griffe, ort, RADIUS } from './gleis.js';

export const ABSTAND = 4.4; // wie zwischen den Bahnhofsgleisen
const winkel = (a, b) => { let d = Math.atan2(b.tz, b.tx) - Math.atan2(a.tz, a.tx); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; return d; };

/** Die Strecke zwischen zwei Weichen oder Bahnhöfen als durchgehende Länge. */
export class Strecke {
  constructor(N, e) {
    this.N = N; this.teile = []; let a = 0;
    for (const p of N.strecke(e)) { this.teile.push({ ...p, von: a, bis: a + p.e.laenge }); a += p.e.laenge; }
    this.G = a; this.ids = new Set(this.teile.map(t => t.e.id));
  }
  teil(s) { return this.teile.find(t => s <= t.bis) ?? this.teile.at(-1); }
  /** Ort in Fahrtrichtung der Strecke. */
  bei(s) { const t = this.teil(s), o = ort(t.e, t.r > 0 ? s - t.von : t.bis - s), l = Math.hypot(o.tx, o.tz) || 1; return { x: o.x, y: o.y, z: o.z, tx: o.tx / l * t.r, tz: o.tz / l * t.r }; }
  punkt(s) { const t = this.teil(s), P = t.e.punkte, q = (t.r > 0 ? s - t.von : t.bis - s) / t.e.laenge; return P[Math.max(0, Math.min(P.length - 1, Math.round(q * (P.length - 1))))]; }
  stelle(id, s) { const t = this.teile.find(q => q.e.id === id); return t && (t.r > 0 ? t.von + s : t.bis - s); }
  /** Knoten am Anfang (0) oder Ende (1) samt der Seite, an der die Strecke hängt. */
  rand(q) { const t = q ? this.teile.at(-1) : this.teile[0], o = (t.r > 0) === !!q ? t.e.b : t.e.a; return { n: this.N.knoten.get(o.n), s: o.s }; }
}
const neben = (o, v) => ({ ...o, x: o.x - o.tz * v, z: o.z + o.tx * v });

/** Plant das zweite Gleis. seite: 1 rechts, -1 links in Streckenrichtung; bis: zweite Stelle {id, s} oder null für die ganze Strecke. */
export function parallelPlanen(N, id, s, { seite = 1, bis = null, weichen = true } = {}) {
  const e = N.kanten.get(id), nein = grund => ({ ok: false, grund, punkte: [], seite });
  if (!e || e.fest) return nein('Im Bahnhof geht das nicht');
  const S = new Strecke(N, e), mitte = S.stelle(id, s), v = ABSTAND * seite, ende = bis && S.stelle(bis.id, bis.s);
  if (S.punkt(mitte).tunnel) return nein('Im Tunnel geht das nicht');
  const rand = [S.rand(0), S.rand(1)], nahe = rand.map(r => N.nachbarn({ art: 'knoten', id: r.n.id }));
  // Endet die Strecke am Bahnsteig, schließt das zweite Gleis direkt ans Nachbargleis an.
  const dock = rand.map((r, q) => { if (!r.n.fest) return null; const p = neben(S.bei(q ? S.G : 0), v); for (const n of N.knoten.values()) if (n.fest && n !== r.n && Math.hypot(n.x - p.x, n.z - p.z) < 1 && Math.abs(n.w - r.n.w) < 0.05 && !n.seiten[r.s].length && n.seiten[1 - r.s].length) return { n, s: r.s }; return null; });
  dock.forEach((k, q) => { if (k) for (const id of k.n.seiten.flat()) nahe[q].add(id); });
  /** Was dem zweiten Gleis an dieser Stelle im Weg ist. */
  const hindernis = q => {
    if (S.punkt(q).tunnel) return 'Tunnel';
    const o = S.bei(q), p = neben(o, v), k = winkel(S.bei(Math.max(0, q - 3)), S.bei(Math.min(S.G, q + 3))) / (Math.min(S.G, q + 3) - Math.max(0, q - 3));
    if (k * v > 0 && 1 / Math.abs(k) - ABSTAND < RADIUS - 0.2) return 'enge Kurve';
    if (N.welt.bebaut(p.x, p.z)) return 'Gebäude';
    for (const g of N.kanten.values()) {
      if (S.ids.has(g.id) || ((weichen || dock[0] || dock[1]) && ((q < 45 && nahe[0].has(g.id)) || (q > S.G - 45 && nahe[1].has(g.id))))) continue;
      if (g.box.x0 - 4 > p.x || g.box.x1 + 4 < p.x || g.box.z0 - 4 > p.z || g.box.z1 + 4 < p.z) continue;
      if (g.punkte.some(a => Math.abs(a.y - p.y) < 4.6 && Math.hypot(a.x - p.x, a.z - p.z) < 3.2)) return 'anderes Gleis';
    }
    return '';
  };
  let a = 0, b = S.G, wegen = '';
  if (ende != null) { a = Math.min(mitte, ende); b = Math.max(mitte, ende); }
  const start = ende != null ? (a + b) / 2 : mitte, hier = hindernis(start);
  if (hier) return nein({ Tunnel: 'Im Tunnel geht das nicht', 'enge Kurve': 'Kurve zu eng', Gebäude: 'Da steht ein Gebäude', 'anderes Gleis': 'Zu dicht am anderen Gleis' }[hier]);
  for (let q = start; q > a; q -= 2) { const h = hindernis(q); if (h) { wegen = h; a = q + (h === 'Tunnel' ? 14 : 5); break; } }
  for (let q = start; q < b; q += 2) { const h = hindernis(q); if (h) { wegen = h; b = q - (h === 'Tunnel' ? 14 : 5); break; } }
  // Anschluss an beiden Enden: am Knoten, mitten im Gleis oder gar nicht
  const enden = [0, 1].map(q => {
    const s0 = q ? b : a, amRand = q ? b > S.G - 9 : a < 9, r = rand[q], weiter = r.n.seiten[1 - r.s].length;
    if (amRand && dock[q]) return { art: 'dock', s: q ? S.G : 0, k: dock[q] };
    if (amRand && !weiter) return { art: 'offen', s: q ? S.G : 0 };
    if (!weichen) return { art: 'offen', s: q ? Math.min(b, S.G - 2) : Math.max(a, 2) };
    if (amRand && r.n.seiten[r.s].length < 2) return { art: 'knoten', s: q ? S.G : 0, r };
    return { art: 'kante', s: q ? Math.min(b, S.G - 14) : Math.max(a, 14) };
  });
  const plan = { ok: false, punkte: [], stuecke: [], kosten: 0, seite, parallel: true, laenge: 0, hinweis: wegen };
  // Mitten im Gleis nur an echten Messpunkten teilen
  for (const o of enden) if (o.art === 'kante') {
    const t = S.teil(o.s), P = t.e.punkte, i = Math.max(4, Math.min(P.length - 5, Math.round((t.r > 0 ? o.s - t.von : t.bis - o.s) / t.e.laenge * (P.length - 1))));
    if (P.length < 10) return nein('Hier ist das Gleisstück zu kurz');
    o.s = t.r > 0 ? t.von + P[i].s : t.bis - P[i].s; o.id = t.e.id; o.i = i; o.r = t.r;
  }
  const kn = o => ({ x: o.x, z: o.z, y: o.y, w: Math.atan2(o.tz, o.tx) }), T = o => ({ x: o.tx, z: o.tz }), G = o => ({ x: -o.tx, z: -o.tz });
  /** Weicher Bogen vom alten Gleis hinüber; so kurz, wie es der kleinste Halbmesser erlaubt. */
  const hinueber = (o, q) => {
    if (o.art === 'offen' || o.art === 'dock') return { s: o.s };
    for (const l of [26, 32, 40, 50, 62]) {
      const s1 = q ? o.s - l : o.s + l; if (s1 < 0 || s1 > S.G) break;
      const x = S.bei(o.s), y = neben(S.bei(s1), v), [von, nach] = q ? [y, x] : [x, y], g = griffe(von, T(von), nach, G(nach)), t = abtasten({ ...von }, g.p1, g.p2, nach);
      if (t.radius >= RADIUS - 0.1) return { s: s1, stueck: { a: kn(von), ...g, b: kn(nach) } };
    }
    return null;
  };
  const A = hinueber(enden[0], 0), B = hinueber(enden[1], 1);
  if (!A || !B) return nein('Kein Platz für die Weiche');
  if (B.s - A.s < 12) return nein('Zu kurz, tippe weiter auseinander');
  if (A.stueck) plan.stuecke.push(A.stueck);
  for (const t of S.teile) {
    let s0 = Math.max(A.s, t.von), s1 = Math.min(B.s, t.bis); if (s1 - s0 < 0.01) continue;
    let dreh = 0; for (let q = s0; q < s1 - 1; q += 2) dreh += Math.abs(winkel(S.bei(q), S.bei(Math.min(s1, q + 2))));
    const zahl = Math.max(1, Math.ceil(dreh / 0.55), Math.ceil((s1 - s0) / 70));
    for (let i = 0; i < zahl; i++) {
      const u = misch(s0, s1, i / zahl), w = misch(s0, s1, (i + 1) / zahl), x = S.bei(Math.min(u + 1e-4, w)), y = S.bei(w), l = w - u, L = l - v * winkel(x, y), X = neben(x, v), Y = neben(y, v);
      const g = griffe(X, T(X), Y, G(Y)); // gleiche Tangenten wie das alte Gleis
      plan.stuecke.push({ a: kn(X), ...g, b: kn(Y), laenge: L });
    }
  }
  if (B.stueck) plan.stuecke.push(B.stueck);
  let s0 = 0;
  for (const [i, t] of plan.stuecke.entries()) {
    if (i) t.a = plan.stuecke[i - 1].b;
    const q = abtasten(t.a, t.p1, t.p2, t.b); t.laenge = q.laenge;
    if (q.radius < RADIUS - 0.6) return { ...nein('Kurve zu eng'), punkte: plan.punkte };
    for (const p of q.punkte.slice(i ? 1 : 0)) { p.s += s0; plan.punkte.push(p); } s0 += q.laenge;
  }
  plan.laenge = s0;
  const am = (o, q) => o.art === 'dock' ? { art: 'knoten', id: o.k.n.id } : o.art === 'knoten' ? { art: 'knoten', id: o.r.n.id } : o.art === 'kante' ? { art: 'kante', id: o.id, i: o.i, x: S.bei(o.s).x, z: S.bei(o.s).z } : { art: 'frei', ...neben(S.bei(o.s), v) };
  plan.von = am(enden[0], 0); plan.nach = am(enden[1], 1);
  const seiteVon = (o, q) => o.art === 'dock' ? o.k.s : o.art === 'knoten' ? o.r.s : o.art === 'kante' ? ((o.r > 0) === !q ? 0 : 1) : 0, p0 = plan.punkte[0], p1 = plan.punkte.at(-1);
  plan.a = { s: seiteVon(enden[0], 0), r: T(p0) }; plan.b = { s: seiteVon(enden[1], 1), r: G(p1) };
  N.bewerten(plan, false);
  plan.y0 = p0.y; plan.y1 = p1.y; plan.docks = enden.filter(o => o.art === 'dock').length;
  plan.grund = N.hindernis(plan.punkte, plan.von, plan.nach); plan.ok = !plan.grund;
  return plan;
}
/** Beide Seiten versuchen und die bessere nehmen. */
export function parallelBeste(N, id, s, o) {
  const l = [1, -1].map(seite => parallelPlanen(N, id, s, { ...o, seite }));
  return l.sort((p, q) => q.ok - p.ok || (q.docks ?? 0) - (p.docks ?? 0) || q.laenge - p.laenge || p.kosten - q.kosten)[0];
}
