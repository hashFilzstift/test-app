// Linien und Takt: fasst Züge derselben Linie zusammen, verteilt ihre Abfahrten gleichmäßig und zeigt, wie viele Züge der Fahrplan noch braucht.
import { ton } from './ton.js';

const $ = id => document.getElementById(id), sauber = t => String(t).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`), euro = v => Math.round(v).toLocaleString('de-DE') + ' €', icon = n => `<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#i-${n}"/></svg>`;
const dauer = m => m < 60 ? Math.round(m) + ' min' : `${Math.floor(m / 60)} h${Math.round(m % 60) ? ` ${Math.round(m % 60)} min` : ''}`, zug = n => n + (n === 1 ? ' Zug' : ' Züge');
const takten = (m, t) => Math.ceil(m / t - 1e-6) * t, mod = (a, b) => ((a % b) + b) % b;
const gleich = (p, q) => p.linie === q.linie && p.halte.length === q.halte.length && (p.halte.every((h, i) => h === q.halte[i]) || p.halte.every((h, i) => h === q.halte[q.halte.length - 1 - i]));
const GEDULD = 240; // so viele Spielminuten wartet ein bestellter Zug auf ein freies Gleis

/** Teil der Zugleitung. Alle Züge einer Linie haben denselben Umlauf; er enthält so viele Plätze im Takt, wie Züge nötig sind. */
export const TaktLeitung = {
  /** Züge nach Linien: gleiche Nummer und gleiche Halte, egal an welchem Ende sie anfangen. */
  linien() { const L = []; for (const z of this.zuege) { const l = L.find(l => gleich(l[0], z)); if (l) l.push(z); else L.push([z]); } return L; },
  linieVon(z) { return this.zuege.filter(q => q !== z && gleich(q, z)); },
  /** Endbahnhof mit den meisten Gleisen: Dort stehen die Züge ihre übrige Zeit ab, und dort zählt der Takt. */
  haupt(z) { const n = h => this.bahn.steige(h, z.schmal).length, a = z.halte[0], b = z.halte.at(-1), d = n(a) - n(b); return d > 0 || !d && a.name < b.name ? a : b; },
  /** Abfahrt am Hauptbahnhof der Linie, als Minute im Umlauf */
  lage(z, H) { return z.basis + z.schub + (z.halte[0] === H ? 0 : z.ab[z.halte.length - 1]); },
  /** Umlauf und Wendezeiten einer Linie angleichen, danach doppelt besetzte Plätze auflösen. */
  linieOrdnen(l, mind = 0) {
    const Z = l.filter(z => z.ab && !z.fehlt); if (!Z.length) return; const t = l[0].takt, U = Math.max(mind, ...Z.map(z => takten(z.roh, t))), N = Math.round(U / t), H = this.haupt(l[0]), p = this.pause(Z[0], U, t, H); for (const z of Z) this.angleichen(z, U, H, p);
    const p0 = this.lage(Z[0], H), voll = new Array(N).fill(false), rest = []; for (const z of Z) { const d = mod(this.lage(z, H) - p0 + 5, U), k = Math.floor(d / t), v = d - k * t - 5; if (v <= 5 && !voll[k]) { voll[k] = true; if (Math.abs(v) > 0.25) this.schieben(z, -v); } else rest.push([d - 5, z]); }
    for (const [d, z] of rest.sort((p, q) => p[0] - q[0])) { const k0 = Math.ceil(d / t - 1e-6); for (let j = 0; j < N; j++) if (!voll[(k0 + j) % N]) { voll[(k0 + j) % N] = true; this.schieben(z, (k0 + j) * t - d); break; } }
  },
  linienOrdnen() { for (const l of this.linien()) this.linieOrdnen(l); },
  /** Wie viele Gleise hat das Ende i, auf denen ein Zug länger stehen kann, ohne andere aufzuhalten? */
  stellplaetze(z, i) { const E = new Set(); for (const k of z.haltewahl(i).keys()) if (!this.durch?.[k >> 1]) E.add(k >> 1); return E.size; },
  /** Abschnitte der Linie, auf denen Hin- und Rückfahrt dasselbe Gleis brauchen; dazwischen Halte mit nur einem Gleis. */
  engstellen(z) {
    if (z.engWege === z.wege) return z.eng; const B = this.bahn, n = z.halte.length, A = [], H = []; for (let i = 0; i < n - 1; i++) { const r = new Set((z.wege[2 * n - 3 - i] ?? []).slice(1, -1).map(k => k >> 1)); let m = 0; for (const k of (z.wege[i] ?? []).slice(1, -1)) if (r.has(k >> 1)) m += B.laenge(k); A.push(m > 250); if (i) H.push(new Set([...z.halteplatz(i).keys()].map(k => k >> 1)).size < 2); } z.engWege = z.wege; return z.eng = { A, H };
  },
  /** Minuten je Takt, in denen sich Gegenzüge im Weg wären, wenn der Zug am zweiten Ende m Minuten länger steht. */
  stau(z, t, m) {
    const { A, H } = this.engstellen(z), n = z.halte.length, ab = i => z.ab[i] - (i >= n - 1 ? z.luft - m : 0), an = i => z.an[i] - (i >= n ? z.luft - m : 0), U = (a, b, c, d) => { let s = 0; const k0 = Math.floor((a - d) / t); for (let k = k0; k <= k0 + Math.ceil((b - a + d - c) / t) + 2; k++) s += Math.max(0, Math.min(b, d + k * t) - Math.max(a, c + k * t)); return s; }; let s = 0;
    for (let i = 0; i < n - 1; i++) { const j = 2 * n - 3 - i; if (A[i]) s += U(ab(i) - 0.5, an(i + 1) + 0.5, ab(j), an(j + 1)); if (i && H[i - 1] && (A[i] || A[i - 1])) s += U(an(i), ab(i), an(j + 1), ab(j + 1)); } return s;
  },
  /** Verteilt die übrige Zeit auf beide Enden: Gegenzüge sollen sich treffen, wo es zwei Gleise gibt, und lange Pausen gehören dorthin, wo niemand durchfährt. Liefert die Pause am Ende gegenüber von H. */
  pause(z, U, t, H) {
    const frei = Math.max(0, U - z.roh), vorn = z.halte[0] === H, n = z.halte.length, w = i => [1, 0.5, 0.15][this.stellplaetze(z, i)] ?? 0, a = w(0), b = w(n - 1), preis = m => this.stau(z, t, m) + 0.3 * (m * b + (frei - m) * a) + 0.002 * (vorn ? m : frei - m), jetzt = Math.min(frei, z.luft); let best = jetzt, p = preis(jetzt) - (z.fest ? 3 : 0); for (let m = 0; m <= frei; m++) { const q = preis(m); if (q < p - 1e-6) { p = q; best = m; } } z.fest = true; return vorn ? best : frei - best;
  },
  angleichen(z, U, H, p) { const luft = Math.max(0, z.halte[0] === H ? Math.min(p, U - z.roh) : U - z.roh - p); if (z.umlauf !== U) { z.basis += z.runde * ((z.umlauf ?? U) - U); z.umlauf = U; } if (z.luft !== luft) { const d = luft - z.luft, n = z.halte.length; z.luft = luft; if (z.i >= n || z.i === n - 1 && !z.fahrt && z.abMin <= this.sp.minute) z.basis -= d; z.pausen(d); if (z.i === n - 1 && !z.fahrt) z.abMin = Math.max(z.abMin, z.soll()); } },
  /** Verschiebt den Fahrplan eines Zuges, sobald er an einem Ende steht. */
  schieben(z, d) { z.schub += d; if (!z.fahrt && z.wendet(z.i)) z.schubNehmen(); },
  /** Nächste freie Abfahrt für einen zusätzlichen Zug; z ist schon geplant, steht aber noch nicht in der Liste. */
  platz(z, min) {
    const M = this.linieVon(z).filter(q => q.ab && !q.fehlt), t = z.takt, frueh = min + 1.5; if (!M.length) return takten(frueh, Math.min(t, 30)); const U = Math.max(takten(z.roh, t), ...M.map(q => takten(q.roh, t))), N = Math.round(U / t), H = this.haupt(z); this.angleichen(z, U, H, this.pause(M[0], U, t, H));
    const p0 = this.lage(M[0], H), ab = z.halte[0] === H ? 0 : z.ab[z.halte.length - 1], voll = new Set(M.map(q => mod(Math.round((this.lage(q, H) - p0) / t), N))); let best = Infinity; for (let k = 0; k < N; k++) if (!voll.has(k)) best = Math.min(best, frueh + mod(p0 + k * t - ab - frueh, U)); return best < Infinity ? best : frueh + mod(p0 + t / 2 - ab - frueh, t);
  },
  taktSetzen(l, t) { for (const z of l) z.takt = t; this.linieOrdnen(l); this.nr++; },
  /** Kommen sich die Züge in diesem Takt auf eingleisiger Strecke zwangsläufig in die Quere? */
  eng(z, t) { if (!z) return false; const M = z.engTakt?.wege === z.wege ? z.engTakt : z.engTakt = { wege: z.wege }; if (M[t] === undefined) { const frei = Math.max(0, takten(z.roh, t) - z.roh); let s = Infinity; for (let m = 0; m <= frei; m++) s = Math.min(s, this.stau(z, t, m)); M[t] = s; } return M[t] > 8; },
  /** Was eine Linie braucht und was sie hat. */
  bedarf(l) {
    const Z = l.filter(z => z.ab && !z.fehlt), t = l[0].takt, roh = Math.max(0, ...Z.map(z => z.roh)), U = Z[0]?.umlauf ?? t, H = this.haupt(l[0]), p = Z.filter(z => !z.steht).map(z => mod(this.lage(z, H), U)).sort((a, b) => a - b), d = p.map((v, i) => Math.round(i ? v - p[i - 1] : v - p.at(-1) + U)).filter(v => v > 1);
    return { Z, roh, umlauf: U, soll: Math.max(1, Math.round(U / t)), H, von: Math.min(...d), bis: Math.max(...d), fuer: q => Math.max(1, Math.round(takten(roh, q) / q)), eng: q => this.eng(Z[0], q) };
  },
};

/** Teil des Spiels: Übersicht aller Linien, Züge nachkaufen, Takt ändern. */
export const Taktmenue = {
  taktSchluessel(l) { return l[0].linie + '|' + [l[0].halte[0].name, l[0].halte.at(-1).name].sort().join('|') + '|' + l[0].halte.length; },
  taktListe() {
    return this.leitung.linien().map(l => { const k = this.taktSchluessel(l), b = this.leitung.bedarf(l), z = l.at(-1), best = this.bestellt.filter(q => q.key === k).length; return { l, k, z, b, best, fehlt: b.Z.length ? Math.max(0, b.soll - l.length - best) : 0, preis: z.T.preis }; }).sort((p, q) => p.z.linie.localeCompare(q.z.linie, 'de', { numeric: true }) || p.k.localeCompare(q.k, 'de'));
  },
  taktFehlt() { return this.taktListe().reduce((s, q) => s + q.fehlt, 0); },
  taktSatz(q) {
    const { b, l, best, z } = q; if (!b.Z.length) return z.akkuFehler ?? `Kein Weg von ${z.fehlt?.[0].name} nach ${z.fehlt?.[1].name}.`; const steht = l.filter(z => z.steht).length, mehr = l.length + best - b.soll;
    return `${l[0].takt}-Minuten-Takt: ${zug(b.soll)} nötig, ${l.length} ${l.length > 1 ? 'fahren' : 'fährt'}.` + (best ? ` ${best} bestellt, ${best > 1 ? 'kommen' : 'kommt'} zur passenden Abfahrt.` : '') + (steht ? ` ${steht} angehalten.` : '') + (mehr > 0 ? ` ${zug(mehr)} mehr als nötig.` : '') + (b.eng(l[0].takt) ? ' Eingleisig: Hier warten Züge aufeinander.' : '') + (b.bis > 0 && (q.fehlt || best || steht) ? ` Zurzeit kommt alle ${b.von === b.bis ? dauer(b.bis) : `${dauer(b.von)} bis ${dauer(b.bis)}`} einer.` : '');
  },
  taktPunkte(q) { const n = Math.max(q.b.soll, q.l.length + q.best); return `<div class="punkte" aria-hidden="true">${Array.from({ length: n }, (_, i) => `<i class="${i < q.l.length ? 'da' : i < q.l.length + q.best ? 'kommt' : ''}"></i>`).join('')}</div>`; },
  taktKnoepfe(q) { const k = (n, t) => `<button data-t="taktDazu" data-w="${sauber(q.k)}#${n}" ${this.geld < n * q.preis ? 'disabled' : ''}>${t}, ${euro(n * q.preis)}</button>`; return q.fehlt ? `<div class="reihe">${k(1, '1 Zug dazu')}${q.fehlt > 1 ? k(q.fehlt, `Alle ${q.fehlt} dazu`) : ''}</div>` : ''; },
  taktZeichen() { return this.taktListe().map(q => [q.k, q.l.length, q.best, q.fehlt, q.b.von, q.b.bis, this.geld >= q.preis, this.geld >= q.preis * q.fehlt, q.l.map(z => z.steht ? 1 : 0).join('')].join()).join(';'); },
  zeigeTakt() {
    const L = this.taktListe(), war = this.blatt === 'takt' ? $('blatt').scrollTop : 0, offen = L.filter(q => q.fehlt || q.best || !q.b.Z.length), voll = L.filter(q => !offen.includes(q)), n = L.reduce((s, q) => s + q.fehlt, 0), preis = L.reduce((s, q) => s + q.fehlt * q.preis, 0);
    const karte = q => `<div class="linie"><button data-t="linie" data-w="${sauber(q.k)}"><i style="background:${q.z.farbe}"></i><span><b>${sauber(q.z.linie)}</b><small>${sauber(q.b.H.name)} – ${sauber((q.l[0].halte[0] === q.b.H ? q.l[0].halte.at(-1) : q.l[0].halte[0]).name)}</small></span>${icon('pfeil')}</button>${this.taktPunkte(q)}<p>${sauber(this.taktSatz(q))}</p>${this.taktKnoepfe(q)}</div>`;
    this.zeigen('takt', this.kopfzeile('Linien und Takt', !L.length ? 'Noch keine Linie in Betrieb' : n ? `Es ${n > 1 ? 'fehlen' : 'fehlt'} ${zug(n)}, du hast ${euro(this.geld)}` : offen.length ? 'Bestellte Züge sind unterwegs' : 'Alle Linien fahren im vollen Takt') + (L.filter(q => q.fehlt).length > 1 ? `<div class="reihe"><button class="gross" data-t="taktAlle" ${this.geld < preis ? 'disabled' : ''}>Alle ${n} Züge kaufen, ${euro(preis)}</button></div>` : '') + (offen.length ? `<h3>Brauchen noch Züge</h3>${offen.map(karte).join('')}` : '') + (voll.length ? `<h3>Takt ist voll</h3>${voll.map(karte).join('')}` : '') + (L.length ? '' : '<p class="hin">Kaufe zuerst unter „Züge“ eine Strecke mit Zug. Danach siehst du hier, wie viele Züge der Takt braucht.</p>') + '<div class="reihe"><button data-t="zuege">Zurück zu den Zügen</button></div>'); if (war) $('blatt').scrollTop = war; this.taktBild = this.taktZeichen();
  },
  zeigeLinie(k) {
    const q = this.taktListe().find(q => q.k === k); if (!q) return this.zeigeTakt(); const war = this.blatt === 'linie' ? $('blatt').scrollTop : 0, t = q.l[0].takt, T = [...new Set([30, 60, 120, t])].sort((a, b) => a - b); this.taktLinie = k; this.markiert = null;
    this.zeigen('linie', this.kopfzeile(q.z.linie, `${q.b.H.name} – ${(q.l[0].halte[0] === q.b.H ? q.l[0].halte.at(-1) : q.l[0].halte[0]).name}`) + `${this.taktPunkte(q)}<p class="hin">${sauber(this.taktSatz(q))}${q.b.Z.length ? ` Hin und zurück mit Wenden: ${dauer(q.b.roh)}.` : ''}</p>${this.taktKnoepfe(q)}${q.b.Z.length ? `<h3>Takt, und so viele Züge braucht er</h3><div class="wahl ${T.length > 3 ? 'vier' : 'drei'}">${T.map(v => `<button data-t="taktWahl" data-w="${v}" aria-pressed="${v === t}"><b>${v} min</b><span>${zug(q.b.fuer(v))}${q.b.eng(v) ? ', eng' : ''}</span></button>`).join('')}</div>${T.some(v => q.b.eng(v)) ? '<p class="hin">„Eng“ heißt: Auf eingleisigen Abschnitten müssen Züge aufeinander warten und werden unpünktlich. Ein zweites Gleis hilft.</p>' : ''}` : ''}<h3>Züge dieser Linie</h3><div class="zugliste">${q.l.map(z => `<button data-t="zug" data-w="${z.id}"><i style="background:${z.farbe}"></i><span><b>${sauber(z.name)}</b><small id="zs-${z.id}"></small></span></button>`).join('')}</div><div class="reihe"><button data-t="taktAnders">Anderen Zugtyp dazu</button><button data-t="takt">Alle Linien</button></div>`); if (war) $('blatt').scrollTop = war; this.zuegeStand(); this.taktBild = this.taktZeichen();
  },
  /** Hält die offene Übersicht aktuell, ohne sie unter dem Finger ständig neu zu bauen. */
  taktStand() { if (this.blatt === 'linie') this.zuegeStand(); if (this.taktZeichen() === this.taktBild) return; if (this.blatt === 'takt') this.zeigeTakt(); else this.zeigeLinie(this.taktLinie); },
  taktKaufen(q, n) { const l = this.zugKaufen(q.z.typ, q.l[0].halte, q.l[0].takt, n, q.z.linie, true); return [l.length, l.bestellt]; },
  taktMelden(da, best) { if (da + best) this.melden([da ? `${zug(da)} ${da > 1 ? 'stehen' : 'steht'} bereit` : '', best ? `${best} ${da ? 'weitere ' : ''}bestellt` : ''].filter(Boolean).join(', '), 'takt', 3600); },
  taktTaste(t, w) {
    const finde = k => this.taktListe().find(q => q.k === k), neu = () => this.blatt === 'linie' ? this.zeigeLinie(this.taktLinie) : this.zeigeTakt();
    ({
      takt: () => this.zeigeTakt(), linie: () => this.zeigeLinie(w), taktWahl: () => { const q = finde(this.taktLinie); if (q) { this.leitung.taktSetzen(q.l, +w); for (const b of this.bestellt) if (b.key === q.k) b.takt = +w; this.sichern(); } neu(); },
      taktDazu: () => { const i = w.lastIndexOf('#'), q = finde(w.slice(0, i)); if (q) this.taktMelden(...this.taktKaufen(q, Math.min(q.fehlt, +w.slice(i + 1)))); neu(); },
      taktAlle: () => { let a = 0, b = 0; for (const q of this.taktListe()) if (q.fehlt) { const [d, e] = this.taktKaufen(q, q.fehlt); a += d; b += e; } this.taktMelden(a, b); neu(); },
      taktAnders: () => { const q = finde(this.taktLinie); if (!q) return; const h = q.l[0].halte, typ = q.z.typ; this.zeigeZugNeu({ typ, von: h[0], nach: h.at(-1), takt: q.l[0].takt, zahl: 1, linie: q.z.linie, key: h[0].id + '-' + h.at(-1).id + '-' + typ, wahl: new Set(h.map(n => n.id)) }); },
    })[t]?.();
  },

  // ---------- Bestellte Züge ----------
  bestellen(typ, halte, takt, linie) { const q = { typ, halte, takt, linie: linie ?? this.typen[typ].kurz, bis: this.minute + GEDULD }; q.key = this.taktSchluessel([q]); this.bestellt.push(q); },
  /** Stellt bestellte Züge auf, sobald an einem Ende der Linie ein Gleis frei ist; höchstens ein Versuch je Aufruf. */
  bestelltPruefen() {
    const q = this.bestellt.shift(); if (!q) return; const r = this.zugStellen(q.typ, q.halte, q.takt, q.linie); if (r.z) { this.melden(`${r.z.name} ist da und fährt in ${r.z.halte[0].name} los`, 'takt', 3200); ton.klick(); return this.sichern(); }
    if (r.spaeter) q.bis = this.minute + GEDULD; if (this.minute < q.bis && r.voll) return this.bestellt.push(q); this.geld += this.typen[q.typ].preis; this.geldZeigen(); this.melden(`${q.linie}: Zug erstattet. ${r.fehler}`, 'erstattet', 5200); this.sichern();
  },
  /** Kauft an dem Ende, an dem der Zug früher in den Takt passt; ist dort kein Platz, am anderen. */
  zugStellen(typ, halte, takt, linie) {
    const L = this.leitung, R = [...halte].reverse(), W = [halte, R].map(h => { const k = [typ, linie, takt, this.bahn.nr, ...h.map(n => n.id)].join('|'), C = this.entwuerfe ??= new Map(); let e = C.get(k); if (!e) { if (C.size > 40) C.clear(); C.set(k, e = this.entwurf(typ, h, takt, linie)); } if (e.fehler) return [h, Infinity]; const m = L.platz(e, this.minute); return [h, m, m - this.minute > 45 && L.stellplaetze(e, 0) < 3]; }).sort((a, b) => a[1] - b[1]); let r = null; for (const [h, m, spaeter] of W) { if (m === Infinity && r) continue; if (spaeter) { r ??= { voll: true, spaeter, fehler: `${h[0].name} hat zu wenig Gleise` }; continue; } // würde dort lange im Weg stehen: kommt erst kurz vor der Abfahrt
      const q = L.neu(typ, h, takt, this.minute, undefined, linie); if (q.z) return q; r = r?.voll ? r : q; } return r;
  },
  /** Letzte Rettung: Kommt ein Zug zweieinhalb Stunden nicht vom Fleck, ist die Strecke überfüllt. Der jüngste fährt ins Depot und kommt wieder, sobald Platz ist. */
  stauLoesen() {
    if (this.stoer || this.hand) return; const L = this.leitung.zuege.filter(z => this.minute - (z.still ?? this.minute) > 150); if (!L.length || this.minute < (this.stauUm ?? 0)) return; this.stauUm = this.minute + 30; const z = L.sort((a, b) => b.id - a.id)[0]; if (this.folgt === z) this.flugEnde(); if (this.markiert === z) this.schliessen();
    this.leitung.weg(z); this.leitung.linienOrdnen(); this.bestellen(z.typ, z.halte, z.takt, z.linie); this.melden(`${z.name} fährt ins Depot: Die Strecke ist überfüllt. Er kommt wieder, sobald Platz ist.`, 'stau', 6000); this.sichern();
  },
  bestelltSichern() { return this.bestellt.map(({ key, ...q }) => ({ ...q, halte: q.halte.map(h => h.name) })); },
  bestelltLaden(d, N) { this.bestellt = []; this.bestelltUm = this.stauUm = 0; for (const q of d ?? []) { const halte = q.halte.map(n => N.get(n)); if (this.typen[q.typ] && halte.every(Boolean)) { const b = { ...q, halte }; b.key = this.taktSchluessel([b]); this.bestellt.push(b); } } },
};
