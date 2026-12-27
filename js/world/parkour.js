// Parcours de plateformes dans le jardin : porte « START » qui lance le chrono, 75 plateformes de plus en plus dures
// qui tournent autour du jardin en montant, arche « FINISH » au sommet. Meilleur temps gardé dans le navigateur.
import { THREE, C, FLOOR, G, platforms, animators, regCull } from '../core.js';
import { scene } from '../scene.js';
import { makeLabel, faceCamera } from '../interact.js';
import { P } from '../player.js';
import { bloop, tone } from '../audio.js';
import { bubbleBurst } from '../bubbles.js';
import { rig, snapCamera } from '../camera.js';
import { howTo, countdown, isCounting } from '../intro.js';

const course = new THREE.Group(); scene.add(course); regCull(course, { area: { x: G.x, z: G.z, r: 35 } });
const glass = [0x9be8ff, 0xb8ff9a, 0xffb8f0, 0xfff1a0].map(c => new THREE.MeshPhysicalMaterial({ color: C(c), transparent: true, opacity: 0.7, roughness: 0.04, clearcoat: 1, envMapIntensity: 1.8 }));
const rims = [0x00a8ff, 0x3ee81a, 0xff3fa8, 0xffc21a].map(c => new THREE.MeshPhysicalMaterial({ color: C(c), roughness: 0.08, clearcoat: 1, emissive: C(c), emissiveIntensity: 0.25 }));

// ---------- Tracé : spirale qui s'élargit autour du jardin, de plus en plus dure ----------
// Les 8 premières plateformes restent faciles ; ensuite la difficulté monte vite : plateformes plus petites,
// écarts plus longs, marches plus hautes (un double saut monte d'environ 4 m et porte à plus de 10 m en courant).
const N = 75, RISES = [1.1, 1.2, 0.5, 1.3, 0.9, 0, 1.2, 0.8, 1.0, 0.3];
let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
const lerp = (a, b, k) => a + (b - a) * k;
export const STEPS = [];
{
  let a = Math.PI, top = FLOOR + 0.8, prevR = 0;
  for (let i = 0; i < N; i++) {
    const d = Math.min(1, Math.max(0, (i - 8) / 34)), last = i === N - 1;   // difficulté 0 → 1 entre la 8e et la 42e
    const rest = i % 12 === 11;                                               // petite plateforme de repos de temps en temps
    const r = last ? 3.0 : rest ? lerp(2.4, 1.3, d) : lerp(1.55, 0.65, d) + (i % 3) * lerp(0.25, 0.05, d);
    const rad = 9 + i * 0.22 + 3 * Math.sin(i * 0.33);
    if (i) {
      const rise = Math.min(2.9, RISES[i % RISES.length] * lerp(1, 2.3, d));
      const gap = lerp(rise > 1 ? 0.9 : 1.3, rise > 1.8 ? 3.4 : 4.8, d) + rnd() * lerp(0.9, 1.4, d);
      a += (prevR + r + gap) / rad; top += rise;
    }
    STEPS.push({ x: G.x + Math.sin(a) * rad, z: G.z + Math.cos(a) * rad, top, r, d });
    prevR = r;
  }
}
const disc = new THREE.CylinderGeometry(1, 1, 0.35, 40), ring = new THREE.TorusGeometry(1, 0.08, 10, 48);
STEPS.forEach((p, i) => {
  const k = Math.min(3, Math.floor(p.d * 4));   // couleur selon la difficulté : bleu, vert, jaune, rose
  const d = new THREE.Mesh(disc, glass[k]); d.scale.set(p.r, 1, p.r); d.position.set(p.x, p.top - 0.175, p.z); d.castShadow = true; course.add(d);   // ombre pleine : on voit où l'on va atterrir
  const rm = new THREE.Mesh(ring, rims[k]); rm.scale.set(p.r, p.r, 1); rm.rotation.x = Math.PI / 2; rm.position.set(p.x, p.top, p.z); course.add(rm);
  platforms.push({ x: p.x, z: p.z, top: p.top, r: p.r });
});

// ---------- Départ et arrivée : grandes étiquettes flottantes (pas d'obstacle), ligne lumineuse au sol ----------
// Départ à l'entrée du jardin, entre les haies, bien en avant de la première plateforme
export const START = { x: G.x, z: G.z - 19, w: 5 };
const startLab = makeLabel('START ▶'), finLab = makeLabel('FINISH ★');
startLab.rotation.y = Math.PI;   // face au pavillon, d'où l'on arrive
const line = new THREE.Mesh(new THREE.PlaneGeometry(START.w, 0.16), new THREE.MeshBasicMaterial({ color: C(0xb6ff7a), transparent: true, opacity: 0.85, depthWrite: false }));
line.rotation.x = -Math.PI / 2; line.position.set(START.x, FLOOR + 0.03, START.z); course.add(line);
const FIN = STEPS[N - 1];
const pop = { s: 1, v: 0, f: 1, fv: 0, gone: false };
const spring = (k, v, target, dt) => { v += (target - k) * 160 * dt - v * 13 * dt; return [Math.max(0, k + v * dt), v]; };

// ---------- Chronomètre ----------
const hud = document.createElement('div'); hud.id = 'parkourHUD'; hud.className = 'glass'; hud.hidden = true; hud.setAttribute('aria-live', 'polite'); document.body.append(hud);
const fmt = t => `${String(Math.floor(t / 60)).padStart(2, '0')}:${(t % 60).toFixed(2).padStart(5, '0')}`;
let best = null;
try { best = parseFloat(localStorage.getItem('parkourBest')) || null; } catch (e) { /* stockage indisponible */ }
const run = { on: false, t: 0, climbed: false, msgT: 0, prevZ: P.pos.z, prevX: P.pos.x };
const show = (html, secs = 0) => { hud.innerHTML = html; hud.hidden = false; run.msgT = secs; };
const bestTxt = () => best ? ` · Best ${fmt(best)}` : '';
function go() {
  Object.assign(run, { on: true, t: 0, climbed: false }); pop.gone = true; pop.v = -6;
  tone([523, 784], 'triangle', 0.08, 0.3, 0.08); bubbleBurst(START.x, FLOOR + 2.3, START.z, 30, 4, 2.5, 0.18, 1.2);
}
// Départ arrêté juste après la ligne ; le chrono part au « GO! »
function startParkour() {
  run.on = false; P.pos.set(START.x, FLOOR, START.z + 0.6); P.face = 0; P.vx = P.vz = P.vy = 0;
  rig.yaw = Math.PI; rig.pitch = 0.24; snapCamera(P.pos); run.prevZ = P.pos.z;
  show('Get ready…'); pop.gone = true;
  countdown({ live: () => Math.hypot(P.pos.x - START.x, P.pos.z - START.z) < 3, go });
}
let introDone = false;
export function parkourIntro() { introDone = true; howTo('parkour', startParkour); }
animators.push((t, dt) => {
  const p = P.pos;
  // Traverser la porte (dans un sens ou dans l'autre) lance ou relance le chrono
  const crossed = (run.prevZ - START.z) * (p.z - START.z) <= 0 && run.prevZ !== p.z && Math.abs(p.x - START.x) < START.w / 2 && p.y < FLOOR + 3;
  run.prevZ = p.z; run.prevX = p.x;
  if (crossed && p.z > START.z) go();
  // En arrivant devant la ligne la première fois : fenêtre « How to play » puis compte à rebours
  const near = p.z < START.z && Math.hypot(p.x - START.x, p.z - START.z) < 4.5;
  if (near && !run.near && !run.on && !introDone && !isCounting()) parkourIntro();
  run.near = near;
  if (run.on) {
    run.t += dt;
    if (p.y > FLOOR + 0.7) run.climbed = true;
    show(`⏱ <strong>${fmt(run.t)}</strong>${bestTxt()}`);
    if (Math.hypot(p.x - FIN.x, p.z - FIN.z) < FIN.r && p.y >= FIN.top - 0.3) {
      run.on = false;
      const record = !best || run.t < best;
      if (record) { best = run.t; try { localStorage.setItem('parkourBest', String(best)); } catch (e) { /* stockage indisponible */ } }
      show(`🏁 <strong>${fmt(run.t)}</strong>${record ? ' · New record!' : bestTxt()}`, 8);
      tone([523, 659, 784, 1047], 'sine', 0.09, 0.6, 0.1); bubbleBurst(FIN.x, FIN.top + 1.5, FIN.z, 40, 5, 4, 0.2, 1.6);
    } else if (run.climbed && P.grounded && p.y < FLOOR + 0.4) {
      run.on = false; show('Fell off! Go back through the START gate', 4); bloop(400, 150, 0.06, 0.3);
    }
  } else if (run.msgT > 0 && (run.msgT -= dt) <= 0) hud.hidden = true;
  // « START » disparaît quand on le traverse, revient quand on s'en éloigne sans course en cours
  if (!run.on && pop.gone && Math.hypot(p.x - START.x, p.z - START.z) > 6) pop.gone = false;
  [pop.s, pop.v] = spring(pop.s, pop.v, pop.gone ? 0 : 1, dt);
  startLab.visible = pop.s > 0.02; startLab.scale.setScalar(4.2 * pop.s);
  startLab.position.set(START.x, FLOOR + 2.3 + Math.sin(t * 1.6) * 0.15, START.z); faceCamera(startLab, dt, t);
  line.material.opacity = 0.55 + Math.sin(t * 3) * 0.3;
  [pop.f, pop.fv] = spring(pop.f, pop.fv, run.on || Math.hypot(p.x - FIN.x, p.z - FIN.z) < 40 ? 1 : 0, dt);
  finLab.visible = pop.f > 0.02; finLab.scale.setScalar(3.0 * pop.f);
  finLab.position.set(FIN.x, FIN.top + 2.4 + Math.sin(t * 1.6 + 1) * 0.15, FIN.z); faceCamera(finLab, dt, t);
});
