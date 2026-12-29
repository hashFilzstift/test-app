// Preise, Lager und die Frage, welcher Bahnhof was annimmt und abgibt.
import { klemme } from './form.js';
import { GUETER, BETRIEBE } from './welt.js';

const EINZUG = 115; // so weit reicht ein eigener Bahnhof zu den Betrieben
export class Markt {
  constructor(spiel) { this.sp = spiel; this.uhr = 0; }
  get B() { return this.sp.welt.betriebe; }
  /** Betriebe, die ein Bahnhof bedient: er selbst oder, bei eigenen Bahnhöfen, alles in der Nähe. */
  quellen(b) {
    if (!b.eigen) return [b];
    if (b.zahl !== this.B.length) { b.zahl = this.B.length; b.bedient = this.B.filter(q => !q.eigen && !q.weg && Math.hypot(q.x - b.x, q.z - b.z) < EINZUG); }
    return b.bedient;
  }
  gibt(b) { return [...new Set(this.quellen(b).flatMap(q => { const a = BETRIEBE[q.art]; return [...Object.keys(a.gibt), ...(a.macht ? [a.macht.wird] : [])]; }))]; }
  bedarf(b) { return [...new Set(this.quellen(b).flatMap(q => BETRIEBE[q.art].nimmt))]; }
  /** Käufer für ein Gut an diesem Bahnhof, nie der Erzeuger selbst. */
  kaeufer(b, gut, von) { return this.quellen(b).find(q => q.id !== von && BETRIEBE[q.art].nimmt.includes(gut)) ?? null; }
  platz(b) { return b.lagerhaus ? 400 : 60; }
  /** Vorrat zum Abholen: erst frisch aus den Betrieben, dann aus dem Lagerhaus. */
  vorrat(b, gut, passt) {
    for (const q of this.quellen(b)) { const a = BETRIEBE[q.art]; if ((a.gibt[gut] || a.macht?.wird === gut) && (q.lager[gut] ?? 0) >= 1 && passt(q.id, false)) return { von: q.id, nimm: () => { q.lager[gut]--; } }; }
    for (const [v, n] of Object.entries(b.stapel?.[gut] ?? {})) if (n >= 1 && passt(+v, true)) return { von: +v, nimm: () => { if (--b.stapel[gut][v] <= 0) delete b.stapel[gut][v]; } };
    return null;
  }
  imLager(b, gut) { return Object.values(b.stapel?.[gut] ?? {}).reduce((a, n) => a + n, 0); }
  lagerSumme(b) { return Object.keys(b.stapel ?? {}).reduce((a, g) => a + this.imLager(b, g), 0); }
  einlagern(b, gut, von) { const s = (b.stapel ??= {})[gut] ??= {}; s[von] = (s[von] ?? 0) + 1; }

  // ---------- Preise ----------
  faktor(q, gut) { return q.markt?.[gut] ?? 1; }
  ziel(q, gut) { const p = q.id * 1.7 + gut.length * 2.3; return 1 + 0.28 * Math.sin(this.uhr / 95 + p) + 0.17 * Math.sin(this.uhr / 41 + p * 2.7); }
  trend(q, gut) { const d = this.ziel(q, gut) - this.faktor(q, gut); return d > 0.05 ? 1 : d < -0.05 ? -1 : 0; }
  /** Preis je Stück und 100 Einheiten Entfernung. */
  preis(q, gut) { return GUETER[gut].preis * this.faktor(q, gut); }
  verkauft(q, gut) { (q.markt ??= {})[gut] = Math.max(0.45, this.faktor(q, gut) * 0.9965); }
  tick(dt) {
    this.uhr += dt;
    for (const q of this.B) if (!q.eigen) for (const g of BETRIEBE[q.art].nimmt) { const f = this.faktor(q, g); (q.markt ??= {})[g] = klemme(f + (this.ziel(q, g) - f) * dt / 55, 0.45, 1.6); }
  }
}
