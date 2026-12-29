// Züge: Fahrzeuge, Bewegung auf dem Netz, Fahrplan.
import * as THREE from 'three';
import { Form, klemme, stoff } from './form.js';
import { ort } from './gleis.js';
import { GUETER, BETRIEBE } from './welt.js';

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
const FARBEN = ['#1f5f3b', '#8e2420', '#1f4e8c', '#5b3a7a', '#a8641c', '#2b2f36'];
const RAD = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });

function rad(r, speichen, farbe) {
  const f = new Form();
  for (const v of [-0.6, 0.6]) {
    f.koerper(new THREE.TorusGeometry(r * 0.86, r * 0.14, 5, 16), 0, 0, v, '#8a9098');
    for (let i = 0; i < speichen; i++) f.koerper(new THREE.BoxGeometry(r * 1.7, 0.09, 0.09), 0, 0, v, farbe, 0, 0, i * Math.PI / speichen);
    f.rohr(0, 0, v, 0.13, 0.2, farbe, 'z', 0.13, 8);
  }
  f.rohr(0, 0, 0, 0.07, 1.2, '#444', 'z', 0.07, 6);
  const m = new THREE.Mesh(f.geometrie(), RAD);
  m.castShadow = true;
  return m;
}

function lokBauen(art, farbe) {
  const g = new THREE.Group(), f = new Form(), dreh = [];
  if (art === 'dampf') {
    const rot = '#b3261e';
    f.box(0, 0.62, 0, 6, 0.28, 1.5, rot).box(3.05, 0.62, 0, 0.16, 0.55, 2, rot).box(-3.05, 0.62, 0, 0.16, 0.55, 2, rot);
    f.rohr(0.95, 1.95, 0, 0.66, 3.5, '#23272c', 'x', 0.66, 14).rohr(2.78, 1.95, 0, 0.7, 0.22, '#343a41', 'x', 0.62, 14);
    f.rohr(0.1, 1.95, 0, 0.685, 0.1, '#c9a24a', 'x', 0.685, 14).rohr(1.6, 1.95, 0, 0.685, 0.1, '#c9a24a', 'x', 0.685, 14);
    f.rohr(2.3, 3, 0, 0.2, 1, '#23272c', 'y', 0.27, 10).rohr(2.3, 3.5, 0, 0.32, 0.14, '#c9a24a', 'y', 0.32, 10);
    f.rohr(1.15, 2.72, 0, 0.3, 0.6, '#c9a24a', 'y', 0.24, 10).rohr(0.3, 2.7, 0, 0.26, 0.5, '#23272c', 'y', 0.22, 10);
    for (const s of [-1, 1]) {
      f.box(0.75, 0.95, s * 0.86, 2.9, 0.95, 0.42, farbe).box(0.75, 1.9, s * 0.86, 2.95, 0.06, 0.46, '#c9a24a');
      f.rohr(2.35, 0.72, s * 0.92, 0.25, 0.9, '#2d3238', 'x', 0.25, 8);
      for (const x of [3.16, -3.16]) f.rohr(x, 0.95, s * 0.6, 0.13, 0.14, '#33383f', 'x', 0.18, 8);
      f.rohr(3.0, 1.5, s * 0.55, 0.14, 0.16, '#fff3c4', 'x', 0.14, 8);
    }
    f.rohr(2.98, 2.72, 0, 0.16, 0.18, '#fff3c4', 'x', 0.16, 8);
    // Führerhaus
    f.box(-1.75, 0.9, 0, 1.9, 1.05, 1.95, farbe).box(-0.86, 1.95, 0, 0.1, 1.05, 1.95, farbe).box(-2.65, 1.95, 0, 0.1, 1.05, 1.95, farbe);
    for (const s of [-1, 1]) f.box(-0.95, 1.95, s * 0.93, 0.25, 1.05, 0.1, farbe).box(-2.55, 1.95, s * 0.93, 0.25, 1.05, 0.1, farbe).box(-0.79, 2.15, s * 0.58, 0.06, 0.55, 0.42, '#a9c7d4');
    f.box(-1.75, 3, 0, 2.4, 0.12, 2.25, '#2b3036').box(-1.75, 3.12, 0, 2.1, 0.1, 1.4, '#2b3036').box(-2.85, 0.9, 0, 0.35, 0.9, 1.7, '#1d2024');
    for (const x of [-1.35, 0, 1.35]) { const r = rad(0.46, 5, rot); r.position.set(x, 0.49, 0); g.add(r); dreh.push(r); }
    const st = new Form();
    for (const s of [-1, 1]) st.box(0, -0.05, s * 0.79, 2.95, 0.12, 0.07, '#c3c9cf');
    g.userData.stange = st.netz(false); g.add(g.userData.stange);
    g.userData.schlot = new THREE.Vector3(2.3, 3.6, 0);
  } else {
    f.box(0, 0.55, 0, 6, 0.4, 1.9, '#33383f').box(3.05, 0.55, 0, 0.16, 0.6, 2, '#e8b21c').box(-3.05, 0.55, 0, 0.16, 0.6, 2, '#e8b21c');
    f.box(1.15, 0.95, 0, 3.4, 1.35, 1.35, farbe).box(1.15, 2.3, 0, 3.2, 0.14, 1.15, farbe).box(1.15, 1.55, 0, 3.45, 0.16, 1.4, '#f2ead2');
    f.box(2.88, 1.05, 0, 0.08, 0.95, 0.95, '#22262b').rohr(1.9, 2.75, 0.3, 0.1, 0.7, '#22262b', 'y', 0.1, 8);
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) f.box(0.3 + i * 0.55, 1.08, s * 0.69, 0.4, 0.4, 0.04, '#22262b');
    f.box(-1.65, 0.95, 0, 2.2, 0.95, 1.95, farbe).box(-1.65, 1.55, 0, 2.23, 0.16, 1.98, '#f2ead2');
    for (const x of [-2.65, -0.65]) for (const s of [-1, 1]) f.box(x, 1.9, s * 0.88, 0.2, 0.95, 0.2, farbe);
    f.box(-1.65, 1.95, 0, 1.95, 0.8, 1.75, '#9dc0cf').box(-1.65, 2.82, 0, 2.5, 0.14, 2.2, '#f2ead2');
    for (const s of [-1, 1]) f.rohr(3.12, 1.15, s * 0.65, 0.14, 0.12, '#fff3c4', 'x', 0.14, 8);
    for (const x of [-1.5, 0, 1.5]) { const r = rad(0.44, 4, '#4a5058'); r.position.set(x, 0.47, 0); g.add(r); dreh.push(r); }
    g.userData.schlot = new THREE.Vector3(1.9, 3.1, 0.3);
  }
  g.add(f.netz());
  g.userData.dreh = dreh;
  return g;
}

function wagenBauen(art, farbe) {
  const g = new THREE.Group(), f = new Form();
  f.box(0, 0.62, 0, 5.4, 0.26, 1.5, '#3a3f46').box(2.75, 0.68, 0, 0.3, 0.16, 0.3, '#22262b').box(-2.75, 0.68, 0, 0.3, 0.16, 0.3, '#22262b');
  if (art === 'personen') {
    f.box(0, 0.88, 0, 4.4, 0.95, 1.9, farbe).box(0, 1.83, 0, 4.4, 0.1, 1.94, '#f2ead2');
    for (let i = 0; i <= 5; i++) for (const s of [-1, 1]) f.box(-2.1 + i * 0.84, 1.93, s * 0.9, 0.18, 0.75, 0.1, '#f2ead2');
    f.box(0, 1.93, 0, 4.3, 0.72, 1.66, '#6f96a6').box(0, 2.66, 0, 5.5, 0.12, 2.1, '#5a6068').box(0, 2.78, 0, 5.1, 0.12, 1.4, '#6a7078');
    f.box(0, 0.88, 0, 5.4, 0.08, 1.8, '#6d5038');
    for (const x of [-2.62, 2.62]) f.box(x, 0.96, 0, 0.06, 0.9, 1.7, '#22262b');
  } else if (art === 'rungen') {
    f.box(0, 0.88, 0, 5.4, 0.12, 1.9, '#8a6845');
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) f.box(-2.3 + i * 1.53, 0.9, s * 0.9, 0.1, 1.25, 0.1, '#3a3f46');
  } else {
    const c = '#5f6b76';
    for (const s of [-1, 1]) f.koerper(new THREE.BoxGeometry(4.6, 1.15, 0.1), 0, 1.5, s * 0.82, c, s * 0.28);
    for (const x of [-2.3, 2.3]) f.box(x, 0.95, 0, 0.1, 1.1, 1.65, c);
    f.box(0, 0.9, 0, 4.6, 0.12, 1.2, c);
  }
  g.add(f.netz());
  g.userData.dreh = [];
  for (const x of [-1.6, 1.6]) { const r = rad(0.36, 3, '#3a3f46'); r.position.set(x, 0.39, 0); g.add(r); g.userData.dreh.push(r); }
  return g;
}
function ladungBauen(gut) {
  const f = new Form();
  if (gut === 'holz') { for (let l = 0; l < 2; l++) for (let i = 0; i < 3 - l; i++) f.rohr(0, 1.25 + l * 0.5, -0.56 + i * 0.56 + l * 0.28, 0.27, 5, i % 2 ? '#9a6a3e' : '#ab7c4c', 'x', 0.25, 8); }
  else if (gut === 'bretter') for (let l = 0; l < 4; l++) f.box(0, 1.02 + l * 0.24, 0, 4.8, 0.18, 1.5, l % 2 ? '#e5b873' : '#d3a25c');
  else if (gut === 'stein' || gut === 'kohle') {
    const c = gut === 'stein' ? ['#b9b6ad', '#a7a49b', '#c6c3b9'] : ['#2b2e33', '#3a3e44', '#23262a'];
    for (let i = 0; i < 9; i++) f.koerper(new THREE.DodecahedronGeometry(0.46, 0), -1.85 + i * 0.46, 1.78 + (i % 3) * 0.1, ((i * 7) % 5 - 2) * 0.2, c[i % 3], i, i * 2);
    f.box(0, 1.2, 0, 4.4, 0.62, 1.55, c[1]);
  } else return null;
  return f.netz();
}

export class Zug {
  constructor(spiel, d) {
    this.sp = spiel; this.netz = spiel.netz;
    Object.assign(this, { id: d.id, name: d.name, art: d.art, farbe: d.farbe, wagen: d.wagen.map(w => ({ art: w.art, gut: w.gut ?? null, menge: w.menge ?? 0, von: w.von ?? null })), pfad: d.pfad, s: d.s, v: 0, regler: 0, dir: d.dir ?? 1, auto: !!d.auto, plan: d.plan ?? [], idx: d.idx ?? 0, weg: null, fahrt: 1, pause: 0, text: '', verdient: d.verdient ?? 0 });
    this.lok = LOKS[this.art];
    this.hinten = VORN + this.wagen.length * TEILUNG;
    this.netze = [lokBauen(this.art, FARBEN[this.farbe % FARBEN.length]), ...this.wagen.map(w => wagenBauen(w.art, FARBEN[(this.farbe + 1) % FARBEN.length]))];
    this.netze.forEach(n => spiel.szene.add(n));
    this.winkel = 0; this.dampf = 0; this.weit = 0;
    this.wagen.forEach((w, i) => this.ladungZeigen(i));
    this.stellen(0);
  }
  static neu(spiel, art, wagen, kante) {
    const e = spiel.netz.kanten.get(kante), h = VORN + wagen.length * TEILUNG, nr = spiel.zugNr++;
    return new Zug(spiel, { id: nr, name: `Zug ${nr}`, art, farbe: nr - 1, wagen: wagen.map(a => ({ art: a })), pfad: [{ e: kante, r: 1 }], s: e.laenge / 2 + (h - VORN) / 2 });
  }
  weg_() { this.netze.forEach(n => { this.sp.szene.remove(n); n.traverse(o => o.geometry?.dispose()); }); }
  sichern() {
    const { id, name, art, farbe, pfad, s, dir, auto, plan, idx, verdient } = this;
    return { id, name, art, farbe, pfad, s, dir, auto, plan, idx, verdient, wagen: this.wagen };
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
    while (this.pfad.length > 1 && this.laengeVon(this.pfad[0]) < this.s - this.hinten - 1) { this.s -= this.laengeVon(this.pfad[0]); this.pfad.shift(); }
    let P = this.gesamt;
    while (this.pfad.length > 1 && P - this.laengeVon(this.pfad.at(-1)) > this.s + VORN + 1) { P -= this.laengeVon(this.pfad.at(-1)); this.pfad.pop(); }
  }
  ersetzen(alt, neu) {
    const f = l => l.flatMap(p => p.e !== alt ? [p] : (p.r > 0 ? neu : [...neu].reverse()).map(e => ({ e: e.id, r: p.r })));
    this.pfad = f(this.pfad);
    if (this.weg) this.weg = f(this.weg);
  }
  /** Kanten, die dieser Zug besetzt oder für seinen Weg reserviert hat. */
  belegt() { return [...this.pfad, ...(this.weg ?? [])].map(p => p.e); }

  planen() {
    const ziel = this.sp.welt.betriebe[this.plan[this.idx]];
    if (!ziel) return;
    const fremd = new Set(this.sp.zuege.filter(z => z !== this).flatMap(z => z.belegt()));
    const vorn = this.pfad.at(-1), hint = this.pfad[0], P = this.gesamt;
    const starts = [{ e: vorn.e, r: vorn.r, d: P - this.mitte, f: 1 }, { e: hint.e, r: -hint.r, d: this.mitte, f: -1 }];
    if (this.halt()?.id === ziel.id) { this.idx = (this.idx + 1) % this.plan.length; return; }
    const w = this.netz.weg(starts, new Set(ziel.gleise), id => !fremd.has(id));
    if (w) { this.fahrt = w.start.f; this.dir = w.start.f; this.weg = w.weg; this.ziel = ziel; this.zielKante = w.weg.at(-1)?.e; this.text = `Fährt nach ${ziel.ort}`; return; }
    this.text = this.netz.weg(starts, new Set(ziel.gleise), () => true) ? `Wartet auf freie Strecke nach ${ziel.ort}` : `Kein Gleis nach ${ziel.ort}`;
    this.pause = 1.5;
  }
  rest() {
    const w = this.weg.reduce((a, p) => a + this.laengeVon(p), 0), z = this.netz.kanten.get(this.zielKante).laenge / 2;
    return (this.fahrt > 0 ? this.gesamt - this.mitte : this.mitte) + w - z;
  }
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
      if (this.pause > 0) { this.pause -= dt; if (this.halt() && this.v === 0) this.umladen(dt); }
      else if (!this.weg) { if (this.plan.length > 1) this.planen(); else this.text = 'Fahrplan braucht zwei Halte'; }
      if (this.weg) {
        const r = this.rest();
        soll = Math.min(this.lok.tempo, Math.sqrt(Math.max(0, 2 * 2.2 * r)) + 0.12) * this.fahrt;
        if (r < 0.2) { this.v = 0; soll = 0; this.weg = null; this.pause = 5; this.text = `Halt in ${this.ziel.ort}`; this.idx = (this.idx + 1) % this.plan.length; }
      }
    } else {
      soll = this.regler * this.lok.tempo * this.dir;
      if (Math.abs(this.v) < 0.05 && this.regler < 0.02 && this.halt()) this.umladen(dt);
    }
    const f = Math.sign(this.v || soll) || 1, frei = this.hindernis(f);
    if (frei < 1e9) {
      const max = Math.sqrt(Math.max(0, 2 * 3 * frei));
      if (Math.abs(soll) > max) soll = max * f;
      if (Math.abs(this.v) > max) this.v = max * f;
    }
    const steigung = this.v ? (this.bei(this.s).y - this.bei(this.s - 4).y) / 4 * Math.sign(this.v) : 0;
    if (Math.abs(this.v) < Math.abs(soll) && this.v * soll >= 0) this.v += Math.sign(soll) * Math.min(Math.abs(soll - this.v), kraft * (1 - klemme(steigung * 6, -0.4, 0.5)) * dt);
    else this.v += klemme(soll - this.v, -bremse * dt, bremse * dt);
    if (this.v && !this.ruecken(this.v * dt)) { this.v = 0; this.regler = 0; if (!this.auto) this.sp.melden('Gleisende', 'ende' + this.id); else { this.weg = null; this.pause = 2; } }
    this.stellen(dt);
  }

  // ---------- Laden ----------
  umladen(dt) {
    this.ladeUhr = (this.ladeUhr ?? 0) + dt;
    if (this.ladeUhr < 0.16) return;
    this.ladeUhr = 0;
    const b = this.halt(), a = BETRIEBE[b.art];
    for (const [i, w] of this.wagen.entries()) {
      if (w.menge > 0 && w.von !== b.id && a.nimmt.includes(w.gut)) {
        const weit = Math.hypot(b.x - this.sp.welt.betriebe[w.von].x, b.z - this.sp.welt.betriebe[w.von].z);
        w.menge--;
        this.sp.liefern(this, b, w.gut, GUETER[w.gut].preis * weit / 100);
        if (!w.menge) w.gut = null;
        this.ladungZeigen(i);
        return;
      }
    }
    for (const [i, w] of this.wagen.entries()) {
      if (w.menge >= WAGEN[w.art].platz) continue;
      const g = WAGEN[w.art].gut.find(q => (b.lager[q] ?? 0) >= 1 && (!w.menge || (w.gut === q && w.von === b.id)) && (a.gibt[q] || a.macht?.wird === q) && (!this.auto || this.plan.some(id => id !== b.id && BETRIEBE[this.sp.welt.betriebe[id].art].nimmt.includes(q))));
      if (!g) continue;
      b.lager[g]--; w.gut = g; w.von = b.id; w.menge++;
      if (this.auto) this.pause = Math.max(this.pause, 1.2);
      this.ladungZeigen(i);
      return;
    }
  }
  ladungZeigen(i) {
    const w = this.wagen[i], n = this.netze[i + 1], key = w.menge ? w.gut : null;
    if (n.userData.gut !== key) {
      if (n.userData.last) { n.remove(n.userData.last); n.userData.last.geometry.dispose(); }
      n.userData.last = key ? ladungBauen(key) : null;
      if (n.userData.last) n.add(n.userData.last);
      n.userData.gut = key;
    }
    if (n.userData.last) { const t = 0.35 + 0.65 * w.menge / WAGEN[w.art].platz; n.userData.last.scale.set(1, t, 1); n.userData.last.position.y = (w.art === 'rungen' ? 1 : 1.2) * (1 - t); }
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
      for (const r of n.userData.dreh) r.rotation.z = this.winkel * (i ? 1.25 : 1);
    });
    const st = this.netze[0].userData.stange;
    if (st) st.position.set(Math.cos(this.winkel) * 0.22, 0.49 + Math.sin(this.winkel) * 0.22, 0);
  }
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
