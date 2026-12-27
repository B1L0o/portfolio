// Mini-jeu de rythme sur la scène du magasin : des bulles descendent sur 4 couloirs,
// on les frappe au bon moment pour jouer un riff léger par-dessus une petite rythmique
import { THREE, FLOOR, clamp } from './core.js';
import { camera } from './scene.js';
import { setPointScale } from './particles.js';
import { audioOut, duck, bloop } from './audio.js';
import { howTo, countdown, isCounting } from './intro.js';
import { input } from './input.js';
import { P, spinG } from './player.js';
import { rig, snapCamera } from './camera.js';
import { STAGE, standGuitar, electricGuitar, PIANO } from './world/shop.js';
import { bubbleBurst } from './bubbles.js';
import { addPOI } from './interact.js';

const $ = id => document.getElementById(id);
const cv = $('riff'), g2 = cv.getContext('2d');

// ---------- Morceaux : deux écrits à la main, huit composés par un petit générateur (graines fixes).
// À chaque partie, un morceau est tiré au hasard (jamais deux fois de suite le même).
const LANES = 4, COLORS = ['#2bd94a', '#ff3b3b', '#ffd21e', '#2a8cff'], DARK = ['#0f6b22', '#8a1212', '#9a7400', '#0d3f8a'], LOOK = 1.7;   // vert, rouge, jaune, bleu (façon Guitar Hero)
const NOTE_NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'], SCALE = [0, 2, 4, 5, 7, 9, 11];

// Le riff de guitare d'origine (sol majeur) et le morceau synthé (ré majeur)
const AERO_A = [
  ['G', [[0, 67], [0.5, 71], [1, 74], [1.5, 71], [2, 76], [3, 74]]],
  ['D', [[0, 66], [0.5, 69], [1, 74], [1.5, 69], [2.5, 76], [3, 74]]],
  ['Em', [[0, 64], [0.5, 67], [1, 71], [1.5, 67], [2, 74], [2.5, 71], [3, 67]]],
  ['C', [[0, 64], [0.5, 67], [1, 72], [2, 76], [3, 74], [3.5, 71]]]
];
const AERO = {
  name: 'Aero Riff', key: 7, bpm: 112, lead: 'guitar', pad: 'strum',
  chords: { G: [43, [55, 59, 62, 67]], D: [38, [50, 57, 62, 66]], Em: [40, [52, 59, 64, 67]], C: [36, [48, 55, 60, 64]] },
  bars: [...AERO_A, ...AERO_A.slice(0, 3), ['C', [[0, 64], [0.5, 67], [1, 72], [1.5, 76], [2, 79], [3, 74]]],
    ['G', [[0, 79], [0.5, 76], [1, 74], [1.5, 71], [2, 74], [2.5, 76], [3, 79]]],
    ['D', [[0, 78], [0.5, 76], [1, 74], [1.5, 69], [2, 74], [3, 78]]],
    ['Em', [[0, 76], [0.5, 74], [1, 71], [1.5, 67], [2, 71], [2.5, 74], [3, 76], [3.5, 79]]],
    ['C', [[0, 76], [1, 72], [1.5, 76], [2, 79], [3, 74]]], ['G', [[0, 79]]]]
};
const SKY_A = [
  ['D', [[0, 78], [0.5, 81], [1, 85], [1.5, 81], [2, 86], [3, 85]]],
  ['Bm', [[0, 83], [0.5, 78], [1, 81], [1.5, 83], [2.5, 86], [3, 83]]],
  ['G', [[0, 79], [0.5, 83], [1, 86], [1.5, 83], [2, 88], [3, 86]]],
  ['A', [[0, 85], [0.5, 81], [1, 76], [2, 81], [2.5, 83], [3, 85]]]
];
const CRYSTAL = {
  name: 'Crystal Sky', key: 2, bpm: 104, lead: 'bell', pad: 'pad',
  chords: { D: [38, [62, 66, 69, 73]], Bm: [35, [59, 62, 66, 69]], G: [43, [55, 59, 62, 66]], A: [45, [57, 64, 69, 71]] },
  bars: [...SKY_A, ...SKY_A.slice(0, 3), ['A', [[0, 81], [0.5, 85], [1, 88], [2, 86], [3, 85], [3.5, 83]]],
    ['D', [[0, 86], [0.5, 85], [1, 81], [1.5, 78], [2, 81], [2.5, 85], [3, 86]]],
    ['Bm', [[0, 83], [0.5, 81], [1, 78], [1.5, 74], [2, 78], [3, 83]]],
    ['G', [[0, 79], [0.5, 83], [1, 86], [1.5, 88], [2, 86], [2.5, 83], [3, 79], [3.5, 83]]],
    ['A', [[0, 85], [1, 81], [1.5, 85], [2, 88], [3, 86]]], ['D', [[0, 86]]]]
};

// Générateur : accords sur les degrés de la gamme majeure, mélodie qui vise les notes de l'accord sur les temps forts
// et avance par petits pas ailleurs. prog : 8 degrés (0 = I … 5 = vi), 4 pour le thème et 4 pour le pont.
const RHYTHMS = [[0, 0.5, 1, 1.5, 2, 3], [0, 1, 1.5, 2, 2.5, 3], [0, 0.5, 1, 2, 2.5, 3, 3.5], [0, 1, 2, 2.5, 3], [0, 0.5, 1.5, 2, 3], [0, 0.5, 1, 1.5, 2, 2.5, 3], [0, 1, 1.5, 2, 3, 3.5]];
function compose({ name, key, bpm, lead, pad, prog, seed }) {
  let sd = seed; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647, pick = a => a[Math.floor(rnd() * a.length)];
  const deg = (d, k) => SCALE[(d + k) % 7] + 12 * Math.floor((d + k) / 7);
  const chords = {};
  for (const d of new Set(prog)) {
    let bass = 36 + key + SCALE[d]; if (bass > 47) bass -= 12;
    let voicing = [0, 2, 4, 6].map(k => 48 + key + deg(d, k)); while (voicing[0] < 52) voicing = voicing.map(m => m + 12);
    chords[d] = [bass, voicing];
  }
  const tones = [];
  for (let m = 71; m <= 88; m++) if (SCALE.includes(((m - key) % 12 + 12) % 12)) tones.push(m);
  const ct = d => tones.filter(m => [0, 2, 4].some(k => ((m - key - SCALE[(d + k) % 7]) % 12 + 12) % 12 === 0));
  let prev = pick(ct(prog[0]));
  const bar = (d, endTonic = false) => {
    const rh = pick(RHYTHMS), notes = [];
    rh.forEach((b, i) => {
      const strong = b === 0 || b === 2, last = endTonic && i === rh.length - 1;
      const pool = last ? ct(0) : strong ? ct(d) : tones;
      const target = prev + (Math.floor(rnd() * 5) - 2) * 2 + (80 - prev) * 0.35;   // petits pas, ramenés vers le milieu
      let best = pool[0]; for (const m of pool) if (Math.abs(m - target) < Math.abs(best - target) || (Math.abs(m - target) === Math.abs(best - target) && rnd() < 0.5)) best = m;
      if (best === prev && !strong && rnd() < 0.6) best = pool[Math.min(pool.length - 1, pool.indexOf(best) + (rnd() < 0.5 ? -1 : 1))] ?? best;
      notes.push([b, best]); prev = best;
    });
    return [d, notes];
  };
  const A = prog.slice(0, 4).map(d => bar(d)), B = prog.slice(4).map((d, i) => bar(d, i === 3));
  const A2 = [...A.slice(0, 3), bar(prog[3])];
  const top = ct(0).filter(m => m >= 79)[0] || ct(0).pop();
  return { name, key, bpm, lead, pad, chords, bars: [...A, ...A2, ...B, [0, [[0, top]]]] };
}
const SONGS = [AERO, CRYSTAL, ...[
  { name: 'Bubble Lagoon', key: 5, bpm: 96, lead: 'marimba', pad: 'pad', prog: [0, 5, 3, 4, 3, 0, 1, 4], seed: 11 },
  { name: 'Neon Tide', key: 9, bpm: 118, lead: 'saw', pad: 'pad', prog: [0, 4, 5, 3, 1, 4, 0, 4], seed: 23 },
  { name: 'Glass Garden', key: 4, bpm: 100, lead: 'bell', pad: 'keys', prog: [3, 4, 2, 5, 1, 4, 0, 0], seed: 37 },
  { name: 'Sunny Pixels', key: 0, bpm: 124, lead: 'square', pad: 'keys', prog: [0, 3, 4, 3, 5, 3, 1, 4], seed: 41 },
  { name: 'Aqua Drive', key: 10, bpm: 110, lead: 'guitar', pad: 'strum', prog: [0, 5, 1, 4, 3, 4, 0, 5], seed: 53 },
  { name: 'Cloud Hopper', key: 7, bpm: 92, lead: 'marimba', pad: 'keys', prog: [0, 2, 3, 4, 5, 2, 3, 4], seed: 67 },
  { name: 'Skyline Breeze', key: 2, bpm: 116, lead: 'saw', pad: 'strum', prog: [5, 3, 0, 4, 5, 3, 1, 4], seed: 79 },
  { name: 'Jelly Jam', key: 3, bpm: 106, lead: 'square', pad: 'pad', prog: [0, 4, 3, 4, 1, 5, 3, 4], seed: 97 }
].map(compose)];

// Morceau en cours : partition, évènements d'accompagnement, couloirs
let song = SONGS[0], BPM, BEAT, BAR, CHART = [], EVENTS = [], pitches = [], END_T = 0, lastSong = -1;
function loadSong(sg) {
  song = sg; BPM = sg.bpm; BEAT = 60 / BPM; BAR = 4 * BEAT;
  pitches = [...new Set(sg.bars.flatMap(([, ns]) => ns.map(n => n[1])))].sort((a, b) => a - b);
  // Couloirs : grave à gauche, aigu à droite, seuils aux quartiles des notes jouées (couloirs à peu près équilibrés)
  const all = sg.bars.flatMap(([, ns]) => ns.map(n => n[1])).sort((a, b) => a - b);
  const cuts = [1, 2, 3].map(k => all[Math.floor(all.length * k / 4)]);
  const laneOf = m => cuts.filter((c, i) => m >= c && (i === 0 || c > cuts[i - 1] || m > c)).length;
  CHART = []; EVENTS = [];
  sg.bars.forEach(([ch, ns], i) => {
    const t0 = (i + 1) * BAR, [root, chord] = sg.chords[ch], last = i === sg.bars.length - 1, busy = i >= 8;
    ns.forEach(([b, m]) => CHART.push({ t: t0 + b * BEAT, m, lane: laneOf(m) }));
    if (last) { EVENTS.push([t0, 'kick'], [t0, 'crash'], [t0, 'chord', chord, 0.09], [t0, 'bass', root, BEAT * 3]); return; }
    EVENTS.push([t0, 'chord', chord, 0.06], [t0 + 2 * BEAT, 'chord', chord, 0.04]);
    [[0, 0], [1, 0], [1.5, 12], [2, 0], [3, 7], [3.5, 12]].forEach(([b, o]) => EVENTS.push([t0 + b * BEAT, 'bass', root + o, BEAT * 0.45]));
    [0, 2].concat(busy ? [2.5] : []).forEach(b => EVENTS.push([t0 + b * BEAT, 'kick']));
    [1, 3].forEach(b => EVENTS.push([t0 + b * BEAT, 'snare']));
    for (let b = 0; b < 4; b += 0.5) EVENTS.push([t0 + b * BEAT, 'hat', b % 1 ? 0.025 : 0.045]);
  });
  for (let b = 0; b < 4; b++) EVENTS.push([b * BEAT, 'stick']);
  EVENTS.sort((a, b) => a[0] - b[0]);
  END_T = CHART[CHART.length - 1].t + 2.2;
  if (echo) echo.delayTime.value = BEAT * 0.75;
}
function pickSong() {
  let i; do { i = Math.floor(Math.random() * SONGS.length); } while (i === lastSong && SONGS.length > 1);
  lastSong = i;
  // Au piano : même partition, mélodie et accords joués au piano
  loadSong(S.mode === 'piano' ? { ...SONGS[i], lead: 'piano', pad: 'piano' } : SONGS[i]);
}
let echo = null;
loadSong(SONGS[0]);
const WIN = { perfect: 0.06, good: 0.13 };

// ---------- Synthé : cloches FM, nappes, basse ronde, batterie légère ----------
let au = null, lead = null, back = null, noise = null;
const live = new Set();
function setupAudio() {
  const o = audioOut(); if (!o) return null;
  if (lead) return o;
  const { ac, out } = o;
  back = ac.createGain(); back.gain.value = 0.85; back.connect(out);
  lead = ac.createGain(); lead.gain.value = 1; lead.connect(out);
  // Écho léger sur la mélodie
  const dl = ac.createDelay(1), fb = ac.createGain(), wet = ac.createGain();
  dl.delayTime.value = BEAT * 0.75; fb.gain.value = 0.25; wet.gain.value = 0.2; echo = dl;
  lead.connect(dl); dl.connect(fb); fb.connect(dl); dl.connect(wet); wet.connect(out);
  noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
  const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return o;
}
function track(node, end) { live.add(node); node.onended = () => live.delete(node); node.stop(end); }
function env(ac, when, vol, dur, dest) {
  const g = ac.createGain(); g.gain.setValueAtTime(vol, when); g.gain.exponentialRampToValueAtTime(0.0001, when + dur); g.connect(dest); return g;
}
// Guitare : corde pincée (Karplus-Strong), comme le riff d'origine
const strings = new Map();
function string(ac, m) {
  if (strings.has(m)) return strings.get(m);
  const sr = ac.sampleRate, N = Math.round(sr / hz(m) + 0.5), len = Math.floor(sr * 1.8);
  const buf = ac.createBuffer(1, len, sr), d = buf.getChannelData(0);
  let lp = 0;
  for (let i = 0; i < N; i++) { lp = lp * 0.55 + (Math.random() * 2 - 1) * 0.45; d[i] = lp; }   // bruit adouci : attaque moins métallique
  for (let i = N; i < len; i++) d[i] = 0.996 * 0.5 * (d[i - N] + d[i - N + 1]);
  strings.set(m, buf);
  return buf;
}
function guitar(m, when, vol, dest, mute) {
  const { ac } = au, s = ac.createBufferSource(), f = ac.createBiquadFilter();
  s.buffer = string(ac, m); f.type = 'lowpass'; f.frequency.value = mute ? 700 : 4500;
  s.connect(f); f.connect(env(ac, when, vol, mute ? 0.12 : 1.7, dest)); s.start(when); track(s, when + 1.8);
}
// Marimba : sinus court et un partiel ×4 qui s'éteint très vite
function marimba(m, when, vol, dest, mute) {
  const { ac } = au, f = hz(m), dur = mute ? 0.1 : 0.7;
  [[1, 1, dur], [4, 0.25, 0.12]].forEach(([r, v, d]) => { const o = ac.createOscillator(); o.type = 'sine'; o.frequency.value = f * r; o.connect(env(ac, when, vol * v, d, dest)); o.start(when); track(o, when + d + 0.05); });
}
// Lead synthé doux : dent de scie filtrée qui s'ouvre puis se referme, petit vibrato
function sawLead(m, when, vol, dest, mute) {
  const { ac } = au, o = ac.createOscillator(), f = ac.createBiquadFilter(), dur = mute ? 0.1 : 0.8;
  o.type = 'sawtooth'; o.frequency.value = hz(m);
  const vib = ac.createOscillator(), vd = ac.createGain(); vib.frequency.value = 5.5; vd.gain.value = 3; vib.connect(vd); vd.connect(o.detune);
  f.type = 'lowpass'; f.Q.value = 3; f.frequency.setValueAtTime(600, when); f.frequency.exponentialRampToValueAtTime(3200, when + 0.04); f.frequency.exponentialRampToValueAtTime(900, when + dur);
  o.connect(f); f.connect(env(ac, when, vol * 0.45, dur, dest));
  [o, vib].forEach(x => { x.start(when); track(x, when + dur + 0.05); });
}
// Pixels : onde carrée filtrée, très courte (façon console)
function square(m, when, vol, dest, mute) {
  const { ac } = au, o = ac.createOscillator(), f = ac.createBiquadFilter(), dur = mute ? 0.08 : 0.35;
  o.type = 'square'; o.frequency.value = hz(m); f.type = 'lowpass'; f.frequency.value = 2600;
  o.connect(f); f.connect(env(ac, when, vol * 0.35, dur, dest)); o.start(when); track(o, when + dur + 0.05);
}
// Piano : quelques harmoniques qui s'éteignent d'autant plus vite qu'elles sont aiguës, attaque nette
function piano(m, when, vol, dest, mute) {
  const { ac } = au, f = hz(m), dur = mute ? 0.15 : 2.2;
  [[1, 1, 1], [2, 0.45, 0.6], [3, 0.22, 0.4], [4.02, 0.12, 0.25], [5.03, 0.06, 0.15]].forEach(([r, v, d]) => {
    const o = ac.createOscillator(); o.type = 'sine'; o.frequency.value = f * r;
    const g = ac.createGain(); g.gain.setValueAtTime(0.0001, when); g.gain.exponentialRampToValueAtTime(vol * v * 0.8, when + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur * d); o.connect(g); g.connect(dest);
    o.start(when); track(o, when + dur * d + 0.05);
  });
}
// Instrument de la mélodie selon le morceau
function pluck(m, when, vol, dest = lead, mute = false) {
  ({ guitar, marimba, saw: sawLead, square, bell, piano })[song.lead](m, when, vol, dest, mute);
}
// Cloche FM cristalline (porteuse + modulateur ×3,5 qui s'éteint vite) avec une octave douce au-dessus
function bell(m, when, vol, dest = lead, mute = false) {
  const { ac } = au, f = hz(m), dur = mute ? 0.12 : 1.4;
  const car = ac.createOscillator(), mod = ac.createOscillator(), idx = ac.createGain();
  car.type = 'sine'; car.frequency.value = f; mod.type = 'sine'; mod.frequency.value = f * 3.5;
  idx.gain.setValueAtTime(f * (mute ? 0.6 : 2.2), when); idx.gain.exponentialRampToValueAtTime(f * 0.05, when + 0.35);
  mod.connect(idx); idx.connect(car.frequency);
  const out = env(ac, when, vol * 0.9, dur, dest); car.connect(out);
  const air = ac.createOscillator(); air.type = 'triangle'; air.frequency.value = f * 2;
  air.connect(env(ac, when, vol * 0.12, dur * 0.6, dest));
  [car, mod, air].forEach(o => { o.start(when); track(o, when + dur + 0.05); });
}
// Nappe aérienne : deux dents de scie désaccordées, filtre doux, attaque lente
function pad(chord, when, vol, dur) {
  const { ac } = au, f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1500; f.Q.value = 0.5;
  const g = ac.createGain(); g.gain.setValueAtTime(0.0001, when); g.gain.linearRampToValueAtTime(vol, when + 0.25);
  g.gain.setValueAtTime(vol, when + dur - 0.2); g.gain.exponentialRampToValueAtTime(0.0001, when + dur + 0.4);
  f.connect(g); g.connect(back);
  chord.forEach(m => [-6, 6].forEach(dt => { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(m); o.detune.value = dt; o.connect(f); o.start(when); track(o, when + dur + 0.5); }));
}
function noiseHit(when, vol, dur, type, freq) {
  const { ac } = au, s = ac.createBufferSource(), f = ac.createBiquadFilter();
  s.buffer = noise; f.type = type; f.frequency.value = freq;
  s.connect(f); f.connect(env(ac, when, vol, dur, back)); s.start(when, Math.random() * 0.5); track(s, when + dur + 0.05);
}
function osc(type, f0, f1, when, vol, dur, lpf = 0) {
  const { ac } = au, o = ac.createOscillator();
  o.type = type; o.frequency.setValueAtTime(f0, when); if (f1) o.frequency.exponentialRampToValueAtTime(f1, when + dur * 0.4);
  let n = o;
  if (lpf) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lpf; o.connect(f); n = f; }
  n.connect(env(ac, when, vol, dur, back)); o.start(when); track(o, when + dur + 0.05);
}
const hz = m => 440 * Math.pow(2, (m - 69) / 12);
function play([, kind, a, b], when) {
  if (kind === 'kick') osc('sine', 150, 45, when, 0.32, 0.3);
  else if (kind === 'snare') { noiseHit(when, 0.09, 0.14, 'bandpass', 2400); osc('sine', 330, 0, when, 0.04, 0.06); }   // claquement léger
  else if (kind === 'hat') noiseHit(when, a, 0.04, 'highpass', 7500);
  else if (kind === 'stick') noiseHit(when, 0.08, 0.03, 'bandpass', 3500);
  else if (kind === 'crash') noiseHit(when, 0.1, 1.6, 'highpass', 4000);
  else if (kind === 'bass') osc('triangle', hz(a), 0, when, 0.16, b, 600);
  else if (kind === 'chord') {
    if (song.pad === 'strum') a.forEach((m, i) => guitar(m, when + i * 0.014, b, back, false));
    else if (song.pad === 'keys') a.forEach(m => bell(m, when, b * 0.45, back, false));
    else if (song.pad === 'piano') a.forEach((m, i) => piano(m - 12, when + i * 0.01, b * 0.7, back, false));
    else pad(a, when, b * 0.5, BEAT * 1.9);
  }
}

// ---------- État ----------
const S = { mode: 'guitar', on: false, start: 0, ei: 0, first: 0, score: 0, combo: 0, best: 0, perfect: 0, good: 0, miss: 0, ended: false, strum: 0 };
let notes = [];
const pressed = new Array(LANES).fill(false), flash = new Array(LANES).fill(0), press = new Array(LANES).fill(0), fx = [];   // press : enfoncement animé 0 → 1
// Horloge du jeu indépendante de l'audio (qui peut rester suspendu) ; les sons sont calés dessus à l'envoi
const clockNow = () => performance.now() / 1000;
const songTime = () => clockNow() - S.start;
export const isRiffing = () => S.on;

// Lumo tient la guitare pendant le jeu
// Repère de la scène : f vers le public, sd sur le côté (droite vue du public)
const F = [Math.sin(STAGE.face), Math.cos(STAGE.face)], SD = [F[1], -F[0]];
export const STAGE_FRONT = [STAGE.x + F[0] * 3.2, STAGE.z + F[1] * 3.2];
const held = new THREE.Group(); held.position.set(0, 0.05, 0.6); held.rotation.set(0, 0.15, -1.1); held.visible = false; spinG.add(held);
{ const gg = electricGuitar(8); gg.position.y = -0.3; held.add(gg); }   // la même guitare électrique que sur le pied

function begin() {
  pickSong();   // un morceau au hasard à chaque partie
  au = setupAudio();
  if (au && au.ac.state === 'suspended') au.ac.resume();
  for (const n of live) { try { n.stop(); } catch (e) { /* déjà arrêté */ } }
  live.clear();
  notes = CHART.map(n => ({ ...n, done: false, res: 0 }));
  Object.assign(S, { start: clockNow() + 0.5, ei: 0, first: 0, score: 0, combo: 0, best: 0, perfect: 0, good: 0, miss: 0, ended: false });
  fx.length = 0;
}
export function enterRiff(mode = 'guitar') {
  S.mode = mode; S.on = true; begin();
  if (mode === 'piano') { P.pos.set(PIANO.x, FLOOR, PIANO.z); P.face = PIANO.face; held.visible = false; }
  else { P.pos.set(STAGE.x, STAGE.y, STAGE.z); P.face = STAGE.face; standGuitar.visible = false; held.visible = true; }
  P.vx = P.vz = P.vy = 0;
  camera.fov = 50; camera.updateProjectionMatrix(); setPointScale();
  cv.hidden = false; $('riffUI').hidden = false; document.body.classList.add('riff'); resize();
  duck(true);
}
export function exitRiff() {
  S.on = false;
  for (const n of live) { try { n.stop(); } catch (e) { /* déjà arrêté */ } }
  live.clear();
  standGuitar.visible = true; held.visible = false;
  if (S.mode === 'piano') { P.pos.set(PIANO.x - Math.sin(PIANO.face) * 1.4, FLOOR, PIANO.z - Math.cos(PIANO.face) * 1.4); P.face = PIANO.face + Math.PI; }
  else { P.pos.set(STAGE_FRONT[0], FLOOR, STAGE_FRONT[1]); P.face = STAGE.face + Math.PI; }
  rig.yaw = P.face + Math.PI; rig.pitch = 0.24; snapCamera(P.pos);
  camera.fov = rig.fov; camera.updateProjectionMatrix(); setPointScale();
  cv.hidden = true; $('riffUI').hidden = true; document.body.classList.remove('riff');
  duck(false); bloop(700, 200, 0.06, 0.3);
}
addPOI({ x: STAGE.x + F[0] * 2.8, y: FLOOR, z: STAGE.z + F[1] * 2.8, r: 2.2, label: 'Guitar · play the riff', labelPos: [STAGE.x + F[0] * 1.7, FLOOR + 2.8, STAGE.z + F[1] * 1.7], facing: STAGE.face, size: 1.9, open: () => { howTo('guitar', () => { enterRiff(); countdown({ live: isRiffing }); }); return null; } });
addPOI({ x: PIANO.x - Math.sin(PIANO.face) * 0.9, y: FLOOR, z: PIANO.z - Math.cos(PIANO.face) * 0.9, r: 2.2, label: 'Piano · play', labelPos: [PIANO.x + Math.sin(PIANO.face) * 0.5, FLOOR + 2.4, PIANO.z + Math.cos(PIANO.face) * 0.5], size: 1.6, open: () => { howTo('piano', () => { enterRiff('piano'); countdown({ live: isRiffing }); }); return null; } });
$('riffRestart').addEventListener('click', () => { if (S.on) begin(); });
$('riffLeave').addEventListener('click', () => { if (S.on) exitRiff(); });

// ---------- Frappes ----------
function popText(lane, txt, col) { fx.push({ lane, txt, col, t0: performance.now() / 1000 }); }
function hit(l) {
  pressed[l] = true; flash[l] = 1; S.strum = 1;
  const ts = songTime();
  if (S.ended || ts < 0) return;
  let best = null, bd = WIN.good;
  for (let i = S.first; i < notes.length; i++) {
    const n = notes[i];
    if (n.t - ts > WIN.good) break;
    if (n.done || n.lane !== l) continue;
    const d = Math.abs(n.t - ts);
    if (d <= bd) { bd = d; best = n; }
  }
  if (!best) { if (au) pluck(pitches[Math.min(l * 2, pitches.length - 1)] - 12, au.ac.currentTime, 0.12, lead, true); return; }   // coup dans le vide : corde étouffée
  best.done = true; best.res = bd <= WIN.perfect ? 2 : 1;
  if (best.res === 2) S.perfect++; else S.good++;
  S.combo++; S.best = Math.max(S.best, S.combo);
  S.score += (best.res === 2 ? 100 : 60) * mult();
  if (au) pluck(best.m, au.ac.currentTime, 0.3);
  popText(l, best.res === 2 ? 'Perfect!' : 'Good', COLORS[l]);
  if (S.combo % 16 === 0) bubbleBurst(P.pos.x, P.pos.y + 1.6, P.pos.z, 10, 2.5, 1.5, 0.14, 1);
}
const mult = () => Math.min(4, 1 + Math.floor(S.combo / 8));
const KEYS = { KeyD: 0, KeyF: 1, KeyJ: 2, KeyK: 3, ArrowLeft: 0, ArrowDown: 1, ArrowUp: 2, ArrowRight: 3, Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3 };
addEventListener('keydown', e => {
  if (!S.on) return;
  const l = KEYS[e.code];
  if (l == null) return;
  e.preventDefault();
  if (!e.repeat && !isCounting()) hit(l);
});
addEventListener('keyup', e => { const l = KEYS[e.code]; if (l != null) pressed[l] = false; });
const touchLane = new Map();
cv.addEventListener('pointerdown', e => {
  const l = laneAt(e.clientX, e.clientY); if (l < 0) return;
  e.preventDefault(); touchLane.set(e.pointerId, l); hit(l);
});
const release = e => { const l = touchLane.get(e.pointerId); if (l != null) { pressed[l] = false; touchLane.delete(e.pointerId); } };
cv.addEventListener('pointerup', release); cv.addEventListener('pointercancel', release);

// ---------- Boucle ----------
const camPos = new THREE.Vector3(), camAim = new THREE.Vector3();
export function riffPose() { return S.on ? { bob: S.bob || 0, strum: S.strum } : null; }
export function updateRiff(dt, t) {
  if (isCounting()) S.start = clockNow() + 0.5;   // le morceau attend la fin du compte à rebours
  const ts = songTime();
  while (S.ei < EVENTS.length && EVENTS[S.ei][0] < ts + 0.2) { const ev = EVENTS[S.ei++]; if (au) play(ev, au.ac.currentTime + Math.max(ev[0] - ts, 0)); }
  // Bulles ratées
  for (let i = S.first; i < notes.length; i++) {
    const n = notes[i];
    if (n.t - ts > -WIN.good) break;
    if (!n.done) { n.done = true; n.res = -1; S.miss++; S.combo = 0; popText(n.lane, 'Miss', '#ff7a9a'); }
  }
  while (S.first < notes.length && notes[S.first].done) S.first++;
  if (!S.ended && ts > END_T) {
    S.ended = true;
    if (acc() >= 0.7 && au) [0, 4, 7, 12].forEach((o, i) => pluck(72 + song.key + o, au.ac.currentTime + i * 0.09, 0.22));
    bubbleBurst(P.pos.x, P.pos.y + 1.4, P.pos.z, 24, 3.5, 2, 0.16, 1.4);
  }
  if (S.ended && input.interact && ts > END_T + 1) begin();   // F (aussi une touche de jeu) : petit délai avant de rejouer

  // Lumo bat la mesure, la caméra cadre la scène avec un léger balancement
  const ph = ((ts % BEAT) + BEAT) % BEAT / BEAT;
  S.bob = ts > 0 && !S.ended ? Math.pow(1 - ph, 3) * 0.08 : 0;
  S.strum *= Math.exp(-dt * 10);
  for (let l = 0; l < LANES; l++) flash[l] *= Math.exp(-dt * 8);
  const side = 0.9 + Math.sin(t * 0.3) * 0.25;
  if (S.mode === 'piano') {   // derrière le pianiste, côté intérieur du magasin, le clavier à gauche de la piste
    camPos.set(PIANO.cam[0], FLOOR + 4.2 + Math.sin(t * 0.4) * 0.08, PIANO.cam[1]);
    camAim.set(PIANO.aim[0], FLOOR + 0.9, PIANO.aim[1]);
  } else {
    camPos.set(STAGE.x + F[0] * 5.4 + SD[0] * side, STAGE.y + 1.9 + Math.sin(t * 0.4) * 0.1, STAGE.z + F[1] * 5.4 + SD[1] * side);
    camAim.set(STAGE.x + SD[0] * 1.7, STAGE.y + 1.05, STAGE.z + SD[1] * 1.7);
  }
  camera.position.copy(camPos); camera.lookAt(camAim);
  draw(ts);
}

// ---------- Dessin de la piste (canvas 2D par-dessus la 3D) ----------
let W = 0, Hh = 0, dpr = 1;
function resize() {
  dpr = Math.min(devicePixelRatio || 1, 2); W = innerWidth; Hh = innerHeight;
  cv.width = W * dpr; cv.height = Hh * dpr;
}
addEventListener('resize', () => { if (S.on) resize(); });
const geo = () => {
  const half = Math.min(W * 0.42, 270), cx = W > 900 ? W * 0.58 : W / 2, yHit = Hh * 0.84, yTop = Hh * 0.2;
  const K = 3, sFar = 1 / (1 + K), yh = (yTop - sFar * yHit) / (1 - sFar);
  return { half, cx, yHit, K, yh };
};
function proj(G, X, z) { const s = 1 / (1 + G.K * z); return [G.cx + X * G.half * s, G.yh + (G.yHit - G.yh) * s, s]; }
function laneAt(x, y) {
  if (!S.on || y < Hh * 0.4) return -1;
  const G = geo(), X = (x - G.cx) / G.half;
  return Math.abs(X) > 1.25 ? -1 : clamp(Math.floor((X + 1) * LANES / 2), 0, LANES - 1);
}
const laneX = l => -1 + (l + 0.5) * 2 / LANES;
const acc = () => notes.length ? (S.perfect + S.good * 0.6) / notes.length : 0;

function draw(ts) {
  const c = g2, G = geo();
  c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, Hh);
  // Manche : bois sombre, rails chromés sur les bords
  const [ax, ay] = proj(G, -1.08, -0.1), [bx] = proj(G, 1.08, -0.1), [cx2, cy] = proj(G, 1.08, 1), [dx] = proj(G, -1.08, 1);
  c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, ay); c.lineTo(cx2, cy); c.lineTo(dx, cy); c.closePath();
  const gr = c.createLinearGradient(0, cy, 0, ay); gr.addColorStop(0, 'rgba(8,10,14,.35)'); gr.addColorStop(0.5, 'rgba(18,22,28,.88)'); gr.addColorStop(1, 'rgba(34,40,48,.95)');
  c.fillStyle = gr; c.fill();
  [-1.08, 1.08].forEach(X => { const [x0, y0] = proj(G, X, -0.1), [x1, y1] = proj(G, X, 1); c.lineWidth = 5; c.strokeStyle = '#c9d2da'; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); c.lineWidth = 1.5; c.strokeStyle = '#ffffff'; c.stroke(); });
  // Frettes argentées qui défilent (plus marquées à chaque mesure)
  for (let b = Math.ceil(ts / BEAT); b * BEAT < ts + LOOK; b++) {
    if (b < 0) continue;
    const z = (b * BEAT - ts) / LOOK, [x0, y] = proj(G, -1.08, z), [x1] = proj(G, 1.08, z), sc = 1 / (1 + G.K * z);
    c.globalAlpha = clamp((1 - z) * 3, 0, 1);
    c.strokeStyle = b % 4 === 0 ? '#e8edf2' : '#7d8894'; c.lineWidth = (b % 4 === 0 ? 4 : 2) * sc;
    c.beginPath(); c.moveTo(x0, y); c.lineTo(x1, y); c.stroke();
  }
  c.globalAlpha = 1;
  // Cordes, une par couloir
  for (let l = 0; l < LANES; l++) { const [x0, y0] = proj(G, laneX(l), -0.1), [x1, y1] = proj(G, laneX(l), 1); c.strokeStyle = 'rgba(220,228,236,.45)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); }
  // Pastille en relief : épaisseur sombre, bague noire, couronne colorée, capuchon blanc
  const gem = (x, y, rw, l, cap = true) => {
    const rh = rw * 0.42, th = rw * 0.24;
    c.fillStyle = DARK[l]; c.beginPath(); c.ellipse(x, y + th, rw, rh, 0, 0, 7); c.fill(); c.fillRect(x - rw, y, rw * 2, th);
    c.fillStyle = '#0b0b0d'; c.beginPath(); c.ellipse(x, y, rw, rh, 0, 0, 7); c.fill();
    const cg = c.createLinearGradient(0, y - rh, 0, y + rh); cg.addColorStop(0, '#ffffff'); cg.addColorStop(0.25, COLORS[l]); cg.addColorStop(1, DARK[l]);
    c.fillStyle = cg; c.beginPath(); c.ellipse(x, y, rw * 0.86, rh * 0.86, 0, 0, 7); c.fill();
    if (cap) {
      const wg = c.createLinearGradient(0, y - rh * 0.5, 0, y + rh * 0.5); wg.addColorStop(0, '#ffffff'); wg.addColorStop(1, '#b9c2cc');
      c.fillStyle = wg; c.beginPath(); c.ellipse(x, y - rh * 0.06, rw * 0.46, rh * 0.46, 0, 0, 7); c.fill();
      c.lineWidth = Math.max(1, rw * 0.04); c.strokeStyle = '#2a2f35'; c.stroke();
    }
  };
  const r0 = G.half * 0.2;   // taille de référence des cibles (aussi pour les textes de frappe)
  if (S.mode === 'piano') {
    // Clavier en relief : touches blanches épaisses qui s'abaissent quand on appuie, touches noires surélevées
    const lw = G.half * 2 / LANES;
    for (let l = 0; l < LANES; l++) press[l] += ((pressed[l] ? 1 : 0) - press[l]) * 0.4;
    const quad = (xa, ya, wa, xb, yb, wb) => { c.beginPath(); c.moveTo(xa - wa, ya); c.lineTo(xa + wa, ya); c.lineTo(xb + wb, yb); c.lineTo(xb - wb, yb); c.closePath(); };
    for (let l = 0; l < LANES; l++) {
      const [xa, ya, sa] = proj(G, laneX(l), -0.05), [xb, yb, sb] = proj(G, laneX(l), 0.035), wa = 0.46 * lw * sa, wb = 0.46 * lw * sb;
      const th = lw * 0.2 * sa, down = th * 0.7 * press[l];   // épaisseur de la touche, enfoncement
      c.fillStyle = '#0d1116'; c.fillRect(xa - wa - 2, ya, wa * 2 + 4, th + 3);   // creux du clavier
      const fg = c.createLinearGradient(0, ya + down, 0, ya + th); fg.addColorStop(0, press[l] > 0.3 ? COLORS[l] : '#e6ebf0'); fg.addColorStop(1, press[l] > 0.3 ? DARK[l] : '#9aa6b2');
      c.fillStyle = fg; c.fillRect(xa - wa, ya + down, wa * 2, th - down);   // face avant (épaisseur)
      const tg = c.createLinearGradient(0, yb + down, 0, ya + down);
      if (press[l] > 0.3) { tg.addColorStop(0, '#ffffff'); tg.addColorStop(1, COLORS[l]); } else { tg.addColorStop(0, '#ffffff'); tg.addColorStop(1, '#dde3e9'); }
      quad(xa, ya + down, wa, xb, yb + down, wb); c.fillStyle = tg; c.fill(); c.lineWidth = 1.5; c.strokeStyle = '#8a96a3'; c.stroke();
      const [, yc] = proj(G, laneX(l), 0); c.fillStyle = COLORS[l]; c.fillRect(xa - lw * 0.28 * sa, yc + down - 2, lw * 0.56 * sa, 4);   // repère coloré
      c.fillStyle = press[l] > 0.3 ? '#fff' : '#53606d'; c.font = `bold ${Math.round(lw * 0.16)}px "Varela Round", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('DFJK'[l], xa, ya + down - lw * 0.07);
      if (flash[l] > 0.05) { c.globalAlpha = flash[l] * 0.6; c.fillStyle = COLORS[l]; c.beginPath(); c.ellipse(xa, yc, lw * 0.5, lw * 0.25, 0, 0, 7); c.fill(); c.globalAlpha = 1; }
    }
    for (let l = 0; l < LANES - 1; l++) {   // touches noires, plus hautes, à cheval entre deux couloirs
      const X = -1 + (l + 1) * 2 / LANES, [xa, ya, sa] = proj(G, X, 0.0), [xb, yb, sb] = proj(G, X, 0.035), wa = lw * 0.16 * sa, wb = lw * 0.16 * sb, rise = lw * 0.12 * sa;
      c.fillStyle = '#05070a'; c.fillRect(xa - wa, ya - rise, wa * 2, rise + lw * 0.06 * sa);
      quad(xa, ya - rise, wa, xb, yb - rise, wb); const bg = c.createLinearGradient(0, yb - rise, 0, ya - rise); bg.addColorStop(0, '#3a4350'); bg.addColorStop(1, '#14181d'); c.fillStyle = bg; c.fill();
    }
    // Notes : barres arrondies qui tombent sur les touches
    for (let i = notes.length - 1; i >= S.first - 4 && i >= 0; i--) {
      const n = notes[i], z = (n.t - ts) / LOOK;
      if (z > 1 || z < -0.12 || n.res > 0) continue;
      const za = Math.max(z, -0.12), zb = za + 0.07, [x, ya, sa] = proj(G, laneX(n.lane), za), [, yb, sb] = proj(G, laneX(n.lane), zb);
      const wa = lw * 0.36 * sa, wb = lw * 0.36 * sb;
      c.globalAlpha = n.res < 0 ? 0.35 : clamp((1 - z) * 4, 0, 1);
      const bgr = c.createLinearGradient(x - wa, 0, x + wa, 0); bgr.addColorStop(0, DARK[n.lane]); bgr.addColorStop(0.35, COLORS[n.lane]); bgr.addColorStop(0.6, '#ffffff'); bgr.addColorStop(1, COLORS[n.lane]);
      c.beginPath(); c.moveTo(x - wa, ya); c.lineTo(x + wa, ya); c.lineTo(x + wb, yb); c.lineTo(x - wb, yb); c.closePath();
      c.fillStyle = bgr; c.fill(); c.lineWidth = 1.5; c.strokeStyle = '#ffffff'; c.stroke();
    }
  } else {
    // Boutons de frette en relief : cylindre coloré sur un socle noir, qui s'enfonce et s'allume quand on appuie
    for (let l = 0; l < LANES; l++) {
      press[l] += ((pressed[l] ? 1 : 0) - press[l]) * 0.4;
      const [x, y] = proj(G, laneX(l), 0), rh = r0 * 0.42, H0 = r0 * 0.45, h = H0 * (1 - 0.8 * press[l]);
      c.fillStyle = '#0b0d10'; c.beginPath(); c.ellipse(x, y + r0 * 0.12, r0 * 1.12, rh * 1.25, 0, 0, 7); c.fill();   // socle
      c.fillStyle = '#20252b'; c.beginPath(); c.ellipse(x, y, r0 * 0.98, rh * 0.98, 0, 0, 7); c.fill();
      const sg = c.createLinearGradient(x - r0, 0, x + r0, 0); sg.addColorStop(0, DARK[l]); sg.addColorStop(0.45, COLORS[l]); sg.addColorStop(1, DARK[l]);
      c.fillStyle = sg; c.beginPath(); c.ellipse(x, y, r0 * 0.88, rh * 0.88, 0, 0, Math.PI); c.lineTo(x - r0 * 0.88, y - h); c.ellipse(x, y - h, r0 * 0.88, rh * 0.88, 0, Math.PI, 0, true); c.closePath(); c.fill();   // flanc du cylindre
      c.fillStyle = COLORS[l]; c.beginPath(); c.ellipse(x, y - h, r0 * 0.88, rh * 0.88, 0, 0, 7); c.fill();   // bague du dessus
      const ig = c.createRadialGradient(x - r0 * 0.2, y - h - rh * 0.3, r0 * 0.05, x, y - h, r0 * 0.65);
      if (press[l] > 0.3) { ig.addColorStop(0, '#ffffff'); ig.addColorStop(0.45, COLORS[l]); ig.addColorStop(1, DARK[l]); } else { ig.addColorStop(0, '#8a939c'); ig.addColorStop(1, '#262b31'); }
      c.fillStyle = ig; c.beginPath(); c.ellipse(x, y - h, r0 * 0.62, rh * 0.62, 0, 0, 7); c.fill();   // capuchon
      if (press[l] > 0.3 || flash[l] > 0.05) { c.globalAlpha = 0.3 + flash[l] * 0.5; c.fillStyle = COLORS[l]; c.beginPath(); c.ellipse(x, y - h - rh, r0 * 0.9, r0 * 1.2, 0, 0, 7); c.fill(); c.globalAlpha = 1; }
      c.fillStyle = 'rgba(255,255,255,.9)'; c.font = `bold ${Math.round(r0 * 0.42)}px "Varela Round", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('DFJK'[l], x, y + r0 * 0.95);
      if (flash[l] > 0.1) {   // étincelles d'une note réussie
        c.strokeStyle = '#fff6c8'; c.lineWidth = 2;
        for (let k = 0; k < 8; k++) { const a = -Math.PI / 2 + (k - 3.5) * 0.32, r1 = r0 * (0.5 + (1 - flash[l]) * 0.4), r2 = r1 + r0 * 0.9 * flash[l]; c.beginPath(); c.moveTo(x + Math.cos(a) * r1, y - h + Math.sin(a) * r1 * 0.8); c.lineTo(x + Math.cos(a) * r2, y - h + Math.sin(a) * r2 * 0.8); c.stroke(); }
      }
    }
    // Notes (du fond vers l'avant)
    for (let i = notes.length - 1; i >= S.first - 4 && i >= 0; i--) {
      const n = notes[i], z = (n.t - ts) / LOOK;
      if (z > 1 || z < -0.12 || n.res > 0) continue;
      const [x, y, sc] = proj(G, laneX(n.lane), Math.max(z, -0.12));
      c.globalAlpha = n.res < 0 ? 0.35 : clamp((1 - z) * 4, 0, 1);
      gem(x, y, G.half * 0.19 * sc, n.lane);
    }
  }
  c.globalAlpha = 1;
  // Textes de frappe
  const now = performance.now() / 1000;
  for (let i = fx.length - 1; i >= 0; i--) {
    const f = fx[i], k = (now - f.t0) / 0.7;
    if (k > 1) { fx.splice(i, 1); continue; }
    const [x, y] = proj(G, laneX(f.lane), 0);
    c.globalAlpha = 1 - k; c.fillStyle = f.col; c.font = `${Math.round(18 + 6 * (1 - k))}px "Varela Round", sans-serif`; c.textAlign = 'center';
    c.lineWidth = 4; c.strokeStyle = 'rgba(5,40,90,.6)'; c.strokeText(f.txt, x, y - r0 - 10 - k * 40); c.fillText(f.txt, x, y - r0 - 10 - k * 40);
    if (f.txt !== 'Miss') { c.strokeStyle = f.col; c.lineWidth = 3; c.beginPath(); c.ellipse(x, y, r0 * (1 + k), r0 * 0.42 * (1 + k), 0, 0, 7); c.stroke(); }
  }
  c.globalAlpha = 1;
  // Score, série, progression
  const hx = Math.max(16, G.cx - G.half - 280 > 16 ? G.cx - G.half - 280 : 16), hy = Hh * 0.18;
  glassBox(c, hx, hy, 260, 184);
  c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.fillStyle = '#053a70';
  c.font = 'bold 13px "Istok Web", sans-serif'; c.fillText(S.mode === 'piano' ? 'PIANO' : 'GUITAR', hx + 18, hy + 26);
  c.font = '17px "Varela Round", sans-serif'; c.fillText(`${song.name} · in ${NOTE_NAMES[song.key]}`, hx + 18, hy + 50, 226);
  c.font = '52px "Varela Round", sans-serif'; c.fillStyle = '#0062e0'; c.fillText(String(S.score).padStart(5, '0'), hx + 18, hy + 108);
  c.font = '21px "Varela Round", sans-serif'; c.fillStyle = '#0a9a2c'; c.fillText(`Combo ${S.combo}`, hx + 18, hy + 142);
  c.fillStyle = '#0062e0'; c.fillText(`×${mult()}`, hx + 190, hy + 142);
  const prog = clamp(ts / END_T, 0, 1);
  c.fillStyle = 'rgba(0,98,224,.18)'; c.fillRect(hx + 18, hy + 160, 224, 10); c.fillStyle = '#19b6ff'; c.fillRect(hx + 18, hy + 160, 224 * prog, 10);
  // Décompte
  if (ts < BAR && ts > -0.4) {
    const b = Math.floor(ts / BEAT), k = (ts / BEAT) % 1;
    const txt = ts < 0 ? 'Ready' : ['3', '2', '1', 'Go!'][clamp(b, 0, 3)];
    c.globalAlpha = ts < 0 ? 1 : 1 - k * 0.6; c.textAlign = 'center'; c.font = `${ts < 0 ? 44 : 72}px "Varela Round", sans-serif`;
    c.lineWidth = 8; c.strokeStyle = '#fff'; c.strokeText(txt, G.cx, Hh * 0.45); c.fillStyle = '#0062e0'; c.fillText(txt, G.cx, Hh * 0.45);
    c.globalAlpha = 1;
  }
  if (S.ended) results(c, G);
}
function glassBox(c, x, y, w, h) {
  c.beginPath(); c.roundRect ? c.roundRect(x, y, w, h, 18) : c.rect(x, y, w, h);
  const gr = c.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, 'rgba(255,255,255,.92)'); gr.addColorStop(0.5, 'rgba(255,255,255,.6)'); gr.addColorStop(0.52, 'rgba(215,243,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,.75)');
  c.fillStyle = gr; c.fill(); c.lineWidth = 1.5; c.strokeStyle = '#fff'; c.stroke();
}
function results(c, G) {
  const a = acc(), grade = a >= 0.95 ? 'S' : a >= 0.85 ? 'A' : a >= 0.7 ? 'B' : a >= 0.5 ? 'C' : 'D';
  const w = Math.min(320, W - 32), h = 250, x = G.cx - w / 2, y = Hh * 0.3;
  glassBox(c, x, y, w, h);
  c.textAlign = 'center'; c.fillStyle = '#053a70';
  c.font = '15px "Istok Web", sans-serif'; c.fillText('Riff complete', G.cx, y + 30);
  const tg = c.createLinearGradient(0, y + 40, 0, y + 120); tg.addColorStop(0, '#5cf05a'); tg.addColorStop(1, '#0a9a2c');
  c.font = '84px "Varela Round", sans-serif'; c.fillStyle = tg; c.fillText(grade, G.cx, y + 118);
  c.fillStyle = '#053a70'; c.font = '17px "Varela Round", sans-serif';
  c.fillText(`${S.score} pts · ${Math.round(a * 100)}% · best combo ${S.best}`, G.cx, y + 156, w - 24);
  c.font = '14px "Istok Web", sans-serif';
  c.fillText(`Perfect ${S.perfect} · Good ${S.good} · Miss ${S.miss}`, G.cx, y + 184, w - 24);
  c.fillStyle = '#0062e0'; c.fillText('F to play again · Esc to leave', G.cx, y + 224, w - 24);
}
