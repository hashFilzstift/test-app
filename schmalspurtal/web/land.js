// Entpackt die eingebauten Kartendaten: Höhen, Bodenbedeckung, Bahnnetz, Gewässer und Orte. 1 Einheit = 10 m Strecke = 5 m Höhe.
export const METER = 10, HOEHENMETER = 5;

async function auspacken(text) {
  const roh = atob(text), b = new Uint8Array(roh.length); for (let i = 0; i < b.length; i++) b[i] = roh.charCodeAt(i);
  return new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
}
/** Punktfolge aus Differenzen; mit y sind es drei Werte je Punkt. */
export function lauf(l, y = false) {
  const n = y ? 3 : 2, P = []; let a = 0, b = 0, c = 0;
  for (let i = 0; i < l.length; i += n) { a += l[i]; b += l[i + 1]; if (y) c += l[i + 2]; P.push({ x: a / 10, z: b / 10, y: c / 100 }); }
  return P;
}
export async function landLaden() {
  const K = window.KARTE, [H, D] = await Promise.all([auspacken(K.hoehen), auspacken(K.decke)]), kopf = b => { const v = new Int32Array(b.buffer.slice(0, 20)); return { b: v[0], h: v[1], x0: v[2], z0: v[3], s: v[4] }; };
  const h = kopf(H), n = h.b * h.h, w = new Int16Array(n), B = h.b;
  for (let i = 0; i < n; i++) { const z = H[20 + i] | (H[20 + n + i] << 8), r = z & 1 ? -(z + 1) / 2 : z / 2, x = i % B; w[i] = r + (i < B ? (x ? w[i - 1] : 0) : x ? w[i - 1] + w[i - B] - w[i - B - 1] : w[i - B]); }
  h.w = w;
  const d = kopf(D); d.w = D.subarray(20);
  const netz = JSON.parse(K.netz), wasser = JSON.parse(K.wasser), orte = JSON.parse(K.orte); delete window.KARTE;
  return {
    hoehen: h, decke: d, stand: netz.stand, netz,
    fluesse: wasser.fluesse.map(([name, breit, l]) => ({ name, breit, P: lauf(l, true) })),
    seen: wasser.seen.map(([name, y, l, ...loecher]) => ({ name, y: y / 100, P: lauf(l), loecher: loecher.map(q => lauf(q)) })),
    orte: orte.orte.map(([name, x, z, art, ew]) => ({ name, x: x / 10, z: z / 10, art, ew })),
    grenzen: orte.grenzen.map(([art, l]) => ({ art, P: lauf(l) })),
  };
}
