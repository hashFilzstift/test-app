// Gleisnetz: Knoten mit zwei Seiten, dazwischen Kurven. Zwei Gleise an einer Seite ergeben eine Weiche.
import * as THREE from 'three';
import { klemme, misch } from './form.js';
import { Oberbau } from './oberbau.js';
import { verbinden, hinfahren, umkehren } from './kurven.js';

export const RADIUS = 17, STEIGUNG = 0.06, PREIS = 42, PREIS_BRUECKE = 135, PREIS_TUNNEL = 230;
const richtung = (n, seite) => { const s = seite ? -1 : 1; return { x: Math.cos(n.w) * s, z: Math.sin(n.w) * s }; };

export class Netz {
  constructor(welt, szene) {
    this.welt = welt;
    this.knoten = new Map();
    this.kanten = new Map();
    this.nr = 1;
    this.gruppe = new THREE.Group();
    szene.add(this.gruppe);
    this.oberbau = new Oberbau(this.gruppe, welt);
    this.stand = 0; // zählt Änderungen am Gleisnetz
    welt.netz = this;
  }
  ort(e, s) { return ort(e, s); }

  // ---------- Aufbau ----------
  knotenNeu(x, y, z, w, extra = {}) {
    const k = { id: this.nr++, x, y, z, w, seiten: [[], []], stellung: [0, 0], ...extra };
    this.knoten.set(k.id, k);
    return k;
  }
  kanteNeu(a, sa, b, sb, p1, p2, extra = {}) {
    const e = { id: this.nr++, a: { n: a.id, s: sa }, b: { n: b.id, s: sb }, p1, p2, ...extra };
    this.kanteFertig(e);
    a.seiten[sa].push(e.id); b.seiten[sb].push(e.id);
    return e;
  }
  kanteFertig(e) {
    const a = this.knoten.get(e.a.n), b = this.knoten.get(e.b.n);
    Object.assign(e, abtasten(a, e.p1, e.p2, b));
    this.kanten.set(e.id, e);
    const setze = (l, was) => l.forEach(([v, n]) => { for (let i = v; i <= Math.min(n, e.punkte.length - 1); i++) e.punkte[i][was] = true; });
    if (e.br) setze(e.br, 'bruecke'); else this.brueckenPruefen(e.punkte);
    if (e.tu) setze(e.tu, 'tunnel');
    e.box = rahmen(e.punkte);
  }
  brueckenPruefen(punkte) {
    for (const p of punkte) {
      const g = this.welt.hoehe(p.x, p.z);
      p.bruecke = g < p.y - 4.2 || g < 0.5;
    }
  }
  /** Wo der Berg hoch genug über dem Gleis steht, wird gegraben statt eingeschnitten. */
  tunnelPruefen(P) {
    const t = P.map(p => !p.bruecke && this.welt.hoehe(p.x, p.z, true) - p.y > 7.2);
    const laeufe = wert => { const l = []; for (let i = 0; i < t.length; i++) if (t[i] === wert) { let j = i; while (j + 1 < t.length && t[j + 1] === wert) j++; l.push([i, j]); i = j; } return l; };
    for (const [a, b] of laeufe(false)) if (a > 0 && b < t.length - 1 && b - a < 7 && !P.slice(a, b + 1).some(p => p.bruecke || this.welt.hoehe(p.x, p.z, true) - p.y < 5.6)) t.fill(true, a, b + 1);
    for (const [a, b] of laeufe(true)) if (b - a < 10) t.fill(false, a, b + 1);
    P.forEach((p, i) => { p.tunnel = t[i]; });
  }
  /** Abschnitte mit einem Merkmal als [von, bis]. */
  laeufe(P, was) {
    const l = [];
    P.forEach((p, i) => { if (p[was]) { if (l.length && l.at(-1)[1] === i - 1) l.at(-1)[1] = i; else l.push([i, i]); } });
    return l;
  }
  bruecken(e) { return this.laeufe(e.punkte, 'bruecke'); }
  /** Bahnhofsgleise; jedes hat zwei offene Enden, Weichen baut der Spieler selbst. */
  bahnhof(b) {
    const y = b.y + 0.38, P = (u, v) => { const p = this.welt.lokal(b, u, v); return this.knotenNeu(p.x, y, p.z, b.w, { fest: true }); }, n = b.gleiseZahl ?? 2, h = (b.laenge ?? 44) / 2, vm = b.eigen ? (n - 1) * 2.2 : 2.2;
    b.gleise = [];
    for (let i = 0; i < n; i++) { const v = i * 4.4 - vm, l = P(-h, v), r = P(h, v); b.gleise.push(this.kurve(l, 0, r, 1, { fest: true, br: [], halt: b.id }).id); }
    b.enden = this.endenVon(b);
  }
  /** Sortiert die Bahnhofsgleise vom Bahnsteig aus, damit ihre Nummern stimmen. */
  gleiseOrdnen(b) { const v = id => this.welt.zuLokal(b, this.knoten.get(this.kanten.get(id).a.n).x, this.knoten.get(this.kanten.get(id).a.n).z)[1]; b.gleise.sort((p, q) => v(p) - v(q)); }
  /** Knoten, an denen Strecken an den Bahnhof anschließen. */
  endenVon(b) {
    const l = [], k = new Set(b.gleise), rand = [...b.gleise], da = new Set();
    while (rand.length) { const e = this.kanten.get(rand.pop()); for (const o of [e.a, e.b]) { const n = this.knoten.get(o.n); for (const id of n.seiten[1 - o.s]) if (this.kanten.get(id).fest && !k.has(id)) { k.add(id); rand.push(id); } if (!da.has(n.id) && !n.seiten[1 - o.s].some(id => this.kanten.get(id).fest)) { da.add(n.id); l.push(n.id); } } }
    return l.sort((a, b) => a - b);
  }
  /** Entfernt einen eigenen Bahnhof; angeschlossene Strecken bleiben mit offenem Ende stehen. */
  bahnhofWeg(b) {
    const k = new Set(b.gleise), rand = [...b.gleise];
    while (rand.length) { const e = this.kanten.get(rand.pop()); for (const o of [e.a, e.b]) for (const id of this.knoten.get(o.n).seiten.flat()) if (!k.has(id) && this.kanten.get(id).fest) { k.add(id); rand.push(id); } }
    return k;
  }
  kurve(a, sa, b, sb, extra) {
    const g = griffe(a, richtung(a, sa), b, richtung(b, sb));
    const e = this.kanteNeu(a, sa, b, sb, g.p1, g.p2, extra);
    this.zeichnen(e);
    return e;
  }

  // ---------- Suchen ----------
  naechstes(x, z, r, kantenAuch = true) {
    let best = null, d = r;
    for (const n of this.knoten.values()) {
      const q = Math.hypot(n.x - x, n.z - z) - 1.5;
      if (q < d && (n.seiten[0].length < 2 || n.seiten[1].length < 2)) { d = q; best = { art: 'knoten', id: n.id, x: n.x, y: n.y, z: n.z }; }
    }
    if (best || !kantenAuch) return best;
    for (const e of this.kanten.values()) {
      if (e.box.x0 - r > x || e.box.x1 + r < x || e.box.z0 - r > z || e.box.z1 + r < z) continue;
      e.punkte.forEach((p, i) => {
        if (i < 3 || i > e.punkte.length - 4 || p.tunnel) return; // sonst entstehen winzige Reststücke
        const q = Math.hypot(p.x - x, p.z - z);
        if (q < d) { d = q; best = { art: 'kante', id: e.id, i, s: p.s, x: p.x, y: p.y, z: p.z, fest: e.fest || !!e.x }; }
      });
    }
    return best;
  }

  naechsterTunnel(x, z, r) { for (const e of this.kanten.values()) if (e.tu?.length && e.box.x0 - r < x && e.box.x1 + r > x && e.box.z0 - r < z && e.box.z1 + r > z && e.punkte.some(p => p.tunnel && Math.hypot(p.x - x, p.z - z) < r)) return true; return false; }

  // ---------- Planen ----------
  ansaetze(o) {
    if (o.art === 'knoten') {
      const n = this.knoten.get(o.id);
      return [0, 1].filter(s => n.seiten[s].length < 2).map(s => ({ s, r: richtung(n, s) }));
    }
    if (o.art === 'kante') {
      const p = this.kanten.get(o.id).punkte[o.i];
      return [{ s: 0, r: { x: p.tx, z: p.tz } }, { s: 1, r: { x: -p.tx, z: -p.tz } }];
    }
    return null;
  }
  /** Alle Wege zwischen zwei Punkten: zuerst ein weicher Bogen, dann Bögen und Geraden mit erlaubtem Halbmesser. */
  wege(von, nach) {
    const dx = nach.x - von.x, dz = nach.z - von.z, dist = Math.hypot(dx, dz), c = { x: dx / dist, z: dz / dist }, A = this.ansaetze(von), B = this.ansaetze(nach), l = [];
    const spiegel = r => { const k = 2 * (r.x * c.x + r.z * c.z); return { x: k * c.x - r.x, z: k * c.z - r.z }; }, gegen = r => ({ x: -r.x, z: -r.z });
    const lage = (o, r) => ({ x: o.x, z: o.z, w: Math.atan2(r.z, r.x) }), zweig = (o, a) => o.art === 'kante' || (o.art === 'knoten' && this.knoten.get(o.id).seiten[a.s].length) ? 14 : 0;
    const bogen = (a, b, plus) => { // ein einziges Stück
      const g = griffe(von, a.r, nach, b.r), t = abtasten({ ...von, y: 0 }, g.p1, g.p2, { ...nach, y: 0 });
      l.push({ a, b, stuecke: [{ a: von, ...g, b: nach, laenge: t.laenge }], laenge: t.laenge, radius: t.radius, wert: t.laenge + Math.max(0, 40 - t.radius) * 0.35 + plus });
    };
    const dazu = (k, plus) => {
      const e = k.stuecke, r0 = e[0].a.w, r1 = e.at(-1).b.w + Math.PI;
      return { ...k, radius: k.R, wert: k.laenge + Math.max(0, 40 - k.R) * 0.5 + e.length * 1.5 + 3 + plus, r0: { x: Math.cos(r0), z: Math.sin(r0) }, r1: { x: Math.cos(r1), z: Math.sin(r1) } };
    };
    const RR = [60, 40, 28, 21, RADIUS + 0.3];
    if (!A && !B) bogen({ r: c }, { r: gegen(c) }, 0);
    else if (A && !B) for (const a of A) {
      if (a.r.x * c.x + a.r.z * c.z > -0.1) bogen(a, { r: gegen(spiegel(a.r)) }, zweig(von, a));
      for (const R of RR) for (const k of hinfahren(lage(von, a.r), nach, R)) { const w = dazu(k, zweig(von, a)); l.push({ ...w, a, b: { r: w.r1 } }); }
    } else if (!A && B) for (const b of B) {
      if (b.r.x * c.x + b.r.z * c.z < 0.1) bogen({ r: spiegel(gegen(b.r)) }, b, zweig(nach, b));
      for (const R of RR) for (const k of hinfahren(lage(nach, b.r), von, R)) { const w = dazu(umkehren(k), zweig(nach, b)); l.push({ ...w, a: { r: w.r0 }, b }); }
    } else for (const a of A) for (const b of B) {
      const plus = zweig(von, a) + zweig(nach, b);
      bogen(a, b, plus);
      for (const R of RR) for (const k of verbinden(lage(von, a.r), lage(nach, gegen(b.r)), R)) l.push({ ...dazu(k, plus), a, b });
    }
    return l.filter(w => w.radius >= RADIUS - 0.1).sort((p, q) => p.wert - q.wert);
  }
  planen(von, nach, hoch = 0) {
    const dist = Math.hypot(nach.x - von.x, nach.z - von.z), plan = { von, nach, ok: false, kosten: 0, punkte: [] };
    if (dist < 7) return { ...plan, grund: 'Zu kurz' };
    if (von.art === 'kante' && nach.art === 'kante' && von.id === nach.id) return { ...plan, grund: 'Gleiches Gleis' };
    if ((von.art === 'kante' && von.fest) || (nach.art === 'kante' && nach.fest)) return { ...plan, grund: [von, nach].some(o => this.kanten.get(o.id)?.x) ? 'Auf einer Kreuzung geht das nicht' : 'Im Bahnhof geht das nicht' };
    const wege = this.wege(von, nach);
    if (!wege.length) return { ...plan, grund: [von, nach].some(o => this.ansaetze(o)?.length === 0) ? 'Hier passt kein weiteres Gleis an' : 'Kurve zu eng' };
    let erster = null;
    for (const w of wege.slice(0, 26)) {
      const p = this.pruefen({ ...plan, ...w }, hoch);
      if (p.ok) return p;
      erster ??= p;
    }
    return erster;
  }
  /** Legt die Höhen eines Wegs fest, berechnet die Kosten und sucht Hindernisse. */
  pruefen(plan, hoch) {
    const { von, nach } = plan, P = plan.punkte = [];
    let s0 = 0;
    for (const [i, t] of plan.stuecke.entries()) { const q = abtasten({ ...t.a, y: 0 }, t.p1, t.p2, { ...t.b, y: 0 }); t.laenge = q.laenge; for (const p of q.punkte.slice(i ? 1 : 0)) { p.s += s0; P.push(p); } s0 += q.laenge; }
    plan.laenge = s0;
    // Höhe: Anschluss an Gleise ist fest, freie Enden folgen dem Gelände bis zur größten Steigung.
    const boden = o => Math.max(2.1, this.welt.hoehe(o.x, o.z) + 0.4), max = STEIGUNG * s0;
    let y0 = von.art === 'frei' ? boden(von) : von.y, y1 = nach.art === 'frei' ? boden(nach) + hoch : nach.y;
    if (nach.art === 'frei') y1 = klemme(y1, y0 - max, y0 + max);
    else if (von.art === 'frei') y0 = klemme(y0, y1 - max, y1 + max);
    for (const p of P) p.y = misch(y0, y1, p.s / s0);
    this.bewerten(plan);
    plan.steigung = (y1 - y0) / s0; plan.y0 = y0; plan.y1 = y1;
    plan.grund = Math.abs(plan.steigung) > STEIGUNG + 0.004 ? 'Zu steil' : this.hindernis(P, von, nach);
    plan.ok = !plan.grund;
    return plan;
  }
  /** Bestimmt Brücken, Tunnel und Kosten eines Plans mit fertigen Punkten. */
  bewerten(plan, tunnel = true) {
    const P = plan.punkte; this.brueckenPruefen(P); if (tunnel) this.tunnelPruefen(P);
    const ds = plan.laenge / (P.length - 1);
    plan.kosten = 0;
    for (const p of P) {
      const tief = p.tunnel ? 0 : Math.max(0, this.welt.hoehe(p.x, p.z) - p.y), auf = p.bruecke ? 0 : Math.max(0, p.y - this.welt.hoehe(p.x, p.z));
      plan.kosten += ds * (p.tunnel ? PREIS_TUNNEL : p.bruecke ? PREIS_BRUECKE : PREIS + tief * 9 + auf * 6);
    }
    plan.kosten = Math.round(plan.kosten / 10) * 10;
    plan.tunnelLang = P.filter(p => p.tunnel).length * ds;
    plan.brueckeLang = P.filter(p => p.bruecke).length * ds;
    return plan;
  }
  nachbarn(o) {
    const k = new Set();
    if (o.art === 'frei') return k;
    let rand = [];
    if (o.art === 'kante') { k.add(o.id); const e = this.kanten.get(o.id); rand = [e.a.n, e.b.n]; } else rand = [o.id];
    // Alles, was über höchstens 60 Einheiten Gleis am Anschluss hängt
    const weit = new Map(rand.map(id => [id, 0]));
    while (rand.length) {
      const id = rand.pop(), w = weit.get(id);
      for (const e of this.knoten.get(id).seiten.flat()) { k.add(e); const q = this.kanten.get(e), n = q.a.n === id ? q.b.n : q.a.n, v = w + q.laenge; if (v < 60 && v < (weit.get(n) ?? 1e9)) { weit.set(n, v); rand.push(n); } }
    }
    return k;
  }
  hindernis(punkte, von, nach, ohne = null) {
    const nahe = p => {
      const l = [];
      for (const e of this.kanten.values()) {
        if (ohne?.has(e.id)) continue;
        if (e.box.x0 - 4 > p.x || e.box.x1 + 4 < p.x || e.box.z0 - 4 > p.z || e.box.z1 + 4 < p.z) continue;
        for (const q of e.punkte) if (Math.abs(q.y - p.y) < 4.6 && Math.hypot(q.x - p.x, q.z - p.z) < 3.1) { l.push(e.id); break; }
      }
      return l;
    };
    const L = punkte.length, A = this.nachbarn(von), B = this.nachbarn(nach);
    let i = 0, j = L - 1;
    while (i < L && nahe(punkte[i]).some(e => A.has(e))) i++;
    while (j >= 0 && nahe(punkte[j]).some(e => B.has(e))) j--;
    if (i >= L || j < 0 || (i > j + 1 && L > 12)) return 'Zu dicht am anderen Gleis';
    for (let k = 0; k < L; k++) {
      const p = punkte[k];
      if (!p.tunnel && this.welt.bebaut(p.x, p.z)) return 'Da steht ein Gebäude';
      if (k >= i && k <= j && nahe(p).length) return 'Zu dicht am anderen Gleis';
      for (let q = k + 12; q < L; q += 2) if (Math.hypot(punkte[q].x - p.x, punkte[q].z - p.z) < 3.1) return 'Zu wenig Platz für die Kurve';
    }
    return '';
  }

  // ---------- Bauen und Abreißen ----------
  /** Baut den Plan und meldet geteilte Kanten über `geteilt(alt, [neu, neu])`. */
  bauen(plan, geteilt) {
    const ende = (o, an, y) => {
      if (o.art === 'knoten') return [this.knoten.get(o.id), an.s];
      if (o.art === 'kante') return [this.teilen(o.id, o.i, geteilt), an.s];
      return [this.knotenNeu(o.x, y, o.z, Math.atan2(an.r.z, an.r.x)), 0];
    };
    const [a, sa] = ende(plan.von, plan.a, plan.y0);
    // Lag das Ziel auf demselben Gleis, ist es durch das erste Teilen ein neues Stück
    if (plan.nach.art === 'kante' && !this.kanten.has(plan.nach.id)) Object.assign(plan.nach, this.stelleBei(plan.nach.x, plan.nach.z));
    const [b, sb] = ende(plan.nach, plan.b, plan.y1);
    // Zwischen den Stücken entstehen Knoten in Fahrtrichtung.
    const neu = [], S = plan.stuecke; let n = a, sn = sa, s = 0, von = 0;
    for (const [i, t] of S.entries()) {
      s += t.laenge;
      const letzt = i === S.length - 1, m = letzt ? b : this.knotenNeu(t.b.x, t.b.y ?? misch(plan.y0, plan.y1, s / plan.laenge), t.b.z, t.b.w);
      // Brücken und Tunnel stehen im Plan schon fest, die Stücke haben dieselben Messpunkte.
      const zahl = Math.max(4, Math.round(t.laenge)), Q = plan.punkte.slice(von, von + zahl + 1); von += zahl;
      neu.push(this.kanteNeu(n, sn, m, letzt ? sb : 1, t.p1, t.p2, { br: this.laeufe(Q, 'bruecke'), tu: this.laeufe(Q, 'tunnel') })); n = m; sn = 0;
    }
    const box = neu.reduce((k, e) => ({ x0: Math.min(k.x0, e.box.x0), x1: Math.max(k.x1, e.box.x1), z0: Math.min(k.z0, e.box.z0), z1: Math.max(k.z1, e.box.z1) }), neu[0].box);
    this.welt.anpassen(this.kanten.values(), box);
    neu.forEach(e => this.zeichnen(e));
    this.autoSignale(neu[0]);
    return { kanten: neu, ende: b };
  }
  stelleBei(x, z) { let best = null, d = 1e9; for (const e of this.kanten.values()) if (!e.fest && !e.x) e.punkte.forEach((p, i) => { const q = Math.hypot(p.x - x, p.z - z); if (q < d && i > 2 && i < e.punkte.length - 3) { d = q; best = { id: e.id, i }; } }); return best; }
  teilen(id, i, geteilt) {
    const e = this.kanten.get(id), a = this.knoten.get(e.a.n), b = this.knoten.get(e.b.n), m = e.punkte[i];
    const L = (p, q, t) => ({ x: misch(p.x, q.x, t), z: misch(p.z, q.z, t) }), t = m.t;
    const p01 = L(a, e.p1, t), p12 = L(e.p1, e.p2, t), p23 = L(e.p2, b, t), p012 = L(p01, p12, t), p123 = L(p12, p23, t);
    const n = this.knotenNeu(m.x, m.y, m.z, Math.atan2(m.tz, m.tx));
    const teil = (x, y, von, bis) => {
      const kurz = l => l.filter(([v, h]) => h >= von && v <= bis).map(([v, h]) => [Math.max(v, von) - von, Math.min(h, bis) - von]);
      const k = { id: this.nr++, ...x, ...y, br: kurz(this.bruecken(e)), tu: kurz(this.laeufe(e.punkte, 'tunnel')) };
      k.sig = (e.sig ?? []).map(s => s - e.punkte[von].s).filter(s => s > 3 && s < e.punkte[bis].s - e.punkte[von].s - 3);
      this.kanteFertig(k);
      return k;
    };
    const e1 = teil({ a: { ...e.a }, b: { n: n.id, s: 1 } }, { p1: p01, p2: p012 }, 0, i);
    const e2 = teil({ a: { n: n.id, s: 0 }, b: { ...e.b } }, { p1: p123, p2: p23 }, i, e.punkte.length - 1);
    const tausch = (k, s, neu) => { const l = k.seiten[s]; l[l.indexOf(id)] = neu; };
    tausch(a, e.a.s, e1.id); tausch(b, e.b.s, e2.id);
    n.seiten[1].push(e1.id); n.seiten[0].push(e2.id);
    this.entfernen(e);
    this.zeichnen(e1); this.zeichnen(e2);
    geteilt?.(e, [e1, e2]);
    return n;
  }
  entfernen(e) {
    this.kanten.delete(e.id); this.stand++;
    this.oberbau.weg(e.id);
  }
  abreissen(id) {
    const e = this.kanten.get(id); if (e.x) { const q = this.kanten.get(e.x); if (q) q.x = undefined; }
    for (const o of [e.a, e.b]) {
      const n = this.knoten.get(o.n);
      n.seiten[o.s] = n.seiten[o.s].filter(k => k !== id);
      n.stellung[o.s] = 0;
      if (!n.fest && !n.seiten[0].length && !n.seiten[1].length) this.knoten.delete(n.id);
    }
    this.entfernen(e);
    this.welt.anpassen(this.kanten.values(), e.box);
  }

  // ---------- Signale ----------
  /** Haltepunkte auf einer Kante in Fahrtrichtung r, gemessen vom Anfang der Fahrt: Blocksignale, Einfahrten, Ausfahrten und Deckung vor Weichen. */
  grenzen(e, r) {
    const m = this.gz?.stand === this.stand ? this.gz : this.gz = { stand: this.stand, m: new Map() }, k = e.id * 2 + (r > 0 ? 1 : 0); let l = m.m.get(k);
    if (l) return l;
    const L = e.laenge, o = r > 0 ? e.b : e.a, n = this.knoten.get(o.n), aus = n.seiten[1 - o.s];
    l = (e.sig ?? []).map(s => ({ s: r > 0 ? s : L - s, art: 'block' }));
    if (e.halt !== undefined) { if (this.hinaus(e, r)) l.push({ s: L - 0.5, art: 'aus' }); }
    else if (!e.fest && L > 20 && aus.length) { if (aus.some(q => this.kanten.get(q).fest)) { const v = r > 0 ? e.a : e.b; if (this.knoten.get(v.n).seiten[v.s].length === 1 || L > 46) l.push({ s: L - Math.max(12, n.seiten[o.s].length === 2 ? this.grenzzeichen(e, r) + 1.5 : 0), art: 'ein' }); } else if (aus.length === 2 || n.seiten[o.s].length === 2) { const s = L - Math.max(12, this.grenzzeichen(e, r) + 1.5), v = r > 0 ? e.a : e.b; if (s > (this.knoten.get(v.n).seiten[v.s].length > 1 ? 34 : 3)) l.push({ s, art: 'block' }); } }
    // Niemand darf so halten, dass er in ein kreuzendes Nachbargleis ragt: Signale rücken davor oder entfallen
    for (const c of this.quer(e.id)) { const u = r > 0 ? c.u0 : L - c.u1, o = r > 0 ? c.u1 : L - c.u0; for (const g of l) if (g.art !== 'aus' && g.s > u - 1.8 && g.s < o + 2) g.s = u - 1.8; }
    l = l.filter(g => g.s > 2.5 || g.art === 'aus').sort((a, b) => a.s - b.s).filter((g, i, a) => !i || g.s - a[i - 1].s > 4); m.m.set(k, l);
    return l;
  }
  /** So weit vor der Weiche muss ein Zug warten, damit auf dem Nachbargleis ein anderer vorbeikommt. */
  grenzzeichen(e, r) {
    const c = this.gz?.stand === this.stand ? this.gz.z ??= new Map() : null, key = e.id * 2 + (r > 0 ? 1 : 0); if (c?.has(key)) return c.get(key);
    const v = this.grenzzeichenRechnen(e, r); c?.set(key, v); return v;
  }
  grenzzeichenRechnen(e, r) {
    const o = r > 0 ? e.b : e.a, id = this.knoten.get(o.n).seiten[o.s].find(q => q !== e.id), q = this.kanten.get(id); if (!q) return 0;
    const am = (k, d, ende) => ort(k, ende ? k.laenge - d : d), qe = q.b.n === o.n && q.b.s === o.s; let zu = 0;
    for (let d = 1; d < Math.min(70, e.laenge); d++) {
      const a = am(e, d, r > 0); let nah = 1e9;
      for (let t = Math.max(0, d - 6); t <= Math.min(q.laenge, d + 6); t++) { const b = am(q, t, qe); nah = Math.min(nah, Math.hypot(a.x - b.x, a.z - b.z)); }
      if (nah < 3.5) zu = d; else if (d > zu + 10) break;
    }
    return zu;
  }
  /** Führt vom Bahnhofsgleis in dieser Richtung eine Strecke hinaus? */
  hinaus(e, r) {
    const rand = [[e, r]], sah = new Set();
    while (rand.length) { const [q, d] = rand.pop(), o = d > 0 ? q.b : q.a, n = this.knoten.get(o.n); for (const id of n.seiten[1 - o.s]) { const k = this.kanten.get(id); if (!k.fest) return true; if (!sah.has(id)) { sah.add(id); rand.push([k, k.a.n === n.id && k.a.s === 1 - o.s ? 1 : -1]); } } }
    return false;
  }
  /** Ununterbrochene Strecke ohne Weichen, auf der eine Kante liegt, als [{e, r}]. */
  strecke(e) {
    const lauf = (q, r) => { const l = []; for (let i = 0; i < 4000; i++) { const o = r > 0 ? q.b : q.a, n = this.knoten.get(o.n); if (n.seiten[o.s].length !== 1 || n.seiten[1 - o.s].length !== 1) break; const k = this.kanten.get(n.seiten[1 - o.s][0]); if (k.fest || k === e) break; r = k.a.n === n.id && k.a.s === 1 - o.s ? 1 : -1; q = k; l.push({ e: k, r }); } return l; };
    return [...lauf(e, -1).map(p => ({ e: p.e, r: -p.r })).reverse(), { e, r: 1 }, ...lauf(e, 1)];
  }
  /** Setzt Blocksignale etwa alle 120 Einheiten; vorhandene bleiben stehen. */
  autoSignale(e) {
    if (!e || e.fest) return 0;
    const l = this.strecke(e), G = l.reduce((a, p) => a + p.e.laenge, 0), da = []; let a = 0, zahl = 0;
    for (const { e: k, r } of l) { for (const s of k.sig ?? []) da.push(a + (r > 0 ? s : k.laenge - s)); a += k.laenge; }
    if (G < 170) return 0;
    const n = Math.round(G / 120);
    for (let i = 1; i < n; i++) {
      for (const v of [0, 12, -12, 24, -24]) {
        const s = G * i / n + v; if (s < 48 || s > G - 48 || da.some(d => Math.abs(d - s) < 55)) continue;
        let b = 0; const p = l.find(p => (b += p.e.laenge) >= s), x = p.e.laenge - (b - s), t = p.r > 0 ? x : p.e.laenge - x;
        if (t < 3 || t > p.e.laenge - 3 || p.e.punkte[Math.round(t / p.e.laenge * (p.e.punkte.length - 1))].tunnel) continue;
        (p.e.sig ??= []).push(t); da.push(s); zahl++; break;
      }
    }
    if (zahl) this.stand++;
    return zahl;
  }
  alleSignale() { const sah = new Set(); for (const e of this.kanten.values()) if (!e.fest && !sah.has(e.id)) { for (const p of this.strecke(e)) sah.add(p.e.id); this.autoSignale(e); } }
  /** Setzt ein Signal nahe einer Stelle oder entfernt das vorhandene; liefert eine Meldung. */
  signalTippen(o) {
    const e = this.kanten.get(o.id), alt = (e.sig ?? []).findIndex(s => Math.abs(s - o.s) < 9);
    if (alt >= 0) { e.sig.splice(alt, 1); this.stand++; return 'weg'; }
    if (e.fest) return 'Im Bahnhof stehen die Signale von selbst';
    let a = 0; const l = this.strecke(e), i = l.findIndex(p => p.e === e), vor = l.slice(0, i).reduce((q, p) => q + p.e.laenge, 0) + o.s, G = l.reduce((q, p) => q + p.e.laenge, 0);
    for (const { e: k, r } of l) { for (const s of k.sig ?? []) if (Math.abs(a + (r > 0 ? s : k.laenge - s) - vor) < 25) return 'Zu nah am nächsten Signal'; a += k.laenge; }
    if (vor < 25 || vor > G - 25) return 'Zu nah an Weiche oder Bahnhof';
    (e.sig ??= []).push(klemme(o.s, 3, e.laenge - 3)); this.stand++; return 'neu';
  }

  // ---------- Fahren ----------
  /** Nächste Kante hinter dem Ende von (e, r); r = 1 fährt von a nach b. */
  folge(id, r, wunsch) {
    const e = this.kanten.get(id), o = r > 0 ? e.b : e.a, n = this.knoten.get(o.n), s = 1 - o.s, l = n.seiten[s];
    if (!l.length) return null;
    let i = klemme(n.stellung[s], 0, l.length - 1);
    if (wunsch !== undefined) { i = l.indexOf(wunsch); if (i < 0) return null; }
    const k = this.kanten.get(l[i]);
    return { e: k.id, r: k.a.n === n.id && k.a.s === s ? 1 : -1, knoten: n, seite: s, i };
  }
  /** Stellen, an denen andere Gleise ohne gemeinsamen Knoten zu nah kommen: [{ e, u0, u1, v0, v1 }], u auf dieser, v auf der anderen Kante. */
  quer(id) {
    const m = this.qz?.stand === this.stand ? this.qz : this.qz = { stand: this.stand, m: new Map() }; let l = m.m.get(id); if (l) return l;
    const e = this.kanten.get(id), P = e.punkte; l = [];
    for (const k of this.kanten.values()) {
      if (k === e || k.box.x0 - 3 > e.box.x1 || k.box.x1 + 3 < e.box.x0 || k.box.z0 - 3 > e.box.z1 || k.box.z1 + 3 < e.box.z0) continue;
      if ([k.a.n, k.b.n].some(n => n === e.a.n || n === e.b.n)) continue; // an Weichen regeln das die Knoten
      const c = { e: k.id, u0: 1e9, u1: -1, v0: 1e9, v1: -1 };
      for (const p of P) { if (p.x < k.box.x0 - 3 || p.x > k.box.x1 + 3 || p.z < k.box.z0 - 3 || p.z > k.box.z1 + 3) continue; for (const q of k.punkte) if ((p.x - q.x) ** 2 + (p.z - q.z) ** 2 < 9 && Math.abs(p.y - q.y) < 3.6) { c.u0 = Math.min(c.u0, p.s); c.u1 = Math.max(c.u1, p.s); c.v0 = Math.min(c.v0, q.s); c.v1 = Math.max(c.v1, q.s); } }
      if (c.u1 >= 0) l.push(c);
    }
    m.m.set(id, l); return l;
  }
  /** Aufschlag für das linke von zwei Gleisen: Züge fahren rechts, wenn sie die Wahl haben. */
  linksfaktor(e, r) {
    const m = this.lf?.stand === this.stand ? this.lf : this.lf = { stand: this.stand, m: new Map() }; let l = m.m.get(e.id);
    if (!l) {
      let re = 0, li = 0;
      for (const t of [0.2, 0.5, 0.8]) {
        const o = ort(e, e.laenge * t); let a = 0, b = 0;
        for (const k of this.kanten.values()) {
          if (k === e || k.box.x0 - 7 > o.x || k.box.x1 + 7 < o.x || k.box.z0 - 7 > o.z || k.box.z1 + 7 < o.z) continue;
          for (const p of k.punkte) { const dx = p.x - o.x, dz = p.z - o.z, quer = -dx * o.tz + dz * o.tx; if (Math.abs(dx * o.tx + dz * o.tz) > 1.1 || Math.abs(quer) < 3.2 || Math.abs(quer) > 6.4 || Math.abs(p.y - o.y) > 2 || Math.abs(p.tx * o.tx + p.tz * o.tz) < 0.96) continue; if (quer > 0) a = 1; else b = 1; }
        }
        re += a / 3; li += b / 3;
      }
      m.m.set(e.id, l = [1 + (re > li ? re * 0.9 : Math.min(re, li) * 0.4), 1 + (li > re ? li * 0.9 : Math.min(re, li) * 0.4)]);
    }
    return l[r > 0 ? 0 : 1];
  }
  /** Kürzester Weg; frei(kante, richtung) und freiKnoten(knoten, von, nach) schließen besetzte Teile aus. */
  weg(starts, ziele, frei, freiKnoten = () => true) {
    // Dijkstra über (Kante, Fahrtrichtung).
    const best = new Map(), offen = [];
    const rein = (key, d, von, seg, lang) => { if (!best.has(key) || best.get(key).d > d) { best.set(key, { d, lang, von, seg, zu: false }); offen.push([d, key]); } };
    for (const s of starts) rein(s.e * 2 + (s.r > 0 ? 1 : 0), s.d, null, { e: s.e, r: s.r, start: s }, s.d);
    while (offen.length) {
      offen.sort((a, b) => b[0] - a[0]);
      const [d, key] = offen.pop(), b = best.get(key);
      if (b.zu || b.d < d) continue;
      b.zu = true;
      if (b.von !== null && ziele.has(b.seg.e)) {
        const l = [];
        for (let q = b; q; q = q.von === null ? null : best.get(q.von)) l.unshift(q.seg);
        return { start: l[0].start, weg: l.slice(1).map(({ e, r }) => ({ e, r })), laenge: b.lang, kosten: d };
      }
      const e = this.kanten.get(b.seg.e), o = b.seg.r > 0 ? e.b : e.a, n = this.knoten.get(o.n);
      for (const id of n.seiten[1 - o.s]) {
        const k = this.kanten.get(id), r = k.a.n === n.id && k.a.s === 1 - o.s ? 1 : -1;
        if (!frei(id, r) || !freiKnoten(n.id, b.seg.e, id)) continue;
        rein(id * 2 + (r > 0 ? 1 : 0), d + k.laenge * this.linksfaktor(k, r), key, { e: id, r }, b.lang + k.laenge);
      }
    }
    return null;
  }
  verbunden(b1, b2) {
    const starts = b1.gleise.flatMap(e => [{ e, r: 1, d: 0 }, { e, r: -1, d: 0 }]);
    return !!this.weg(starts, new Set(b2.gleise), () => true);
  }
  weichen() {
    const l = [];
    for (const n of this.knoten.values()) for (const s of [0, 1]) if (n.seiten[s].length === 2) {
      const r = richtung(n, s);
      l.push({ n, s, x: n.x + r.x * 2, y: n.y, z: n.z + r.z * 2 });
    }
    return l;
  }

  // ---------- Darstellung ----------
  zeichnen(e) { this.stand++; this.oberbau.dazu(e); }

  sichern() {
    const r = v => Math.round(v * 1000) / 1000;
    return {
      nr: this.nr,
      kn: [...this.knoten.values()].map(n => [n.id, r(n.x), r(n.y), r(n.z), n.w, n.seiten, n.stellung, n.fest ? 1 : 0]),
      ka: [...this.kanten.values()].map(e => [e.id, e.a.n, e.a.s, e.b.n, e.b.s, r(e.p1.x), r(e.p1.z), r(e.p2.x), r(e.p2.z), this.bruecken(e), e.fest ? 1 : 0, e.halt ?? -1, this.laeufe(e.punkte, 'tunnel'), (e.sig ?? []).map(v => Math.round(v * 10) / 10), ...(e.x ? [e.x] : [])]),
    };
  }
  laden(d) {
    for (const e of [...this.kanten.values()]) this.entfernen(e);
    this.knoten.clear();
    this.nr = d.nr;
    for (const [id, x, y, z, w, seiten, stellung, fest] of d.kn) this.knoten.set(id, { id, x, y, z, w, seiten, stellung, fest: !!fest });
    for (const [id, an, as, bn, bs, x1, z1, x2, z2, br, fest, halt, tu, sig, x] of d.ka)
      this.kanteFertig({ id, a: { n: an, s: as }, b: { n: bn, s: bs }, p1: { x: x1, z: z1 }, p2: { x: x2, z: z2 }, br, tu, sig: sig ?? [], fest: !!fest, ...(halt >= 0 ? { halt } : {}), ...(x ? { x } : {}) });
    this.welt.anpassen(null, { x0: -1e9, x1: 1e9, z0: -1e9, z1: 1e9 });
    for (const e of this.kanten.values()) this.zeichnen(e);
  }
}

export function griffe(a, ra, b, rb) {
  const d = Math.hypot(b.x - a.x, b.z - a.z);
  const w = Math.acos(klemme(-(ra.x * rb.x + ra.z * rb.z), -1, 1));
  const h = w < 0.05 ? d / 3 : Math.min(d * 0.95, (d * 2 / 3) * Math.tan(w / 4) / Math.sin(w / 2));
  return { p1: { x: a.x + ra.x * h, z: a.z + ra.z * h }, p2: { x: b.x + rb.x * h, z: b.z + rb.z * h } };
}
export function abtasten(a, p1, p2, b) {
  const F = 90, xs = [], zs = [], ls = [0];
  for (let i = 0; i <= F; i++) {
    const t = i / F, u = 1 - t, k = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
    xs.push(k[0] * a.x + k[1] * p1.x + k[2] * p2.x + k[3] * b.x);
    zs.push(k[0] * a.z + k[1] * p1.z + k[2] * p2.z + k[3] * b.z);
    if (i) ls.push(ls[i - 1] + Math.hypot(xs[i] - xs[i - 1], zs[i] - zs[i - 1]));
  }
  const laenge = ls[F], n = Math.max(4, Math.round(laenge)), punkte = [];
  let q = 0;
  for (let i = 0; i <= n; i++) {
    const s = laenge * i / n;
    while (q < F - 1 && ls[q + 1] < s) q++;
    const f = klemme((s - ls[q]) / (ls[q + 1] - ls[q] || 1), 0, 1), t = (q + f) / F, u = 1 - t;
    let tx = u * u * (p1.x - a.x) + 2 * u * t * (p2.x - p1.x) + t * t * (b.x - p2.x), tz = u * u * (p1.z - a.z) + 2 * u * t * (p2.z - p1.z) + t * t * (b.z - p2.z);
    const l = Math.hypot(tx, tz) || 1;
    punkte.push({ x: misch(xs[q], xs[q + 1], f), y: misch(a.y, b.y, s / laenge), z: misch(zs[q], zs[q + 1], f), tx: tx / l, tz: tz / l, s, t });
  }
  let radius = 1e4;
  for (let i = 2; i < punkte.length; i++) {
    const p = punkte[i - 2], r = punkte[i], w = Math.acos(klemme(p.tx * r.tx + p.tz * r.tz, -1, 1));
    if (w > 1e-4) radius = Math.min(radius, (r.s - p.s) / w);
  }
  return { punkte, laenge, radius };
}
function rahmen(punkte) {
  const b = { x0: 1e9, x1: -1e9, z0: 1e9, z1: -1e9 };
  for (const p of punkte) { b.x0 = Math.min(b.x0, p.x); b.x1 = Math.max(b.x1, p.x); b.z0 = Math.min(b.z0, p.z); b.z1 = Math.max(b.z1, p.z); }
  return b;
}
/** Ort und Richtung bei Länge s auf einer Kante. */
export function ort(e, s) {
  const P = e.punkte, f = klemme(s / e.laenge, 0, 1) * (P.length - 1), i = Math.min(P.length - 2, Math.floor(f)), t = f - i, p = P[i], q = P[i + 1];
  return { x: misch(p.x, q.x, t), y: misch(p.y, q.y, t), z: misch(p.z, q.z, t), tx: misch(p.tx, q.tx, t), tz: misch(p.tz, q.tz, t) };
}
