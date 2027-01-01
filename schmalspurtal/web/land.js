// Entpackt die eingebauten Kartendaten: Höhen, Bodenbedeckung, Gleise, Strecken, Gewässer und Orte. Alles in echten Metern, x nach Osten, z nach Süden.
async function auspacken(text) {
  const roh = atob(text), b = new Uint8Array(roh.length); for (let i = 0; i < b.length; i++) b[i] = roh.charCodeAt(i);
  return new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
}
/** Punktfolge aus Differenzen; teil ist die Genauigkeit in Metern. */
export function lauf(l, teil = 1) { const P = []; let a = 0, b = 0; for (let i = 0; i < l.length; i += 2) { a += l[i]; b += l[i + 1]; P.push({ x: a * teil, z: b * teil }); } return P; }
export async function landLaden() {
  const K = window.KARTE, D = {}; for (const [n, d] of await Promise.all(Object.entries(K).map(async ([n, t]) => [n, await auspacken(t)]))) D[n] = d; delete window.KARTE;
  const kopf = b => { const v = new Int32Array(b.buffer.slice(0, 20)); return { b: v[0], h: v[1], x0: v[2], z0: v[3], s: v[4] }; }, J = n => JSON.parse(new TextDecoder().decode(D[n]));
  const H = D.hoehen, h = kopf(H), n = h.b * h.h, w = new Int16Array(n), B = h.b;
  for (let i = 0; i < n; i++) { const z = H[20 + i] | (H[20 + n + i] << 8), r = z & 1 ? -(z + 1) / 2 : z / 2, x = i % B; w[i] = r + (i < B ? (x ? w[i - 1] : 0) : x ? w[i - 1] + w[i - B] - w[i - B - 1] : w[i - B]); }
  h.w = w; const d = kopf(D.decke); d.w = D.decke.subarray(20); const wasser = J('wasser'), orte = J('orte'), netz = J('netz');
  return {
    strassen: D.strassen, strasse: J('strasse'), tram: J('tram'), haeuser: D.haeuser, hoehen: h, decke: d, stand: netz.stand, netz, gleise: D.gleise, bauten: [...J('bauten'), ...netz.zusatz?.bauten ?? []].map(([art, y, l]) => ({ art, y: y / 100, P: lauf(l, 0.1) })),
    fluesse: wasser.fluesse.map(([name, l]) => { const P = []; let x = 0, z = 0, y = 0, b = 0; for (let i = 0; i < l.length; i += 4) { x += l[i]; z += l[i + 1]; y += l[i + 2]; b += l[i + 3]; P.push({ x, z, y: y / 100, h: b / 20 }); } return { name, P }; }),
    seen: wasser.seen.map(([name, y, l, ...loecher]) => ({ name, y: y / 100, P: lauf(l), loecher: loecher.map(q => lauf(q)) })),
    orte: orte.orte.map(([name, x, z, art, ew]) => ({ name, x, z, art, ew })), grenzen: orte.grenzen.map(([art, l]) => ({ art, P: lauf(l) })),
  };
}
/** Folge ganzer Zahlen aus Siebenerpäckchen, hintereinander gelegene Teile: liefert je Teil ein Feld; summen zählt Differenzen auf. */
export function zahlen(D, von, bis, aus, summe = false) { let o = von, i = 0, a = 0; while (o < bis) { let b = D[o++], v = b & 127, m = 128; while (b > 127) { b = D[o++]; v += (b & 127) * m; m *= 128; } v = v & 1 ? -(v + 1) / 2 : v / 2; aus[i++] = summe ? a += v : v; } return aus; }
