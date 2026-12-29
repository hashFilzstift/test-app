// Gleisnetz: Knoten mit zwei Seiten, dazwischen Kurven. Zwei Gleise an einer Seite ergeben eine Weiche.
import * as THREE from 'three';
import { Form, klemme, misch } from './form.js';

export const RADIUS = 17, STEIGUNG = 0.06, PREIS = 42, PREIS_BRUECKE = 135;
const richtung = (n, seite) => { const s = seite ? -1 : 1; return { x: Math.cos(n.w) * s, z: Math.sin(n.w) * s }; };

export class Netz {
  constructor(welt, szene) {
    this.welt = welt;
    this.knoten = new Map();
    this.kanten = new Map();
    this.nr = 1;
    this.gruppe = new THREE.Group();
    szene.add(this.gruppe);
  }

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
    if (e.br) e.br.forEach(([v, n]) => { for (let i = v; i <= Math.min(n, e.punkte.length - 1); i++) e.punkte[i].bruecke = true; });
    else this.brueckenPruefen(e.punkte);
    e.box = rahmen(e.punkte);
  }
  brueckenPruefen(punkte) {
    for (const p of punkte) {
      const g = this.welt.hoehe(p.x, p.z);
      p.bruecke = g < p.y - 4.2 || g < 0.5;
    }
  }
  bruecken(e) {
    const l = [];
    e.punkte.forEach((p, i) => { if (p.bruecke) { if (l.length && l.at(-1)[1] === i - 1) l.at(-1)[1] = i; else l.push([i, i]); } });
    return l;
  }
  bahnhof(b) {
    const y = b.y + 0.38, P = (u, v) => { const p = this.welt.lokal(b, u, v); return this.knotenNeu(p.x, y, p.z, b.w, { fest: true }); };
    const W = P(-38, 0), E = P(38, 0);
    b.gleise = [];
    for (const v of [-2.2, 2.2]) {
      const l = P(-22, v), r = P(22, v);
      this.kurve(W, 0, l, 1, { fest: true, br: [] });
      b.gleise.push(this.kurve(l, 0, r, 1, { fest: true, br: [], halt: b.id }).id);
      this.kurve(r, 0, E, 1, { fest: true, br: [] });
    }
    b.enden = [W.id, E.id];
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
        const q = Math.hypot(p.x - x, p.z - z);
        if (q < d) { d = q; best = { art: 'kante', id: e.id, i, s: p.s, x: p.x, y: p.y, z: p.z, fest: e.fest }; }
      });
    }
    return best;
  }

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
  planen(von, nach, hoch = 0) {
    const dx = nach.x - von.x, dz = nach.z - von.z, dist = Math.hypot(dx, dz);
    const plan = { von, nach, ok: false, kosten: 0, punkte: [] };
    if (dist < 7) return { ...plan, grund: 'Zu kurz' };
    if (von.art === 'kante' && nach.art === 'kante' && von.id === nach.id) return { ...plan, grund: 'Gleiches Gleis' };
    const c = { x: dx / dist, z: dz / dist }, A = this.ansaetze(von), B = this.ansaetze(nach), wahl = [];
    const spiegel = r => { const k = 2 * (r.x * c.x + r.z * c.z); return { x: k * c.x - r.x, z: k * c.z - r.z }; };
    if (!A && !B) wahl.push([{ r: c }, { r: { x: -c.x, z: -c.z } }]);
    else if (A && !B) for (const a of A) { const t = spiegel(a.r); if (a.r.x * c.x + a.r.z * c.z > -0.1) wahl.push([a, { r: { x: -t.x, z: -t.z } }]); }
    else if (!A && B) for (const b of B) { const t = spiegel({ x: -b.r.x, z: -b.r.z }); if (-(b.r.x * c.x + b.r.z * c.z) > -0.1) wahl.push([{ r: t }, b]); }
    else for (const a of A) for (const b of B) wahl.push([a, b]);
    if (!wahl.length) return { ...plan, grund: 'Kurve zu eng' };
    let best = null;
    for (const [a, b] of wahl) {
      const g = griffe(von, a.r, nach, b.r), t = abtasten({ ...von, y: 0 }, g.p1, g.p2, { ...nach, y: 0 });
      const wert = t.laenge + Math.max(0, RADIUS - t.radius) * 60;
      if (!best || wert < best.wert) best = { ...t, ...g, a, b, wert };
    }
    // Höhe: Anschluss an Gleise ist fest, freie Enden folgen dem Gelände bis zur größten Steigung.
    const boden = o => Math.max(2.1, this.welt.hoehe(o.x, o.z) + 0.4);
    const max = STEIGUNG * best.laenge;
    let y0 = von.art === 'frei' ? boden(von) : von.y, y1 = nach.art === 'frei' ? boden(nach) + hoch : nach.y;
    if (nach.art === 'frei') y1 = klemme(y1, y0 - max, y0 + max);
    else if (von.art === 'frei') y0 = klemme(y0, y1 - max, y1 + max);
    for (const p of best.punkte) p.y = misch(y0, y1, p.s / best.laenge);
    this.brueckenPruefen(best.punkte);
    Object.assign(plan, best, { y0, y1 });
    const ds = best.laenge / (best.punkte.length - 1);
    for (const p of best.punkte) {
      const tief = Math.max(0, this.welt.hoehe(p.x, p.z) - p.y), auf = p.bruecke ? 0 : Math.max(0, p.y - this.welt.hoehe(p.x, p.z));
      plan.kosten += ds * (p.bruecke ? PREIS_BRUECKE : PREIS + tief * 9 + auf * 6);
    }
    plan.kosten = Math.round(plan.kosten / 10) * 10;
    plan.steigung = (y1 - y0) / best.laenge;
    plan.brueckeLang = best.punkte.filter(p => p.bruecke).length * ds;
    if (best.radius < RADIUS) plan.grund = 'Kurve zu eng';
    else if (Math.abs(plan.steigung) > STEIGUNG + 0.004) plan.grund = 'Zu steil';
    else if ((von.art === 'kante' && von.fest) || (nach.art === 'kante' && nach.fest)) plan.grund = 'Im Bahnhof geht das nicht';
    else plan.grund = this.hindernis(best.punkte, von, nach);
    plan.ok = !plan.grund;
    return plan;
  }
  nachbarn(o) {
    const k = new Set();
    if (o.art === 'frei') return k;
    let rand = [];
    if (o.art === 'kante') { k.add(o.id); const e = this.kanten.get(o.id); rand = [e.a.n, e.b.n]; } else rand = [o.id];
    for (let tiefe = 0; tiefe < 3; tiefe++) {
      const neu = [];
      for (const id of rand) for (const e of this.knoten.get(id).seiten.flat()) if (!k.has(e)) { k.add(e); const q = this.kanten.get(e); neu.push(q.a.n, q.b.n); }
      rand = neu;
    }
    return k;
  }
  hindernis(punkte, von, nach) {
    const nahe = p => {
      const l = [];
      for (const e of this.kanten.values()) {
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
      if (Math.max(Math.abs(p.x), Math.abs(p.z)) > 284) return 'Hier endet das Tal';
      if (this.welt.bebaut(p.x, p.z)) return 'Da steht ein Gebäude';
      if (k >= i && k <= j && nahe(p).length) return 'Zu dicht am anderen Gleis';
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
    const [b, sb] = ende(plan.nach, plan.b, plan.y1);
    const e = this.kanteNeu(a, sa, b, sb, plan.p1, plan.p2);
    this.welt.anpassen(this.kanten.values(), e.box);
    this.zeichnen(e);
    return { kante: e, ende: b };
  }
  teilen(id, i, geteilt) {
    const e = this.kanten.get(id), a = this.knoten.get(e.a.n), b = this.knoten.get(e.b.n), m = e.punkte[i];
    const L = (p, q, t) => ({ x: misch(p.x, q.x, t), z: misch(p.z, q.z, t) }), t = m.t;
    const p01 = L(a, e.p1, t), p12 = L(e.p1, e.p2, t), p23 = L(e.p2, b, t), p012 = L(p01, p12, t), p123 = L(p12, p23, t);
    const n = this.knotenNeu(m.x, m.y, m.z, Math.atan2(m.tz, m.tx));
    const teil = (x, y, von, bis) => {
      const br = this.bruecken(e).filter(([v, h]) => h >= von && v <= bis).map(([v, h]) => [Math.max(v, von) - von, Math.min(h, bis) - von]);
      const k = { id: this.nr++, ...x, ...y, br };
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
    this.kanten.delete(e.id);
    if (e.netz) { this.gruppe.remove(e.netz); e.netz.geometry.dispose(); }
  }
  abreissen(id) {
    const e = this.kanten.get(id);
    for (const o of [e.a, e.b]) {
      const n = this.knoten.get(o.n);
      n.seiten[o.s] = n.seiten[o.s].filter(k => k !== id);
      n.stellung[o.s] = 0;
      if (!n.fest && !n.seiten[0].length && !n.seiten[1].length) this.knoten.delete(n.id);
    }
    this.entfernen(e);
    this.welt.anpassen(this.kanten.values(), e.box);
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
  weg(starts, ziele, frei) {
    // Dijkstra über (Kante, Fahrtrichtung).
    const best = new Map(), offen = [];
    const rein = (key, d, von, seg) => { if (!best.has(key) || best.get(key).d > d) { best.set(key, { d, von, seg, zu: false }); offen.push([d, key]); } };
    for (const s of starts) rein(s.e * 2 + (s.r > 0 ? 1 : 0), s.d, null, { e: s.e, r: s.r, start: s });
    while (offen.length) {
      offen.sort((a, b) => b[0] - a[0]);
      const [d, key] = offen.pop(), b = best.get(key);
      if (b.zu || b.d < d) continue;
      b.zu = true;
      if (b.von !== null && ziele.has(b.seg.e)) {
        const l = [];
        for (let q = b; q; q = q.von === null ? null : best.get(q.von)) l.unshift(q.seg);
        return { start: l[0].start, weg: l.slice(1).map(({ e, r }) => ({ e, r })), laenge: d };
      }
      const e = this.kanten.get(b.seg.e), o = b.seg.r > 0 ? e.b : e.a, n = this.knoten.get(o.n);
      for (const id of n.seiten[1 - o.s]) {
        if (!frei(id)) continue;
        const k = this.kanten.get(id);
        rein(id * 2 + (k.a.n === n.id && k.a.s === 1 - o.s ? 1 : 0), d + k.laenge, key, { e: id, r: k.a.n === n.id && k.a.s === 1 - o.s ? 1 : -1 });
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
  zeichnen(e) {
    const f = new Form(), P = e.punkte, quer = (p, v, y) => [p.x - p.tz * v, p.y + y, p.z + p.tx * v];
    const band = (p, q, v0, v1, y0, y1, farbe) => {
      f.viereck(quer(p, v0, y1), quer(p, v1, y1), quer(q, v1, y1), quer(q, v0, y1), farbe);
      f.viereck(quer(p, v0, y0), quer(p, v0, y1), quer(q, v0, y1), quer(q, v0, y0), farbe);
      f.viereck(quer(p, v1, y1), quer(p, v1, y0), quer(q, v1, y0), quer(q, v1, y1), farbe);
    };
    const holz = ['#6d5038', '#75573d', '#644833'];
    for (let i = 0; i < P.length - 1; i++) {
      const p = P[i], q = P[i + 1];
      if (p.bruecke && q.bruecke) { band(p, q, -1.5, 1.5, -0.7, -0.24, '#8b6a48'); band(p, q, -1.62, -1.45, -0.2, 0.75, '#7a5b3c'); band(p, q, 1.45, 1.62, -0.2, 0.75, '#7a5b3c'); }
      else {
        f.viereck(quer(p, -1.15, -0.2), quer(p, 1.15, -0.2), quer(q, 1.15, -0.2), quer(q, -1.15, -0.2), '#9b9184');
        f.viereck(quer(p, -1.9, -0.6), quer(p, -1.15, -0.2), quer(q, -1.15, -0.2), quer(q, -1.9, -0.6), '#8b8276');
        f.viereck(quer(p, 1.15, -0.2), quer(p, 1.9, -0.6), quer(q, 1.9, -0.6), quer(q, 1.15, -0.2), '#8b8276');
      }
      for (const v of [-0.52, 0.52]) band(p, q, v - 0.055, v + 0.055, -0.12, 0.03, '#70757c');
      const c = 0.16, m = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2, z: (p.z + q.z) / 2, tx: p.tx, tz: p.tz };
      const u = { ...m, x: m.x - p.tx * c, z: m.z - p.tz * c }, w = { ...m, x: m.x + p.tx * c, z: m.z + p.tz * c }, h = holz[i % 3];
      f.viereck(quer(u, -0.95, -0.12), quer(u, 0.95, -0.12), quer(w, 0.95, -0.12), quer(w, -0.95, -0.12), h);
      f.viereck(quer(u, -0.95, -0.24), quer(u, 0.95, -0.24), quer(u, 0.95, -0.12), quer(u, -0.95, -0.12), h);
      f.viereck(quer(w, -0.95, -0.12), quer(w, 0.95, -0.12), quer(w, 0.95, -0.24), quer(w, -0.95, -0.24), h);
    }
    let letzter = -9;
    P.forEach((p, i) => {
      if (!p.bruecke || i - letzter < 7) return;
      letzter = i;
      const g = Math.min(this.welt.hoehe(p.x, p.z), p.y - 1) - 1, h = p.y - 0.7 - g, ry = -Math.atan2(p.tz, p.tx);
      const bock = new Form();
      for (const s of [-1, 1]) bock.koerper(new THREE.BoxGeometry(0.42, h, 0.42), 0, g + h / 2, s * (1.05 + h * 0.05), '#7d5c3c', -s * 0.1);
      for (let y = 1.6; y < h - 0.6; y += 2.6) bock.box(0, g + y, 0, 0.3, 0.3, 2.5 + (h - y) * 0.2, '#8a6845');
      bock.box(0, p.y - 1.05, 0, 0.55, 0.36, 3.3, '#6f5135').box(0, g, 0, 1.3, 1.25, 3.6 + h * 0.1, '#a29b8d');
      const n = bock.p.length;
      f.koerper(bock.geometrie(), p.x, 0, p.z, '#fff', 0, ry, 0);
      for (let k = 0; k < n; k++) f.c[f.c.length - n + k] = bock.c[k];
    });
    if (e.netz) { this.gruppe.remove(e.netz); e.netz.geometry.dispose(); }
    e.netz = f.netz();
    this.gruppe.add(e.netz);
  }

  sichern() {
    const r = v => Math.round(v * 1000) / 1000;
    return {
      nr: this.nr,
      kn: [...this.knoten.values()].map(n => [n.id, r(n.x), r(n.y), r(n.z), n.w, n.seiten, n.stellung, n.fest ? 1 : 0]),
      ka: [...this.kanten.values()].map(e => [e.id, e.a.n, e.a.s, e.b.n, e.b.s, r(e.p1.x), r(e.p1.z), r(e.p2.x), r(e.p2.z), this.bruecken(e), e.fest ? 1 : 0, e.halt ?? -1]),
    };
  }
  laden(d) {
    for (const e of [...this.kanten.values()]) this.entfernen(e);
    this.knoten.clear();
    this.nr = d.nr;
    for (const [id, x, y, z, w, seiten, stellung, fest] of d.kn) this.knoten.set(id, { id, x, y, z, w, seiten, stellung, fest: !!fest });
    for (const [id, an, as, bn, bs, x1, z1, x2, z2, br, fest, halt] of d.ka)
      this.kanteFertig({ id, a: { n: an, s: as }, b: { n: bn, s: bs }, p1: { x: x1, z: z1 }, p2: { x: x2, z: z2 }, br, fest: !!fest, ...(halt >= 0 ? { halt } : {}) });
    this.welt.anpassen(this.kanten.values(), { x0: -300, x1: 300, z0: -300, z1: 300 });
    for (const e of this.kanten.values()) this.zeichnen(e);
  }
}

function griffe(a, ra, b, rb) {
  const d = Math.hypot(b.x - a.x, b.z - a.z);
  const w = Math.acos(klemme(-(ra.x * rb.x + ra.z * rb.z), -1, 1));
  const h = w < 0.05 ? d / 3 : Math.min(d * 0.95, (d * 2 / 3) * Math.tan(w / 4) / Math.sin(w / 2));
  return { p1: { x: a.x + ra.x * h, z: a.z + ra.z * h }, p2: { x: b.x + rb.x * h, z: b.z + rb.z * h } };
}
function abtasten(a, p1, p2, b) {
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
