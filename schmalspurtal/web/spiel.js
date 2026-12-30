// Spielablauf, Kamera, Eingabe und Anzeige.
import * as THREE from 'three';
import { Form, Blick, klemme, misch } from './form.js';
import { Welt, GUETER, BETRIEBE } from './welt.js';
import { Netz } from './gleis.js';
import { Markt } from './markt.js';
import { Karte } from './karte.js';
import { Zug, Leitung, LOKS, WAGEN } from './zug.js';
import { Flotte } from './modelle.js';
import { Himmel } from './himmel.js';
import { Rauch } from './rauch.js';
import { Signale } from './signale.js';
import { Tageslauf } from './licht.js';
import { uhrzeit, dauer, REGELN, TAKTE } from './fahrplan.js';
import { masse, weichenstrasse, weichenstrasseWeg, weichenLoesen, gleisPlanen, gleisBauen, laengePlanen, laengeBauen, kreuzungPlanen, kreuzungBauen } from './ausbau.js';
import { parallelPlanen, parallelBeste } from './parallel.js';
import { texturenErzeugen, stoffStufe, uni } from './stoffe.js';
import { ton } from './ton.js';

const $ = id => document.getElementById(id);
const euro = v => Math.round(v).toLocaleString('de-DE') + ' €';
const SCHLUESSEL = 'schmalspurtal1';
const nativ = window.webkit?.messageHandlers?.spiel;
const melde = m => { try { nativ?.postMessage(m); } catch { /* läuft nicht in der App */ } };
const sauber = t => String(t).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`); // selbst vergebene Namen
const icon = n => `<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#i-${n}"/></svg>`;

// Grafikstufen: Auflösung, Schattenkarte, Schattenweite, Spiegelung, Gras, Weite der feinen Bäume und Gleise
const STUFEN = {
  hoch: { name: 'Hoch', dpr: 2, schatten: 2048, spiegel: 0.5, gras: 6500, baum: 85, gleis: 70, wald: 560, lampen: 14, takt: 1 },
  mittel: { name: 'Mittel', dpr: 1.5, schatten: 1536, spiegel: 0.35, gras: 2500, baum: 55, gleis: 45, wald: 440, lampen: 8, takt: 2 },
  niedrig: { name: 'Niedrig', dpr: 1.15, schatten: 1024, spiegel: 0, gras: 0, baum: 26, gleis: 26, wald: 320, lampen: 4, takt: 3 },
};
const REIHE = Object.keys(STUFEN);

const AUFTRAEGE = [
  { text: 'Verbinde den Forst mit dem Sägewerk', geld: 4000, stand: s => s.netz.verbunden(s.welt.betriebe[0], s.welt.betriebe[1]) ? 1 : 0, ziel: 1 },
  { text: 'Kaufe einen Zug mit Rungenwagen', geld: 1500, stand: s => s.zuege.some(z => z.wagen.some(w => w.art === 'rungen')) ? 1 : 0, ziel: 1 },
  { text: 'Bring Holz ins Sägewerk', geld: 5000, stand: s => s.stat.holz, ziel: 40 },
  { text: 'Lass einen Zug nach Fahrplan fahren', geld: 2000, stand: s => s.zuege.some(z => z.auto && z.plan.length > 1) ? 1 : 0, ziel: 1 },
  { text: 'Bring Bretter in ein Dorf', geld: 8000, stand: s => s.stat.bretter, ziel: 40 },
  { text: 'Befördere Fahrgäste zwischen den Dörfern', geld: 10000, stand: s => s.stat.personen, ziel: 100 },
  { text: 'Liefere Stein in ein Dorf', geld: 10000, stand: s => s.stat.stein, ziel: 80 },
  { text: 'Liefere Kohle in ein Dorf', geld: 12000, stand: s => s.stat.kohle, ziel: 100 },
  { text: 'Verdiene insgesamt 150.000 €', geld: 25000, stand: s => Math.round(s.stat.umsatz), ziel: 150000 },
  { text: 'Entdecke neue Orte außerhalb des Tals', geld: 15000, stand: s => s.welt.betriebe.filter(b => b.gebiet).length, ziel: 3 },
  { text: 'Baue einen eigenen Bahnhof', geld: 10000, stand: s => s.welt.betriebe.some(b => b.eigen && !b.weg) ? 1 : 0, ziel: 1 },
  { text: 'Grabe einen Tunnel', geld: 15000, stand: s => [...s.netz.kanten.values()].some(e => e.tu?.length) ? 1 : 0, ziel: 1 },
  { text: 'Baue ein Lagerhaus', geld: 15000, stand: s => s.welt.betriebe.some(b => b.lagerhaus && !b.weg) ? 1 : 0, ziel: 1 },
  { text: 'Schließe zehn Orte an dein Netz an', geld: 50000, stand: s => s.welt.betriebe.filter(b => !b.weg && !b.eigen && b.enden?.some(k => s.netz.knoten.get(k)?.seiten.every(q => q.length))).length, ziel: 10 },
  { text: 'Lass eine Linie im Takt fahren', geld: 20000, stand: s => s.zuege.some(z => z.auto && z.takt && z.plan.length > 1) ? 1 : 0, ziel: 1 },
  { text: 'Verdiene insgesamt 1.000.000 €', geld: 100000, stand: s => Math.round(s.stat.umsatz), ziel: 1000000 },
];

/** Übernimmt einen Ausbau aus dem Spielstand. */
const groesse = (b, g, l, v) => { if (v) b.vs = v; if (g && g !== 2) b.gleiseZahl = g; if (l && l !== 44) b.laenge = l; if (b.gleiseZahl || b.laenge) masse(b); };

class Spiel {
  constructor() {
    this.renderer = new THREE.WebGLRenderer({ canvas: $('bild'), antialias: true, powerPreference: 'high-performance' });
    const r = this.renderer;
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 0.92;
    r.info.autoReset = false;
    texturenErzeugen();
    this.szene = new THREE.Scene();
    this.auge = new THREE.PerspectiveCamera(46, 1, 0.3, 3200);
    this.auge.layers.enable(1); // Gras; fehlt im Spiegelbild
    this.himmel = new Himmel(r, this.szene); this.rauch = new Rauch(this.szene); this.flotte = new Flotte(this.szene); this.leitung = new Leitung(this); this.signale = new Signale(this.szene); this.tageslauf = new Tageslauf(this); this.markt = new Markt(this); this.karte = new Karte(this); this.karte.neu();
    this.sicht = new THREE.Frustum(); this.blick = new Blick(); this.messung = { bilder: 0, zeit: 0, ruhe: 3 }; this.zeigeFps = false; this.immerTag = false; this.stufe = 'hoch';
    const g = this.gespeichert()?.grafik; if (g && STUFEN[g.stufe]) { this.stufe = g.stufe; this.zeigeFps = !!g.fps; this.immerTag = !!g.tag; }
    this.kam = { x: 0, z: 0, y: 6, weit: 150, dreh: 0.6, neig: 0.72, art: 'frei', off: 0 };
    this.laeuft = false; this.zeit = 1; this.modus = 'schau'; this.blatt = null;
    this.meldungen = new Map();
    this.weichenKn = []; this.enden = [];
    this.breite = innerWidth; this.hoehe = innerHeight;
    this.neueWelt((Math.random() * 1e9) | 0);
    this.eingabe(); this.knoepfe();
    addEventListener('resize', () => this.groesse()); this.grafik(this.stufe);
    let vor = performance.now();
    const lauf = t => { const echt = (t - vor) / 1000, dt = Math.min(0.05, echt); vor = t; this.messen(echt); if (!this.pruefung) { const a = performance.now(); this.bild(dt); this.messung.rechnen = (this.messung.rechnen ?? 0) + performance.now() - a; } requestAnimationFrame(lauf); };
    requestAnimationFrame(lauf);
    setInterval(() => this.sichern(), 8000);
    addEventListener('pagehide', () => this.sichern());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.sichern(); });
    $('weiter').hidden = !this.gespeichert();
  }

  // ---------- Spielstand ----------
  neueWelt(seed, d = null) {
    if (this.welt) { this.welt.leeren(); for (const g of [this.welt.gruppe, this.netz.gruppe]) { this.szene.remove(g); } this.netz.gruppe.traverse(o => { o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); }); }
    this.welt = new Welt(seed, this.szene, d && this.talAus(d));
    this.netz = new Netz(this.welt, this.szene);
    for (const b of this.welt.betriebe) { this.netz.bahnhof(b); for (const g of Object.keys(BETRIEBE[b.art].gibt)) b.lager[g] = 20; }
    Object.assign(this, { zuege: [], zugNr: 1, geld: 45000, frei: false, auftrag: 0, stat: { holz: 0, bretter: 0, personen: 0, stein: 0, kohle: 0, umsatz: 0 }, bau: null, weg: null, bhf: null, pinsel: null, gewaehlt: null });
    this.markt.uhr = 0; this.minute = 7.5 * 60; this.rang = 0; this.karte.neu(); this.erkundet = null;
    const a = this.welt.betriebe[0], b = this.welt.betriebe[1];
    Object.assign(this.kam, { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, art: 'frei', weit: 190, neig: 0.4, dreh: Math.atan2(b.x - a.x, b.z - a.z) + 0.35 });
    for (const o of this.welt.betriebe) this.karte.erkunden(o.x, o.z, 260);
    if (d) this.standLaden(d);
    this.welt.anpassen(null, { x0: -1e9, x1: 1e9, z0: -1e9, z1: 1e9 });
    this.schilder(); this.grafik(this.stufe);
    this.kam.y = Math.max(0, this.welt.hoehe(this.kam.x, this.kam.z)); this.kameraStellen(0); this.sichtNeu(); this.welt.vollLaden(this.auge, this.sicht);
  }
  /** Lage der Startorte: Neue Stände speichern sie, bei alten ergibt sie sich aus den Bahnhofsgleisen. */
  talAus(d) {
    if (d.tal) return { orte: d.tal.map(([x, z, w, y, ort]) => ({ x, z, w, y, ort })) };
    const K = new Map(d.netz.kn.map(k => [k[0], k])), orte = [];
    for (const e of d.netz.ka) { const h = e[11]; if (!(h >= 0 && h < 6)) continue; const a = K.get(e[1]), b = K.get(e[3]), o = orte[h] ??= { x: 0, z: 0, n: 0, y: a[2] - 0.38, w: a[4] }; o.x += a[1] + b[1]; o.z += a[3] + b[3]; o.n += 2; }
    return { alt: true, orte: Array.from(orte, o => o && { x: o.x / o.n, z: o.z / o.n, y: o.y, w: o.w }) };
  }
  sichtNeu() { const k = this.auge; k.updateMatrixWorld(); this.sicht.setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(k.projectionMatrix, k.matrixWorldInverse)); }
  /** Setzt die Kamera an eine andere Stelle und lädt das Gelände dort grob vor. */
  springen(x, z, weit) { Object.assign(this.kam, { x, z, weit, art: 'frei', y: Math.max(0, this.welt.ungefaehr(x, z)) }); this.kameraStellen(0); this.sichtNeu(); this.welt.aktuell(this.auge, this.sicht, 350); }
  gespeichert() {
    try { return JSON.parse(window.GESPEICHERT || localStorage.getItem(SCHLUESSEL) || 'null'); } catch { return null; }
  }
  sichern() {
    if (!this.laeuft) return;
    const { x, z, weit, dreh, neig } = this.kam;
    const orte = this.welt.betriebe.slice(6).map(b => b.eigen ? { x: b.x, z: b.z, y: b.y, w: b.w, ort: b.ort, g: b.gleiseZahl, l: b.laenge, vs: b.vs, weg: b.weg ? 1 : 0, lh: b.lagerhaus ? 1 : 0, st: b.stapel, en: b.enden } : { a: b.gebiet, en: b.enden, lh: b.lagerhaus ? 1 : 0, st: b.stapel, g: b.gleiseZahl ?? 2, l: b.laenge ?? 44, vs: b.vs });
    const d = JSON.stringify({ v: 3, minute: Math.round(this.minute * 10) / 10, seed: this.welt.seed, orte, tal: this.welt.betriebe.slice(0, 6).map(b => [b.x, b.z, b.w, b.y, b.ort]), start: this.welt.betriebe.slice(0, 6).map(b => [b.lagerhaus ? 1 : 0, b.stapel ?? 0, b.gleiseZahl ?? 2, b.laenge ?? 44, b.vs ?? 0]), form: this.welt.erde.sichernDelta(), markt: [this.markt.uhr, this.welt.betriebe.map(b => b.markt ?? 0)], karte: [...this.karte.gesehen], frei: this.frei, geld: this.geld, auftrag: this.auftrag, stat: this.stat, zugNr: this.zugNr, lager: this.welt.betriebe.map(b => b.lager), netz: this.netz.sichern(), zuege: this.zuege.map(z => z.sichern()), kam: { x, z, weit, dreh, neig }, grafik: { stufe: this.stufe, fps: this.zeigeFps, tag: this.immerTag }, ...(this.alt ? { alt: this.alt } : {}) });
    window.GESPEICHERT = nativ ? d : undefined;
    try { localStorage.setItem(SCHLUESSEL, d); } catch { /* Speicher gesperrt */ }
    melde({ typ: 'sichern', daten: d });
  }
  laden(d) {
    if (![1, 2, 3].includes(d.v)) throw new Error('Unbekannte Version des Spielstands: ' + d.v);
    this.neueWelt(d.seed, d);
    this.zuege = [];
    for (const z of d.zuege) this.zuege.push(new Zug(this, z));
  }
  /** Übernimmt einen Spielstand in die frisch erzeugte Welt; Stände der Version 1 kennen nur das Starttal. */
  standLaden(d) {
    const W = this.welt, E = W.erde, B = W.betriebe; this.alt = d.alt;
    Object.assign(this, { frei: d.frei, geld: d.geld, auftrag: d.auftrag, stat: d.stat, zugNr: d.zugNr });
    E.ladenDelta(d.form);
    for (const o of d.orte ?? []) {
      let b;
      if (o.a) { b = E.gebiet(...o.a); if (!b) throw new Error('Ort fehlt'); groesse(b, o.g, o.l, o.vs); } else { b = this.eigenerOrt(o.x, o.z, o.w, o.g, o.l, o.y, o.ort); b.weg = !!o.weg; if (o.vs) { b.vs = o.vs; masse(b); } if (!b.weg) E.eigenDazu(b); }
      b.id = B.length; b.enden = o.en; b.lagerhaus = !!o.lh; if (o.st) b.stapel = o.st; B.push(W.benennen(b));
    }
    (d.start ?? []).forEach(([l, s, g, k, v], i) => { B[i].lagerhaus = !!l; if (s) B[i].stapel = s; groesse(B[i], g, k, v); }); E.um.clear();
    d.lager.forEach((l, i) => { if (B[i]) B[i].lager = l; });
    if (d.markt) { this.markt.uhr = d.markt[0]; d.markt[1].forEach((m, i) => { if (m && B[i]) B[i].markt = m; }); }
    if (d.karte) this.karte.gesehen = new Set(d.karte);
    this.minute = d.minute ?? this.minute;
    W.felder.clear(); this.netz.laden(d.netz); if (d.v < 3) this.netz.alleSignale();
    for (const b of B) b.gleise = []; for (const e of this.netz.kanten.values()) if (e.halt !== undefined) B[e.halt].gleise.push(e.id);
    weichenLoesen(this.netz, B, d.zuege); for (const b of B) if (!b.weg) this.netz.gleiseOrdnen(b);
    Object.assign(this.kam, d.kam);
  }
  starten() {
    this.laeuft = true; $('uhr').textContent = uhrzeit(Math.floor(this.minute));
    document.body.classList.add('laeuft');
    this.kam.neig = Math.max(this.kam.neig, 0.75);
    this.setzeModus('schau'); this.kopf(); this.auftragPruefen(); this.sichern();
    melde({ typ: 'tippen' });
  }

  // ---------- Wirtschaft ----------
  zahlen(b) { if (this.frei) return true; if (this.geld < b) { this.melden('Nicht genug Geld', 'geld'); return false; } this.geld -= b; this.kopf(); return true; }
  liefern(zug, b, q, gut, preis) {
    this.geld += preis; zug.verdient += preis; this.stat[gut]++; this.stat.umsatz += preis;
    if (q.art === 'saege') q.lager.holz = (q.lager.holz ?? 0) + 1;
    this.lohn = this.lohn && this.lohn.b === b ? this.lohn : { b, summe: 0 };
    this.lohn.summe += preis; this.lohn.uhr = 0.9;
  }
  wirtschaft(dt) {
    this.markt.tick(dt); this.minute += dt;
    for (const b of this.welt.betriebe) {
      if (b.eigen) continue;
      const a = BETRIEBE[b.art], P = this.markt.platz(b);
      const nachts = this.minute % 1440 < 300 || this.minute % 1440 > 1320 ? 0.5 : 1; // nachts reisen weniger Leute
      for (const [g, r0] of Object.entries(a.gibt)) { const r = g === 'personen' ? r0 * nachts : r0; b.lager[g] = Math.min(Math.max(P, b.lager[g] ?? 0), (b.lager[g] ?? 0) + r * dt); }
      if (a.macht && b.lager.holz > 0 && (b.lager.bretter ?? 0) < P) { const m = Math.min(b.lager.holz, a.macht.rate * dt); b.lager.holz -= m; b.lager.bretter = (b.lager.bretter ?? 0) + m; }
    }
    if (this.lohn && (this.lohn.uhr -= dt) <= 0) {
      const { b, summe } = this.lohn; this.lohn = null;
      ton.muenze(); this.schweben(b, '+' + euro(summe)); this.kopf();
    }
  }
  /** Sucht neue Orte in der Nähe der Kamera und der Züge und deckt die Karte auf. */
  umsehen() {
    const P = [[this.kam.x, this.kam.z], ...this.zuege.map(z => [z.netze[0].position.x, z.netze[0].position.z])];
    for (const [i, [x, z]] of P.entries()) {
      const k = Math.round(x / 60) + '/' + Math.round(z / 60); if ((this.erkundet ??= [])[i] === k) continue; this.erkundet[i] = k;
      this.karte.erkunden(x, z);
      for (const o of this.welt.erde.gebieteUm(x, z, 250)) if (o.id === undefined) this.entdecken(o);
    }
  }
  entdecken(o) {
    const W = this.welt; o.id = W.betriebe.length; W.betriebe.push(W.benennen(o));
    for (const g of Object.keys(BETRIEBE[o.art].gibt)) o.lager[g] = 20;
    this.netz.bahnhof(o); W.anpassen(null, { x0: o.x - 60, x1: o.x + 60, z0: o.z - 60, z1: o.z + 60 });
    this.schildDazu(o); ton.muenze(); melde({ typ: 'erfolg' }); this.melden(`${o.name} entdeckt (${W.erde.regionName(o.x, o.z)})`, 'ort' + o.id, 3200);
  }
  auftragPruefen() {
    const a = AUFTRAEGE[this.auftrag];
    if (!a) { $('auftrag').hidden = true; return; }
    const st = Math.min(a.ziel, a.stand(this));
    $('auftrag').hidden = false;
    $('a-text').textContent = a.text;
    $('a-stand').textContent = a.ziel > 1 ? `${st.toLocaleString('de-DE')} / ${a.ziel.toLocaleString('de-DE')}` : this.frei ? '' : euro(a.geld);
    $('a-balken').style.width = 100 * st / a.ziel + '%';
    if (st >= a.ziel) { this.auftrag++; if (!this.frei) this.geld += a.geld; this.kopf(); ton.muenze(); melde({ typ: 'erfolg' }); this.melden(this.frei ? 'Auftrag geschafft' : `Auftrag geschafft: +${euro(a.geld)}`, 'auftrag', 4000); }
  }

  // ---------- Bild ----------
  groesse() {
    const b = innerWidth, h = innerHeight;
    this.breite = b; this.hoehe = h;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, STUFEN[this.stufe].dpr) * (this.feinheit ?? 1)); this.renderer.setSize(b, h, false);
    this.auge.aspect = b / h; this.auge.clearViewOffset(); this.auge.fov = b < h ? 56 : 44; this.auge.updateProjectionMatrix();
    const v = this.renderer.getDrawingBufferSize(new THREE.Vector2()); this.welt.wasser.groesse(v.x, v.y);
  }
  grafik(name) {
    const q = STUFEN[name], s = this.himmel.licht.shadow; this.stufe = name; this.feinheit = 1; stoffStufe(REIHE.indexOf(name));
    if (s.mapSize.x !== q.schatten) { s.mapSize.set(q.schatten, q.schatten); s.map?.dispose(); s.map = null; }
    this.welt.wasser.stufe(q.spiegel);
    Object.assign(this.welt.natur, { nahWeite: q.baum, grasZahl: q.gras, weite: q.wald }); uni.waldWeite.value = q.wald; this.welt.natur.ort.x = this.welt.natur.grasOrt.x = 1e9;
    this.netz.oberbau.weite = q.gleis; this.netz.oberbau.nr = -1;
    this.lampenZahl = q.lampen; this.messung.ruhe = 3; this.groesse();
  }
  /** Misst die Bilder je Sekunde und schaltet bei dauerhaft unter 45 eine Stufe herunter. */
  messen(dt) {
    const m = this.messung;
    if (dt > 0.5 || document.hidden) { m.ruhe = 2; m.bilder = m.zeit = m.rechnen = 0; m.lahm = 0; return; } // App war im Hintergrund
    m.bilder++; m.zeit += dt;
    if (m.zeit < 1) return;
    const fps = m.bilder / m.zeit, ms = (m.rechnen ?? 0) / m.bilder; m.bilder = m.zeit = m.rechnen = 0; this.fps = fps;
    $('fps').hidden = !this.zeigeFps || !this.laeuft; document.body.classList.toggle('mess', !$('fps').hidden);
    if (this.zeigeFps) $('fps').textContent = `${Math.round(fps)} FPS, ${STUFEN[this.stufe].name}, Rechnen ${ms.toFixed(1).replace('.', ',')} ms, Auflösung ${Math.round(this.feinheit * 100)} %, ${this.info?.aufrufe ?? 0} Aufrufe, ${((this.info?.dreiecke ?? 0) / 1e6).toLocaleString('de-DE', { maximumFractionDigits: 2 })} Mio. Dreiecke`;
    if (m.ruhe > 0) { m.ruhe--; m.lahm = 0; return; }
    if (this.laeuft && !this.pruefung) this.aufloesung(fps, ms);
    m.lahm = fps < 45 && this.laeuft ? (m.lahm ?? 0) + 1 : 0;
    const i = REIHE.indexOf(this.stufe);
    if (m.lahm >= 5 && !this.stufeFest && i < REIHE.length - 1) { m.lahm = 0; this.grafik(REIHE[i + 1]); this.melden(`Grafik auf „${STUFEN[this.stufe].name}“ gestellt, damit es flüssig läuft`, 'grafik', 3600); if (this.blatt === 'menue') this.menueBlatt(); }
  }
  /** Hält das Spiel flüssig: Ist der Grafikchip am Anschlag, sinkt die Auflösung etwas; ist Luft, steigt sie wieder. */
  aufloesung(fps, ms) {
    const m = this.messung, stelle = f => { m.davor = fps; this.feinheit = f; m.warte = 2; this.groesse(); };
    if (m.warte > 0) { m.warte--; return; }
    if (m.sperre > 0) m.sperre--;
    if (m.davor && fps < m.davor + 1.5 && this.feinheit < 1) m.nutzlos = (m.nutzlos ?? 0) + 1; else if (m.davor) m.nutzlos = 0;
    m.davor = 0;
    if (m.nutzlos >= 2) { m.nutzlos = 0; m.sperre = 40; stelle(1); m.davor = 0; return; } // iPhone bremst selbst (Stromsparmodus, Hitze): Schärfe behalten
    if (fps < 54 && ms < 13 && this.feinheit > 0.66 && !(m.sperre > 0)) { m.gut = 0; stelle(Math.max(0.65, this.feinheit * 0.88)); }
    else if (fps > 58.5 && this.feinheit < 1) { m.gut = (m.gut ?? 0) + 1; if (m.gut > (m.zurueck ?? 8)) { m.gut = 0; m.zurueck = Math.min(60, (m.zurueck ?? 8) * 2); stelle(Math.min(1, this.feinheit * 1.09)); m.davor = 0; } } else m.gut = 0;
  }
  /** Leistungstest: misst am Gerät, wie lange ein Bild ohne einzelne Teile braucht. */
  async leistungstest() {
    if (this.pruefung) return;
    this.pruefung = true; const r = this.renderer, g = r.getContext(), px = new Uint8Array(4), N = this.welt.natur, S = this.stufe, zeile = [], gibFrei = () => new Promise(f => setTimeout(f, 30));
    const baeume = [...Object.values(N.netze).flat().filter(Boolean), N.gras, N.blumen], boden = [...this.welt.kacheln.values()].map(t => t.netz), masken = new Map([...baeume, ...boden].map(m => [m, m.layers.mask]));
    const aus = l => { for (const m of l) m.layers.disableAll(); }, an = l => { for (const m of l) m.layers.mask = masken.get(m); };
    const messe = async name => {
      const bild = () => { r.shadowMap.needsUpdate = true; this.zeichnen(0.001); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); };
      const n = this.testBilder ?? 24;
      for (let i = 0; i < n / 4; i++) bild(); await gibFrei(); const a = performance.now(); for (let i = 0; i < n; i++) bild();
      zeile.push([name, (performance.now() - a) / n]); await gibFrei();
    };
    this.zeigen('menue', this.kopfzeile('Leistungstest', 'Läuft etwa 10 Sekunden, bitte nichts antippen')); await gibFrei();
    try {
      for (const s of REIHE) { this.grafik(s); await messe('Stufe ' + STUFEN[s].name); }
      this.grafik('niedrig'); aus(baeume); await messe('Niedrig ohne Pflanzen'); an(baeume);
      aus(boden); await messe('Niedrig ohne Gelände'); an(boden);
      r.shadowMap.enabled = false; await messe('Niedrig ohne Schatten'); r.shadowMap.enabled = true;
      this.feinheit = 0.5; this.groesse(); await messe('Niedrig, halbe Auflösung');
    } finally { an(baeume); an(boden); r.shadowMap.enabled = true; this.grafik(S); this.pruefung = false; }
    const zahl = v => v.toFixed(1).replace('.', ',');
    this.zeigen('menue', this.kopfzeile('Leistungstest', 'Unter 16 ms je Bild sind 60 FPS möglich') + `<div class="messwerte">${zeile.map(([n, v]) => `<div><span>${n}</span><b>${zahl(v)} ms</b></div>`).join('')}</div><p class="hin">${g.drawingBufferWidth} x ${g.drawingBufferHeight} Pixel, ${this.info.aufrufe} Aufrufe, ${this.zuege.length} Züge, ${this.netz.kanten.size} Gleise. Mach davon ein Bildschirmfoto, wenn es ruckelt.</p><div class="reihe"><button data-t="zurueckMenue">Zurück</button></div>`);
    this.messwerte = zeile;
  }
  bild(dt) {
    if (this.laeuft) {
      for (let i = 0; i < this.zeit; i++) { this.wirtschaft(dt); for (const z of this.zuege) z.tick(dt); }
      this.uhr = (this.uhr ?? 0) + dt;
      if (this.uhr > 0.25) { this.uhr = 0; $('uhr').textContent = uhrzeit(Math.floor(this.minute)); this.auftragPruefen(); this.blattAktuell(); this.umsehen(); }
      this.formen(dt);
    } else this.kam.dreh += dt * 0.05;
    if (this.karte.offen) { this.geraeusche(dt); this.karte.zeichnen(); return; }
    this.kameraStellen(dt); this.geraeusche(dt); this.rauch.aktuell(dt * this.zeit);
    this.zeichnen(dt);
    if (this.laeuft) this.ueberlagern();
  }
  zeichnen(dt) {
    uni.zeit.value += dt; this.tageslauf.aktuell(dt, this.minute);
    const k = this.auge; this.sichtNeu(); this.blick.neu(k);
    this.flotte.beginn(); for (const z of this.zuege) this.flotte.zug(z, this.blick); this.flotte.ende();
    this.welt.aktuell(k, this.sicht); this.netz.oberbau.aktuell(this.blick, this.netz); this.signale.aktuell(this.netz, this.zuege, this.blick, dt); this.welt.natur.aktuell(this.blick, this.kam, k); this.welt.wasser.aktuell(k, this.blick);
    const r = this.renderer, takt = this.pruefung ? 1 : STUFEN[this.stufe].takt; r.info.reset();
    // Schatten nicht in jedem Bild neu, außer ein Zug fährt nah vorbei
    r.shadowMap.autoUpdate = false; this.bildNr = (this.bildNr ?? 0) + 1;
    if (this.bildNr % takt === 0 || this.zuege.some(z => Math.abs(z.v) > 0.1 && z.netze[0].position.distanceToSquared(k.position) < 6400)) r.shadowMap.needsUpdate = true;
    r.render(this.szene, k);
    this.info = { aufrufe: r.info.render.calls, dreiecke: r.info.render.triangles };
  }
  kameraStellen(dt) {
    const k = this.kam, z = this.gewaehlt;
    if (k.art !== 'frei' && !z) k.art = 'frei';
    if (k.art === 'stand') {
      const o = z.netze[0], d = new THREE.Vector3(1, 0, 0).applyQuaternion(o.quaternion), q = new THREE.Vector3(...(z.art === 'dampf' ? [z.dir > 0 ? -1.86 : -1.4, 2.42, z.dir > 0 ? 0.75 : 0.42] : [z.dir > 0 ? -2.0 : -1.15, 2.4, 0.32])).applyQuaternion(o.quaternion).add(o.position);
      this.auge.position.copy(q);
      const w = Math.atan2(d.x, d.z) + k.off + (z.dir < 0 ? Math.PI : 0);
      const n = (k.neig - 0.5) * 0.8; // hoch und runter schauen
      this.auge.lookAt(q.x + Math.sin(w) * 20, q.y - n * 20 + d.y * 20 * z.dir, q.z + Math.cos(w) * 20);
      k.x = q.x; k.z = q.z; k.y = q.y;
    } else {
      if (k.art === 'folgen') {
        const o = z.bei(z.mitte), w = Math.atan2(-o.tx * z.dir, -o.tz * z.dir) + k.off;
        let d = (w - k.dreh) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2;
        k.dreh += d * Math.min(1, dt * 2.2);
        const f = Math.min(1, dt * 8);
        k.x = misch(k.x, o.x, f); k.z = misch(k.z, o.z, f); k.y = misch(k.y, o.y + 1.5, f);
      } else {
        k.y = misch(k.y, Math.max(0, this.welt.hoehe(k.x, k.z)), Math.min(1, dt * 5));
      }
      const c = Math.cos(k.neig) * k.weit;
      this.auge.position.set(k.x + Math.sin(k.dreh) * c, k.y + Math.sin(k.neig) * k.weit, k.z + Math.cos(k.dreh) * c);
      this.auge.position.y = Math.max(this.auge.position.y, this.welt.ungefaehr(this.auge.position.x, this.auge.position.z) + 2);
      this.auge.lookAt(k.x, k.y, k.z);
    }
    // Bei offener Tafel rückt der Blickpunkt in den freien Teil des Bildes.
    const hoch = innerHeight > innerWidth, ziel = !$('blatt').hidden ? (hoch ? $('blatt').offsetHeight * 0.5 : 0) : 0, quer = !$('blatt').hidden && !hoch ? -$('blatt').offsetWidth * 0.5 : 0;
    this.versatz = misch(this.versatz ?? 0, ziel, Math.min(1, dt * 6)); this.versatzX = misch(this.versatzX ?? 0, quer, Math.min(1, dt * 6));
    this.auge.setViewOffset(innerWidth, innerHeight, this.versatzX, this.versatz, innerWidth, innerHeight);
    this.auge.updateMatrixWorld();
    // Nahe Schatten scharf: Je näher die Kamera, desto kürzer reicht die Schattenkarte.
    const hochkant = this.hoehe > this.breite, innen = k.art === 'stand', nah = innen ? 0.12 : klemme(k.weit * 0.05, 0.3, 8), weit = innen ? 110 : klemme(k.weit * 2.1 + 30, 70, 620), fov = innen ? (hochkant ? 86 : 66) : hochkant ? 56 : 44;
    if (Math.abs(this.auge.near - nah) > nah * 0.1 || this.auge.fov !== fov) { this.auge.near = nah; this.auge.fov = fov; this.auge.updateProjectionMatrix(); }
    this.himmel.licht.shadow.camera.far = weit; this.welt.natur.schattenWeite = weit + 20;
    { const s = this.himmel.licht.shadow, l = this.himmel.licht.position; this.welt.natur.nahKamera = s.getCamera(0); this.welt.natur.schattenNah = ((nah + weit) / 2 + Math.sqrt(nah * weit)) / 2 * 1.35 + 14 * Math.hypot(l.x, l.z) / Math.max(0.12, l.y); }
    this.himmel.netz.position.copy(this.auge.position);
  }
  geraeusche(dt) {
    let diesel = 0, tempo = 0;
    for (const z of this.zuege ?? []) {
      const nah = klemme(1 - z.netze[0].position.distanceTo(this.auge.position) / 260, 0, 1) ** 2, V = Math.abs(z.v), L = z.last;
      const fahrt = new THREE.Vector3(z.v * 0.55, 0, 0).applyQuaternion(z.netze[0].quaternion), stoss = o => this.rauch.puff(z.anLok(z.schlot), { x: fahrt.x, y: 1.6 + L * 3.4, z: fahrt.z }, o);
      z.dampf += dt * this.zeit;
      if (z.art === 'dampf') {
        if (V > 0.1 && z.weit > 0.74) { // vier Auspuffschläge je Umdrehung
          z.weit = 0;
          stoss({ gr: 0.22 + L * 0.12, wachs: 0.75 + L * 0.95, dunkel: 0.12 + L * 0.62, dicht: 0.3 + L * 0.5, ende: 1.5 + L * 2.1 });
          z.schlag = !z.schlag; if (z.schlag && this.zeit < 4) ton.stoss(300 + V * 22, 0.13, nah * (0.22 + L * 0.5), 0.9);
        } else if (V <= 0.1 && z.dampf > 0.55) { z.dampf = 0; stoss({ gr: 0.14, wachs: 0.42, dunkel: 0.05, dicht: 0.2, ende: 2.2 }); }
        // Zischen der Zylinderhähne beim Anfahren
        if (V > 0.05 && V < 2.2 && L > 0.3 && z.dampf > 0.09) { z.dampf = 0; const q = z.zisch = -(z.zisch ?? 1); this.rauch.puff(z.anLok(new THREE.Vector3(2.7, 0.5, q * 0.85)), { x: fahrt.x, y: 0.3, z: fahrt.z }, { gr: 0.12, wachs: 0.9, dicht: 0.34, ende: 1.3 }); }
      } else {
        if (nah > diesel) { diesel = nah; tempo = V; }
        if (z.dampf > 0.13 - L * 0.06) { z.dampf = 0; stoss({ gr: 0.07 + L * 0.05, wachs: 0.35 + L * 0.5, dunkel: 0.55 + L * 0.45, dicht: 0.07 + L * 0.34, ende: 0.9 + L }); }
      }
    }
    ton.diesel(this.laeuft ? diesel : 0, tempo);
  }

  // ---------- Anzeige über dem Bild ----------
  schilder() { $('schilder').replaceChildren(); for (const b of this.welt.betriebe) if (!b.weg) this.schildDazu(b); }
  schildDazu(b) {
    const k = document.createElement('button');
    k.className = 'schild'; k.innerHTML = `<b></b><i></i>`; k.firstChild.textContent = b.name;
    k.onclick = () => { this.gewaehlt = null; this.zeigeBetrieb(b); };
    b.schild = k; $('schilder').append(k);
  }
  aufSchirm(x, y, z) {
    const v = new THREE.Vector3(x, y, z).project(this.auge);
    return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight, da: v.z < 1 && Math.abs(v.x) < 1.15 && Math.abs(v.y) < 1.15 };
  }
  setze(el, p, da = p.da) { el.style.display = da ? '' : 'none'; if (da) el.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px) translate(-50%,-50%)`; }
  ueberlagern() {
    const A = this.auge.position;
    for (const b of this.welt.betriebe) {
      if (b.weg) continue;
      const weit = Math.hypot(b.x - A.x, b.y - A.y, b.z - A.z); if (weit > 1300) { b.schild.style.display = 'none'; continue; }
      const p = this.aufSchirm(b.x, b.y + 17, b.z);
      this.setze(b.schild, p, p.da && p.y > 84 && this.kam.art !== 'stand');
      if (weit > 420 !== b.klein) { b.klein = weit > 420; b.schild.classList.toggle('fern', b.klein); }
      if (b.klein) continue;
      const g = b.eigen ? [...this.markt.gibt(b).map(k => `${GUETER[k].name} ${Math.floor(this.markt.quellen(b).reduce((a, q) => a + (q.lager[k] ?? 0), 0))}`), ...(b.lagerhaus ? [`Lager ${this.markt.lagerSumme(b)}`] : [])].join(', ')
        : Object.entries(b.lager).filter(([k]) => BETRIEBE[b.art].gibt[k] || BETRIEBE[b.art].macht?.wird === k).map(([k, v]) => `${GUETER[k].name} ${Math.floor(v)}`).join(', ');
      if (b.schild.lastChild.textContent !== g) b.schild.lastChild.textContent = g;
    }
    // Weichen: Tipp stellt um.
    const w = this.kam.art === 'stand' || this.modus !== 'schau' ? [] : this.netz.weichen().filter(q => Math.hypot(q.x - this.auge.position.x, q.y - this.auge.position.y, q.z - this.auge.position.z) < 175);
    while (this.weichenKn.length < w.length) { const k = document.createElement('button'); k.className = 'weiche'; k.setAttribute('aria-label', 'Weiche stellen'); k.innerHTML = icon('pfeil'); $('weichen').append(k); this.weichenKn.push(k); }
    this.weichenKn.forEach((k, i) => {
      const q = w[i];
      if (!q) { k.style.display = 'none'; return; }
      const p = this.aufSchirm(q.x, q.y + 1.2, q.z); this.setze(k, p);
      const e = this.netz.kanten.get(q.n.seiten[q.s][q.n.stellung[q.s]] ?? q.n.seiten[q.s][0]), vorn = e.a.n === q.n.id && e.a.s === q.s, z = e.punkte[vorn ? Math.min(14, e.punkte.length - 1) : Math.max(0, e.punkte.length - 15)];
      const r = this.aufSchirm(z.x, z.y + 1.2, z.z);
      k.firstChild.style.transform = `rotate(${Math.atan2(r.y - p.y, r.x - p.x)}rad)`;
      k.onclick = () => { q.n.stellung[q.s] = 1 - (q.n.stellung[q.s] ? 1 : 0); ton.klick(); melde({ typ: 'tippen' }); };
    });
    // Offene Gleisenden beim Bauen
    const o = this.modus === 'gleis' ? [...this.netz.knoten.values()].filter(n => !n.seiten[0].length || !n.seiten[1].length) : [];
    while (this.enden.length < o.length) { const k = document.createElement('span'); k.className = 'ende'; $('weichen').append(k); this.enden.push(k); }
    this.enden.forEach((k, i) => { if (o[i]) this.setze(k, this.aufSchirm(o[i].x, o[i].y + 0.4, o[i].z)); else k.style.display = 'none'; });
    const b = this.bau;
    if (b?.von) this.setze($('von'), this.aufSchirm(b.von.x, (b.plan?.y0 ?? b.von.y) + 0.3, b.von.z)); else $('von').style.display = 'none';
    if (this.modus === 'bahnhof' && this.bhf) this.setze($('nach'), this.aufSchirm(this.bhf.x, this.bhf.y + 0.5, this.bhf.z)); else if (b?.nach) this.setze($('nach'), this.aufSchirm(b.nach.x, (b.plan?.y1 ?? b.nach.y) + 0.3, b.nach.z)); else $('nach').style.display = 'none';
    for (const s of [...document.querySelectorAll('.plus')]) this.setze(s, this.aufSchirm(...s.ort));
  }
  schweben(b, text) {
    const s = document.createElement('span'); s.className = 'plus'; s.ort = [b.x, b.y + 8, b.z]; s.innerHTML = '<b></b>'; s.firstChild.textContent = text;
    $('weichen').append(s); setTimeout(() => s.remove(), 2200);
  }
  melden(text, id = text, dauer = 2200) {
    if (this.meldungen.has(id)) return;
    const m = document.createElement('div'); m.textContent = text; $('meldungen').append(m);
    this.meldungen.set(id, m); setTimeout(() => { m.remove(); this.meldungen.delete(id); }, dauer);
  }
  kopf() { $('geld').textContent = this.frei ? 'Freies Bauen' : euro(this.geld); }

  // ---------- Eingabe ----------
  eingabe() {
    const f = $('bild'), z = new Map();
    let bewegt = 0, tasten = 0;
    const stelle = this.stelle = e => { this.strahl ??= new THREE.Raycaster(); this.strahl.setFromCamera(new THREE.Vector2(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), this.auge); return this.welt.strahl(this.strahl.ray.origin, this.strahl.ray.direction); };
    f.addEventListener('pointerdown', e => { f.setPointerCapture(e.pointerId); z.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (z.size === 1) { bewegt = 0; tasten = e.button; if (this.modus === 'gelaende' && tasten === 0) this.pinsel = { e, seit: performance.now() }; } else { bewegt = 99; this.pinselWeg(); } });
    f.addEventListener('pointermove', e => {
      const p = z.get(e.pointerId); if (!p) return;
      const dx = e.clientX - p.x, dy = e.clientY - p.y, k = this.kam;
      if (z.size === 1) {
        bewegt += Math.hypot(dx, dy);
        if (this.pinsel) { this.pinsel.e = e; p.x = e.clientX; p.y = e.clientY; return; }
        if (bewegt < 9) return;
        if (tasten === 2 || k.art !== 'frei') { k[k.art === 'frei' ? 'dreh' : 'off'] -= dx * 0.006; k.neig = klemme(k.neig + dy * 0.005, 0.12, 1.45); }
        else this.schieben(dx, dy);
      } else if (z.size === 2) {
        const q = [...z.entries()].find(([i]) => i !== e.pointerId)[1];
        const v = { x: p.x - q.x, y: p.y - q.y }, n = { x: e.clientX - q.x, y: e.clientY - q.y };
        k.weit = klemme(k.weit * Math.hypot(v.x, v.y) / Math.max(20, Math.hypot(n.x, n.y)), 7, 620);
        let w = Math.atan2(n.y, n.x) - Math.atan2(v.y, v.x); if (w > Math.PI) w -= 2 * Math.PI; if (w < -Math.PI) w += 2 * Math.PI;
        k[k.art === 'frei' ? 'dreh' : 'off'] += w;
        k.neig = klemme(k.neig + dy * 0.0025, 0.12, 1.45);
      }
      p.x = e.clientX; p.y = e.clientY;
    });
    const hoch = e => { const war = z.delete(e.pointerId); if (this.pinsel) { this.pinselWeg(); return; } if (war && !z.size && bewegt < 9 && e.type === 'pointerup' && tasten === 0) this.tippen(e, stelle(e)); };
    f.addEventListener('pointerup', hoch); f.addEventListener('pointercancel', hoch);
    f.addEventListener('contextmenu', e => e.preventDefault());
    f.addEventListener('wheel', e => { e.preventDefault(); this.kam.weit = klemme(this.kam.weit * Math.exp(e.deltaY * 0.0012), 7, 620); }, { passive: false });
    document.addEventListener('gesturestart', e => e.preventDefault());
    // Endpunkt ziehen
    const g = $('nach');
    let ziehen = null;
    g.addEventListener('pointerdown', e => { g.setPointerCapture(e.pointerId); const n = this.bhf ?? this.bau.nach, p = this.aufSchirm(n.x, this.bhf ? n.y : this.bau.plan?.y1 ?? n.y, n.z); ziehen = { x: p.x - e.clientX, y: p.y - e.clientY }; });
    g.addEventListener('pointermove', e => { if (!ziehen) return; const s = stelle({ clientX: e.clientX + ziehen.x, clientY: e.clientY + ziehen.y }); if (s) { if (this.bhf) { this.bhf.x = s.x; this.bhf.z = s.z; this.bahnhofPlanen(); } else this.zielSetzen(s); } });
    g.addEventListener('pointerup', () => { ziehen = null; }); g.addEventListener('pointercancel', () => { ziehen = null; });
    addEventListener('pointerdown', () => ton.start(), { capture: true });
  }
  proPixel() { return 2 * this.kam.weit * Math.tan(this.auge.fov * Math.PI / 360) / innerHeight; }
  schieben(dx, dy) {
    const k = this.kam, m = this.proPixel(), s = Math.sin(k.dreh), c = Math.cos(k.dreh), v = dy * m / Math.max(0.35, Math.sin(k.neig));
    k.x += -c * dx * m - s * v; k.z += s * dx * m - c * v;
  }
  tippen(e, p) {
    if (!this.laeuft || !p) return;
    if (this.modus === 'gleis') return this.bauTipp(p);
    if (this.modus === 'abriss') return this.abrissTipp(p);
    if (this.modus === 'bahnhof') return this.bahnhofTipp(p);
    if (this.modus === 'gelaende') return;
    if (this.modus === 'signal') return this.signalTipp(p);
    if (this.modus === 'parallel') return this.parallelTipp(p);
    if (this.modus === 'kreuzung') return this.kreuzungTipp(p);
    let best = null, d = 38;
    for (const z of this.zuege) for (const n of z.netze) { const s = this.aufSchirm(n.position.x, n.position.y + 1.5, n.position.z), q = Math.hypot(s.x - e.clientX, s.y - e.clientY); if (s.da && q < d) { d = q; best = z; } }
    if (best) { ton.klick(); this.zeigeZug(best); } else if (this.kam.art === 'frei') this.schliessen();
  }

  // ---------- Bauen ----------
  fang() { return klemme(this.proPixel() * 30, 3, 11); }
  bauTipp(p) {
    const f = this.netz.naechstes(p.x, p.z, this.fang());
    if (!this.bau?.von) { this.bau = { von: f ?? { art: 'frei', x: p.x, z: p.z, y: Math.max(2.1, p.y) }, hoch: 0 }; ton.klick(); this.bauLeiste(); return; }
    this.bau.hoch = 0; this.zielSetzen(p); ton.klick();
  }
  zielSetzen(p) {
    let f = this.netz.naechstes(p.x, p.z, this.fang());
    if (f && f.art === this.bau.von.art && f.id === this.bau.von.id) f = null;
    this.bau.nach = f ?? { art: 'frei', x: p.x, z: p.z, y: p.y };
    this.planZeigen();
  }
  planZeigen() {
    const b = this.bau, vorher = b.plan?.nach?.art;
    b.plan = this.netz.planen(b.von, b.nach, b.hoch);
    if (b.nach.art !== 'frei' && vorher === 'frei') melde({ typ: 'tippen' });
    this.vorschau(b.plan.punkte, b.plan.ok ? '#2f9bff' : '#e2231a');
    this.bauLeiste();
  }
  vorschau(P, farbe) {
    if (this.geist) { this.szene.remove(this.geist); this.geist.geometry.dispose(); this.geist = null; }
    if (!P?.length) return;
    const f = new Form(), q = (p, v, y) => [p.x - p.tz * v, p.y + y, p.z + p.tx * v];
    for (let i = 0; i < P.length - 1; i++) {
      if (Math.hypot(P[i + 1].x - P[i].x, P[i + 1].z - P[i].z) > 6) continue; // Sprung zum nächsten Gleis
      const c = P[i].tunnel ? '#8a5bd6' : P[i].bruecke ? '#ffb020' : farbe, a = P[i], b = P[i + 1];
      f.viereck(q(a, -1.3, 0.35), q(a, 1.3, 0.35), q(b, 1.3, 0.35), q(b, -1.3, 0.35), farbe === '#e2231a' ? farbe : c);
    }
    this.geistZeigen(f);
  }
  geistZeigen(f) {
    if (this.geist) { this.szene.remove(this.geist); this.geist.geometry.dispose(); }
    this.geist = new THREE.Mesh(f.geometrie(), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.82, side: THREE.DoubleSide, depthTest: false, toneMapped: false }));
    this.geist.renderOrder = 5;
    this.szene.add(this.geist);
  }
  bauLeiste() {
    const b = this.bau, l = $('leiste');
    l.hidden = this.modus === 'schau';
    if (l.hidden) return;
    document.querySelectorAll('#l-arten button').forEach(q => q.setAttribute('aria-pressed', q.dataset.art === this.modus));
    const wahl = $('l-wahl'); wahl.hidden = !['bahnhof', 'gelaende'].includes(this.modus) && !(['parallel', 'kreuzung'].includes(this.modus) && b?.plan); if (!wahl.hidden) return this.wahlLeiste();
    const t = $('l-text'), u = $('l-unter'), ja = $('l-ja');
    $('l-hoehe').hidden = true; ja.hidden = true; $('l-nein').hidden = false;
    if (this.modus === 'signal') { t.textContent = 'Gleis antippen, um ein Signal zu setzen'; u.textContent = `Nochmal antippen entfernt es. Zwischen zwei Signalen fährt immer nur ein Zug${this.frei ? '' : `, Preis ${euro(600)}`}.`; $('l-nein').hidden = true; return; }
    if (this.modus === 'kreuzung') { t.textContent = 'Parallelgleis antippen'; u.textContent = 'Dort entstehen Weichen zum Nachbargleis, damit Züge die Seite wechseln können.'; $('l-nein').hidden = true; return; }
    if (this.modus === 'parallel') { t.textContent = 'Gleis antippen'; u.textContent = 'Daneben entsteht ein zweites, von Bahnhof zu Bahnhof oder bis zur nächsten Weiche.'; $('l-nein').hidden = true; return; }
    if (this.modus === 'abriss') {
      t.textContent = this.weg ? 'Dieses Gleis abreißen?' : 'Gleis zum Abreißen antippen';
      if (this.weg?.bhf) t.textContent = `${this.weg.bhf.ort} abreißen?`; if (this.weg?.strasse) t.textContent = 'Bahnhofsweichen abreißen?';
      u.textContent = this.weg?.strasse ? 'Danach schließt du jedes Gleis einzeln an' : this.weg ? `Du bekommst ${euro(this.weg.wert)} zurück` : 'Auch eigene Bahnhöfe, Orte bleiben stehen';
      ja.hidden = !this.weg; ja.querySelector('span').textContent = 'Abreißen'; $('l-nein').hidden = !this.weg;
      return;
    }
    if (!b?.von) { t.textContent = 'Startpunkt antippen'; u.textContent = 'Am besten ein offenes Gleisende (weißer Ring)'; $('l-nein').hidden = true; return; }
    if (!b.plan) { t.textContent = 'Ziel antippen'; u.textContent = 'Danach kannst du den Punkt verschieben'; return; }
    const p = b.plan;
    t.textContent = p.ok ? (this.frei ? `${Math.round(p.laenge * 3)} m Gleis` : euro(p.kosten)) : p.grund;
    u.textContent = p.laenge ? `${Math.round(p.laenge * 3)} m, ${(p.steigung * 100).toLocaleString('de-DE', { maximumFractionDigits: 1 })} % Steigung${p.brueckeLang > 1 ? `, ${Math.round(p.brueckeLang * 3)} m Brücke` : ''}${p.tunnelLang > 1 ? `, ${Math.round(p.tunnelLang * 3)} m Tunnel` : ''}` : 'Zieh den Punkt etwas weiter weg';
    ja.hidden = !p.ok; ja.querySelector('span').textContent = 'Bauen';
    $('l-hoehe').hidden = b.nach.art !== 'frei';
  }
  bestaetigen() {
    if (this.modus === 'bahnhof') return this.bahnhofBauen();
    if (this.modus === 'abriss') {
      if (this.weg.strasse) { const k = this.weg.strasse; if (this.zuege.some(z => z.belegt().some(e => k.has(e)))) return this.melden('Da steht oder fährt gerade ein Zug'); const b = this.welt.betriebe[this.weg.ort]; weichenstrasseWeg(this.netz, k); if (b) b.enden = this.netz.endenVon(b); this.weg = null; this.vorschau(); ton.bauen(); this.melden('Weichen entfernt, beide Gleise sind frei'); this.bauLeiste(); this.sichern(); return; }
      if (this.weg.bhf) return this.bahnhofAbreissen(this.weg.bhf);
      if (this.zuege.some(z => z.belegt().includes(this.weg.id))) { this.melden('Da steht oder fährt gerade ein Zug'); return; }
      this.netz.abreissen(this.weg.id); if (!this.frei) this.geld += this.weg.wert; this.weg = null; this.vorschau(); this.kopf(); ton.bauen(); this.bauLeiste(); return;
    }
    if (this.modus === 'kreuzung') {
      this.kreuzungZeigen(); const p = this.bau?.plan; if (!p?.ok) return;
      if (this.zuege.some(z => !z.auto && z.belegt().some(e => p.ids.includes(e)))) return this.melden('Da steht oder fährt gerade ein Zug');
      if (!this.zahlen(p.kosten)) return;
      kreuzungBauen(this.netz, p, this.geteilt); this.bau = { art: this.bau.art }; this.vorschau(); ton.bauen(); melde({ typ: 'tippen' }); this.melden('Weichen eingebaut'); this.bauLeiste(); this.sichern(); return;
    }
    if (this.modus === 'parallel' && this.bau?.plan) this.parallelZeigen(); // Netz und Züge können sich seit dem Tipp geändert haben
    const p = this.bau?.plan;
    if (!p?.ok || !this.zahlen(p.kosten)) return;
    const frei = p.nach.art === 'frei' && !p.parallel, r = this.netz.bauen(p, this.geteilt);
    ton.bauen(); melde({ typ: 'tippen' });
    this.vorschau();
    const n = r.ende;
    this.bau = frei ? { von: { art: 'knoten', id: n.id, x: n.x, y: n.y, z: n.z }, hoch: 0 } : null;
    if (!frei) this.melden(p.parallel ? 'Zweites Gleis gebaut' : 'Gleis angeschlossen');
    this.bauLeiste(); this.sichern();
  }
  get geteilt() { return (e, neu) => this.zuege.forEach(z => z.ersetzen(e.id, neu)); }
  // ---------- Bahnhöfe ausbauen ----------
  ausbauen(was) {
    const b = this.betrieb, p = was === 'gleis' ? gleisPlanen(this.netz, b) : laengePlanen(this.netz, b, this.zuege);
    if (p.grund) return this.melden(p.grund, 'ausbau', 3200);
    if (!this.zahlen(p.kosten)) return;
    if (was === 'gleis') gleisBauen(this.netz, b, p); else laengeBauen(this.netz, b, p, this.zuege, this.geteilt);
    this.karte.alt(b.x, b.z); ton.bauen(); melde({ typ: 'erfolg' }); this.melden(was === 'gleis' ? `${b.ort} hat jetzt ${b.gleiseZahl} Gleise` : `Bahnsteig auf ${b.laenge * 3} m verlängert`); this.kopf(); this.betriebBlatt(); this.sichern();
  }
  // ---------- Eigene Bahnhöfe ----------
  eigenerOrt(x, z, w, g, l, y, ort) { return masse({ eigen: true, art: 'halt', x, z, w, y, ort, gleiseZahl: g, laenge: l, lager: {}, stapel: {} }); }
  bahnhofTipp(p) {
    const o = this.netz.naechstes(p.x, p.z, 1e9, false), n = o && this.netz.knoten.get(o.id);
    this.bhf = { g: 2, l: 44, w: n && Math.hypot(o.x - p.x, o.z - p.z) < 250 ? Math.atan2(p.z - n.z, p.x - n.x) : -this.kam.dreh, ...(this.bhfWahl ?? {}), x: p.x, z: p.z }; ton.klick(); this.bahnhofPlanen();
  }
  bahnhofPlanen() {
    const b = this.bhf, W = this.welt, o = this.eigenerOrt(b.x, b.z, b.w, b.g, b.l, 0, ''); let lo = 1e9, hi = -1e9, sum = 0, n = 0;
    b.grund = '';
    for (let u = -1; u <= 1.001; u += 0.2) for (let v = -1; v <= 1; v += 0.5) { const q = W.lokal(o, u * o.hu, v * o.hv), h = W.ungefaehr(q.x, q.z); lo = Math.min(lo, h); hi = Math.max(hi, h); sum += h; n++; if (W.erde.orteUm(q.x, q.z).some(k => { const [a, c] = W.zuLokal(k, q.x, q.z); return Math.abs(a) < k.hu + 8 && Math.abs(c) < k.hv + 8; })) b.grund = 'Zu nah an einem anderen Ort'; }
    b.y = o.y = Math.max(2.4, sum / n);
    if (lo < 0.6) b.grund = 'Hier ist Wasser'; else if (hi - lo > 16) b.grund = 'Zu steil, erst das Gelände ebnen';
    else if (!b.grund) for (const e of this.netz.kanten.values()) { if (e.box.x1 < b.x - 90 || e.box.x0 > b.x + 90 || e.box.z1 < b.z - 90 || e.box.z0 > b.z + 90) continue; if (e.punkte.some(p => { const [u, v] = W.zuLokal(o, p.x, p.z); return !p.tunnel && Math.abs(u) < o.hu && Math.abs(v) < o.hv - 4; })) { b.grund = 'Hier liegt schon ein Gleis'; break; } }
    b.kosten = Math.round((5000 + b.g * 1500 + b.l * b.g * 25 + (hi - lo) * o.hu * 6) / 100) * 100;
    const P = [], h = b.l / 2, L = (u, v) => ({ ...W.lokal(o, u, v), y: o.y, tx: Math.cos(b.w), tz: Math.sin(b.w) });
    this.vorschau(null); const f = new Form(), c = b.grund ? '#e2231a' : '#2f9bff', q = (p, d) => [p.x, p.y + d, p.z], flaeche = (u0, u1, v0, v1, d, k) => f.viereck(q(L(u0, v0), d), q(L(u0, v1), d), q(L(u1, v1), d), q(L(u1, v0), d), k);
    const vm = (b.g - 1) * 2.2; for (let i = 0; i < b.g; i++) { const v = i * 4.4 - vm; flaeche(-h, h, v - 1, v + 1, 0.8, c); }
    flaeche(-h + 2, h - 2, -vm - 4.6, -vm - 2.3, 0.8, '#fbfaf6'); flaeche(-o.hu, o.hu, -o.hv, o.hv, 0.4, b.grund ? '#f0a29c' : '#bcdcff');
    this.geistZeigen(f); this.bauLeiste();
  }
  bahnhofBauen() {
    const b = this.bhf; if (!b || b.grund || !this.zahlen(b.kosten)) return;
    const W = this.welt, n = W.betriebe.filter(q => q.eigen).length + 1, o = this.eigenerOrt(b.x, b.z, b.w, b.g, b.l, b.y, `Bahnhof ${n}`), k = { x0: o.x - 90, x1: o.x + 90, z0: o.z - 90, z1: o.z + 90 };
    o.id = W.betriebe.length; W.erde.eigenDazu(o); W.betriebe.push(W.benennen(o));
    this.netz.bahnhof(o); W.anpassen(null, k, true); this.schildDazu(o); W.bildDazu(o); this.karte.alt(o.x, o.z);
    this.bhfWahl = { g: b.g, l: b.l }; this.bhf = null; this.vorschau(); ton.bauen(); melde({ typ: 'erfolg' });
    const s = this.markt.quellen(o); this.melden(s.length ? `Bedient ${s.map(q => q.name).join(', ')}` : 'Bahnhof gebaut'); this.bauLeiste(); this.sichern();
  }
  bahnhofAbreissen(b) {
    const k = this.netz.bahnhofWeg(b), W = this.welt;
    if (this.zuege.some(z => z.belegt().some(e => k.has(e)))) return this.melden('Da steht oder fährt gerade ein Zug');
    for (const id of k) { const e = this.netz.kanten.get(id); this.netz.knoten.get(e.a.n).fest = this.netz.knoten.get(e.b.n).fest = false; }
    for (const id of k) this.netz.abreissen(id);
    b.weg = true; W.erde.eigenWeg(b); W.bildWeg(b); b.schild.remove(); W.anpassen(null, { x0: b.x - 90, x1: b.x + 90, z0: b.z - 90, z1: b.z + 90 }, true);
    for (const z of this.zuege) if (z.plan.includes(b.id)) { z.regeln = z.regeln.filter((_, i) => z.plan[i] !== b.id); z.plan = z.plan.filter(i => i !== b.id); z.weg = null; z.zeiten.neu(); }
    if (!this.frei) this.geld += this.weg.wert; this.weg = null; this.vorschau(); this.kopf(); ton.bauen(); this.bauLeiste(); this.sichern();
  }
  // ---------- Gelände formen ----------
  formen(dt) {
    const p = this.pinsel; if (!p || performance.now() - p.seit < 130) return;
    const G = this.gel ??= { art: 'glatt', r: 14 }, s = this.stelle(p.e); if (!s) return;
    this.ringZeigen(s, G.r);
    if ((p.uhr = (p.uhr ?? 0.07) + dt) < 0.066) return;
    const t = p.uhr; p.uhr = 0;
    if (!this.frei && this.geld < 50) { this.melden('Nicht genug Geld', 'geld'); return; }
    if (this.netz.naechsterTunnel(s.x, s.z, G.r + 6)) { this.melden('Hier verläuft ein Tunnel', 'tunnel'); return; }
    const v = this.welt.pinseln(G.art, s.x, s.z, G.r, t * (G.art === 'glatt' ? 3 : 5.5));
    if (!v) return;
    p.tat = true; this.karte.alt(s.x, s.z); if (!this.frei) { this.geld = Math.max(0, this.geld - v * 0.9); this.kopf(); }
  }
  pinselWeg() { const p = this.pinsel; this.pinsel = null; if (this.ring) this.ring.visible = false; if (p?.tat) { this.sichern(); ton.bauen(); } }
  ringZeigen(s, r) {
    if (!this.ring) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(98 * 3), 3)); const i = []; for (let k = 0; k < 48; k++) { const a = k * 2, b = (k + 1) * 2; i.push(a, b, a + 1, a + 1, b, b + 1); } g.setIndex(i); this.ring = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#ffd23f', side: THREE.DoubleSide, transparent: true, opacity: 0.9, depthTest: false, toneMapped: false })); this.ring.frustumCulled = false; this.ring.renderOrder = 6; this.szene.add(this.ring); }
    const a = this.ring.geometry.attributes.position; for (let k = 0; k <= 48; k++) for (const q of [0, 1]) { const w = k / 48 * 6.2832, R = r * (1 - q * 0.05) - q * 0.15, x = s.x + Math.cos(w) * R, z = s.z + Math.sin(w) * R; a.setXYZ(k * 2 + q, x, Math.max(0, this.welt.hoehe(x, z)) + 0.35, z); }
    a.needsUpdate = true; this.ring.visible = true;
  }
  /** Auswahlknöpfe für Bahnhof und Gelände in der Bauleiste. */
  wahlLeiste() {
    const t = $('l-text'), u = $('l-unter'), w = $('l-wahl'), K = (a, v, i, an) => `<button data-a="${a}" data-v="${v}" ${an === undefined ? '' : `aria-pressed="${an}"`}>${i}</button>`; $('l-hoehe').hidden = true;
    if (this.modus === 'gelaende') {
      const G = this.gel ??= { art: 'glatt', r: 14 }; $('l-ja').hidden = $('l-nein').hidden = true;
      t.textContent = { ab: 'Abtragen', auf: 'Aufschütten', glatt: 'Glätten' }[G.art]; u.textContent = 'Finger auf das Gelände halten und ziehen. Zwei Finger bewegen die Kamera.';
      w.innerHTML = `<div>${[['ab', 'Abtragen'], ['auf', 'Aufschütten'], ['glatt', 'Glätten']].map(([a, n]) => K('art', a, n, G.art === a)).join('')}</div><div>${[[8, 'Klein'], [14, 'Mittel'], [24, 'Groß']].map(([r, n]) => K('r', r, n, G.r === r)).join('')}</div>`; return;
    }
    if (this.modus === 'kreuzung') {
      const b = this.bau, p = b.plan; $('l-nein').hidden = false; $('l-ja').hidden = !p.ok; $('l-ja').querySelector('span').textContent = 'Bauen';
      t.textContent = p.ok ? (this.frei ? (b.art === 'x' ? 'Kreuzungsweiche' : 'Gleiswechsel') : euro(p.kosten)) : p.grund;
      u.textContent = !p.ok ? 'Es braucht etwa 100 m gerades Doppelgleis' : b.art === 'x' ? 'Wechsel in beide Richtungen' : 'Wechsel nur in eine Richtung';
      w.innerHTML = `<div>${[['x', 'Kreuz'], ['a', 'Einfach A'], ['b', 'Einfach B']].map(([a, n]) => K('art', a, n, b.art === a)).join('')}</div>`; return;
    }
    if (this.modus === 'parallel') {
      const b = this.bau, p = b.plan, m = `${Math.round(p.laenge * 3)} m`; $('l-nein').hidden = false; $('l-ja').hidden = !p.ok; $('l-ja').querySelector('span').textContent = 'Bauen';
      t.textContent = p.ok ? (this.frei ? `${m} Parallelgleis` : euro(p.kosten)) : p.grund;
      u.textContent = !p.ok ? 'Probier die andere Seite oder eine andere Stelle' : (this.frei ? '' : `${m}. `) + (p.hinweis ? { Tunnel: 'Endet vor einem Tunnel.', 'enge Kurve': 'Endet vor einer engen Kurve.', Gebäude: 'Endet vor einem Gebäude.', 'anderes Gleis': 'Endet vor einem anderen Gleis.' }[p.hinweis] : b.bis ? 'Tippe neu, um eine andere Stelle zu wählen.' : 'Tippe weiter hinten auf das Gleis, um es kürzer zu bauen.');
      w.innerHTML = `<div>${K('seite', -b.seite, 'Andere Seite')}${K('weichen', b.weichen ? 0 : 1, 'Mit Weichen', b.weichen)}</div>`; return;
    }
    const b = this.bhf; $('l-nein').hidden = !b; $('l-ja').hidden = !b || !!b.grund; $('l-ja').querySelector('span').textContent = 'Bauen';
    if (!b) { t.textContent = 'Platz für den Bahnhof antippen'; u.textContent = 'Er bedient alle Betriebe im Umkreis von etwa 350 m'; w.innerHTML = ''; return; }
    t.textContent = b.grund || (this.frei ? 'Bahnhof' : euro(b.kosten));
    const o = this.eigenerOrt(b.x, b.z, b.w, b.g, b.l, 0, ''), s = this.markt.quellen(o); u.textContent = s.length ? `Bedient ${s.map(q => q.name).join(', ')}` : 'Kein Betrieb in der Nähe';
    w.innerHTML = `<div>${[1, 2, 3, 4, 5, 6].map(n => K('g', n, n, b.g === n)).join('')}</div><div>${[[30, 'Kurz'], [44, 'Mittel'], [66, 'Lang']].map(([l, n]) => K('l', l, n, b.l === l)).join('')}${K('w', -1, '⟲')}${K('w', 1, '⟳')}</div>`;
  }
  wahlTipp(e) {
    const k = e.target.closest('[data-a]'); if (!k) return; const v = k.dataset.v; ton.klick();
    if (this.modus === 'gelaende') { this.gel[k.dataset.a] = k.dataset.a === 'r' ? +v : v; return this.bauLeiste(); }
    if (this.modus === 'kreuzung') { this.bau.art = v; return this.kreuzungZeigen(); }
    if (this.modus === 'parallel') { this.bau[k.dataset.a] = k.dataset.a === 'weichen' ? v === '1' : +v; return this.parallelZeigen(); }
    if (k.dataset.a === 'w') this.bhf.w += v * Math.PI / 12; else this.bhf[k.dataset.a] = +v;
    this.bahnhofPlanen();
  }
  /** Erster Tipp wählt die Strecke, ein zweiter auf dieselbe Strecke begrenzt sie. */
  parallelTipp(p) {
    const k = this.gleisBei(p), b = this.bau; if (!k) { this.melden('Tippe auf ein Gleis', 'parallel'); return; }
    ton.klick(); const e = this.netz.kanten.get(k.id);
    if (b?.plan && !b.bis && !e.fest && this.netz.strecke(this.netz.kanten.get(b.id)).some(q => q.e === e) && Math.hypot(k.x - b.x, k.z - b.z) > 20) b.bis = { id: k.id, s: k.s };
    else this.bau = { id: k.id, s: k.s, x: k.x, z: k.z, bis: null, seite: 0, weichen: b?.weichen ?? true };
    this.parallelZeigen();
  }
  parallelZeigen() {
    const b = this.bau, o = { bis: b.bis, weichen: b.weichen };
    b.plan = b.seite ? parallelPlanen(this.netz, b.id, b.s, { ...o, seite: b.seite }) : parallelBeste(this.netz, b.id, b.s, o); b.seite = b.plan.seite;
    this.vorschau(b.plan.punkte, b.plan.ok ? '#2f9bff' : '#e2231a'); this.bauLeiste();
  }
  kreuzungTipp(p) {
    const k = this.gleisBei(p); if (!k) { this.melden('Tippe auf ein Parallelgleis', 'parallel'); return; }
    ton.klick(); this.bau = { id: k.id, s: k.s, art: this.bau?.art ?? 'x' }; this.kreuzungZeigen();
  }
  kreuzungZeigen() {
    const b = this.bau, p = b.plan = kreuzungPlanen(this.netz, b.id, b.s, b.art), e = this.netz.kanten.get(b.id);
    this.vorschau(p.ok ? p.punkte : e.punkte, p.ok ? '#2f9bff' : '#e2231a'); this.bauLeiste();
  }
  /** Nächstes Gleis an einer Stelle, auch im Bahnhof. */
  gleisBei(p) {
    let best = null, d = this.fang();
    for (const e of this.netz.kanten.values()) if (e.box.x0 - d < p.x && e.box.x1 + d > p.x && e.box.z0 - d < p.z && e.box.z1 + d > p.z) for (const q of e.punkte) { const w = Math.hypot(q.x - p.x, q.z - p.z); if (w < d) { d = w; best = { id: e.id, s: q.s, tunnel: q.tunnel, x: q.x, z: q.z }; } }
    return best;
  }
  signalTipp(p) {
    const best = this.gleisBei(p);
    if (!best) return; if (best.tunnel) return this.melden('Im Tunnel geht das nicht');
    if (!this.frei && this.geld < 600) return this.melden('Nicht genug Geld', 'geld');
    const r = this.netz.signalTippen(best); if (r === 'neu') { this.zahlen(600); ton.bauen(); } else if (r === 'weg') ton.klick(); else return this.melden(r);
    melde({ typ: 'tippen' }); this.sichern();
  }
  abrissTipp(p) {
    const s = this.welt.betriebe.find(b => { if (!b.eigen || b.weg) return false; const [u, v] = this.welt.zuLokal(b, p.x, p.z); return Math.abs(u - (b.vs ?? 0)) < b.laenge / 2 + 4 && Math.abs(v) < b.hv - 3; });
    if (s) { this.weg = { bhf: s, wert: Math.round((5000 + s.gleiseZahl * 1500) / 200) * 100 + (s.lagerhaus ? 7500 : 0) }; this.vorschau(s.gleise.flatMap(i => this.netz.kanten.get(i).punkte.slice(0, -1)), '#e2231a'); this.bauLeiste(); ton.klick(); return; }
    let best = null, d = this.fang();
    for (const e of this.netz.kanten.values()) if (e.halt === undefined) for (const q of e.punkte) { const w = Math.hypot(q.x - p.x, q.z - p.z); if (w < d) { d = w; best = e; } }
    if (best?.fest) { const k = weichenstrasse(this.netz, best.id), ort = [...k].flatMap(i => [this.netz.kanten.get(i).a.n, this.netz.kanten.get(i).b.n]).flatMap(n => this.netz.knoten.get(n).seiten.flat()).map(i => this.netz.kanten.get(i).halt).find(h => h !== undefined); this.weg = { strasse: k, ort, wert: 0 }; this.vorschau([...k].flatMap(i => this.netz.kanten.get(i).punkte), '#e2231a'); this.bauLeiste(); ton.klick(); return; }
    this.weg = best && { id: best.id, wert: Math.round(best.laenge * 2) * 10 };
    this.vorschau(best?.punkte, '#e2231a'); this.bauLeiste(); ton.klick();
  }
  setzeModus(m) {
    this.modus = m; document.body.classList.toggle('baut', m !== 'schau'); this.bau = null; this.weg = null; this.bhf = null; this.pinselWeg(); this.vorschau();
    document.querySelectorAll('#modi button').forEach(b => b.setAttribute('aria-pressed', b.dataset.m === (m === 'schau' ? m : 'gleis')));
    if (m !== 'schau') { this.schliessen(); this.kam.art = 'frei'; }
    this.bauLeiste();
  }

  // ---------- Tafeln ----------
  zeigen(art, html) { this.blatt = art; const b = $('blatt'); b.innerHTML = html; b.hidden = false; b.scrollTop = 0; document.body.classList.add('blatt'); }
  schliessen() { this.blatt = null; this.gewaehlt = null; this.kam.art = 'frei'; $('blatt').hidden = true; document.body.classList.remove('blatt'); }
  kopfzeile(t, u) { return `<header><div><h2>${sauber(t)}</h2><p id="b-unter">${sauber(u)}</p></div><button class="rund" data-t="zu" aria-label="Schließen">${icon('zu')}</button></header>`; }
  zeigeBetrieb(b) {
    if (this.modus !== 'schau') this.setzeModus('schau');
    this.kam.art = 'frei'; if (this.betrieb !== b) this.tafel = false; this.betrieb = b; this.kauf = { lok: 'dampf', wagen: (g => g.includes('personen') || !g.length ? ['personen', 'personen'] : g.includes('holz') || g.includes('bretter') ? ['rungen', 'rungen', 'rungen'] : ['lore', 'lore', 'lore'])(this.markt.gibt(b)) };
    this.betriebBlatt();
  }
  laengste(b) { return Math.min(8, Math.floor(((b.laenge ?? 44) - 10) / 6.1)); }
  betriebBlatt() {
    const b = this.betrieb, M = this.markt, k = this.kauf, preis = LOKS[k.lok].preis + k.wagen.reduce((s, w) => s + WAGEN[w].preis, 0), S = M.quellen(b);
    const farbe = g => `<i style="background:${GUETER[g].farbe}"></i>${GUETER[g].name}`, liste = (t, l) => l.length ? `<section><h3>${t}</h3><ul class="gut">${l.join('')}</ul></section>` : '';
    const reiter = `<div class="teil"><button data-t="reiter" data-w="" aria-pressed="${!this.tafel}">Bahnhof</button><button data-t="reiter" data-w="1" aria-pressed="${!!this.tafel}">Fahrplan</button></div>`;
    if (this.tafel) { this.zeigen('betrieb', this.kopfzeile(b.name, '') + reiter + '<div id="tafel"></div>'); this.blattAktuell(); return; }
    const holen = M.gibt(b).map(g => `<li>${farbe(g)}<b data-lager="${g}"></b></li>`), braucht = M.bedarf(b).map(g => `<li>${farbe(g)}<b data-preis="${g}"></b></li>`);
    const info = b.eigen ? (S.length ? `Bedient ${S.map(q => q.name).join(', ')}` : 'Kein Betrieb in der Nähe') : b.art === 'dorf' ? 'Dorf mit Bahnhof' : { wald: 'Hier wird Holz geschlagen', saege: 'Macht aus Holz Bretter', bruch: 'Hier wird Stein gebrochen', zeche: 'Hier wird Kohle gefördert' }[b.art];
    this.zeigen('betrieb', this.kopfzeile(b.name, info) + reiter +
      `<div class="zwei" style="margin-top:12px">${liste('Zum Abholen', holen)}${liste('Preis je Stück', braucht)}</div>
      ${b.lagerhaus ? `<h3>Lagerhaus</h3><p class="hin" id="b-lager"></p>` : `<div class="reihe"><button data-t="lagerhaus">Lagerhaus bauen${this.frei ? '' : ' für ' + euro(15000)}</button></div>`}
      <h3>Ausbau</h3><p class="hin">${b.gleise.length} ${b.gleise.length === 1 ? 'Gleis' : 'Gleise'}, ${(b.laenge ?? 44) * 3} m lang, für Züge bis ${this.laengste(b)} Wagen</p><div class="reihe"><button data-t="ausbau" data-w="gleis">${icon('plus')}Gleis${this.frei ? '' : ' ' + euro(Math.round((4000 + (b.laenge ?? 44) * 40) / 100) * 100)}</button><button data-t="ausbau" data-w="lang" ${(b.laenge ?? 44) >= 66 ? 'disabled' : ''}>${(b.laenge ?? 44) >= 66 ? 'Größte Länge' : 'Verlängern'}</button></div>
      ${b.eigen ? `<div class="reihe"><label class="feld">Name<input id="b-name" maxlength="18" autocomplete="off" enterkeyhint="done"></label></div>` : ''}
      <h3>Zug kaufen</h3>
      <div class="wahl">${Object.entries(LOKS).map(([id, l]) => `<button data-t="lok" data-w="${id}" aria-pressed="${k.lok === id}"><b>${l.name}</b><span>${Math.round(l.tempo * 3)} km/h, ${euro(l.preis)}</span></button>`).join('')}</div>
      <div class="wagen">${Object.entries(WAGEN).map(([id, w]) => `<div><span><b>${w.name}</b>${euro(w.preis)}</span><button data-t="minus" data-w="${id}" aria-label="${w.name} weniger">${icon('minus')}</button><output>${k.wagen.filter(x => x === id).length}</output><button data-t="mehr" data-w="${id}" aria-label="${w.name} mehr">${icon('plus')}</button></div>`).join('')}</div>
      <button class="gross" data-t="kaufen">Kaufen${this.frei ? '' : ' für ' + euro(preis)}</button>`);
    if (b.eigen) { const f = $('b-name'); f.value = b.ort; f.onchange = () => { const n = f.value.trim(); if (!n) { f.value = b.ort; return; } b.ort = n; this.welt.benennen(b); b.schild.firstChild.textContent = b.name; this.welt.neuZeigen(b); document.querySelector('#blatt h2').textContent = b.name; this.sichern(); }; f.onkeydown = e => { if (e.key === 'Enter') f.blur(); }; }
    this.blattAktuell();
  }
  zeigeZug(z) { if (this.modus !== 'schau') this.setzeModus('schau'); if (this.gewaehlt !== z) { this.offenerHalt = null; this.haltWahl = false; } this.gewaehlt = z; this.zugBlatt(); if (this.kam.art === 'frei') { this.kam.art = 'folgen'; this.kam.off = 0.5; this.kam.weit = Math.min(this.kam.weit, 48); this.kam.neig = Math.min(this.kam.neig, 0.5); } }
  zugBlatt() {
    const z = this.gewaehlt;
    const hand = `<div class="fahren"><label for="regler">Regler</label><input id="regler" type="range" min="0" max="100" value="${z.regler * 100}"><button data-t="halt" class="rot">Halt</button></div>
      <div class="reihe vier"><button data-t="richtung">${icon('wenden')}<span id="z-richtung">${z.dir > 0 ? 'Vorwärts' : 'Rückwärts'}</span></button><button data-t="weiche" id="z-weiche">${icon('weiche')}<span>Weiche</span></button><button data-t="pfeife">${icon('pfeife')}<span>Pfeife</span></button><button data-t="abwerfen">${icon('tief')}<span>Abladen</span></button></div>`;
    const plan = z.auto ? this.planHtml(z) : '', oben = this.blatt === 'zug' ? $('blatt').scrollTop : 0;
    this.zeigen('zug', this.kopfzeile(z.name, '') +
      `<div class="teil"><button data-t="hand" aria-pressed="${!z.auto}">Selbst fahren</button><button data-t="auto" aria-pressed="${z.auto}">Nach Fahrplan</button></div>${z.auto ? plan : hand}
      <ul class="ladung">${z.wagen.map((w, i) => `<li data-wagen="${i}"></li>`).join('')}</ul>
      <div class="reihe"><button data-t="folgen" aria-pressed="${this.kam.art === 'folgen'}">${icon('kamera')}<span>Verfolgen</span></button><button data-t="stand" aria-pressed="${this.kam.art === 'stand'}">${icon('stand')}<span>Führerstand</span></button><button data-t="verkaufen">${icon('geld')}<span>Verkaufen</span></button></div>`);
    $('blatt').scrollTop = oben; this.blattAktuell();
  }
  /** Ändert den Plan eines Zugs und aller Züge seiner Linie. */
  planAendern(z, f, neu = true) { for (const q of this.zuege) if (q === z || (q.linie === z.linie && z.takt)) { f(q); if (neu) q.zeiten.neu(); } this.sichern(); }
  /** Kauft einen gleichen Zug, der dieselbe Linie um einen Takt versetzt fährt. */
  taktzug(z) {
    const B = this.welt.betriebe, voll = new Set(this.zuege.flatMap(x => x.belegt())), preis = LOKS[z.art].preis + z.wagen.reduce((s, x) => s + WAGEN[x.art].preis, 0);
    for (const id of new Set(z.plan)) {
      const g = this.leitung.gleiseMit(B[id], z.plan).find(x => !voll.has(x)); if (!g || !this.leitung.passtNoch(z.plan, id)) continue;
      if (!this.zahlen(preis)) return;
      const n = Zug.neu(this, z.art, z.wagen.map(w => w.art), g); Object.assign(n, { auto: true, plan: [...z.plan], regeln: z.regeln.map(r => ({ ...r })), takt: z.takt, start: z.start, linie: z.linie, farbe: z.farbe });
      n.zeiten.neu(); this.zuege.push(n); ton.pfiff(n.art); this.melden(`${n.name} fährt jetzt mit`); this.sichern(); this.zugBlatt(); return;
    }
    this.melden('Mehr Züge würden sich gegenseitig blockieren. Baue mehr Bahnhofsgleise.', 'platz', 3600);
  }
  tafelZeichnen() {
    const b = this.betrieb, B = this.welt.betriebe, l = this.zuege.flatMap(z => z.zeiten.halte(b.id)).sort((p, q) => p.ab + p.spaet - q.ab - q.spaet).slice(0, 9), jetzt = this.minute;
    const zeilen = l.map(h => {
      const n = h.z.plan.length, nach = B[h.z.plan[(h.i + 1) % n]], kante = h.da ? h.z.pfad.map(p => p.e).find(e => b.gleise.includes(e)) : h.z.weg && h.z.ziel?.id === b.id ? h.z.zielKante : null, gl = b.gleise.indexOf(kante);
      const lage = h.etwa ? (h.da ? 'steht' : `in ${Math.max(1, Math.round((h.an ?? h.ab) - jetzt))} min`) : h.spaet > 1 ? `+${h.spaet}` : 'pünktlich';
      return `<tr><td>${h.etwa ? '' : `<small>an ${uhrzeit(h.an)}</small>`}<b>${h.etwa ? 'ca. ' : ''}${uhrzeit(h.ab)}</b></td><td><b>${sauber(nach.ort)}</b><small>${sauber(h.z.name)}${h.z.takt ? `, alle ${dauer(h.z.takt)}` : ''}</small></td><td>${gl >= 0 ? gl + 1 : ''}</td><td class="${h.spaet > 1 && !h.etwa ? 'spaet' : ''}">${lage}</td></tr>`;
    }).join('');
    const html = `<header><b>Abfahrt</b><b>${uhrzeit(Math.floor(jetzt))}</b></header>` + (l.length ? `<table><thead><tr><th>Zeit</th><th>Nach</th><th>Gleis</th><th></th></tr></thead><tbody>${zeilen}</tbody></table>` : '<p>Hier hält noch kein Zug nach Fahrplan.</p>'), t = $('tafel');
    if (t && t.dataset.h !== html) { t.dataset.h = html; t.innerHTML = html; }
  }
  /** Halte, Takt und Regeln des gewählten Zugs. */
  planHtml(z) {
    const B = this.welt.betriebe, F = z.zeiten, n = z.plan.length, fest = z.takt && n > 1; if (fest) F.ausrichten();
    const wahl = `<p class="hin">${n < 2 ? 'Tippe nacheinander die Halte an.' : 'Welcher Halt soll dazukommen?'}</p><div class="halte">${B.filter(b => !b.weg && this.erreichbar(z, b)).map(b => { const k = z.plan.flatMap((p, i) => p === b.id ? [i + 1] : []); return `<button data-t="plan" data-w="${b.id}" aria-pressed="${k.length > 0}"><b>${k.join(', ') || '+'}</b>${sauber(b.name)}</button>`; }).join('')}</div>`;
    const u = n > 1 ? F.umlauf() : null, zeilen = z.plan.map((p, i) => {
      const r = F.regel(i), auf = this.offenerHalt === i, zeit = fest ? `<span class="zeit"><small>an ${uhrzeit(F.soll('an', i, i === 0 ? z.runde + 1 : z.runde))}</small><b>ab ${uhrzeit(F.soll('ab', i, i === 0 ? z.runde + 1 : z.runde))}</b></span>` : `<span class="zeit"><small>${REGELN[r.r]}</small></span>`;
      return `<li class="${auf ? 'auf' : ''}"><button data-t="halt_" data-w="${i}" aria-expanded="${auf}"><b>${i + 1}</b><span>${sauber(B[p].ort)}${fest && r.r !== 'sofort' ? `<small>${REGELN[r.r]}</small>` : ''}</span>${zeit}</button>${auf ? `<div class="wahl drei">${Object.entries(REGELN).map(([k, t]) => `<button data-t="regel" data-w="${k}" aria-pressed="${r.r === k}">${t}</button>`).join('')}</div>
        <div class="stell"><span>Hält mindestens</span><button data-t="dauer" data-w="-2" aria-label="Kürzer">${icon('minus')}</button><output>${r.h} min</output><button data-t="dauer" data-w="2" aria-label="Länger">${icon('plus')}</button></div>
        ${fest ? `<div class="stell"><span>Abfahrt</span><button data-t="abfahrt" data-w="-5" aria-label="Früher">${icon('minus')}</button><output>${uhrzeit(F.soll('ab', i, i === 0 ? z.runde + 1 : z.runde))}</output><button data-t="abfahrt" data-w="5" aria-label="Später">${icon('plus')}</button></div>` : ''}
        <div class="reihe"><button data-t="haltweg">Halt entfernen</button></div>` : ''}</li>`;
    }).join('');
    const linie = this.zuege.filter(q => q.linie === z.linie && q.auto).length, platz = [...new Set(z.plan)].reduce((a, p) => a + B[p].gleise.length, 0) - 1, preis = LOKS[z.art].preis + z.wagen.reduce((s, x) => s + WAGEN[x.art].preis, 0);
    return (n ? `<ol class="plan">${zeilen}</ol>` : '') + (n < 2 || this.haltWahl ? wahl : '') + (n > 1 ? `<div class="reihe"><button data-t="haltdazu">${this.haltWahl ? 'Fertig' : 'Halt hinzufügen'}</button></div>
      <h3>Takt</h3><div class="takt">${TAKTE.map(t => `<button data-t="takt" data-w="${t}" aria-pressed="${z.takt === t}">${t ? dauer(t) : 'Ohne'}</button>`).join('')}</div>
      <p class="hin">${!z.takt ? 'Der Zug fährt, sobald er fertig ist.' : u.konflikt ? `Die Strecke ist eingleisig, bei diesem Takt kämen sich Züge entgegen. ${F.passender(platz) ? `Alle ${dauer(F.passender(platz))} klappt es.` : 'Baue unterwegs einen Bahnhof zum Ausweichen oder ein zweites Gleis.'}` : u.zuege > platz ? `Dafür wären ${u.zuege} Züge nötig, an den Halten ist aber nur Platz für ${platz}. Nimm einen längeren Takt oder baue mehr Bahnhofsgleise.` : F.verspaetung >= 12 && z.runde > 1 ? `Der Zug ist ${F.verspaetung} min verspätet. Bleibt das so, ist der Takt für diese Strecke zu eng: Nimm einen längeren.` : linie >= u.zuege ? `Alle ${dauer(z.takt)} fährt ein Zug. ${linie > 1 ? `${linie} Züge teilen sich die Linie.` : ''}` : `Eine Runde dauert ${u.U % 60 ? u.U + ' min' : dauer(u.U)}. Für den Takt brauchst du ${u.zuege} Züge, ${linie === 1 ? 'einer fährt' : linie + ' fahren'} schon.`}</p>
      ${z.takt && !u.konflikt && linie < Math.min(platz, u.zuege) ? `<button class="gross" data-t="verstaerken">Gleichen Zug kaufen${this.frei ? '' : ' für ' + euro(preis)}</button>` : ''}` : '');
  }
  /** Nur Bahnhöfe, zu denen vom Zug aus Gleise führen, oder die schon im Plan stehen. */
  erreichbar(z, b) { const p = z.pfad[0]; return z.plan.includes(b.id) || !!this.netz.weg([{ e: p.e, r: 1, d: 0 }, { e: p.e, r: -1, d: 0 }], new Set(b.gleise), () => true) || b.gleise.includes(p.e); }
  zeigeListe() {
    if (this.modus !== 'schau') this.setzeModus('schau');
    this.zeigen('liste', this.kopfzeile('Züge', this.zuege.length ? 'Antippen, um einen Zug zu steuern' : '') + (this.zuege.length ? `<div class="halte">${this.zuege.map(z => `<button data-t="zug" data-w="${z.id}"><b>${LOKS[z.art].name[0]}</b><span>${z.name}<small data-zug="${z.id}"></small></span></button>`).join('')}</div>` : '<p class="hin">Noch keine Züge. Tippe auf ein blaues Bahnhofsschild, um dort einen Zug zu kaufen.</p>'));
    this.blattAktuell();
  }
  zeigeMenue() {
    if (this.modus !== 'schau') this.setzeModus('schau');
    this.menueBlatt();
    this.pause = this.zeit; this.zeit = 0;
  }
  menueBlatt() {
    this.zeigen('menue', this.kopfzeile('Pause', 'Das Spiel speichert von selbst') + `<h3>Grafik</h3><div class="wahl drei">${REIHE.map(n => `<button data-t="grafik" data-w="${n}" aria-pressed="${n === this.stufe}">${STUFEN[n].name}</button>`).join('')}</div><div class="reihe"><button data-t="fps" aria-pressed="${this.zeigeFps}">Bildrate einblenden</button><button data-t="tag" aria-pressed="${!!this.immerTag}">Immer Tag</button><button data-t="leistung">Leistungstest</button></div><h3>So geht es</h3><ol class="hilfe"><li><b>Gleis:</b> offenes Ende antippen, Ziel antippen, Punkt zurechtziehen, „Bauen“.</li><li><b>Weiche:</b> Starte ein neues Gleis mitten auf einem alten. Der blaue Pfeil stellt sie um.</li><li><b>Parallel:</b> Tippe ein Gleis an, dann entsteht daneben ein zweites mit Weichen. So kommen Züge aneinander vorbei.</li><li><b>Kreuzung:</b> Baut Weichen zwischen zwei Parallelgleise. Züge fahren rechts und wechseln dort die Seite.</li><li><b>Bahnhof:</b> Schließe jedes Gleis einzeln an. Mehr Gleise und längere Bahnsteige gibt es auf der Bahnhofstafel.</li><li><b>Brücke:</b> entsteht über Wasser und Tälern von selbst. Mit den Höhenpfeilen kommst du über andere Gleise.</li><li><b>Tunnel:</b> entsteht, wenn der Berg hoch genug über dem Gleis steht. Mit dem Pfeil nach unten legst du das Ziel tiefer.</li><li><b>Signale:</b> Zwischen zwei Signalen fährt immer nur ein Zug. Lange Strecken bekommen sie von selbst, mehr setzt du unter „Bauen“.</li><li><b>Takt:</b> Eine Spielminute dauert eine Sekunde. Wähle beim Zug einen Takt, dann hält er feste Zeiten ein.</li><li><b>Lagerhaus:</b> Züge laden dort ab, was unterwegs niemand kauft. Bei guten Preisen holst du es wieder ab.</li><li><b>Kamera:</b> ein Finger schiebt, zwei Finger zoomen, drehen und kippen.</li></ol><div class="reihe"><button data-t="titel">Zum Titelbild</button></div>`);
  }
  blattAktuell() {
    if (this.blatt === 'betrieb' && this.tafel) this.tafelZeichnen();
    else if (this.blatt === 'betrieb') {
      const b = this.betrieb, M = this.markt, S = M.quellen(b);
      document.querySelectorAll('[data-lager]').forEach(e => { e.textContent = Math.floor(S.reduce((a, q) => a + (q.lager[e.dataset.lager] ?? 0), 0)); });
      document.querySelectorAll('[data-preis]').forEach(e => { const g = e.dataset.preis, q = S.find(q => BETRIEBE[q.art].nimmt.includes(g)); if (!q) return; const t = M.trend(q, g); e.textContent = `${M.preis(q, g).toFixed(1).replace('.', ',')} € ${t > 0 ? '▲' : t < 0 ? '▼' : '●'}`; e.className = t > 0 ? 'hoch' : t < 0 ? 'tief' : ''; });
      const l = $('b-lager'); if (l) l.textContent = Object.keys(b.stapel ?? {}).filter(g => M.imLager(b, g)).map(g => `${GUETER[g].name} ${M.imLager(b, g)}`).join(', ') || 'Leer. Züge laden hier alles ab, was unterwegs niemand kauft, und holen es später wieder ab.';
    }
    if (this.blatt === 'liste') document.querySelectorAll('[data-zug]').forEach(e => { const z = this.zuege.find(q => q.id == e.dataset.zug); if (z) e.textContent = z.auto ? (z.text || 'Fahrplan') + (z.zeiten.verspaetung > 1 ? `, +${z.zeiten.verspaetung} min` : '') : z.v ? `${Math.round(Math.abs(z.v) * 3)} km/h` : 'Steht'; });
    if (this.blatt === 'zug') {
      const z = this.gewaehlt, h = z.halt();
      $('b-unter').textContent = `${Math.round(Math.abs(z.v) * 3)} km/h. ${z.auto ? z.text + (z.zeiten.verspaetung > 1 ? `, +${z.zeiten.verspaetung} min` : '') : h && !z.v ? 'Lädt in ' + h.ort : 'Von Hand'}${this.frei ? '' : `. Verdient: ${euro(z.verdient)}`}`;
      z.wagen.forEach((w, i) => { const e = document.querySelector(`[data-wagen="${i}"]`), t = `${w.menge}/${WAGEN[w.art].platz}`; if (e && e.dataset.k !== t + w.gut) { e.dataset.k = t + w.gut; e.innerHTML = `<i style="width:${100 * w.menge / WAGEN[w.art].platz}%;background:${GUETER[w.gut]?.farbe ?? 'transparent'}"></i><span>${t}</span>`; e.title = WAGEN[w.art].name; } });
      const k = $('z-weiche'); if (k) { const f = z.naechsteWeiche(); k.disabled = !f; k.lastChild.textContent = f ? 'Weiche ' + this.seite(f) : 'Keine Weiche'; }
      const r = $('regler'); if (r && document.activeElement !== r) r.value = z.regler * 100;
    }
  }
  seite(f) {
    const n = f.knoten, blick = id => { const e = this.netz.kanten.get(id), v = e.a.n === n.id && e.a.s === f.seite, p = e.punkte[v ? Math.min(12, e.punkte.length - 1) : Math.max(0, e.punkte.length - 13)]; return p; };
    const s = f.seite ? -1 : 1, dx = Math.cos(n.w) * s, dz = Math.sin(n.w) * s, l = n.seiten[f.seite], q = l.map(id => { const p = blick(id); return dx * (p.z - n.z) - dz * (p.x - n.x); });
    return q[f.i] < q[1 - f.i] ? 'links' : 'rechts';
  }
  knoepfe() {
    const neu = (frei, k) => {
      // Ein vorhandener Spielstand wird erst nach Rückfrage ersetzt.
      if (!$('weiter').hidden && !k.dataset.sicher) { const t = k.textContent; k.dataset.sicher = 1; k.textContent = 'Alten Spielstand ersetzen?'; setTimeout(() => { delete k.dataset.sicher; k.textContent = t; }, 3500); return; }
      $('hinweis').hidden = true;
      if (this.zuege.length || this.welt.betriebe.length > 6 || this.netz.kanten.size > 36) this.neueWelt((Math.random() * 1e9) | 0);
      this.frei = frei; this.starten(); this.melden(frei ? 'Bau, was du willst' : 'Viel Erfolg!');
    };
    $('weiter').onclick = () => { const d = this.gespeichert(); if (d) { try { this.laden(d); } catch (e) {
      // Nie überschreiben: Der alte Stand wandert unverändert in jeden neuen Spielstand mit.
      console.warn(e); this.alt = d; this.neueWelt((Math.random() * 1e9) | 0); $('weiter').hidden = true; $('hinweis').hidden = false; return;
    } this.starten(); } };
    $('neu').onclick = e => neu(false, e.currentTarget); $('neu-frei').onclick = e => neu(true, e.currentTarget);
    $('tal').onclick = () => { const k = this.kam.dreh; this.neueWelt((Math.random() * 1e9) | 0); this.kam.dreh = k; };
    document.querySelectorAll('#modi button').forEach(b => { b.onclick = () => { ton.klick(); if (b.dataset.m === 'liste') this.zeigeListe(); else if (b.dataset.m === 'karte') this.karte.auf(); else this.setzeModus(b.dataset.m === 'schau' || this.modus !== 'schau' ? 'schau' : 'gleis'); }; });
    document.querySelectorAll('#l-arten button').forEach(b => { b.onclick = () => { ton.klick(); this.setzeModus(b.dataset.art); }; });
    $('l-wahl').addEventListener('click', e => this.wahlTipp(e)); $('k-zu').onclick = () => { ton.klick(); this.karte.zu(); };
    $('l-ja').onclick = () => this.bestaetigen();
    $('l-nein').onclick = () => { if (this.modus === 'gleis' && this.bau?.nach) { this.bau = { von: this.bau.von, hoch: 0 }; } else this.bau = null; this.weg = null; this.bhf = null; this.vorschau(); this.bauLeiste(); };
    $('hoch').onclick = () => { this.bau.hoch += 1; this.planZeigen(); }; $('tief').onclick = () => { this.bau.hoch -= 1; this.planZeigen(); };
    $('tempo').onclick = () => { if (!this.zeit) return; this.zeit = this.zeit === 1 ? 2 : this.zeit === 2 ? 4 : 1; $('tempo').textContent = this.zeit + '×'; };
    $('laut').onclick = () => { ton.schalten(!ton.an); $('laut').innerHTML = icon(ton.an ? 'laut' : 'stumm'); $('laut').setAttribute('aria-label', ton.an ? 'Ton aus' : 'Ton an'); };
    $('menue').onclick = () => this.zeigeMenue();
    $('blatt').addEventListener('input', e => { if (e.target.id === 'regler') this.gewaehlt.regler = e.target.value / 100; });
    $('blatt').addEventListener('change', e => { if (e.target.id === 'regler') e.target.blur(); });
    $('blatt').addEventListener('click', e => {
      const k = e.target.closest('[data-t]'); if (!k) return;
      const w = k.dataset.w, z = this.gewaehlt, q = this.kauf;
      if (this.blatt === 'menue' && this.pause !== undefined && !['grafik', 'fps', 'tag'].includes(k.dataset.t)) { this.zeit = this.pause; this.pause = undefined; }
      ton.klick();
      ({
        zu: () => this.schliessen(),
        grafik: () => { this.grafik(w); this.menueBlatt(); this.sichern(); },
        tag: () => { this.immerTag = !this.immerTag; this.tageslauf.uhr = 9; this.menueBlatt(); this.sichern(); },
        leistung: () => this.leistungstest(), zurueckMenue: () => this.menueBlatt(),
        fps: () => { this.zeigeFps = !this.zeigeFps; $('fps').hidden = !this.zeigeFps; this.menueBlatt(); this.sichern(); },
        titel: () => { this.sichern(); this.schliessen(); this.laeuft = false; document.body.classList.remove('laeuft'); $('weiter').hidden = false; },
        lok: () => { q.lok = w; this.betriebBlatt(); },
        mehr: () => { const n = this.laengste(this.betrieb); if (q.wagen.length >= n) return this.melden(`Mehr als ${n} Wagen passen nicht an den Bahnsteig`); q.wagen.push(w); this.betriebBlatt(); },
        minus: () => { const i = q.wagen.lastIndexOf(w); if (i >= 0) q.wagen.splice(i, 1); this.betriebBlatt(); },
        ausbau: () => this.ausbauen(w),
        reiter: () => { this.tafel = !!w; this.betriebBlatt(); },
        lagerhaus: () => { const b = this.betrieb; if (!this.zahlen(15000)) return; b.lagerhaus = true; b.stapel ??= {}; this.welt.neuZeigen(b); ton.bauen(); this.betriebBlatt(); this.sichern(); },
        kaufen: () => {
          while (q.wagen.length > this.laengste(this.betrieb)) q.wagen.pop();
          const voll = new Set(this.zuege.flatMap(x => x.belegt())), an = x => { const e = this.netz.kanten.get(x); return [e.a, e.b].filter(o => this.netz.knoten.get(o.n).seiten[1 - o.s].length).length; }, g = this.betrieb.gleise.filter(x => !voll.has(x)).sort((x, y) => an(y) - an(x))[0]; // am besten ein angeschlossenes Gleis
          if (!g) return this.melden('Alle Bahnhofsgleise sind belegt');
          if (!this.zahlen(LOKS[q.lok].preis + q.wagen.reduce((s, x) => s + WAGEN[x].preis, 0))) return;
          const n = Zug.neu(this, q.lok, q.wagen, g); this.zuege.push(n); ton.pfiff(n.art); this.zeigeZug(n); this.sichern();
        },
        hand: () => { z.auto = false; z.weg = null; z.regler = 0; this.zugBlatt(); },
        auto: () => { z.auto = true; z.weg = null; z.durch = z.zwischen = false; z.pause = 1; z.regler = 0; z.text = ''; z.zeiten.neu(); this.zugBlatt(); },
        plan: () => { if (z.plan.at(-1) !== +w && z.plan.length < 8) this.planAendern(z, q => { q.plan.push(+w); q.zeiten.aendern(q.plan.length - 1, {}); }); this.haltWahl = z.plan.length < 2; this.zugBlatt(); },
        haltdazu: () => { this.haltWahl = !this.haltWahl; this.offenerHalt = null; this.zugBlatt(); },
        halt_: () => { this.offenerHalt = this.offenerHalt === +w ? null : +w; this.haltWahl = false; this.zugBlatt(); },
        regel: () => { this.planAendern(z, q => q.zeiten.aendern(this.offenerHalt, { r: w }), false); this.zugBlatt(); },
        dauer: () => { this.planAendern(z, q => q.zeiten.aendern(this.offenerHalt, { h: klemme(q.zeiten.regel(this.offenerHalt).h + +w, 1, 90) })); this.zugBlatt(); },
        abfahrt: () => { const i = this.offenerHalt; this.planAendern(z, q => { if (i === 0) { q.start = (q.start + +w + q.takt) % q.takt; } else q.zeiten.aendern(i, { w: klemme(q.zeiten.regel(i).w + +w, 0, 120) }); }); this.zugBlatt(); },
        haltweg: () => { const i = this.offenerHalt; this.offenerHalt = null; this.planAendern(z, q => { q.plan.splice(i, 1); q.regeln.splice(i, 1); }); this.zugBlatt(); },
        takt: () => { this.planAendern(z, q => { q.takt = +w; q.start = 0; }); this.zugBlatt(); },
        verstaerken: () => this.taktzug(z),
        halt: () => { z.regler = 0; $('regler').value = 0; },
        richtung: () => { if (Math.abs(z.v) > 0.3) return this.melden('Erst anhalten'); z.dir = -z.dir; $('z-richtung').textContent = z.dir > 0 ? 'Vorwärts' : 'Rückwärts'; },
        weiche: () => { const f = z.naechsteWeiche(); if (f) { f.knoten.stellung[f.seite] = 1 - f.i; this.blattAktuell(); } },
        pfeife: () => { ton.pfiff(z.art); for (let i = 0; i < 5; i++) this.rauch.puff(z.anLok(z.art === 'dampf' ? new THREE.Vector3(-0.62, 2.85, 0.18) : z.schlot), { x: 0, y: 3 + i * 0.5, z: 0 }, { gr: 0.08, wachs: 0.8, dicht: 0.45, ende: 1.6 }); },
        abwerfen: () => { if (z.v) return this.melden('Erst anhalten'); z.wagen.forEach(x => Object.assign(x, { menge: 0, gut: null, von: null })); this.melden('Ladung abgeworfen'); this.blattAktuell(); },
        folgen: () => { this.kam.art = this.kam.art === 'folgen' ? 'frei' : 'folgen'; this.kam.off = 0.5; this.kam.weit = Math.min(this.kam.weit, 48); this.zugBlatt(); },
        stand: () => { this.kam.art = this.kam.art === 'stand' ? 'folgen' : 'stand'; this.kam.off = 0; this.zugBlatt(); },
        verkaufen: () => { if (!k.dataset.sicher) { k.dataset.sicher = 1; k.lastChild.textContent = 'Wirklich?'; return; } const p = (LOKS[z.art].preis + z.wagen.reduce((s, x) => s + WAGEN[x.art].preis, 0)) / 2; this.zuege = this.zuege.filter(x => x !== z); if (!this.frei) this.geld += p; this.kopf(); this.schliessen(); this.melden('Zug verkauft'); this.sichern(); },
        zug: () => this.zeigeZug(this.zuege.find(x => x.id == w)),
      })[k.dataset.t]?.();
    });
  }
}
try { window.spiel = new Spiel(); document.body.classList.add('bereit'); } catch (e) { console.error(e); document.querySelector('#titel p').textContent = 'Das Spiel konnte nicht starten. Dein Browser braucht WebGL.'; }
