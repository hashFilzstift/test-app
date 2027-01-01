// Störungen: Baum im Gleis, Signalausfall oder Zugschaden. Züge warten davor, du schickst Hilfe oder leitest um.
import * as THREE from 'three';
import { Form } from './form.js';
import { stoff } from './stoffe.js';
import { ton } from './ton.js';
import { U } from './ursprung.js';

const ID = -7, A = [], sauber = t => String(t).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`), euro = v => Math.round(v).toLocaleString('de-DE') + ' €', uhrzeit = m => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(Math.floor(m % 60)).padStart(2, '0')}`;
const ARTEN = { baum: { name: 'Baum im Gleis', hilfe: 'Räumtrupp schicken', preis: 2500, rest: 6, dauer: [45, 90] }, signal: { name: 'Signal ausgefallen', hilfe: 'Techniker schicken', preis: 1800, rest: 5, dauer: [30, 70] }, zug: { name: 'Schaden am Zug', hilfe: 'Werkstattwagen schicken', preis: 1500, rest: 3, dauer: [12, 30] } };
function baum() { const f = new Form('rinde'); f.rohr(0, 0.35, 0, 0.17, 7.5, '#7a6a56', 'z', 0.08, 8); for (let i = 0; i < 9; i++) { const z = 0.5 + i * 0.38, s = i % 2 ? 1 : -1; f.koerper(new THREE.CylinderGeometry(0.02, 0.05, 1.7 - i * 0.08, 5), s * 0.5, 0.75, z, '#6a5a48', 0.5, 0, s * -1.1); } f.mit('gras'); for (let i = 0; i < 12; i++) f.koerper(new THREE.IcosahedronGeometry(0.55 + (i % 3) * 0.14, 1), Math.sin(i * 2.4) * 0.75, 0.55 + (i % 4) * 0.2, 1.1 + i * 0.22, i % 2 ? '#3f6a2a' : '#56803a'); return f.geometrie(); }
function tafel() { const f = new Form('stahl'); f.rohr(0, 0.9, 0, 0.04, 1.9, '#8f9496', 'y', 0.04, 8).mit('lack').box(0, 1.5, 0.03, 0.62, 0.42, 0.03, '#d5261c').box(0, 1.66, 0.05, 0.62, 0.1, 0.01, '#f1ede2').mit('licht').rohr(0, 2.02, 0, 0.09, 0.16, '#ffb22e', 'y', 0.09, 10); return f.geometrie(); }

export const Stoerung = {
  stoerungNeu() { this.stoer = null; this.stoerNaechste = null; },
  stoerungSichern() { const s = this.stoer; return { an: this.stoerAn !== false, naechste: this.stoerNaechste, s: s && { ...s, hilfe: !!s.hilfe } }; },
  stoerungLaden(d, passt) { this.stoerAn = d?.an !== false; this.stoerNaechste = d?.naechste ?? null; this.stoer = d?.s && (passt || d.s.art === 'zug') && (d.s.art !== 'zug' || this.leitung.zug(d.s.zug)) ? d.s : null; },
  /** Einmal je Sekunde: auslösen, sperren, beenden. */
  stoerungTick() {
    const s = this.stoer, L = this.leitung, B = this.bahn; if (s) { if (this.minute >= s.bis) return this.stoerungEnde(); if (s.art === 'zug') { const z = L.zug(s.zug); if (!z) return this.stoerungEnde(true); z.defekt = true; } else this.sperren(s); if (this.blatt === 'stoerung') { const e = document.getElementById('st-bis'); if (e) e.textContent = uhrzeit(s.bis); } return; }
    if (this.stoerAn === false || L.zuege.length < 2 || this.hand) return; this.stoerNaechste ??= this.minute + 240 + Math.random() * 300; if (this.minute < this.stoerNaechste) return; this.stoerNaechste = this.minute + 420 + Math.random() * 780; this.stoerungAusloesen();
  },
  stoerungAusloesen(wunsch) {
    const L = this.leitung, B = this.bahn, art = wunsch ?? (Math.random() < 0.3 ? 'zug' : Math.random() < 0.55 ? 'baum' : 'signal'), D = ARTEN[art], dauer = D.dauer[0] + Math.random() * (D.dauer[1] - D.dauer[0]); let s = { art, von: this.minute, bis: this.minute + dauer };
    if (art === 'zug') { const Z = L.zuege.filter(z => z.fahrt && !z.T.gueter && !z.hand); if (!Z.length) return false; const z = Z[Math.floor(Math.random() * Z.length)]; s.zug = z.id; s.text = z.name; const p = z.mitte([]); s.x = p[0]; s.y = p[1]; s.z = p[2]; }
    else { // ein Gleisstück der freien Strecke, das gerade niemand braucht
      const K = new Set(); for (const z of L.zuege) for (const k of z.keys ?? []) K.add(k >> 1); const l = [...K].filter(e => { const g = B.G.kanten[e]; if (g.kl > 1 || g.tunnel || g.laenge < 250 || B.an[e] < 2 || B.zuH[e] >= 0) return false; for (let i = B.teil0[e]; i < B.teil0[e + 1]; i++) if (B.wer[i]) return false; return true; }); if (!l.length) return false; const e = l[Math.floor(Math.random() * l.length)]; B.ort(e, B.G.kanten[e].laenge * (0.35 + Math.random() * 0.3), A); const k = this.strecken.kanten[B.zuK[e]], E = k && this.strecken.enden(k); Object.assign(s, { e, x: A[0], y: A[1], z: A[2], w: Math.atan2(A[3], A[4]), text: E?.[0] && E[1] ? `${E[0].name} – ${E[1].name}` : 'freie Strecke' }); this.sperren(s); }
    this.stoer = s; this.leitung.nr++; ton.warnung(); this.melden(`${D.name}: ${s.text}`, 'stoer', 5200); this.stoerBild(); return true;
  },
  sperren(s) { const B = this.bahn; let neu = false; for (let i = B.teil0[s.e]; i < B.teil0[s.e + 1]; i++) if (!B.wer[i]) { B.wer[i] = ID; neu = true; } return neu; },
  stoerungEnde(still) {
    const s = this.stoer, B = this.bahn; this.stoer = null; B.meiden = null; if (s?.art === 'zug') { const z = this.leitung.zug(s.zug); if (z) z.defekt = false; } for (let i = 0; i < B.wer.length; i++) if (B.wer[i] === ID) B.wer[i] = 0; this.leitung.nr++; if (!still) this.melden(`${s.text}: wieder frei`, 'frei', 3600); this.stoerBild(); if (this.blatt === 'stoerung') this.schliessen(); this.sichern();
  },
  /** Gibt es für betroffene Züge einen Weg ohne das gesperrte Gleis? Liefert die Züge mit ihrem Umweg in Metern. */
  umwege(s) {
    const B = this.bahn, l = []; for (const z of this.leitung.zuege) { if (!z.keys || ![...z.keys].some(k => k >> 1 === s.e)) continue; const alt = B.meiden; let plus = 0, ok = true; for (let i = 0; i < z.n && ok; i++) { const a = z.halteplatz(i), b = z.halteplatz(i + 1), st = [...a].flatMap(([k, q]) => [{ k, d: B.laenge(k) - q.u, mal: 0 }, { k: k ^ 1, d: Math.max(0, q.u - z.lang), mal: 3000 }]); B.meiden = null; const w = z.suchen(st, b, z.hier(i + 1), false); if (!w?.weg.some(k => k >> 1 === s.e)) continue; B.meiden = s.e; const u = z.suchen(st, b, z.hier(i + 1), false); if (!u) ok = false; else plus = Math.max(plus, u.kosten - w.kosten); } B.meiden = alt; l.push([z, ok ? plus : null]); } return l;
  },
  umleiten() { const s = this.stoer, B = this.bahn; if (!s || s.art === 'zug') return; B.meiden = s.e; for (const z of this.leitung.zuege) if (z.R.some(k => k >> 1 === s.e) || z.ziel && z.ziel.k >> 1 === s.e) { z.R = []; z.ziel = null; z.zielS = undefined; } this.leitung.nr++; this.melden('Züge werden umgeleitet, wo es ein freies Gleis gibt', 'umleitung', 3600); this.zeigeStoerung(); },
  hilfeSchicken() { const s = this.stoer, D = s && ARTEN[s.art]; if (!s || s.hilfe || this.geld < D.preis) return; this.geld -= D.preis; this.geldZeigen(); s.hilfe = true; s.bis = Math.min(s.bis, this.minute + D.rest); ton.bauen(); this.zeigeStoerung(); this.sichern(); },
  zeigeStoerung() {
    const s = this.stoer; if (!s) return this.schliessen(); const D = ARTEN[s.art], l = s.art === 'zug' ? [] : this.umwege(s), frei = l.filter(([, m]) => m !== null);
    this.markiert = null; this.zeigen('stoerung', this.kopfzeile(D.name, s.text) + `<p class="stand">Voraussichtlich frei um <span id="st-bis">${uhrzeit(s.bis)}</span>${s.hilfe ? ', Hilfe ist unterwegs' : ''}</p>${s.art === 'zug' ? '<p class="hin">Der Zug bleibt stehen, bis der Schaden behoben ist.</p>' : `<p class="hin">${l.length ? `Betroffen: ${l.map(([z, m]) => sauber(z.name) + (m === null ? '' : ` (Umleitung ${(m / 1000).toFixed(1).replace('.', ',')} km)`)).join(', ')}.` : 'Gerade ist kein Zug betroffen.'} ${frei.length ? '' : 'Eine Umleitung auf eigenen Gleisen gibt es hier nicht.'}</p>`}<div class="reihe"><button class="gross" data-t="hilfe" ${s.hilfe || this.geld < D.preis ? 'disabled' : ''}>${D.hilfe}, ${euro(D.preis)}</button></div><div class="reihe">${frei.length ? `<button data-t="umleiten" ${this.bahn.meiden === s.e ? 'disabled' : ''}>${this.bahn.meiden === s.e ? 'Wird umgeleitet' : 'Umleiten'}</button>` : ''}<button data-t="stoerOrt">Hinsehen</button></div>`);
  },
  stoerBild() {
    const s = this.stoer; document.getElementById('stoer').hidden = !s; if (s) document.getElementById('stoer').lastChild.textContent = ARTEN[s.art].name; this.stoerNetze ??= [baum(), tafel()].map(g => { const m = new THREE.Mesh(g, stoff); m.castShadow = true; m.matrixAutoUpdate = false; m.visible = false; m.frustumCulled = false; this.szene.add(m); return m; });
    const [b, t] = this.stoerNetze; b.visible = s?.art === 'baum'; t.visible = s?.art === 'signal'; if (s && s.art !== 'zug') { const m = s.art === 'baum' ? b : t, v = s.art === 'baum' ? -2.6 : 2.4, c = Math.cos(s.w), q = Math.sin(s.w); m.matrix.makeRotationY(s.w + Math.PI / 2 * (s.art === 'baum' ? 1 : 0)).setPosition(s.x - c * v * 1 - U.x, s.y - (s.art === 'baum' ? 0.05 : 0.5), s.z + q * v - U.z); m.updateMatrixWorld(true); }
  },
};
