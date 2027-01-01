// Alle Geräusche werden im Gerät erzeugt, es gibt keine Tondateien.
let c = null, tropfen = null, laut = null, rausch = null, motor = null, elektro = null, kessel = null, rolle = null;
const ARBEITSSPIEL = 0.2, SPIELE = 8; // Sechzehnzylinder im Leerlauf bei 600 Umdrehungen: 16 Zündungen in 0,2 s
/** Schleife aus Zündschlägen, jeder Zylinder klingt etwas anders. Schneller abgespielt ergibt sie höhere Drehzahlen. */
function zuendungen(c) {
  const R = c.sampleRate, n = Math.round(R * ARBEITSSPIEL * SPIELE), b = c.createBuffer(1, n, R), d = b.getChannelData(0), Z = Array.from({ length: 16 }, (_, i) => [0.65 + 0.35 * Math.sin(i * 2.4 + 1) ** 2, 1 + 0.07 * Math.sin(i * 1.7), (Math.sin(i * 5.3) * 0.0009)]), L = Math.round(R * 0.045);
  for (let i = 0; i < 16 * SPIELE; i++) { const [a, f, v] = Z[i % 16], s = Math.round((i / 16 * ARBEITSSPIEL + v) * R), A = a * (0.9 + Math.random() * 0.2); let r = 0; for (let k = 0; k < L; k++) { const t = k / R; r += (Math.random() * 2 - 1 - r) * 0.35; d[(s + k + n) % n] += A * Math.min(1, k / 12) * (0.8 * Math.sin(6.283 * 95 * f * t) * Math.exp(-t * 70) + 0.75 * Math.sin(6.283 * 235 * f * t) * Math.exp(-t * 95) + 0.5 * Math.sin(6.283 * 470 * f * t) * Math.exp(-t * 140) + 0.9 * r * Math.exp(-t * 210)); } }
  let m = 0; for (const x of d) m = Math.max(m, Math.abs(x)); for (let i = 0; i < n; i++) d[i] /= m; return b;
}
export const ton = {
  an: true,
  start() {
    if (c) { if (c.state === 'suspended') c.resume(); return; }
    try {
      c = new (window.AudioContext || window.webkitAudioContext)();
      laut = c.createGain(); laut.gain.value = this.an ? 0.6 : 0; const grenze = c.createDynamicsCompressor(); grenze.threshold.value = -9; grenze.ratio.value = 8; grenze.release.value = 0.2; laut.connect(grenze).connect(c.destination); // fängt Spitzen ab, wenn viel zugleich klingt
      rausch = c.createBuffer(1, c.sampleRate, c.sampleRate);
      const d = rausch.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      // Dieselmotor: Zündschläge, Lüfter und Turbolader, Rollgeräusch der Wagen
      const kette = (q, ...k) => k.reduce((a, b) => a.connect(b), q).connect(laut), filter = (art, hz, gute = 0.7, db = 0) => { const f = c.createBiquadFilter(); f.type = art; f.frequency.value = hz; f.Q.value = gute; f.gain.value = db; return f; }, stumm = () => { const g = c.createGain(); g.gain.value = 0; return g; }, schleife = b => { const q = c.createBufferSource(); q.buffer = b; q.loop = true; q.start(); return q; };
      motor = { schlag: schleife(zuendungen(c)), gs: stumm(), ts: filter('lowpass', 900), luft: filter('bandpass', 900, 0.6), gl: stumm(), pfeif: c.createOscillator(), gp: stumm() };
      kette(motor.schlag, filter('highpass', 70), filter('peaking', 420, 0.8, 7), motor.ts, motor.gs); kette(schleife(rausch), motor.luft, motor.gl); motor.pfeif.start(); kette(motor.pfeif, motor.gp);
// Räder auf den Schienen, für alle Züge
      rolle = { f: filter('bandpass', 380, 0.5), g: stumm() }; kette(schleife(rausch), rolle.f, rolle.g);
      // Elektrozug: Umrichter singt beim Anfahren, Getriebe pfeift mit dem Tempo, Lüfter rauschen immer
      elektro = { um: c.createOscillator(), um2: c.createOscillator(), gu: stumm(), gt: c.createOscillator(), gg: stumm(), gl: stumm() }; elektro.um.type = 'sawtooth'; elektro.um2.type = 'triangle'; elektro.gt.type = 'triangle';
      const mix = c.createGain(); elektro.um.connect(mix); elektro.um2.connect(mix); kette(mix, filter('lowpass', 2200), elektro.gu); kette(elektro.gt, elektro.gg); kette(schleife(rausch), filter('bandpass', 1250, 0.9), elektro.gl); for (const o of [elektro.um, elektro.um2, elektro.gt]) o.start();
      // Dampflok: Zischen aus dem Kessel, die Auspuffschläge kommen einzeln dazu
      kessel = { g: stumm(), naechster: 0, schlag: 0, pumpe: 0 }; kette(schleife(rausch), filter('highpass', 2400), kessel.g);
    } catch { c = null; }
  },
  schalten(an) { this.an = an; if (laut) laut.gain.value = an ? 0.6 : 0; },
  stoss(freq, dauer, staerke, q = 0.8) {
    if (!c || !this.an) return;
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime;
    s.buffer = rausch; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(staerke, t + 0.012); g.gain.exponentialRampToValueAtTime(0.001, t + dauer);
    s.connect(f).connect(g).connect(laut); s.start(t, Math.random() * 0.6, dauer);
  },
  klang(freqs, dauer, staerke, form = 'sine', verzug = 0) {
    if (!c || !this.an) return;
    const t = c.currentTime + verzug;
    for (const q of freqs) {
      const o = c.createOscillator(), g = c.createGain();
      o.type = form; o.frequency.setValueAtTime(q * 0.97, t); o.frequency.linearRampToValueAtTime(q, t + 0.08);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(staerke, t + 0.04); g.gain.setValueAtTime(staerke, t + dauer * 0.7); g.gain.exponentialRampToValueAtTime(0.001, t + dauer);
      o.connect(g).connect(laut); o.start(t); o.stop(t + dauer);
    }
  },
/** Abfahrt: Dampfpfeife, Horn der Diesellok oder Türwarnton des Triebzugs. */
  pfiff(art) {
    if (art === 'dampf') { this.klang([698, 880, 1047], 1.1, 0.1, 'triangle'); this.klang([1396], 1.1, 0.03); this.stoss(2600, 1.1, 0.16, 1.5); }
    else if (art === 'strom') for (let i = 0; i < 5; i++) this.klang([1900], 0.13, 0.14, 'triangle', i * 0.26);
    else this.klang([311, 370], 0.8, 0.12, 'sawtooth');
  },
  /** Glocke der Straßenbahn. */
  klingel(laut = 1) { for (const v of [0, 0.16]) { this.klang([2093], 0.5, 0.07 * laut, 'sine', v); this.klang([3520], 0.25, 0.03 * laut, 'sine', v); } },
  muenze() { this.klang([1318], 0.12, 0.05); this.klang([1760], 0.22, 0.05, 'sine', 0.08); },
  bauen() { this.stoss(420, 0.12, 0.5, 2); setTimeout(() => this.stoss(1500, 0.09, 0.3, 6), 90); },
  warnung() { this.klang([620], 0.5, 0.16, 'square'); this.klang([620], 0.5, 0.16, 'square', 0.6); },
  regen(s) { if (!c) return; if (!tropfen) { if (s < 0.01) return; const q = c.createBufferSource(), f = c.createBiquadFilter(), h = c.createBiquadFilter(), g = c.createGain(); q.buffer = rausch; q.loop = true; f.type = 'lowpass'; f.frequency.value = 5200; h.type = 'highpass'; h.frequency.value = 900; g.gain.value = 0; q.connect(f).connect(h).connect(g).connect(laut); q.start(0, 0.37); tropfen = g; } tropfen.gain.setTargetAtTime(s * 0.05, c.currentTime, 0.5); },
  klick() { this.stoss(1900, 0.05, 0.22, 5); },
/** Rollgeräusch des nächsten Zuges. */
  rollen(naehe, tempo) { if (!rolle) return; const t = c.currentTime; rolle.f.frequency.setTargetAtTime(260 + tempo * 14, t, 0.4); rolle.g.gain.setTargetAtTime(naehe * Math.min(1, tempo / 30) * 0.3, t, 0.3); },
  /** Triebzug: Der Umrichter schaltet in drei Stufen durch, wie man es beim Anfahren hört. */
  strom(naehe, last, tempo) {
    if (!elektro) return; const t = c.currentTime, E = elektro, zu = (p, w, k) => p.setTargetAtTime(w, t, k), v = tempo, f = v < 5 ? 300 + v * 58 : v < 13 ? 330 + (v - 5) * 40 : 360 + (v - 13) * 21, zieht = v > 0.2 ? 0.12 + 0.88 * last : 0;
    zu(E.um.frequency, f, 0.06); zu(E.um2.frequency, f * 2.01, 0.06); zu(E.gu.gain, naehe * 0.075 * zieht, 0.2); zu(E.gt.frequency, 120 + v * 36, 0.2); zu(E.gg.gain, naehe * 0.06 * Math.min(1, v / 12), 0.3); zu(E.gl.gain, naehe * (0.26 + 0.08 * last), 0.5);
  },
  /** Dampflok: vier Auspuffschläge je Radumdrehung, bei 80 cm Raddurchmesser einer alle 63 cm. Im Stand arbeitet die Luftpumpe. */
  dampf(naehe, last, tempo) {
    if (!kessel) return; const t = c.currentTime, K = kessel; K.g.gain.setTargetAtTime(naehe * (tempo > 0.3 ? 0.05 + 0.05 * last : 0.085), t, 0.4); if (naehe < 0.02 || !this.an) return;
    if (tempo > 0.3) { const T = Math.max(0.07, 0.63 / tempo); if (K.naechster < t) K.naechster = t + 0.02; else K.naechster = Math.min(K.naechster, t + T); while (K.naechster < t + 0.1) { const a = naehe * (0.34 + 0.75 * last) * (K.schlag++ % 4 ? 0.82 : 1.1), d = Math.min(0.3, T * 1.15); this.auspuff(K.naechster, d, a, 330 + tempo * 28); K.naechster += T; } }
    else if (t > K.pumpe) { K.pumpe = t + 1.25; this.auspuff(t + 0.02, 0.16, naehe * 0.22, 900); this.auspuff(t + 0.5, 0.2, naehe * 0.17, 700); }
  },
  /** Ein Dampfstoß: dumpfer Schlag und helles Zischen. */
  auspuff(t, dauer, staerke, hz) {
    for (const [f0, q, a] of [[hz * 0.42, 0.9, 1.1], [hz, 0.8, 1.1], [hz * 4.2, 0.6, 0.45]]) { const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = rausch; f.type = 'bandpass'; f.frequency.setValueAtTime(f0 * 1.25, t); f.frequency.exponentialRampToValueAtTime(f0 * 0.75, t + dauer); f.Q.value = q; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(staerke * a, t + Math.min(0.014, dauer * 0.2)); g.gain.exponentialRampToValueAtTime(0.001, t + dauer); s.connect(f).connect(g).connect(laut); s.start(t, Math.random() * 0.6, dauer + 0.02); }
  },
  /** Diesellok: naehe 0…1, last 0…1, tempo in m/s. Die Drehzahl folgt der Last, nicht dem Tempo, weil der Motor nur den Generator antreibt. */
  diesel(naehe, last) {
    if (!motor) return; const t = c.currentTime, M = motor, zu = (p, w, k) => p.setTargetAtTime(w, t, k), n = 1 + 1.45 * last;
    zu(M.schlag.playbackRate, n, 0.9); zu(M.gs.gain, naehe * (0.42 + 0.4 * last), 0.25); zu(M.ts.frequency, 850 + 1500 * last, 0.6);
    zu(M.luft.frequency, 700 + 900 * last, 0.9); zu(M.gl.gain, naehe * (0.07 + 0.2 * last), 0.5); zu(M.pfeif.frequency, 1150 * n, 1.1); zu(M.gp.gain, naehe * 0.018 * last, 0.6);
  },
};
