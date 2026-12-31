// Alle Geräusche werden im Gerät erzeugt, es gibt keine Tondateien.
let c = null, laut = null, rausch = null, motor = null, summ = null;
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
      laut = c.createGain(); laut.gain.value = this.an ? 0.6 : 0; laut.connect(c.destination);
      rausch = c.createBuffer(1, c.sampleRate, c.sampleRate);
      const d = rausch.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      // Dieselmotor: Zündschläge, Lüfter und Turbolader, Rollgeräusch der Wagen
      const kette = (q, ...k) => k.reduce((a, b) => a.connect(b), q).connect(laut), filter = (art, hz, gute = 0.7, db = 0) => { const f = c.createBiquadFilter(); f.type = art; f.frequency.value = hz; f.Q.value = gute; f.gain.value = db; return f; }, stumm = () => { const g = c.createGain(); g.gain.value = 0; return g; }, schleife = b => { const q = c.createBufferSource(); q.buffer = b; q.loop = true; q.start(); return q; };
      motor = { schlag: schleife(zuendungen(c)), gs: stumm(), ts: filter('lowpass', 900), luft: filter('bandpass', 900, 0.6), gl: stumm(), pfeif: c.createOscillator(), gp: stumm(), roll: filter('bandpass', 380, 0.5), gr: stumm() };
      kette(motor.schlag, filter('highpass', 70), filter('peaking', 420, 0.8, 7), motor.ts, motor.gs); kette(schleife(rausch), motor.luft, motor.gl); motor.pfeif.start(); kette(motor.pfeif, motor.gp); kette(schleife(rausch), motor.roll, motor.gr);
      const w = c.createOscillator(), k = c.createBiquadFilter(); summ = c.createGain(); summ.gain.value = 0; w.type = 'triangle'; w.frequency.value = 160; k.type = 'lowpass'; k.frequency.value = 900; w.connect(k).connect(summ).connect(laut); w.start(); summ.osz = w;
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
  pfiff(art) { if (art === 'dampf') { this.klang([880, 1108, 1320], 0.9, 0.07, 'triangle'); this.stoss(2600, 0.9, 0.12, 2); } else this.klang([311, 370], 0.7, 0.09, 'sawtooth'); },
  muenze() { this.klang([1318], 0.12, 0.05); this.klang([1760], 0.22, 0.05, 'sine', 0.08); },
  bauen() { this.stoss(420, 0.12, 0.5, 2); setTimeout(() => this.stoss(1500, 0.09, 0.3, 6), 90); },
  klick() { this.stoss(1900, 0.05, 0.22, 5); },
  /** Fahrmotoren und Rollen eines Elektrozugs. */
  strom(staerke, tempo) { if (summ) { summ.gain.setTargetAtTime(staerke * 0.09, c.currentTime, 0.2); summ.osz.frequency.setTargetAtTime(140 + (tempo * 26) % 420 + tempo * 6, c.currentTime, 0.25); } },
  /** Diesellok: naehe 0…1, last 0…1, tempo in m/s. Die Drehzahl folgt der Last, nicht dem Tempo, weil der Motor nur den Generator antreibt. */
  diesel(naehe, last, tempo) {
    if (!motor) return; const t = c.currentTime, M = motor, zu = (p, w, k) => p.setTargetAtTime(w, t, k), n = 1 + 1.45 * last;
    zu(M.schlag.playbackRate, n, 0.9); zu(M.gs.gain, naehe * (0.42 + 0.4 * last), 0.25); zu(M.ts.frequency, 850 + 1500 * last, 0.6);
    zu(M.luft.frequency, 700 + 900 * last, 0.9); zu(M.gl.gain, naehe * (0.07 + 0.2 * last), 0.5); zu(M.pfeif.frequency, 1150 * n, 1.1); zu(M.gp.gain, naehe * 0.018 * last, 0.6);
    zu(M.roll.frequency, 260 + tempo * 14, 0.4); zu(M.gr.gain, naehe * Math.min(1, tempo / 30) * 0.3, 0.3);
  },
};
