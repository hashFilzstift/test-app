// Fahrbare Wege zwischen zwei Lagen: Bögen und Geraden mit festem Halbmesser, als Bézierstücke.
const TAU = Math.PI * 2;
const mod = w => { w %= TAU; if (w < 0) w += TAU; return w > TAU - 1e-3 || w < 1e-3 ? 0 : w; };

/** Baut aus Abschnitten {s: Drehsinn, R, w: Winkel} oder {L: Länge} Bézierstücke ab (x, z, Richtung w). */
function ausrollen(x, z, w, teile) {
  const l = [];
  for (const t of teile) {
    if (t.L !== undefined) {
      if (t.L < 0.02) continue;
      const c = Math.cos(w) * t.L, s = Math.sin(w) * t.L;
      l.push({ a: { x, z, w }, p1: { x: x + c / 3, z: z + s / 3 }, p2: { x: x + c * 2 / 3, z: z + s * 2 / 3 }, b: { x: x + c, z: z + s, w }, laenge: t.L });
      x += c; z += s; continue;
    }
    if (t.w < 1e-3) continue;
    const n = Math.ceil(t.w / 1.4), d = t.w / n, h = 4 / 3 * Math.tan(d / 4) * t.R, mx = x - t.R * t.s * Math.sin(w), mz = z + t.R * t.s * Math.cos(w);
    for (let i = 0; i < n; i++) {
      const v = w + t.s * d, X = mx + t.R * t.s * Math.sin(v), Z = mz - t.R * t.s * Math.cos(v);
      l.push({ a: { x, z, w }, p1: { x: x + Math.cos(w) * h, z: z + Math.sin(w) * h }, p2: { x: X - Math.cos(v) * h, z: Z - Math.sin(v) * h }, b: { x: X, z: Z, w: v }, laenge: d * t.R });
      x = X; z = Z; w = v;
    }
  }
  return l;
}
const fertig = (stuecke, R) => ({ stuecke, laenge: stuecke.reduce((a, s) => a + s.laenge, 0), R });
/** Sehr kurze Stücke würden winzige Gleise ergeben, solche Wege fallen weg. */
const brauchbar = k => k.stuecke.length && k.stuecke.every(s => s.laenge > 2.4);

/** Von (Ort, Richtung) zu (Ort, Richtung), jeweils in Fahrtrichtung. */
export function verbinden(A, B, R) {
  const aus = [], m = (P, s) => [P.x - R * s * Math.sin(P.w), P.z + R * s * Math.cos(P.w)];
  for (const s of [-1, 1]) {
    const [x0, z0] = m(A, s);
    { const [x1, z1] = m(B, s), dx = x1 - x0, dz = z1 - z0, f = Math.atan2(dz, dx); aus.push([{ s, R, w: mod(s * (f - A.w)) }, { L: Math.hypot(dx, dz) }, { s, R, w: mod(s * (B.w - f)) }]); }
    { const [x1, z1] = m(B, -s), dx = x1 - x0, dz = z1 - z0, D = Math.hypot(dx, dz); if (D >= 2 * R) { const L = Math.sqrt(D * D - 4 * R * R), f = Math.atan2(dz, dx) + Math.atan2(2 * R * s, L); aus.push([{ s, R, w: mod(s * (f - A.w)) }, { L }, { s: -s, R, w: mod(-s * (B.w - f)) }]); } }
    { const [x1, z1] = m(B, s), dx = x1 - x0, dz = z1 - z0, D = Math.hypot(dx, dz); if (D < 4 * R && D > 0.01) for (const q of [-1, 1]) {
      const h = Math.sqrt(4 * R * R - D * D / 4) * q, X = (x0 + x1) / 2 - dz / D * h, Z = (z0 + z1) / 2 + dx / D * h;
      const f1 = Math.atan2(s * (X - x0), -s * (Z - z0)), f2 = Math.atan2(s * (X - x1), -s * (Z - z1));
      aus.push([{ s, R, w: mod(s * (f1 - A.w)) }, { s: -s, R, w: mod(-s * (f2 - f1)) }, { s, R, w: mod(s * (B.w - f2)) }]);
    } }
  }
  return aus.map(t => fertig(ausrollen(A.x, A.z, A.w, t), R)).filter(k => brauchbar(k) && Math.hypot(k.stuecke.at(-1).b.x - B.x, k.stuecke.at(-1).b.z - B.z) < 0.05);
}
/** Von (Ort, Richtung) zu einem freien Punkt. */
export function hinfahren(A, T, R) {
  const aus = [];
  for (const s of [-1, 1]) {
    const dx = T.x - (A.x - R * s * Math.sin(A.w)), dz = T.z - (A.z + R * s * Math.cos(A.w)), D = Math.hypot(dx, dz);
    if (D < R) continue;
    const L = Math.sqrt(D * D - R * R), f = Math.atan2(dz, dx) + Math.atan2(R * s, L);
    aus.push(fertig(ausrollen(A.x, A.z, A.w, [{ s, R, w: mod(s * (f - A.w)) }, { L }]), R));
  }
  return aus.filter(brauchbar);
}
/** Kehrt die Fahrtrichtung eines Wegs um. */
export function umkehren(k) {
  const d = p => ({ ...p, w: p.w + Math.PI });
  return { ...k, stuecke: k.stuecke.map(s => ({ a: d(s.b), p1: s.p2, p2: s.p1, b: d(s.a), laenge: s.laenge })).reverse() };
}
