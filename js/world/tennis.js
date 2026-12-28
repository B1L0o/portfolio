// Salle du mur de tennis (derrière le magasin de musique) et son mini-jeu :
// on frappe la balle contre le mur en visant une cible qui rétrécit et se déplace à chaque coup réussi.
import { THREE, C, FLOOR, CH, TENNIS, clamp, damp, addSeg, addCol, animators, regCull } from '../core.js';
import { scene, camera, renderer } from '../scene.js';
import { whiteGloss, canvasTex, rbox } from '../materials.js';
import { box } from './common.js';
import { mergeStatic } from '../merge.js';
import { addPOI } from '../interact.js';
import { keys, input } from '../input.js';
import { P, spinG } from '../player.js';
import { rig, snapCamera } from '../camera.js';
import { bloop, tone } from '../audio.js';
import { bubbleBurst } from '../bubbles.js';
import { howTo } from '../intro.js';

const { x0, x1, z0, z1, h: TH, door } = TENNIS, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, T = 0.3;
const room = new THREE.Group(); scene.add(room);
regCull(room, { box: { x0, x1, z0, z1, m: 6 } });
const S = { parent: room }, SC = { parent: room, cast: true };
const wallIn = new THREE.MeshPhysicalMaterial({ color: C(0xeef9ff), roughness: 0.15, clearcoat: 1, emissive: C(0xe2f4ff), emissiveIntensity: 0.18 });
const lightMat = new THREE.MeshBasicMaterial({ color: C(0xf2fdff) });

// ---------- Coque : murs blancs, toit, rampes lumineuses ; porte au nord, côté lobby ----------
box(T, TH, z1 - z0 + T, whiteGloss, x0 - T / 2, FLOOR + TH / 2, cz - T / 2, SC);
box(T, TH, z1 - z0 + T, whiteGloss, x1 + T / 2, FLOOR + TH / 2, cz - T / 2, SC);
box(x1 - x0 + T * 2, TH, T, whiteGloss, cx, FLOOR + TH / 2, z0 - T / 2, SC);
box(x1 - x0 + T * 2, 0.4, z1 - z0 + T * 2, whiteGloss, cx, FLOOR + TH + 0.2, cz, SC);
[x0 + 0.02, x1 - 0.02].forEach(x => box(0.02, TH - 0.1, z1 - z0 - 0.4, wallIn, x, FLOOR + TH / 2, cz, S));
for (let x = x0 + 3; x < x1 - 2; x += 4) box(0.35, 0.04, z1 - z0 - 6, lightMat, x, FLOOR + TH - 0.03, cz, S);
const top = FLOOR + TH + 0.3;
addSeg(x0, z0, x0, z1, top); addSeg(x1, z0, x1, z1, top); addSeg(x0, z0, x1, z0, top);
// Mur nord percé de la porte, linteau au-dessus
box(door[0] - x0 + T, TH, T, whiteGloss, (x0 - T + door[0]) / 2, FLOOR + TH / 2, z1 + T / 2, SC);
box(x1 + T - door[1], TH, T, whiteGloss, (door[1] + x1 + T) / 2, FLOOR + TH / 2, z1 + T / 2, SC);
box(door[1] - door[0], TH - CH, T, whiteGloss, (door[0] + door[1]) / 2, FLOOR + CH + (TH - CH) / 2, z1 + T / 2, SC);
box(door[0] - x0 - 0.1, TH - 0.1, 0.02, wallIn, (x0 + door[0]) / 2, FLOOR + TH / 2, z1 - 0.02, S);
box(x1 - door[1] - 0.1, TH - 0.1, 0.02, wallIn, (door[1] + x1) / 2, FLOOR + TH / 2, z1 - 0.02, S);
addSeg(x0, z1, door[0], z1, top); addSeg(door[1], z1, x1, z1, top);

// Sol de court en résine bleue, lignes blanches
const courtTex = canvasTex(512, 1024, g => {
  g.fillStyle = '#1f7ad6'; g.fillRect(0, 0, 512, 1024);
  g.fillStyle = '#2f9a4a'; g.fillRect(0, 0, 512, 60); g.fillRect(0, 964, 512, 60); g.fillRect(0, 0, 40, 1024); g.fillRect(472, 0, 40, 1024);
  g.strokeStyle = '#ffffff'; g.lineWidth = 8;
  g.strokeRect(70, 110, 372, 820); g.beginPath(); g.moveTo(256, 110); g.lineTo(256, 520); g.moveTo(70, 520); g.lineTo(442, 520); g.stroke();
});
const court = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), new THREE.MeshPhysicalMaterial({ map: courtTex, roughness: 0.35, clearcoat: 0.6 }));
court.rotation.x = -Math.PI / 2; court.position.set(cx, FLOOR + 0.03, cz); room.add(court);

// Mur d'entraînement : panneau vert, ligne blanche à hauteur de filet
const WZ = z0 + 0.06;   // plan de rebond de la balle
const wallTex = canvasTex(1024, 512, g => {
  const gr = g.createLinearGradient(0, 0, 0, 512); gr.addColorStop(0, '#2fbf5a'); gr.addColorStop(1, '#1d8f3e');
  g.fillStyle = gr; g.fillRect(0, 0, 1024, 512);
  g.fillStyle = 'rgba(255,255,255,.08)'; for (let x = 0; x < 1024; x += 64) g.fillRect(x, 0, 2, 512);
  g.fillStyle = '#ffffff'; g.fillRect(0, 512 - 0.914 / (TH - 0.2) * 512 - 6, 1024, 12);
  g.font = 'bold 54px "Varela Round", sans-serif'; g.textAlign = 'center'; g.fillStyle = 'rgba(255,255,255,.85)'; g.fillText('TENNIS WALL', 512, 70);
});
const wallPanel = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0 - 0.2, TH - 0.2), new THREE.MeshPhysicalMaterial({ map: wallTex, roughness: 0.6 }));
wallPanel.position.set(cx, FLOOR + (TH - 0.2) / 2, z0 + 0.03); room.add(wallPanel);
// Bandeau au-dessus de la porte, côté extérieur
const signTex = canvasTex(512, 128, g => {
  const gr = g.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, '#5cf05a'); gr.addColorStop(1, '#0a9a2c');
  g.fillStyle = gr; g.fillRect(0, 0, 512, 128); g.fillStyle = '#fff'; g.font = '60px "Varela Round", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('🎾 TENNIS WALL', 256, 66);
});
const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 0.75), new THREE.MeshBasicMaterial({ map: signTex }));
sign.position.set((door[0] + door[1]) / 2, FLOOR + 4.85, z1 + T + 0.02); room.add(sign);
// Bac à balles et banc
const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.38, 0.8, 20, 1, true), new THREE.MeshPhysicalMaterial({ color: C(0xe8eef4), metalness: 0.6, roughness: 0.2, side: THREE.DoubleSide }));
basket.position.set(x1 - 1.6, FLOOR + 0.4, z1 - 3); room.add(basket);
const ballMat = new THREE.MeshPhysicalMaterial({ color: C(0xd8ff3a), roughness: 0.6, emissive: C(0x9adf00), emissiveIntensity: 0.15 });
for (let k = 0; k < 14; k++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 10), ballMat); b.position.set(x1 - 1.6 + (Math.random() - 0.5) * 0.6, FLOOR + 0.6 + Math.random() * 0.3, z1 - 3 + (Math.random() - 0.5) * 0.6); room.add(b); }
addCol(x1 - 1.6, z1 - 3, 0.6, FLOOR + 1);
const bench = new THREE.Mesh(rbox(3, 0.18, 0.8, 0.08), whiteGloss); bench.position.set(x0 + 1.2, FLOOR + 0.5, cz + 6); bench.rotation.y = Math.PI / 2; room.add(bench);
addCol(x0 + 1.2, cz + 6, 1.5, FLOOR + 0.7);
// Bande autour du court : le même tapis à poils longs bleu-vert que dans les couloirs
{
  const MX = (x1 - x0) * 40 / 512, MZ = (z1 - z0) * 60 / 1024;   // largeur des bandes (d'après la texture du court)
  const strips = [[x0, x0 + MX, z0, z1], [x1 - MX, x1, z0, z1], [x0 + MX, x1 - MX, z0, z0 + MZ], [x0 + MX, x1 - MX, z1 - MZ, z1]];
  const fiber = new THREE.ConeGeometry(0.04, 0.22, 4); fiber.translate(0, 0.11, 0);
  const cols = [0x18b8c8, 0x2a7bff, 0x3fd96a, 0x1fd6b0].map(c => C(c)), baseMat = new THREE.MeshStandardMaterial({ color: C(0x1894b8), roughness: 0.9 });
  const n = Math.round(strips.reduce((a, [ax, bx, az, bz]) => a + (bx - ax) * (bz - az), 0) * 66);
  const im = new THREE.InstancedMesh(fiber, new THREE.MeshStandardMaterial({ roughness: 0.85 }), n), o = new THREE.Object3D();
  let i = 0;
  for (const [ax, bx, az, bz] of strips) {
    const base = new THREE.Mesh(new THREE.PlaneGeometry(bx - ax, bz - az), baseMat); base.rotation.x = -Math.PI / 2; base.position.set((ax + bx) / 2, FLOOR + 0.045, (az + bz) / 2); room.add(base);
    const m = Math.round((bx - ax) * (bz - az) * 66);
    for (let k = 0; k < m && i < n; k++, i++) {
      o.position.set(ax + Math.random() * (bx - ax), FLOOR + 0.04, az + Math.random() * (bz - az));
      o.rotation.set((Math.random() - 0.5) * 0.8, Math.random() * 6, (Math.random() - 0.5) * 0.8); o.scale.set(1, 0.6 + Math.random() * 0.8, 1);
      o.updateMatrix(); im.setMatrixAt(i, o.matrix); im.setColorAt(i, cols[i % 4].clone().multiplyScalar(0.8 + Math.random() * 0.4));
    }
  }
  im.count = i; room.add(im);
}
mergeStatic(room);

// ---------- Raquette (sur son support, puis dans la main de Lumo) ----------
function racket() {
  const g = new THREE.Group();
  const frame = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.025, 8, 32), new THREE.MeshPhysicalMaterial({ color: C(0x19b6ff), roughness: 0.1, clearcoat: 1 }));
  frame.scale.set(1, 1.3, 1); frame.position.y = 0.55; g.add(frame);
  const strings = new THREE.Mesh(new THREE.CircleGeometry(0.19, 24), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, side: THREE.DoubleSide }));
  strings.scale.set(1, 1.3, 1); strings.position.y = 0.55; g.add(strings);
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.32, 10), new THREE.MeshPhysicalMaterial({ color: C(0x18263a), roughness: 0.4 }));
  handle.position.y = 0.16; g.add(handle);
  return g;
}
export const TENNIS_SPOT = { x: cx, z: z1 - 5 }, SPOT = TENNIS_SPOT;   // point d'intérêt : prendre la raquette
const standR = racket(); standR.position.set(SPOT.x + 0.9, FLOOR + 0.35, SPOT.z + 0.5); standR.rotation.set(0.2, 0, 0.15); room.add(standR);
const held = racket(); held.position.set(-0.55, -0.05, 0.25); held.rotation.set(0, 0, 0.35); held.visible = false; spinG.add(held);

// ---------- Balle, cible, viseur ----------
const ball = new THREE.Mesh(new THREE.SphereGeometry(0.13, 20, 14), ballMat); ball.visible = false; ball.castShadow = true; scene.add(ball);
const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.16, 16), new THREE.MeshBasicMaterial({ color: 0x001830, transparent: true, opacity: 0.3, depthWrite: false }));
shadow.rotation.x = -Math.PI / 2; shadow.visible = false; scene.add(shadow);
const target = new THREE.Group(); target.visible = false; scene.add(target);
[[1, 0.82, 0xff3fa8], [0.62, 0.44, 0xffffff], [0.3, 0, 0xffd21e]].forEach(([ro, ri, c]) => {
  const m = new THREE.Mesh(ri ? new THREE.RingGeometry(ri, ro, 40) : new THREE.CircleGeometry(ro, 40), new THREE.MeshBasicMaterial({ color: C(c) }));
  m.position.z = 0.002 * (3 - ro); target.add(m);
});
// Flèche 3D (la même que dans le jeu de l'avion) : en haut, au-dessus du centre du terrain, elle pointe vers la balle.
// Affichée pendant les deux premiers points de chaque partie, puis elle se replie.
const arrow = new THREE.Group(); arrow.visible = false; scene.add(arrow);
{
  const sh = new THREE.Shape([[0, 0.55], [0.42, 0.08], [0.17, 0.08], [0.17, -0.45], [-0.17, -0.45], [-0.17, 0.08], [-0.42, 0.08]].map(([x, y]) => new THREE.Vector2(x, y)));
  const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.04, bevelSegments: 4 });
  geo.rotateX(Math.PI / 2); geo.translate(0, 0.05, 0);   // à plat, pointe vers +z local (lookAt l'oriente vers la balle)
  arrow.add(new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({ color: C(0x3ee81a), roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.03, emissive: C(0x2bd61a), emissiveIntensity: 0.35 })));
}
const ARROW_AT = new THREE.Vector3(cx, FLOOR + TH - 0.75, cz);   // sous le plafond, au centre du terrain : en haut de l'écran
const arrowPop = { s: 0, v: 0 };
const landing = new THREE.Mesh(new THREE.RingGeometry(0.35, 0.5, 32), new THREE.MeshBasicMaterial({ color: C(0xffd21e), transparent: true, opacity: 0.8, depthWrite: false }));
landing.rotation.x = -Math.PI / 2; landing.visible = false; scene.add(landing);
const reticle = new THREE.Mesh(new THREE.RingGeometry(0.16, 0.22, 32), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthWrite: false }));
reticle.visible = false; scene.add(reticle);

// ---------- Jeu ----------
const G = 9.0, BASE_Z = z0 + 18;   // ligne de fond du joueur, à 18 m du mur
const W = { sw: -1, on: false, state: 'serve', p: new THREE.Vector3(), v: new THREE.Vector3(), aim: new THREE.Vector2(cx, FLOOR + 2.5), score: 0, best: 0, lives: 3, tr: 1.6, tx: cx, ty: FLOOR + 2.4, cool: 0, swing: 0, click: false, over: false, pointer: false };
try { W.best = parseInt(localStorage.getItem('tennisBest'), 10) || 0; } catch (e) { /* stockage indisponible */ }
export const isTennis = () => W.on;
const hud = document.createElement('div'); hud.id = 'tennisUI'; hud.className = 'glass'; hud.hidden = true; document.body.append(hud);
const help = document.createElement('div'); help.id = 'tennisHelp'; help.className = 'glass'; help.hidden = true;
help.innerHTML = '<kbd>W A S D</kbd> move · mouse or <kbd>←</kbd><kbd>↑</kbd><kbd>↓</kbd><kbd>→</kbd> aim · <kbd>Space</kbd> / click hit · <kbd>Esc</kbd> leave'; document.body.append(help);
const big = document.createElement('div'); big.id = 'tennisBig'; big.hidden = true; document.body.append(big);
const shout = (text, col = '#ffffff', secs = 0.9) => { big.textContent = text; big.style.color = col; big.hidden = false; big.classList.remove('pop'); void big.offsetWidth; big.classList.add('pop'); clearTimeout(shout.h); if (secs) shout.h = setTimeout(() => { big.hidden = true; }, secs * 1000); };
const msg = { text: '', t: 0 };
const say = (text, secs = 1.2) => { msg.text = text; msg.t = secs; };
function drawHud() {
  hud.innerHTML = `<span>Score <strong>${W.score}</strong></span><span>Best ${W.best}</span><span class="lives">${'●'.repeat(W.lives)}${'○'.repeat(3 - W.lives)}</span><span>Target ⌀ ${(W.tr * 2).toFixed(1)} m</span>` +
    (W.over ? '<em>Game over · Space to play again</em>' : msg.t > 0 ? `<em>${msg.text}</em>` : '');
}
function newTarget() {
  W.tx = x0 + 1.2 + W.tr + Math.random() * (x1 - x0 - 2.4 - W.tr * 2);
  W.ty = FLOOR + 0.9 + W.tr + Math.random() * (TH - 2.2 - W.tr * 2);
  target.position.set(W.tx, W.ty, WZ + 0.02); target.scale.setScalar(W.tr);
}
function reset() { Object.assign(W, { state: 'serve', score: 0, lives: 3, tr: 1.6, over: false, count: 3 }); newTarget(); drawHud(); }
export function enterTennis() {
  W.on = true; W.snap = true; reset();
  P.pos.set(cx, FLOOR, BASE_Z); P.face = Math.PI; P.vx = P.vz = P.vy = 0;
  held.visible = true; standR.visible = false; ball.visible = shadow.visible = target.visible = reticle.visible = true; arrowPop.s = arrowPop.v = 0;
  hud.hidden = help.hidden = false; document.body.classList.add('tennis');
  bloop(300, 800, 0.08, 0.3);
}
export function exitTennis() {
  W.on = false;
  spinG.rotation.y = 0; W.sw = -1;
  held.visible = false; standR.visible = true; ball.visible = shadow.visible = target.visible = reticle.visible = arrow.visible = landing.visible = false; big.hidden = true;
  hud.hidden = help.hidden = true; document.body.classList.remove('tennis');
  P.pos.set(SPOT.x, FLOOR, SPOT.z + 1.2); P.face = 0; rig.yaw = Math.PI; rig.pitch = 0.24; snapCamera(P.pos);
  bloop(700, 200, 0.06, 0.3);
}
addPOI({ x: SPOT.x, y: FLOOR, z: SPOT.z, r: 2.4, label: 'Tennis · hit the wall', labelPos: [SPOT.x + 0.9, FLOOR + 2.3, SPOT.z + 0.5], size: 1.8, facing: 0, open: () => { howTo('tennis', enterTennis); return null; } });

// Visée à la souris : rayon caméra → plan du mur ; un clic frappe
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), wallPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -WZ), hitP = new THREE.Vector3();
renderer.domElement.addEventListener('pointermove', e => {
  if (!W.on) return;
  ndc.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); ray.setFromCamera(ndc, camera);
  if (ray.ray.intersectPlane(wallPlane, hitP)) { W.aim.set(hitP.x, hitP.y); W.pointer = true; }
});
renderer.domElement.addEventListener('pointerdown', () => { if (W.on) W.click = true; });

const lerp = (a, b, k) => a + (b - a) * k, camT = new THREE.Vector3();
// Coup droit en images clés (repère de Lumo : +z devant) : prêt → préparation derrière → frappe devant → fin sur l'épaule opposée → retour
const KEYS = [
  [0.00, [0.55, -0.05, 0.25], [0, 0, -0.35], 0],
  [0.12, [0.7, 0.05, -0.45], [0.2, 1.3, -0.7], 0.5],
  [0.38, [0.62, 0.0, 0.6], [0, -0.1, -1.35], 0],
  [0.62, [0.05, 0.4, 0.55], [0.2, -1.3, -2.0], -0.5],
  [0.85, [-0.45, 0.78, 0.05], [0.5, -2.3, -2.6], -0.7],
  [1.00, [-0.45, 0.78, 0.05], [0.5, -2.3, -2.6], -0.7]
];
const SW_T = 0.55, BACK_T = 0.3;   // durée du geste, puis retour en position d'attente
const ss = k => k * k * (3 - 2 * k);
function forehand(dt) {
  let pos, rot, turn;
  if (W.sw >= 0) {
    W.sw += dt;
    const p = Math.min(1, W.sw / SW_T);
    let i = 0; while (i < KEYS.length - 2 && p > KEYS[i + 1][0]) i++;
    const [p0, a0, r0, t0] = KEYS[i], [p1, a1, r1, t1] = KEYS[i + 1], k = ss(clamp((p - p0) / (p1 - p0), 0, 1));
    pos = a0.map((v, j) => lerp(v, a1[j], k)); rot = r0.map((v, j) => lerp(v, r1[j], k)); turn = lerp(t0, t1, k);
    if (W.sw > SW_T) {   // retour doux en position d'attente
      const b = ss(clamp((W.sw - SW_T) / BACK_T, 0, 1)), [, a2, r2, t2] = KEYS[0];
      pos = pos.map((v, j) => lerp(v, a2[j], b)); rot = rot.map((v, j) => lerp(v, r2[j], b)); turn = lerp(turn, t2, b);
      if (b >= 1) W.sw = -1;
    }
  } else { [, pos, rot, turn] = KEYS[0]; }
  // Images clés écrites pour le côté +x de Lumo (sa gauche) : on les retourne pour un coup droit de droitier
  held.position.set(-pos[0], pos[1], pos[2]); held.rotation.set(rot[0], -rot[1], -rot[2]);
  spinG.rotation.y = -turn;   // rotation du buste
}
function launchTo(px, py, pz, speed) {   // trajectoire balistique qui atteint (px, py, pz)
  const d = Math.hypot(px - W.p.x, py - W.p.y, pz - W.p.z), t = d / speed;
  W.v.set((px - W.p.x) / t, (py - W.p.y) / t + 0.5 * G * t, (pz - W.p.z) / t);
}
export function updateTennis(dt, t, mv) {
  // Déplacements sur le fond de court
  P.pos.x = clamp(P.pos.x + mv.ix * 7 * dt, x0 + 1, x1 - 1);
  P.pos.z = clamp(P.pos.z - mv.iy * 7 * dt, BASE_Z - 6, z1 - 3);
  P.face = Math.PI;
  const moving = Math.hypot(mv.ix, mv.iy) > 0.1;
  // Visée : souris, ou flèches (le viseur suit le joueur tant qu'on n'a pas visé)
  const ax = (keys.ArrowRight ? 1 : 0) - (keys.ArrowLeft ? 1 : 0), ay = (keys.ArrowUp ? 1 : 0) - (keys.ArrowDown ? 1 : 0);
  if (ax || ay) { W.aim.x += ax * 7 * dt; W.aim.y += ay * 4 * dt; W.pointer = true; }
  if (!W.pointer) W.aim.set(lerp(W.aim.x, P.pos.x, damp(3, dt)), FLOOR + 2.4);
  W.aim.set(clamp(W.aim.x, x0 + 0.5, x1 - 0.5), clamp(W.aim.y, FLOOR + 0.5, FLOOR + TH - 0.6));
  reticle.position.set(W.aim.x, W.aim.y, WZ + 0.04);

  const swing = (input.jump || input.interact || W.click) && W.cool <= 0 && !(W.count > 0);
  W.click = false; input.jump = false;
  W.cool -= dt; W.swing = Math.max(0, W.swing - dt * 5);
  if (swing) { W.cool = 0.3; W.swing = 1; W.sw = 0; }
  forehand(dt);
  msg.t -= dt;

  if (W.count > 0) {
    // Compte à rebours avant la partie : 3, 2, 1, GO!
    const before = Math.ceil(W.count); W.count -= dt; const now = Math.ceil(W.count);
    if (now !== before || big.hidden) { if (now > 0) { shout(String(now), '#ffffff', 0); tone([523], 'sine', 0.05, 0.15, 0.08); } else { shout('GO!', '#b6ff7a', 0.8); tone([784, 1047], 'triangle', 0.05, 0.25, 0.1); } }
    say('Aim at the target · hit when the ball reaches you', 0.2);
    W.p.set(P.pos.x + 0.5, FLOOR + 1.3, P.pos.z - 0.5); W.v.set(0, 0, 0);
  } else if (W.over) { if (swing) reset(); }
  else if (W.state === 'serve') {
    // Balle lancée en l'air devant le joueur, prête à être servie
    W.p.set(P.pos.x + 0.5, FLOOR + 1.3 + Math.abs(Math.sin(t * 3)) * 0.4, P.pos.z - 0.5); W.v.set(0, 0, 0);
    if (swing) { launchTo(W.aim.x, W.aim.y, WZ, 17); W.state = 'out'; bloop(500, 260, 0.1, 0.12); }
  } else {
    W.v.y -= G * dt; W.p.addScaledVector(W.v, dt);
    if (W.p.y < FLOOR + 0.13 && W.v.y < 0) { W.p.y = FLOOR + 0.13; W.v.y *= -0.72; W.v.x *= 0.92; W.v.z *= 0.92; bloop(220, 160, 0.03, 0.06); }
    if (W.p.x < x0 + 0.13 || W.p.x > x1 - 0.13) { W.v.x *= -0.8; W.p.x = clamp(W.p.x, x0 + 0.13, x1 - 0.13); }
    if (W.state === 'out' && W.p.z <= WZ + 0.13) {
      // Impact sur le mur : dans la cible ? La cible rétrécit et bouge ; la balle repart vers le joueur
      W.p.z = WZ + 0.13;
      const inT = Math.hypot(W.p.x - W.tx, W.p.y - W.ty) < W.tr;
      if (inT) {
        W.score++; if (W.score > W.best) { W.best = W.score; try { localStorage.setItem('tennisBest', String(W.best)); } catch (e) { /* stockage indisponible */ } }
        tone([660, 880], 'triangle', 0.06, 0.3, 0.08); bubbleBurst(W.p.x, W.p.y, W.p.z + 0.3, 16, 3, 1.5, 0.15, 0.9);
        W.tr = Math.max(0.28, W.tr * 0.86); newTarget(); say(W.tr <= 0.3 ? 'Bullseye!' : 'Hit!', 1);
      } else { bloop(180, 120, 0.06, 0.1); say('Missed the target', 1); }
      const speed = Math.min(22, 13 + W.score * 0.5);   // de plus en plus rapide
      launchTo(clamp(P.pos.x + (Math.random() - 0.5) * 7, x0 + 1.2, x1 - 1.2), FLOOR + 1.0, BASE_Z + (Math.random() - 0.6) * 2, speed);
      W.state = 'back';
    } else if (W.state === 'back') {
      const dx = Math.abs(W.p.x - P.pos.x), dz = W.p.z - P.pos.z;
      if (swing) {
        // Retour sur le timing : idéal quand la balle arrive à hauteur du joueur (dz ≈ -0.2)
        const err = dz + 0.2;
        if (dx >= 1.8 || W.p.y > FLOOR + 3) shout(dx >= 1.8 ? 'Too far!' : 'Too high!', '#ff7a9a');
        else if (err < -2.2) shout('Way too early', '#ff7a9a');
        else if (err > 1.4) shout('Too late', '#ff7a9a');
        else {
          const q = Math.abs(err) < 0.45 ? 'Perfect!' : err < 0 ? 'Early' : 'Late';
          shout(q, q === 'Perfect!' ? '#b6ff7a' : '#ffd21e');
          // Trop tôt : la balle part à gauche ; trop tard : à droite (comme un vrai coup droit)
          const off = q === 'Perfect!' ? 0 : clamp(err, -2, 1.4) * 1.6;
          launchTo(W.aim.x + off, W.aim.y + (q === 'Perfect!' ? 0 : Math.abs(off) * 0.3), WZ, Math.min(24, 17 + W.score * 0.4) * (q === 'Perfect!' ? 1.1 : 1));
          W.state = 'out'; bloop(q === 'Perfect!' ? 640 : 480, 260, 0.1, 0.12);
        }
      }
      else if (W.p.z > P.pos.z + 2.5 || W.p.z > z1 - 0.5) {
        W.lives--; shout('Missed! Swing when the ball reaches you', '#ff7a9a', 1.4); bloop(400, 150, 0.06, 0.3);
        if (W.lives <= 0) { W.over = true; tone([523, 392, 330], 'sine', 0.12, 0.5, 0.08); shout(`Game over · ${W.score}`, '#ffffff', 2.5); }
        W.state = 'serve';
      }
    }
  }
  ball.position.copy(W.p); shadow.position.set(W.p.x, FLOOR + 0.05, W.p.z);
  // Flèche fixe en haut, au centre du terrain, qui pivote vers la balle ; repliée après les deux premiers points
  const showArrow = W.on && !W.over && W.score < 2;
  arrowPop.v += ((showArrow ? 1 : 0) - arrowPop.s) * 160 * dt - arrowPop.v * 13 * dt; arrowPop.s = Math.max(0, arrowPop.s + arrowPop.v * dt);
  arrow.visible = arrowPop.s > 0.02;
  if (arrow.visible) { arrow.position.copy(ARROW_AT); arrow.position.y += Math.sin(t * 2.4) * 0.08; arrow.lookAt(W.p); arrow.scale.setScalar(1.1 * arrowPop.s); }
  // Où la balle croisera la ligne du joueur (quand elle revient) : anneau au sol
  landing.visible = W.state === 'back' && W.v.z > 0;
  if (landing.visible) { const tt = (P.pos.z - W.p.z) / W.v.z; landing.position.set(clamp(W.p.x + W.v.x * Math.max(tt, 0), x0 + 0.5, x1 - 0.5), FLOOR + 0.05, P.pos.z); landing.scale.setScalar(1 + Math.sin(t * 8) * 0.08); }
  target.position.z = WZ + 0.02 + Math.sin(t * 4) * 0.003;
  // Caméra derrière le joueur, légèrement surélevée, le mur en face
  camT.set(lerp(cx, P.pos.x, 0.6), FLOOR + 3.8, Math.min(P.pos.z + 6.2, z1 - 0.5));   // reste dans la salle
  if (W.snap) { camera.position.copy(camT); W.snap = false; } else camera.position.lerp(camT, damp(6, dt));
  camera.lookAt(lerp(cx, P.pos.x, 0.3), FLOOR + 2.2, WZ);
  drawHud();
  return { moving, fast: false, speed: moving ? 7 : 0 };
}
