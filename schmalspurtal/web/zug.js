// Züge: Fahrzeuge, Bewegung auf dem Netz, Fahrplan.
import * as THREE from 'three';
import { klemme } from './form.js';
import { ort } from './gleis.js';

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
    Object.assign(this, { id: d.id, name: d.name, art: d.art, farbe: d.farbe, wagen: d.wagen.map(w => ({ art: w.art, gut: w.gut ?? null, menge: w.menge ?? 0, von: w.von ?? null, ab: w.ab ?? w.von ?? null })), pfad: d.pfad, s: d.s, v: 0, regler: 0, dir: d.dir ?? 1, auto: !!d.auto, plan: d.plan ?? [], idx: d.idx ?? 0, durch: !!d.durch, weg: null, fahrt: 1, pause: 0, text: '', verdient: d.verdient ?? 0 });
    this.lok = LOKS[this.art];
    this.hinten = VORN + this.wagen.length * TEILUNG;
    // Nur die Lagen der Fahrzeuge; gezeichnet werden alle Züge gemeinsam von der Flotte.
    this.netze = [this.art, ...this.wagen].map(() => new THREE.Object3D());
    this.schlot = this.art === 'dampf' ? new THREE.Vector3(2.45, 3.62, 0) : new THREE.Vector3(1.95, 2.85, 0.28);
    this.winkel = this.id * 1.3; this.dampf = 0; this.weit = 0; this.last = 0; this.stand = 0;
    this.stellen(0);
  }
  static neu(spiel, art, wagen, kante) {
    const e = spiel.netz.kanten.get(kante), h = VORN + wagen.length * TEILUNG, nr = spiel.zugNr++;
    return new Zug(spiel, { id: nr, name: `Zug ${nr}`, art, farbe: nr - 1, wagen: wagen.map(a => ({ art: a })), pfad: [{ e: kante, r: 1 }], s: e.laenge / 2 + (h - VORN) / 2 });
  }
  sichern() {
    const { id, name, art, farbe, pfad, s, dir, auto, plan, idx, verdient, durch } = this;
    return { id, name, art, farbe, pfad, s, dir, auto, plan, idx, verdient, ...(durch ? { durch } : {}), wagen: this.wagen };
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
  }
  /** Kanten, die dieser Zug besetzt oder für seinen Weg reserviert hat. */
  belegt() { return [...this.pfad, ...(this.weg ?? [])].map(p => p.e); }
  /** Knoten, über die der Zug gerade fährt oder noch fahren wird (Weichen kreuzen sich sonst). */
  belegteKnoten() {
    const l = this.fahrt < 0 && this.weg ? [...[...this.pfad].reverse().map(p => ({ e: p.e, r: -p.r })), ...this.weg] : [...this.pfad, ...(this.weg ?? [])];
    return l.slice(1).map(p => { const e = this.netz.kanten.get(p.e); return p.r > 0 ? e.a.n : e.b.n; });
  }

  planen() {
    const B = this.sp.welt.betriebe, ziel = B[this.plan[this.idx]];
    if (!ziel || ziel.weg) { this.idx = (this.idx + 1) % this.plan.length; this.pause = 1; return; }
    if ((ziel.laenge ?? 44) < this.hinten + VORN + 4) { this.text = `Zug ist zu lang für ${ziel.ort}`; this.pause = 3; return; }
    const fremd = new Set(this.sp.zuege.filter(z => z !== this).flatMap(z => z.belegt()));
    const vorn = this.pfad.at(-1), hint = this.pfad[0], P = this.gesamt;
    const starts = [{ e: vorn.e, r: vorn.r, d: P - this.mitte, f: 1 }, { e: hint.e, r: -hint.r, d: this.mitte, f: -1 }];
    if (this.halt()?.id === ziel.id) { this.idx = (this.idx + 1) % this.plan.length; return; }
    const kreuz = new Set(this.sp.zuege.filter(z => z !== this).flatMap(z => z.belegteKnoten()));
    const w = this.netz.weg(starts, new Set(ziel.gleise), id => !fremd.has(id), n => !kreuz.has(n));
    this.pause = 1.5;
    if (!w) { const w2 = this.netz.weg(starts, new Set(ziel.gleise), () => true); this.wunschweg = w2 && { ziel: ziel.id, stand: this.netz.stand, kanten: new Set(w2.weg.map(p => p.e).filter(e => this.netz.kanten.get(e).halt === undefined)) }; this.text = w2 ? (this.sp.leitung.fest() ? `Zu viele Züge: kein freies Gleis in ${ziel.ort}` : `Wartet auf freie Strecke nach ${ziel.ort}`) : `Kein Gleis nach ${ziel.ort}`; if (w2 && this.wartet > 6) this.vorruecken(ziel, starts, fremd, kreuz); return; }
    // Der Zug, der am längsten wartet, hat Vorrang: Neue Fahrten über seine Strecke halten sich eine Weile zurück.
    const v = (this.nachsicht ?? 0) < 60 && this.sp.leitung.vorrang(this);
    if (v && (v.wunschweg.ziel === ziel.id || w.weg.some(p => v.wunschweg.kanten.has(p.e))) && !this.belegt().some(e => v.wunschweg.kanten.has(e)) && this.halt()?.id !== v.wunschweg.ziel) { this.nachsicht = (this.nachsicht ?? 0) + 1.5; this.text = `Lässt ${v.name} vor`; return; }
    if (!this.sp.leitung.darf(this, ziel.id)) { this.text = `Lässt vor ${ziel.ort} andere Züge vor`; return; }
    this.pause = 0; this.wartet = 0; this.nachsicht = 0; this.wunschweg = null; this.zwischen = this.durch = false;
    this.fahrt = w.start.f; this.dir = w.start.f; this.weg = w.weg; this.ziel = ziel; this.zielKante = w.weg.at(-1)?.e; this.text = `Fährt nach ${ziel.ort}`;
  }
  /** Ist die ganze Strecke nicht frei, fährt der Zug bis zu einem freien Bahnhof unterwegs vor. */
  vorruecken(ziel, starts, fremd, kreuz) {
    const h = this.halt(), B = this.sp.welt.betriebe; if (!h) return;
    for (const id of [...(this.sp.leitung.zwischen(h.id, ziel.id) ?? [])].reverse()) {
      const b = B[id]; if (id === h.id || (b.laenge ?? 44) < this.hinten + VORN + 4) continue;
      const w = this.netz.weg(starts, new Set(b.gleise), e => !fremd.has(e), n => !kreuz.has(n));
      if (!w || !this.sp.leitung.darf(this, id, true)) continue;
      this.pause = 0; this.fahrt = this.dir = w.start.f; this.weg = w.weg; this.ziel = b; this.zielKante = w.weg.at(-1)?.e; this.zwischen = true; this.text = `Fährt vor bis ${b.ort}`; return;
    }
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
    const eigen = new Set(this.belegt());
    let l = fahrt > 0 ? this.pfad.at(-1) : { e: this.pfad[0].e, r: -this.pfad[0].r };
    for (let i = 0, weit = 0; !this.auto && i < 6 && weit < 50; i++) { l = this.netz.folge(l.e, l.r); if (!l) break; eigen.add(l.e); weit += this.laengeVon(l); }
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
        this.pause -= dt; this.wartet = laedt ? 0 : (this.wartet ?? 0) + dt;
        if (!laedt && this.pause <= 0) { if (this.plan.length > 1) this.planen(); else this.text = 'Fahrplan braucht zwei Halte'; }
      }
      if (this.weg) {
        const r = this.rest();
        soll = Math.min(this.lok.tempo, Math.sqrt(Math.max(0, 2 * 2.2 * r)) + 0.12) * this.fahrt;
        if (r < 0.2) { this.v = 0; soll = 0; this.weg = null; if (this.zwischen) { this.pause = 1; this.durch = true; this.text = `Wartet in ${this.ziel.ort}`; } else { this.pause = 3; this.text = `Halt in ${this.ziel.ort}`; this.idx = (this.idx + 1) % this.plan.length; } this.zwischen = false; this.kuerzen(); }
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
    const m = this.sp.markt, B = this.sp.welt.betriebe, andere = this.auto ? this.plan.filter(id => id !== b.id).map(id => B[id]).filter(Boolean) : [];
    for (const w of this.wagen) {
      if (!w.menge || w.ab === b.id) continue;
      const weg = tun => ({ art: 'aus', tun: () => { w.menge--; tun(w.gut); if (!w.menge) { w.gut = null; w.von = null; w.ab = null; } } }), q = m.kaeufer(b, w.gut, w.von);
      if (q) return weg(gut => { const v = B[w.von] ?? b, preis = m.preis(q, gut) * Math.hypot(b.x - v.x, b.z - v.z) / 100; m.verkauft(q, gut); this.sp.liefern(this, b, q, gut, preis); });
      // Ins Lagerhaus nur, wenn unterwegs niemand die Ware kauft.
      if (b.lagerhaus && m.lagerSumme(b) < 400 && !andere.some(o => m.kaeufer(o, w.gut, w.von))) return weg(gut => m.einlagern(b, gut, w.von));
    }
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
  /** Bahnhöfe, durch die der Weg von a nach b führt; null, wenn es keinen Weg gibt. */
  zwischen(a, b) {
    const n = this.sp.netz, B = this.sp.welt.betriebe, k = a * 10000 + b;
    if (this.stand !== n.stand) { this.ueber.clear(); this.stand = n.stand; }
    if (!this.ueber.has(k)) {
      const w = n.weg(B[a].gleise.flatMap(e => [{ e, r: 1, d: 0 }, { e, r: -1, d: 0 }]), new Set(B[b].gleise), () => true);
      this.ueber.set(k, w && w.weg.slice(0, -1).map(p => n.kanten.get(p.e).halt).filter(h => h !== undefined && h !== a));
    }
    return this.ueber.get(k);
  }
  /** Wie viele Züge können von diesem Stand aus irgendwann noch einmal fahren? Spielt die Fahrten in Gedanken durch. */
  beweglich(ort, idx, plaene) {
    const n = plaene.length, B = this.sp.welt.betriebe, alle = plaene.reduce((a, p, i) => p ? a | (1 << i) : a, 0), sah = new Set(); let da = 0, schritte = 0;
    const voll = h => { let a = 0; for (const o of ort) if (o === h) a++; return a >= (B[h].gleise?.length ?? 2); };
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
  darf(zug, nach, zwischen = false) {
    const { Z, ort, idx, plaene } = this.lage(), i = Z.indexOf(zug);
    if (i < 0) return true;
    const vorher = this.beweglich([...ort], idx, plaene);
    ort[i] = nach; if (!zwischen) idx[i] = (idx[i] + 1) % zug.plan.length;
    return this.beweglich(ort, idx, plaene) >= vorher;
  }
}
