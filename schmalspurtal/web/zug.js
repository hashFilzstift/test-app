// Züge: Fahrzeuge, Bewegung auf dem Netz, Fahrplan.
import * as THREE from 'three';
import { klemme } from './form.js';
import { ort } from './gleis.js';
import { Fahrplan } from './fahrplan.js';

export const LOKS = {
  dampf: { name: 'Dampflok', preis: 8000, tempo: 11, zug: 1.5 },
  diesel: { name: 'Diesellok', preis: 15000, tempo: 16, zug: 2.2 },
};
export const WAGEN = {
  personen: { name: 'Personenwagen', preis: 1800, platz: 12, gut: ['personen'] },
  rungen: { name: 'Rungenwagen', preis: 1200, platz: 8, gut: ['holz', 'bretter'] },
  lore: { name: 'Lore', preis: 1200, platz: 10, gut: ['stein', 'kohle'] },
};
const VORN = 3.1, TEILUNG = 6.1;
export const FARBEN = ['#1c5a38', '#7e1d1a', '#1b4680', '#4f3069', '#9a5a18', '#2a2f36'];
const NACHLAUF = 10; // so weit hinter dem Zug bleibt das Gleis gesperrt

export class Zug {
  constructor(spiel, d) {
    this.sp = spiel; this.netz = spiel.netz;
    Object.assign(this, { id: d.id, name: d.name, art: d.art, farbe: d.farbe, wagen: d.wagen.map(w => ({ art: w.art, gut: w.gut ?? null, menge: w.menge ?? 0, von: w.von ?? null, ab: w.ab ?? w.von ?? null })), pfad: d.pfad, s: d.s, v: 0, regler: 0, dir: d.dir ?? 1, auto: !!d.auto, plan: d.plan ?? [], idx: d.idx ?? 0, durch: !!d.durch, regeln: d.regeln ?? [], takt: d.takt ?? 0, start: d.start ?? 0, linie: d.linie ?? d.id, basis: d.basis ?? null, runde: d.runde ?? 0, hier: d.hier ?? -1, spaet: d.spaet ?? 0, rang: 0, weg: null, fahrt: 1, pause: 0, text: '', verdient: d.verdient ?? 0 });
    this.lok = LOKS[this.art];
    this.hinten = VORN + this.wagen.length * TEILUNG;
    // Nur die Lagen der Fahrzeuge; gezeichnet werden alle Züge gemeinsam von der Flotte.
    this.netze = [this.art, ...this.wagen].map(() => new THREE.Object3D());
    this.schlot = this.art === 'dampf' ? new THREE.Vector3(2.45, 3.62, 0) : new THREE.Vector3(1.95, 2.85, 0.28);
    this.winkel = this.id * 1.3; this.dampf = 0; this.weit = 0; this.last = 0; this.stand = 0;
    this.zeiten = new Fahrplan(this);
    this.stellen(0);
  }
  static neu(spiel, art, wagen, kante) {
    const e = spiel.netz.kanten.get(kante), h = VORN + wagen.length * TEILUNG, nr = spiel.zugNr++;
    return new Zug(spiel, { id: nr, name: `Zug ${nr}`, art, farbe: nr - 1, wagen: wagen.map(a => ({ art: a })), pfad: [{ e: kante, r: 1 }], s: e.laenge / 2 + (h - VORN) / 2 });
  }
  sichern() {
    const { id, name, art, farbe, pfad, s, dir, auto, plan, idx, verdient, durch, regeln, takt, start, linie, basis, runde, hier, spaet } = this;
    return { id, name, art, farbe, pfad, s, dir, auto, plan, idx, verdient, ...(durch ? { durch } : {}), regeln, takt, start, linie, basis, runde, hier, spaet, wagen: this.wagen };
  }
  laengeVon(p) { return this.netz.kanten.get(p.e).laenge; }
  get gesamt() { return this.pfad.reduce((a, p) => a + this.laengeVon(p), 0); }
  get mitte() { return this.s + (VORN - this.hinten) / 2; }

  bei(s) {
    let a = 0, i = 0;
    while (i < this.pfad.length - 1 && s > a + this.laengeVon(this.pfad[i])) { a += this.laengeVon(this.pfad[i]); i++; }
    const p = this.pfad[i], e = this.netz.kanten.get(p.e), o = ort(e, p.r > 0 ? s - a : e.laenge - (s - a));
    if (p.r < 0) { o.tx = -o.tx; o.tz = -o.tz; }
    return o;
  }
  /** Bewegt den Zug um d und verlängert dabei den Pfad. Liefert false am Gleisende. */
  ruecken(d) {
    let ns = this.s + d;
    if (d > 0) {
      let P = this.gesamt;
      while (ns + VORN > P) {
        const l = this.pfad.at(-1), f = this.netz.folge(l.e, l.r, this.wunsch(1));
        if (!f) { this.s = Math.max(this.s, P - VORN - 0.02); return false; }
        this.stelleWeiche(f); this.pfad.push({ e: f.e, r: f.r }); P += this.laengeVon(f);
      }
    } else {
      while (ns - this.hinten < 0) {
        const l = this.pfad[0], f = this.netz.folge(l.e, -l.r, this.wunsch(-1));
        if (!f) { this.s = Math.min(this.s, this.hinten + 0.02); return false; }
        this.stelleWeiche(f); this.pfad.unshift({ e: f.e, r: -f.r });
        const n = this.laengeVon(f); ns += n; this.s += n;
      }
    }
    this.s = ns;
    this.kuerzen();
    return true;
  }
  wunsch(fahrt) {
    if (!this.weg || this.fahrt !== fahrt || !this.weg.length) return undefined;
    return this.weg[0].e;
  }
  stelleWeiche(f) {
    if (this.weg?.length && this.weg[0].e === f.e) { this.weg.shift(); f.knoten.stellung[f.seite] = f.i; }
  }
  kuerzen() {
    // Unterwegs bleibt etwas Abstand hinter dem Zug gesperrt, damit niemand in die Seite fährt.
    const v = this.auto && this.weg && this.fahrt > 0 ? NACHLAUF : 1, h = this.auto && this.weg && this.fahrt < 0 ? NACHLAUF : 1;
    while (this.pfad.length > 1 && this.laengeVon(this.pfad[0]) < this.s - this.hinten - v) { this.s -= this.laengeVon(this.pfad[0]); this.pfad.shift(); }
    let P = this.gesamt;
    while (this.pfad.length > 1 && P - this.laengeVon(this.pfad.at(-1)) > this.s + VORN + h) { P -= this.laengeVon(this.pfad.at(-1)); this.pfad.pop(); }
  }
  ersetzen(alt, neu) {
    const f = l => l.flatMap(p => p.e !== alt ? [p] : (p.r > 0 ? neu : [...neu].reverse()).map(e => ({ e: e.id, r: p.r })));
    this.pfad = f(this.pfad);
    if (this.weg) this.weg = f(this.weg);
    if (this.zielKante === alt && this.weg) this.zielKante = this.weg.at(-1)?.e;
    this.bel = this.besetzt();
  }
  /** Kanten, die dieser Zug besetzt oder für seinen Weg reserviert hat. */
  belegt() { return [...this.pfad, ...(this.weg ?? [])].map(p => p.e); }
  /** Knoten, über die der Zug gerade fährt oder noch fahren wird (Weichen kreuzen sich sonst). */
  belegteKnoten() {
    const l = this.fahrt < 0 && this.weg ? [...[...this.pfad].reverse().map(p => ({ e: p.e, r: -p.r })), ...this.weg] : [...this.pfad, ...(this.weg ?? [])];
    return l.slice(1).map(p => { const e = this.netz.kanten.get(p.e); return p.r > 0 ? e.a.n : e.b.n; });
  }

  /** Fahrtrichtung je Kante, die der Zug belegt oder noch befährt. */
  richtungen() { const m = new Map(); for (const p of this.pfad) m.set(p.e, p.r * this.fahrt); for (const p of this.weg ?? []) m.set(p.e, p.r); return m; }
  /** Muss der Zug noch über den Abschnitt von u0 bis u1 dieser Kante, oder steht er darauf? */
  ueberquert(e, u0, u1) {
    if (this.weg?.some(p => p.e === e)) return true;
    const b = (this.bel ??= this.besetzt()).get(e); if (!b) return false; if (b[0] < u1 + 0.1 && b[1] > u0 - 0.1) return true; // der Abstand steckt schon in besetzt()
    if (!this.weg) return false; const p = this.fahrt > 0 ? this.pfad.at(-1) : this.pfad[0]; if (p.e !== e) return false;
    return p.r * this.fahrt > 0 ? u0 > b[1] : u1 < b[0];
  }
  /** Gleise, die der eigene Fahrweg kreuzt, ohne dass eine Weiche sie verbindet. */
  querGleise() { const l = new Set(); for (const e of this.belegt()) for (const c of this.netz.quer(e)) if (this.ueberquert(e, c.u0, c.u1)) l.add(c.e); return l; }
  belegtQuer() { return new Set([...this.belegt(), ...this.querGleise()]); }
  /** Was andere Züge sperren. Einem fahrenden Zug darf man in gleicher Richtung folgen, die Signale halten Abstand. */
  sperren(streng = new Set()) {
    const hart = new Set(), folgen = []; let knoten = new Set();
    for (const z of this.sp.zuege) if (z !== this) {
      if (!z.auto || !z.weg) { for (const e of z.belegtQuer()) hart.add(e); for (const n of z.belegteKnoten()) knoten.add(n); continue; }
      const m = z.richtungen(); for (const e of m.keys()) if (this.netz.kanten.get(e).halt !== undefined) hart.add(e);
      folgen.push([m, new Set(z.belegteKnoten()), streng.has(z)]);
    }
    // Gegenverkehr ist erst einmal erlaubt; ob sich beide wirklich ausweichen können, prüft suchen().
    return { frei: (e, r) => !hart.has(e) && folgen.every(([m, , st]) => !st || !m.has(e) || m.get(e) === r), knoten: (n, von, nach) => !knoten.has(n) && folgen.every(([m, k, st]) => !st || !k.has(n) || m.has(von) || m.has(nach)) };
  }
  /** Sucht einen Weg. Kommt darauf jemand entgegen, muss einer von beiden unterwegs an einem Signal warten können. */
  suchen(starts, ziele) {
    const streng = new Set();
    for (let k = 0; k < 6; k++) {
      const S = this.sperren(streng), w = this.netz.weg(starts, ziele, S.frei, S.knoten); if (!w) return null;
      w.gegen = []; let gut = true; const mein = new Map(w.weg.map(p => [p.e, p.r])), kn = new Set(w.weg.map(p => { const e = this.netz.kanten.get(p.e); return p.r > 0 ? e.a.n : e.b.n; }));
      for (const z of this.sp.zuege) if (z !== this && z.auto && z.weg && !streng.has(z)) {
        const zr = z.richtungen(), zk = new Set(z.belegteKnoten()), i = w.weg.findIndex((p, q) => {
          if (zr.has(p.e)) return zr.get(p.e) !== p.r;
          const e = this.netz.kanten.get(p.e), n = p.r > 0 ? e.a.n : e.b.n; return zk.has(n) && !zr.has(q ? w.weg[q - 1].e : w.start.e); // kreuzt an einer Weiche
        });
        if (i < 0 || this.kannWarten(w, i, zr, zk)) continue;
        const j = z.weg.findIndex(p => { if (mein.has(p.e)) return mein.get(p.e) !== p.r; const e = this.netz.kanten.get(p.e); return kn.has(p.r > 0 ? e.a.n : e.b.n); });
        if (j >= 0 && (z.vorgelassen ?? 0) < 2 && z.weichtAus(j, mein)) w.gegen.push(z); else { streng.add(z); gut = false; }
      }
      if (gut) return w;
    }
    return null;
  }
  /** Letztes Signal auf der Liste l ab Stück n - 1, an dem der Zug halten kann, ohne die Gleise und Knoten des anderen zu belegen. */
  warteplatz(l, n, ab, nurFern, gleise, knoten) {
    let a = l.reduce((q, p) => q + this.laengeVon(p), 0);
    for (let k = l.length - 1; k >= n - 1; k--) {
      a -= this.laengeVon(l[k]);
      for (const g of [...this.netz.grenzen(this.netz.kanten.get(l[k].e), l[k].r)].reverse()) {
        const halt = a + g.s; if (halt < ab || (nurFern && k === n - 1)) continue;
        const ende = halt - this.hinten - VORN - 20; if (ende < 0) return false;
        let x = 0, frei = true;
        for (const p of l) { const L = this.laengeVon(p), e = this.netz.kanten.get(p.e); if (x + L > ende && x < halt && (gleise.has(p.e) || (x > ende && knoten.has(p.r > 0 ? e.a.n : e.b.n)))) { frei = false; break; }
          if (x + L > ende && x < halt + 1) for (const c of this.netz.quer(p.e)) if (gleise.has(c.e)) { const u = x + (p.r > 0 ? c.u0 : L - c.u1), o = x + (p.r > 0 ? c.u1 : L - c.u0); if (o > halt - this.hinten - VORN - 2 && u < halt + 0.9) frei = false; }
          if (!frei) break; x += L; }
        if (frei) return true;
      }
    }
    return false;
  }
  /** Kann dieser Zug losfahren und vor der i-ten Kante des neuen Wegs warten, bis der andere durch ist? */
  kannWarten(w, i, zr, zk) {
    const l = w.start.f > 0 ? this.pfad.map(p => ({ e: p.e, r: p.r })) : [...this.pfad].reverse().map(p => ({ e: p.e, r: -p.r })), n = l.length; l.push(...w.weg.slice(0, i));
    return this.warteplatz(l, n, 0, true, zr, zk);
  }
  /** Kann dieser fahrende Zug vor der i-ten Kante seines Wegs warten, ohne dem anderen im Weg zu stehen? */
  weichtAus(i, andere) {
    const l = this.fahrt > 0 ? this.pfad.map(p => ({ e: p.e, r: p.r })) : [...this.pfad].reverse().map(p => ({ e: p.e, r: -p.r })), n = l.length; l.push(...this.weg.slice(0, i));
    const brems = this.v * this.v / 4.4 + 6, front = l.slice(0, n).reduce((a, p) => a + this.laengeVon(p), 0) - (this.fahrt > 0 ? this.gesamt - this.s - VORN : this.s - this.hinten), knoten = new Set();
    for (const e of andere.keys()) { const k = this.netz.kanten.get(e); knoten.add(k.a.n); knoten.add(k.b.n); }
    return this.warteplatz(l, n, front + brems, false, andere, knoten);
  }
  /** Wartet dieser Zug womöglich auf den anderen? */
  wartetAuf(z) {
    if (!this.weg || !z.weg) return false; if (this.warteListe?.has(z)) return true;
    if (!(z.rang < this.rang) || z.warteListe?.has(this)) return false;
    const m = z.belegtQuer(); return this.weg.some(p => m.has(p.e));
  }
  planen() {
    const B = this.sp.welt.betriebe, ziel = B[this.plan[this.idx]];
    if (!ziel || ziel.weg) { this.idx = (this.idx + 1) % this.plan.length; this.pause = 1; return; }
    if ((ziel.laenge ?? 44) < this.hinten + VORN + 4) { this.text = `Zug ist zu lang für ${ziel.ort}`; this.pause = 3; return; }
    const vorn = this.pfad.at(-1), hint = this.pfad[0], P = this.gesamt;
    const starts = [{ e: vorn.e, r: vorn.r, d: P - this.mitte, f: 1 }, { e: hint.e, r: -hint.r, d: this.mitte, f: -1 }];
    if (this.halt()?.id === ziel.id) { this.hier = this.idx; this.idx = (this.idx + 1) % this.plan.length; return; }
    const danach = this.plan[(this.idx + 1) % this.plan.length], gleise = this.sp.leitung.gleiseMit(ziel, [danach]), w = this.suchen(starts, new Set(gleise));
    this.pause = 1.5;
    if (!w) {
      const w2 = this.netz.weg(starts, new Set(gleise), () => true), h = this.halt();
      this.wunschweg = w2 && { ziel: ziel.id, stand: this.netz.stand, kanten: new Set(w2.weg.map(p => p.e).filter(e => this.netz.kanten.get(e).halt === undefined)) };
      this.text = w2 ? (this.sp.leitung.fest() ? `Zu viele Züge: kein freies Gleis in ${ziel.ort}` : gleise.every(g => this.sp.zuege.some(z => z !== this && !z.weg && z.belegt().includes(g))) ? `In ${ziel.ort} ist kein angeschlossenes Gleis frei` : `Wartet auf freie Strecke nach ${ziel.ort}`) : h && h.gleise.length > 1 && this.sp.leitung.zwischen(h.id, ziel.id) ? `Gleis ${h.gleise.indexOf(this.pfad[0].e) + 1} führt nicht nach ${ziel.ort}` : `Kein Gleis nach ${ziel.ort}`;
      if (w2 && this.wartet > 6) this.vorruecken(ziel, starts);
      return;
    }
    // Rechts fahren: Lieber kurz auf das eigene Gleis warten, als links dem Gegenverkehr im Weg zu stehen.
    if ((this.wartet ?? 0) < 25) { const voll = new Set(this.sp.zuege.flatMap(z => z !== this ? z.belegt() : [])), best = this.netz.weg(starts, new Set(gleise), e => this.netz.kanten.get(e).halt === undefined || !voll.has(e)); if (best && w.kosten > best.kosten * 1.15 + 12) { this.text = 'Wartet auf das rechte Gleis'; this.pause = 0.7; return; } }
    // Der Zug, der am längsten wartet, hat Vorrang: Neue Fahrten über seine Strecke halten sich eine Weile zurück.
    const v = (this.nachsicht ?? 0) < 60 && this.sp.leitung.vorrang(this);
    if (v && (v.wunschweg.ziel === ziel.id || w.weg.some(p => v.wunschweg.kanten.has(p.e))) && !this.belegt().some(e => v.wunschweg.kanten.has(e)) && this.halt()?.id !== v.wunschweg.ziel) { this.nachsicht = (this.nachsicht ?? 0) + 1.5; this.text = `Lässt ${v.name} vor`; return; }
    if (!this.sp.leitung.darf(this, ziel.id)) { this.text = `Lässt vor ${ziel.ort} andere Züge vor`; return; }
    if (this.abfahren(w, ziel, false)) { this.nachsicht = 0; this.wunschweg = null; this.durch = false; }
  }
  /** Nimmt die Strecke in Besitz und fährt los, sofern das Ausfahrsignal Fahrt zeigt. */
  abfahren(w, ziel, zwischen) {
    const alt = [this.fahrt, this.dir, this.weg, this.rang, this.warteListe], Z = this.sp.zuege;
    // Alte Absprachen gelten für die neue Fahrt nicht mehr, sonst übersähen sich zwei Züge.
    const frueher = Z.filter(z => z.warteListe?.delete(this));
    this.fahrt = this.dir = w.start.f; this.weg = w.weg; this.rang = this.sp.rang = (this.sp.rang ?? 0) + 1; this.warteListe = null;
    for (const z of w.gegen ?? []) (z.warteListe ??= new Set()).add(this);
    // Niemals im Kreis warten
    const sah = new Set(), kreis = z => Z.some(q => q !== z && z.wartetAuf(q) && (q === this || (!sah.has(q) && (sah.add(q), kreis(q)))));
    const f = this.fahrbefehl();
    if (f.weit < f.ausfahrt + 1 || kreis(this)) {
      for (const z of w.gegen ?? []) z.warteListe.delete(this);
      for (const z of frueher) z.warteListe.add(this);
      [this.fahrt, this.dir, this.weg, this.rang, this.warteListe] = alt; this.text = 'Wartet auf Ausfahrsignal'; this.pause = 0.6; return false;
    }
    for (const z of w.gegen ?? []) z.vorgelassen = (z.vorgelassen ?? 0) + 1;
    this.vorgelassen = 0;
    this.pause = 0; this.wartet = 0; this.ziel = ziel; this.zielKante = w.weg.at(-1)?.e; this.zwischen = zwischen;
    if (!this.durch) this.zeiten.abgefahren();
    this.text = zwischen ? `Fährt vor bis ${ziel.ort}` : `Fährt nach ${ziel.ort}`;
    return true;
  }
  /** Ist die ganze Strecke nicht frei, fährt der Zug bis zu einem freien Bahnhof unterwegs vor. */
  vorruecken(ziel, starts) {
    const h = this.halt(), B = this.sp.welt.betriebe; if (!h) return;
    for (const id of [...(this.sp.leitung.zwischen(h.id, ziel.id) ?? [])].reverse()) {
      const b = B[id]; if (id === h.id || (b.laenge ?? 44) < this.hinten + VORN + 4) continue;
      const w = this.suchen(starts, new Set(this.sp.leitung.gleiseMit(b, [ziel.id])));
      if (w && this.sp.leitung.darf(this, id, true) && this.abfahren(w, b, true)) return;
    }
  }
  /** Besetzter Abschnitt je Kante, mit Sicherheitsabstand hinter dem Zug. */
  besetzt() {
    const m = new Map(), n = this.weg ? NACHLAUF : 1, x0 = this.s - this.hinten - (this.fahrt > 0 ? n : 1), x1 = this.s + VORN + (this.fahrt < 0 ? n : 1); let a = 0;
    for (const p of this.pfad) { const L = this.laengeVon(p), u = Math.max(0, x0 - a), v = Math.min(L, x1 - a); if (v > u) m.set(p.e, p.r > 0 ? [u, v] : [L - v, L - u]); a += L; }
    return m;
  }
  /** Wie weit darf der Zug fahren? weit: bis zum nächsten Halt zeigenden Signal, ausfahrt: bis zum Ende des Bahnhofsgleises. */
  fahrbefehl(sicht = 170) {
    const vorn = this.fahrt > 0 ? this.pfad.at(-1) : { e: this.pfad[0].e, r: -this.pfad[0].r }, L0 = this.laengeVon(vorn), rest = this.fahrt > 0 ? this.gesamt - this.s - VORN : this.s - this.hinten;
    const teile = [{ e: vorn.e, r: vorn.r, a: rest - L0, L: L0 }]; let a = rest, D = 1e9;
    for (const p of this.weg ?? []) { if (a > sicht) break; const L = this.laengeVon(p); teile.push({ e: p.e, r: p.r, a, L }); a += L; }
    for (const z of this.sp.zuege) if (z !== this) {
      const B = z.bel ?? (z.bel = z.besetzt()), gegen = this.warteListe?.has(z) && z.weg, vor = gegen ? z.belegtQuer() : z.weg && z.rang < this.rang && !z.warteListe?.has(this) ? new Set(z.weg.map(p => p.e)) : null;
      const zr = vor && !gegen ? z.richtungen() : null, zk = zr && new Set(z.belegteKnoten());
      for (const [i, t] of teile.entries()) {
        const k = this.netz.kanten.get(t.e);
        if (zr && i) { // Der andere war zuerst da: vor seinem Gegenverkehr und vor Weichen warten, die er noch überquert
          if (zr.has(t.e)) { if (zr.get(t.e) !== t.r) D = Math.min(D, t.a); } else if (zk.has((t.r > 0 ? k.a : k.b).n) && !zr.has(teile[i - 1].e)) D = Math.min(D, t.a);
        }
        for (const c of this.netz.quer(t.e)) { // Kreuzung noch besetzt oder einem anderen versprochen
          const x = t.a + (t.r > 0 ? c.u0 : t.L - c.u1); if (x < -1) continue;
          const b = B.get(c.e); if ((b && b[0] < c.v1 + 0.1 && b[1] > c.v0 - 0.1) || (vor && z.ueberquert(c.e, c.v0, c.v1))) D = Math.min(D, x - 1);
        }
        if (i && B.size) { // Steht hinter der Weiche noch jemand zu dicht auf dem anderen Zweig?
          const o = t.r > 0 ? k.a : k.b, g = this.netz.knoten.get(o.n).seiten[o.s];
          if (g.length > 1) for (const q of g) { const c = q !== t.e && B.get(q); if (!c) continue; const f = this.netz.kanten.get(q), an = f.a.n === o.n && f.a.s === o.s, u = an ? c[0] : f.laenge - c[1], fort = z.weg && (z.richtungen().get(q) ?? 0) === (an ? 1 : -1); if (fort && u + NACHLAUF < this.netz.grenzzeichen(f, an ? -1 : 1)) D = Math.min(D, t.a); }
        }
        const b = B.get(t.e); if (b) { const x = t.a + (t.r > 0 ? b[0] : t.L - b[1]); if (i || x > -1) D = Math.min(D, x); } if (vor?.has(t.e) && i) D = Math.min(D, t.a); }
    }
    let weit = D < 1e9 ? -1 : 1e9, ausfahrt = -1; const frei = this.frei = [];
    this.vorSignal = null;
    for (const t of teile) for (const g of this.netz.grenzen(this.netz.kanten.get(t.e), t.r)) {
      const x = t.a + g.s; if (x < -0.6) continue;
      if (g.art === 'aus' && t === teile[0]) ausfahrt = x;
      if (D < 1e9 && x <= D - 0.4) weit = x;
      this.vorSignal ??= x; frei.push([x, t.e * 2 + (t.r > 0 ? 1 : 0), g.s]);
    }
    if (weit < 1e9) this.frei = frei.filter(q => q[0] < weit - 0.1);
    return { weit, ausfahrt };
  }
  rest() {
    const w = this.weg.reduce((a, p) => a + this.laengeVon(p), 0), z = this.netz.kanten.get(this.zielKante).laenge / 2;
    return (this.fahrt > 0 ? this.gesamt - this.mitte : this.mitte) + w - z;
  }
  /** Bahnhof, in dem der Zug steht, oder null. */
  halt() {
    for (const s of [this.mitte, this.s, this.s - this.hinten + 3]) {
      let a = 0;
      for (const p of this.pfad) { const l = this.laengeVon(p); if (s >= a && s <= a + l) { const h = this.netz.kanten.get(p.e).halt; if (h !== undefined) return this.sp.welt.betriebe[h]; } a += l; }
    }
    return null;
  }
  hindernis(fahrt) {
    const o = this.bei(fahrt > 0 ? this.s : this.s - this.hinten + 3), tx = o.tx * fahrt, tz = o.tz * fahrt;
    // Nur Züge auf dem eigenen Fahrweg zählen, nicht die auf dem Nachbargleis.
    const eigen = this.belegtQuer();
    let l = fahrt > 0 ? this.pfad.at(-1) : { e: this.pfad[0].e, r: -this.pfad[0].r };
    for (let i = 0, weit = 0; !this.auto && i < 6 && weit < 50; i++) { l = this.netz.folge(l.e, l.r); if (!l) break; eigen.add(l.e); for (const c of this.netz.quer(l.e)) eigen.add(c.e); weit += this.laengeVon(l); }
    for (const z of this.sp.zuege) if (z !== this && z.pfad.some(p => eigen.has(p.e))) for (const n of z.netze) {
      const dx = n.position.x - o.x, dz = n.position.z - o.z, a = dx * tx + dz * tz;
      if (a > 0 && a < 8 + this.v * this.v / 6 && Math.abs(dz * tx - dx * tz) < 2.4 && Math.abs(n.position.y - o.y) < 3) return a - 6.6;
    }
    return 1e9;
  }

  tick(dt) {
    let soll = 0, bremse = 3.4;
    const kraft = this.lok.zug * (1 - this.wagen.length * 0.09);
    if (this.auto) {
      if (!this.weg) {
        // Erst wenn alles aus- und eingeladen ist, geht es weiter.
        const h = this.v === 0 ? this.halt() : null, laedt = h && !this.durch ? this.umladen(dt, h) : false;
        if (h && laedt) this.text = laedt === 'aus' ? `Entlädt in ${h.ort}` : `Lädt in ${h.ort}`;
        this.pause -= dt; this.standzeit = (this.standzeit ?? 0) + dt;
        // Fahrplan: Mindesthaltezeit, Regel und Abfahrtszeit müssen erfüllt sein.
        const warum = !laedt && h && !this.durch ? this.zeiten.bleibt(h) : ''; if (warum) this.text = warum;
        this.wartet = laedt || warum ? 0 : (this.wartet ?? 0) + dt;
        if (!laedt && !warum && this.pause <= 0) { if (this.plan.length > 1) this.planen(); else this.text = 'Fahrplan braucht zwei Halte'; }
      }
      if (this.weg) {
        const r = this.rest();
        soll = Math.min(this.lok.tempo, Math.sqrt(Math.max(0, 2 * 2.2 * r)) + 0.12) * this.fahrt;
        if (r < 0.2) { this.v = 0; soll = 0; this.weg = null; if (this.zwischen) { this.pause = 1; this.durch = true; this.text = `Wartet in ${this.ziel.ort}`; } else { this.pause = 1; this.standzeit = 0; this.text = `Halt in ${this.ziel.ort}`; if (this.plan[this.idx] === this.ziel.id) { this.hier = this.idx; this.zeiten.angekommen(); this.idx = (this.idx + 1) % this.plan.length; } else this.hier = -1; } this.zwischen = false; this.kuerzen(); }
        else {
          const f = this.fahrbefehl(), d = f.weit - 0.3;
          if (d < r + 60) soll = Math.min(Math.abs(soll), d < 0.35 ? 0 : Math.sqrt(2 * 2.2 * d) + 0.05) * this.fahrt;
          if (this.v === 0 && !soll) this.text = 'Hält vor Signal'; else if (this.text === 'Hält vor Signal') this.text = `Fährt nach ${this.ziel.ort}`;
        }
      }
    } else {
      soll = this.regler * this.lok.tempo * this.dir;
      const h = Math.abs(this.v) < 0.05 && this.regler < 0.02 && this.halt(); if (h) this.umladen(dt, h);
    }
    const f = Math.sign(this.v || soll) || 1, frei = this.hindernis(f);
    if (frei < 1e9) {
      const max = Math.sqrt(Math.max(0, 2 * 3 * frei));
      if (Math.abs(soll) > max) soll = max * f;
      if (Math.abs(this.v) > max) this.v = max * f;
    }
    const vor = this.v, steigung = this.v ? (this.bei(this.s).y - this.bei(this.s - 4).y) / 4 * Math.sign(this.v) : 0;
    if (Math.abs(this.v) < Math.abs(soll) && this.v * soll >= 0) this.v += Math.sign(soll) * Math.min(Math.abs(soll - this.v), kraft * (1 - klemme(steigung * 6, -0.4, 0.5)) * dt);
    else this.v += klemme(soll - this.v, -bremse * dt, bremse * dt);
    if (this.v && !this.ruecken(this.v * dt)) { this.v = 0; this.regler = 0; if (!this.auto) this.sp.melden('Gleisende', 'ende' + this.id); else { this.weg = null; this.pause = 2; } }
    // Last der Maschine: bestimmt Rauch und Auspuffschlag.
    const l = Math.abs(this.v) > 0.05 ? klemme(0.22 + Math.max(0, Math.abs(this.v) - Math.abs(vor)) / dt / this.lok.zug * 0.9 + steigung * 7 + this.wagen.length * 0.03, 0.05, 1) : 0;
    this.last += (l - this.last) * Math.min(1, dt * 1.5);
    this.stellen(dt);
  }

  // ---------- Laden ----------
  /** Nächster Handgriff am Bahnsteig: { art: 'aus' oder 'ein', tun }, sonst null. */
  handgriff(b) {
    const m = this.sp.markt, B = this.sp.welt.betriebe, regel = this.auto && this.plan[this.hier] === b.id ? this.zeiten.regel(this.hier).r : 'sofort', andere = this.auto ? this.plan.filter(id => id !== b.id).map(id => B[id]).filter(Boolean) : [];
    for (const w of this.wagen) {
      if (!w.menge || w.ab === b.id) continue;
      const weg = tun => ({ art: 'aus', tun: () => { w.menge--; tun(w.gut); if (!w.menge) { w.gut = null; w.von = null; w.ab = null; } } }), q = m.kaeufer(b, w.gut, w.von);
      if (q) return weg(gut => { const v = B[w.von] ?? b, preis = m.preis(q, gut) * Math.hypot(b.x - v.x, b.z - v.z) / 100; m.verkauft(q, gut); this.sp.liefern(this, b, q, gut, preis); });
      // Ins Lagerhaus nur, wenn unterwegs niemand die Ware kauft.
      if (b.lagerhaus && m.lagerSumme(b) < 400 && !andere.some(o => m.kaeufer(o, w.gut, w.von))) return weg(gut => m.einlagern(b, gut, w.von));
    }
    if (regel === 'leer') return null;
    for (const w of this.wagen) {
      if (w.menge >= WAGEN[w.art].platz || (w.menge && w.ab !== b.id)) continue;
      for (const gut of WAGEN[w.art].gut) {
        if (w.menge && w.gut !== gut) continue;
        const v = m.vorrat(b, gut, (von, lager) => (!w.menge || w.von === von) && (!this.auto || andere.some(o => m.kaeufer(o, gut, von) || (!lager && o.lagerhaus && m.lagerSumme(o) < 380))));
        if (v) return { art: 'ein', tun: () => { v.nimm(); w.gut = gut; w.von = v.von; w.ab = b.id; w.menge++; } };
      }
    }
    return null;
  }
  /** Gibt es hier Ware, auf die noch Platz im Zug wartet, auch wenn der Vorrat gerade leer ist? */
  nochPlatz(b) {
    const m = this.sp.markt, B = this.sp.welt.betriebe, gibt = m.gibt(b), andere = this.plan.filter(id => id !== b.id).map(id => B[id]).filter(Boolean);
    return this.wagen.some(w => w.menge < WAGEN[w.art].platz && (!w.menge || w.ab === b.id) && WAGEN[w.art].gut.some(g => (!w.menge || w.gut === g) && gibt.includes(g) && andere.some(o => o.lagerhaus || m.quellen(b).some(q => m.kaeufer(o, g, q.id)))));
  }
  /** Lädt Stück für Stück um; liefert, was gerade geschieht, oder false, wenn nichts mehr zu tun ist. */
  umladen(dt, b) {
    const h = this.handgriff(b);
    if (!h) { this.ladeUhr = 0; return false; }
    this.ladeUhr = (this.ladeUhr ?? 0) + dt;
    if (this.ladeUhr < 0.16) return h.art;
    this.ladeUhr = 0; h.tun();
    return h.art;
  }

  // ---------- Darstellung ----------
  stellen(dt) {
    const weit = this.v * dt;
    this.winkel -= weit / 0.46; this.weit += Math.abs(weit);
    this.netze.forEach((n, i) => {
      const c = i ? this.s - VORN - TEILUNG * (i - 1) - 0.5 - 2.8 : this.s, a = this.bei(c + 1.6), b = this.bei(c - 1.6);
      const dx = a.x - b.x, dz = a.z - b.z;
      n.position.set((a.x + b.x) / 2, (a.y + b.y) / 2 + 0.03, (a.z + b.z) / 2);
      n.rotation.set(0, -Math.atan2(dz, dx), Math.atan2(a.y - b.y, Math.hypot(dx, dz)), 'YZX');
    });
    this.bel = this.besetzt();
  }
  /** Punkt an der Lok in Weltkoordinaten. */
  anLok(v) { return v.clone().applyQuaternion(this.netze[0].quaternion).add(this.netze[0].position); }
  naechsteWeiche() {
    let l = this.dir > 0 ? this.pfad.at(-1) : { e: this.pfad[0].e, r: -this.pfad[0].r };
    for (let i = 0; i < 40; i++) {
      const f = this.netz.folge(l.e, l.r);
      if (!f) return null;
      if (f.knoten.seiten[f.seite].length === 2) return f;
      l = f;
    }
    return null;
  }
}

/** Zugleitung: verhindert, dass sich Züge in vollen Bahnhöfen gegenseitig festsetzen. */
export class Leitung {
  constructor(spiel) { this.sp = spiel; this.stand = -1; this.ueber = new Map(); }
  /** Streckenlänge zwischen zwei Bahnhöfen in Einheiten. */
  laenge(a, b) { this.zwischen(a, b); return this.weiten?.get(a * 10000 + b) ?? 0; }
  /** Eingleisige Abschnitte zwischen den Bahnhöfen eines Wegs, mit Anteilen der Fahrzeit und Fahrtrichtung. */
  abschnitte(a, b) {
    this.zwischen(a, b); const n = this.sp.netz, B = this.sp.welt.betriebe, k = 'x' + (a * 10000 + b); if (this.ueber.has(k)) return this.ueber.get(k);
    const seiten = g => g.flatMap(e => [{ e, r: 1, d: 0 }, { e, r: -1, d: 0 }]), w = n.weg(seiten(B[a].gleise), new Set(B[b].gleise), () => true), l = [];
    if (w) {
      let s = 0, c = null; const G = w.weg.reduce((q, p) => q + n.kanten.get(p.e).laenge, 0) || 1;
      for (const p of w.weg) { const e = n.kanten.get(p.e); const an = n.knoten.get((p.r > 0 ? e.a : e.b).n); if (c && an.seiten.some(q => q.length > 1)) { c.bis = s / G; l.push(c); c = null; } if (!e.fest) { c ??= { von: s / G, kanten: [], r: p.r }; c.kanten.push(p); } else if (c) { c.bis = s / G; l.push(c); c = null; } s += e.laenge; }
      if (c) { c.bis = 1; l.push(c); }
      for (const q of l) { const m = q.kanten.reduce((x, p) => p.e < x.e ? p : x); q.key = m.e; q.r = m.r; const zu = new Set(q.kanten.map(p => p.e)), um = n.weg(seiten(B[a].gleise), new Set(B[b].gleise), e => !zu.has(e)); q.zwei = !!um && um.laenge < w.laenge * 1.3; }
    }
    const aus = l.filter(q => !q.zwei); this.ueber.set(k, aus); return aus;
  }
  /** Gleise eines Bahnhofs, von denen aus man alle genannten Bahnhöfe erreicht; sonst alle. */
  gleiseMit(b, ziele) {
    this.zwischen(b.id, b.id); const B = this.sp.welt.betriebe, n = this.sp.netz, k = 'g' + b.id + '/' + ziele.join(); if (this.ueber.has(k)) return this.ueber.get(k);
    const l = b.gleise.filter(g => ziele.every(z => z === b.id || !B[z] || B[z].weg || n.weg([{ e: g, r: 1, d: 0 }, { e: g, r: -1, d: 0 }], new Set(B[z].gleise), () => true)));
    this.ueber.set(k, l.length ? l : b.gleise); return this.ueber.get(k);
  }
  /** Bahnhöfe, durch die der Weg von a nach b führt; null, wenn es keinen Weg gibt. */
  zwischen(a, b) {
    const n = this.sp.netz, B = this.sp.welt.betriebe, k = a * 10000 + b;
    if (this.stand !== n.stand || this.netz !== n) { this.ueber.clear(); this.weiten = new Map(); this.stand = n.stand; this.netz = n; } // auch nach dem Laden einer anderen Welt
    if (!this.ueber.has(k)) {
      const w = n.weg(B[a].gleise.flatMap(e => [{ e, r: 1, d: 0 }, { e, r: -1, d: 0 }]), new Set(B[b].gleise), () => true);
      this.weiten.set(k, w?.laenge ?? 0);
      this.ueber.set(k, w && w.weg.slice(0, -1).map(p => n.kanten.get(p.e).halt).filter(h => h !== undefined && h !== a));
    }
    return this.ueber.get(k);
  }
  /** Wie viele Züge können von diesem Stand aus irgendwann noch einmal fahren? Spielt die Fahrten in Gedanken durch. */
  beweglich(ort, idx, plaene) {
    const n = plaene.length, B = this.sp.welt.betriebe, alle = plaene.reduce((a, p, i) => p ? a | (1 << i) : a, 0), sah = new Set(); let da = 0, schritte = 0;
    const voll = h => { let a = 0; for (const o of ort) if (o === h) a++; return a >= this.nutzbar(B[h]); };
    const suche = () => {
      const k = ort.join() + '|' + idx.join(); if (sah.has(k) || schritte++ > 2500) return; sah.add(k);
      // Züge, die noch nie dran waren, zuerst
      for (const neu of [true, false]) for (let i = 0; i < n; i++) {
        if (!plaene[i] || !(da & (1 << i)) !== neu) continue;
        const L = plaene[i].length, von = ort[i], alt = idx[i]; let j = alt % L; if (plaene[i][j] === von) j = (j + 1) % L;
        const nach = plaene[i][j]; if (nach === von || B[nach].weg) continue;
        const u = von === null ? [] : this.zwischen(von, nach); if (!u) continue;
        let bis = von; for (const h of u) { if (h === von) continue; if (voll(h)) break; bis = h; }
        const frei = bis === (u.filter(h => h !== von).at(-1) ?? von) && !voll(nach);
        if (frei) { da |= 1 << i; if (da === alle) return; ort[i] = nach; idx[i] = (j + 1) % L; suche(); }
        else if (bis !== von) { ort[i] = bis; idx[i] = j; suche(); }
        ort[i] = von; idx[i] = alt;
        if (da === alle) return;
      }
    };
    suche();
    let zahl = 0; for (let i = 0; i < n; i++) if (da & (1 << i)) zahl++;
    return zahl;
  }
  /** Zahl der Bahnhofsgleise mit Anschluss. */
  nutzbar(b) { const n = this.sp.netz; this.zwischen(b.id, b.id); const k = 'n' + b.id; if (!this.ueber.has(k)) this.ueber.set(k, Math.max(1, (b.gleise ?? []).filter(g => { const e = n.kanten.get(g); return n.knoten.get(e.a.n).seiten[1 - e.a.s].length || n.knoten.get(e.b.n).seiten[1 - e.b.s].length; }).length)); return this.ueber.get(k); }
  lage() {
    const Z = this.sp.zuege.slice(0, 20), ort = Z.map(z => z.weg ? z.ziel.id : z.halt()?.id ?? null), idx = Z.map(z => z.weg && !z.zwischen ? (z.idx + 1) % z.plan.length : z.idx);
    return { Z, ort, idx, plaene: Z.map(z => z.auto && z.plan.length > 1 ? z.plan : null) };
  }
  /** Kann gar kein Zug mehr fahren? */
  fest() { const l = this.lage(); return !l.Z.some(z => z.weg) && this.beweglich(l.ort, l.idx, l.plaene) === 0; }
  /** Der am längsten wartende Zug, wenn er deutlich länger wartet als der fragende. */
  vorrang(zug) {
    let best = null; for (const z of this.sp.zuege) if (z !== zug && z.auto && !z.weg && z.wunschweg?.stand === z.netz.stand && (z.wartet ?? 0) > Math.max(25, (zug.wartet ?? 0) + 15) && (!best || z.wartet > best.wartet)) best = z;
    return best;
  }
  /** Bliebe mit einem weiteren Zug dieses Plans in diesem Bahnhof noch alles in Bewegung? */
  passtNoch(plan, ort_) { const l = this.lage(), n = this.beweglich([...l.ort], [...l.idx], l.plaene), i = plan.indexOf(ort_); return this.beweglich([...l.ort, ort_], [...l.idx, (i + 1) % plan.length], [...l.plaene, plan]) > n; }
  darf(zug, nach, zwischen = false) {
    const { Z, ort, idx, plaene } = this.lage(), i = Z.indexOf(zug);
    if (i < 0) return true;
    const vorher = this.beweglich([...ort], idx, plaene);
    ort[i] = nach; if (!zwischen) idx[i] = (idx[i] + 1) % zug.plan.length;
    return this.beweglich(ort, idx, plaene) >= vorher;
  }
}
