// Schließt Lücken in den aufbereiteten Daten: ein fehlendes kurzes Brückengleis und Abschnitte, die im Streckennetz fehlen, obwohl das Gleis da ist. Schreibt „zusatz“ in daten/netz.json.
// Aufruf nach packen.py: node karte/ergaenzen.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { inflateRawSync } from 'node:zlib';
import { Gleise } from '../web/gleise.js';
import { Strecken } from '../web/strecken.js';
const ort = new URL('./daten/', import.meta.url), netz = JSON.parse(readFileSync(new URL('netz.json', ort), 'utf8')); delete netz.zusatz;
const land = { netz, gleise: new Uint8Array(inflateRawSync(readFileSync(new URL('gleise.bin', ort)))) };
const nah = (G, x, z) => G.knoten.reduce((b, n) => Math.hypot(n.x - x, n.z - z) < Math.hypot(b.x - x, b.z - z) ? n : b).id;
const G0 = new Gleise(land), gleise = [[nah(G0, 77021.8, -5071.4), nah(G0, 77038.2, -5072.6), 1435, 0, 2, 100]]; // Brücke bei Taubenheim: [Knoten, Knoten, Spur, Klasse, Merkmale, Tempo]
netz.zusatz = { gleise, kanten: [] }; const G = new Gleise(land), S = new Strecken(land), h = n => S.halte.find(q => q.name === n);
for (const [a, b] of [['Taubenheim (Spree)', 'Neusalza-Spremberg'], ['Radeberg', 'Arnsdorf (bei Dresden)'], ['Leipzig-Lindenau', 'Leipzig-Leutzsch'], ['Horka Pbf', 'Kodersdorf'], ['Hähnichen', 'Horka Pbf'], ['Bad Liebenwerda', 'Elsterwerda-Biehla']]) {
  const A = h(a), B = h(b), w = G.weg(A, B, 1.435); if (!w) { console.log('kein Gleis', a, b); continue; } const P = [[A.x, A.z]]; let m = 0, draht = 1, v = 200, zwei = 0;
  for (const [id, r] of w.weg) { const e = G.kanten[id]; m += e.laenge; if (!e.draht) draht = 0; if (e.laenge > 300) v = Math.min(v, e.v || 100); const I = []; for (let i = e.von; i <= e.bis; i++) I.push(i); if (r < 0) I.reverse(); for (const i of I) if (Math.hypot(G.X[i] - P.at(-1)[0], G.Z[i] - P.at(-1)[1]) > 60) P.push([G.X[i], G.Z[i]]); }
  P.push([B.x, B.z]); { const q = P[P.length >> 1]; zwei = [...G.im(q[0] - 9, q[1] - 9, q[0] + 9, q[1] + 9)].filter(i => G.kanten[G.wem[i]].kl < 2).length > 1 ? 2 : 1; }
  const p = []; let x = 0, z = 0; for (const [u, t] of P) { const c = Math.round(u), d = Math.round(t); p.push(c - x, d - z); x = c; z = d; } netz.zusatz.kanten.push({ a: A.id, b: B.id, m: Math.round(m), s: 0, g: zwei, d: draht, v, r: '', n: '', t: [], u: [], p }); console.log(a, '–', b, Math.round(m), 'm', draht ? 'Draht' : '', zwei, 'Gleise');
}
writeFileSync(new URL('netz.json', ort), JSON.stringify(netz));
