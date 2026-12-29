// Caméra à la troisième personne qui se replace toute seule derrière le personnage
import { THREE, clamp, wrap, damp, H, R, ROOF, FLOOR, CH, zoneAt } from './core.js';
import { camera } from './scene.js';
import { keys, input } from './input.js';
import { setPointScale } from './particles.js';

export const rig = { yaw: 0, pitch: 0.24, dist: 7.5, idle: 99, target: new THREE.Vector3(), fov: 58, fp: false };
let fpPush = 0;   // molette « au-delà » du zoom maximal : passe en première personne

const look = new THREE.Vector3();
export function snapCamera(p) { rig.target.set(p.x, p.y + 1.6, p.z); }

export function updateCamera(dt, { focus, riding, face, speed, fast }) {
  // Contrôle manuel : flèches, glisser la souris, molette
  const mx = (keys.ArrowLeft ? 1 : 0) - (keys.ArrowRight ? 1 : 0), my = (keys.ArrowDown ? 1 : 0) - (keys.ArrowUp ? 1 : 0);
  if (mx || my || input.camDX || input.camDY) rig.idle = 0;
  rig.yaw += mx * 2.4 * dt - input.camDX * 0.006;
  rig.pitch = clamp(rig.pitch + my * 1.4 * dt + input.camDY * 0.004, -0.95, 1.2);   // négatif : on lève les yeux
  // Zoom : en continuant de zoomer au plus près, on passe en vue à la première personne ; dézoomer en ressort
  if (rig.fp) { if (input.wheel > 0) { rig.fp = false; rig.dist = 4; fpPush = 0; rig.pitch = Math.max(rig.pitch, 0.1); } }
  else {
    if (rig.dist <= 4.01 && input.wheel < 0) fpPush -= input.wheel; else if (input.wheel > 0) fpPush = 0;
    if (fpPush > 140 && !riding) { rig.fp = true; fpPush = 0; rig.pitch = 0.05; }
    rig.dist = clamp(rig.dist + input.wheel * 0.01, 4, 16);
  }
  if (riding) rig.fp = false;
  rig.idle += dt;

  // Couloirs : caméra fixe de profil, très reculée avec un champ étroit (presque 2D), sans transition.
  // Le plan proche coupe le mur côté caméra, qui disparaît de l'image.
  if (rig.fp) { if (sideOn) leaveSide(face); fpView(dt, focus, speed); return; }
  const zone = zoneAt(focus.x, focus.z);
  if (zone && zone.side && focus.y < zone.ceil + 2) {
    sideView(zone.side, focus);
    return;
  }
  if (sideOn) leaveSide(face);
  if (rig.idle > 0.9 && speed > 0.6) {
    // Suivi automatique : la caméra glisse derrière le personnage quand il avance,
    // sans se retourner quand il court vers l'objectif
    const diff = wrap(face + Math.PI - rig.yaw);
    const rate = riding ? 3.2 : 1.8 * Math.min(speed / 7, 1);
    if (riding || Math.abs(diff) < 2.5) rig.yaw += diff * damp(rate, dt);
    rig.pitch += ((riding ? 0.2 : 0.24) - rig.pitch) * damp(1.2, dt);
  }

  // Cible lissée (plus souple en hauteur pour absorber les sauts)
  const ty = focus.y + (riding ? 1.5 : 1.6);
  rig.target.x += (focus.x - rig.target.x) * damp(12, dt);
  rig.target.z += (focus.z - rig.target.z) * damp(12, dt);
  rig.target.y += (ty - rig.target.y) * damp(6, dt);

  const inZone = zone && focus.y < zone.ceil;
  const inside = !inZone && Math.hypot(focus.x, focus.z) < R && focus.y < ROOF;
  const baseD = riding ? Math.max(rig.dist, 8.5) : rig.dist;
  const d = inZone ? Math.min(baseD, zone.d) : inside ? Math.min(baseD, riding ? 8 : 6) : baseD;
  // Regard vers le haut : la caméra descend à hauteur de Lumo puis le regard se relève
  const pc = Math.max(rig.pitch, -0.12), lift = Math.max(0, -rig.pitch - 0.12) * 1.15;
  camera.position.set(
    rig.target.x + Math.sin(rig.yaw) * Math.cos(pc) * d,
    rig.target.y + Math.sin(pc) * d,
    rig.target.z + Math.cos(rig.yaw) * Math.cos(pc) * d
  );
  if (inside) {
    camera.position.y = Math.min(camera.position.y, ROOF - 0.6);
    const cr = Math.hypot(camera.position.x, camera.position.z);
    if (cr > R - 0.8) { camera.position.x *= (R - 0.8) / cr; camera.position.z *= (R - 0.8) / cr; }
  }
  if (inZone) {
    const c = zone.cam;
    camera.position.x = clamp(camera.position.x, c[0], c[1]);
    camera.position.z = clamp(camera.position.z, c[2], c[3]);
    camera.position.y = Math.min(camera.position.y, zone.ceil - 0.35);
  }
  const minY = Math.max(H(camera.position.x, camera.position.z), 0) + 0.6;
  if (camera.position.y < minY) camera.position.y = minY;
  look.copy(rig.target); look.y += Math.tan(lift) * d;
  camera.lookAt(look);

  const fovT = fast ? 68 : 58;
  if (Math.abs(rig.fov - fovT) > 0.05) {
    rig.fov += (fovT - rig.fov) * damp(4, dt);
    camera.fov = rig.fov; camera.updateProjectionMatrix(); setPointScale();
  }
}

// Première personne : caméra à hauteur des yeux de Lumo, petit balancement de la marche
const fpDir = new THREE.Vector3();
let bobT = 0;
function fpView(dt, focus, speed) {
  bobT += dt * Math.min(speed, 13) * 1.2;
  const bob = Math.abs(Math.sin(bobT)) * Math.min(speed / 7, 1) * 0.06;
  rig.target.set(focus.x, focus.y + 1.6, focus.z);
  camera.position.set(focus.x, focus.y + 1.55 + bob, focus.z);
  const p = rig.pitch - 0.05;   // pitch > 0 : regard vers le bas
  fpDir.set(-Math.sin(rig.yaw) * Math.cos(p), -Math.sin(p), -Math.cos(rig.yaw) * Math.cos(p));
  look.copy(camera.position).add(fpDir); camera.lookAt(look);
  if (Math.abs(camera.fov - rig.fov) > 0.05) { camera.fov = rig.fov; camera.updateProjectionMatrix(); setPointScale(); }
}

const SIDE_FOV = 26, SIDE_PITCH = 0.05;
let sideOn = false;
// Vitrine : fond blanc et bleu clair qui masque tout ce qui entoure le couloir (4 bandes autour d'un cadre)
const bg = document.createElement('div'); bg.id = 'sidebg'; bg.hidden = true;
const bands = [0, 1, 2, 3].map(() => bg.appendChild(document.createElement('div')));
const frame = bg.appendChild(document.createElement('div')); frame.className = 'frame';
document.body.prepend(bg);
const pt = new THREE.Vector3();
function sideView(sv, focus) {
  if (!sideOn) { sideOn = true; camera.fov = SIDE_FOV; setPointScale(); bg.hidden = false; }
  // Caméra fixe, reculée pour montrer tout le couloir d'un coup
  const tanV = Math.tan(THREE.MathUtils.degToRad(SIDE_FOV) / 2);
  const D = Math.max((sv.len / 2 + 1.5) / (tanV * camera.aspect), (CH / 2 + 1.5) / tanV);
  const ux = sv.vz, uz = -sv.vx;
  const yc = FLOOR + CH / 2, dh = D * Math.cos(SIDE_PITCH);
  camera.position.set(sv.cx - sv.vx * dh, yc + D * Math.sin(SIDE_PITCH), sv.cz - sv.vz * dh);
  camera.lookAt(sv.cx, yc, sv.cz);
  camera.near = Math.max(0.25, (dh - sv.half + 0.03) / Math.cos(SIDE_PITCH));   // coupe le mur côté caméra, au ras de sa face intérieure
  camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  // Contour du couloir à l'écran : tranche extérieure côté caméra (la plus grande en perspective)
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  // Cadre serré : du dessus du sol au dessous du plafond (ni sol extérieur ni toit visibles)
  for (const e of [-1, 1]) for (const y of [FLOOR + 0.12, FLOOR + CH - 0.02]) {
    pt.set(sv.cx + ux * e * (sv.len / 2 - 0.05) - sv.vx * (sv.half - 0.2), y, sv.cz + uz * e * (sv.len / 2 - 0.05) - sv.vz * (sv.half - 0.2)).project(camera);
    const sx = (pt.x + 1) / 2 * innerWidth, sy = (1 - pt.y) / 2 * innerHeight;
    x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy);
  }
  const W = innerWidth, Hh = innerHeight;
  [[0, 0, W, y0], [0, y1, W, Hh - y1], [0, y0, x0, y1 - y0], [x1, y0, W - x1, y1 - y0]].forEach(([l, t, w, h], i) =>
    Object.assign(bands[i].style, { left: `${l}px`, top: `${t}px`, width: `${Math.max(0, w)}px`, height: `${Math.max(0, h)}px` }));
  Object.assign(frame.style, { left: `${x0}px`, top: `${y0}px`, width: `${x1 - x0}px`, height: `${y1 - y0}px` });
  // Repère des commandes : D va vers la droite de l'écran
  rig.yaw = Math.atan2(-sv.vx, -sv.vz); rig.pitch = 0.24;
  rig.target.set(focus.x, focus.y + 1.6, focus.z);
}
// En sortant d'un couloir : caméra replacée derrière le personnage et courte pause des commandes,
// le temps de relâcher les touches (sinon la direction reste celle de la vue de profil, inversée)
let pauseUntil = 0;
export const controlsPaused = () => performance.now() < pauseUntil;
function leaveSide(face) {
  sideOn = false; bg.hidden = true;
  rig.yaw = face + Math.PI; rig.idle = 99;
  pauseUntil = performance.now() + 350;
  camera.fov = rig.fov; camera.near = 0.25; camera.updateProjectionMatrix(); setPointScale();
}
