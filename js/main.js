// Point d'entrée : assemble le monde et fait tourner la boucle de jeu
import { THREE, FLOOR, H, HX, EDU, EXP, zoneAt, animators } from './core.js';
import { renderer, scene, camera, sky, followShadow, setNight, isNight, updateNight, perf, setLite } from './scene.js';
import { CV } from './data/cv.js';
import { updatePerf, pruneShadows } from './perf.js';
import { bubbleMat } from './materials.js';
import { updateParticles, setPointScale } from './particles.js';
import { updateBubbles, spawnBubble } from './bubbles.js';
import { initAudio, toggleMute, setHum } from './audio.js';
import { input, readMove, consume, bindCanvas } from './input.js';
import './world/terrain.js';
import './world/sea.js';
import './world/pavilion.js';
import './world/garden.js';
import { START, parkourIntro } from './world/parkour.js';
import { howTo, isHowToOpen, isCounting, tickIntro } from './intro.js';
import { isTennis, enterTennis, exitTennis, updateTennis, TENNIS_SPOT } from './world/tennis.js';
import './world/interior.js';
import { updateBall } from './world/beach.js';
import './world/portfolio.js';
import './world/shop.js';
import './world/edu.js';
import './world/space.js';
import './world/floors.js';
import './world/doors.js';
import './world/rounding.js';
import './world/teleport.js';
import { TOWER } from './world/aloha.js';
import { isFlying, enterDrone, exitDrone, updateDrone, renderFPV, droneState, DRONE_SPOT } from './drone.js';
import { updateSplash } from './splash.js';
import { isRiffing, exitRiff, updateRiff, riffPose, STAGE_FRONT } from './riff.js';
import { isFlightOn, exitFlight, updateFlight, renderFlight } from './flight.js';
import { STAGE } from './world/shop.js';
import { P, SPAWN, updateFoot, animateLumo, updateFPArms, waveLock, stopWave } from './player.js';
import { B, isRiding, updateBoard, idleBoard, placeBoard, mountBoard, dismountBoard, updateBoardTag, boardTagShown } from './board.js';
import { rig, updateCamera, snapCamera, controlsPaused } from './camera.js';
import { nearestPOI, updateLabels, openCard, closeCard, isCardOpen } from './interact.js';
import { resumeHTML } from './cards.js';

const $ = id => document.getElementById(id);
bindCanvas(renderer.domElement);

// On arrive directement dans le monde ; le son démarre au premier geste (contrainte des navigateurs)
const playing = true;
addEventListener('pointerdown', initAudio, { once: true });
addEventListener('keydown', initAudio, { once: true });

function reset(data = {}) {
  if (isRiding()) dismountBoard();
  if (data.pos) P.pos.fromArray(data.pos); else { P.pos.set(...SPAWN); P.face = Math.PI; }
  rig.yaw = data.yaw != null ? data.yaw : 0;
  P.vx = P.vz = P.vy = 0;
}

// ---------- Version texte du CV ----------
$('resumeBody').innerHTML = resumeHTML();
const resume = $('resume');
// ---------- Écran d'accueil : explorer en 3D ou lire le CV tout de suite ----------
const welcome = $('welcome');
$('welTag').textContent = CV.tagline;
$('welLite').checked = perf.lite;
$('welLite').onchange = e => setLite(e.target.checked, true);
const startExplore = () => { welcome.hidden = true; renderer.domElement.focus?.(); fps.t = 0; fps.n = 0; };
$('welGo').onclick = startExplore;
$('welCv').onclick = () => { welcome.hidden = true; openResume(); };
$('welGo').focus();
// Si l'image rame (moins de 28 images/s pendant 5 s), on passe tout seul en mode allégé
const fps = { t: 0, n: 0, done: false };
const toast = msg => { const t = $('toast'); t.textContent = msg; t.hidden = false; clearTimeout(toast.h); toast.h = setTimeout(() => { t.hidden = true; }, 4500); };
const openResume = () => { closeCard(); resume.hidden = false; $('resumeClose').focus(); };
const closeResume = () => { resume.hidden = true; };
$('resumeClose').onclick = closeResume;

// ---------- Téléportation ----------
// Hawaï : sur la rive d'en face, devant l'Aloha Tower
const hawaii = [TOWER.x + Math.sin(TOWER.face) * 11 + Math.cos(TOWER.face) * 14, TOWER.z + Math.cos(TOWER.face) * 11 - Math.sin(TOWER.face) * 14];
const SPOTS = {
  about: { p: [0, FLOOR, 8], face: Math.PI },
  drone: { p: [DRONE_SPOT.x, FLOOR, DRONE_SPOT.z + 2.2], face: Math.PI, pitch: 0.5 },   // juste devant, caméra un peu plus haute pour voir par-dessus Lumo
  projects: { p: [-29, FLOOR, 0], face: -Math.PI / 2 },
  experience: { p: [EXP.x1 - 3, FLOOR, 0], face: -Math.PI / 2 },
  guitar: { p: [STAGE_FRONT[0] + Math.sin(STAGE.face) * 1.2, FLOOR, STAGE_FRONT[1] + Math.cos(STAGE.face) * 1.2], face: STAGE.face + Math.PI },
  education: { p: [HX, FLOOR, EDU.z0 + 2.5], face: 0 },
  parkour: { p: [START.x, FLOOR, START.z - 4], face: 0 },   // juste avant la porte de départ du parcours
  tennis: { p: [TENNIS_SPOT.x, FLOOR, TENNIS_SPOT.z - 1.5], face: Math.PI },   // à côté de la raquette, face au mur (caméra dans la salle)
  plane: { p: [EDU.x1 - 5.8, FLOOR, (EDU.z0 + EDU.z1) / 2], face: Math.PI / 2 - 0.35 },   // à l'ouest de l'avion, tourné vers son nez (caméra dans la salle)
  hawaii: { p: [hawaii[0], H(...hawaii), hawaii[1]], face: Math.atan2(TOWER.x - hawaii[0], TOWER.z - hawaii[1]), pitch: 0.04 }
};
function teleport(name) {
  const s = SPOTS[name]; if (!s) return;
  if (isFlying()) exitDrone(rig.fov);
  if (isRiffing()) exitRiff();
  if (isTennis()) exitTennis();
  if (isFlightOn()) exitFlight();
  if (isRiding()) dismountBoard();
  closeCard(); closeResume();
  P.pos.set(...s.p); P.face = s.face; P.vx = P.vz = P.vy = 0;
  rig.yaw = s.face + Math.PI; rig.pitch = s.pitch ?? 0.24; rig.idle = s.pitch != null ? 0 : 99;
  snapCamera(P.pos);
  for (let k = 0; k < 14; k++) spawnBubble(P.pos.x + (Math.random() - .5) * 1.5, P.pos.y + Math.random() * 1.5, P.pos.z + (Math.random() - .5) * 1.5, 0, 0.5 + Math.random(), 0, 0.18, 1.2);
}
document.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => {
  if (b.dataset.go === 'resume') openResume(); else teleport(b.dataset.go);
  if (b.dataset.go === 'parkour') parkourIntro();
}));

// ---------- Écrans de début et de fin ----------
// Mode nuit : bouton ☾ / ☀ en haut à droite, ou touche N
const toggleNightMode = () => {
  setNight(!isNight());
  const n = isNight(), b = $('night');
  b.textContent = n ? '☀' : '☾'; b.setAttribute('aria-pressed', n); b.setAttribute('aria-label', n ? 'Day mode' : 'Night mode');
};
$('night').onclick = e => { toggleNightMode(); e.currentTarget.blur(); };
addEventListener('keydown', e => { if (e.code === 'KeyN' && !e.repeat && !e.target.closest?.('input, textarea')) toggleNightMode(); });
$('sound').onclick = () => {
  const m = toggleMute();
  $('sound').textContent = m ? '×' : '♪';
  $('sound').setAttribute('aria-label', m ? 'Turn sound on' : 'Mute sound');
};
// ---------- Compteur d'images par seconde (touche P pour l'afficher ou le masquer) ----------
const fpsEl = document.createElement('div'); fpsEl.id = 'fps'; fpsEl.className = 'glass'; document.body.append(fpsEl);
try { fpsEl.hidden = localStorage.getItem('fps') === '0'; } catch (e) { /* stockage indisponible */ }
const fpsN = { t: 0, n: 0 };
addEventListener('keydown', e => {
  if (e.code !== 'KeyP' || e.repeat || e.target.closest?.('input, textarea')) return;
  fpsEl.hidden = !fpsEl.hidden; try { localStorage.setItem('fps', fpsEl.hidden ? '0' : '1'); } catch (e2) { /* stockage indisponible */ }
});
// ---------- Boucle ----------
const clock = new THREE.Clock();
const ctx = { focus: P.pos };
let moveYaw = 0, latched = false, wasCorr = false;
function frame() {
  const raw = clock.getDelta(), dt = Math.min(raw, 0.05), t = clock.elapsedTime;
  fpsN.t += raw; fpsN.n++;
  if (fpsN.t >= 0.5) { const f = Math.round(fpsN.n / fpsN.t); fpsEl.textContent = `${f} FPS`; fpsEl.dataset.lv = f >= 50 ? 'ok' : f >= 30 ? 'mid' : 'low'; fpsN.t = fpsN.n = 0; }
  bubbleMat.uniforms.time.value = t;

  // Vol en drone FPV : on quitte avec F ou Échap
  const flying = isFlying();
  if (flying && (input.mount || input.escape)) { exitDrone(rig.fov); input.mount = input.escape = false; }
  else if (flying && droneState.doneT > 4.5) exitDrone(rig.fov);   // course finie : on se pose tout seul après quelques secondes
  const riffing = isRiffing();
  if (riffing && input.escape) { exitRiff(); input.escape = false; }
  const tennis = isTennis();
  if (tennis && input.escape) { exitTennis(); input.escape = false; }
  const plane = isFlightOn();
  if (plane && input.escape) { exitFlight(); input.escape = false; }
  if (input.escape && !welcome.hidden) { startExplore(); input.escape = false; }
  if (input.escape) { closeCard(); closeResume(); }
  const paused = isCardOpen() || !resume.hidden || !welcome.hidden || isHowToOpen();
  // Pendant le compte à rebours, tout est figé (le tennis gère le sien)
  const counting = isCounting(), gdt = counting ? 0 : dt;
  tickIntro(dt);
  if (welcome.hidden && !fps.done && !document.hidden) {
    fps.t += dt; fps.n++;
    if (fps.t > 5) {
      fps.done = true;
      if (!perf.lite && fps.n / fps.t < 28) { setLite(true); $('welLite').checked = true; toast('Lite mode on for smoother performance'); }
    }
  }
  const waving = waveLock() && !isRiding();   // début du salut : Lumo reste sur place
  const mv = paused || counting || waving || controlsPaused() ? { ix: 0, iy: 0, sprint: false } : readMove();
  if (!waving && (Math.hypot(mv.ix, mv.iy) > 0.1 || input.jump)) stopWave();   // ensuite, bouger interrompt le salut
  if (paused || counting || waving) { input.jump = false; input.roll = 0; input.mount = false; }

  let st = { moving: false, fast: false, speed: 0 };
  const nearBoard = !isRiding() && P.pos.distanceTo(B.pos) < 3.4;
  const poi = playing && !paused && !flying && !riffing && !tennis && !plane && !isRiding() ? nearestPOI(P.pos) : null;
  let droneSpeed = 0;

  if (flying && isFlying()) droneSpeed = updateDrone(gdt, t, mv);
  else if (riffing && isRiffing()) updateRiff(dt, t);
  else if (tennis && isTennis()) st = updateTennis(dt, t, mv);
  else if (plane && isFlightOn()) droneSpeed = updateFlight(gdt, t, mv) * 60;
  else if (playing) {
    if (poi && input.interact) { const c = poi.open(); if (c) openCard(c); input.mount = false; }
    if (input.mount) { if (isRiding()) dismountBoard(); else if (nearBoard) howTo('board', mountBoard, true); }
    if (isRiding()) {
      st = updateBoard(dt, t, mv);
      P.pos.copy(B.pos); P.pos.y -= 0.9;
    } else {
      // En entrant ou sortant d'un couloir, la caméra change de vue : on garde l'ancien repère
      // tant que la direction est maintenue, pour ne pas dévier vers les bureaux
      const corr = !rig.fp && !!zoneAt(P.pos.x, P.pos.z)?.side, active = Math.hypot(mv.ix, mv.iy) > 0.1;
      if (corr !== wasCorr && active) latched = true;
      wasCorr = corr;
      if (!active) latched = false;
      if (!latched) moveYaw = rig.yaw;
      st = updateFoot(dt, mv, moveYaw);
    }
  }
  const riding = isRiding();
  if (!riding) idleBoard(dt, t);
  placeBoard(t);
  animateLumo(dt, t, { ...st, riding, roll: B.roll, crouch: B.crouch, play: riffPose() });

  updateBall(dt, riding
    ? { x: B.pos.x, y: B.pos.y - 0.9, z: B.pos.z, rad: 1.7, power: 6 + Math.abs(B.speed) * 0.9 }
    : { x: P.pos.x, y: P.pos.y, z: P.pos.z, rad: 1.15, power: 5 + st.speed * 0.8 + (P.rollT >= 0 ? 6 : 0) });
  updateNight(dt);
  for (const a of animators) a(t, dt, ctx);
  updateParticles(dt);
  updateBubbles(dt, t);
  updateSplash(dt);
  // Une seule étiquette affichée : points d'intérêt et planche se départagent à la distance
  const bd = playing && !paused && !isFlying() && !isRiffing() && !isTennis() && !isFlightOn() && !riding ? P.pos.distanceTo(B.pos) : Infinity;
  const lab = updateLabels(t, dt, P.pos, poi, !isFlying() && !isRiffing() && !isTennis() && !isFlightOn(), bd < 4.5 ? bd : Infinity, boardTagShown());
  updateBoardTag(dt, bd < 4.5 && bd < lab.d && !lab.shown);

  const thirdPerson = !isFlying() && !isRiffing() && !isTennis() && !isFlightOn();
  if (thirdPerson) updateCamera(dt, { focus: P.pos, riding, face: riding ? B.heading : P.face, speed: st.speed, fast: st.fast });
  updateFPArms(dt, t, thirdPerson && rig.fp && !riding, st);
  sky.position.copy(camera.position);
  followShadow(isFlying() ? droneState.pos : P.pos);

  // Invite contextuelle : point d'intérêt en priorité, sinon la planche
  const pr = $('prompt');
  const showBoard = playing && !paused && !isFlying() && !isRiffing() && !isTennis() && !isFlightOn() && (nearBoard || riding);
  pr.hidden = !(poi || showBoard);
  $('boardBtn').hidden = !showBoard;
  if (poi) pr.textContent = `F · Open “${poi.label}”`;
  else if (showBoard) pr.textContent = riding ? 'F · Get off · Shift · Boost · Space · Jump' : 'F · Hop on the hoverboard';
  if (isFlightOn()) setHum(0, 0);   // l'avion a son propre moteur (flight.js)
  else if (isFlying()) setHum(0.05 + Math.min(droneSpeed / 20, 1) * 0.03, 20 + droneSpeed * 1.5);
  else setHum(riding ? 0.03 + Math.min(Math.abs(B.speed) / 34, 1) * 0.035 : 0, Math.abs(B.speed));

  updatePerf(dt, P.pos);
  if (isFlying()) renderFPV(t); else if (isFlightOn()) renderFlight(); else renderer.render(scene, camera);
  consume();
  // Premier rendu effectué : l'écran de chargement s'efface en fondu
  window.__booted = true;
  if (bootEl) { const b = bootEl; b.classList.add('done'); setTimeout(() => b.remove(), 600); bootEl = null; }
  requestAnimationFrame(frame);
}
let bootEl = document.getElementById('boot');
// Petites ombres retirées (encore une fois après le chargement des modèles)
pruneShadows(); setTimeout(pruneShadows, 5000);

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight); setPointScale();
});

window.claude?.hot?.snapshot?.(() => ({ pos: P.pos.toArray(), yaw: rig.yaw }));
const boot = (data = {}) => {
  reset(data);
  snapCamera(P.pos);
  frame();
};
window.claude?.hot?.ready ? window.claude.hot.ready(boot) : boot(window.claude?.hot?.data ?? {});
