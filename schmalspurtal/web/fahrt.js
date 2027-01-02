// Züge auf dem Kartennetz: Fahrplan, Fahrstraßen, Bewegung, Fahrgäste. Die Zugleitung lässt einen Zug nur vorrücken, wenn danach noch alle ans Ziel kommen.
import { klemme } from './form.js';
import { vonHand } from './fuehrerstand.js';
import { TaktLeitung } from './takt.js';

/** Fahrzeuge: [Bauart, Länge über Puffer, Drehzapfenabstand]. */
const V = { lok: ['er20', 19.28, 10.36], abteil: ['abteil', 26.4, 19], steuer: ['steuer', 26.4, 19], dosto: ['dosto', 26.8, 20], dostoS: ['dostoS', 27.27, 20], dampf: ['dampf', 11.3, 4], schmal: ['schmalwagen', 13.4, 8.4], gepaeck: ['schmalgepaeck', 9.6, 5.6], dampf7: ['dampf7', 11.3, 4], dampf4: ['dampf4', 9.0, 4.8], ludmilla: ['br232', 20.82, 11.98], v100: ['v100', 13.94, 7], abteilG: ['abteilG', 26.4, 19], komfort: ['komfort', 26.5, 19], komfortS: ['komfortS', 26.9, 19, 13.5] };
/** Triebzug auf Jakobsdrehgestellen: [Bauart, Länge, Zapfenabstand, Mitte der Zapfen ab Zugspitze, gedreht, eigene Drehgestelle]. */
const KOPF = 19.9, MITTE = 16.8, einheit = (n, akku) => { const k = akku ? 'akkukopf' : 'etkopf', m = akku ? 'akkumitte' : 'etmitte'; return [[k + 'S', KOPF, 15.6, 12.1, true, 'AB'], ...Array.from({ length: n - 2 }, (_, i) => [i ? m : m + 'P', MITTE, MITTE, MITTE / 2, false, i < n - 3 ? 'B' : '']), [k, KOPF, 15.6, KOPF - 12.1, false, 'AB']]; };
const zwei = (a, b, l, z, m) => [[a, l, z, m, true, 'B'], [b, l, z, l - m, false, 'AB']], mireo = () => zwei('mireokopfP', 'mireokopf', 23.28, 18.93, 13.815), desiro = (q = '') => q ? zwei('deskopf1S', 'deskopf1', 20.85, 16, 12.85) : zwei('desirokopfS', 'desirokopf', 20.85, 16, 12.85);
const jakob = (kopf, mitte, n, l, z, m, L) => [[kopf, l, z, m, true, 'AB'], ...Array.from({ length: n - 2 }, (_, i) => [i ? mitte : mitte + 'P', L, L, L / 2, false, i < n - 3 ? 'B' : '']), [kopf, l, z, l - m, false, 'AB']], mireoN = n => jakob('mireokopf', 'mireomitte', n, 23.28, 18.93, 13.815, 21.5), ice4 = () => [['icekopf', 29.1, 19.5, 14.72, true, 'AB'], ...Array.from({ length: 5 }, (_, i) => [i === 1 || i === 3 ? 'icemitteP' : 'icemitte', 28.75, 19.5, 14.375, i === 3]), ['icekopf', 29.1, 19.5, 14.38, false, 'AB']], talent = () => jakob('talentkopf', 'talentmitte', 4, 20.1, 15.9, 12.15, 16);
export const TYPEN = {
  re6alt: { name: 'RE 6 mit Abteilwagen', kurz: 'RE 6', text: 'Siemens-Diesellok und Reichsbahn-Wagen, Einsatz 2015 bis 2024', schmal: false, preis: 95000, kmh: 120, plaetze: 330, kraft: 5.2, a0: 0.5, wende: 6, jeKm: 5, wagen: [V.lok, V.abteil, V.abteil, V.abteil, V.abteil, V.steuer], farbe: '#2a4aa0', tarif: 1 },
  re6dosto: { name: 'RE 6 mit Doppelstockwagen', kurz: 'RE 6', text: 'Siemens-Diesellok und drei rote Doppelstockwagen, ab Dezember 2024', schmal: false, preis: 160000, kmh: 140, plaetze: 380, kraft: 6.8, a0: 0.55, wende: 5, jeKm: 5, wagen: [['er20b', 19.28, 10.36], V.dosto, V.dosto, V.dostoS], farbe: '#c4161c', tarif: 1.05 },
  dampf: { name: 'Dampfzug 750 mm', kurz: 'Dampfzug', text: 'Dampflok in der Art der Baureihe 99.77 mit vier Personenwagen', schmal: true, preis: 60000, kmh: 30, plaetze: 160, kraft: 2.6, a0: 0.22, wende: 9, jeKm: 4, dampf: true, wagen: [V.dampf, V.gepaeck, V.schmal, V.schmal, V.schmal, V.schmal], farbe: '#7c1f1a', tarif: 2.4 },
  et3: { name: 'BR 1440, Dreiteiler', kurz: 'RB 45', text: 'Elektrischer Triebzug Coradia Continental, dreiteilig', strom: true, preis: 130000, kmh: 160, plaetze: 150, kraft: 15, a0: 1.0, wende: 6, jeKm: 3.5, wagen: einheit(3), farbe: '#2f8f57', tarif: 1.05 },
  et5: { name: 'BR 1440, Fünfteiler', kurz: 'RE 3', text: 'Elektrischer Triebzug Coradia Continental, fünfteilig', strom: true, preis: 200000, kmh: 160, plaetze: 248, kraft: 14, a0: 0.95, wende: 6, jeKm: 4.5, wagen: einheit(5), farbe: '#2f8f57', tarif: 1.05 },
  et33: { name: 'BR 1440, zwei Dreiteiler gekuppelt', kurz: 'RE 3', text: 'Zwei gekuppelte Dreiteiler Coradia Continental', strom: true, preis: 250000, kmh: 160, plaetze: 300, kraft: 15, a0: 1.0, wende: 6, jeKm: 6, wagen: [...einheit(3), ...einheit(3)], farbe: '#2f8f57', tarif: 1.05 },
  et53: { name: 'BR 1440, Fünf- und Dreiteiler gekuppelt', kurz: 'RE 3', text: 'Fünfteiler und Dreiteiler Coradia Continental gekuppelt', strom: true, preis: 320000, kmh: 160, plaetze: 398, kraft: 14.5, a0: 0.95, wende: 6, jeKm: 7, wagen: [...einheit(5), ...einheit(3)], farbe: '#2f8f57', tarif: 1.05 },
  mireo: { name: 'S-Bahn Leipzig mit Akku', kurz: 'S 1', text: 'Akku-Triebzug Mireo Plus B, zweiteilig, seit Dezember 2026 auf der S 1', art: 'S-Bahn', linien: ['S 1'], strom: true, akku: 1, speicher: { inhalt: 520, jeKm: 4.4, stand: 1000, fahrt: 500, rest: 0.1 }, preis: 110000, kmh: 140, plaetze: 100, kraft: 14, a0: 1.0, wende: 6, jeKm: 3, wagen: mireo(), farbe: '#4f9a2c', tarif: 1.05 },
  mireo2: { name: 'S-Bahn Leipzig mit Akku, gekuppelt', kurz: 'S 1', text: 'Zwei gekuppelte Akku-Triebzüge Mireo Plus B', art: 'S-Bahn', linien: ['S 1'], strom: true, akku: 2, speicher: { inhalt: 520, jeKm: 4.4, stand: 1000, fahrt: 500, rest: 0.1 }, preis: 215000, kmh: 140, plaetze: 200, kraft: 14, a0: 1.0, wende: 6, jeKm: 5, wagen: [...mireo(), ...mireo()], farbe: '#4f9a2c', tarif: 1.05 },
  sbahn: { name: 'S-Bahn Dresden', kurz: 'S 1', text: 'Ellok der Baureihe 146 mit vier Doppelstockwagen', art: 'S-Bahn', linien: ['S 1', 'S 2', 'S 3'], strom: true, preis: 165000, kmh: 140, plaetze: 450, kraft: 11, a0: 0.7, wende: 6, jeKm: 5, wagen: [['traxxP', 18.9, 10.4], V.dosto, V.dosto, V.dosto, ['dostoSB', 27.27, 20]], farbe: '#d5202a', tarif: 0.8 },
  desiro: { name: 'Desiro 642', kurz: 'RB 80', text: 'Roter Dieseltriebwagen, zweiteilig, im Erzgebirge und rund um Dresden', linien: ['RB 80', 'RB 81', 'RB 95', 'RB 33', 'RB 71', 'RB 72', 'S 8', 'U 28'], preis: 70000, kmh: 120, plaetze: 123, kraft: 7, a0: 0.75, wende: 5, jeKm: 2.6, wagen: desiro(), farbe: '#a5161c', tarif: 1.1 },
  desiro1: { name: 'Desiro 642, orange', kurz: 'RE 1', text: 'Dieseltriebwagen der Oberlausitz, zweiteilig', linien: ['RE 1', 'RE 2', 'RB 60', 'RB 61'], preis: 70000, kmh: 120, plaetze: 123, kraft: 7, a0: 0.75, wende: 5, jeKm: 2.6, wagen: desiro('1'), farbe: '#d06a14', tarif: 1.1 },
  desiro2: { name: 'Desiro 642, orange, gekuppelt', kurz: 'RE 1', text: 'Zwei gekuppelte Dieseltriebwagen der Oberlausitz', linien: ['RE 1', 'RE 2', 'RB 60', 'RB 61'], preis: 138000, kmh: 120, plaetze: 246, kraft: 7, a0: 0.75, wende: 5, jeKm: 4.4, wagen: [...desiro('1'), ...desiro('1')], farbe: '#d06a14', tarif: 1.1 },
  shuttle: { name: 'Regio-Shuttle, weiß und grün', kurz: 'RB 1', text: 'Einteiliger Dieseltriebwagen im Vogtland und in Mittelsachsen', linien: ['RB 1', 'RB 2', 'RB 4', 'RB 5', 'RB 22', 'RB 37', 'RB 83', 'RB 92', 'RB 113', 'RE 12'], preis: 45000, kmh: 120, plaetze: 71, kraft: 9, a0: 1.0, wende: 4, jeKm: 1.8, wagen: [['shuttle0', 25.5, 17.2]], farbe: '#2f7f4b', tarif: 1.15 },
  shuttle2: { name: 'Regio-Shuttle, gekuppelt', kurz: 'RB 2', text: 'Zwei gekuppelte Regio-Shuttle', linien: ['RB 1', 'RB 2', 'RB 4', 'RB 5', 'RB 22', 'RB 37', 'RB 83', 'RB 92', 'RB 113', 'RE 12'], preis: 88000, kmh: 120, plaetze: 142, kraft: 9, a0: 1.0, wende: 4, jeKm: 3, wagen: [['shuttle0', 25.5, 17.2], ['shuttle0', 25.5, 17.2]], farbe: '#2f7f4b', tarif: 1.15 },
  shuttle1: { name: 'Regio-Shuttle, gelb', kurz: 'RB 64', text: 'Einteiliger Dieseltriebwagen in der Lausitz', linien: ['RB 64', 'RB 65'], preis: 45000, kmh: 120, plaetze: 71, kraft: 9, a0: 1.0, wende: 4, jeKm: 1.8, wagen: [['shuttle1', 25.5, 17.2]], farbe: '#dfa313', tarif: 1.15 },
  talent: { name: 'Talent 2, Vierteiler', kurz: 'RE 15', text: 'Roter Elektrotriebzug der Baureihe 442, vierteilig', linien: ['RE 15', 'RE 18', 'S 2', 'S 6'], strom: true, preis: 150000, kmh: 160, plaetze: 216, kraft: 14, a0: 1.0, wende: 6, jeKm: 4.2, wagen: talent(), farbe: '#ad161c', tarif: 1.05 },
  dosto50: { name: 'RE 50 mit Doppelstockwagen', kurz: 'RE 50', text: 'Ellok der Baureihe 146 mit fünf Doppelstockwagen', linien: ['RE 50'], strom: true, preis: 210000, kmh: 160, plaetze: 560, kraft: 11, a0: 0.65, wende: 7, jeKm: 6, wagen: [['traxxP', 18.9, 10.4], V.dosto, V.dosto, V.dosto, V.dosto, ['dostoSB', 27.27, 20]], farbe: '#b3151c', tarif: 1 },
  mireo3: { name: 'S-Bahn Leipzig, Dreiteiler', kurz: 'S 5X', text: 'Elektrotriebzug Mireo, dreiteilig, seit Dezember 2026 auf S 3, S 5 und S 5X', art: 'S-Bahn', linien: ['S 3', 'S 5', 'S 5X'], strom: true, preis: 125000, kmh: 160, plaetze: 180, kraft: 15, a0: 1.05, wende: 6, jeKm: 3.6, wagen: mireoN(3), farbe: '#4f9a2c', tarif: 1.05 },
  mireo4: { name: 'S-Bahn Leipzig, Vierteiler', kurz: 'S 4', text: 'Elektrotriebzug Mireo, vierteilig, seit Dezember 2026 auf S 4, S 6 und S 30', art: 'S-Bahn', linien: ['S 4', 'S 6', 'S 30'], strom: true, preis: 155000, kmh: 160, plaetze: 200, kraft: 15, a0: 1.05, wende: 6, jeKm: 4.2, wagen: mireoN(4), farbe: '#4f9a2c', tarif: 1.05 },
  ice4: { name: 'ICE 4, siebenteilig', kurz: 'ICE 50', text: 'Hochgeschwindigkeitszug der Baureihe 412, 202 m lang, 444 Plätze', art: 'Fernverkehr', linien: ['ICE 50'], strom: true, preis: 480000, kmh: 250, plaetze: 444, kraft: 11, a0: 0.55, wende: 12, jeKm: 11, wagen: ice4(), farbe: '#c8242b', tarif: 2.3, augenhoehe: 2.75 },
  ic2: { name: 'Intercity mit Doppelstockwagen', kurz: 'IC 55', text: 'Weiße Ellok der Baureihe 146.5 mit fünf weißen Doppelstockwagen', art: 'Fernverkehr', linien: ['IC 55', 'IC 56'], strom: true, preis: 290000, kmh: 160, plaetze: 465, kraft: 12, a0: 0.6, wende: 10, jeKm: 8, wagen: [['traxxIP', 18.9, 10.4], ['dostoI', 26.8, 20], ['dostoI', 26.8, 20], ['dostoI', 26.8, 20], ['dostoI', 26.8, 20], ['dostoIS', 27.27, 20]], farbe: '#d2383f', tarif: 1.6 },
  ec: { name: 'ComfortJet Prag – Berlin', kurz: 'RJ', text: 'Blaue Ellok in der Art des Vectron mit neun Wagen, seit 2026 bis Kopenhagen', art: 'Fernverkehr', linien: ['RJ'], strom: true, preis: 420000, kmh: 200, plaetze: 555, kraft: 12.5, a0: 0.5, wende: 12, jeKm: 10, wagen: [['vectronP', 18.98, 9.9], ...Array.from({ length: 8 }, () => V.komfort), V.komfortS], farbe: '#1d79bf', tarif: 1.8 },
  dampf7: { name: 'Altbaulok 99.73 mit vier Wagen', kurz: 'Dampfzug', text: 'Einheitslok für 750 mm von 1928 mit genieteten Wasserkästen, heute in Zittau und Freital', schmal: true, preis: 58000, kmh: 30, plaetze: 160, kraft: 2.5, a0: 0.22, wende: 9, jeKm: 4, dampf: true, wagen: [V.dampf7, V.gepaeck, V.schmal, V.schmal, V.schmal, V.schmal], farbe: '#7c1f1a', tarif: 2.4 },
  dampf4: { name: 'Sächsische IV K mit drei Wagen', kurz: 'Dampfzug', text: 'Gelenklok nach Meyer, 9 m lang, gebaut 1892 bis 1921', schmal: true, preis: 48000, kmh: 30, plaetze: 104, kraft: 1.9, a0: 0.2, wende: 9, jeKm: 3.2, dampf: true, wagen: [V.dampf4, V.gepaeck, V.schmal, V.schmal], farbe: '#8d241c', tarif: 2.6, augenhoehe: 2.35, stand: 6.5, schlot: [2.42, 3.2] },
  v100: { name: 'V 100 mit grünen Wagen', kurz: 'Sonderzug', text: 'Diesellok der Reichsbahn, später Baureihe 202, mit drei grünen Abteilwagen', art: 'Museumszüge', umsetzen: true, preis: 62000, kmh: 100, plaetze: 198, kraft: 4.6, a0: 0.4, wende: 12, jeKm: 4.5, wagen: [V.v100, V.abteilG, V.abteilG, V.abteilG], farbe: '#8f1420', tarif: 1.7 },
  ludmilla: { name: 'Ludmilla mit grünen Wagen', kurz: 'Sonderzug', text: 'Sechsachsige Diesellok der Baureihe 232 mit fünf grünen Abteilwagen', art: 'Museumszüge', umsetzen: true, preis: 98000, kmh: 120, plaetze: 330, kraft: 7, a0: 0.45, wende: 12, jeKm: 7, wagen: [V.ludmilla, ...Array.from({ length: 5 }, () => V.abteilG)], farbe: '#bb1a1f', tarif: 1.6 },
  kesselD: { name: 'Kesselwagenzug mit Ludmilla', kurz: 'Chemie', text: 'Diesellok der Baureihe 232 mit zehn Kesselwagen, fährt ohne Oberleitung', art: 'Güterzüge', gueter: 'Chemie', preis: 140000, kmh: 100, plaetze: 600, kraft: 3.6, a0: 0.2, wende: 24, jeKm: 10, wagen: [V.ludmilla, ...Array.from({ length: 10 }, () => ['kessel', 16.7, 11])], farbe: '#bb1a1f', tarif: 0.17 },
  container: { name: 'Containerzug', kurz: 'Container', text: 'Ellok der Baureihe 185 mit zehn Containerwagen', art: 'Güterzüge', gueter: 'Container', strom: true, preis: 170000, kmh: 100, plaetze: 600, kraft: 5.2, a0: 0.25, wende: 24, jeKm: 9, wagen: [['traxxGP', 18.9, 10.4], ...Array.from({ length: 10 }, (_, i) => [i % 3 === 1 ? 'contB' : 'contA', 19.74, 14.2])], farbe: '#c06a1f', tarif: 0.2 },
  kessel: { name: 'Kesselwagenzug', kurz: 'Chemie', text: 'Ellok der Baureihe 185 mit dreizehn Kesselwagen', art: 'Güterzüge', gueter: 'Chemie', strom: true, preis: 160000, kmh: 100, plaetze: 780, kraft: 4.6, a0: 0.22, wende: 24, jeKm: 9, wagen: [['traxxGP', 18.9, 10.4], ...Array.from({ length: 13 }, () => ['kessel', 16.7, 11])], farbe: '#6f7478', tarif: 0.17 },
  akku3: { name: 'BR 1440.4 mit Akku', kurz: 'RE 6', text: 'Akkuzug Coradia Continental, fährt ohne Draht und lädt unter Draht', strom: true, akku: 1, preis: 150000, kmh: 160, plaetze: 150, kraft: 11, a0: 0.8, wende: 6, jeKm: 3.8, wagen: einheit(3, true), farbe: '#1d9a8a', tarif: 1.05 },
  akku33: { name: 'BR 1440.4 mit Akku, gekuppelt', kurz: 'RE 6', text: 'Zwei gekuppelte Akkuzüge Coradia Continental, Einsatz ab Februar 2026', strom: true, akku: 2, preis: 330000, kmh: 160, plaetze: 300, kraft: 11, a0: 0.8, wende: 6, jeKm: 6.5, wagen: [...einheit(3, true), ...einheit(3, true)], farbe: '#1d9a8a', tarif: 1.05 },
};
/** Güterbahnhöfe nahe echten Industriestandorten: Bahnhof, Bezeichnung, Ladungen. */
export const GUETER = [
  { ort: 'Leipzig-Wahren', name: 'Güterverkehrszentrum Leipzig', arten: ['Container'] }, { ort: 'Dresden-Friedrichstadt', name: 'Güterverkehrszentrum Dresden', arten: ['Container'] }, { ort: 'Glauchau (Sachs)', name: 'Containerterminal Glauchau', arten: ['Container'] }, { ort: 'Riesa', name: 'Hafen Riesa', arten: ['Container'] }, { ort: 'Mosel', name: 'Autowerk Zwickau', arten: ['Container'] },
  { ort: 'Böhlen (b Leipzig)', name: 'Chemiewerk Böhlen', arten: ['Chemie'] }, { ort: 'Nünchritz', name: 'Chemiewerk Nünchritz', arten: ['Chemie'] }, { ort: 'Bad Schandau', name: 'Grenzbahnhof Bad Schandau', arten: ['Container', 'Chemie'] },
];
/** Akku je Einheit: Inhalt in kWh, Verbrauch je km, Ladeleistung im Stand und während der Fahrt in kW. */
export const AKKU = { inhalt: 840, jeKm: 6.2, stand: 1100, fahrt: 550, rest: 0.1 };
for (const t of Object.values(TYPEN)) { t.speicher ??= AKKU; t.setztUm = !!(t.dampf || t.gueter || t.umsetzen); t.lang = t.wagen.reduce((s, w) => s + w[1], 0); let o = 0; t.mitte = t.wagen.map(w => { const m = o + (w[3] ?? w[1] / 2); o += w[1]; return m; }); t.buegel = t.strom ? t.wagen.flatMap((w, i) => w[0].endsWith('P') ? [i] : []) : []; }
const BREMS = 0.62, P0 = [], P1 = [];
const takten = (m, t) => Math.ceil(m / t - 1e-6) * t;

export class Zug {
  constructor(leitung, d) {
    this.lt = leitung; this.bahn = leitung.bahn; this.typ = d.typ; this.T = TYPEN[d.typ]; this.id = d.id; this.name = d.name; this.lang = this.T.lang; this.spur = this.T.schmal ? 0.75 : 1.435; this.farbe = this.T.farbe; this.linie = d.linie ?? this.T.kurz; this.ladung = d.ladung ?? 1; this.buegel = 1; this.unterDraht = true;
    this.halte = d.halte; this.takt = d.takt; this.basis = d.basis ?? 0; this.runde = d.runde ?? 0; this.i = d.i ?? 0; this.fahrt = d.fahrt ?? false; this.abMin = d.abMin ?? 0; this.v = d.v ?? 0; this.um = !!d.um; this.gaeste = d.gaeste ?? []; this.verdient = d.verdient ?? 0; this.spaet = d.spaet ?? 0; this.steht = !!d.steht; this.gefahren = d.gefahren ?? 0; this.umlauf = d.umlauf; this.luft = d.luft ?? 0; this.fest = d.luft !== undefined; this.schub = d.schub ?? 0;
    this.P = []; this.s = 0; this.frei = 0; this.lokRueck = !!d.lokRueck; this.gedreht = !!d.gedreht; this.umweg = null; this.R = d.R ?? []; this.ziel = d.ziel ?? null; this.hält = []; this.warte = 0; this.text = ''; this.winkel = 0;
    const n = this.halte.length; this.folge = [...this.halte, ...this.halte.slice(1, -1).reverse()]; this.n = this.folge.length; this.wendet = i => { const q = ((i % this.n) + this.n) % this.n; return q === 0 || q === n - 1; };
    if (d.P) { let a = d.a0; for (const k of d.P) { this.P.push({ k, a }); a += this.bahn.laenge(k); } this.s = d.s; this.frei = d.s; }
  }
  sichern() { const { linie, ladung, typ, id, name, takt, basis, runde, i, fahrt, abMin, v, um, gaeste, verdient, spaet, steht, gefahren, s, frei, R, ziel, lokRueck, gedreht, umlauf, luft, schub } = this; return { umlauf, luft, ...(schub ? { schub } : {}), ...(this.T.setztUm ? { lokRueck, gedreht, ...(this.umweg ? { umweg: this.umweg.s } : {}) } : {}), ...(this.T.strom || this.T.linien ? { linie } : {}), ...(this.T.akku ? { ladung } : {}), typ, id, name, halte: this.halte.map(h => h.name), takt, basis, runde, i, fahrt, abMin, v, um, gaeste, verdient, spaet, steht, gefahren, s, frei, R, ziel, a0: this.P[0].a, P: this.P.map(p => p.k) }; }
  hier(i = this.i) { return this.folge[((i % this.n) + this.n) % this.n]; }
  get schmal() { return !!this.T.schmal; }
  /** Befahrbares Netz: Züge ohne Akku dürfen nur unter den Draht. */
  get netz() { return this.T.strom && !this.T.akku ? this.bahn.anStrom : this.bahn.an; }
  suchen(st, ziele, h, hart, weich, grenze = Infinity) { const B = this.bahn; if (!this.T.gueter || !B.falschG) return B.suchen(st, ziele, h, hart, weich, grenze, this.netz); const F = B.falsch; B.falsch = B.falschG; const w = B.suchen(st, ziele, h, hart, weich, grenze, this.netz); B.falsch = F; return w; }
  /** Gleis s Meter hinter dem Anfang des Fahrwegs. */
  gleisBei(s) { const P = this.P; let i = P.length - 1; while (i && P[i].a > s) i--; return P[i].k >> 1; }
  /** Stelle des vorderen Stromabnehmers. */
  buegelOrt(i = this.T.buegel[0]) { if (this.T.gueter || this.T.umsetzen) return this.s - (this.umweg ? this.lang / 2 : 4); const m = this.T.mitte[i] - 5.2; return this.um ? this.s - this.lang + m : this.s - m; }
  /** Akku entladen oder laden, Stromabnehmer heben und senken. */
  stromTick(dt, ds) {
    const T = this.T, u = this.unterDraht = this.bahn.draht[this.gleisBei(this.buegelOrt())] === 1; this.buegel = klemme(this.buegel + (u ? dt : -dt) * 0.4, 0, 1); if (!T.akku) return;
    if (u) this.ladung = Math.min(1, this.ladung + (this.fahrt ? this.T.speicher.fahrt : this.T.speicher.stand) * dt / 3600 / this.T.speicher.inhalt); else this.ladung = Math.max(0, this.ladung - (ds / 1000 * this.T.speicher.jeKm * klemme(1 + (this.steigung ?? 0) * 40, -0.3, 2.4) + dt / 3600 * 25) / this.T.speicher.inhalt);
  }
  /** Fehlt noch Ladung für den Weg bis zum nächsten Halt mit Draht? */
  laedt() { return !!this.T.akku && this.unterDraht && this.bedarf && this.ladung < Math.min(0.98, this.bedarf[this.i % this.n] + this.T.speicher.rest); }

  // ---------- Lage ----------
  /** Punkt an der Stelle s des Fahrwegs: [x, y, z, tx, tz] in Fahrtrichtung. */
  bei(s, aus) { const P = this.P; let i = P.length - 1; while (i && P[i].a > s) i--; const p = P[i], L = this.bahn.laenge(p.k), u = s - p.a; this.bahn.ort(p.k >> 1, p.k & 1 ? u : L - u, aus); if (!(p.k & 1)) { aus[3] = -aus[3]; aus[4] = -aus[4]; } return aus; }
  /** Drehzapfen des Fahrzeugs i: zwei Punkte, der erste liegt zur Lokseite. */
  fahrzeug(i, a, b) {
    if (this.T.setztUm) return this.dampfFahrzeug(i, a, b); const m = this.T.mitte[i], h = this.T.wagen[i][2] / 2; if (this.um) { const t = this.s - this.lang; this.bei(t + m - h, a); this.bei(t + m + h, b); } else { this.bei(this.s - m + h, a); this.bei(this.s - m - h, b); } }
  /** Bei Dampfzügen setzt die Lok an der Endstation um; Wagen und Lok behalten dabei ihre Ausrichtung. */
  dampfFahrzeug(i, a, b) {
    const T = this.T, L = T.wagen[0][1], h = T.wagen[i][2] / 2, m = !i ? T.mitte[0] : this.gedreht ? L + this.lang - T.mitte[i] : T.mitte[i], um = i ? this.gedreht : this.lokRueck; if (!i && this.umweg) { const U = this.umweg; this.aufWeg(U.s + h, a); this.aufWeg(U.s - h, b); if (U.r(U.s) < 0 !== um) { for (let q = 0; q < 5; q++) [a[q], b[q]] = [b[q], a[q]]; } return; }
    if (um) { this.bei(this.s - m + h, b); this.bei(this.s - m - h, a); } else { this.bei(this.s - m + h, a); this.bei(this.s - m - h, b); }
  }
  aufWeg(s, aus) { const U = this.umweg.leg(this.umweg.s); const L = U.P; let v = s - U.a; if (v < 0) v = 0; let i = Math.min(L.length - 2, Math.floor(v / 2)); const p = L[i], q = L[i + 1], t = klemme(v / 2 - i, 0, 1.5); for (let k = 0; k < 3; k++) aus[k] = p[k] + (q[k] - p[k]) * t; const dx = q[0] - p[0], dz = q[2] - p[2], l = Math.hypot(dx, dz) || 1; aus[3] = dx / l; aus[4] = dz / l; return aus; }
  /** Sucht für die Lok den Weg um den Zug herum und fährt ihn; ohne freies Umfahrgleis steht sie später einfach am anderen Ende. */
  umsetzen(stand = 0) {
    const B = this.bahn, halb = this.T.wagen[0][1] / 2, M = 10, tief = k => Math.min(halb + M, B.laenge(k) - halb - 1), eigen = new Set(this.lage(this.P, this.s).keys.map(k => k >> 1)), kopf = this.P.at(-1), heck = this.lage(this.P, this.s).keys[0], hinten = this.lage(this.P, this.s).hinten, frei = k => { const e = k >> 1; if (this.netz[e] < 2 || B.G.kanten[e].tunnel) return false; for (let i = B.teil0[e]; i < B.teil0[e + 1]; i++) if (B.wer[i] && B.wer[i] !== this.id) return false; const n = B.werK[B.anfang(k)]; return !n || n === this.id; };
    const D = new Map(), V = new Map(), H = [], rein = (k, d, v, w) => { if (d > 1600 || (D.get(k) ?? 1e9) <= d) return; D.set(k, d); V.set(k, [v, w]); H.push([d, k]); }; let ziel = null; const nahAmHeck = hinten < halb * 2 + 3;
    const weiter = (von, d, v, w) => { for (const q of B.weiter(von)) { if (!frei(q)) continue; if (eigen.has(q >> 1) && !(q === heck && !nahAmHeck)) continue; rein(q, d, v, w); } }; weiter(kopf.k, B.laenge(kopf.k) - (this.s - kopf.a) + halb + M, -1, false);
    while (H.length) { let m = 0; for (let i = 1; i < H.length; i++) if (H[i][0] < H[m][0]) m = i; const [d, k] = H.splice(m, 1)[0]; if (D.get(k) < d) continue; if (k === heck && !nahAmHeck || nahAmHeck && B.weiter(k).includes(heck) && B.laenge(k) > halb * 2) { ziel = k; break; } weiter(k, d + B.laenge(k), k, false); if (tief(k) > halb + 0.8) weiter(k ^ 1, d + 2 * M, k, true); }
    if (ziel === null) return false; const K = []; for (let k = ziel; k !== -1; [k] = V.get(k)) K.unshift([k, V.get(k)[1]]);
    // In Abschnitte je Fahrtrichtung zerlegen und als Punktfolge ablegen
    const legs = []; let folge = [[kopf.k, this.s - kopf.a - halb]]; const lauf = (F, bis) => { const P = []; F.forEach(([k, u0], i) => { const L = B.laenge(k), e = i === F.length - 1 ? bis : L; for (let u = u0; u < e; u += 0.5) { const p = B.ort(k >> 1, k & 1 ? u : L - u, []); P.push([p[0], p[1], p[2]]); } }); const Q = [P[0]]; let s = 0; for (let i = 1; i < P.length; i++) { s += Math.hypot(P[i][0] - P[i - 1][0], P[i][2] - P[i - 1][2]); if (s >= Q.length * 2) Q.push(P[i]); } if (Q.length < 2) Q.push(P.at(-1)); return Q; };
    for (const [k, um] of K) { if (um) { const z = folge.at(-1)[0]; legs.push({ P: lauf(folge, tief(z)) }); folge = [[z ^ 1, B.laenge(z) - tief(z)], [k, 0]]; } else folge.push([k, 0]); } legs.push({ P: lauf(folge, nahAmHeck ? Math.max(1, B.laenge(ziel) + hinten - halb - 0.5) : Math.max(1, hinten - halb - 0.5)) }); let a = 0, v = 1; for (const l of legs) { l.a = a; l.r = v; v = -v; a += (l.P.length - 1) * 2; l.b = a; }
    for (const [k] of K) { for (let i = B.teil0[k >> 1]; i < B.teil0[(k >> 1) + 1]; i++) if (!B.wer[i]) this.nehmen(0, i, 1e12); if (!B.werK[B.anfang(k)]) this.nehmen(1, B.anfang(k), 1e12); }
    this.umweg = { s: stand, ende: a, leg: s => legs.find(l => s < l.b) ?? legs.at(-1), r: s => (legs.find(l => s < l.b) ?? legs.at(-1)).r, v: 0 }; return true;
  }
  umsetzTick(dt) { const U = this.umweg, l = U.leg(U.s), soll = Math.min(4, Math.sqrt(Math.max(0.04, 2 * 0.4 * (l.b - U.s)))); U.v = Math.min(soll, U.v + 0.25 * dt); const d = Math.min(U.v * dt, l.b - U.s + 1e-6); U.s += d; if (U.s >= l.b - 0.05) { U.s = l.b; U.v = 0; } this.winkel += d; this.text = 'Lok setzt um'; if (U.s >= U.ende - 0.06) { this.umweg = null; this.wenden(); this.lt.nr++; } }
  mitte(aus) { return this.bei(this.s - this.lang / 2, aus); }
  /** Was der Zug belegt, wenn seine Spitze bei s steht: Gleise und Weichen samt Sicherheitsabstand. */
  lage(P, s) {
    const B = this.bahn, t = s - this.lang, l = P.filter(p => p.a < s && p.a + B.laenge(p.k) > t - 0.5), N = l.slice(1).map(p => B.anfang(p.k)), a = l[0], z = l.at(-1); if (!l.length) return null;
    if (t - a.a < B.abstand(a.k ^ 1) - 1) N.push(B.anfang(a.k)); return { keys: l.map(p => p.k), N, u: s - z.a, hinten: t - a.a };
  }

  // ---------- Reservieren ----------
  nehmen(t, i, bis) { (t ? this.bahn.werK : this.bahn.wer)[i] = this.id; this.hält.push([t, i, bis]); }
  loslassen(alles = false) {
    const t = this.s - this.lang, weg = []; if (!alles && !this.hält.some(h => h[2] < t)) return;
    this.hält = this.hält.filter(h => alles || h[2] < t ? (weg.push(h), false) : true);
    for (const h of weg) if (!this.hält.some(q => q[0] === h[0] && q[1] === h[1])) { const A = h[0] ? this.bahn.werK : this.bahn.wer; if (A[h[1]] === this.id) A[h[1]] = 0; } this.lt.nr++;
  }
  /** Belegt den Platz, auf dem der Zug gerade steht. */
  platzNehmen() {
    const B = this.bahn, t = this.s - this.lang; this.loslassen(true);
    for (const p of this.P) { const L = B.laenge(p.k), a = Math.max(0, t - p.a), b = Math.min(L, this.s - p.a); if (b <= a) continue; const l = B.blockLaenge(p.k); B.teile(p.k, a, b, (i, j) => this.nehmen(0, i, p.a + (p.k & 1 ? j + 1 : Math.round(L / l) - j) * l + 1)); if (p.a > t - B.abstand(p.k ^ 1)) this.nehmen(1, B.anfang(p.k), p.a + B.abstand(p.k ^ 1)); }
    this.frei = this.s;
  }
  kannStehen() { const B = this.bahn, t = this.s - this.lang; let ok = true; for (const p of this.P) { const a = Math.max(0, t - p.a), b = Math.min(B.laenge(p.k), this.s - p.a); if (b <= a) continue; B.teile(p.k, a, b, i => { if (B.wer[i] && B.wer[i] !== this.id) ok = false; }); if (p.a > t - B.abstand(p.k ^ 1)) { const w = B.werK[B.anfang(p.k)]; if (w && w !== this.id) ok = false; } } return ok; }
  /** Mögliche Halteplätze voraus: vor Weichen, an Blockgrenzen und am Ziel. */
  plaetze(weit) {
    const B = this.bahn, l = []; let j = this.P.length - 1; while (j && this.P[j].a > this.frei) j--; const Q = this.P.slice(j); let a = Q.length ? Q.at(-1).a + B.laenge(Q.at(-1).k) : 0; for (const k of this.R) { Q.push({ k, a }); a += B.laenge(k); if (a > this.frei + weit + 70000) break; }
    const voll = Q.length - (j < this.P.length ? this.P.length - j : 0) === this.R.length;
    Q.forEach((p, i) => { const L = B.laenge(p.k), m = Math.round(L / B.blockLaenge(p.k)), letzt = voll && i === Q.length - 1; for (let q = 1; q <= m; q++) { const s = q < m ? p.a + L * q / m - 12 : B.weiche(B.ende(p.k)) ? p.a + L - B.abstand(p.k) : -1; if (letzt && this.ziel && s >= p.a + this.ziel.u - 1) break; if (s > this.frei + 1 && s > p.a + 3) l.push({ s, i }); } if (letzt && this.ziel) l.push({ s: p.a + this.ziel.u, i, ziel: true }); });
    return { l, Q };
  }
  /** Verlängert die Fahrstraße, soweit die Zugleitung es erlaubt. Liefert true, wenn es weitergeht. */
  vorruecken(weit) {
    if (!this.ziel) return false; const B = this.bahn, { l, Q } = this.plaetze(weit); let bis = this.frei, qi = 0; const neu = []; let gut = null; this.vorn = 0;
    while (qi < Q.length - 1 && Q[qi].a + B.laenge(Q[qi].k) <= this.frei) qi++;
    let max = this.warte > 40 ? 40 : 9, mal = 8; const vor = this.P.filter(p => p.a < Q[0].a);
    for (const c of l) {
      let ok = true; const dazu = (t, i, b) => { const w = (t ? B.werK : B.wer)[i]; if (w && w !== this.id) { ok = false; this.vorn = w; } else neu.push([t, i, b]); };
      while (ok) { const p = Q[qi], L = B.laenge(p.k), bl = B.blockLaenge(p.k), a = Math.max(0, bis - p.a), b = Math.min(L, c.s - p.a); if (b > a) B.teile(p.k, a, b, (i, j) => dazu(0, i, p.a + (p.k & 1 ? j + 1 : Math.round(L / bl) - j) * bl + 1)); if (!ok || qi >= c.i) break; const n = Q[qi + 1]; dazu(1, B.anfang(n.k), n.a + B.abstand(n.k ^ 1)); bis = n.a; qi++; }
      if (!ok) break; bis = c.s; if (!c.ziel) { const L = this.lage([...vor, ...Q], c.s); if (!L || !this.lt.ausDemWeg(this, L) && !this.lt.allein(this, L) && !(this.warte >= 3 && mal-- > 0 && this.lt.weicht(this, L))) continue; } // nicht im Weichenfeld oder auf eingleisiger Strecke warten, außer alle anderen kommen vorbei
      if (!max--) break;
      if (this.lt.sicher(this, Q, c.s)) { gut = { s: c.s, neu: neu.slice(), i: c.i, ziel: c.ziel }; if (c.s - this.s > weit) break; } else this.vorn = -1;
    }
    if (!gut) { if (this.vorn === -1) (this.nein ??= new Set()).add(this.ziel.k); return false; } this.nein = null; for (const [t, i, b] of gut.neu) if (!this.hält.some(h => h[0] === t && h[1] === i && h[2] >= b)) this.nehmen(t, i, b); this.frei = gut.s; const da = this.P.at(-1).a; for (let i = 0; i <= gut.i; i++) if (Q[i].a > da) { this.P.push(Q[i]); this.R.shift(); } if (gut.ziel) this.zielS = gut.s; this.warte = 0; this.lt.nr++; return true;
  }
  /** Dreht die Fahrtrichtung um; der Zug bleibt stehen, wo er ist. */
  wenden() { const B = this.bahn, L = this.lage(this.P, this.s), P = []; let a = 0; for (const k of [...L.keys].reverse()) { P.push({ k: k ^ 1, a }); a += B.laenge(k); } this.s = a - L.hinten; this.P = P; if (this.T.setztUm) { if (this.gefahren > 5) { this.lokRueck = !this.lokRueck; this.gedreht = !this.gedreht; } } else this.um = !this.um; this.R = []; this.ziel = null; this.zielS = undefined; this.platzNehmen(); }
  starts(wende) { const B = this.bahn, z = this.P.at(-1), L = this.lage(this.P, this.s), l = [{ k: z.k, d: z.a + B.laenge(z.k) - this.s, mal: 0 }]; if (wende) l.push({ k: L.keys[0] ^ 1, d: L.hinten, mal: this.wendet(this.i) ? 0 : 3000 }); return l; }
  /** Sucht den Fahrweg zum nächsten Halt. */
  routen(hart) {
    const B = this.bahn, h = this.hier(this.fahrt ? this.i : this.i + 1), belegt = k => { let w = 0; const a = B.teil0[k >> 1], b = B.teil0[(k >> 1) + 1]; for (let i = a; i < b; i++) if (B.wer[i] && B.wer[i] !== this.id && (w = this.lt.pausiert(B.wer[i]) ? 2 : w || 1) === 2) break; return w; };
    // Während der Fahrt beginnt der neue Weg am Ende der schon gestellten Fahrstraße
    let st; if (this.fahrt) { const p = this.P.at(-1); st = [{ k: p.k, d: Math.max(0, p.a + B.laenge(p.k) - this.frei), mal: 0 }]; } else st = this.starts(true);
    let m = this.endplatz(this.fahrt ? this.i : this.i + 1); if (this.nein && Math.floor(this.warte) % 4 === 0) this.nein = null; if (this.nein) { const e = new Map([...m].filter(([k]) => !this.nein.has(k))); if (e.size) m = e; else this.nein = null; } // Gleise, auf die ihn die Zugleitung gerade nicht lässt, zuletzt
    if (hart) this.lt.zaehlen(this); const w = this.suchen(st, m, h, hart, k => { const w = belegt(k); return w === 2 ? 15000 : w ? B.G.kanten[k >> 1].laenge < 900 ? 2500 : 300 : 0; }) ?? (hart && !this.fahrt ? this.suchen(st, m, h, false) : null); if (!w) { if (!this.nein) return false; this.nein = null; return this.routen(hart); }
    if (w.weg[0] !== st[0].k) this.wenden(); this.R = w.weg.slice(1); this.ziel = { k: w.weg.at(-1), u: w.u }; this.zielS = undefined; if (!this.R.length) { const z = this.P.at(-1).a + w.u; if (z <= this.frei + 1 && z >= this.s - 0.1) this.zielS = Math.min(z, this.frei); } return true; // sonst muss erst noch der Rest des letzten Gleises gestellt werden
  }

  /** Steht auf dem Zielgleis noch länger ein anderer Zug? Dann sucht dieser unterwegs rechtzeitig ein anderes. */
  zielZu() { const B = this.bahn, e = this.ziel.k >> 1; for (let i = B.teil0[e]; i < B.teil0[e + 1]; i++) { const w = B.wer[i]; if (w && w !== this.id && this.lt.pausiert(w)) return true; } return false; }
  /** Güterzüge fahren erst los, wenn bei ihrer Ankunft ein Ladegleis frei sein wird; sonst stünden sie auf der Hauptstrecke. */
  zieleVoll(min) {
    const B = this.bahn, i = this.i + 1, h = this.hier(i), da = min + this.an[i] - this.ab[this.i] - 8, E = new Set([...this.haltewahl(i).keys()].map(k => k >> 1)); let zu = 0;
    for (const z of this.lt.zuege) if (z !== this) { if (z.fahrt ? z.T.gueter && z.hier() === h && !z.wendetBald(da) : z.P.some(p => E.has(p.k >> 1)) && z.abMin > da) zu++; } return zu >= E.size;
  }
  /** Ist der Zug bis zur Minute da schon angekommen und wieder abgefahren? */
  wendetBald(da) { return this.soll() < da; }
  /** Haltegleise am i-ten Halt, von denen es auf dem richtigen Streckengleis weitergeht. */
  haltewahl(i) {
    const B = this.bahn, F = B.falsch, m = this.halteplatz(i); if (!F || m.size < 2) return m; const q = ((i % this.n) + this.n) % this.n, C = this.lt.wahl, key = (this.kenn ??= this.typ + '|' + this.halte.map(h => h.id).join()) + '|' + q; let w = C.get(key); if (w) return w;
    w = new Map(); for (const [k, z] of m) { const N = this.halteplatz(q + 1), h = this.hier(q + 1), geht = st => !!this.suchen(st, N, h, false, () => 0), vorn = { k, d: B.laenge(k) - z.u, mal: 0 };
      // Ragt der Zug über das Gleis hinaus, muss er vom Ende des letzten Wagens aus zurückkommen, egal woher er kam
      const enden = (k, d) => d >= 0 ? [{ k, d, mal: 0 }] : B.weiter(k).filter(f => this.netz[f >> 1] === 2).flatMap(f => enden(f, B.laenge(f) + d)); if (!this.wendet(q) ? geht([vorn]) : enden(k ^ 1, z.u - this.lang).every(t => geht([vorn, t]))) w.set(k, z); } if (!w.size) w = m; C.set(key, w); return w;
  }
  /** An der Endstation steht der Zug länger: möglichst nicht auf Gleisen, durch die andere fahren. */
  endplatz(i) { const m = this.haltewahl(i), n = this.lt.durch; if (!this.wendet(i) || !n || m.size < 2) return m; const e = new Map(); for (const [k, z] of m) e.set(k, n[k >> 1] ? { ...z, malus: z.malus + Math.min(4, n[k >> 1]) * 1500 } : z); return e; }
  /** Haltegleise am i-ten Halt, von denen es auch weitergeht: Stumpfgleise in einem Durchgangsbahnhof fallen weg. */
  halteplatz(i) {
    if (this.T.gueter) return this.ladeplatz(i);
    const B = this.bahn, q = ((i % this.n) + this.n) % this.n; if (this.platzNr !== B.nr) { this.platzNr = B.nr; this.platz = B.plaetze(this.typ + '|' + this.halte.map(h => h.id).join()); } if (this.platz[q]) return this.platz[q];
    const h = this.hier(q), nach = this.hier(q + 1), Z = B.ziele(h, this.schmal, this.lang), N = this.wendet(q + 1) ? B.ziele(nach, this.schmal, this.lang) : this.halteplatz(q + 1), m = new Map(); // vorausschauend bis zur Endstation: Gleise, die später im Nichts enden, fallen weg
    let best = Infinity;
    const um = new Map(); let bestUm = Infinity;
    for (const [k, z] of Z) {
      if (this.netz[k >> 1] < 2) continue; const vorn = { k, d: B.laenge(k) - z.u, mal: 0 }, hinten = { k: k ^ 1, d: Math.max(0, z.u - this.lang), mal: 0 }, w = this.suchen(this.wendet(q) ? [vorn, hinten] : [vorn], N, nach, false); if (w) { m.set(k, { u: z.u, malus: z.malus, c: w.kosten }); best = Math.min(best, w.kosten); }
      if (!this.wendet(q) && z.u >= this.lang) { const r = this.suchen([hinten], N, nach, false); if (r) { um.set(k, { u: z.u, malus: z.malus, c: r.kosten }); bestUm = Math.min(bestUm, r.kosten); } }
    }
    const fertig = (m, best) => { for (const [k, z] of m) if (z.c > best + 2500) m.delete(k); else z.malus += (z.c - best) * 0.3; return m; }; fertig(m, best);
    // Kopfbahnhof unterwegs: Ist er nur erreichbar, wenn der Zug dort die Richtung wechselt, gelten auch solche Gleise
    if (um.size) { const st = [...B.ziele(this.hier(q - 1), this.schmal, this.lang)].filter(([k]) => this.netz[k >> 1] === 2).flatMap(([k, z]) => [{ k, d: B.laenge(k) - z.u, mal: 0 }]), a = m.size ? this.suchen(st, m, h, false) : null, b = a && a.kosten < 30000 ? null : this.suchen(st, fertig(um, bestUm), h, false); if (b && b.kosten + 20000 < (a?.kosten ?? Infinity)) return this.platz[q] = um; }
    return this.platz[q] = m.size ? m : Z;
  }

  /** Ladegleise am i-ten Halt: die nächsten freien Nebengleise, auf die der ganze Zug passt und von denen es weitergeht. */
  ladeplatz(i) {
    const B = this.bahn, q = ((i % this.n) + this.n) % this.n; if (this.platzNr !== B.nr) { this.platzNr = B.nr; this.platz = B.plaetze(this.typ + '|' + this.halte.map(h => h.id).join()); } if (this.platz[q]) return this.platz[q]; const h = this.hier(q), nach = this.hier(q + 1), m = new Map(), Z = B.ladegleise(h, this.lang, this.netz), N = new Map(B.ladegleise(nach, this.lang, this.netz)); let gut = 0, mal = 0;
    for (let j = 0; j < Z.length && gut < 5 && mal < 40; j += 2) { if (gut && Z[j][1].haupt) break; const st = [Z[j], Z[j + 1]].filter(Boolean).map(([k, z]) => ({ k, d: B.laenge(k) - z.u, mal: 0 })); mal++; if (!this.suchen(st, N, nach, false)) continue; gut++; for (const [k, z] of [Z[j], Z[j + 1]]) m.set(k, { ...z, malus: gut * 60 }); } return this.platz[q] = m.size ? m : new Map(Z);
  }

  // ---------- Fahrplan ----------
  /** Rechnet Übliche Fahrwege und Zeiten aus; false, wenn ein Halt nicht erreichbar ist. */
  planen(start, zweit = false) {
    const B = this.bahn, K = this.lt.plant, eig = this.keys, keys = this.keys = new Set(), falsch = K && (k => K[k ^ 1] - (eig?.has(k ^ 1) ? 1 : 0) > 0 && K[k] - (eig?.has(k) ? 1 : 0) <= 0 ? 4000 + B.laenge(k) * 2 : 0), an = [0], ab = [0]; let t = 0, st = start, ohne = 0; const strom = [], halt = []; this.fehlt = null; this.akkuFehler = null; this.meter = []; this.kost = []; this.durch = new Set(); this.wege = [];
    for (let i = 1; i <= this.n; i++) {
      const h = this.hier(i), w = falsch && this.suchen(st, this.haltewahl(i), h, false, falsch) || this.suchen(st, this.halteplatz(i), h, false); if (!w) { this.fehlt = [this.hier(i - 1), h]; return false; }
      if (i > 1 && !this.wendet(i - 1) && w.weg[0] === st[1]?.k) { t += 4; ab[i - 1] = t; } // Kopfmachen unterwegs: der Lokführer wechselt das Ende
      this.kost[i - 1] = w.kosten; this.wege.push(w.weg); for (let q = 1; q < w.weg.length - (this.wendet(i) ? 1 : 0); q++) this.durch.add(w.weg[q] >> 1); for (const k of w.weg) keys.add(k); const m = this.fahrzeit(w.weg, st.find(s => s.k === w.weg[0]).d, w.u); t += m.min; an[i] = t; this.meter[i - 1] = m.meter; let warte = this.wendet(i) ? this.T.wende : 0.7; if (this.T.akku) { let o = 0; w.weg.forEach((k, q) => { if (!B.draht[k >> 1]) o += q ? q === w.weg.length - 1 ? w.u : B.laenge(k) : 0; }); strom[i - 1] = o; ohne += o; halt[i % this.n] = B.draht[w.weg.at(-1) >> 1] === 1; if (halt[i % this.n]) { warte = Math.max(warte, ohne / 1000 * this.T.speicher.jeKm * 1.12 / this.T.speicher.stand * 60); ohne = 0; } } t += warte; ab[i] = t; const k = w.weg.at(-1), L = B.laenge(k); st = [{ k, d: L - w.u, mal: 0 }, { k: k ^ 1, d: Math.max(0, w.u - this.lang), mal: this.wendet(i) ? 0 : 3000 }]; // vereinfacht: Der Zug steht ganz auf einem Gleis
    }
    // Der Umlauf beginnt auf dem Gleis, auf dem er endet: sonst gelten Ankunfts- und Abfahrtsgleis in Gegenrichtung als falsch, und der Zug bekäme dort keinen Platz
    if (!zweit && this.wege.at(-1).at(-1) >> 1 !== this.wege[0][0] >> 1) { this.keys = eig; if (this.planen(st, true)) return true; this.keys = eig; return this.planen(start, true); }
    if (this.T.akku) { // Ladung, die an jedem Halt bis zum nächsten Halt mit Draht nötig ist
      if (!halt.some(Boolean)) { this.fehlt = [this.hier(0), this.hier(1)]; this.akkuFehler = 'Der Akkuzug braucht an mindestens einem Halt Oberleitung zum Laden'; return false; }
      this.bedarf = halt.map((_, i) => { let m = 0; for (let q = 0; q < this.n; q++) { m += strom[(i + q) % this.n]; if (halt[(i + q + 1) % this.n]) break; } return m / 1000 * this.T.speicher.jeKm * 1.12 / this.T.speicher.inhalt; }); if (Math.max(...this.bedarf) > 1 - this.T.speicher.rest) { this.fehlt = [this.hier(0), this.hier(1)]; this.akkuFehler = `Ohne Draht sind es zu viele Kilometer am Stück, der Akku reicht für rund ${Math.round(this.T.speicher.inhalt * 0.9 / this.T.speicher.jeKm / 1.12 / 5) * 5} km`; return false; }
    }
    this.an = an; this.ab = ab; this.roh = ab[this.n]; this.umlauf ??= takten(this.roh, this.takt); this.pausen(this.luft); return true;
  }
  /** Längere Pause am zweiten Ende: verschiebt die ganze Rückfahrt. */
  pausen(d) { const n = this.halte.length; for (let i = n - 1; i <= this.n; i++) { this.ab[i] += d; if (i >= n) this.an[i] += d; } }
  schubNehmen() { this.basis += this.schub; this.schub = 0; if (!this.fahrt) this.abMin = Math.max(this.abMin, this.soll()); }
  fahrzeit(weg, rest, u) {
    const B = this.bahn, l = weg.map((k, i) => [i === weg.length - 1 ? (i ? u : Math.max(0, u - (B.laenge(k) - rest))) : i ? B.laenge(k) : rest, Math.min(this.T.kmh / 3.6, B.tempo(k))]), n = l.length, v = new Array(n + 1).fill(0), a = this.T.a0 * 0.62, b = BREMS; let min = 0, meter = 0;
    for (let i = 1; i < n; i++) v[i] = Math.min(l[i - 1][1], l[i][1]); for (let i = n - 1; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[i + 1] ** 2 + 2 * b * l[i][0])); for (let i = 0; i < n; i++) v[i + 1] = Math.min(v[i + 1], Math.sqrt(v[i] ** 2 + 2 * a * l[i][0]));
    for (let i = 0; i < n; i++) { const [s, m] = l[i], p = Math.min(m, Math.sqrt((2 * a * b * s + b * v[i] ** 2 + a * v[i + 1] ** 2) / (a + b))), sa = (p * p - v[i] ** 2) / 2 / a, sb = (p * p - v[i + 1] ** 2) / 2 / b; min += (p - v[i]) / a + (p - v[i + 1]) / b + Math.max(0, s - sa - sb) / Math.max(1, p); meter += s; }
    return { min: Math.ceil(min / 60 * 1.07 * 2 + 0.4) / 2, meter };
  }
  /** Planmäßige Abfahrt an der Stelle i des Umlaufs. */
  soll(i = this.i) { return this.basis + this.runde * this.umlauf + this.ab[i] - (i ? 0 : 0); }
  sollAn(i = this.i) { return this.basis + this.runde * this.umlauf + this.an[i]; }

  // ---------- Bewegung ----------
  tick(dt, min) {
    if (this.defekt && !this.hand) { this.text = 'Steht mit Schaden'; if (this.v > 0) { const d = Math.min(this.v * dt, this.frei - this.s); this.v = Math.max(0, this.v - 0.7 * dt); this.s += d; this.winkel += d; this.gefahren += d; this.loslassen(); } return; }
    if (!this.fahrt) return this.stehen(dt, min); if (!this.ziel && this.zielS === undefined) this.routen(false); const B = this.bahn, brems = this.v * this.v / 2 / BREMS;
    if (this.zielS === undefined && this.frei - this.s < brems + 500 + this.v * 6 && this.lt.darfFragen(this, dt)) { if (this.R.length && this.ziel && this.zielZu()) this.routen(false); if (!this.vorruecken(brems + 2500)) { this.warte += 1; if (this.warte > 6 && this.warte % 5 < 1 && this.frei - this.s < brems + 400) { const alt = [this.R, this.ziel]; if (!this.routen(true)) [this.R, this.ziel] = alt; } } }
    // Höchsttempo: über allen Gleisen unter dem Zug und mit Bremsweg vor langsameren
    let soll = this.T.akku && !this.unterDraht && this.ladung <= 0.01 ? 8 : this.T.kmh / 3.6, erlaubt; const t = this.s - this.lang; for (const p of this.P) { const L = B.laenge(p.k); if (p.a + L < t) continue; const v = B.tempo(p.k); if (p.a <= this.s) soll = Math.min(soll, v); else { erlaubt ??= soll; if (p.a - this.s > brems + 200) break; soll = Math.min(soll, Math.sqrt(v * v + 2 * BREMS * (p.a - this.s))); } }
    const rest = this.frei - this.s, soll0 = soll; soll = Math.min(soll, Math.sqrt(Math.max(0, 2 * BREMS * rest)));
    const p = this.P.at(-1), g = (this.bei(this.s, P0)[1] - this.bei(this.s - Math.min(60, this.lang), P1)[1]) / Math.min(60, this.lang); this.steigung = g;
    if (this.hand) vonHand(this, dt, rest, g, erlaubt ?? soll0); else { const vor = this.v; if (this.v < soll) this.v = Math.min(soll, this.v + Math.max(0.03, Math.min(this.T.a0, this.T.kraft / Math.max(1, this.v)) - g * 9.8 * 0.8) * dt); else this.v = Math.max(soll, this.v - BREMS * 1.25 * dt); this.last = klemme((this.v - vor) / dt / this.T.a0 * 0.8 + 0.2 + g * 12, 0, 1); }
    let ds = Math.min(rest, this.v * dt); if (rest < 0.08) { ds = Math.max(0, rest); this.v = 0; } this.s += ds; this.gefahren += ds; this.winkel += ds; if (this.T.strom) this.stromTick(dt, ds); this.loslassen(); while (this.P.length > 1 && this.P[0].a + B.laenge(this.P[0].k) < this.s - this.lang - 80) this.P.shift();
    if (this.zielS !== undefined && this.zielS - this.s < 0.06 && !this.hand) this.ankommen(min); else this.text = this.v > 0.1 ? `Fährt nach ${this.hier().name}` : this.vorn > 0 ? `Wartet auf ${this.lt.zug(this.vorn)?.name ?? 'freies Gleis'}` : this.vorn === -7 ? 'Wartet wegen Störung' : this.vorn < 0 ? 'Lässt einen Gegenzug vorbei' : 'Hält vor Signal';
  }
  ankommen(min) {
    this.fahrt = false; this.v = 0; this.ziel = null; this.zielS = undefined; this.R = []; this.nein = null; this.spaet = Math.max(0, min - this.sollAn()); if (this.i >= this.n) { this.i = 0; this.runde++; }
    if (this.schub && this.wendet(this.i)) { this.spaet = Math.max(0, this.spaet - Math.max(0, this.schub)); this.schubNehmen(); }
    while (this.spaet > this.umlauf * 0.5 && this.wendet(this.i)) { this.runde++; this.spaet = Math.max(0, this.spaet - this.umlauf); } // zu spät: überspringt eine Runde, statt dem Takt hinterherzufahren
    this.abMin = Math.max(this.soll(), min + (this.wendet(this.i) ? Math.min(this.T.wende, this.T.gueter || this.T.umsetzen ? 12 : 4) : 0.6)); this.lt.fahrgaeste(this, min); this.warte = 0; this.fragt = 0; if (this.T.setztUm && this.wendet(this.i)) this.umsetzen(); const F = this.wendet(this.i) && this.lt.folgeGut?.get(this.gruppe), j = F ? F.indexOf(this) : -1; if (j >= 0) F.push(...F.splice(j, 1));
  }
  stehen(dt, min) {
    const h = this.hier(); if (this.umweg) return this.umsetzTick(dt); if (this.T.strom) this.stromTick(dt, 0); if (this.steht) { this.text = 'Angehalten in ' + h.name; return; } if (this.fehlt) { this.text = this.akkuFehler ?? `Kein Gleis von ${this.fehlt[0].name} nach ${this.fehlt[1].name}`; if ((this.fragt = (this.fragt ?? 0) + dt) > 60) { this.fragt = 0; this.lt.planen(this); this.lt.linienOrdnen(); } return; }
    if (min < this.abMin) { this.text = `Steht in ${h.name}`; return; } if (this.laedt()) { this.text = `Lädt in ${h.name}`; return; } if (!this.lt.darfFragen(this, dt)) return;
    if (this.T.gueter && min - this.abMin < 75 && this.zieleVoll(min)) { this.text = `Wartet in ${h.name}, Gleise in ${this.hier(this.i + 1).name} sind belegt`; return; }
    if (this.i === 0) this.lt.fahrgaeste(this, min, true); this.warte++;
    if (!this.routen(this.warte > 3) && !(this.warte > 3 && this.routen(false))) { this.text = `Kein Weg nach ${this.hier(this.i + 1).name}`; return; }
    if (this.warte < 40) for (const k of this.R) { const B = this.bahn; for (let j = B.teil0[k >> 1]; j < B.teil0[(k >> 1) + 1]; j++) { const w = B.wer[j]; if (w && w !== this.id && this.lt.pausiert(w)) { this.text = `Wartet in ${h.name} auf ${this.lt.zug(w).name}`; return; } } }
    if (this.vorruecken(1500)) { this.fahrt = true; this.i++; this.text = `Fährt nach ${this.hier().name}`; this.lt.abfahrt(this); } else { this.text = this.vorn === -7 ? `Wartet in ${h.name} wegen Störung` : this.vorn > 0 ? `Wartet in ${h.name} auf ${this.lt.zug(this.vorn)?.name ?? 'freies Gleis'}` : `Wartet in ${h.name} auf einen Gegenzug`; }
  }
}

/** Zugleitung: verwaltet alle Züge und verhindert, dass sie sich gegenseitig festfahren. */
export class Leitung {
  constructor(spiel, bahn) { this.sp = spiel; this.bahn = bahn; this.zuege = []; this.nr = 1; this.naechste = 1; this.letzte = {}; this.pruefzeit = 0; this.wahl = new Map(); }
  zug(id) { return this.zuege.find(z => z.id === id); }
  /** Höchstens wenige Prüfungen je Bild; wer wartet, fragt nur nach Änderungen wieder. */
  darfFragen(z, dt) { z.fragUhr = (z.fragUhr ?? 1) + dt; if (this.budget <= 0) return false; if (z.fragNr === this.nr && z.fragUhr < 8) return false; if (z.warte && z.fragUhr < Math.min(15, 3 + z.warte)) return false; z.fragNr = this.nr; z.fragUhr = 0; this.budget--; return true; }
  tick(dt, min) { this.budget = 2; const n = Math.max(1, Math.ceil(dt / 0.25)); for (let i = 0; i < n; i++) { const m = min + dt / 60 * (i + 1) / n; for (const z of this.zuege) { z.tick(dt / n, m); if (z.v > 0.05 || z.hand || z.steht || z.defekt || z.fehlt || z.umweg || !z.fahrt && m < z.abMin || z.still === undefined) z.still = m; } } }
  // ---------- Kaufen, planen ----------
  planen(z, viele = false) { const l = []; for (const [k, q] of z.haltewahl(0)) if (z.netz[k >> 1] === 2) l.push({ k, d: this.bahn.laenge(k) - q.u, mal: q.malus }, { k: k ^ 1, d: Math.max(0, q.u - z.lang), mal: q.malus }); const ok = z.planen(l.length ? l : z.starts(true)); if (!viele) this.gruppen(); return ok; }
  planenAlle(l = this.zuege) { for (const z of l) this.planen(z, true); this.gruppen(); }
  /** Stellt einen neuen Zug an seinem ersten Halt auf ein freies Bahnsteiggleis; null, wenn keines frei ist. */
  neu(typ, halte, takt, min, name, linie) {
    const T = TYPEN[typ], B = this.bahn, z = new Zug(this, { typ, id: this.naechste, name: name ?? `${linie ?? T.kurz} Nr. ${this.naechste}`, halte, takt, linie }); let frei = 0;
    const l = [...z.halteplatz(0)].filter(([k]) => z.netz[k >> 1] === 2).sort((a, b) => a[1].malus - b[1].malus); if (!l.length) return { fehler: 'In ' + halte[0].name + (T.strom && !T.akku ? T.gueter ? ' hängt keine Oberleitung über einem Ladegleis' : ' hängt keine Oberleitung über einem Bahnsteiggleis' : ' ist kein Bahnsteiggleis in Betrieb') };
    // Von manchen Gleisen käme der Zug nur auf dem falschen Streckengleis weg: dort nicht hinstellen, solange es andere gibt
    const F = B.falsch, schief = ([k, q]) => { if (!F) return false; const w = z.suchen([{ k, d: B.laenge(k) - q.u, mal: 0 }, { k: k ^ 1, d: Math.max(0, q.u - T.lang), mal: 0 }], z.halteplatz(1), z.hier(1), false, g => F[g] ? 4000 + B.laenge(g) * 2 : 0); return !w || w.weg.some(g => F[g]); }, gerade = l.filter(q => !schief(q));
    for (const [k, q] of gerade.length ? gerade : l) { const P = [{ k, a: 0 }]; let hinten = q.u; while (hinten < T.lang) { const w = B.weiter(P[0].k ^ 1).filter(f => z.netz[f >> 1] === 2); if (!w.length) break; const L = B.laenge(w[0]); P.unshift({ k: w[0] ^ 1, a: P[0].a - L }); hinten += L; } if (hinten < T.lang) continue; z.P = P; z.s = q.u; if (!z.kannStehen()) continue; frei++; if (this.planen(z)) break; }
    if (!frei) return { voll: true, fehler: `In ${halte[0].name} ist kein Gleis frei` }; if (z.fehlt || !z.ab) return { fehler: z.akkuFehler ?? `Von ${z.fehlt?.[0].name} nach ${z.fehlt?.[1].name} fehlt eine ${T.strom && !T.akku ? 'Strecke mit Oberleitung' : 'Strecke in Betrieb'}` };
    z.basis = this.platz(z, min); const A = this.zuege.filter(q => q.schmal === z.schmal), vor = this.probe(A, this.stellung(A)); this.zuege.push(z); z.platzNehmen(); this.gruppen(); if (!this.allesSicher(z, vor)) { this.weg(z); return { voll: true, fehler: 'Dafür sind auf dieser Strecke zu wenige Ausweichgleise frei' }; }
    const M = this.linieVon(z); if (M.some(q => q.takt !== takt)) { for (const q of M) q.takt = takt; this.linieOrdnen(M, takten(z.roh, takt)); z.basis = this.platz(z, min); } z.abMin = z.basis; this.naechste++; this.linieOrdnen([...M, z]); return { z };
  }
  /** Neuer Fahrdraht: Wege und Fahrpläne neu rechnen. */
  netzNeu() { this.planenAlle(this.zuege.filter(z => z.fehlt || z.T.strom)); this.linienOrdnen(); this.nr++; }
  /** Steht oder fährt gerade jemand auf diesen Gleisen? */
  belegt(E) { return this.zuege.some(z => z.P.some(p => E.has(p.k >> 1))); }
  /** Nach einem Umbau: Fahrstraßen wieder belegen, Wege über geänderte Gleise neu suchen. */
  umgebaut(E) { for (const z of this.zuege) { const f = z.frei; z.hält = []; z.platzNehmen(); if (z.fahrt) z.wieder(f); if (z.R.some(k => E.has(k >> 1)) || z.ziel && E.has(z.ziel.k >> 1)) { z.R = []; z.ziel = null; z.zielS = undefined; } } this.planenAlle(); this.linienOrdnen(); }
  weg(z) { z.loslassen(true); this.zuege = this.zuege.filter(q => q !== z); this.gruppen(); }
  /** Züge, die sich in die Quere kommen können, werden gemeinsam geprüft; auch die Ausweichgleise an den Halten zählen. */
  gruppen() { const Z = this.zuege, G = Z.map((_, i) => i), f = i => G[i] === i ? i : G[i] = f(G[i]), E = Z.map(z => new Set([...(z.keys ?? [])].map(k => k >> 1).concat(z.P.map(p => p.k >> 1), (z.platz ?? []).flatMap(m => m ? [...m.keys()].map(k => k >> 1) : [])))); for (let i = 0; i < Z.length; i++) for (let j = 0; j < i; j++) if (f(i) !== f(j) && Z[i].schmal === Z[j].schmal) for (const e of E[i]) if (E[j].has(e)) { G[f(i)] = f(j); break; } Z.forEach((z, i) => { z.gruppe = f(i); }); this.folgeGut = new Map(); const D = this.durch = new Uint16Array(this.bahn.G.kanten.length); const K = this.plant = new Uint16Array(D.length * 2); for (const z of Z) { z.merk = null; for (const e of z.durch ?? []) D[e]++; for (const k of z.keys ?? []) K[k]++; } const F = this.bahn.falsch = new Uint8Array(K.length); const B_ = this.bahn, FG = B_.falschG = new Uint8Array(K.length); for (let k = 0; k < K.length; k++) if (K[k ^ 1] && !K[k]) { F[k] = 1; const e = B_.G.kanten[k >> 1]; if (e.laenge > 220 && e.kl < 2 && B_.zuH[e.id] < 0) FG[k] = 1; } // nur in Gegenrichtung befahren: niemand fährt dort auf dem falschen Gleis. Güterzüge dürfen im Bahnhof und über kurze Stücke zwischen Weichen, sonst kämen sie nicht ins freie Nebengleis
    this.quer = this.gebiet = null; this.wahl.clear(); this.nr++; }
  /** Steht dieser Zug noch länger an seiner Endstation? */
  pausiert(id) { const z = this.zug(id); return !!z && !z.fahrt && z.wendet(z.i) && (z.steht || z.abMin - this.sp.minute > 2); }

  // ---------- Sicherheit ----------
  /** Hat z ab hier noch mindestens 4 km, auf denen ihm planmäßig niemand entgegenkommt? Dann macht er für Folgende Platz. */
  fliesst(z, l) {
    const W = z.wege, B = this.bahn, K = this.plant, kopf = l.keys.at(-1); if (!W || W.length < z.n || !this.ausDemWeg(z, l)) return false; let i = (((l.i - 1) % z.n) + z.n) % z.n, j = W[i].indexOf(kopf); if (j < 0) { if (z.wendet(i + 1)) return false; i = (i + 1) % z.n; j = W[i].indexOf(kopf); if (j < 0) j = 0; } let m = B.laenge(kopf) - l.u;
    for (let n = 0; n < z.n && m < 4000; n++) { for (j++; j < W[i].length && m < 4000; j++) { const k = W[i][j]; if (K[k ^ 1]) return false; m += B.laenge(k); } if (m >= 4000) break; if (z.wendet(i + 1)) return false; i = (i + 1) % z.n; j = 0; } return true;
  }
  /** Wer fährt über welche Weiche? Knoten → [von, nach, Zug] */
  querung() { const Q = new Map(), B = this.bahn; for (const z of this.zuege) for (const w of z.wege ?? []) for (let i = 1; i < w.length; i++) { const n = B.anfang(w[i]); if (!B.weiche(n)) continue; let l = Q.get(n); if (!l) Q.set(n, l = []); if (!l.some(q => q[0] === w[i - 1] && q[1] === w[i] && q[2] === z)) l.push([w[i - 1], w[i], z]); } return Q; }
  /** Steht z dort keinem Gegenzug im Weg? Dann kann sich seinetwegen niemand festfahren, wer folgt, wartet nur. */
  ausDemWeg(z, l) {
    const B = this.bahn, K = this.plant; for (const k of l.keys) if (!K[k] || K[k ^ 1]) return false;
    const Q = this.quer ??= this.querung(); for (const n of l.N) { const T = Q.get(n); if (!T) continue; const j = l.keys.findIndex(k => B.anfang(k) === n), a = l.keys[j - 1], b = l.keys[j]; for (const t of T) if (t[2] !== z && t[0] !== a && t[1] !== b) return false; } return true;
  }
  /** Kommt dort nie ein anderer Zug hin? Dann darf z so weit vorfahren, auch wenn es dahinter noch nicht weitergeht. */
  allein(z, l) {
    const B = this.bahn, teil = e => B.zuH[e] >= 0 ? -1 - B.zuH[e] : B.zuK[e] >= 0 ? B.zuK[e] : 1e6 + e; let M = this.gebiet; if (!M) { M = this.gebiet = new Map(); for (const q of this.zuege) for (const k of new Set([...(q.keys ?? [])].map(k => teil(k >> 1)))) { const l = M.get(k); if (l) l.push(q); else M.set(k, [q]); } }
    return l.keys.every(k => !M.get(teil(k >> 1))?.some(q => q !== z)); // ganze Abschnitte und Bahnhöfe, denn andere weichen auch auf Nachbargleise aus
  }
  zaehlen(ohne) { const B = this.bahn; B.leeren(); for (const z of this.zuege) if (z !== ohne && z.schmal === ohne.schmal) { const L = z.lage([...z.P], z.fahrt ? z.frei : z.s) ?? z.lage(z.P, z.s); B.stellen(L, 1); } }
  /** Kommen nach diesem Vorrücken noch alle Züge der Gruppe bis zu ihrer nächsten Endstation? */
  sicher(z, Q, s) {
    const G = this.zuege.filter(q => q !== z && q.gruppe === z.gruppe); if (!G.length) return true; const P = [...z.P.filter(p => p.a < Q[0].a), ...Q], L = z.lage(P, s); if (!L) return false;
    const x = { ...L, i: z.fahrt ? z.i : z.i + 1, da: this.amZiel(z, Q, s) }; if (this.fliesst(z, x) || this.allein(z, x)) return true;
    const a = performance.now(), M = this.stellung(G); M.set(z, x);
    // Zuerst die Reihenfolge, die zuletzt aufging: Solange sich nur einer bewegt hat, geht sie meist wieder auf
    const gut = this.folgeGut.get(z.gruppe) ?? [], O = [...gut.filter(q => G.includes(q)), ...G.filter(q => !gut.includes(q))]; let fest = this.probe([z, ...O], M), ok = !fest.size; if (ok) this.folgeGut.set(z.gruppe, this.reihe);
    else if (!fest.has(z)) { const ohne = this.ohne(z, O); ok = [...fest].every(q => ohne.has(q)); } // wer auch ohne diesen Zug festsäße, hält ihn nicht auf
    if (!ok) { fest = this.probe([...O, z], M); ok = !fest.size; if (ok) this.folgeGut.set(z.gruppe, this.reihe); }
    if (!ok && z.warte > 8 && !fest.has(z)) { const V = this.jetztFest ??= { nr: -1, M: new Map() }; if (V.nr !== this.nr) { V.nr = this.nr; V.M.clear(); } let f = V.M.get(z.gruppe); if (!f) { const A = [...G, z]; V.M.set(z.gruppe, f = this.probe(A, this.stellung(A))); } ok = [...fest].every(q => f.has(q)); } // steckt schon jemand fest, dürfen die anderen weiter, solange es dadurch nicht schlimmer wird
    this.pruefzeit = Math.max(this.pruefzeit * 0.999, performance.now() - a); this.proben = (this.proben ?? 0) + 1; return ok;
  }
  /** Wo alle Züge stehen; wer an seiner Endstation wartet, gilt als angekommen und darf bei Bedarf weiterfahren. */
  stellung(G) { const M = new Map(); for (const q of G) { const l = q.lage(q.P, q.fahrt ? q.frei : q.s), ende = !q.fahrt && q.wendet(q.i); const p = ende ? { ...l, i: q.i, da: true, parkt: true } : { ...l, i: q.fahrt ? q.i : q.i + 1, da: q.fahrt && q.zielS !== undefined, stand: !q.fahrt }; if (!ende) p.fluss = this.fliesst(q, p); M.set(q, p); } return M; }
  /** Könnten alle anderen an z vorbei, auch die an den Endstationen, wenn er hier stehen bliebe? Dann ist es eine Ausweichstelle. */
  weicht(z, L) {
    const G = this.zuege.filter(q => q !== z && q.gruppe === z.gruppe), M = this.stellung(G), los = new Map(); for (const [q, m] of M) los.set(q, m.parkt ? { ...m, i: m.i + 1, da: false, parkt: false, stand: true } : m); const mit = new Map(los).set(z, { ...L, i: z.fahrt ? z.i : z.i + 1, da: false, starr: true }), fest = this.probe(G, mit); if (!fest.size) return true;
    const V = this.ohneLos ??= { nr: -1, M: new Map() }; if (V.nr !== this.nr) { V.nr = this.nr; V.M.clear(); } let ohne = V.M.get(z); if (!ohne) V.M.set(z, ohne = this.probe(G, los)); return [...fest].every(q => ohne.has(q));
  }
  /** Züge, die nicht ans Ziel kämen, selbst wenn es z gar nicht gäbe. */
  ohne(z, O) { const V = this.ohneFest ??= { nr: -1, M: new Map() }; if (V.nr !== this.nr) { V.nr = this.nr; V.M.clear(); } let f = V.M.get(z); if (!f) V.M.set(z, f = this.probe(O, this.stellung(O))); return f; }
  /** Passt der neue Zug noch auf die Strecke? Er muss losfahren können, und niemand darf seinetwegen festsitzen. */
  allesSicher(z, vor) { const G = this.zuege.filter(q => q.gruppe === z.gruppe && q !== z); if (!G.length) return true; const M = this.stellung([...G, z]); M.set(z, { ...M.get(z), i: z.i + 1, da: false, parkt: false, fluss: false, stand: true }); const fest = this.probe([...G, z], M); return !fest.has(z) && [...fest].every(q => vor.has(q)); }
  amZiel(z, Q, s) { return !!z.ziel && Q.at(-1).k === z.ziel.k && Math.abs(Q.at(-1).a + z.ziel.u - s) < 1; }
  /** Lässt in Gedanken jeden Zug der Folge nacheinander bis zu seiner Endstation fahren. Liefert die Züge, die es nicht schaffen. */
  probe(folge, S0) {
    const B = this.bahn, S = new Map(), setze = (l, d) => B.stellen(l, d); B.leeren();
    for (const [z, l] of S0) { S.set(z, l); if (l.fluss) B.gegen(l, 1); else setze(l, 1); } this.ende = S;
    /** Fährt z in Gedanken bis zur nächsten Endstation; null, wenn es nicht geht. */
    const lauf = z => {
      let l = S.get(z), i = l.i, am = l.da || l.stand; if (l.da) { if (z.wendet(i) && !l.parkt) return l; i++; } setze(l, -1); let gut = null;
      // Derselbe Weg wie beim letzten Mal, falls er noch frei ist: spart die Suche
      const key = i + '|' + l.keys.join() + '|' + Math.round(l.u) + (am ? 'a' : ''), M = z.merk?.nr === B.nr ? z.merk : z.merk = Object.assign(new Map(), { nr: B.nr }), alt = M.get(key); if (alt) { let frei = !B.versperrt(alt.start); if (frei) for (const k of alt.E) if (B.kb[k >> 1] || B.gb[k]) { frei = false; break; } if (frei) for (const n of alt.N) if (B.nb[n]) { frei = false; break; } if (frei && (!alt.gut.sicher || this.ausDemWeg(z, alt.gut))) { setze(S.get(z), 1); return alt.gut; } }
      const E = [], N = []; let start = null;
      for (let n = 0; n <= z.n; n++) { const w = this.gedacht(z, l, i, am); if (!w) break; const W = this.letzter; start ??= { k: W[0], d: W[0] === l.keys.at(-1) ? B.laenge(W[0]) - l.u : l.hinten }; for (let q = 1; q < W.length; q++) { E.push(W[q]); N.push(B.anfang(W[q])); } l = w; am = true; if (z.wendet(i)) { gut = { ...l, i, da: true, fertig: true }; break; } if (this.ausDemWeg(z, l)) { gut = { ...l, i, da: true, sicher: true }; gut.fluss = this.fliesst(z, gut); break; } i++; }
      setze(S.get(z), 1); if (gut) { if (M.size > 60) M.clear(); M.set(key, { gut, E, N, start }); } return gut;
    };
    this.reihe = []; const offen = new Set(folge.filter(z => !z.steht && !z.fehlt && !S0.get(z).parkt && !S0.get(z).fluss && !this.ausDemWeg(z, S0.get(z)))), nimm = (z, l) => { const a = S.get(z); if (a.fluss) B.gegen(a, -1); else setze(a, -1); S.set(z, l); if (l.fluss) B.gegen(l, 1); else setze(l, 1); }, kann = q => !q.steht && !q.fehlt && !S.get(q).starr;
    while (offen.size) {
      let weiter = false; for (const z of folge) if (offen.has(z)) { const l = lauf(z); if (l) { nimm(z, l); offen.delete(z); this.reihe.push(z); weiter = true; } } if (weiter || !offen.size) continue;
      // Niemand kommt durch: Vielleicht macht einer Platz, der im Weg steht: fährt weiter oder weicht unterwegs aus
      let versuche = 0; aussen: for (const q of offen) { const W = this.imWeg(q, S); for (const z of [q, ...W]) { if (!kann(z)) continue; const alt = S.get(z), parkt = alt.da && z.wendet(alt.i), von = parkt ? { ...alt, parkt: true } : alt; if (parkt) S.set(z, setzeUm(alt, von)); const P = []; if (z !== q) { const l = lauf(z); if (l && l !== von) P.push(l); } P.push(...this.ausweichen(z, von, setze)); for (const p of P) { nimm(z, p); for (const o of z === q ? [...offen, ...W.filter(o => kann(o) && !offen.has(o) && S.get(o).da && o.wendet(S.get(o).i))] : [q]) if (o !== z) { if (++versuche > 60) { nimm(z, alt); break aussen; } const frei = !offen.has(o), vor = S.get(o); if (frei) S.set(o, setzeUm(vor, { ...vor, parkt: true })); const l = lauf(o); if (frei && !l) S.set(o, setzeUm(S.get(o), vor)); if (l) { nimm(o, l); offen.delete(o); this.reihe.push(o); if (!p.da || !z.wendet(p.i)) offen.add(z); weiter = true; break aussen; } } nimm(z, von); } if (parkt) S.set(z, setzeUm(von, alt)); } }
      if (!weiter) break;
    }
    return offen;
    function setzeUm(a, b) { setze(a, -1); setze(b, 1); return b; }
  }
  /** Züge, die auf dem üblichen Weg von z bis zur Endstation stehen, und die an deren Bahnsteigen. */
  imWeg(z, S) {
    const { E, N, P } = this.wegVon(z, S.get(z)), aus = []; for (const [q, m] of S) if (q !== z && !m.fluss && (m.keys.some(k => E.has(k >> 1) || P.has(k >> 1)) || m.N.some(n => N.has(n)))) aus.push(q); return aus;
  }
  /** Üblicher Weg von z bis zur Endstation oder bis er nur noch vorrücken muss: Gleise, Weichen und die Gleise der Endstation. */
  wegVon(z, l0) {
    const B = this.bahn, E = new Set(), N = new Set(), P = new Set(); let l = l0, i = l.da ? l.i + 1 : l.i, am = l.da || l.stand; for (let n = 0; n < z.n; n++) { const w = z.suchen(this.starten(z, l, i, am), z.haltewahl(i), z.hier(i), false); if (!w) break; const ende = z.wendet(i); for (let q = 0; q < w.weg.length; q++) { if (!ende || q < w.weg.length - 1) E.add(w.weg[q] >> 1); if (q) N.add(B.anfang(w.weg[q])); } l = this.nachher(z, l, w.weg, w.u); if (!l) break; am = true; if (ende) { for (const k of z.halteplatz(i).keys()) P.add(k >> 1); break; } if (this.fliesst(z, { ...l, i })) break; i++; } return { E, N, P };
  }
  starten(z, l, i, am) { const B = this.bahn, k = l.keys.at(-1), st = [{ k, d: B.laenge(k) - l.u, mal: 0 }]; if (am) st.push({ k: l.keys[0] ^ 1, d: l.hinten, mal: z.wendet(i - 1) ? 0 : 3000 }); return st; }
  /** Lage des Zugs nach einem gedachten Lauf entlang weg bis u Meter in den letzten Lauf hinein. */
  nachher(z, l, weg, u) { const B = this.bahn, um = weg[0] !== l.keys.at(-1), vorn = um ? [...l.keys].reverse().map(k => k ^ 1) : l.keys, K = [...vorn, ...weg.slice(1)], P = []; let a = 0; for (const k of K) { P.push({ k, a }); a += B.laenge(k); } return z.lage(P, P.at(-1).a + u); }
  gedacht(z, l, i, am) { const B = this.bahn, h = z.hier(i), w = z.suchen(this.starten(z, l, i, am), z.haltewahl(i), h, true, null, (z.kost?.[(i - 1 + z.n) % z.n] ?? Infinity) * 1.35 + 6000); this.letzter = w?.weg; return w && this.nachher(z, l, w.weg, w.u); }
  /** Plätze auf dem Weg zur Endstation, an denen z warten könnte (vor Weichen und an Halten), die weitesten zuerst. */
  ausweichen(z, l0, setze) {
    const B = this.bahn, aus = []; let l = l0, i = l.da ? l.i + 1 : l.i, am = l.da || l.stand; setze(l0, -1);
    for (let n = 0; n < z.n; n++) {
      const w = z.suchen(this.starten(z, l, i, am), z.haltewahl(i), z.hier(i), false); if (!w || B.versperrt({ k: w.weg[0], d: w.weg[0] === l.keys.at(-1) ? B.laenge(w.weg[0]) - l.u : l.hinten })) break; let zu = false;
      for (let q = 1; q < w.weg.length; q++) { const k = w.weg[q]; if (B.kb[k >> 1] || B.nb[B.anfang(k)]) { zu = true; break; } const L = B.laenge(k), u = L - B.abstand(k); if (q === w.weg.length - 1 || L < 40 || u < 10 || !B.weiche(B.ende(k))) continue; const p = this.nachher(z, l, w.weg.slice(0, q + 1), u); if (p) aus.unshift({ ...p, i, da: false, stand: false }); }
      if (zu) { const h = this.gedacht(z, l, i, am); if (!h) break; aus.unshift({ ...h, i, da: true }); if (z.wendet(i)) break; l = h; } else { const p = this.nachher(z, l, w.weg, w.u); aus.unshift({ ...p, i, da: true }); if (z.wendet(i)) break; l = p; } am = true; i++;
    }
    setze(l0, 1); return aus.slice(0, 12);
  }

  // ---------- Fahrgäste ----------
  /** Aussteigen, bezahlen, einsteigen. */
  fahrgaeste(z, min, nurEin = false) {
    const h = z.hier(), sp = this.sp, B = this.bahn; let geld = 0, leute = 0; if (!nurEin) { z.gaeste = z.gaeste.filter(([ziel, n, m]) => { if (ziel !== h.id) return true; leute += n; geld += n * (1 + 0.21 * m / 1000) * z.T.tarif; return false; }); const m = z.meter?.[(z.i - 1 + z.n) % z.n] ?? 0; const ein = geld + m / 1000 * (z.T.gueter ? 3 : 12); z.aus = leute; z.kam = min; sp.haltBuchen?.(z, m); sp.buchen?.(z, ein, m / 1000 * z.T.jeKm, leute); geld += m / 1000 * ((z.T.gueter ? 3 : 12) - z.T.jeKm); geld = Math.round(geld); if (geld) { z.verdient += geld; sp.einnahme(geld, z, h); } }
    if (z.wendet(z.i) && !nurEin) { z.gaeste = []; if (z.i === 0) return; } // am Anfang des Umlaufs steigt man kurz vor der Abfahrt ein
    if (z.T.gueter) { const q = z.hier(z.i + 1), k = `${h.id}>${q.id}${z.T.gueter}`, vor = this.letzte[k] ?? min - 90, n = Math.round(Math.min(z.T.plaetze, 330 * klemme(min - vor, 20, 180) / 60)); z.gaeste.push([q.id, n, Math.round(z.meter[z.i % z.n])]); this.letzte[k] = Math.round(min * 10) / 10; return; }
    const std = (min / 60) % 24, zeit = std < 4.5 ? 0.08 : std < 6 ? 0.5 : std < 9 ? 1.5 : std < 14 ? 1 : std < 19 ? 1.35 : std < 22 ? 0.6 : 0.25; let platz = z.T.plaetze - z.gaeste.reduce((s, g) => s + g[1], 0), m = 0;
    for (let i = z.i + 1; i <= z.n && platz > 0; i++) { m += z.meter[i - 1]; const q = z.hier(i), k = h.id * 4096 + q.id, vor = this.letzte[k] ?? min - 45; if (q !== h) { const n = Math.min(platz, Math.floor(B.nachfrage(h, q, m) * (z.T.dampf ? 5 : 1) * zeit * klemme(min - vor, 0, 120) / 60 + ((h.id * 7 + q.id * 3 + z.runde) % 10) / 10)); if (n > 0) { z.gaeste.push([q.id, n, Math.round(m)]); platz -= n; this.letzte[k] = Math.round(min * 10) / 10; } } if (z.wendet(i)) break; }
  }
  abfahrt(z) { z.rang = this.rang = (this.rang ?? 0) + 1; this.sp.abfahrt?.(z); }
  // ---------- Speichern ----------
  sichern() { return { naechste: this.naechste, letzte: this.letzte, zuege: this.zuege.map(z => z.sichern()) }; }
  laden(d, passt) {
    this.zuege = []; this.bahn.wer.fill(0); this.bahn.werK.fill(0); this.naechste = d.naechste ?? 1; this.letzte = d.letzte ?? {}; const N = new Map(this.bahn.S.halte.map(h => [h.name, h]));
    for (const q of d.zuege ?? []) {
      const halte = q.halte.map(n => N.get(n)); if (!TYPEN[q.typ] || halte.some(h => !h)) continue;
      if (passt) { const z = new Zug(this, { ...q, halte }); this.zuege.push(z); z.platzNehmen(); const R = z.R, ziel = z.ziel; z.R = R; z.ziel = ziel; if (q.fahrt) { z.wieder(q.frei); if (Math.abs(z.frei - q.frei) < 1) z.frei = q.frei; } }
      else { const r = this.neu(q.typ, halte, q.takt, this.sp.minute, q.name, q.linie); if (r.z) Object.assign(r.z, { verdient: q.verdient ?? 0, gefahren: q.gefahren ?? 0, steht: q.steht, ladung: q.ladung ?? 1 }); }
    }
    for (const q of d.zuege ?? []) if (passt && q.umweg !== undefined) { const z = this.zug(q.id); if (z && !z.umsetzen(q.umweg)) z.wenden(); }
    this.planenAlle(); this.linienOrdnen(); for (const q of d.zuege ?? []) { const z = passt && this.zug(q.id); if (z && Math.abs(z.frei - q.frei) < 1) z.frei = q.frei; } this.naechste = Math.max(this.naechste, ...this.zuege.map(z => z.id + 1), 1);
  }
}
Object.assign(Leitung.prototype, TaktLeitung);
/** Stellt nach dem Laden die alte Fahrstraße wieder her. */
Zug.prototype.wieder = function (frei) {
  const B = this.bahn, P = this.P; let s = this.s; for (let i = 0; i < P.length; i++) { const p = P[i], L = B.laenge(p.k), bl = B.blockLaenge(p.k), a = Math.max(0, s - p.a), b = Math.min(L, frei - p.a); if (p.a > this.s && p.a <= frei && i) this.nehmen(1, B.anfang(p.k), p.a + B.abstand(p.k ^ 1)); if (b > a) B.teile(p.k, a, b, (t, j) => { const bis = p.a + (p.k & 1 ? j + 1 : Math.round(L / bl) - j) * bl + 1; if (!this.hält.some(h => !h[0] && h[1] === t && h[2] === bis)) this.nehmen(0, t, bis); }); }
  this.frei = frei; if (!this.R.length && this.ziel && P.at(-1).k === this.ziel.k && Math.abs(P.at(-1).a + this.ziel.u - frei) < 1) this.zielS = frei;
};
