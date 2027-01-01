// Schließt Lücken in den aufbereiteten Daten: ein fehlendes kurzes Brückengleis und Abschnitte, die im Streckennetz fehlen, obwohl das Gleis da ist. Schreibt „zusatz“ in daten/netz.json.
// Aufruf nach packen.py und luecken.py: node karte/ergaenzen.mjs roh
import { readFileSync, writeFileSync } from 'node:fs';
import { inflateRawSync } from 'node:zlib';
import { Gleise } from '../web/gleise.js';
import { Strecken } from '../web/strecken.js';
const ort = new URL('./daten/', import.meta.url), netz = JSON.parse(readFileSync(new URL('netz.json', ort), 'utf8')); delete netz.zusatz;
const land = { netz, gleise: new Uint8Array(inflateRawSync(readFileSync(new URL('gleise.bin', ort)))) };
const nah = (G, x, z) => G.knoten.reduce((b, n) => Math.hypot(n.x - x, n.z - z) < Math.hypot(b.x - x, b.z - z) ? n : b).id;
const G0 = new Gleise(land), gleise = [[nah(G0, 77021.8, -5071.4), nah(G0, 77038.2, -5072.6), 1435, 0, 2, 100]]; // Brücke bei Taubenheim: [Knoten, Knoten, Spur, Klasse, Merkmale, Tempo]
const neu = JSON.parse(readFileSync(`${process.argv[2] ?? 'roh'}/aus/luecken.json`, 'utf8')); netz.zusatz = { heben: neu.heben, knoten: neu.knoten, gleise: [...gleise, ...neu.gleise], halte: neu.halte, bauten: neu.bauten, kanten: [] }; const G = new Gleise(land), S = new Strecken(land), h = n => S.halte.find(q => q.name === n);
for (const [a, b] of [['Taubenheim (Spree)', 'Neusalza-Spremberg'], ['Radeberg', 'Arnsdorf (bei Dresden)'], ['Leipzig-Lindenau', 'Leipzig-Leutzsch'], ['Horka Pbf', 'Kodersdorf'], ['Hähnichen', 'Horka Pbf'], ['Bad Liebenwerda', 'Elsterwerda-Biehla'], ['Hagenwerder', 'Krzewina Zgorzelecka'], ['Krzewina Zgorzelecka', 'Hirschfelde'], ['Wetterzeube', 'Crossen Ort'], ['Crossen Ort', 'Crossen an der Elster'], ['Crossen an der Elster', 'Bad Köstritz'], ['Bad Köstritz', 'Gera-Langenberg']]) {
  const A = h(a), B = h(b), w = G.weg(A, B, 1.435); if (!w) { console.log('kein Gleis', a, b); continue; } const P = [[A.x, A.z]]; let m = 0, draht = 1, v = 200, zwei = 0;
  const nahe = (I, h) => I.reduce((b, i, q) => Math.hypot(G.X[i] - h.x, G.Z[i] - h.z) < Math.hypot(G.X[I[b]] - h.x, G.Z[I[b]] - h.z) ? q : b, 0);
  for (const [nr, [id, r]] of w.weg.entries()) { const e = G.kanten[id]; if (!e.draht) draht = 0; if (e.laenge > 300) v = Math.min(v, e.v || 100); let I = []; for (let i = e.von; i <= e.bis; i++) I.push(i); if (r < 0) I.reverse(); if (nr === w.weg.length - 1) I = I.slice(0, nahe(I, B) + 1); if (!nr) I = I.slice(nahe(I, A)); for (let q = 1; q < I.length; q++) m += Math.hypot(G.X[I[q]] - G.X[I[q - 1]], G.Z[I[q]] - G.Z[I[q - 1]]); for (const i of I) if (Math.hypot(G.X[i] - P.at(-1)[0], G.Z[i] - P.at(-1)[1]) > 60) P.push([G.X[i], G.Z[i]]); }
  P.push([B.x, B.z]); { let n = 0; const eigen = new Set(w.weg.map(([id]) => id)); for (let k = 1; k < 10; k++) { const q = P[Math.round(P.length * k / 10)], a = P[Math.round(P.length * k / 10) - 1], l = Math.hypot(q[0] - a[0], q[1] - a[1]), x = (q[1] - a[1]) / l, z = (a[0] - q[0]) / l; if ([-4.2, 4.2].some(v => G.naechstes(q[0] + x * v, q[1] + z * v, 1.3, e => e.kl < 2 && !eigen.has(e.id)))) n++; } zwei = n > 4 ? 2 : 1; }
  const p = []; let x = 0, z = 0; for (const [u, t] of P) { const c = Math.round(u), d = Math.round(t); p.push(c - x, d - z); x = c; z = d; } netz.zusatz.kanten.push({ a: A.id, b: B.id, m: Math.round(m), s: 0, g: zwei, d: draht, v, r: '', n: '', t: [], u: [], p }); console.log(a, '–', b, Math.round(m), 'm', draht ? 'Draht' : '', zwei, 'Gleise');
}
writeFileSync(new URL('netz.json', ort), JSON.stringify(netz));
