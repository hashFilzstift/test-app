// Spielablauf, Kamera, Eingabe und Anzeige.
import * as THREE from 'three';
import { Form, klemme, misch } from './form.js';
import { Welt, GUETER, BETRIEBE } from './welt.js';
import { Netz } from './gleis.js';
import { Zug, LOKS, WAGEN } from './zug.js';
import { ton } from './ton.js';

const $ = id => document.getElementById(id);
const euro = v => Math.round(v).toLocaleString('de-DE') + ' €';
const SCHLUESSEL = 'schmalspurtal1';
const nativ = window.webkit?.messageHandlers?.spiel;
const melde = m => { try { nativ?.postMessage(m); } catch { /* läuft nicht in der App */ } };
const icon = n => `<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#i-${n}"/></svg>`;

const AUFTRAEGE = [
  { text: 'Verbinde den Forst mit dem Sägewerk', geld: 4000, stand: s => s.netz.verbunden(s.welt.betriebe[0], s.welt.betriebe[1]) ? 1 : 0, ziel: 1 },
  { text: 'Kaufe einen Zug mit Rungenwagen', geld: 1500, stand: s => s.zuege.some(z => z.wagen.some(w => w.art === 'rungen')) ? 1 : 0, ziel: 1 },
  { text: 'Bring Holz ins Sägewerk', geld: 5000, stand: s => s.stat.holz, ziel: 40 },
  { text: 'Lass einen Zug nach Fahrplan fahren', geld: 2000, stand: s => s.zuege.some(z => z.auto && z.plan.length > 1) ? 1 : 0, ziel: 1 },
  { text: 'Bring Bretter in ein Dorf', geld: 8000, stand: s => s.stat.bretter, ziel: 40 },
  { text: 'Befördere Fahrgäste zwischen den Dörfern', geld: 10000, stand: s => s.stat.personen, ziel: 100 },
  { text: 'Liefere Stein in ein Dorf', geld: 10000, stand: s => s.stat.stein, ziel: 80 },
  { text: 'Liefere Kohle in ein Dorf', geld: 12000, stand: s => s.stat.kohle, ziel: 100 },
  { text: 'Verdiene insgesamt 150.000 €', geld: 25000, stand: s => Math.round(s.stat.umsatz), ziel: 150000 },
];

class Spiel {
  constructor() {
    this.renderer = new THREE.WebGLRenderer({ canvas: $('bild'), antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.szene = new THREE.Scene();
    this.szene.background = new THREE.Color('#b9dcee');
    this.szene.fog = new THREE.Fog('#b9dcee', 260, 900);
    this.auge = new THREE.PerspectiveCamera(46, 1, 0.5, 2200);
    this.szene.add(new THREE.HemisphereLight('#dcefff', '#7d8a55', 1.7));
    this.sonne = new THREE.DirectionalLight('#fff1d2', 2.7);
    this.sonne.castShadow = true;
    this.sonne.shadow.mapSize.set(2048, 2048);
    this.sonne.shadow.bias = -0.0006; this.sonne.shadow.normalBias = 0.25;
    this.szene.add(this.sonne, this.sonne.target);
    this.wolkenBauen(); this.rauchBauen();
    this.kam = { x: 0, z: 0, y: 6, weit: 150, dreh: 0.6, neig: 0.72, art: 'frei', off: 0 };
    this.laeuft = false; this.zeit = 1; this.modus = 'schau'; this.blatt = null;
    this.meldungen = new Map();
    this.weichenKn = []; this.enden = [];
    this.neueWelt((Math.random() * 1e9) | 0);
    this.eingabe(); this.knoepfe();
    addEventListener('resize', () => this.groesse()); this.groesse();
    let vor = performance.now();
    const lauf = t => { const dt = Math.min(0.05, (t - vor) / 1000); vor = t; this.bild(dt); requestAnimationFrame(lauf); };
    requestAnimationFrame(lauf);
    setInterval(() => this.sichern(), 8000);
    addEventListener('pagehide', () => this.sichern());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.sichern(); });
    $('weiter').hidden = !this.gespeichert();
  }

  // ---------- Spielstand ----------
  neueWelt(seed) {
    this.zuege?.forEach(z => z.weg_());
    for (const g of [this.welt?.gruppe, this.netz?.gruppe]) if (g) { this.szene.remove(g); g.traverse(o => o.geometry?.dispose()); }
    this.welt = new Welt(seed, this.szene);
    this.netz = new Netz(this.welt, this.szene);
    for (const b of this.welt.betriebe) { this.netz.bahnhof(b); for (const g of Object.keys(BETRIEBE[b.art].gibt)) b.lager[g] = 20; }
    this.welt.anpassen(this.netz.kanten.values(), { x0: -300, x1: 300, z0: -300, z1: 300 });
    Object.assign(this, { zuege: [], zugNr: 1, geld: 45000, frei: false, auftrag: 0, stat: { holz: 0, bretter: 0, personen: 0, stein: 0, kohle: 0, umsatz: 0 }, bau: null, weg: null });
    this.schilder();
    const a = this.welt.betriebe[0], b = this.welt.betriebe[1];
    Object.assign(this.kam, { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, art: 'frei', weit: 190, neig: 0.4, dreh: Math.atan2(b.x - a.x, b.z - a.z) + 0.35 });
  }
  gespeichert() {
    try { return JSON.parse(window.GESPEICHERT || localStorage.getItem(SCHLUESSEL) || 'null'); } catch { return null; }
  }
  sichern() {
    if (!this.laeuft) return;
    const { x, z, weit, dreh, neig } = this.kam;
    const d = JSON.stringify({ v: 1, seed: this.welt.seed, frei: this.frei, geld: this.geld, auftrag: this.auftrag, stat: this.stat, zugNr: this.zugNr, lager: this.welt.betriebe.map(b => b.lager), netz: this.netz.sichern(), zuege: this.zuege.map(z => z.sichern()), kam: { x, z, weit, dreh, neig } });
    window.GESPEICHERT = nativ ? d : undefined;
    try { localStorage.setItem(SCHLUESSEL, d); } catch { /* Speicher gesperrt */ }
    melde({ typ: 'sichern', daten: d });
  }
  laden(d) {
    this.neueWelt(d.seed);
    Object.assign(this, { frei: d.frei, geld: d.geld, auftrag: d.auftrag, stat: d.stat, zugNr: d.zugNr });
    d.lager.forEach((l, i) => { this.welt.betriebe[i].lager = l; });
    this.netz.laden(d.netz);
    this.zuege = [];
    for (const z of d.zuege) this.zuege.push(new Zug(this, z));
    Object.assign(this.kam, d.kam);
  }
  starten() {
    this.laeuft = true;
    document.body.classList.add('laeuft');
    this.kam.neig = Math.max(this.kam.neig, 0.75);
    this.setzeModus('schau'); this.kopf(); this.sichern();
    melde({ typ: 'tippen' });
  }

  // ---------- Wirtschaft ----------
  zahlen(b) { if (this.frei) return true; if (this.geld < b) { this.melden('Nicht genug Geld', 'geld'); return false; } this.geld -= b; this.kopf(); return true; }
  liefern(zug, b, gut, preis) {
    this.geld += preis; zug.verdient += preis; this.stat[gut]++; this.stat.umsatz += preis;
    if (b.art === 'saege') b.lager.holz = (b.lager.holz ?? 0) + 1;
    this.lohn = this.lohn && this.lohn.b === b ? this.lohn : { b, summe: 0 };
    this.lohn.summe += preis; this.lohn.uhr = 0.9;
  }
  wirtschaft(dt) {
    for (const b of this.welt.betriebe) {
      const a = BETRIEBE[b.art];
      for (const [g, r] of Object.entries(a.gibt)) b.lager[g] = Math.min(60, (b.lager[g] ?? 0) + r * dt);
      if (a.macht && b.lager.holz > 0 && (b.lager.bretter ?? 0) < 60) { const m = Math.min(b.lager.holz, a.macht.rate * dt); b.lager.holz -= m; b.lager.bretter = (b.lager.bretter ?? 0) + m; }
    }
    if (this.lohn && (this.lohn.uhr -= dt) <= 0) {
      const { b, summe } = this.lohn; this.lohn = null;
      ton.muenze(); this.schweben(b, '+' + euro(summe)); this.kopf();
    }
  }
  auftragPruefen() {
    const a = AUFTRAEGE[this.auftrag];
    if (!a) { $('auftrag').hidden = true; return; }
    const st = Math.min(a.ziel, a.stand(this));
    $('auftrag').hidden = false;
    $('a-text').textContent = a.text;
    $('a-stand').textContent = a.ziel > 1 ? `${st.toLocaleString('de-DE')} / ${a.ziel.toLocaleString('de-DE')}` : this.frei ? '' : euro(a.geld);
    $('a-balken').style.width = 100 * st / a.ziel + '%';
    if (st >= a.ziel) { this.auftrag++; if (!this.frei) this.geld += a.geld; this.kopf(); ton.muenze(); melde({ typ: 'erfolg' }); this.melden(this.frei ? 'Auftrag geschafft' : `Auftrag geschafft: +${euro(a.geld)}`, 'auftrag', 4000); }
  }

  // ---------- Bild ----------
  groesse() {
    const b = innerWidth, h = innerHeight;
    this.renderer.setSize(b, h, false);
    this.auge.aspect = b / h; this.auge.clearViewOffset(); this.auge.fov = b < h ? 56 : 44; this.auge.updateProjectionMatrix();
  }
  bild(dt) {
    if (this.laeuft) {
      for (let i = 0; i < this.zeit; i++) { this.wirtschaft(dt); for (const z of this.zuege) z.tick(dt); }
      this.uhr = (this.uhr ?? 0) + dt;
      if (this.uhr > 0.25) { this.uhr = 0; this.auftragPruefen(); this.blattAktuell(); }
    } else this.kam.dreh += dt * 0.05;
    this.kameraStellen(dt); this.geraeusche(dt); this.rauchen(dt * this.zeit);
    this.wolken.position.x = (this.wolken.position.x + dt * 2) % 300;
    this.renderer.render(this.szene, this.auge);
    if (this.laeuft) this.ueberlagern();
  }
  kameraStellen(dt) {
    const k = this.kam, z = this.gewaehlt;
    if (k.art !== 'frei' && !z) k.art = 'frei';
    if (k.art === 'stand') {
      const o = z.netze[0], d = new THREE.Vector3(1, 0, 0).applyQuaternion(o.quaternion), q = new THREE.Vector3(-1.2, 2.6, 1.32).applyQuaternion(o.quaternion).add(o.position);
      this.auge.position.copy(q);
      const w = Math.atan2(d.x, d.z) + k.off + (z.dir < 0 ? Math.PI : 0);
      this.auge.lookAt(q.x + Math.sin(w) * 20, q.y - 1.6 + d.y * 20 * z.dir, q.z + Math.cos(w) * 20);
      k.x = q.x; k.z = q.z; k.y = q.y;
    } else {
      if (k.art === 'folgen') {
        const o = z.bei(z.mitte), w = Math.atan2(-o.tx * z.dir, -o.tz * z.dir) + k.off;
        let d = (w - k.dreh) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2;
        k.dreh += d * Math.min(1, dt * 2.2);
        const f = Math.min(1, dt * 8);
        k.x = misch(k.x, o.x, f); k.z = misch(k.z, o.z, f); k.y = misch(k.y, o.y + 1.5, f);
      } else {
        k.x = klemme(k.x, -285, 285); k.z = klemme(k.z, -285, 285);
        k.y = misch(k.y, Math.max(0, this.welt.hoehe(k.x, k.z)), Math.min(1, dt * 5));
      }
      const c = Math.cos(k.neig) * k.weit;
      this.auge.position.set(k.x + Math.sin(k.dreh) * c, k.y + Math.sin(k.neig) * k.weit, k.z + Math.cos(k.dreh) * c);
      this.auge.position.y = Math.max(this.auge.position.y, this.welt.hoehe(this.auge.position.x, this.auge.position.z) + 2);
      this.auge.lookAt(k.x, k.y, k.z);
    }
    // Bei offener Tafel rückt der Blickpunkt in den freien Teil des Bildes.
    const hoch = innerHeight > innerWidth, ziel = !$('blatt').hidden ? (hoch ? $('blatt').offsetHeight * 0.5 : 0) : 0, quer = !$('blatt').hidden && !hoch ? -$('blatt').offsetWidth * 0.5 : 0;
    this.versatz = misch(this.versatz ?? 0, ziel, Math.min(1, dt * 6)); this.versatzX = misch(this.versatzX ?? 0, quer, Math.min(1, dt * 6));
    this.auge.setViewOffset(innerWidth, innerHeight, this.versatzX, this.versatz, innerWidth, innerHeight);
    this.auge.updateMatrixWorld();
    const r = k.art === 'stand' ? 70 : klemme(k.weit * 0.95, 45, 190), s = this.sonne.shadow.camera;
    this.sonne.target.position.set(k.x, k.y, k.z);
    this.sonne.position.set(k.x + 120, k.y + 190, k.z + 70);
    if (Math.abs(s.right - r) > 4) { Object.assign(s, { left: -r, right: r, top: r, bottom: -r, near: 10, far: 520 }); s.updateProjectionMatrix(); }
    this.szene.fog.near = 230 + k.weit * 0.8; this.szene.fog.far = 760 + k.weit * 1.5;
  }
  wolkenBauen() {
    this.wolken = new THREE.Group();
    for (let i = 0; i < 9; i++) {
      const f = new Form();
      for (let j = 0; j < 4; j++) f.koerper(new THREE.IcosahedronGeometry(9 + ((i * 5 + j * 3) % 6), 1), j * 11 - 16, (j % 2) * 3, (j * 7) % 8, '#ffffff');
      const m = f.netz(false); m.receiveShadow = false;
      m.position.set(((i * 197) % 900) - 600, 150 + (i % 3) * 22, ((i * 331) % 900) - 450); m.scale.y = 0.45;
      this.wolken.add(m);
    }
    this.szene.add(this.wolken);
  }
  rauchBauen() {
    this.puffs = Array.from({ length: 90 }, () => ({ t: 9, x: 0, y: 0, z: 0, d: 1 }));
    this.rauch = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.5, 1), new THREE.MeshLambertMaterial({ color: '#f1f1ee', transparent: true, opacity: 0.62, depthWrite: false }), 90);
    this.rauch.frustumCulled = false; this.szene.add(this.rauch); this.puffNr = 0;
  }
  puff(p, dunkel = 1) { Object.assign(this.puffs[this.puffNr++ % 90], { t: 0, x: p.x, y: p.y, z: p.z, d: dunkel }); }
  rauchen(dt) {
    const m = new THREE.Matrix4();
    this.puffs.forEach((p, i) => {
      p.t += dt; const g = p.t < 2.4 ? p.d * (0.6 + p.t * 1.5) * Math.min(1, (2.4 - p.t) * 1.2) : 0.0001;
      m.makeScale(g, g, g).setPosition(p.x + p.t * 0.8, p.y + p.t * 2.2, p.z + p.t * 0.3);
      this.rauch.setMatrixAt(i, m);
    });
    this.rauch.instanceMatrix.needsUpdate = true;
  }
  geraeusche(dt) {
    let diesel = 0, tempo = 0;
    for (const z of this.zuege ?? []) {
      const l = z.netze[0], nah = klemme(1 - l.position.distanceTo(this.auge.position) / 260, 0, 1) ** 2;
      const schlot = () => l.userData.schlot.clone().applyMatrix4(l.matrixWorld);
      if (z.art === 'dampf') {
        z.dampf += dt;
        if (z.weit > 1.5) { z.weit = 0; this.puff(schlot()); if (this.zeit < 4) ton.stoss(300 + Math.abs(z.v) * 22, 0.13, nah * 0.5, 0.9); }
        else if (z.dampf > 1.3 && !z.v) { z.dampf = 0; this.puff(schlot(), 0.5); }
      } else { if (nah > diesel) { diesel = nah; tempo = Math.abs(z.v); } if (z.weit > 5) { z.weit = 0; this.puff(schlot(), 0.35); } }
    }
    ton.diesel(this.laeuft ? diesel : 0, tempo);
  }

  // ---------- Anzeige über dem Bild ----------
  schilder() {
    $('schilder').replaceChildren(...this.welt.betriebe.map(b => {
      const k = document.createElement('button');
      k.className = 'schild'; k.innerHTML = `<b></b><i></i>`;
      k.firstChild.textContent = b.name;
      k.onclick = () => { this.gewaehlt = null; this.zeigeBetrieb(b); };
      b.schild = k; return k;
    }));
  }
  aufSchirm(x, y, z) {
    const v = new THREE.Vector3(x, y, z).project(this.auge);
    return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight, da: v.z < 1 && Math.abs(v.x) < 1.15 && Math.abs(v.y) < 1.15 };
  }
  setze(el, p, da = p.da) { el.style.display = da ? '' : 'none'; if (da) el.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px) translate(-50%,-50%)`; }
  ueberlagern() {
    for (const b of this.welt.betriebe) {
      const p = this.aufSchirm(b.x, b.y + 17, b.z);
      this.setze(b.schild, p, p.da && p.y > 84 && this.kam.art !== 'stand');
      const g = Object.entries(b.lager).filter(([k]) => BETRIEBE[b.art].gibt[k] || BETRIEBE[b.art].macht?.wird === k).map(([k, v]) => `${GUETER[k].name} ${Math.floor(v)}`).join(', ');
      if (b.schild.lastChild.textContent !== g) b.schild.lastChild.textContent = g;
    }
    // Weichen: Tipp stellt um.
    const w = this.kam.art === 'stand' || this.modus !== 'schau' ? [] : this.netz.weichen().filter(q => Math.hypot(q.x - this.auge.position.x, q.y - this.auge.position.y, q.z - this.auge.position.z) < 175);
    while (this.weichenKn.length < w.length) { const k = document.createElement('button'); k.className = 'weiche'; k.setAttribute('aria-label', 'Weiche stellen'); k.innerHTML = icon('pfeil'); $('weichen').append(k); this.weichenKn.push(k); }
    this.weichenKn.forEach((k, i) => {
      const q = w[i];
      if (!q) { k.style.display = 'none'; return; }
      const p = this.aufSchirm(q.x, q.y + 1.2, q.z); this.setze(k, p);
      const e = this.netz.kanten.get(q.n.seiten[q.s][q.n.stellung[q.s]] ?? q.n.seiten[q.s][0]), vorn = e.a.n === q.n.id && e.a.s === q.s, z = e.punkte[vorn ? Math.min(14, e.punkte.length - 1) : Math.max(0, e.punkte.length - 15)];
      const r = this.aufSchirm(z.x, z.y + 1.2, z.z);
      k.firstChild.style.transform = `rotate(${Math.atan2(r.y - p.y, r.x - p.x)}rad)`;
      k.onclick = () => { q.n.stellung[q.s] = 1 - (q.n.stellung[q.s] ? 1 : 0); ton.klick(); melde({ typ: 'tippen' }); };
    });
    // Offene Gleisenden beim Bauen
    const o = this.modus === 'gleis' ? [...this.netz.knoten.values()].filter(n => !n.seiten[0].length || !n.seiten[1].length) : [];
    while (this.enden.length < o.length) { const k = document.createElement('span'); k.className = 'ende'; $('weichen').append(k); this.enden.push(k); }
    this.enden.forEach((k, i) => { if (o[i]) this.setze(k, this.aufSchirm(o[i].x, o[i].y + 0.4, o[i].z)); else k.style.display = 'none'; });
    const b = this.bau;
    if (b?.von) this.setze($('von'), this.aufSchirm(b.von.x, (b.plan?.y0 ?? b.von.y) + 0.3, b.von.z)); else $('von').style.display = 'none';
    if (b?.nach) this.setze($('nach'), this.aufSchirm(b.nach.x, (b.plan?.y1 ?? b.nach.y) + 0.3, b.nach.z)); else $('nach').style.display = 'none';
    for (const s of [...document.querySelectorAll('.plus')]) this.setze(s, this.aufSchirm(...s.ort));
  }
  schweben(b, text) {
    const s = document.createElement('span'); s.className = 'plus'; s.ort = [b.x, b.y + 8, b.z]; s.innerHTML = '<b></b>'; s.firstChild.textContent = text;
    $('weichen').append(s); setTimeout(() => s.remove(), 2200);
  }
  melden(text, id = text, dauer = 2200) {
    if (this.meldungen.has(id)) return;
    const m = document.createElement('div'); m.textContent = text; $('meldungen').append(m);
    this.meldungen.set(id, m); setTimeout(() => { m.remove(); this.meldungen.delete(id); }, dauer);
  }
  kopf() { $('geld').textContent = this.frei ? 'Freies Bauen' : euro(this.geld); }

  // ---------- Eingabe ----------
  eingabe() {
    const f = $('bild'), z = new Map();
    let bewegt = 0, tasten = 0;
    const stelle = e => { this.strahl ??= new THREE.Raycaster(); this.strahl.setFromCamera(new THREE.Vector2(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), this.auge); return this.welt.strahl(this.strahl.ray.origin, this.strahl.ray.direction); };
    f.addEventListener('pointerdown', e => { f.setPointerCapture(e.pointerId); z.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (z.size === 1) { bewegt = 0; tasten = e.button; } else bewegt = 99; });
    f.addEventListener('pointermove', e => {
      const p = z.get(e.pointerId); if (!p) return;
      const dx = e.clientX - p.x, dy = e.clientY - p.y, k = this.kam;
      if (z.size === 1) {
        bewegt += Math.hypot(dx, dy);
        if (bewegt < 9) return;
        if (tasten === 2 || k.art !== 'frei') { k[k.art === 'frei' ? 'dreh' : 'off'] -= dx * 0.006; k.neig = klemme(k.neig + dy * 0.005, 0.12, 1.45); }
        else this.schieben(dx, dy);
      } else if (z.size === 2) {
        const q = [...z.entries()].find(([i]) => i !== e.pointerId)[1];
        const v = { x: p.x - q.x, y: p.y - q.y }, n = { x: e.clientX - q.x, y: e.clientY - q.y };
        k.weit = klemme(k.weit * Math.hypot(v.x, v.y) / Math.max(20, Math.hypot(n.x, n.y)), 14, 330);
        let w = Math.atan2(n.y, n.x) - Math.atan2(v.y, v.x); if (w > Math.PI) w -= 2 * Math.PI; if (w < -Math.PI) w += 2 * Math.PI;
        k[k.art === 'frei' ? 'dreh' : 'off'] += w;
        k.neig = klemme(k.neig + dy * 0.0025, 0.12, 1.45);
      }
      p.x = e.clientX; p.y = e.clientY;
    });
    const hoch = e => { const war = z.delete(e.pointerId); if (war && !z.size && bewegt < 9 && e.type === 'pointerup' && tasten === 0) this.tippen(e, stelle(e)); };
    f.addEventListener('pointerup', hoch); f.addEventListener('pointercancel', hoch);
    f.addEventListener('contextmenu', e => e.preventDefault());
    f.addEventListener('wheel', e => { e.preventDefault(); this.kam.weit = klemme(this.kam.weit * Math.exp(e.deltaY * 0.0012), 14, 330); }, { passive: false });
    document.addEventListener('gesturestart', e => e.preventDefault());
    // Endpunkt ziehen
    const g = $('nach');
    let ziehen = null;
    g.addEventListener('pointerdown', e => { g.setPointerCapture(e.pointerId); const p = this.aufSchirm(this.bau.nach.x, this.bau.plan?.y1 ?? this.bau.nach.y, this.bau.nach.z); ziehen = { x: p.x - e.clientX, y: p.y - e.clientY }; });
    g.addEventListener('pointermove', e => { if (!ziehen) return; const s = stelle({ clientX: e.clientX + ziehen.x, clientY: e.clientY + ziehen.y }); if (s) this.zielSetzen(s); });
    g.addEventListener('pointerup', () => { ziehen = null; }); g.addEventListener('pointercancel', () => { ziehen = null; });
    addEventListener('pointerdown', () => ton.start(), { capture: true });
  }
  proPixel() { return 2 * this.kam.weit * Math.tan(this.auge.fov * Math.PI / 360) / innerHeight; }
  schieben(dx, dy) {
    const k = this.kam, m = this.proPixel(), s = Math.sin(k.dreh), c = Math.cos(k.dreh), v = dy * m / Math.max(0.35, Math.sin(k.neig));
    k.x += -c * dx * m - s * v; k.z += s * dx * m - c * v;
  }
  tippen(e, p) {
    if (!this.laeuft || !p) return;
    if (this.modus === 'gleis') return this.bauTipp(p);
    if (this.modus === 'abriss') return this.abrissTipp(p);
    let best = null, d = 38;
    for (const z of this.zuege) for (const n of z.netze) { const s = this.aufSchirm(n.position.x, n.position.y + 1.5, n.position.z), q = Math.hypot(s.x - e.clientX, s.y - e.clientY); if (s.da && q < d) { d = q; best = z; } }
    if (best) { ton.klick(); this.zeigeZug(best); } else if (this.kam.art === 'frei') this.schliessen();
  }

  // ---------- Bauen ----------
  fang() { return klemme(this.proPixel() * 30, 3, 11); }
  bauTipp(p) {
    const f = this.netz.naechstes(p.x, p.z, this.fang());
    if (!this.bau?.von) { this.bau = { von: f ?? { art: 'frei', x: p.x, z: p.z, y: Math.max(2.1, p.y) }, hoch: 0 }; ton.klick(); this.bauLeiste(); return; }
    this.bau.hoch = 0; this.zielSetzen(p); ton.klick();
  }
  zielSetzen(p) {
    let f = this.netz.naechstes(p.x, p.z, this.fang());
    if (f && f.art === this.bau.von.art && f.id === this.bau.von.id) f = null;
    this.bau.nach = f ?? { art: 'frei', x: p.x, z: p.z, y: p.y };
    this.planZeigen();
  }
  planZeigen() {
    const b = this.bau, vorher = b.plan?.nach?.art;
    b.plan = this.netz.planen(b.von, b.nach, b.hoch);
    if (b.nach.art !== 'frei' && vorher === 'frei') melde({ typ: 'tippen' });
    this.vorschau(b.plan.punkte, b.plan.ok ? '#2f9bff' : '#e2231a');
    this.bauLeiste();
  }
  vorschau(P, farbe) {
    if (this.geist) { this.szene.remove(this.geist); this.geist.geometry.dispose(); this.geist = null; }
    if (!P?.length) return;
    const f = new Form(), q = (p, v, y) => [p.x - p.tz * v, p.y + y, p.z + p.tx * v];
    for (let i = 0; i < P.length - 1; i++) {
      const c = P[i].bruecke ? '#ffb020' : farbe, a = P[i], b = P[i + 1];
      f.viereck(q(a, -1.3, 0.35), q(a, 1.3, 0.35), q(b, 1.3, 0.35), q(b, -1.3, 0.35), farbe === '#e2231a' ? farbe : c);
    }
    this.geist = new THREE.Mesh(f.geometrie(), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.82, side: THREE.DoubleSide, depthTest: false }));
    this.geist.renderOrder = 5;
    this.szene.add(this.geist);
  }
  bauLeiste() {
    const b = this.bau, l = $('leiste');
    l.hidden = !['gleis', 'abriss'].includes(this.modus);
    if (l.hidden) return;
    const t = $('l-text'), u = $('l-unter'), ja = $('l-ja');
    $('l-hoehe').hidden = true; ja.hidden = true; $('l-nein').hidden = false;
    if (this.modus === 'abriss') {
      t.textContent = this.weg ? 'Dieses Gleis abreißen?' : 'Gleis zum Abreißen antippen';
      u.textContent = this.weg ? `Du bekommst ${euro(this.weg.wert)} zurück` : 'Bahnhofsgleise bleiben stehen';
      ja.hidden = !this.weg; ja.querySelector('span').textContent = 'Abreißen'; $('l-nein').hidden = !this.weg;
      return;
    }
    if (!b?.von) { t.textContent = 'Startpunkt antippen'; u.textContent = 'Am besten ein offenes Gleisende (weißer Ring)'; $('l-nein').hidden = true; return; }
    if (!b.plan) { t.textContent = 'Ziel antippen'; u.textContent = 'Danach kannst du den Punkt verschieben'; return; }
    const p = b.plan;
    t.textContent = p.ok ? (this.frei ? `${Math.round(p.laenge * 3)} m Gleis` : euro(p.kosten)) : p.grund;
    u.textContent = p.laenge ? `${Math.round(p.laenge * 3)} m, ${(p.steigung * 100).toLocaleString('de-DE', { maximumFractionDigits: 1 })} % Steigung${p.brueckeLang > 1 ? `, ${Math.round(p.brueckeLang * 3)} m Brücke` : ''}` : 'Zieh den Punkt etwas weiter weg';
    ja.hidden = !p.ok; ja.querySelector('span').textContent = 'Bauen';
    $('l-hoehe').hidden = b.nach.art !== 'frei';
  }
  bestaetigen() {
    if (this.modus === 'abriss') {
      if (this.zuege.some(z => z.belegt().includes(this.weg.id))) { this.melden('Da steht oder fährt gerade ein Zug'); return; }
      this.netz.abreissen(this.weg.id); if (!this.frei) this.geld += this.weg.wert; this.weg = null; this.vorschau(); this.kopf(); ton.bauen(); this.bauLeiste(); return;
    }
    const p = this.bau?.plan;
    if (!p?.ok || !this.zahlen(p.kosten)) return;
    const frei = p.nach.art === 'frei', r = this.netz.bauen(p, (e, neu) => this.zuege.forEach(z => z.ersetzen(e.id, neu)));
    ton.bauen(); melde({ typ: 'tippen' });
    this.vorschau();
    const n = r.ende;
    this.bau = frei ? { von: { art: 'knoten', id: n.id, x: n.x, y: n.y, z: n.z }, hoch: 0 } : null;
    if (!frei) this.melden('Gleis angeschlossen');
    this.bauLeiste(); this.sichern();
  }
  abrissTipp(p) {
    let best = null, d = this.fang();
    for (const e of this.netz.kanten.values()) if (!e.fest) for (const q of e.punkte) { const w = Math.hypot(q.x - p.x, q.z - p.z); if (w < d) { d = w; best = e; } }
    this.weg = best && { id: best.id, wert: Math.round(best.laenge * 2) * 10 };
    this.vorschau(best?.punkte, '#e2231a'); this.bauLeiste(); ton.klick();
  }
  setzeModus(m) {
    this.modus = m; document.body.classList.toggle('baut', m !== 'schau'); this.bau = null; this.weg = null; this.vorschau();
    document.querySelectorAll('#modi button').forEach(b => b.setAttribute('aria-pressed', b.dataset.m === m));
    if (m !== 'schau') { this.schliessen(); this.kam.art = 'frei'; }
    this.bauLeiste();
  }

  // ---------- Tafeln ----------
  zeigen(art, html) { this.blatt = art; const b = $('blatt'); b.innerHTML = html; b.hidden = false; b.scrollTop = 0; document.body.classList.add('blatt'); }
  schliessen() { this.blatt = null; this.gewaehlt = null; this.kam.art = 'frei'; $('blatt').hidden = true; document.body.classList.remove('blatt'); }
  kopfzeile(t, u) { return `<header><div><h2>${t}</h2><p id="b-unter">${u}</p></div><button class="rund" data-t="zu" aria-label="Schließen">${icon('zu')}</button></header>`; }
  zeigeBetrieb(b) {
    if (this.modus !== 'schau') this.setzeModus('schau');
    this.kam.art = 'frei'; this.betrieb = b; this.kauf = { lok: 'dampf', wagen: b.art === 'dorf' ? ['personen', 'personen'] : b.art === 'wald' || b.art === 'saege' ? ['rungen', 'rungen', 'rungen'] : ['lore', 'lore', 'lore'] };
    this.betriebBlatt();
  }
  betriebBlatt() {
    const b = this.betrieb, a = BETRIEBE[b.art], k = this.kauf, preis = LOKS[k.lok].preis + k.wagen.reduce((s, w) => s + WAGEN[w].preis, 0);
    const gibt = [...Object.keys(a.gibt), ...(a.macht ? [a.macht.wird] : [])];
    const zeile = (g, z) => `<li><i style="background:${GUETER[g].farbe}"></i>${GUETER[g].name}<b data-lager="${z ? g : ''}">${z ? Math.floor(b.lager[g] ?? 0) : ''}</b></li>`;
    this.zeigen('betrieb', this.kopfzeile(b.name, a.name === b.name ? '' : { dorf: 'Dorf mit Bahnhof', wald: 'Hier wird Holz geschlagen', saege: 'Macht aus Holz Bretter', bruch: 'Hier wird Stein gebrochen', zeche: 'Hier wird Kohle gefördert' }[b.art]) +
      `<div class="zwei"><section><h3>Zum Abholen</h3><ul class="gut">${gibt.map(g => zeile(g, 1)).join('')}</ul></section>${a.nimmt.length ? `<section><h3>Wird gebraucht</h3><ul class="gut">${a.nimmt.map(g => zeile(g)).join('')}</ul></section>` : ''}</div>
      <h3>Zug kaufen</h3>
      <div class="wahl">${Object.entries(LOKS).map(([id, l]) => `<button data-t="lok" data-w="${id}" aria-pressed="${k.lok === id}"><b>${l.name}</b><span>${Math.round(l.tempo * 3)} km/h, ${euro(l.preis)}</span></button>`).join('')}</div>
      <div class="wagen">${Object.entries(WAGEN).map(([id, w]) => `<div><span><b>${w.name}</b>${euro(w.preis)}</span><button data-t="minus" data-w="${id}" aria-label="${w.name} weniger">${icon('minus')}</button><output>${k.wagen.filter(x => x === id).length}</output><button data-t="mehr" data-w="${id}" aria-label="${w.name} mehr">${icon('plus')}</button></div>`).join('')}</div>
      <button class="gross" data-t="kaufen">Kaufen${this.frei ? '' : ' für ' + euro(preis)}</button>`);
  }
  zeigeZug(z) { if (this.modus !== 'schau') this.setzeModus('schau'); this.gewaehlt = z; this.zugBlatt(); if (this.kam.art === 'frei') { this.kam.art = 'folgen'; this.kam.off = 0.5; this.kam.weit = Math.min(this.kam.weit, 48); this.kam.neig = Math.min(this.kam.neig, 0.5); } }
  zugBlatt() {
    const z = this.gewaehlt, B = this.welt.betriebe;
    const hand = `<div class="fahren"><label for="regler">Regler</label><input id="regler" type="range" min="0" max="100" value="${z.regler * 100}"><button data-t="halt" class="rot">Halt</button></div>
      <div class="reihe vier"><button data-t="richtung">${icon('wenden')}<span id="z-richtung">${z.dir > 0 ? 'Vorwärts' : 'Rückwärts'}</span></button><button data-t="weiche" id="z-weiche">${icon('weiche')}<span>Weiche</span></button><button data-t="pfeife">${icon('pfeife')}<span>Pfeife</span></button><button data-t="abwerfen">${icon('tief')}<span>Abladen</span></button></div>`;
    const plan = `<p class="hin">Tippe die Halte in der Reihenfolge an, in der der Zug fahren soll.</p><div class="halte">${B.map(b => { const n = z.plan.flatMap((p, i) => p === b.id ? [i + 1] : []); return `<button data-t="plan" data-w="${b.id}" aria-pressed="${n.length > 0}"><b>${n.join(', ') || '+'}</b>${b.name}</button>`; }).join('')}</div>
      <div class="reihe"><button data-t="leeren">Leeren</button></div>`;
    this.zeigen('zug', this.kopfzeile(z.name, '') +
      `<div class="teil"><button data-t="hand" aria-pressed="${!z.auto}">Selbst fahren</button><button data-t="auto" aria-pressed="${z.auto}">Nach Fahrplan</button></div>${z.auto ? plan : hand}
      <ul class="ladung">${z.wagen.map((w, i) => `<li data-wagen="${i}"></li>`).join('')}</ul>
      <div class="reihe"><button data-t="folgen" aria-pressed="${this.kam.art === 'folgen'}">${icon('kamera')}<span>Verfolgen</span></button><button data-t="stand" aria-pressed="${this.kam.art === 'stand'}">${icon('stand')}<span>Führerstand</span></button><button data-t="verkaufen">${icon('geld')}<span>Verkaufen</span></button></div>`);
    this.blattAktuell();
  }
  zeigeListe() {
    if (this.modus !== 'schau') this.setzeModus('schau');
    this.zeigen('liste', this.kopfzeile('Züge', this.zuege.length ? 'Antippen, um einen Zug zu steuern' : '') + (this.zuege.length ? `<div class="halte">${this.zuege.map(z => `<button data-t="zug" data-w="${z.id}"><b>${LOKS[z.art].name[0]}</b><span>${z.name}<small data-zug="${z.id}"></small></span></button>`).join('')}</div>` : '<p class="hin">Noch keine Züge. Tippe auf ein blaues Bahnhofsschild, um dort einen Zug zu kaufen.</p>'));
    this.blattAktuell();
  }
  zeigeMenue() {
    if (this.modus !== 'schau') this.setzeModus('schau');
    this.zeigen('menue', this.kopfzeile('Pause', 'Das Spiel speichert von selbst') + `<h3>So geht es</h3><ol class="hilfe"><li><b>Gleis:</b> offenes Ende antippen, Ziel antippen, Punkt zurechtziehen, „Bauen“.</li><li><b>Weiche:</b> Starte ein neues Gleis mitten auf einem alten. Der blaue Pfeil stellt sie um.</li><li><b>Brücke:</b> entsteht über Wasser und Tälern von selbst. Mit den Höhenpfeilen kommst du über andere Gleise.</li><li><b>Kamera:</b> ein Finger schiebt, zwei Finger zoomen, drehen und kippen.</li></ol><div class="reihe"><button data-t="titel">Zum Titelbild</button></div>`);
    this.pause = this.zeit; this.zeit = 0;
  }
  blattAktuell() {
    if (this.blatt === 'betrieb') document.querySelectorAll('[data-lager]').forEach(e => { if (e.dataset.lager) e.textContent = Math.floor(this.betrieb.lager[e.dataset.lager] ?? 0); });
    if (this.blatt === 'liste') document.querySelectorAll('[data-zug]').forEach(e => { const z = this.zuege.find(q => q.id == e.dataset.zug); if (z) e.textContent = z.auto ? z.text || 'Fahrplan' : z.v ? `${Math.round(Math.abs(z.v) * 3)} km/h` : 'Steht'; });
    if (this.blatt === 'zug') {
      const z = this.gewaehlt, h = z.halt();
      $('b-unter').textContent = `${Math.round(Math.abs(z.v) * 3)} km/h. ${z.auto ? z.text : h && !z.v ? 'Lädt in ' + h.ort : 'Von Hand'}${this.frei ? '' : `. Verdient: ${euro(z.verdient)}`}`;
      z.wagen.forEach((w, i) => { const e = document.querySelector(`[data-wagen="${i}"]`), t = `${w.menge}/${WAGEN[w.art].platz}`; if (e && e.dataset.k !== t + w.gut) { e.dataset.k = t + w.gut; e.innerHTML = `<i style="width:${100 * w.menge / WAGEN[w.art].platz}%;background:${GUETER[w.gut]?.farbe ?? 'transparent'}"></i><span>${t}</span>`; e.title = WAGEN[w.art].name; } });
      const k = $('z-weiche'); if (k) { const f = z.naechsteWeiche(); k.disabled = !f; k.lastChild.textContent = f ? 'Weiche ' + this.seite(f) : 'Keine Weiche'; }
      const r = $('regler'); if (r && document.activeElement !== r) r.value = z.regler * 100;
    }
  }
  seite(f) {
    const n = f.knoten, blick = id => { const e = this.netz.kanten.get(id), v = e.a.n === n.id && e.a.s === f.seite, p = e.punkte[v ? Math.min(12, e.punkte.length - 1) : Math.max(0, e.punkte.length - 13)]; return p; };
    const s = f.seite ? -1 : 1, dx = Math.cos(n.w) * s, dz = Math.sin(n.w) * s, l = n.seiten[f.seite], q = l.map(id => { const p = blick(id); return dx * (p.z - n.z) - dz * (p.x - n.x); });
    return q[f.i] < q[1 - f.i] ? 'links' : 'rechts';
  }
  knoepfe() {
    const neu = (frei, k) => {
      // Ein vorhandener Spielstand wird erst nach Rückfrage ersetzt.
      if (!$('weiter').hidden && !k.dataset.sicher) { const t = k.textContent; k.dataset.sicher = 1; k.textContent = 'Alten Spielstand ersetzen?'; setTimeout(() => { delete k.dataset.sicher; k.textContent = t; }, 3500); return; }
      if (this.zuege.length || this.netz.kanten.size > 36) this.neueWelt((Math.random() * 1e9) | 0);
      this.frei = frei; this.starten(); this.melden(frei ? 'Bau, was du willst' : 'Viel Erfolg!');
    };
    $('weiter').onclick = () => { const d = this.gespeichert(); if (d) { try { this.laden(d); } catch (e) { console.error(e); this.neueWelt(d.seed); this.melden('Der Spielstand war beschädigt'); } this.starten(); } };
    $('neu').onclick = e => neu(false, e.currentTarget); $('neu-frei').onclick = e => neu(true, e.currentTarget);
    $('tal').onclick = () => { const k = this.kam.dreh; this.neueWelt((Math.random() * 1e9) | 0); this.kam.dreh = k; };
    document.querySelectorAll('#modi button').forEach(b => { b.onclick = () => { ton.klick(); if (b.dataset.m === 'liste') this.zeigeListe(); else this.setzeModus(b.dataset.m === this.modus ? 'schau' : b.dataset.m); }; });
    $('l-ja').onclick = () => this.bestaetigen();
    $('l-nein').onclick = () => { if (this.modus === 'gleis' && this.bau?.nach) { this.bau = { von: this.bau.von, hoch: 0 }; } else this.bau = null; this.weg = null; this.vorschau(); this.bauLeiste(); };
    $('hoch').onclick = () => { this.bau.hoch += 1; this.planZeigen(); }; $('tief').onclick = () => { this.bau.hoch -= 1; this.planZeigen(); };
    $('tempo').onclick = () => { if (!this.zeit) return; this.zeit = this.zeit === 1 ? 2 : this.zeit === 2 ? 4 : 1; $('tempo').textContent = this.zeit + '×'; };
    $('laut').onclick = () => { ton.schalten(!ton.an); $('laut').innerHTML = icon(ton.an ? 'laut' : 'stumm'); $('laut').setAttribute('aria-label', ton.an ? 'Ton aus' : 'Ton an'); };
    $('menue').onclick = () => this.zeigeMenue();
    $('blatt').addEventListener('input', e => { if (e.target.id === 'regler') this.gewaehlt.regler = e.target.value / 100; });
    $('blatt').addEventListener('change', e => { if (e.target.id === 'regler') e.target.blur(); });
    $('blatt').addEventListener('click', e => {
      const k = e.target.closest('[data-t]'); if (!k) return;
      const w = k.dataset.w, z = this.gewaehlt, q = this.kauf;
      if (this.blatt === 'menue' && this.pause !== undefined) { this.zeit = this.pause; this.pause = undefined; }
      ton.klick();
      ({
        zu: () => this.schliessen(),
        titel: () => { this.sichern(); this.schliessen(); this.laeuft = false; document.body.classList.remove('laeuft'); $('weiter').hidden = false; },
        lok: () => { q.lok = w; this.betriebBlatt(); },
        mehr: () => { if (q.wagen.length >= 5) return this.melden('Mehr als fünf Wagen passen nicht an den Bahnsteig'); q.wagen.push(w); this.betriebBlatt(); },
        minus: () => { const i = q.wagen.lastIndexOf(w); if (i >= 0) q.wagen.splice(i, 1); this.betriebBlatt(); },
        kaufen: () => {
          const voll = new Set(this.zuege.flatMap(x => x.belegt())), g = this.betrieb.gleise.find(x => !voll.has(x));
          if (!g) return this.melden('Beide Bahnhofsgleise sind belegt');
          if (!this.zahlen(LOKS[q.lok].preis + q.wagen.reduce((s, x) => s + WAGEN[x].preis, 0))) return;
          const n = Zug.neu(this, q.lok, q.wagen, g); this.zuege.push(n); ton.pfiff(n.art); this.zeigeZug(n); this.sichern();
        },
        hand: () => { z.auto = false; z.weg = null; z.regler = 0; this.zugBlatt(); },
        auto: () => { z.auto = true; z.weg = null; z.pause = 1; z.regler = 0; z.text = ''; this.zugBlatt(); },
        plan: () => { if (z.plan.at(-1) !== +w && z.plan.length < 8) z.plan.push(+w); this.zugBlatt(); },
        leeren: () => { z.plan = []; z.idx = 0; z.weg = null; this.zugBlatt(); },
        halt: () => { z.regler = 0; $('regler').value = 0; },
        richtung: () => { if (Math.abs(z.v) > 0.3) return this.melden('Erst anhalten'); z.dir = -z.dir; $('z-richtung').textContent = z.dir > 0 ? 'Vorwärts' : 'Rückwärts'; },
        weiche: () => { const f = z.naechsteWeiche(); if (f) { f.knoten.stellung[f.seite] = 1 - f.i; this.blattAktuell(); } },
        pfeife: () => { ton.pfiff(z.art); this.puff(z.netze[0].userData.schlot.clone().applyMatrix4(z.netze[0].matrixWorld)); },
        abwerfen: () => { if (z.v) return this.melden('Erst anhalten'); z.wagen.forEach((x, i) => { Object.assign(x, { menge: 0, gut: null, von: null }); z.ladungZeigen(i); }); this.melden('Ladung abgeworfen'); this.blattAktuell(); },
        folgen: () => { this.kam.art = this.kam.art === 'folgen' ? 'frei' : 'folgen'; this.kam.off = 0.5; this.kam.weit = Math.min(this.kam.weit, 48); this.zugBlatt(); },
        stand: () => { this.kam.art = this.kam.art === 'stand' ? 'folgen' : 'stand'; this.kam.off = 0; this.zugBlatt(); },
        verkaufen: () => { if (!k.dataset.sicher) { k.dataset.sicher = 1; k.lastChild.textContent = 'Wirklich?'; return; } const p = (LOKS[z.art].preis + z.wagen.reduce((s, x) => s + WAGEN[x.art].preis, 0)) / 2; z.weg_(); this.zuege = this.zuege.filter(x => x !== z); if (!this.frei) this.geld += p; this.kopf(); this.schliessen(); this.melden('Zug verkauft'); this.sichern(); },
        zug: () => this.zeigeZug(this.zuege.find(x => x.id == w)),
      })[k.dataset.t]?.();
    });
  }
}
try { window.spiel = new Spiel(); document.body.classList.add('bereit'); } catch (e) { console.error(e); document.querySelector('#titel p').textContent = 'Das Spiel konnte nicht starten. Dein Browser braucht WebGL.'; }
