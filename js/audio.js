// Musique d'ambiance, effets sonores et ronronnement de la planche
let ac = null, master = null, muted = false, hum = null, pad = null;

export function initAudio() {
  if (ac) return;
  try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
  master = ac.createGain(); master.gain.value = 0.9; master.connect(ac.destination);
  pad = ac.createGain(); pad.connect(master);
  const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1400; lp.connect(pad);
  const chords = [[261.6, 329.6, 392, 493.9], [220, 261.6, 329.6, 392], [174.6, 220, 261.6, 329.6], [196, 246.9, 293.7, 392]];
  let k = 0;
  const play = () => {
    const t = ac.currentTime;
    chords[k++ % 4].forEach(f => [0, 3].forEach(det => {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = 'sine'; o.frequency.value = f; o.detune.value = det;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.022, t + 1.4); g.gain.linearRampToValueAtTime(0, t + 4.6);
      o.connect(g); g.connect(lp); o.start(t); o.stop(t + 4.7);
    }));
  };
  play(); setInterval(() => { if (ac.state === 'running') play(); }, 4000);

  // Souffle doux de la planche : deux oscillateurs filtrés
  const o = ac.createOscillator(), o2 = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain();
  o.type = 'triangle'; o2.type = 'sine'; o.frequency.value = 90; o2.frequency.value = 181;
  f.type = 'lowpass'; f.frequency.value = 500; g.gain.value = 0;
  o.connect(f); o2.connect(f); f.connect(g); g.connect(master); o.start(); o2.start();
  hum = { o, o2, f, g };
}

export function toggleMute() {
  initAudio(); muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.9;
  return muted;
}

export function tone(freqs, type = 'sine', gap = 0.07, dur = 0.6, vol = 0.12) {
  if (!ac) return;
  const t0 = ac.currentTime;
  freqs.forEach((f, i) => {
    const o = ac.createOscillator(), g = ac.createGain(), t = t0 + i * gap;
    o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur);
  });
}

// Bruit de pas façon vieux jeu 8 bits : « tic » de bruit granuleux (échantillons tenus, comme une puce de console)
// et petit bip carré, avec deux notes qui alternent d'un pied à l'autre. hard : sol lisse (un cran plus aigu)
let noiseBuf = null, foot = 0;
export function step(hard, loud) {
  if (!ac) return;
  if (!noiseBuf) {
    noiseBuf = ac.createBuffer(1, Math.floor(ac.sampleRate * 0.08), ac.sampleRate);
    const d = noiseBuf.getChannelData(0), hold = Math.floor(ac.sampleRate / 6000); let v = 0;
    for (let i = 0; i < d.length; i++) { if (i % hold === 0) v = Math.random() < 0.5 ? -1 : 1; d[i] = v; }
  }
  foot ^= 1;
  const t = ac.currentTime, v = loud ? 0.008 : 0.018;   // en courant, les pas s’enchaînent vite : beaucoup plus bas
  const n = ac.createBufferSource(); n.buffer = noiseBuf; n.playbackRate.value = hard ? 1 : 0.6;
  const ng = ac.createGain(); ng.gain.setValueAtTime(v * 0.8, t); ng.gain.setValueAtTime(v * 0.4, t + 0.015); ng.gain.setValueAtTime(0, t + 0.035);   // enveloppe en marches, très « puce »
  n.connect(ng); ng.connect(master); n.start(t); n.stop(t + 0.05);
  const o = ac.createOscillator(), og = ac.createGain(); o.type = 'square';
  o.frequency.setValueAtTime((hard ? 196 : 147) * (foot ? 1 : 0.89), t); o.frequency.setValueAtTime((hard ? 131 : 98) * (foot ? 1 : 0.89), t + 0.02);
  og.gain.setValueAtTime(v * 0.45, t); og.gain.setValueAtTime(v * 0.2, t + 0.02); og.gain.setValueAtTime(0, t + 0.045);
  o.connect(og); og.connect(master); o.start(t); o.stop(t + 0.05);
}

// Petite voix « babillage » : syllabes très courtes, voyelles filtrées, intonation qui monte puis retombe
export function babble(n = 7, base = 520) {
  if (!ac) initAudio();   // le salut peut être le tout premier geste de la page
  if (!ac) return;
  const t0 = ac.currentTime + 0.02, vowels = [[700, 1200], [400, 2000], [300, 2400], [500, 900], [600, 1700]];
  for (let i = 0; i < n; i++) {
    const t = t0 + i * 0.085, f = base * (1 + 0.25 * Math.sin(i / (n - 1) * Math.PI)) * (0.88 + Math.random() * 0.24);
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = 'square'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 1.12, t + 0.06);
    // Deux formants de la voyelle tirée au hasard : donne le côté « parole » plutôt qu'un simple bip
    const [f1, f2] = vowels[Math.floor(Math.random() * vowels.length)];
    const b1 = ac.createBiquadFilter(), b2 = ac.createBiquadFilter(); b1.type = b2.type = 'bandpass';
    b1.frequency.value = f1; b2.frequency.value = f2; b1.Q.value = 6; b2.Q.value = 8;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
    o.connect(b1); o.connect(b2); b1.connect(g); b2.connect(g); g.connect(master);
    o.start(t); o.stop(t + 0.08);
  }
}

export function bloop(f0 = 320, f1 = 720, vol = 0.08, dur = 0.2) {
  if (!ac) return;
  const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime;
  o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur * 0.75);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
}

export function setHum(level, speed) {
  if (!hum) return;
  const t = ac.currentTime;
  hum.g.gain.setTargetAtTime(muted ? 0 : level, t, 0.12);
  hum.o.frequency.setTargetAtTime(80 + speed * 4, t, 0.1);
  hum.o2.frequency.setTargetAtTime(161 + speed * 8, t, 0.1);
  hum.f.frequency.setTargetAtTime(350 + speed * 45, t, 0.1);
}

// Sortie partagée pour le mini-jeu de guitare, et coupure de la nappe d'ambiance pendant qu'on joue
export const audioOut = () => ac && { ac, out: master };
export function duck(on) {
  if (pad) pad.gain.setTargetAtTime(on ? 0 : 1, ac.currentTime, 0.3);
}
