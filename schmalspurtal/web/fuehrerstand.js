// Führerstand: Ein Zug wird von Hand gefahren. Signale, Tempolimits und Fahrstraßen gelten weiter, die Zugsicherung bremst bei Fehlern.
import { klemme, misch } from './form.js';
import { ton } from './ton.js';

const $ = id => document.getElementById(id), uhrzeit = m => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(Math.floor(m % 60)).padStart(2, '0')}`, weit = m => m >= 950 ? (m / 1000).toLocaleString('de-DE', { maximumFractionDigits: 1, minimumFractionDigits: 1 }) + ' km' : Math.max(0, Math.round(m / 10) * 10) + ' m';
const A = [], B = [], STUFEN = 5, VON = -220, BIS = 40; // Winkel der Tachonadel in Grad
/** Fahrt von Hand, aufgerufen von Zug.tick anstelle der Automatik. */
export function vonHand(z, dt, rest, steigung, erlaubt) {
  const H = z.hand, T = z.T; H.erlaubt = erlaubt; if (H.zwang && z.v < 0.05 && H.regler <= 0) H.zwang = null;
  if (!H.zwang) { if (z.v > erlaubt + 2.6) H.zwang = 'Zu schnell'; else if (z.zielS === undefined && z.v > Math.sqrt(2 * 0.95 * Math.max(0, rest - 3)) + 1.5) H.zwang = 'Signal zeigt Halt'; if (H.zwang) { H.fehler++; H.regler = 0; ton.warnung(); } }
  if (z.v > erlaubt + 1.2) H.zuSchnell += dt; let a = H.zwang ? -1.25 : H.regler > 0 ? H.regler * Math.min(T.a0 * 1.1, T.kraft / Math.max(1, z.v)) : H.regler * (H.regler < -0.99 ? 1.2 : 0.95);
  if (z.zielS !== undefined && z.v > Math.sqrt(2 * 1.15 * Math.max(0, rest)) + 0.4) a = -1.4; // der Bahnsteig endet
  if (z.v > 0 || a > 0) { const zug = a; a -= steigung * 9.8 * 0.8 + 0.012 + z.v * z.v * 0.000012; if (zug > 0) a = Math.max(a, 0.045 * H.regler); } const vor = z.v; z.v = Math.max(0, z.v + a * dt); H.ruck = misch(H.ruck ?? 0, (z.v - vor) / dt, Math.min(1, dt * 4)); z.last = H.zwang ? 0 : Math.max(0, H.regler);
}
export const Fuehrerstand = {
  /** Übernimmt einen Zug. */
  selbstFahren(z) {
    if (this.karte.offen) this.karte.zu(); this.schliessen(); this.flugEnde(); this.folgt = null; const p = z.bei(z.s, []); this.springen(p[0], p[2], 60); z.hand = this.hand = { z, regler: 0, zwang: null, fehler: 0, zuSchnell: 0, sicht: 'vorn', dreh: 0, neig: 0, ruhe: 0 }; z.steht = false; this.zeitVor = this.zeit; this.tempoSetzen(1);
    document.body.classList.add('pult'); $('pult').hidden = false; this.pultBauen(z); this.hebelZeigen(); this.standSicht(0); this.vollLaden(); this.pultZeigen(true);
  },
  fahrtAbgeben() {
    const H = this.hand; if (!H) return; H.z.hand = null; this.hand = null; $('pult').hidden = true; document.body.classList.remove('pult'); this.tempoSetzen(this.zeitVor ?? 1); this.leitung.nr++; if (this.leitung.zuege.includes(H.z)) this.folgen(H.z); this.sichern();
  },
  tempoSetzen(t) { this.zeit = t; $('tempo').textContent = t + '×'; },
  pultBauen(z) {
    const max = Math.ceil(z.T.kmh * 1.12 / 20) * 20; this.hand.max = max; const P = (w, r) => [50 + Math.cos(w * Math.PI / 180) * r, 50 + Math.sin(w * Math.PI / 180) * r], schritt = max > 130 ? 20 : max > 60 ? 10 : 5; let t = '';
    for (let v = 0; v <= max; v += schritt / 2) { const w = VON + (BIS - VON) * v / max, g = v % schritt === 0, [x, y] = P(w, 45), [a, b] = P(w, g ? 38 : 41.5); t += `<path d="M${x.toFixed(1)} ${y.toFixed(1)}L${a.toFixed(1)} ${b.toFixed(1)}" stroke-width="${g ? 1.5 : 0.8}"/>`; if (v % (schritt * (max > 130 ? 2 : 1)) === 0) { const [c, d] = P(w, 30.5); t += `<text x="${c.toFixed(1)}" y="${(d + 2.6).toFixed(1)}">${v}</text>`; } }
    $('p-skala').innerHTML = t;
  },
  winkel(v) { return VON + (BIS - VON) * klemme(v / this.hand.max, 0, 1.02); },
  hebelZeigen() { const r = this.hand.regler, k = $('p-knopf'); k.style.top = `${(1 - r) / 2 * 100}%`; k.textContent = r > 0 ? Math.round(r * STUFEN) : r < -0.99 ? '!' : r < 0 ? Math.round(-r * STUFEN) : '0'; k.className = r > 0 ? 'auf' : r < 0 ? 'ab' : ''; const t = r > 0 ? 'Fahren' : r < -0.99 ? 'Schnellbremse' : r < 0 ? 'Bremsen' : 'Rollen'; $('p-hebel').setAttribute('aria-valuetext', t); $('p-stufe').textContent = t; },
  reglerStellen(r) { const H = this.hand, n = Math.round(klemme(r, -1, 1) * STUFEN) / STUFEN; if (n === H.regler) return; H.regler = n; ton.klick(); this.hebelZeigen(); },
  /** Nächstes Ereignis voraus: langsamere Stelle mit Abstand. */
  langsamer() { const z = this.hand.z, V = this.hand.erlaubt ?? 99; for (const p of z.P) if (p.a > z.s) { const v = Math.min(z.T.kmh / 3.6, this.bahn.tempo(p.k)); if (v < V - 1) return [v, p.a - z.s]; } return null; },
  pultZeigen(sofort) {
    const H = this.hand, z = H.z, setz = (id, t) => { const e = $(id); if (e.textContent !== t) e.textContent = t; }; const v = z.v * 3.6, n = this.winkel(v); $('p-nadel').setAttribute('transform', `rotate(${n.toFixed(1)} 50 50)`); setz('p-kmh', String(Math.round(v)));
    if (!sofort && (H.uhr = (H.uhr ?? 0) + 1) % 6) return; const erl = Math.round((H.erlaubt ?? z.T.kmh / 3.6) * 3.6), L = this.langsamer(); $('p-grenze').setAttribute('transform', `rotate(${this.winkel(erl).toFixed(1)} 50 50)`);
    setz('p-tempo', L && z.fahrt ? `${erl}, in ${weit(L[1])} ${Math.round(L[0] * 3.6)}` : String(erl)); $('p-tempo').classList.toggle('warn', v > erl + 2 || !!L && z.v * z.v - L[0] * L[0] > 2 * 0.5 * L[1]);
    const rest = z.frei - z.s, h = z.hier(), steht = !z.fahrt; let sig = '', rot = false; if (steht) { sig = z.umweg ? 'Lok setzt um' : this.minute < z.abMin ? `Abfahrt um ${uhrzeit(z.abMin)}` : z.text; rot = true; } else if (z.zielS !== undefined) sig = `Bahnsteig in ${weit(Math.max(0, z.zielS - z.s))}`; else if (rest < 1800) { sig = `Halt in ${weit(rest)}`; rot = true; } else sig = 'Freie Fahrt';
    setz('p-signal', H.zwang ? `Zwangsbremsung: ${H.zwang}` : sig); $('p-ampel').className = H.zwang || rot && (steht || rest < 900) ? 'rot' : rot ? 'gelb' : 'gruen';
    let m = Math.max(0, rest); if (!steht && z.zielS === undefined) { for (const k of z.R) m += this.bahn.laenge(k); if (z.ziel && z.R.length) m += z.ziel.u - this.bahn.laenge(z.R.at(-1)); }
    setz('p-ziel', `${z.linie} → ${steht ? z.hier(z.i + 1).name : h.name}`); setz('p-plan', steht ? `in ${h.name}` : `${weit(m)}, an ${uhrzeit(z.sollAn())}${this.minute > z.sollAn() + 1 ? ` (+${Math.round(this.minute - z.sollAn())})` : ''}`);
    const tuer = !steht && z.zielS !== undefined && z.v < 0.05 && z.zielS - z.s < 30, warten = !tuer && z.v < 0.05 && (steht || rest < 25) && !H.zwang; $('p-tuer').hidden = !tuer; $('p-spulen').hidden = !warten; if (H.spult && (!warten || z.fahrt && rest > 25)) { H.spult = false; this.tempoSetzen(1); if (z.fahrt) { ton.klang([880, 1175], 0.25, 0.12); this.melden('Abfahrt! Regler nach oben', 'abfahrt', 2600); } } $('p-spulen').setAttribute('aria-pressed', !!H.spult);
  },
  tuerenAuf() {
    const H = this.hand, z = H.z; if (z.zielS === undefined || z.v > 0.05) return; const rest = z.zielS - z.s, spaet = Math.max(0, this.minute - z.sollAn()), s = klemme(5 - H.fehler * 2 - (H.zuSchnell > 4 ? 1 : 0) - (rest > 20 ? 2 : rest > 8 ? 1 : 0) - (spaet > 5 ? 2 : spaet > 1.5 ? 1 : 0), 1, 5), lohn = Math.round(s * s * (12 + z.T.plaetze * 0.05)); z.ankommen(this.minute); this.geld += lohn; z.verdient += lohn; this.geldZeigen(); H.fehler = H.zuSchnell = 0; H.regler = 0; this.hebelZeigen(); ton.klang([1318, 1568], 0.3, 0.1);
    this.melden(`${'★'.repeat(s)}${'☆'.repeat(5 - s)} +${lohn} €${rest > 8 ? `, ${Math.round(rest)} m zu kurz` : ''}${spaet > 1.5 ? `, ${Math.round(spaet)} min zu spät` : ''}`, 'sterne' + this.minute, 4200); this.selbstGehalten?.(s, z);
  },
  /** Kamera im Führerstand, bei Dampfloks am Seitenfenster mit Blick am Kessel vorbei. */
  standSicht(dt) {
    const H = this.hand, z = H.z, k = this.kam, dampf = z.T.dampf; if (!this.leitung.zuege.includes(z)) return this.fahrtAbgeben(); if (z.umweg) z.aufWeg(z.umweg.s, A); else z.bei(z.s - (dampf ? z.T.stand ?? 7.2 : -0.35), A); if (z.umweg) { A[3] *= z.umweg.r(z.umweg.s); A[4] *= z.umweg.r(z.umweg.s); } else { const e = z.P.at(-1), ende = e.a + this.bahn.laenge(e.k) - 0.5, v = Math.min(ende, z.s + 26); z.bei(v, B); if (v > z.s + 8) { const dx = B[0] - A[0], dz = B[2] - A[2], l = Math.hypot(dx, dz) || 1; A[3] = dx / l; A[4] = dz / l; A[5] = (B[1] - A[1]) / l; } else A[5] = 0; }
    const w = Math.atan2(A[3], A[4]); let d = w - (H.w ?? w); d -= Math.round(d / 6.28319) * 6.28319; H.w = Math.abs(d) > 1 ? w : (H.w ?? w) + d * Math.min(1, dt * 5 || 1); H.ruhe += dt; if (H.ruhe > 2.5 && !H.haelt) { const f = Math.min(1, dt * 2); H.dreh += -H.dreh * f; H.neig += -H.neig * f; }
    const s = dampf ? 1.62 : 0, t = performance.now() / 1000, wackel = Math.min(1, z.v / 25) * 0.012, hoch = (z.T.augenhoehe ?? (dampf ? 2.7 : 2.55)) + Math.sin(t * 7.3) * wackel, r = H.w + H.dreh, n = -0.035 + H.neig + (A[5] ?? 0) * 0.5 - klemme(H.ruck ?? 0, -1, 1) * 0.006, P = this.auge.position; P.set(A[0] - Math.cos(w) * s, A[1] + hoch, A[2] + Math.sin(w) * s); this.auge.lookAt(P.x + Math.sin(r) * 10, P.y + n * 10, P.z + Math.cos(r) * 10);
    Object.assign(k, { x: P.x + Math.sin(H.w) * 18, z: P.z + Math.cos(H.w) * 18, y: A[1], weit: 34, neig: 0.16, dreh: H.w + Math.PI });
  },
  fuehrerstandTasten() {
    const h = $('p-hebel'), stelle = e => { const r = h.getBoundingClientRect(); this.reglerStellen(1 - (e.clientY - r.top) / r.height * 2); }; h.addEventListener('pointerdown', e => { h.setPointerCapture(e.pointerId); stelle(e); }); h.addEventListener('pointermove', e => { if (h.hasPointerCapture(e.pointerId)) stelle(e); });
    h.addEventListener('keydown', e => { const d = { ArrowUp: 1, ArrowDown: -1 }[e.key]; if (d) { e.preventDefault(); this.reglerStellen(this.hand.regler + d / STUFEN); } }); addEventListener('keydown', e => { if (!this.hand || e.target === h) return; const d = { ArrowUp: 1, w: 1, ArrowDown: -1, s: -1 }[e.key]; if (d) this.reglerStellen(this.hand.regler + d / STUFEN); });
    $('p-pfeife').onclick = () => ton.pfiff(this.hand.z.T.dampf ? 'dampf' : this.hand.z.T.strom && !this.hand.z.T.gueter ? 'strom' : 'diesel'); $('p-ende').onclick = () => { ton.klick(); this.fahrtAbgeben(); }; $('p-tuer').onclick = () => this.tuerenAuf(); $('p-spulen').onclick = () => { ton.klick(); const H = this.hand; H.spult = !H.spult; this.tempoSetzen(H.spult ? 20 : 1); };
    $('p-sicht').onclick = () => { ton.klick(); const H = this.hand; H.sicht = H.sicht === 'vorn' ? 'aussen' : 'vorn'; if (H.sicht === 'aussen') { const q = H.z.bei(H.z.s, []); Object.assign(this.kam, { weit: 80, neig: 0.3, dreh: Math.atan2(-q[3], -q[4]) + 0.5 }); this.folgt = H.z; this.folgeKurs = Math.atan2(q[3], q[4]); } else { this.folgt = null; H.w = undefined; } };
  },
};
