// Bahnhöfe ausbauen: weitere Gleise, längere Bahnsteige, alte Weichenstraßen lösen. Dazu Kreuzungsweichen zwischen Parallelgleisen.
import { misch } from './form.js';
import { abtasten, griffe, RADIUS } from './gleis.js';
import { verbinden } from './kurven.js';
import { Strecke } from './parallel.js';

export const LAENGEN = [30, 44, 66], MAX_EIGEN = 6, MAX_ORT = 4;
const R = w => ({ x: Math.cos(w), z: Math.sin(w) }), gegen = r => ({ x: -r.x, z: -r.z });

/** Ausmaße eines Bahnhofs; bei Orten rücken die Gebäude hinter weiteren Gleisen ab. */
export function masse(b) {
  const g = b.gleiseZahl ?? 2, l = b.laenge ?? 44;
  if (b.eigen) { b.hu = l / 2 + (g === 1 ? 6 : 22) + Math.abs(b.vs ?? 0); b.hv = 17 + (g - 1) * 2.2; } else { b.dz = (g - 2) * 4.4; b.hu = 46; b.hv = 25 + b.dz; }
  return b;
}

// ---------- Weichen an alten Bahnhöfen ----------
/** Alle fertigen Weichengleise auf derselben Seite eines Bahnhofs. */
export function weichenstrasse(N, id) {
  const k = new Set([id]), rand = [id];
  while (rand.length) { const e = N.kanten.get(rand.pop()); for (const o of [e.a, e.b]) for (const q of N.knoten.get(o.n).seiten.flat()) { const f = N.kanten.get(q); if (f.fest && f.halt === undefined && !k.has(q)) { k.add(q); rand.push(q); } } }
  return k;
}
export function weichenstrasseWeg(N, k) {
  for (const id of k) { const e = N.kanten.get(id); for (const o of [e.a, e.b]) { const n = N.knoten.get(o.n); if (!n.seiten.flat().some(q => N.kanten.get(q).halt !== undefined)) n.fest = false; } }
  for (const id of [...k]) N.abreissen(id);
}
/** Löst in alten Spielständen Weichenstraßen, an denen noch keine Strecke hängt. */
export function weichenLoesen(N, betriebe, zuege) {
  for (const b of betriebe) if (!b.weg) for (const h of [...b.gleise]) {
    const e = N.kanten.get(h);
    for (const o of [e.a, e.b]) for (const q of N.knoten.get(o.n).seiten[1 - o.s]) {
      const f = N.kanten.get(q); if (!f?.fest || f.halt !== undefined) continue;
      const k = weichenstrasse(N, q), frei = [...k].every(id => [N.kanten.get(id).a, N.kanten.get(id).b].every(p => N.knoten.get(p.n).seiten.flat().every(x => N.kanten.get(x).fest)));
      if (frei && !zuege.some(z => z.pfad.some(p => k.has(p.e)))) weichenstrasseWeg(N, k);
    }
    b.enden = N.endenVon(b);
  }
}

// ---------- Weiteres Gleis ----------
export function gleisPlanen(N, b) {
  const W = N.welt, g = b.gleiseZahl ?? 2, h = (b.laenge ?? 44) / 2, vs = b.vs ?? 0, vm = b.eigen ? (g - 1) * 2.2 : 2.2, v = g * 4.4 - vm;
  if (g >= (b.eigen ? MAX_EIGEN : MAX_ORT)) return { grund: 'Mehr Gleise passen hier nicht' };
  const tief = b.eigen ? v + 8 : 34 + (b.dz ?? 0) + 4.4;
  for (const e of N.kanten.values()) {
    if (e.halt === b.id || e.box.x0 > b.x + 90 || e.box.x1 < b.x - 90 || e.box.z0 > b.z + 90 || e.box.z1 < b.z - 90) continue;
    for (const p of e.punkte) { if (p.tunnel) continue; const [u, w] = W.zuLokal(b, p.x, p.z); if (Math.abs(u - vs) < h + 2 && w > v - 2.9 && w < v + 3.2) return { grund: 'Dort liegt schon ein Gleis' }; if (Math.abs(b.eigen ? u - vs : u) < (b.eigen ? h : 46) && w > v && w < tief) return { grund: 'Hinter dem Bahnhof liegt ein Gleis' }; }
  }
  for (const u of [-h, 0, h]) { const p = W.lokal(b, u, tief); if (W.erde.orteUm(p.x, p.z).some(o => { if (o === b) return false; const [a, c] = W.zuLokal(o, p.x, p.z); return Math.abs(a) < o.hu + 3 && Math.abs(c) < o.hv + 3; })) return { grund: 'Zu nah am nächsten Ort' }; }
  return { kosten: Math.round((4000 + h * 80) / 100) * 100, g, h, v };
}
export function gleisBauen(N, b, p) {
  const W = N.welt, y = b.y + 0.38, K = u => { const q = W.lokal(b, u + (b.vs ?? 0), p.v); return N.knotenNeu(q.x, y, q.z, b.w, { fest: true }); }, l = K(-p.h), r = K(p.h);
  b.gleise.push(N.kurve(l, 0, r, 1, { fest: true, br: [], halt: b.id }).id);
  // Eigene Bahnhöfe messen von der Mitte aller Gleise, die rückt dadurch weiter
  if (b.eigen) { const q = W.lokal(b, 0, 2.2); b.x = q.x; b.z = q.z; }
  b.gleiseZahl = p.g + 1; masse(b); fertig(N, b);
}
function fertig(N, b) { const W = N.welt; W.erde.um.clear(); b.enden = N.endenVon(b); W.anpassen(null, { x0: b.x - 110, x1: b.x + 110, z0: b.z - 110, z1: b.z + 110 }, true); W.neuZeigen(b); }

// ---------- Längere Bahnsteige ----------
/** Verbindet eine Lage mit einer anderen; liefert Stücke mit Punkten oder null. */
function bruecke(a, b, pruefe) {
  const eins = griffe(a, R(a.w), b, gegen(R(b.w))), t = abtasten(a, eins.p1, eins.p2, b), l = [];
  if (t.radius >= RADIUS - 0.1) l.push([{ a, ...eins, b, laenge: t.laenge }]);
  for (const r of [40, 28, 21, RADIUS + 0.3]) for (const k of verbinden({ x: a.x, z: a.z, w: a.w }, { x: b.x, z: b.z, w: b.w }, r)) l.push(k.stuecke);
  for (const S of l) {
    const G = S.reduce((q, s) => q + s.laenge, 0); if (G > 300 || Math.abs(b.y - a.y) / G > 0.075) continue;
    let s0 = 0; const P = [], T = [];
    for (const [i, s] of S.entries()) { const y = q => misch(a.y, b.y, q / G), A = { ...s.a, y: y(s0) }, B = { ...s.b, y: y(s0 + s.laenge) }, q = abtasten(A, s.p1, s.p2, B); T.push({ a: A, p1: s.p1, p2: s.p2, b: B }); for (const p of q.punkte.slice(i ? 1 : 0)) P.push(p); s0 += s.laenge; }
    if (!pruefe(P)) return { stuecke: T, punkte: P, laenge: G };
  }
  return null;
}
export function laengePlanen(N, b, zuege) {
  const alt = b.laenge ?? 44, neu = LAENGEN.find(l => l > alt); if (!neu) return { grund: 'Länger geht der Bahnsteig nicht' };
  // Am liebsten auf beiden Seiten gleich, sonst ganz auf der Seite, wo Platz ist
  let erster = null;
  for (const [d1, d2] of [[(neu - alt) / 2, (neu - alt) / 2], [neu - alt, 0], [0, neu - alt]]) { const p = seitenPlanen(N, b, zuege, neu, alt, d1, d2); if (!p.grund) return p; if (p.warten) return p; erster ??= p; }
  return erster;
}
function seitenPlanen(N, b, zuege, neu, alt, d1, d2) {
  const umbau = [], weg = new Set(), W = N.welt;
  if (Math.abs((b.vs ?? 0) + (d1 - d2) / 2) + neu / 2 > (b.eigen ? 60 : 47)) return { grund: 'Länger geht der Bahnsteig nicht' };
  for (const q of [1, -1]) {
    const wege = [], d = q > 0 ? d1 : d2; if (!d) continue;
    for (const id of b.gleise) {
      const e = N.kanten.get(id), o = q > 0 ? e.b : e.a, n = N.knoten.get(o.n), s = 1 - o.s, l = n.seiten[s], w = b.w + (q > 0 ? 0 : Math.PI), r = R(w), neuer = { x: n.x + r.x * d, z: n.z + r.z * d, y: n.y, w };
      if (W.bebaut(neuer.x, neuer.z) && !W.erde.orteUm(neuer.x, neuer.z).includes(b)) return { grund: 'Da steht ein Gebäude' };
      if (!l.length) { umbau.push({ n, neuer }); wege.push([neuer]); continue; }
      if (l.length > 1) return { grund: 'Direkt am Bahnsteig liegt eine Weiche, reiß sie erst ab' };
      if (N.kanten.get(l[0]).fest) return { grund: 'Reiß erst die Weichen am Bahnhof ab' };
      // Die angeschlossene Strecke wird ein Stück weiter hinten neu angebunden.
      let L = N.strecke(N.kanten.get(l[0])); const anfang = t => (t.r > 0 ? t.e.a : t.e.b).n; if (anfang(L[0]) !== n.id) L = L.reverse().map(t => ({ e: t.e, r: -t.r }));
      if (anfang(L[0]) !== n.id) return { grund: 'Hier passt keine Verlängerung' };
      const G = L.reduce((a, t) => a + t.e.laenge, 0); let gut = null;
      for (const z of [20, 30, 42, 56, 74, 96, 125, 160, 200].map(x => x + d).concat(G)) {
        if (z > G - 6 && z !== G) continue;
        let a = 0, i = 0; while (i < L.length - 1 && a + L[i].e.laenge < z) { a += L[i].e.laenge; i++; }
        const t = L[i], P = t.e.punkte; let ziel, teil = null;
        if (z === G) { const o2 = t.r > 0 ? t.e.b : t.e.a, k = N.knoten.get(o2.n), p = t.r > 0 ? P.at(-1) : P[0]; ziel = { x: k.x, y: k.y, z: k.z, w: Math.atan2(p.tz * t.r, p.tx * t.r) }; teil = { knoten: k.id, seite: o2.s }; }
        else { const j = Math.round((t.r > 0 ? z - a : t.e.laenge - (z - a)) / t.e.laenge * (P.length - 1)); if (j < 4 || j > P.length - 5 || P[j].tunnel) continue; ziel = { x: P[j].x, y: P[j].y, z: P[j].z, w: Math.atan2(P[j].tz * t.r, P[j].tx * t.r) }; teil = { id: t.e.id, x: P[j].x, z: P[j].z }; }
        const alle = new Set(L.slice(0, i + 1).map(x => x.e.id)), andere = wege.flat();
        gut = bruecke(neuer, ziel, X => N.hindernis(X, { art: 'knoten', id: n.id }, z === G ? { art: 'knoten', id: teil.knoten } : { art: 'kante', id: t.e.id }, alle) || (X.some(p => andere.some(c => Math.hypot(c.x - p.x, c.z - p.z) < 3)) ? 'eng' : ''));
        if (gut) { umbau.push({ n, neuer, s, ...gut, teil, vor: L.slice(0, i).map(x => x.e.id), letzt: t }); for (const x of alle) weg.add(x); wege.push(gut.punkte); break; }
      }
      if (!gut) return { grund: 'Kein Platz: Reiß erst das Gleis direkt am Bahnsteig ab' };
    }
  }
  for (const z of zuege) {
    if (z.belegt().some(e => weg.has(e))) return { warten: true, grund: 'Warte, bis kein Zug ein- oder ausfährt' };
    if (z.belegt().some(e => b.gleise.includes(e)) && (z.v || z.weg || z.pfad.length > 1)) return { warten: true, grund: 'Warte, bis kein Zug ein- oder ausfährt' };
  }
  return { neu, d1, d2, umbau, kosten: Math.round(((neu - alt) * b.gleise.length * 60 + umbau.reduce((a, u) => a + (u.laenge ?? 0) * 42, 0)) / 100) * 100 };
}
export function laengeBauen(N, b, p, zuege, geteilt) {
  for (const u of p.umbau) if (u.stuecke) { // alte Anbindung entfernen
    let nach;
    if (u.teil.knoten) { nach = [N.knoten.get(u.teil.knoten), u.teil.seite]; u.vor.push(u.letzt.e.id); }
    else { const o = N.stelleBei(u.teil.x, u.teil.z), alt = N.kanten.get(o.id), k = N.teilen(o.id, o.i, geteilt), seite = u.letzt.r > 0 ? 1 : 0; u.vor.push(k.seiten[seite][0]); nach = [k, seite]; }
    const ziel = nach[0]; ziel.halten = ziel.fest; ziel.fest = true;
    for (const id of u.vor) N.abreissen(id);
    ziel.fest = ziel.halten; delete ziel.halten; u.nach = nach;
  }
  for (const u of p.umbau) { u.n.x = u.neuer.x; u.n.z = u.neuer.z; }
  for (const id of b.gleise) { const e = N.kanten.get(id), x = N.knoten.get(e.a.n), y = N.knoten.get(e.b.n); Object.assign(e, griffe(x, R(x.w), y, gegen(R(y.w)))); N.kanteFertig(e); N.zeichnen(e); }
  for (const z of zuege) if (b.gleise.includes(z.pfad[0].e)) { z.s += z.pfad[0].r > 0 ? p.d2 : p.d1; z.stellen(0); }
  for (const u of p.umbau) if (u.stuecke) {
    let n = u.n, s = u.s; const neu = [];
    for (const [i, t] of u.stuecke.entries()) { const letzt = i === u.stuecke.length - 1, m = letzt ? u.nach[0] : N.knotenNeu(t.b.x, t.b.y, t.b.z, t.b.w); neu.push(N.kanteNeu(n, s, m, letzt ? u.nach[1] : 1, t.p1, t.p2)); n = m; s = 0; }
    for (const e of neu) N.zeichnen(e); N.autoSignale(neu[0]);
  }
  b.laenge = p.neu; b.vs = (b.vs ?? 0) + (p.d1 - p.d2) / 2; masse(b); fertig(N, b);
}

// ---------- Kreuzungsweichen ----------
/** Plant Weichenverbindungen zum Nachbargleis. art: 'x' beide Richtungen, 'a' oder 'b' nur eine. */
export function kreuzungPlanen(N, id, s, art = 'x') {
  const e = N.kanten.get(id), nein = grund => ({ ok: false, grund, punkte: [], kreuzung: true });
  if (!e || e.fest) return nein('Im Bahnhof geht das nicht'); if (e.x) return nein('Hier ist schon eine Kreuzung');
  const S = new Strecke(N, e), mitte = S.stelle(id, s), o = S.bei(mitte); let nah = null, d0 = 6.6;
  for (const k of N.kanten.values()) {
    if (S.ids.has(k.id) || k.x || k.box.x0 - 7 > o.x || k.box.x1 + 7 < o.x || k.box.z0 - 7 > o.z || k.box.z1 + 7 < o.z) continue;
    for (const p of k.punkte) { const w = Math.hypot(p.x - o.x, p.z - o.z); if (w < d0 && Math.abs(p.y - o.y) < 1.2 && Math.abs(p.tx * o.tx + p.tz * o.tz) > 0.97) { d0 = w; nah = k; } }
  }
  if (!nah) return nein('Daneben liegt kein Parallelgleis'); if (nah.fest) return nein('Im Bahnhof geht das nicht');
  const Z = new Strecke(N, nah), probe = []; for (let q = 0; q <= Z.G; q += 0.5) probe.push([q, Z.bei(q)]);
  const lot = p => probe.reduce((b, [q, t]) => { const w = (t.x - p.x) ** 2 + (t.z - p.z) ** 2; return w < b[1] ? [q, w] : b; }, [0, 1e9]);
  const r2 = Math.sign(o.tx * Z.bei(lot(o)[0]).tx + o.tz * Z.bei(lot(o)[0]).tz) || 1;
  /** Echter Messpunkt auf einer Strecke, weit genug von den Knoten entfernt. */
  const punkt = (T, q, r) => { const t = T.teil(q), P = t.e.punkte, i = Math.round((t.r > 0 ? q - t.von : t.bis - q) / t.e.laenge * (P.length - 1)); if (q < 0 || q > T.G || i < 5 || i > P.length - 6 || P[i].tunnel || P[i].bruecke) return null; const p = P[i]; return { x: p.x, y: p.y, z: p.z, w: Math.atan2(p.tz * t.r * r, p.tx * t.r * r) }; };
  let grund = 'Hier fehlt der Platz, tippe weiter weg von Weichen und Bahnhof';
  for (const l of [26, 32, 40, 50]) for (const v of [0, 4, -4, 8, -8, 13, -13, 19, -19]) {
    const a = mitte + v - l / 2, b = mitte + v + l / 2; if (a < 6 || b > S.G - 6) continue;
    const a1 = punkt(S, a, 1), b1 = punkt(S, b, 1); if (!a1 || !b1) continue;
    const qa = lot(a1), qb = lot(b1), wa = Math.sqrt(qa[1]), wb = Math.sqrt(qb[1]); if (Math.min(wa, wb) < 3.3 || Math.max(wa, wb) > 6.6) continue;
    const a2 = punkt(Z, qa[0], r2), b2 = punkt(Z, qb[0], r2); if (!a2 || !b2) continue;
    const linie = (p, q) => { const g = griffe(p, R(p.w), q, gegen(R(q.w))); return { a: p, ...g, b: q, ...abtasten(p, g.p1, g.p2, q) }; }, D = [...(art !== 'b' ? [linie(a1, b2)] : []), ...(art !== 'a' ? [linie(a2, b1)] : [])];
    if (D.some(t => t.radius < RADIUS - 0.1)) { grund = 'Kurve zu eng'; continue; }
    if (D.some(t => t.punkte.some(p => N.welt.hoehe(p.x, p.z) < p.y - 4.2 || N.welt.hoehe(p.x, p.z) < 0.5))) { grund = 'Auf einer Brücke geht das nicht'; continue; }
    return { ok: true, kreuzung: true, D, ecken: { a1, b1, a2, b2 }, ids: [e.id, nah.id], punkte: D.flatMap(t => t.punkte), kosten: art === 'x' ? 6000 : 2800, laenge: l, art };
  }
  return nein(grund);
}
export function kreuzungBauen(N, p, geteilt) {
  const knoten = new Map(), an = q => { // Gleis an dieser Stelle teilen
    if (knoten.has(q)) return knoten.get(q);
    const o = N.stelleBei(q.x, q.z), n = N.teilen(o.id, o.i, geteilt); knoten.set(q, n); return n;
  }, seite = (n, w) => Math.cos(n.w) * Math.cos(w) + Math.sin(n.w) * Math.sin(w) > 0 ? 0 : 1;
  for (const t of p.D) { an(t.a); an(t.b); }
  const neu = p.D.map(t => { const a = an(t.a), b = an(t.b), g = griffe(a, R(t.a.w), b, gegen(R(t.b.w))); return N.kanteNeu(a, seite(a, t.a.w), b, 1 - seite(b, t.b.w), g.p1, g.p2, { br: [], tu: [] }); });
  if (neu.length === 2) { neu[0].x = neu[1].id; neu[1].x = neu[0].id; }
  // Zwischen den Weichen darf niemand stehen bleiben
  for (const n of knoten.values()) for (const s of [0, 1]) for (const id of n.seiten[s]) { const e = N.kanten.get(id), vorn = e.a.n === n.id && e.a.s === s; if (e.sig?.length) e.sig = e.sig.filter(q => (vorn ? q : e.laenge - q) > 34); }
  N.welt.anpassen(null, neu.reduce((k, e) => ({ x0: Math.min(k.x0, e.box.x0), x1: Math.max(k.x1, e.box.x1), z0: Math.min(k.z0, e.box.z0), z1: Math.max(k.z1, e.box.z1) }), { ...neu[0].box }));
  for (const e of neu) N.zeichnen(e);
  return neu;
}
