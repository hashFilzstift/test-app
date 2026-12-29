// Fahrplan eines Zugs: Haltezeiten, Regeln, Takt und Verspätung. Eine Spielminute dauert eine Sekunde.
import { WAGEN } from './zug.js';

export const TAG = 1440;
export const uhrzeit = m => { const t = ((Math.round(m) % TAG) + TAG) % TAG; return String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0'); };
export const REGELN = { sofort: 'Sofort', voll: 'Bis voll', leer: 'Bis leer' };
export const TAKTE = [0, 20, 30, 40, 60, 90, 120, 180];
export const dauer = m => m % 60 ? m + ' min' : m === 60 ? '1 h' : m / 60 + ' h';
const VORGABE = { r: 'sofort', h: 3, w: 0 };

export class Fahrplan {
  constructor(z) { this.z = z; }
  get jetzt() { return this.z.sp.minute ?? 0; }
  /** Regel eines Halts: r Abfahrtsregel, h Mindesthaltezeit, w zusätzliche Wartezeit bis zur Abfahrt. */
  regel(i) { return this.z.regeln[i] ?? VORGABE; }
  aendern(i, werte) { while (this.z.regeln.length < this.z.plan.length) this.z.regeln.push({ ...VORGABE }); Object.assign(this.z.regeln[i], werte); }
  /** So lange dauert das Umladen eines ganzen Zugs ungefähr. */
  get ladezeit() { return Math.ceil(this.z.wagen.reduce((a, w) => a + WAGEN[w.art].platz, 0) * 0.26) + 1; }
  haltezeit(i) { const r = this.regel(i); return Math.max(r.h, this.ladezeit) + r.w; }
  fahrzeit(a, b) {
    const l = this.z.sp.leitung.laenge(a, b), v = this.z.lok.tempo, k = this.z.lok.zug * (1 - this.z.wagen.length * 0.09);
    return l ? Math.ceil((l / v + v / (2 * k) + v / 4.4) * 1.12) + 1 : 0;
  }
  /** Zeiten des Umlaufs ab der ersten Abfahrt: an[], ab[], ganzer Umlauf und der auf den Takt gerundete. */
  umlauf() {
    const z = this.z, n = z.plan.length, key = [z.plan, z.takt, z.netz.stand, z.regeln.map(r => [r.h, r.w])].join('|');
    if (this.key === key) return this.u;
    const { an, ab, konflikt } = this.legen(z.takt), netto = n > 1 ? ab[n - 1] + this.fahrzeit(z.plan[n - 1], z.plan[0]) + this.haltezeit(0) : 0, U = z.takt ? Math.max(z.takt, Math.ceil(netto / z.takt) * z.takt) : netto;
    an[0] = -(U - netto) - this.haltezeit(0);
    if (this.u && this.u.U !== U) z.basis = null;
    this.key = key; return this.u = { an, ab, netto, U, zuege: z.takt ? U / z.takt : 1, konflikt };
  }
  /** Rechnet die Zeiten eines Takts aus. Auf eingleisiger Strecke warten Züge so lange, bis ihnen keiner mehr entgegenkommt. */
  legen(T) {
    const z = this.z, n = z.plan.length, an = [0], ab = [0], fahrten = []; let konflikt = false;
    const teile = (i, t) => { const a = z.plan[i], b = z.plan[(i + 1) % n], F = this.fahrzeit(a, b); return z.sp.leitung.abschnitte(a, b).map(q => ({ key: q.key, r: q.r, von: t + q.von * F, bis: t + q.bis * F })); };
    const stoesst = neu => neu.some(p => fahrten.some(q => { if (p.key !== q.key || p.r === q.r) return false; const d = (((q.von - p.von) % T) + T) % T; return d < p.bis - p.von + 2 || T - d < q.bis - q.von + 2; }));
    for (let i = 0; i < n; i++) {
      if (i) { an[i] = ab[i - 1] + this.fahrzeit(z.plan[i - 1], z.plan[i]); ab[i] = an[i] + this.haltezeit(i); }
      let neu = T && n > 1 ? teile(i, ab[i]) : []; if (!T || n < 2) continue;
      if (stoesst(neu)) { let k = 1; for (; k < T; k++) { neu = teile(i, ab[i] + k); if (!stoesst(neu)) break; } if (k < T && i) ab[i] += k; else konflikt = true; }
      fahrten.push(...neu);
    }
    return { an, ab, konflikt };
  }
  /** Kürzester Takt, der auf der Strecke und an den Halten funktioniert, oder 0. */
  passender(platz) { const n = this.z.plan.length; for (const T of TAKTE.slice(1)) { const { ab, konflikt } = this.legen(T); if (!konflikt && Math.ceil((ab[n - 1] + this.fahrzeit(this.z.plan[n - 1], this.z.plan[0]) + this.haltezeit(0)) / T) <= platz) return T; } return 0; }
  /** Legt fest, wann der Umlauf beginnt: im Takt, aber nie zur selben Zeit wie ein anderer Zug der Linie. */
  ausrichten() {
    const z = this.z, u = this.umlauf(); if (!z.takt || z.basis !== null || !u.U) return;
    const i = z.weg ? z.idx : Math.max(0, z.hier), fertig = this.jetzt + (z.weg ? z.rest() / z.lok.tempo * 1.2 + this.haltezeit(i) : 2), andere = z.sp.zuege.filter(q => q !== z && q.linie === z.linie && q.takt === z.takt && q.basis !== null);
    let b = Math.ceil((fertig - u.ab[i] - z.start) / z.takt) * z.takt + z.start;
    for (let k = 0; k < u.zuege && andere.some(q => (((q.basis - b) % u.U) + u.U) % u.U === 0); k++) b += z.takt;
    z.basis = b; z.runde = 0; z.spaet = 0;
  }
  soll(was, i, runde = this.z.runde) { const u = this.umlauf(); return this.z.basis + runde * u.U + u[was][i]; }
  /** Grund, warum der Zug noch steht, oder ''. */
  bleibt(h) {
    const z = this.z; if (z.plan.length < 2) return '';
    if (z.plan[z.hier] !== h.id) { z.hier = z.plan.indexOf(h.id); if (z.hier < 0) return ''; }
    const r = this.regel(z.hier);
    if ((z.standzeit ?? 0) < r.h) return `Halt in ${h.ort}`;
    if (r.r === 'voll' && z.nochPlatz(h)) return 'Wartet, bis der Zug voll ist';
    if (z.takt) { this.ausrichten(); const t = this.soll('ab', z.hier); if (this.jetzt < t) return `Abfahrt um ${uhrzeit(t)}`; }
    return '';
  }
  angekommen() {
    const z = this.z; if (!z.takt) return; this.ausrichten(); if (z.basis === null) return;
    if (z.hier === 0) z.runde++;
    z.spaet = Math.round(this.jetzt - this.soll('an', z.hier));
    const U = this.umlauf().U; if (z.spaet > U) { z.runde += Math.floor(z.spaet / U); z.spaet %= U; } // ganzer Umlauf verpasst: neu einreihen
  }
  abgefahren() { const z = this.z; if (z.takt && z.basis !== null && z.hier >= 0) z.spaet = Math.max(0, Math.round(this.jetzt - this.soll('ab', z.hier))); }
  /** Aktuelle Verspätung in Minuten. */
  get verspaetung() { const z = this.z; if (!z.takt || z.basis === null || !z.auto) return 0; const steht = !z.weg && !z.durch && z.hier >= 0; return Math.max(0, Math.round(steht ? this.jetzt - this.soll('ab', z.hier) : z.spaet)); }
  /** Nächste Halte an einem Bahnhof für die Tafel. */
  halte(b, zahl = 4) {
    const z = this.z, n = z.plan.length, l = []; if (!z.auto || n < 2 || !z.plan.includes(b)) return l;
    const steht = !z.weg && !z.durch && z.hier >= 0, spaet = this.verspaetung;
    if (!z.takt || z.basis === null) { // ohne Takt nur eine Schätzung für den nächsten Halt
      let t = this.jetzt + (z.weg && !z.zwischen ? z.rest() / z.lok.tempo * 1.1 : 0), i = steht ? z.hier : z.idx;
      for (let k = 0; k < n; k++) { const j = (i + k) % n; if (k) t += this.fahrzeit(z.plan[(j - 1 + n) % n], z.plan[j]); if (z.plan[j] === b) { l.push({ z, an: k || !steht ? t : null, ab: t + (k || !steht ? this.haltezeit(j) : 2), i: j, spaet: 0, etwa: true, da: steht && !k }); break; } t += this.haltezeit(j); }
      return l;
    }
    let i = steht ? z.hier : z.idx, r = z.runde + (!steht && z.idx === 0 ? 1 : 0);
    for (let k = 0; k < n * 6 && l.length < zahl; k++) { if (z.plan[i] === b) l.push({ z, an: this.soll('an', i, r), ab: this.soll('ab', i, r), i, spaet: k < n ? spaet : 0, da: steht && !k }); if (++i === n) { i = 0; r++; } }
    return l;
  }
  /** Nach Änderungen am Plan neu beginnen. */
  neu() {
    const z = this.z, n = z.plan.length, h = z.weg ? null : z.halt(); z.regeln.length = Math.min(z.regeln.length, n);
    z.basis = null; z.runde = 0; z.spaet = 0; z.hier = h ? z.plan.indexOf(h.id) : -1; z.standzeit = 0;
    if (!z.weg) z.idx = n ? (z.hier + 1) % n : 0; else { const i = z.plan.indexOf(z.ziel?.id); if (i >= 0) z.idx = i; else z.idx = 0; }
  }
}
