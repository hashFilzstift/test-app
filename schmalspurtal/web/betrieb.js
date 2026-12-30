// Der Spielteil des Bahnbetriebs: Geld, Strecken kaufen und instand setzen, Züge bestellen, mitfahren. Wird in die Klasse Spiel eingemischt.
import * as THREE from 'three';
import { Bahn, PREIS } from './bahn.js';
import { Leitung, TYPEN, Zug } from './fahrt.js';
import { Flotte } from './fahrzeuge.js';
import { Signalbild } from './signalbild.js';
import { Rauch } from './rauch.js';
import { U } from './ursprung.js';
import { ton } from './ton.js';
import { klemme, misch } from './form.js';

const $ = id => document.getElementById(id), sauber = t => String(t).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`), icon = n => `<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#i-${n}"/></svg>`;
const euro = v => Math.round(v).toLocaleString('de-DE') + ' €', km = m => (m / 1000).toLocaleString('de-DE', { maximumFractionDigits: 1, minimumFractionDigits: 1 }) + ' km', uhrzeit = m => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(Math.floor(m % 60)).padStart(2, '0')}`, dauer = m => m < 60 ? Math.round(m) + ' min' : `${Math.floor(m / 60)} h ${String(Math.round(m % 60)).padStart(2, '0')} min`;
export const STARTGELD = 420000;
const VORLAGEN = [
  { name: 'RE 6 Chemnitz – Leipzig', typ: 're6alt', halte: ['Chemnitz Hbf', 'Burgstädt', 'Narsdorf', 'Geithain', 'Bad Lausick', 'Leipzig Hbf'], takt: 60 },
  { name: 'Fichtelbergbahn', typ: 'dampf', von: 'Cranzahl', nach: 'Oberwiesenthal', takt: 120 },
  { name: 'Lößnitzgrundbahn', typ: 'dampf', von: 'Radebeul Ost', nach: 'Radeburg', takt: 120 },
  { name: 'Weißeritztalbahn', typ: 'dampf', von: 'Freital-Hainsberg', nach: 'Kurort Kipsdorf', takt: 120 },
  { name: 'Zittau – Oybin', typ: 'dampf', von: 'Zittau', nach: 'Oybin', takt: 120 },
];
export const Betrieb = {
  bahnStarten() { this.bahn = new Bahn(this.land, this.gleise, this.strecken); this.gleisbild.bahnSetzen(this.bahn); this.leitung = new Leitung(this, this.bahn); this.flotte = new Flotte(this.szene); this.signale = new Signalbild(this.szene, this.bahn); this.rauch = new Rauch(this.szene); this.geld = STARTGELD; this.auftraege = []; this.kennung(); },
  neuesSpiel() { const alt = this.bahn.an; for (const z of [...this.leitung.zuege]) this.leitung.weg(z); this.bahn.besitz = []; this.bahn.zwei = []; this.bahn.betriebNeu(); this.gleisbild.auffrischen(this.geaendert(alt)); this.leitung.letzte = {}; this.leitung.naechste = 1; this.auftraege = []; this.geld = STARTGELD; this.minute = 9.5 * 60; this.folgt = null; this.geldZeigen(); },
  geaendert(alt) { const l = [], neu = this.bahn.an; for (let i = 0; i < neu.length; i++) if (alt[i] === 2 !== (neu[i] === 2)) l.push(i); return l; },
  geldZeigen() { $('geld').textContent = euro(this.geld); $('geld').classList.toggle('minus', this.geld < 0); },

  // ---------- Speichern ----------
  betriebSichern() { return { geld: Math.round(this.geld), besitz: this.bahn.besitz.map(b => [b.a.name, b.b.name, b.schmal ? 1 : 0, b.fertig ? 0 : Math.round(b.bis * 10) / 10, b.ids]), kennung: this.kennung(), zwei: this.bahn.zwei.map(z => [z.a.name, z.b.name, z.schmal ? 1 : 0, z.fertig ? 0 : Math.round(z.bis * 10) / 10]), auftraege: this.auftraege.map(a => ({ ...a, halte: a.halte.map(h => h.name) })), leitung: this.leitung.sichern() }; },
  kennung() { return this.kenn ??= [this.land.stand, this.gleise.kanten.length, this.strecken.kanten.length].join('|'); },
  betriebLaden(d) {
    const N = new Map(this.strecken.halte.map(h => [h.name, h])), passt = d.kennung === this.kennung() && this.bahn.zwei.every((z, i) => (d.zwei ?? [])[i]?.[0] === z.a.name && d.zwei[i][1] === z.b.name && !d.zwei[i][3]), alt = this.bahn.an; this.geld = d.geld; this.bahn.besitz = [];
    for (const [a, b, s, bis, ids] of d.besitz) { const A = N.get(a), C = N.get(b); if (!A || !C) continue; const i = passt ? ids : this.strecken.weg(A, C)?.weg.map(([k]) => k); if (i) this.bahn.besitz.push({ a: A, b: C, ids: i, schmal: !!s, fertig: !bis, bis }); }
    this.bahn.betriebNeu(); for (const [a, b, s, bis] of d.zwei ?? []) { const z = { a: N.get(a), b: N.get(b), schmal: !!s, bis, fertig: false }; if (!z.a || !z.b || this.bahn.zwei.some(q => q.a === z.a && q.b === z.b && q.schmal === z.schmal)) continue; this.bahn.zwei.push(z); if (!bis) { const E = this.bahn.ausbauGleise(z), e = this.bahn.ausbauFertig(z); for (const q of e.steige) this.gleisbild.steigDazu(q); this.welt.neuAn([...E, ...e.neu]); this.gleisbild.auffrischen([...E, ...e.neu]); } } this.gleisbild.auffrischen(this.geaendert(alt)); this.auftraege = (d.auftraege ?? []).map(a => ({ ...a, halte: a.halte.map(n => N.get(n)) })).filter(a => a.halte.every(Boolean)); this.leitung.laden(d.leitung, passt); this.geldZeigen();
  },

  // ---------- Ablauf ----------
  betriebTick(dt) {
    const L = this.leitung, B = this.bahn; L.tick(dt, this.minute); this.ausbauPruefen();
    const offen = B.besitz.filter(b => !b.fertig); if (offen.length) { const b = offen.find(q => !q.wege); if (b) b.wege = B.wege(b.a, b.b, b.schmal); const da = offen.filter(q => q.wege && this.minute >= q.bis); if (da.length) { const alt = B.an; for (const q of da) q.fertig = true; B.betriebNeu(); this.gleisbild.auffrischen(this.geaendert(alt)); if (da.length === offen.length) { this.melden(da.length > 1 ? 'Alle Strecken sind in Betrieb' : `${da[0].a.name} – ${da[0].b.name} ist in Betrieb`, 'bau', 3200); ton.bauen(); this.auftraegeAusfuehren(); } this.sichern(); if (this.blatt === 'abschnitt' && this.markiert?.P) this.zeigeAbschnitt(this.markiert, true); } }
    this.blattUhr = (this.blattUhr ?? 0) + 1; if (this.blattUhr > 30) { this.blattUhr = 0; if (this.blatt === 'zug') this.zugStand(); else if (this.blatt === 'zuege') this.zuegeStand(); }
  },
  einnahme(n, z) { this.geld += n; this.geldZeigen(); if (z.weit < 500 && this.zeit < 6) ton.muenze(); },
  abfahrt(z) { if (z.weit < 700 && this.zeit < 6) ton.pfiff(z.T.dampf ? 'dampf' : 'diesel'); },
  auftraegeAusfuehren() { for (const a of [...this.auftraege]) { this.auftraege.splice(this.auftraege.indexOf(a), 1); const r = this.leitung.neu(a.typ, a.halte, a.takt, this.minute); if (r.z) { this.melden(`${r.z.name} steht in ${a.halte[0].name} bereit`, 'zug' + r.z.id, 3600); this.folgen(r.z); } else { this.geld += TYPEN[a.typ].preis; this.geldZeigen(); this.melden(`Zug erstattet: ${r.fehler}`, 'erstattet', 5000); } } },
  betriebZeichnen(dt) {
    const Z = this.leitung.zuege; this.flotte.zeichnen(Z, this.blick); this.signale.aktuell(this.blick, Z);
    // Rauch und Geräusche der nächsten Züge
    let laut = 0, tempo = 0; for (const z of Z) { if (!(z.weit < 1200)) continue; const an = z.fahrt ? 0.25 + (z.last ?? 0) * 0.75 : 0.12;
      if (z.T.dampf) { z.rauchUhr = (z.rauchUhr ?? 0) + dt * (0.6 + z.v * 0.9 * (0.4 + (z.last ?? 0))); if (z.rauchUhr > 0.35 && z.weit < 700) { z.rauchUhr = 0; const a = [], b = []; z.fahrzeug(0, a, b); const dx = a[0] - b[0], dz = a[2] - b[2], l = Math.hypot(dx, dz) || 1, m = 3.55; this.rauch.puff({ x: (a[0] + b[0]) / 2 + dx / l * m - U.x, y: (a[1] + b[1]) / 2 + 3.7, z: (a[2] + b[2]) / 2 + dz / l * m - U.z }, { x: 0, y: 1.6 + an * 3, z: 0 }, { gr: 0.4, wachs: 1.7 + an * 0.7, dunkel: 0.55 + an * 0.4, dicht: 0.36 + an * 0.52, ende: 4 + an * 4 }); if (z.weit < 260 && z.v > 0.3 && this.zeit < 6) ton.stoss(300 + z.v * 20, 0.16, 0.1 * an * (1 - z.weit / 300), 1); } }
      else { const s = Math.max(0, 1 - z.weit / 420) ** 1.5 * an; if (s > laut) { laut = s; tempo = z.v; } } }
    ton.diesel(this.zeit < 6 ? laut : laut * 0.4, tempo); this.rauch.aktuell(dt);
  },
  /** Kamera folgt einem Zug. */
  folgen(z) { if (this.karte.offen) this.karte.zu(); this.schliessen(); this.flugEnde(); const p = z.mitte([]); this.springen(p[0], p[2], 90); this.kam.neig = 0.3; const q = z.bei(z.s, []); this.kam.dreh = Math.atan2(-q[3], -q[4]) + 2.6; this.folgt = z; this.folgeKurs = Math.atan2(q[3], q[4]); this.vollLaden(); $('flug').hidden = false; document.body.classList.add('fliegt'); $('f-ende').textContent = 'Fertig'; },
  folgeStellen(dt) {
    const z = this.folgt, k = this.kam; if (!this.leitung.zuege.includes(z)) return this.flugEnde(); const p = z.umweg ? z.aufWeg(z.umweg.s, this.fp ??= []) : z.bei(z.s - z.lang * 0.3, this.fp ??= []); if (z.umweg || this.folgeWeich > 0) { this.folgeWeich = z.umweg ? 3 : this.folgeWeich - dt; const f = dt ? Math.min(1, dt * 1.6) : 1; k.x = misch(k.x, p[0], f); k.z = misch(k.z, p[2], f); k.y = misch(k.y, p[1] + 2, f); p[3] = Math.sin(this.folgeKurs); p[4] = Math.cos(this.folgeKurs); } else { k.x = p[0]; k.z = p[2]; } k.y = dt ? misch(k.y, p[1] + 2, Math.min(1, dt * 5)) : p[1] + 2;
    let d = Math.atan2(p[3], p[4]) - this.folgeKurs; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; if (Math.abs(d) < 0.6) k.dreh += d; this.folgeKurs += d;
    const h = z.hier(), t = z.fahrt ? `${Math.round(z.v * 3.6)} km/h, an ${uhrzeit(z.sollAn())}${z.spaet >= 1 ? ` (+${Math.round(z.spaet)})` : ''}` : z.text; if ($('f-text').textContent !== t) $('f-text').textContent = t; const s = z.fahrt ? `${z.T.kurz} → ${h.name}` : `${z.T.kurz}: ${h.name}`; if ($('f-ziel').textContent !== s) $('f-ziel').textContent = s;
  },

  // ---------- Strecken kaufen ----------
  /** Alle Abschnitte zwischen zwei Bahnhöfen, die noch nicht gehören. */
  angebot(a, b) {
    const S = this.strecken, B = this.bahn, w = S.weg(a, b); if (!w) return null; const ab = [], ids = new Set(); let meter = 0, neu = 0, preis = 0; const da = new Set();
    for (const [i] of w.weg) { const e = S.kanten[i]; meter += e.meter; if (da.has(i)) continue; const q = B.abschnitt(e) ?? (ab.at(-1) ? null : { a, b, ids: [i], schmal: e.schmal }); if (!q) { ab.at(-1).ids.push(i); ids.add(i); continue; } for (const k of q.ids) da.add(k); if (q.ids.every(k => B.kStand[k])) continue; ab.push({ a: q.a, b: q.b, ids: [...q.ids], schmal: q.schmal }); for (const k of q.ids) ids.add(k); }
    for (const i of ids) if (!B.kStand[i]) { const k = S.kanten[i]; neu += k.meter; preis += k.meter / 1000 * (k.schmal ? PREIS.schmal : k.gleise > 1 ? PREIS.zwei : PREIS.eins); } return { a, b, ab, ids: [...ids], meter, neu, preis: Math.round(preis / 100) * 100, schmal: w.schmal };
  },
  streckeKaufen(o) { if (this.geld < o.preis) { this.melden('Dafür fehlt Geld'); return false; } this.geld -= o.preis; this.geldZeigen(); let t = 0; for (const q of o.ab) { t += 1 + q.ids.reduce((s, k) => s + this.strecken.kanten[k].meter, 0) / 1000 * 0.35; this.bahn.besitz.push({ ...q, bis: this.minute + 2 + t, fertig: false }); } const alt = this.bahn.kStand; for (const q of this.bahn.besitz) if (!q.fertig && !q.wege) q.wege = undefined; this.standNeu(); ton.bauen(); this.vorschau = null; this.sichern(); return true; },
  /** Nur der Streckenstand für die Karte; die Fahrwege kommen nach und nach dazu. */
  standNeu() { const K = this.bahn.kStand; for (const b of this.bahn.besitz) for (const i of b.ids) K[i] = Math.max(K[i], b.fertig ? 2 : 1); this.bahn.nr++; },
  fertigUm() { return Math.max(...this.bahn.besitz.filter(b => !b.fertig).map(b => b.bis)); },
  ausbauKaufen(p) { if (this.geld < p.preis) return this.melden('Dafür fehlt Geld'); this.geld -= p.preis; this.geldZeigen(); this.bahn.zwei.push({ a: p.a, b: p.b, schmal: p.schmal, bis: this.minute + 4 + p.meter / 1000, fertig: false }); ton.bauen(); this.melden(`Zweites Gleis fertig um ${uhrzeit(this.bahn.zwei.at(-1).bis)}`, 'ausbau', 3600); this.sichern(); },
  /** Setzt das zweite Gleis ein, sobald die Strecke gerade frei ist. */
  ausbauPruefen() {
    const B = this.bahn, z = B.zwei.find(q => !q.fertig && this.minute >= q.bis); if (!z) return; const E = B.ausbauGleise(z); if (this.leitung.belegt(E)) { z.bis = this.minute + 0.3; return; } const e = B.ausbauFertig(z); for (const b of e.steige) this.gleisbild.steigDazu(b); for (const i of e.neu) E.add(i); this.leitung.umgebaut(E); this.welt.neuAn([...E]); this.gleisbild.auffrischen([...E]); this.melden(`${z.a.name} – ${z.b.name} ist zweigleisig`, 'zwei', 3600); this.sichern();
  },
  zeigeAngebot(a, b) {
    const o = this.offerte = this.angebot(a, b); if (!o) return this.melden('Dorthin führt von hier kein Gleis'); if (!o.ab.length) return this.melden('Diese Strecke gehört dir schon'); this.vorschau = o.ids; this.markiert = null;
    if (this.karte.offen) { const x = o.ids.map(i => this.strecken.mitte(this.strecken.kanten[i])), x0 = Math.min(...x.map(p => p.x)), x1 = Math.max(...x.map(p => p.x)), z0 = Math.min(...x.map(p => p.z)), z1 = Math.max(...x.map(p => p.z)); this.karte.x = (x0 + x1) / 2; this.karte.m = klemme(Math.min(innerWidth * 0.8 / Math.max(3000, x1 - x0), innerHeight * 0.4 / Math.max(3000, z1 - z0)), 0.0015, 0.03); this.karte.z = (z0 + z1) / 2 + innerHeight * 0.2 / this.karte.m; }
    const z = (n, v) => `<div><span>${n}</span><b>${v}</b></div>`; this.zeigen('angebot', this.kopfzeile(`${a.name} – ${b.name}`, 'Strecke kaufen und instand setzen') + `<div class="messwerte">${z('Länge der Verbindung', km(o.meter))}${z('Davon zu kaufen', `${km(o.neu)}, ${o.ab.length} ${o.ab.length > 1 ? 'Abschnitte' : 'Abschnitt'}`)}${z('Spurweite', o.schmal ? '750 mm' : '1435 mm')}${z('Dein Geld', euro(this.geld))}</div><div class="reihe"><button class="gross" data-t="kaufStrecke" ${this.geld < o.preis ? 'disabled' : ''}>${this.geld < o.preis ? 'Kostet ' + euro(o.preis) : 'Kaufen für ' + euro(o.preis)}</button></div>`);
  },

  // ---------- Züge ----------
  zugKaufen(typ, halte, takt, zahl = 1) {
    const T = TYPEN[typ], l = []; for (let i = 0; i < zahl; i++) { if (this.geld < T.preis) { this.melden('Dafür fehlt Geld'); break; } const r = this.leitung.neu(typ, i % 2 ? [...halte].reverse() : halte, takt, this.minute); if (!r.z) { this.melden(r.fehler, 'zugfehler', 4200); break; } this.geld -= T.preis; l.push(r.z); } this.geldZeigen(); if (l.length) this.sichern(); return l;
  },
  halteZwischen(a, b, schmal) { const S = this.strecken, w = S.weg(a, b), l = [a]; if (!w || w.schmal !== !!schmal) return null; for (const [k, r] of w.weg) { const e = S.kanten[k], n = S.knoten[r > 0 ? e.b : e.a]; if (n.name && n !== l.at(-1) && this.bahn.steige(n, schmal).length) l.push(n); } if (l.at(-1) !== b) l.push(b); return l; },
  vorlagen() { return VORLAGEN.map(v => { const N = n => this.halt(n), halte = v.halte ? v.halte.map(N) : this.halteZwischen(N(v.von), N(v.nach), TYPEN[v.typ].schmal); if (!halte || halte.some(h => !h)) return null; const o = this.angebot(halte[0], halte.at(-1)); return o && { ...v, halte, o, preis: o.preis + TYPEN[v.typ].preis }; }).filter(Boolean); },
  zeigeZuege() {
    this.markiert = null; const Z = this.leitung.zuege, bau = this.bahn.besitz.some(b => !b.fertig), V = this.vorlagenListe = Z.length > 6 ? [] : this.vorlagen().filter(v => !Z.some(z => z.halte[0] === v.halte[0] && z.halte.at(-1) === v.halte.at(-1)) && !this.auftraege.some(a => a.halte[0] === v.halte[0]));
    this.zeigen('zuege', this.kopfzeile('Züge', Z.length ? `${Z.length} ${Z.length > 1 ? 'Züge' : 'Zug'} im Einsatz` : 'Noch kein Zug im Einsatz') + (bau ? `<p class="hin">${icon('bau')} Strecken werden instand gesetzt, fertig um ${uhrzeit(this.fertigUm())}.${this.auftraege.length ? ' Danach fährt der bestellte Zug los.' : ''}</p>` : '')
      + `<div class="zugliste">${Z.map((z, i) => `<button data-t="zug" data-w="${z.id}"><i style="background:${z.farbe}"></i><span><b>${sauber(z.name)}</b><small id="zs-${z.id}"></small></span></button>`).join('')}</div><div class="reihe"><button class="gross" data-t="zugNeu">Zug kaufen</button></div>${V.length ? `<h3>Fertige Vorschläge: Strecke und Zug zusammen</h3><div class="zugliste">${V.map((v, i) => `<button data-t="vorlage" data-w="${i}" ${this.geld < v.preis ? 'disabled' : ''}><i style="background:${TYPEN[v.typ].farbe}"></i><span><b>${sauber(v.name)}</b><small>${km(v.o.meter)}, ${sauber(TYPEN[v.typ].name)}, ${euro(v.preis)}</small></span></button>`).join('')}</div>` : ''}`); this.zuegeStand();
  },
  zuegeStand() { for (const z of this.leitung.zuege) { const e = $('zs-' + z.id); if (e) e.textContent = `${z.halte[0].name} – ${z.halte.at(-1).name} · ${z.text || 'Steht'}${z.spaet >= 1 ? `, +${Math.round(z.spaet)} min` : ''}`; } },
  vorlageKaufen(v) { if (this.geld < v.preis) return this.melden('Dafür fehlt Geld'); if (v.o.ab.length && !this.streckeKaufen(v.o)) return; const T = TYPEN[v.typ]; this.geld -= T.preis; this.geldZeigen(); this.auftraege.push({ typ: v.typ, halte: v.halte, takt: v.takt }); if (!this.bahn.besitz.some(b => !b.fertig)) this.auftraegeAusfuehren(); else { this.melden(`Gekauft. Fertig um ${uhrzeit(this.fertigUm())}, der Zeitraffer hilft`, 'gekauft', 4200); const h = v.halte[0]; this.schliessen(); this.karte.zu(); this.springen(h.x, h.z, 150); this.vollLaden(); } this.sichern(); },
  zeigeZug(z) { ton.klick(); this.markiert = z; this.zeigen('zug', this.kopfzeile(z.name, z.T.text) + `<p class="stand" id="z-stand"></p><div class="reihe"><button class="gross" data-t="mitfahren">Mitfahren</button><button data-t="zugHalt">${z.steht ? 'Weiterfahren' : 'Anhalten'}</button></div><h3>Fahrplan, alle ${dauer(z.umlauf ?? 0)}</h3><div class="plan" id="z-plan"></div><div class="messwerte" id="z-werte"></div><div class="reihe"><button data-t="zugDoppelt">Zweiten Zug dazu, ${euro(z.T.preis)}</button><button data-t="zugWeg">Verkaufen, ${euro(z.T.preis * 0.6)}</button></div>`); this.zugStand(); },
  zugStand() {
    const z = this.markiert; if (!(z instanceof Zug) || !$('z-stand')) return; $('z-stand').textContent = z.text + (z.v > 0.3 ? `, ${Math.round(z.v * 3.6)} km/h` : '') + (z.spaet >= 1 ? `, ${Math.round(z.spaet)} min Verspätung` : ''); if (!z.an) return;
    const n = z.halte.length, rueck = z.i >= n || z.i === n - 1 && !z.fahrt, i0 = rueck ? n - 1 : 0; $('z-plan').innerHTML = z.halte.map((_, q) => { const i = i0 + q, h = z.hier(i), hier = z.i === i || z.i === 0 && !z.fahrt && i === 0; return `<div${hier ? ' class="jetzt"' : ''}><span>${sauber(h.name)}</span><b>${uhrzeit(z.basis + z.runde * z.umlauf + (q === n - 1 ? z.an[i] : z.ab[i]))}</b></div>`; }).join('');
    const w = (a, b) => `<div><span>${a}</span><b>${b}</b></div>`; $('z-werte').innerHTML = w('Fahrgäste', `${z.gaeste.reduce((s, g) => s + g[1], 0)} von ${z.T.plaetze}`) + w('Verdient', euro(z.verdient)) + w('Gefahren', km(z.gefahren));
  },
  // ---------- Zug kaufen ----------
  zeigeZugNeu(neu = {}) {
    const N = this.zn = { typ: 're6alt', takt: 60, zahl: 1, ...(this.zn ?? {}), ...neu }, T = TYPEN[N.typ], s = T.schmal; if (N.von && !this.bahn.gehoert(N.von, s)) N.von = N.nach = null; if (N.nach && !this.bahn.gehoert(N.nach, s)) N.nach = null;
    let halte = null, info = '', geht = false; if (N.von && N.nach && N.von !== N.nach) { const w = this.halteZwischen(N.von, N.nach, s), key = N.von.id + '-' + N.nach.id + '-' + N.typ; if (N.key !== key) { N.key = key; N.wahl = new Set((w ?? []).filter((h, i) => s || !i || i === w.length - 1 || h.kat < 3.6 || VORLAGEN[0].halte.includes(h.name)).map(h => h.id)); } halte = w; if (!w) info = 'Zwischen diesen Bahnhöfen gibt es keine durchgehende Strecke dieser Spurweite.'; else { const l = w.filter((h, i) => !i || i === w.length - 1 || N.wahl.has(h.id)), e = this.entwurf(N.typ, l, N.takt); N.halte = l; if (e.fehler) info = e.fehler; else { geht = true; N.voll = Math.max(1, Math.round(e.umlauf / N.takt)); N.zahl = Math.min(N.zahl, N.voll); info = `Fahrzeit ${dauer(e.an[l.length - 1])}. Ein Zug fährt alle ${dauer(e.umlauf)} hin und zurück.${N.voll > 1 ? ` Für den vollen Takt brauchst du ${N.voll} Züge.` : ''}`; } } }
    const chip = (t, w, an, x) => `<button data-t="${t}" data-w="${w}" aria-pressed="${an}">${x}</button>`; const oben = $('blatt').scrollTop, war = this.blatt === 'zugneu';
    this.zeigen('zugneu', this.kopfzeile('Zug kaufen', 'Dein Geld: ' + euro(this.geld)) + `<div class="zugliste">${Object.entries(TYPEN).map(([k, t]) => `<button data-t="znTyp" data-w="${k}" aria-pressed="${k === N.typ}"><i style="background:${t.farbe}"></i><span><b>${sauber(t.name)}</b><small>${euro(t.preis)}, ${t.plaetze} Plätze, ${t.kmh} km/h</small></span></button>`).join('')}</div><h3>Von und nach</h3><div class="wahl"><button data-t="znOrt" data-w="von"><span>Von</span><b>${N.von ? sauber(N.von.name) : 'wählen'}</b></button><button data-t="znOrt" data-w="nach"><span>Nach</span><b>${N.nach ? sauber(N.nach.name) : 'wählen'}</b></button></div>${halte && halte.length > 2 ? `<h3>Halte unterwegs</h3><div class="chips">${halte.slice(1, -1).map(h => chip('znHalt', h.id, N.wahl.has(h.id), sauber(h.name))).join('')}</div>` : ''}<h3>Takt</h3><div class="wahl drei">${[30, 60, 120].map(t => chip('znTakt', t, t === N.takt, `${t} min`)).join('')}</div>${geht && N.voll > 1 ? `<h3>Anzahl</h3><div class="wahl drei">${[1, 2, 3].filter(i => i <= N.voll).map(i => chip('znZahl', i, i === N.zahl, i + (i > 1 ? ' Züge' : ' Zug'))).join('')}</div>` : ''}${info ? `<p class="hin">${sauber(info)}</p>` : N.von ? '' : `<p class="hin">Zur Wahl stehen Bahnhöfe an deinen Strecken in Betrieb.</p>`}<div class="reihe"><button class="gross" data-t="znKauf" ${geht && this.geld >= T.preis * N.zahl ? '' : 'disabled'}>Kaufen für ${euro(T.preis * N.zahl)}</button></div>`); if (war) $('blatt').scrollTop = oben;
  },
  entwurf(typ, halte, takt) { const z = new Zug(this.leitung, { typ, id: -1, name: '', halte, takt }), l = []; for (const [k, q] of z.halteplatz(0)) if (this.bahn.an[k >> 1] === 2) l.push({ k, d: this.bahn.laenge(k) - q.u, mal: 0 }, { k: k ^ 1, d: Math.max(0, q.u - z.lang), mal: 0 }); if (!l.length) return { fehler: `In ${halte[0].name} ist kein Bahnsteiggleis in Betrieb.` }; return z.planen(l) ? z : { fehler: `Von ${z.fehlt[0].name} nach ${z.fehlt[1].name} fehlt eine Strecke in Betrieb.` }; },
  zeigeZnOrt(was) {
    const s = TYPEN[this.zn.typ].schmal, l = this.treffer = this.strecken.halte.filter(h => this.bahn.gehoert(h, s)).sort((a, b) => a.wert - b.wert || a.name.localeCompare(b.name, 'de')); this.znWas = was;
    this.zeigen('znort', this.kopfzeile(was === 'von' ? 'Startbahnhof' : 'Zielbahnhof', l.length ? 'Bahnhöfe an deinen Strecken' : 'Du hast noch keine passende Strecke in Betrieb') + (l.length ? `<div class="halte">${l.map((h, i) => `<button data-t="znHier" data-w="${i}"><span>${sauber(h.name)}</span></button>`).join('')}</div>` : `<p class="hin">Kaufe zuerst eine Strecke: Karte öffnen, Bahnhof antippen, „Strecke kaufen nach …“. Oder nimm unter „Züge“ einen fertigen Vorschlag.</p><div class="reihe"><button data-t="zuege">Zu den Vorschlägen</button></div>`));
  },
  betriebTaste(t, w, m) {
    const N = this.zn; ({
      zuege: () => this.zeigeZuege(), zug: () => this.zeigeZug(this.leitung.zug(+w)), zugNeu: () => this.zeigeZugNeu(), vorlage: () => this.vorlageKaufen(this.vorlagenListe[+w]), mitfahren: () => this.folgen(m), zugHalt: () => { m.steht = !m.steht; if (m.steht && m.fahrt) this.melden(`${m.name} hält am nächsten Bahnhof`); this.leitung.nr++; this.zeigeZug(m); this.sichern(); },
      zugDoppelt: () => { const l = this.zugKaufen(m.typ, m.halte, m.takt); if (l[0]) { this.melden(`${l[0].name} fährt um ${uhrzeit(l[0].basis)} los`); this.zeigeZug(l[0]); } }, zugWeg: () => { if (this.sicherWeg !== m) { this.sicherWeg = m; this.melden('Zum Verkaufen noch einmal tippen'); setTimeout(() => { this.sicherWeg = null; }, 3500); return; } this.leitung.weg(m); this.geld += m.T.preis * 0.6; this.geldZeigen(); this.flugEnde(); this.zeigeZuege(); this.sichern(); },
      znTyp: () => this.zeigeZugNeu({ typ: w }), znOrt: () => this.zeigeZnOrt(w), znHier: () => this.zeigeZugNeu({ [this.znWas]: this.treffer[+w] }), znTakt: () => this.zeigeZugNeu({ takt: +w }), znZahl: () => this.zeigeZugNeu({ zahl: +w }), znHalt: () => { const i = +w; if (N.wahl.has(i)) N.wahl.delete(i); else N.wahl.add(i); this.zeigeZugNeu(); },
      znKauf: () => { const l = this.zugKaufen(N.typ, N.halte, N.takt, N.zahl); if (l.length) { this.folgen(l[0]); this.melden(`${l[0].name} fährt um ${uhrzeit(l[0].basis)} los`, 'kauf', 3600); } }, kaufStrecke: () => { if (this.streckeKaufen(this.offerte)) { this.schliessen(); this.melden(`Gekauft. In Betrieb um ${uhrzeit(this.fertigUm())}`, 'gekauft', 3600); } }, kaufAusbau: () => { const q = this.bahn.abschnitt(m), p = q && this.bahn.ausbauPlan(q); if (p) { this.ausbauKaufen(p); this.schliessen(); } }, kaufNach: () => this.zeigeSuche(m, true), kaufAbschnitt: () => { const q = this.bahn.abschnitt(m); if (q) this.zeigeAngebot(q.a, q.b); }, zugHier: () => { const s = !this.bahn.gehoert(m, false); this.zeigeZugNeu({ typ: s ? 'dampf' : this.zn && !TYPEN[this.zn.typ].schmal ? this.zn.typ : 're6alt', von: m, nach: null }); },
    })[t]?.();
  },
};
