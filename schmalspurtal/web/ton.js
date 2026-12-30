// Alle Geräusche werden im Gerät erzeugt, es gibt keine Tondateien.
let c = null, laut = null, rausch = null, brumm = null, summ = null;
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
      const o = c.createOscillator(), f = c.createBiquadFilter(); brumm = c.createGain(); brumm.gain.value = 0;
      o.type = 'sawtooth'; o.frequency.value = 46; f.type = 'lowpass'; f.frequency.value = 190;
      o.connect(f).connect(brumm).connect(laut); o.start(); brumm.osz = o;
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
  diesel(staerke, tempo) { if (brumm) { brumm.gain.setTargetAtTime(staerke * 0.35, c.currentTime, 0.15); brumm.osz.frequency.setTargetAtTime(44 + tempo * 3.4, c.currentTime, 0.2); } },
};
