// Strecken und Bahnhöfe für Karte, Suche und Tafeln: Knoten sind Bahnhöfe und Abzweige, dazwischen Abschnitte. Die Gleise selbst stehen in gleise.js.
import { klemme } from './form.js';
import { lauf } from './land.js';

export class Strecken {
  constructor(land) {
    const N = land.netz;
    // schmal: 0 Normalspur, 1 Schmalspur, 2 beides
    this.knoten = [...N.knoten, ...N.zusatz?.halte ?? []].map(([x, z, y, name, kat, bf, schmal, sachsen], id) => ({ id, x, z, y: y / 100, name, kat, bf: !!bf, schmal: schmal ?? 0, sachsen: !!sachsen, arme: [], paare: null }));
    this.kanten = [...N.kanten, ...N.zusatz?.kanten ?? []].map((k, id) => {
      const P = lauf(k.p), e = { id, a: k.a, b: k.b, meter: k.m, schmal: !!k.s, gleise: k.g, draht: !!k.d, tempo: k.v, nr: k.r, name: k.n, tunnel: k.t, bruecken: k.u, P, x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity };
      for (const p of P) { e.x0 = Math.min(e.x0, p.x); e.x1 = Math.max(e.x1, p.x); e.z0 = Math.min(e.z0, p.z); e.z1 = Math.max(e.z1, p.z); }
      this.knoten[k.a].arme.push([id, 0]); this.knoten[k.b].arme.push([id, 1]); return e;
    });
    for (const [k, l] of N.abzweige) this.knoten[k].paare = l.map(([a, s, b, t]) => [[a, s], [b, t]]); // nur befahrbar, was auch wirklich verbunden ist
    // Liegt ein großer Bahnhof auf einem kurzen Seitenast neben dem Abzweig, führen von ihm alle Strecken weiter
    for (const n of this.knoten) if (n.paare && !n.name) for (const [id, s] of n.arme) { const e = this.kanten[id], h = this.knoten[s ? e.a : e.b]; if (e.meter > 300 || !h.name?.includes('Hbf')) continue; for (const [k, q] of n.arme) if (k !== id && this.kanten[k].schmal === e.schmal && !n.paare.some(([A, B]) => A[0] === id && B[0] === k || B[0] === id && A[0] === k)) n.paare.push([[id, s], [k, q]]); }
    this.halte = this.knoten.filter(n => n.name); for (const n of this.halte) n.wert = (n.name.includes('Hbf') ? 0 : n.kat) + (n.sachsen ? 0 : 0.5);
  }
  mitte(e) { return e.P[e.P.length >> 1]; }
  bei(x, z, r) { let best = null, d = r; for (const e of this.kanten) { if (e.x0 - r > x || e.x1 + r < x || e.z0 - r > z || e.z1 + r < z) continue; for (let i = 0; i + 1 < e.P.length; i++) { const a = e.P[i], b = e.P[i + 1], dx = b.x - a.x, dz = b.z - a.z, t = klemme(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1), 0, 1), q = Math.hypot(a.x + dx * t - x, a.z + dz * t - z); if (q < d) { d = q; best = e; } } } return best; }
  /** Wohin es am Ende eines Abschnitts weitergeht, immer in derselben Spurweite: [[Abschnitt, Richtung]]. */
  weiter(id, r) {
    const e = this.kanten[id], s = r > 0 ? 1 : 0, n = this.knoten[s ? e.b : e.a], um = ([k, q]) => [k, q ? -1 : 1];
    if (n.paare) return n.paare.flatMap(([A, B]) => A[0] === id && A[1] === s ? [um(B)] : B[0] === id && B[1] === s ? [um(A)] : []);
    return n.arme.filter(([k, q]) => (k !== id || q !== s) && this.kanten[k].schmal === e.schmal).map(um);
  }
  /** Kürzester Weg über die Strecken; an Bahnhöfen darf der Zug die Richtung wechseln. */
  weg(von, nach) {
    const best = new Map(), offen = [], rein = (id, r, d, vor) => { const k = id * 2 + (r > 0 ? 1 : 0), b = best.get(k); if (!b || b.d > d) { best.set(k, { d, vor, id, r, zu: false }); offen.push([d, k]); } };
    for (const [id, s] of von.arme) rein(id, s ? -1 : 1, this.kanten[id].meter, null);
    while (offen.length) {
      let m = 0; for (let i = 1; i < offen.length; i++) if (offen[i][0] < offen[m][0]) m = i;
      const [d, k] = offen[m]; offen[m] = offen.at(-1); offen.pop(); const b = best.get(k); if (b.zu || b.d < d) continue; b.zu = true; const e = this.kanten[b.id], n = this.knoten[b.r > 0 ? e.b : e.a];
      if (n === nach) { const l = []; let meter = 0; for (let q = b; q; q = q.vor === null ? null : best.get(q.vor)) { l.unshift([q.id, q.r]); meter += this.kanten[q.id].meter; } return { meter, weg: l, schmal: e.schmal }; }
      for (const [id, r] of this.weiter(b.id, b.r)) rein(id, r, d + this.kanten[id].meter, k);
      if (n.name) rein(b.id, -b.r, d + 3000 + e.meter, k);
    }
    return null;
  }
  /** Nächste Bahnhöfe rundherum, auch über Abzweige hinweg: [{ n, meter, schmal }]. */
  nachbarn(n) {
    const l = new Map(), rand = n.arme.map(([id, s]) => ({ id, r: s ? -1 : 1, meter: this.kanten[id].meter, zahl: 1 }));
    while (rand.length) { const q = rand.shift(), e = this.kanten[q.id], m = this.knoten[q.r > 0 ? e.b : e.a]; if (m.name) { if (m !== n && !m.name.startsWith(n.name + ' (') && !n.name.startsWith(m.name + ' (') && (!l.has(m) || l.get(m).meter > q.meter)) l.set(m, { n: m, meter: q.meter, schmal: e.schmal }); continue; } if (q.zahl < 12) for (const [id, r] of this.weiter(q.id, q.r)) rand.push({ id, r, meter: q.meter + this.kanten[id].meter, zahl: q.zahl + 1 }); }
    return [...l.values()].sort((a, b) => a.meter - b.meter);
  }
  /** Bahnhöfe an beiden Enden eines Abschnitts, auch wenn dazwischen Abzweige liegen, und die Länge dazwischen. */
  enden(e) { let meter = e.meter; const such = r => { let id = e.id, d = r; for (let i = 0; i < 9; i++) { const k = this.kanten[id], n = this.knoten[d > 0 ? k.b : k.a]; if (n.name) return n; const w = this.weiter(id, d); if (!w.length) return null; [id, d] = w[0]; meter += this.kanten[id].meter; } return null; }, l = [such(-1), such(1)]; l.meter = meter; return l; }
}
