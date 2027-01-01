// Aufträge mit Belohnung, Statistik je Linie und Fotomodus.
import { VORLAGEN } from './linien.js';
import { klemme } from './form.js';
import { ton } from './ton.js';

const $ = id => document.getElementById(id), sauber = t => String(t).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`), zahl = v => Math.round(v).toLocaleString('de-DE'), euro = v => zahl(v) + ' €', icon = n => `<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#i-${n}"/></svg>`, uhrzeit = m => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(Math.floor(m % 60)).padStart(2, '0')}`;
const ORTE = ['Leipzig Hbf', 'Dresden Hbf', 'Chemnitz Hbf', 'Zwickau (Sachsen) Hbf', 'Görlitz', 'Zittau', 'Bautzen', 'Plauen (Vogtl) ob Bf', 'Freiberg (Sachs)', 'Riesa', 'Döbeln Hbf', 'Meißen', 'Pirna', 'Bad Schandau', 'Annaberg-Buchholz Süd', 'Cranzahl', 'Johanngeorgenstadt', 'Glauchau (Sachs)', 'Geithain', 'Kamenz (Sachs)', 'Hoyerswerda - Wojerecy', 'Torgau', 'Wurzen', 'Borna (b Leipzig)', 'Flöha', 'Oberwiesenthal'];
const RANG = [[0, 'Anwärter'], [3, 'Fahrdienstleiter'], [7, 'Bahnhofsvorsteher'], [13, 'Betriebsleiter'], [20, 'Bahndirektor'], [32, 'Präsident der Sächsischen Bahnen']];
/** Die ersten Aufträge führen ins Spiel ein, danach kommen zufällige passend zum eigenen Netz. */
const ANFANG = [
  { art: 'zuege', n: 1, lohn: 8000 }, { art: 'gaeste', n: 300, lohn: 12000 }, { art: 'selbst', n: 3, lohn: 10000 }, { art: 'puenktlich', n: 12, lohn: 12000 }, { art: 'netz', n: 120, lohn: 25000 },
  { art: 'zuege', n: 4, lohn: 20000 }, { art: 'nach', ort: 'Annaberg-Buchholz Süd', n: 250, lohn: 20000 }, { art: 'linie', name: 'S 1 Meißen – Schöna', lohn: 45000 }, { art: 'gut', n: 1200, lohn: 30000 }, { art: 'schmal', n: 2, lohn: 25000 },
];
export const Ziele = {
  zieleNeu() { this.ziel = { fertig: 0, serie: 0, l: [] }; this.buch = {}; this.tage = []; this.zieleFuellen(); },
  zieleSichern() { return { ziel: this.ziel, buch: this.buch, tage: this.tage }; },
  zieleLaden(d) { this.ziel = d?.ziel?.l ? d.ziel : { fertig: 0, serie: 0, l: [] }; this.buch = d?.buch ?? {}; this.tage = d?.tage ?? []; this.zieleFuellen(); },
  zieleFuellen() { const Z = this.ziel; while (Z.l.length < 3) { Z.folge = (Z.folge ?? 0); Z.gesehen = 0; const a = ANFANG[Z.folge]; Z.folge++; Z.l.push({ da: 0, ...(a ?? this.zielFinden()) }); } },
  zielFinden() {
    const Z = this.leitung.zuege, s = 1 + this.ziel.fertig * 0.12, hat = new Set(Z.flatMap(z => z.halte.map(h => h.name))), nimm = l => l[Math.floor(Math.random() * l.length)], da = new Set(this.ziel.l.map(q => q.art)), frei = VORLAGEN.filter(v => !Z.some(z => v.linie === z.linie && z.typ === v.typ)), orte = ORTE.filter(n => hat.has(n)), w = ['gaeste', 'puenktlich', 'selbst', 'netz', ...(orte.length ? ['nach', 'nach'] : []), ...(frei.length ? ['linie', 'linie'] : []), ...(Z.some(z => z.T.gueter) ? ['gut'] : []), ...(Z.length < 26 ? ['zuege'] : []), 'tag'].filter(a => !da.has(a)), art = nimm(w), r = (v, q) => Math.round(v / q) * q;
    return { gaeste: () => ({ art, n: r(800 * s, 100), lohn: r(15000 * s, 1000) }), puenktlich: () => ({ art, n: r(20 * s, 5), lohn: r(14000 * s, 1000) }), selbst: () => ({ art, n: 5, lohn: r(15000 * s, 1000) }), netz: () => ({ art, n: r(this.netzKm() + 60 + 30 * s, 10), lohn: r(25000 * s, 1000) }), nach: () => { const ort = nimm(orte); return { art, ort, n: r(300 * s, 50), lohn: r(16000 * s, 1000) }; }, linie: () => ({ art, name: nimm(frei).name, lohn: r(40000 * s, 1000) }), gut: () => ({ art, n: r(2500 * s, 100), lohn: r(25000 * s, 1000) }), zuege: () => ({ art, n: Z.length + 2, lohn: r(22000 * s, 1000) }), tag: () => ({ art, n: r(Math.max(6000, (this.tage.at(-1)?.[1] ?? 0) * 1.25), 1000), lohn: r(18000 * s, 1000) }) }[art]();
  },
  zielText(q) { return { gaeste: `Befördere ${zahl(q.n)} Fahrgäste`, nach: `Bringe ${zahl(q.n)} Fahrgäste nach ${q.ort}`, puenktlich: `${q.n} pünktliche Halte hintereinander`, selbst: `Fahre selbst: ${q.n} Halte mit mindestens 4 Sternen`, netz: `Betreibe ${zahl(q.n)} km Strecke`, zuege: q.n > 1 ? `Habe ${q.n} Züge im Einsatz` : 'Bringe deinen ersten Zug auf die Strecke', linie: `Eröffne die Linie ${q.name}`, gut: `Transportiere ${zahl(q.n)} t Güter`, schmal: `${q.n} Dampfzüge auf Schmalspur`, tag: `Verdiene an einem Tag ${euro(q.n)}` }[q.art]; },
  netzKm() { const S = this.strecken.kanten, K = this.bahn.kStand; let m = 0; for (let i = 0; i < K.length; i++) if (K[i] === 2) m += S[i].meter; return m / 1000; },
  /** Meldet Ereignisse an die laufenden Aufträge. */
  zielMelden(art, n, ort) { for (const q of this.ziel?.l ?? []) if (q.art === art && (!q.ort || q.ort === ort)) q.da = Math.min(q.n, q.da + n); },
  /** Zustände, die sich jederzeit ablesen lassen; einmal je Sekunde. */
  zielePruefen() {
    const Z = this.leitung.zuege, tag = Math.floor(this.minute / 1440); if (!this.tage.length || this.tage.at(-1)[0] !== tag) { this.tage.push([tag, 0]); if (this.tage.length > 7) this.tage.shift(); }
    for (const q of [...this.ziel.l]) {
      if (q.art === 'zuege') q.da = Math.min(q.n, Z.length); else if (q.art === 'netz') q.da = Math.min(q.n, Math.floor(this.netzKm())); else if (q.art === 'schmal') q.da = Math.min(q.n, Z.filter(z => z.schmal).length); else if (q.art === 'puenktlich') q.da = Math.min(q.n, this.ziel.serie); else if (q.art === 'tag') q.da = Math.min(q.n, Math.max(0, Math.round(this.tage.at(-1)[1]))); else if (q.art === 'linie') { const v = VORLAGEN.find(v => v.name === q.name); q.n = 1; q.da = !v || Z.some(z => z.typ === v.typ && (v.linie ?? z.T.kurz) === z.linie && (!v.von || [z.halte[0].name, z.halte.at(-1).name].includes(v.von)) && (!v.halte || z.halte[0].name === v.halte[0])) ? 1 : 0; }
      if (q.da >= q.n) { this.ziel.l.splice(this.ziel.l.indexOf(q), 1); const alt = this.rang(); this.ziel.fertig++; if (q.art === 'puenktlich') this.ziel.serie = 0; this.geld += q.lohn; this.geldZeigen(); this.melden(`Auftrag erledigt: ${this.zielText(q)}. +${euro(q.lohn)}`, 'ziel' + this.ziel.fertig, 5200); ton.klang([784, 988, 1175], 0.35, 0.12); if (this.rang() !== alt) setTimeout(() => this.melden(`Neuer Rang: ${this.rang()}`, 'rang', 5000), 1500); this.zieleFuellen(); this.sichern(); if (this.blatt === 'ziele') this.zeigeZiele(); }
    }
    if (this.blatt === 'ziele') this.zieleStand(); document.querySelector('#modi [data-m=ziele]')?.classList.toggle('neu', !this.ziel.gesehen);
  },
  rang() { return RANG.filter(([n]) => this.ziel.fertig >= n).at(-1)[1]; },
  zeigeZiele() {
    const Z = this.ziel, naechst = RANG.find(([n]) => n > Z.fertig); Z.gesehen = 1;
    this.zeigen('ziele', this.kopfzeile('Aufträge', `${this.rang()}, ${Z.fertig} erledigt${naechst ? `, noch ${naechst[0] - Z.fertig} bis ${naechst[1]}` : ''}`) + Z.l.map((q, i) => `<div class="auftrag"><div><b>${sauber(this.zielText(q))}</b><span>${euro(q.lohn)}</span></div><p><i id="zl-${i}"></i></p><small id="zt-${i}"></small><button data-t="zielTausch" data-w="${i}">Tauschen</button></div>`).join('') + '<p class="hin">Fortschritt zählt ab dem Moment, in dem ein Auftrag erscheint. Tauschen kostet nichts.</p>'); this.zieleStand();
  },
  zieleStand() { this.ziel.l.forEach((q, i) => { const b = $('zl-' + i); if (!b) return; b.style.width = klemme(q.da / q.n * 100, 0, 100) + '%'; $('zt-' + i).textContent = q.art === 'linie' ? 'Noch nicht eröffnet' : q.art === 'tag' ? `Heute ${euro(q.da)} von ${euro(q.n)}` : `${zahl(q.da)} von ${zahl(q.n)}`; }); },

  // ---------- Statistik ----------
  buchen(z, ein, kosten, gaeste) { const k = z.linie + '|' + [z.halte[0].name, z.halte.at(-1).name].sort().join('|'), b = this.buch[k] ??= { ein: 0, aus: 0, gaeste: 0, km: 0, halte: 0, gut: 0, gueter: z.T.gueter ? 1 : 0 }; b.ein += ein; b.aus += kosten; b.gaeste += gaeste; if (this.tage.length) this.tage.at(-1)[1] += ein - kosten; if (z.T.gueter) this.zielMelden('gut', gaeste); else if (gaeste) { this.zielMelden('gaeste', gaeste); this.zielMelden('nach', gaeste, z.hier().name); } return b; },
  haltBuchen(z, meter) { const b = this.buchen(z, 0, 0, 0); b.km += meter / 1000; b.halte++; const gut = z.spaet < 3; if (gut) b.gut++; this.ziel.serie = gut ? this.ziel.serie + 1 : 0; },
  selbstGehalten(s) { if (s >= 4) this.zielMelden('selbst', 1); },
  zeigeStatistik() {
    const L = Object.entries(this.buch).map(([k, b]) => ({ k: k.split('|'), ...b, g: b.ein - b.aus })).sort((a, b) => b.g - a.g), max = Math.max(1, ...L.map(l => Math.abs(l.g))), T = this.tage, tm = Math.max(1, ...T.map(t => Math.abs(t[1]))), N = ['heute', 'gestern'], g = L.reduce((s, l) => s + l.g, 0);
    this.zeigen('statistik', this.kopfzeile('Statistik', L.length ? `Gewinn im Betrieb bisher ${euro(g)}` : 'Noch keine Zahlen') + (L.length ? `<h3>Gewinn je Tag</h3><div class="saeulen">${T.map((t, i) => `<div><em>${zahl(t[1])}</em><i class="${t[1] < 0 ? 'minus' : ''}" style="height:${Math.round(6 + Math.abs(t[1]) / tm * 74)}px"></i><span>${N[T.length - 1 - i] ?? `vor ${T.length - 1 - i}`}</span></div>`).join('')}</div><h3>Linien nach Gewinn</h3>${L.map(l => `<div class="bilanz"><div><b>${sauber(l.k[0])}</b><span>${sauber(l.k[1])} – ${sauber(l.k[2])}</span><b class="${l.g < 0 ? 'rot' : ''}">${euro(l.g)}</b></div><p><i class="${l.g < 0 ? 'minus' : ''}" style="width:${Math.round(Math.abs(l.g) / max * 100)}%"></i></p><small>${euro(l.ein)} Einnahmen, ${euro(l.aus)} Kosten · ${zahl(l.gaeste)} ${l.gueter ? 't' : 'Fahrgäste'} · ${zahl(l.km)} km${l.halte ? ` · ${Math.round(l.gut / l.halte * 100)} % pünktlich` : ''}</small></div>`).join('')}<p class="hin">Pünktlich heißt weniger als 3 Minuten Verspätung. Kaufpreise für Strecken und Züge sind nicht enthalten.</p>` : '<p class="hin">Sobald deine Züge die ersten Halte erreichen, siehst du hier, welche Linie sich lohnt.</p>') + '<div class="reihe"><button data-t="zuege">Zurück zu den Zügen</button></div>');
  },

  // ---------- Fotomodus ----------
  fotoAn() { this.schliessen(); this.foto = { minute: null, fov: null, steht: true }; document.body.classList.add('foto'); $('foto').hidden = false; $('fo-zeit').value = this.minute % 1440; $('fo-fov').value = this.auge.fov; this.fotoZeigen(); },
  fotoAus() { this.foto = null; document.body.classList.remove('foto', 'rein'); $('foto').hidden = true; this.tageslauf.uhr = 9; const k = this.kam; k.neig = klemme(k.neig, 0.1, 1.45); k.weit = Math.max(12, k.weit); },
  fotoZeigen() { const F = this.foto; $('fo-uhr').textContent = uhrzeit(F.minute ?? this.minute); $('fo-steht').setAttribute('aria-pressed', F.steht); },
  fotoTasten() {
    $('fo-zeit').oninput = e => { this.foto.minute = +e.target.value; this.tageslauf.uhr = 9; this.fotoZeigen(); }; $('fo-fov').oninput = e => { this.foto.fov = 90 - e.target.value; }; $('fo-steht').onclick = () => { this.foto.steht = !this.foto.steht; this.fotoZeigen(); ton.klick(); };
    $('fo-weg').onclick = () => { document.body.classList.add('rein'); }; $('fo-ende').onclick = () => { ton.klick(); this.fotoAus(); };
  },
};
