// Spielablauf, Kamera, Eingabe und Anzeige.
import * as THREE from 'three';
import { Blick, klemme, misch } from './form.js';
import { landLaden } from './land.js';
import { Welt } from './welt.js';
import { Strecken } from './strecken.js';
import { Gleise } from './gleise.js';
import { Gleisbild } from './gleisbild.js';
import { Strassen, Strassenbild } from './strassen.js';
import { Verkehr } from './verkehr.js';
import { Tram, Trambild } from './tram.js';
import { U, verschieben } from './ursprung.js';
import { Karte } from './karte.js';
import { Himmel } from './himmel.js';
import { Tageslauf } from './licht.js';
import { texturenErzeugen, stoffStufe, uni } from './stoffe.js';
import { ton } from './ton.js';
import { Betrieb } from './betrieb.js';
import { Fuehrerstand } from './fuehrerstand.js';
import { Ziele } from './ziele.js';
import { Taktmenue } from './takt.js';
import { Stoerung } from './stoerung.js';
import { Wetter, WETTER, JAHR } from './wetter.js';

const $ = id => document.getElementById(id);
const SCHLUESSEL = 'schmalspurtal-sachsen', ALT = 'schmalspurtal1'; // der Stand des alten Modus bleibt unter seinem Namen liegen
const nativ = window.webkit?.messageHandlers?.spiel;
const melde = m => { try { nativ?.postMessage(m); } catch { /* läuft nicht in der App */ } };
const sauber = t => String(t).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
const icon = n => `<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#i-${n}"/></svg>`;
const km = m => (m / 1000).toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' km';
const uhrzeit = m => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(Math.floor(m % 60)).padStart(2, '0')}`;
const einfach = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss');

// Grafikstufen: Auflösung, Schattenkarte, Schattenweite, Spiegelung, Gras, Weite der feinen Bäume und Häuser
const STUFEN = {
  hoch: { name: 'Hoch', dpr: 2, schatten: 2048, spiegel: 0.5, gras: 6500, baum: 85, haus: 120, wald: 560, orte: 1300, gleis: 90, takt: 1 },
  mittel: { name: 'Mittel', dpr: 1.5, schatten: 1536, spiegel: 0.35, gras: 2500, baum: 55, haus: 75, wald: 440, orte: 1000, gleis: 60, takt: 2 },
  niedrig: { name: 'Niedrig', dpr: 1.15, schatten: 1024, spiegel: 0, gras: 0, baum: 26, haus: 40, wald: 320, orte: 750, gleis: 38, takt: 3 },
};
const REIHE = Object.keys(STUFEN), WEIT = 1100, TEMPO = [1, 2, 5, 10, 20, 60, 120, 240];

class Spiel {
  constructor(land) {
    this.land = land;
    this.renderer = new THREE.WebGLRenderer({ canvas: $('bild'), antialias: true, powerPreference: 'high-performance' });
    const r = this.renderer;
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 0.92; r.info.autoReset = false;
    texturenErzeugen();
    this.szene = new THREE.Scene();
    this.auge = new THREE.PerspectiveCamera(46, 1, 0.3, 9000); this.auge.layers.enable(1); // Gras und Linien; fehlen im Spiegelbild
    this.himmel = new Himmel(r, this.szene); this.tageslauf = new Tageslauf(this); this.wetter = new Wetter(this.szene);
    this.sicht = new THREE.Frustum(); this.blick = new Blick(); this.messung = { bilder: 0, zeit: 0, ruhe: 3 };
    this.kam = { x: 0, z: 0, y: 6, weit: 190, dreh: 0.6, neig: 0.42, art: 'frei', off: 0 }; this.minute = 9.5 * 60; this.zeit = 1; this.laeuft = false; this.blatt = null; this.start = null; this.meldungen = new Map(); this.schildKn = [];
    const s = this.gespeichert(), g = s?.grafik; this.stufe = STUFEN[g?.stufe] ? g.stufe : 'hoch'; this.zeigeFps = !!g?.fps; this.immerTag = !!g?.tag;
    this.welt = new Welt(land, this.szene); this.strecken = new Strecken(land); this.gleise = new Gleise(land); this.gleise.tunnelPruefen(this.welt.erde); this.welt.gleise = this.gleise; this.strassen = this.welt.strassen = new Strassen(land, this.welt.erde); this.strassen.welt = this.welt; this.strassenbild = this.welt.strassenbild = new Strassenbild(this.welt.gruppe, this.welt, this.strassen); this.verkehr = new Verkehr(this.welt.gruppe, this.strassen, this.strassenbild); this.tram = this.welt.tram = new Tram(land, this.welt.erde); this.trambild = this.welt.trambild = new Trambild(this.welt.gruppe, this.welt, this.tram, this.strassen, this.verkehr); this.gleisbild = this.welt.gleisbild = new Gleisbild(this.welt.gruppe, this.welt, this.gleise); this.bahnStarten(); this.karte = new Karte(this);
    this.eingabe(); this.knoepfe(); this.breite = innerWidth; this.hoehe = innerHeight; addEventListener('resize', () => this.groesse()); this.grafik(this.stufe);
    // Titelbild: Elbe bei Rathen
    const t = this.halt('Kurort Rathen') ?? this.strecken.halte[0]; this.springen(t.x, t.z, 260); this.kam.neig = 0.34; this.kam.dreh = 2.2; this.kameraStellen(0); this.vollLaden();
    $('weiter').hidden = !s; $('altstand').hidden = !(window.ALTER_STAND || this.alterStand());
    let vor = performance.now();
    const lauf = t => { const echt = (t - vor) / 1000, dt = Math.min(0.05, echt); vor = t; this.messen(echt); if (!this.pruefung) { const a = performance.now(); this.bild(dt); this.messung.rechnen = (this.messung.rechnen ?? 0) + performance.now() - a; } requestAnimationFrame(lauf); };
    requestAnimationFrame(lauf);
    setInterval(() => this.sichern(), 8000); addEventListener('pagehide', () => this.sichern()); document.addEventListener('visibilitychange', () => { if (document.hidden) this.sichern(); });
    this.neuVorgemerkt();
  }
  neuVorgemerkt() { try { const d = sessionStorage.getItem('neuesSpiel'); if (!d) return; sessionStorage.removeItem('neuesSpiel'); window.GESPEICHERT = d; this.startWaehlen(); } catch { /* kein Speicher */ } }
  halt(name) { return this.strecken.halte.find(n => n.name === name); }

  // ---------- Spielstand ----------
  alterStand() { try { return !!localStorage.getItem(ALT); } catch { return false; } }
  gespeichert() { try { const d = JSON.parse(window.GESPEICHERT || localStorage.getItem(SCHLUESSEL) || 'null'); return d?.v >= 1 && d.v <= 3 && d.kam && Number.isFinite(d.kam.x + d.kam.z) ? d : null; } catch { return null; } }
  sichern() {
    if (!this.laeuft) return; const { x, z, weit, dreh, neig } = this.kam;
    const d = JSON.stringify({ v: 3, land: 'sachsen', start: this.start?.name ?? null, minute: Math.round(this.minute * 10) / 10, kam: { x, z, weit, dreh, neig }, grafik: { stufe: this.stufe, fps: this.zeigeFps, tag: this.immerTag }, wetter: [this.wetter.wahl, this.wetter.jahrWahl], betrieb: this.betriebSichern() });
    window.GESPEICHERT = nativ ? d : undefined; try { localStorage.setItem(SCHLUESSEL, d); } catch { /* Speicher gesperrt */ }
    melde({ typ: 'sichern', daten: d });
  }
  laden(d) { this.start = this.halt(d.start) ?? null; this.minute = d.minute ?? this.minute; this.tageslauf.uhr = 9; [this.wetter.wahl, this.wetter.jahrWahl] = d.wetter ?? [null, null]; this.wetter.sofort(); if (d.betrieb) this.betriebLaden(d.betrieb); const k = d.kam, m = d.v === 1 ? 10 : 1; Object.assign(this.kam, { dreh: k.dreh, neig: k.neig }); this.springen(k.x * m, k.z * m, k.weit); } // Stände der ersten Fassung waren im Maßstab 1:10
  starten() {
    this.laeuft = true; this.waehlt = false; document.body.classList.add('laeuft'); document.body.classList.remove('waehlt'); $('uhr').textContent = uhrzeit(this.minute); this.geldZeigen(); this.sichern(); melde({ typ: 'tippen' });
  }

  // ---------- Bild ----------
  sichtNeu() { const k = this.auge; k.updateMatrixWorld(); this.sicht.setFromProjectionMatrix(this.mvp = (this.mvp ?? new THREE.Matrix4()).multiplyMatrices(k.projectionMatrix, k.matrixWorldInverse)); }
  vollLaden() { this.kameraStellen(0); this.sichtNeu(); this.welt.vollLaden(this.auge, this.sicht); this.blick.nr++; this.welt.wasser.schmutz = true; this.blick.neu(this.auge); this.welt.wasser.aktuell(this.auge, this.blick, this.sicht, true); this.gleisbild.aktuell(this.auge, this.blick, 1e6); this.gleisbild.dachAuf(this.kam, this.auge.position.y - this.welt.bodenHoehe, 9); this.strassenbild.aktuell(this.auge, 1e6); this.trambild.aktuell(this.auge, 1e6); this.oberleitung.aktuell(this.auge, 1e6); }
  /** Setzt die Kamera an eine andere Stelle und lädt das Gelände dort vor. */
  springen(x, z, weit) { this.flugEnde(); Object.assign(this.kam, { x, z, weit, art: 'frei', y: this.welt.erde.grund(x, z) }); this.kameraStellen(0); this.sichtNeu(); this.welt.aktuell(this.auge, this.sicht, 450); }
  groesse() {
    const b = innerWidth, h = innerHeight; this.breite = b; this.hoehe = h;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, STUFEN[this.stufe].dpr)); this.renderer.setSize(b, h, false);
    this.auge.aspect = b / h; this.auge.clearViewOffset(); this.auge.fov = b < h ? 56 : 44; this.auge.updateProjectionMatrix();
    const v = this.renderer.getDrawingBufferSize(new THREE.Vector2()); this.welt.wasser.groesse(v.x, v.y); this.oberleitung.groesse(v.x, v.y);
  }
  grafik(name) {
    const q = STUFEN[name], s = this.himmel.licht.shadow; this.stufe = name; stoffStufe(REIHE.indexOf(name));
    if (s.mapSize.x !== q.schatten) { s.mapSize.set(q.schatten, q.schatten); s.map?.dispose(); s.map = null; }
    this.welt.wasser.stufe(q.spiegel); Object.assign(this.welt.natur, { nahWeite: q.baum, grasZahl: q.gras, weite: q.wald }); uni.waldWeite.value = q.wald; this.welt.natur.ort.x = this.welt.natur.grasOrt.x = 1e9;
    Object.assign(this.welt.haeuser, { nah: q.haus, weite: q.orte, nr: -1 }); this.gleisbild.weite = q.gleis; this.messung.ruhe = 3; this.groesse();
  }
  /** Misst die Bilder je Sekunde und schaltet bei dauerhaft unter 45 eine Stufe herunter. */
  messen(dt) {
    const m = this.messung;
    if (dt > 0.5 || document.hidden) { m.ruhe = 2; m.bilder = m.zeit = m.rechnen = 0; m.lahm = 0; return; }
    m.bilder++; m.zeit += dt; if (m.zeit < 1) return;
    const fps = m.bilder / m.zeit, ms = (m.rechnen ?? 0) / m.bilder; m.bilder = m.zeit = m.rechnen = 0; this.fps = fps; $('fps').hidden = !this.zeigeFps || !this.laeuft;
    if (this.zeigeFps) $('fps').textContent = `${Math.round(fps)} FPS, ${STUFEN[this.stufe].name}, Rechnen ${ms.toFixed(1).replace('.', ',')} ms, ${this.info?.aufrufe ?? 0} Aufrufe, ${((this.info?.dreiecke ?? 0) / 1e6).toLocaleString('de-DE', { maximumFractionDigits: 2 })} Mio. Dreiecke`;
    if (m.ruhe > 0 || this.karte.offen) { m.ruhe = Math.max(0, m.ruhe - 1); m.lahm = 0; return; }
    m.lahm = fps < 45 && this.laeuft ? (m.lahm ?? 0) + 1 : 0; const i = REIHE.indexOf(this.stufe);
    if (m.lahm >= 5 && !this.stufeFest && i < REIHE.length - 1) { m.lahm = 0; this.grafik(REIHE[i + 1]); this.melden(`Grafik auf „${STUFEN[this.stufe].name}“ gestellt, damit es flüssig läuft`, 'grafik', 3600); if (this.blatt === 'menue') this.menueBlatt(); }
  }
  /** Leistungstest: misst am Gerät, wie lange ein Bild ohne einzelne Teile braucht. */
  async leistungstest() {
    if (this.pruefung) return;
    this.pruefung = true; const r = this.renderer, g = r.getContext(), px = new Uint8Array(4), N = this.welt.natur, S = this.stufe, zeile = []; let aufrufe = 0; const gibFrei = () => new Promise(f => setTimeout(f, 30));
    const baeume = [...Object.values(N.netze).flat().filter(Boolean), N.gras, N.blumen], boden = [...this.welt.kacheln.values()].map(t => t.netz), masken = new Map([...baeume, ...boden].map(m => [m, m.layers.mask]));
    const aus = l => { for (const m of l) m.layers.disableAll(); }, an = l => { for (const m of l) m.layers.mask = masken.get(m); };
    const messe = async name => {
      const bild = () => { r.shadowMap.needsUpdate = true; this.zeichnen(0.001); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); }, n = this.testBilder ?? 24;
      for (let i = 0; i < n / 4; i++) bild(); await gibFrei(); const a = performance.now(); for (let i = 0; i < n; i++) bild();
      zeile.push([name, (performance.now() - a) / n]); if (this.info.aufrufe) aufrufe = this.info.aufrufe; await gibFrei();
    };
    this.zeigen('menue', this.kopfzeile('Leistungstest', 'Läuft etwa 10 Sekunden, bitte nichts antippen')); await gibFrei();
    try {
      for (const s of REIHE) { this.grafik(s); await messe('Stufe ' + STUFEN[s].name); }
      this.grafik('niedrig'); aus(baeume); await messe('Niedrig ohne Pflanzen'); an(baeume); aus(boden); await messe('Niedrig ohne Gelände'); an(boden);
      r.shadowMap.enabled = false; await messe('Niedrig ohne Schatten'); r.shadowMap.enabled = true;
      const teile = this.szene.children.map(o => [o, o.visible]); for (const [o] of teile) o.visible = false; try { await messe('Leeres Bild'); } finally { for (const [o, v] of teile) o.visible = v; }
    } finally { an(baeume); an(boden); r.shadowMap.enabled = true; this.grafik(S); this.pruefung = false; }
    const zahl = v => v.toFixed(1).replace('.', ',');
    this.zeigen('menue', this.kopfzeile('Leistungstest', 'Unter 16 ms je Bild sind 60 FPS möglich') + `<div class="messwerte">${zeile.map(([n, v]) => `<div><span>${n}</span><b>${zahl(v)} ms</b></div>`).join('')}</div><p class="hin">${g.drawingBufferWidth} x ${g.drawingBufferHeight} Pixel, ${aufrufe} Aufrufe. Mach davon ein Bildschirmfoto, wenn es ruckelt.</p><div class="reihe"><button data-t="zurueckMenue">Zurück</button></div>`);
    this.messwerte = zeile;
  }
  /** Rechnet die Spielzeit in Scheiben von höchstens einer Sekunde. Wird das Gerät nicht fertig, läuft die Zeit etwas langsamer, statt dass das Bild ruckelt. */
  ablauf(zeit) {
    const n = this.scheiben = Math.max(1, Math.ceil(zeit)), t = performance.now(); for (let i = 0; i < n; i++) { this.betriebTick(zeit / n); this.minute += zeit / n / 60; if (i && performance.now() - t > 7) break; }
  }
  bild(dt) {
    if (this.laeuft) { if (!this.foto?.steht) this.ablauf(dt * this.zeit); this.uhr = (this.uhr ?? 0) + dt; if (this.uhr > 0.25) { this.uhr = 0; $('uhr').textContent = uhrzeit(this.minute); } } else if (!this.karte.offen) this.kam.dreh += dt * 0.03;
    if (this.karte.offen) { this.karte.zeichnen(); return; }
    this.fliegen(dt); if (this.folgt) this.folgeStellen(this.foto?.steht ? 0 : dt); if (this.hand) this.pultZeigen(); this.kameraStellen(dt); this.zeichnen(dt); this.ueberlagern();
  }
  zeichnen(dt) {
    uni.zeit.value += dt; this.wetter.aktuell(dt, this.minute, this); this.tageslauf.aktuell(dt, this.foto?.minute ?? this.minute);
    const k = this.auge, W = this.welt, r = this.renderer; this.sichtNeu(); this.blick.neu(k);
    if (verschieben(k.position.x, k.position.z)) { W.verschieben(); this.oberleitung.verschieben(); this.stoerBild(); this.blick.nr++; }
    W.aktuell(k, this.sicht, this.flug || this.folgt ? 5 : 4); this.gleisbild.aktuell(k, this.blick); this.gleisbild.dachAuf(this.kam, k.position.y - W.bodenHoehe, dt); this.strassenbild.aktuell(k); this.trambild.aktuell(k); this.oberleitung.aktuell(k); W.haeuser.aktuell(this.blick, this.kam); W.natur.aktuell(this.blick, this.kam, k); W.wasser.aktuell(k, this.blick, this.sicht); if (!this.pruefung) this.betriebZeichnen(dt);
    // Schatten nicht in jedem Bild neu
    r.info.reset(); r.shadowMap.autoUpdate = false; this.bildNr = (this.bildNr ?? 0) + 1; if (this.pruefung || this.bildNr % STUFEN[this.stufe].takt === 0) r.shadowMap.needsUpdate = true;
    // Gezeichnet wird relativ zum wandernden Nullpunkt, gerechnet in echten Metern
    const echt = (this.echt ??= new THREE.Vector3()).copy(k.position); k.position.x -= U.x; k.position.z -= U.z; k.updateMatrixWorld(); this.himmel.netz.position.copy(k.position);
    W.wasser.spiegeln(r, this.szene, k, this.kam, echt); r.render(this.szene, k); k.position.copy(echt); k.updateMatrixWorld();
    this.info = { aufrufe: r.info.render.calls, dreiecke: r.info.render.triangles };
  }
  kameraStellen(dt) {
    const k = this.kam, c = Math.cos(k.neig) * k.weit, W = this.welt, stand = this.hand?.sicht === 'vorn';
    if (stand) this.standSicht(dt); else {
    if (!this.flug && !this.folgt) k.y = misch(k.y, W.oben(k.x, k.z), dt ? Math.min(1, dt * 5) : 1);
    this.auge.position.set(k.x + Math.sin(k.dreh) * c, k.y + Math.sin(k.neig) * k.weit, k.z + Math.cos(k.dreh) * c);
    this.auge.position.y = Math.max(this.auge.position.y, W.oben(this.auge.position.x, this.auge.position.z) + (this.foto ? 0.5 : 2.5)); this.auge.lookAt(k.x, k.y, k.z); }
    // Von weit oben ist die Sicht klarer und reicht weiter
    this.grundDunst = 0.0006 / (1 + Math.max(0, k.weit - 200) / 1200); W.haeuser.weite = STUFEN[this.stufe].orte + Math.max(0, k.weit - 300) * 1.25; W.sichtweite = 4200 + klemme((k.weit - 200) * 1.5, 0, 2000); this.gleisbild.sicht = 2400 + k.weit;
    // Bei offener Tafel rückt der Blickpunkt in den freien Teil des Bildes.
    const hoch = innerHeight > innerWidth, auf = !$('blatt').hidden, ziel = this.hand ? $('pult').offsetHeight * 0.42 : auf && hoch ? $('blatt').offsetHeight * 0.5 : 0, quer = auf && !hoch ? -$('blatt').offsetWidth * 0.5 : 0;
    this.versatz = misch(this.versatz ?? 0, ziel, Math.min(1, dt * 6)); this.versatzX = misch(this.versatzX ?? 0, quer, Math.min(1, dt * 6));
    this.auge.setViewOffset(innerWidth, innerHeight, this.versatzX, this.versatz, innerWidth, innerHeight); this.auge.updateMatrixWorld();
    // Nahe Schatten scharf: Je näher die Kamera, desto kürzer reicht die Schattenkarte.
    const nah = stand ? 0.25 : klemme(k.weit * 0.05, this.foto ? 0.1 : 0.3, 14), weit = klemme(k.weit * 2.1 + 30, 70, 700), fov = this.foto?.fov ?? (stand ? hoch ? 64 : 50 : hoch ? 56 : 44);
    if (Math.abs(this.auge.near - nah) > nah * 0.1 || this.auge.fov !== fov) { this.auge.near = nah; this.auge.fov = fov; this.auge.updateProjectionMatrix(); }
    this.himmel.licht.shadow.camera.far = weit; W.natur.schattenWeite = weit + 20;
    { const s = this.himmel.licht.shadow, l = this.himmel.licht.position; W.natur.nahKamera = s.getCamera(0); W.natur.schattenNah = ((nah + weit) / 2 + Math.sqrt(nah * weit)) / 2 * 1.35 + 14 * Math.hypot(l.x, l.z) / Math.max(0.12, l.y); }
  }

  // ---------- Strecke abfliegen ----------
  /** Fliegt eine Strecke mit dem Tempo ab, das dort in Wirklichkeit erlaubt ist. */
  abfliegen(von, ziel, spur) {
    const weg = this.gleise.weg(von, ziel, spur)?.weg;
    if (!weg || weg.length < 1) return this.melden('Dorthin führt von hier kein Gleis'); const L = this.gleise.linie(weg, von, ziel); if (L.length < 3) return this.melden('Das ist zu nah'); this.schliessen(); this.karte.zu(); const p = L[0], q = L[Math.min(8, L.length - 1)]; this.springen(p.x, p.z, 95);
    Object.assign(this.kam, { neig: 0.36, dreh: Math.atan2(p.x - q.x, p.z - q.z), y: p.y }); this.flug = { L, s: 0, i: 0, v: 0, ziel }; $('flug').hidden = false; document.body.classList.add('fliegt'); this.vollLaden();
  }
  /** Punkt ein Stück voraus auf dem Fahrweg. */
  voraus(L, i, weit) { const s = L[i].s + weit; while (i < L.length - 1 && L[i].s < s) i++; return L[i]; }
  flugEnde() { if (!this.flug && !this.folgt) return; this.flug = this.folgt = null; $('f-ende').textContent = 'Beenden'; this.kam.off = 0; $('flug').hidden = true; document.body.classList.remove('fliegt'); }
  fliegen(dt) {
    const f = this.flug; if (!f) return; const L = f.L, G = L.at(-1).s, d = dt * Math.min(20, this.zeit); if (!d) return;
    while (f.i < L.length - 2 && L[f.i + 1].s < f.s) f.i++;
    const e = L[Math.min(L.length - 1, f.i + 1)].e; f.v = klemme(f.v + d * 0.9, 0, Math.min((e.v || (e.kl < 2 ? (e.spur < 1.3 ? 25 : 60) : 40)) / 3.6, Math.sqrt(2 * 0.7 * Math.max(0.3, G - f.s)))); f.s = Math.min(G, f.s + f.v * d);
    while (f.i < L.length - 2 && L[f.i + 1].s < f.s) f.i++;
    const a = L[f.i], b = L[f.i + 1], t = klemme((f.s - a.s) / (b.s - a.s || 1), 0, 1), k = this.kam, vor = this.voraus(L, f.i, 45), w = Math.atan2(a.x - vor.x, a.z - vor.z) + k.off; let dw = (w - k.dreh) % (Math.PI * 2); if (dw > Math.PI) dw -= Math.PI * 2; if (dw < -Math.PI) dw += Math.PI * 2;
    k.x = misch(a.x, b.x, t); k.z = misch(a.z, b.z, t); k.y = misch(k.y, Math.max(misch(a.y, b.y, t), this.welt.oben(k.x, k.z)) + 1.5, Math.min(1, d * 3)); k.dreh += dw * Math.min(1, d * 1.3);
    const meter = G - f.s, text = `${Math.round(f.v * 3.6)} km/h, noch ${km(meter)}`; if ($('f-text').textContent !== text) $('f-text').textContent = text; $('f-ziel').textContent = f.ziel.name;
    if (f.s >= G - 0.05) { const z = f.ziel; this.flugEnde(); this.melden(`${z.name} erreicht`); this.zeigeHalt(z); }
  }

  // ---------- Anzeige über dem Bild ----------
  aufSchirm(x, y, z) { const v = (this.sv ??= new THREE.Vector3()).set(x, y, z).project(this.auge); return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight, da: v.z < 1 && Math.abs(v.x) < 1.15 && Math.abs(v.y) < 1.1 }; }
  ueberlagern() {
    const A = this.auge.position, l = []; if (this.laeuft) for (const n of this.strecken.halte) { const d = Math.hypot(n.x - A.x, n.y - A.y, n.z - A.z); if (d < 6000) { const p = this.aufSchirm(n.x, n.y + 16, n.z); if (p.da && p.y > 70) l.push([d * (1 + n.wert * 0.12), n, p, d]); } }
    if (this.laeuft && !this.folgt) for (const z of this.leitung.zuege) if (z.weit > 60 && z.weit < 3000) { const q = z.mitte([]), p = this.aufSchirm(q[0], q[1] + 9, q[2]); if (p.da && p.y > 70) l.push([z.weit * 0.5, z, p, z.weit]); }
    l.sort((a, b) => a[0] - b[0]); const belegt = []; let i = 0;
    for (const [, n, p, d] of l) {
      const klein = d > 700, b = n.name.length * (klein ? 3.6 : 4.4) + 12, h = klein ? 12 : 19, r = [p.x - b, p.y - h, p.x + b, p.y + h]; if (belegt.some(q => q[0] < r[2] && q[2] > r[0] && q[1] < r[3] && q[3] > r[1])) continue; belegt.push(r);
      let k = this.schildKn[i]; if (!k) { k = document.createElement('button'); k.className = 'schild'; k.innerHTML = '<b></b>'; k.onclick = () => k.n.halte ? this.zeigeZug(k.n) : this.zeigeHalt(k.n); $('schilder').append(k); this.schildKn.push(k); } i++;
      if (k.n !== n) { k.n = n; k.firstChild.textContent = n.name; k.classList.toggle('zug', !!n.halte); } if (k.klein !== klein) { k.klein = klein; k.classList.toggle('fern', klein); } k.style.display = ''; k.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px) translate(-50%,-50%)`; if (i >= 14) break;
    }
    for (; i < this.schildKn.length; i++) this.schildKn[i].style.display = 'none';
  }
  melden(text, id = text, dauer = 2400) { if (this.meldungen.has(id)) return; while (this.meldungen.size > 2) { const [k, a] = this.meldungen.entries().next().value; a.remove(); this.meldungen.delete(k); } const m = document.createElement('div'); m.textContent = text; $('meldungen').append(m); this.meldungen.set(id, m); setTimeout(() => { m.remove(); this.meldungen.delete(id); }, dauer); }

  // ---------- Eingabe ----------
  eingabe() {
    const f = $('bild'), z = new Map(); let bewegt = 0, tasten = 0;
    const stelle = e => { this.strahl ??= new THREE.Raycaster(); this.strahl.setFromCamera(new THREE.Vector2(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), this.auge); return this.welt.strahl(this.strahl.ray.origin, this.strahl.ray.direction); };
    f.addEventListener('pointerdown', e => { f.setPointerCapture(e.pointerId); z.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (z.size === 1) { bewegt = 0; tasten = e.button; } else bewegt = 99; });
    f.addEventListener('pointermove', e => {
      const p = z.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y, k = this.kam;
      if (this.hand?.sicht === 'vorn') { const H = this.hand; H.dreh = klemme(H.dreh - dx * 0.005, -1.7, 1.7); H.neig = klemme(H.neig + dy * 0.004, -0.5, 0.6); H.ruhe = 0; bewegt = 99; }
      else if (z.size === 1) { bewegt += Math.hypot(dx, dy); if (bewegt < 9) return; if (tasten === 2 || this.flug || this.folgt) { k[this.flug ? 'off' : 'dreh'] -= dx * 0.006; k.neig = klemme(k.neig + dy * 0.005, this.foto ? -0.15 : 0.1, 1.45); } else this.schieben(dx, dy); }
      else if (z.size === 2) {
        const q = [...z.entries()].find(([i]) => i !== e.pointerId)[1], v = { x: p.x - q.x, y: p.y - q.y }, n = { x: e.clientX - q.x, y: e.clientY - q.y };
        k.weit = klemme(k.weit * Math.hypot(v.x, v.y) / Math.max(20, Math.hypot(n.x, n.y)), this.foto ? 4 : 12, WEIT); let w = Math.atan2(n.y, n.x) - Math.atan2(v.y, v.x); if (w > Math.PI) w -= 2 * Math.PI; if (w < -Math.PI) w += 2 * Math.PI;
        k[this.flug ? 'off' : 'dreh'] += w; k.neig = klemme(k.neig + dy * 0.0025, this.foto ? -0.15 : 0.1, 1.45);
      }
      p.x = e.clientX; p.y = e.clientY;
    });
    const hoch = e => { const war = z.delete(e.pointerId); if (war && !z.size && bewegt < 9 && e.type === 'pointerup' && tasten === 0) this.tippen(stelle(e)); };
    f.addEventListener('pointerup', hoch); f.addEventListener('pointercancel', hoch); f.addEventListener('contextmenu', e => e.preventDefault());
    f.addEventListener('wheel', e => { e.preventDefault(); this.kam.weit = klemme(this.kam.weit * Math.exp(e.deltaY * 0.0012), 12, WEIT); }, { passive: false });
    document.addEventListener('gesturestart', e => e.preventDefault()); addEventListener('pointerdown', () => ton.start(), { capture: true });
  }
  proPixel() { return 2 * this.kam.weit * Math.tan(this.auge.fov * Math.PI / 360) / innerHeight; }
  schieben(dx, dy) { const k = this.kam, m = this.proPixel(), s = Math.sin(k.dreh), c = Math.cos(k.dreh), v = dy * m / Math.max(0.35, Math.sin(k.neig)); k.x = klemme(k.x - c * dx * m - s * v, -116000, 120000); k.z = klemme(k.z + s * dx * m - c * v, -83000, 88000); }
  tippen(p) { if (this.foto) { document.body.classList.remove('rein'); return; } if (!this.laeuft || this.hand) return; if (p) { const a = []; for (const z of this.leitung.zuege) if (z.weit < 1500) for (let s = 0; s < z.lang; s += 12) { z.bei(z.s - s, a); if (Math.hypot(a[0] - p.x, a[2] - p.z) < Math.max(5, this.proPixel() * 26)) return this.zeigeZug(z); } } const e = p && !this.flug && this.gleise.nah(p.x, p.z, klemme(this.proPixel() * 18, 5, 60)) && this.strecken.bei(p.x, p.z, 260); if (e) { ton.klick(); this.zeigeAbschnitt(e); } else { const w = p && this.trambild.bei(p.x, p.z, Math.max(3, this.proPixel() * 20)); if (w) { const t = this.trambild.ziel(w); ton.klingel(0.6); this.melden(`${t.linie === 'K' ? 'Kirnitzschtalbahn' : `Straßenbahn ${t.stadt}, Linie ${t.linie}`}: nächster Halt ${t.halt}`, 'tram', 3200); } this.schliessen(); } }

  // ---------- Tafeln ----------
  zeigen(art, html) { this.blatt = art; const b = $('blatt'); b.innerHTML = html; b.hidden = false; b.scrollTop = 0; document.body.classList.add('blatt'); }
  schliessen() { this.blatt = null; this.vorschau = null; this.markiert = null; $('blatt').hidden = true; document.body.classList.remove('blatt'); }
  kopfzeile(t, u) { return `<header><div><h2>${sauber(t)}</h2><p>${sauber(u)}</p></div><button class="rund" data-t="zu" aria-label="Schließen">${icon('zu')}</button></header>`; }
  zeigeHalt(n) {
    ton.klick(); this.markiert = n; const l = this.ziele = this.strecken.nachbarn(n).filter(q => this.gleise.weg(n, q.n, q.schmal ? 0.75 : 1.435)), hier = this.karte.offen, e = this.strecken.kanten[n.arme[0][0]], strecken = [...new Set(n.arme.map(([k]) => this.strecken.kanten[k]).map(k => k.nr).filter(Boolean))];
    const art = (n.bf ? 'Bahnhof' : 'Haltepunkt') + (n.schmal === 1 ? ' an der Schmalspurbahn' : n.schmal ? ' mit Schmalspurbahn' : '') + `, ${Math.round(this.welt.erde.raster(n.x, n.z))} m über dem Meer`;
    this.zeigen('halt', this.kopfzeile(n.name, art) + `<div class="reihe">${this.waehlt ? '<button class="gross" data-t="hier">Hier starten</button>' : hier ? `<button class="gross" data-t="ansehen">In 3D ansehen</button>` : `<button data-t="aufkarte">${icon('karte')}Auf der Karte</button>`}</div>
      ${this.waehlt ? '' : `<div class="reihe"><button data-t="kaufNach">${icon('euro')}Strecke kaufen nach …</button>${this.bahn.gehoert(n) ? `<button data-t="zugHier">${icon('zug')}Zug starten</button>` : ''}</div><h3>Strecke abfliegen nach</h3><div class="halte">${l.map((q, i) => `<button data-t="fliegen" data-w="${i}">${icon('pfeil')}<span>${sauber(q.n.name)}<small>${km(q.meter)}${n.schmal === 2 && q.schmal ? ', Schmalspur' : ''}</small></span></button>`).join('')}</div><div class="reihe"><button data-t="weiter">${icon('suche')}Anderes Ziel suchen</button></div>`}
      <p class="hin">Einzugsgebiet: rund ${(Math.round(this.bahn.leute[n.id] / 100) * 100).toLocaleString('de-DE')} Menschen. ${strecken.length ? `Strecke ${strecken.join(', ')}. ` : ''}${n.schmal === 2 ? 'Normalspur und 750 mm.' : e.schmal ? '750 mm Spurweite.' : 'Normalspur.'}</p>`);
  }
  zeigeAbschnitt(e, still = false) {
    if (!still) ton.klick(); this.markiert = e; const kauf = this.waehlt ? null : this.bahn.abschnitt(e), st = this.bahn.standVon(e.id), offen = this.bahn.besitz.find(b => b.ids.includes(e.id) && !b.fertig); const E = this.strecken.enden(e), [a, b] = E, S = this.strecken, w = a && b && a !== b ? S.weg(a, b) : null; this.abschnitt = w && { von: a, ziel: b }; const lang = l => l.reduce((s, [x, y]) => s + y - x, 0);
    const draht = this.bahn.strom.find(q => !q.fertig && q.ids?.includes(e.id)); this.elektrisch = kauf && st === 2 ? this.bahn.stromPlan(kauf) : null; const zeile = (n, v) => `<div><span>${n}</span><b>${sauber(v)}</b></div>`;
    this.zeigen('abschnitt', this.kopfzeile(a && b ? `${a.name} – ${b.name}` : a?.name ?? b?.name ?? 'Strecke', (e.nr ? `Strecke ${e.nr}` : e.schmal ? 'Schmalspurbahn' : 'Strecke') + (e.name ? `, ${e.name}` : '')) + `<div class="messwerte">${this.waehlt ? '' : zeile('Zustand', st === 2 ? 'in Betrieb' : st ? `wird instand gesetzt, fertig ${uhrzeit(offen?.bis ?? this.minute)}` : 'stillgelegt')}${zeile('Länge', km(E.meter))}${zeile('Gleise', e.gleise > 1 ? 'zweigleisig' : 'eingleisig')}${zeile('Oberleitung', this.bahn.drahtS(e) ? st === 2 ? 'ja' : 'nur Masten, Draht kommt mit dem Kauf' : draht ? `wird gebaut, fertig ${uhrzeit(draht.bis)}` : 'nein')}${zeile('Höchsttempo', e.tempo + ' km/h')}${e.bruecken.length ? zeile('Brücken', `${e.bruecken.length}, längste ${Math.round(Math.max(...e.bruecken.map(([x, y]) => y - x)) / 10) * 10} m`) : ''}${e.tunnel.length ? zeile('Tunnel', Math.round(lang(e.tunnel) / 10) * 10 + ' m') : ''}</div>
      ${kauf && st === 2 && !this.waehlt && (this.ausbau = this.bahn.ausbauPlan(kauf)) ? `<div class="reihe"><button data-t="kaufAusbau" ${this.geld < this.ausbau.preis ? 'disabled' : ''}>Zweigleisig ausbauen, ${this.ausbau.preis.toLocaleString('de-DE')} €</button></div>` : ''}${this.elektrisch ? `<div class="reihe"><button data-t="kaufStrom" ${this.geld < this.elektrisch.preis ? 'disabled' : ''}>${this.bahn.drahtS(e) ? 'Restliche Gleise elektrifizieren' : 'Elektrifizieren'}, ${this.elektrisch.preis.toLocaleString('de-DE')} €</button></div>` : ''}${kauf && !st && kauf.preis ? `<div class="reihe"><button class="gross" data-t="kaufAbschnitt">Kaufen, ${kauf.preis.toLocaleString('de-DE')} €</button></div>` : ''}${this.waehlt ? '' : `<div class="reihe">${this.karte.offen ? '<button data-t="ansehen">In 3D ansehen</button>' : w ? `<button data-t="abschnittFliegen">${icon('pfeil')}Abfliegen</button><button data-t="aufkarte">${icon('karte')}Auf der Karte</button>` : `<button data-t="aufkarte">${icon('karte')}Auf der Karte</button>`}</div>`}`);
  }
  zeigeStelle(x, z) {
    if (this.waehlt) return this.schliessen(); const E = this.welt.erde, o = this.land.orte.reduce((a, q) => { const d = Math.hypot(q.x - x, q.z - z); return d < a[0] ? [d, q] : a; }, [1e9, null])[1]; if (!o) return; this.markiert = null; this.stelle = { x: klemme(x, -116000, 120000), z: klemme(z, -83000, 88000) };
    this.zeigen('stelle', this.kopfzeile('Bei ' + o.name, `${Math.round(E.raster(x, z))} m über dem Meer`) + '<div class="reihe"><button class="gross" data-t="ansehen">In 3D ansehen</button></div>');
  }
  zeigeSuche(von = null, kauf = false) {
    ton.klick(); this.sucheVon = von; this.sucheKauf = kauf;
    this.zeigen('suche', this.kopfzeile(kauf ? `Strecke kaufen: ${von.name} bis` : von ? `Von ${von.name} nach` : 'Bahnhof suchen', `${this.strecken.halte.length} Bahnhöfe und Haltepunkte`) + `<label class="feld"><input id="s-text" type="search" placeholder="Name eintippen" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="search" aria-label="Name des Bahnhofs"></label><div class="halte" id="s-liste"></div>`);
    const t = $('s-text'), neu = () => { const q = einfach(t.value.trim()), l = this.strecken.halte.filter(n => n !== von && (!q || einfach(n.name).includes(q))).sort((a, b) => (kauf && !q ? Math.hypot(a.x - von.x, a.z - von.z) - Math.hypot(b.x - von.x, b.z - von.z) : 0) || (q ? (einfach(b.name).startsWith(q) - einfach(a.name).startsWith(q)) * 100 : 0) + a.wert - b.wert || a.name.localeCompare(b.name, 'de')).slice(0, 14); this.treffer = l; $('s-liste').innerHTML = l.map((n, i) => `<button data-t="treffer" data-w="${i}"><span>${sauber(n.name)}${n.schmal === 1 ? '<small>Schmalspur</small>' : ''}</span></button>`).join('') || '<p class="hin">Nichts gefunden</p>'; };
    t.oninput = neu; t.onkeydown = e => { if (e.key === 'Enter') t.blur(); }; neu();
  }
  zeigeMenue() { this.menueBlatt(); }
  menueBlatt() {
    this.zeigen('menue', this.kopfzeile('Menü', 'Das Spiel speichert von selbst') + `<div class="reihe"><button data-t="foto">Fotomodus</button><button data-t="stoerAn" aria-pressed="${this.stoerAn !== false}">Störungen</button></div><h3>Jahreszeit</h3><div class="wahl drei">${[['', 'Von selbst'], ...Object.entries(JAHR)].map(([k, n]) => `<button data-t="jahr" data-w="${k}" aria-pressed="${(this.wetter.jahrWahl ?? '') === k}">${n}</button>`).join('')}</div><h3>Wetter</h3><div class="wahl drei">${[['', 'Von selbst'], ...Object.entries(WETTER)].map(([k, n]) => `<button data-t="wetter" data-w="${k}" aria-pressed="${(this.wetter.wahl ?? '') === k}">${n}</button>`).join('')}</div><h3>Grafik</h3><div class="wahl drei">${REIHE.map(n => `<button data-t="grafik" data-w="${n}" aria-pressed="${n === this.stufe}">${STUFEN[n].name}</button>`).join('')}</div><div class="reihe"><button data-t="fps" aria-pressed="${this.zeigeFps}">Bildrate einblenden</button><button data-t="tag" aria-pressed="${!!this.immerTag}">Immer Tag</button><button data-t="leistung">Leistungstest</button></div>
      <h3>So geht es</h3><ol class="hilfe"><li><b>Umsehen:</b> Mit einem Finger schieben, mit zwei Fingern zoomen, drehen und kippen.</li><li><b>Strecke kaufen:</b> Auf der Karte einen Bahnhof antippen, dann „Strecke kaufen nach …“. Stillgelegte Gleise sind verrostet und zugewachsen, nach dem Kauf werden sie instand gesetzt.</li><li><b>Zug kaufen:</b> Unter „Züge“ eine Gegend und einen Vorschlag nehmen oder Zugart, Bahnhöfe, Halte und Takt selbst wählen.</li><li><b>Takt füllen:</b> „Züge“, dann „Linien und Takt“. Dort steht, welcher Linie Züge fehlen.</li><li><b>Oberleitung:</b> Elektrozüge ohne Akku brauchen Fahrdraht über der ganzen Strecke. Fehlt er, baust du ihn beim Zugkauf oder über einen angetippten Abschnitt. Akkuzüge fahren auch ohne Draht und laden unter Draht nach.</li><li><b>Fahren:</b> Züge fahren von selbst nach Fahrplan und lassen einander auf eingleisigen Strecken vorbei. Tippe einen Zug an und dann auf „Mitfahren“.</li><li><b>Selbst fahren:</b> Zug antippen, „Selbst fahren“. Hebel nach oben beschleunigt, nach unten bremst. Halte das Tempolimit am roten Zeiger, bremse rechtzeitig am Bahnsteig und öffne die Türen. Für gutes Fahren gibt es Sterne und Geld.</li><li><b>Aufträge:</b> Drei Aufträge laufen immer gleichzeitig und bringen Geld und einen höheren Rang.</li><li><b>Güterzüge:</b> Sie fahren zwischen Güterbahnhöfen, auf der Karte orange markiert. Container- und Kesselwagenzüge brauchen Oberleitung und laden an beiden Enden.</li><li><b>Geld:</b> Fahrgäste zahlen nach Entfernung. Große Orte bringen mehr als kleine.</li><li><b>Zeitraffer:</b> Der Knopf oben rechts beschleunigt bis 240×. Ab 60× siehst du am meisten auf der Karte.</li><li><b>Störungen:</b> Ab zwei Zügen kann ein Baum im Gleis liegen, ein Signal ausfallen oder ein Zug stehen bleiben. Tippe auf das gelbe Feld, schicke Hilfe oder leite um. Im Menü lässt sich das abschalten.</li><li><b>Wetter:</b> Wechselt von selbst alle vier Stunden, die Jahreszeit alle vier Spieltage. Im Menü kannst du beides festlegen.</li><li><b>Straßen:</b> Alle öffentlichen Straßen und die Häuser stehen an ihrer echten Stelle. An Bahnübergängen schließen die Schranken, wenn ein Zug kommt.</li><li><b>Fernzüge und Museum:</b> ICE, Intercity und ComfortJet brauchen Oberleitung auf der ganzen Strecke. IV K, Altbaulok, V 100 und Ludmilla findest du unter „Dampf“, „Museum“ und „Güter“.</li><li><b>Straßenbahnen:</b> Sie fahren in sieben Netzen von selbst, auf der Karte sind ihre Gleise lila. Tippe eine Bahn an, dann siehst du Linie und nächsten Halt.</li><li><b>Gleisplan:</b> Zoome auf der Karte weit hinein, dann siehst du jedes einzelne Gleis.</li></ol>
      <h3>Maßstab</h3><p class="hin">Alles ist im Maßstab 1:1. Fahrzeiten sind so lang wie in echt, dafür gibt es den Zeitraffer.</p>
      <h3>Kartendaten</h3><p class="hin">© OpenStreetMap-Mitwirkende, Lizenz ODbL 1.0 (openstreetmap.org/copyright), Stand ${sauber(String(this.land.stand).slice(0, 10).split('-').reverse().join('.'))}. Höhen: Copernicus DEM GLO-30, © DLR e.V. 2010-2014 und © Airbus Defence and Space GmbH 2014-2018, bereitgestellt im Rahmen von COPERNICUS durch die Europäische Union und die ESA. </p>
      <div class="reihe"><button data-t="titel">Zum Titelbild</button></div>`);
  }
  menueHalten() { const o = $('blatt').scrollTop; this.menueBlatt(); $('blatt').scrollTop = o; this.sichern(); }
  startWaehlen() {
    if (this.bahn.zwei.some(z => z.fertig)) try { sessionStorage.setItem('neuesSpiel', window.GESPEICHERT || localStorage.getItem(SCHLUESSEL)); location.reload(); return; } catch { /* ohne Speicher bleiben die zweiten Gleise liegen */ } // ausgebaute Gleise verschwinden nur mit frisch geladener Karte
    this.waehlt = true; document.body.classList.add('waehlt'); this.karte.auf(); }
  knoepfe() {
    $('weiter').onclick = () => { const d = this.gespeichert(); if (d) this.laden(d); this.starten(); };
    $('neu').onclick = e => { const k = e.currentTarget; if (!$('weiter').hidden && !k.dataset.sicher) { const t = k.textContent; k.dataset.sicher = 1; k.textContent = 'Spielstand ersetzen?'; setTimeout(() => { delete k.dataset.sicher; k.textContent = t; }, 3500); return; } ton.klick(); this.startWaehlen(); };
    $('k-zu').onclick = () => { ton.klick(); this.schliessen(); this.karte.zu(); if (this.waehlt) { this.waehlt = false; document.body.classList.remove('waehlt'); } };
    $('k-ganz').onclick = () => { ton.klick(); this.karte.auf(); };
    $('k-suche').onclick = () => this.zeigeSuche();
    document.querySelectorAll('#modi button').forEach(b => { b.onclick = () => { ton.klick(); if (b.dataset.m === 'karte') { this.schliessen(); this.karte.auf({ x: this.kam.x, z: this.kam.z }); } else if (b.dataset.m === 'suche') this.zeigeSuche(); else if (b.dataset.m === 'zuege') this.zeigeZuege(); else if (b.dataset.m === 'ziele') this.zeigeZiele(); else this.zeigeMenue(); }; });
    const wahl = $('tempowahl'), zu = () => { wahl.hidden = true; $('tempo').setAttribute('aria-expanded', 'false'); }; wahl.innerHTML = TEMPO.map(t => `<button data-z="${t}">${t}×</button>`).join('');
    $('tempo').onclick = () => { ton.klick(); if (!wahl.hidden) return zu(); for (const k of wahl.children) k.setAttribute('aria-pressed', +k.dataset.z === this.zeit); wahl.hidden = false; $('tempo').setAttribute('aria-expanded', 'true'); };
    wahl.onclick = e => { const k = e.target.closest('button'); if (!k) return; ton.klick(); this.zeit = +k.dataset.z; $('tempo').textContent = this.zeit + '×'; zu(); }; addEventListener('pointerdown', e => { if (!wahl.hidden && !e.target.closest('#tempowahl,#tempo')) zu(); }, { capture: true });
    $('laut').onclick = () => { ton.schalten(!ton.an); $('laut').innerHTML = icon(ton.an ? 'laut' : 'stumm'); $('laut').setAttribute('aria-label', ton.an ? 'Ton aus' : 'Ton an'); };
    this.fuehrerstandTasten(); this.fotoTasten(); $('stoer').onclick = () => { ton.klick(); this.zeigeStoerung(); }; $('f-ende').onclick = () => { ton.klick(); this.flugEnde(); };
    $('blatt').addEventListener('click', ev => {
      const k = ev.target.closest('[data-t]'); if (!k) return; const w = k.dataset.w, m = this.markiert; ton.klick();
      const hin = (x, z, weit) => { this.schliessen(); this.karte.zu(); this.springen(x, z, weit); this.kam.neig = 0.5; this.vollLaden(); };
      ({
        zu: () => this.schliessen(), zurueckMenue: () => this.menueBlatt(), leistung: () => this.leistungstest(),
        grafik: () => { this.grafik(w); this.stufeFest = true; this.menueBlatt(); this.sichern(); },
        jahr: () => { this.wetter.jahrWahl = w || null; this.wetter.sofort(); this.menueHalten(); }, wetter: () => { this.wetter.wahl = w || null; this.wetter.sofort(); this.menueHalten(); },
        tag: () => { this.immerTag = !this.immerTag; this.tageslauf.uhr = 9; this.menueBlatt(); this.sichern(); },
        fps: () => { this.zeigeFps = !this.zeigeFps; $('fps').hidden = !this.zeigeFps; this.menueBlatt(); this.sichern(); },
        titel: () => { this.sichern(); this.schliessen(); this.flugEnde(); this.laeuft = false; document.body.classList.remove('laeuft'); $('weiter').hidden = false; },
        hier: () => { this.start = m; this.neuesSpiel(); hin(m.x, m.z, 170); this.starten(); this.melden(`Willkommen in ${m.name}. Kaufe deine erste Strecke`, 'start', 3600); this.zeigeZuege(); },
        ansehen: () => { if (m?.P) { const p = this.strecken.mitte(m); hin(p.x, p.z, 170); } else if (m) hin(m.x, m.z, 170); else hin(this.stelle.x, this.stelle.z, 260); },
        aufkarte: () => { const p = m.P ? this.strecken.mitte(m) : m; this.karte.auf({ x: p.x, z: p.z, m: m.P ? 0.016 : 0.2 }); if (m.P) this.zeigeAbschnitt(m); else this.zeigeHalt(m); },
        fliegen: () => { const q = this.ziele[+w]; this.abfliegen(m, q.n, q.schmal ? 0.75 : 1.435); },
        abschnittFliegen: () => this.abfliegen(this.abschnitt.von, this.abschnitt.ziel, m.schmal ? 0.75 : 1.435),
        weiter: () => this.zeigeSuche(m),
        treffer: () => { const n = this.treffer[+w], v = this.sucheVon; $('s-text')?.blur(); if (v && this.sucheKauf) return this.zeigeAngebot(v, n); if (v) { const r = this.strecken.weg(v, n); if (!r) return this.melden('Dorthin führt von hier kein Gleis'); return this.abfliegen(v, n, r.schmal ? 0.75 : 1.435); } if (this.karte.offen) this.karte.auf({ x: n.x, z: n.z, m: 0.05 }); else { this.springen(n.x, n.z, 170); this.vollLaden(); } this.zeigeHalt(n); },
      })[k.dataset.t]?.(); this.betriebTaste(k.dataset.t, w, m);
    });
  }
}
Object.assign(Spiel.prototype, Betrieb, Fuehrerstand, Ziele, Taktmenue, Stoerung);
const fehler = (e, t) => { console.error(e); document.querySelector('#titel p').textContent = t; };
(async () => {
  let land; try { land = await landLaden(); } catch (e) { return fehler(e, 'Die Kartendaten konnten nicht gelesen werden.'); }
  try { window.spiel = new Spiel(land); document.body.classList.add('bereit'); } catch (e) { fehler(e, 'Das Spiel konnte nicht starten. Dein Browser braucht WebGL.'); }
})();
