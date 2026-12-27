// Planche de surf volante : modèle, conduite et posture
import { THREE, C, clamp, damp, FLOOR, H, floorAt, resolve, zoneAt } from './core.js';
import { scene } from './scene.js';
import { sphereGeo, canvasTex } from './materials.js';
import { droplet, ripple } from './splash.js';
import { spawnBubble, bubbleBurst } from './bubbles.js';
import { bloop } from './audio.js';
import { input } from './input.js';
import { lumo, spinG, blob, P } from './player.js';
import { makeLabel, popSpring, inSight, faceCamera } from './interact.js';
import { TOWER } from './world/aloha.js';

const HOVER = 0.9;

// ---------- Modèle ----------
export const board = new THREE.Group(); board.rotation.order = 'YXZ'; scene.add(board);
const L = 3.0, W = 0.5;
const outline = [];
for (let i = 0; i <= 48; i++) {
  const t = i / 48, w = W * Math.pow(Math.sin(Math.PI * (0.12 + 0.88 * t)), 0.55);
  outline.push(new THREE.Vector2(w, -(t * L - L / 2)));   // le nez finit en +z après rotation
}
for (let i = 47; i >= 0; i--) outline.push(new THREE.Vector2(-outline[i].x, outline[i].y));
const shape = new THREE.Shape(outline);

const deckGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.06, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 4, curveSegments: 8 });
deckGeo.rotateX(-Math.PI / 2);
const deck = new THREE.Mesh(deckGeo, new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.02, emissive: 0xffffff, emissiveIntensity: 0.08, envMapIntensity: 1.5 }));
deck.castShadow = true; board.add(deck);
const flat = new THREE.ShapeGeometry(shape); flat.rotateX(-Math.PI / 2);
const stripe = new THREE.Mesh(flat, new THREE.MeshPhysicalMaterial({ color: C(0x3ee81a), roughness: 0.08, clearcoat: 1 }));
stripe.scale.set(0.22, 1, 0.88); stripe.position.y = 0.116; board.add(stripe);
const cyanMat = new THREE.MeshPhysicalMaterial({ color: C(0x00c8ff), roughness: 0.08, clearcoat: 1 });
[-0.17, 0.17].forEach(x => { const s = new THREE.Mesh(flat, cyanMat); s.scale.set(0.05, 1, 0.78); s.position.set(x, 0.117, -0.05); board.add(s); });
const under = new THREE.Mesh(flat, new THREE.MeshBasicMaterial({ color: C(0x3ee0ff), side: THREE.DoubleSide }));
under.scale.set(0.8, 1, 0.85); under.position.y = -0.065; board.add(under);
const haloTex = canvasTex(128, 128, g => {
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(160,240,255,1)'); gr.addColorStop(0.4, 'rgba(40,190,255,.5)'); gr.addColorStop(1, 'rgba(0,120,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
});
const halo = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 4.2), new THREE.MeshBasicMaterial({ map: haloTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
halo.rotation.x = -Math.PI / 2; halo.position.y = -0.3; board.add(halo);
const finMat = new THREE.MeshPhysicalMaterial({ color: C(0x0a8cff), roughness: 0.1, clearcoat: 1 });
[[0, -0.14, -1.15], [0.24, -0.11, -0.98], [-0.24, -0.11, -0.98]].forEach(([x, y, z]) => {
  const f = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.26, 4), finMat); f.rotation.x = Math.PI; f.scale.z = 0.25; f.position.set(x, y, z); board.add(f);
});
const noseLight = new THREE.Mesh(sphereGeo, new THREE.MeshBasicMaterial({ color: C(0xb4ff3a) })); noseLight.scale.setScalar(0.05); noseLight.position.set(0, 0.13, 1.2); board.add(noseLight);
const stand = new THREE.Group(); stand.position.set(0, 0.11, -0.05); board.add(stand);

// ---------- État ----------
// Garée juste devant l'arrivée « Hawaii » (même point que l'onglet du menu), tournée vers l'Aloha Tower
const HI = [TOWER.x + Math.sin(TOWER.face) * 11 + Math.cos(TOWER.face) * 14, TOWER.z + Math.cos(TOWER.face) * 11 - Math.sin(TOWER.face) * 14];
const HI_DIR = Math.atan2(TOWER.x - HI[0], TOWER.z - HI[1]);
const BX = HI[0] + Math.sin(HI_DIR) * 2.6, BZ = HI[1] + Math.cos(HI_DIR) * 2.6;
export const B = {
  pos: new THREE.Vector3(BX, H(BX, BZ) + HOVER, BZ), heading: HI_DIR, vel: new THREE.Vector3(), vy: 0,
  roll: 0, pitch: 0, hovering: true, speed: 0, crouch: 0, emitAcc: 0
};
let riding = false;
export const isRiding = () => riding;

export function mountBoard() {
  riding = true; P.rollT = -1; P.flipT = -1; spinG.rotation.set(0, 0, 0);
  stand.add(lumo); lumo.position.set(0, 0, 0); lumo.rotation.set(0, Math.PI / 2, 0); lumo.scale.setScalar(0.85);
  blob.visible = false; P.sqv -= 4;
  bloop(200, 600, 0.08, 0.3);
  bubbleBurst(B.pos.x, B.pos.y, B.pos.z, 12, 2.5, 1.5, 0.16, 1.0);
}

export function dismountBoard() {
  riding = false; scene.add(lumo); lumo.scale.setScalar(1);
  const sx = Math.cos(B.heading), sz = -Math.sin(B.heading);
  // Descente sur le côté libre ; si les deux côtés sont bloqués (couloir étroit), sur place
  const y0 = B.pos.y - HOVER;
  const side = resolve(B.pos.x, B.pos.z, B.pos.x + sx * 2.2, B.pos.z + sz * 2.2, y0, 0.45, false)
    || resolve(B.pos.x, B.pos.z, B.pos.x - sx * 2.2, B.pos.z - sz * 2.2, y0, 0.45, false) || [B.pos.x, B.pos.z];
  const [nx, nz] = side;
  P.pos.set(nx, Math.max(B.pos.y - HOVER, floorAt(nx, nz, B.pos.y).f), nz);
  P.face = B.heading; P.vx = B.vel.x * 0.4; P.vz = B.vel.z * 0.4; P.vy = 5; P.grounded = false; P.jumps = 1;
  blob.visible = true; bloop(500, 250, 0.06, 0.25);
}

function groundUnder(x, z, y) {
  const fl = floorAt(x, z, y);
  return { g: Math.max(fl.f, 0), water: fl.f < 0 };   // la planche glisse sur l'eau
}

// ---------- Conduite ----------
export function updateBoard(dt, t, mv) {
  const steer = clamp(mv.ix, -1, 1), thr = clamp(mv.iy, -1, 1), boost = mv.sprint;
  let fx = Math.sin(B.heading), fz = Math.cos(B.heading);
  let s = B.vel.x * fx + B.vel.z * fz, lat = B.vel.x * Math.cos(B.heading) - B.vel.z * Math.sin(B.heading);

  const maxS = boost ? 34 : 22;
  if (thr > 0) s += (boost ? 30 : 18) * thr * dt;
  else if (thr < 0) s += (s > 0 ? 28 : 10) * thr * dt;
  s -= s * (thr === 0 ? 0.6 : 0.25) * dt;
  if (s > maxS) s = Math.max(maxS, s - 25 * dt);
  s = Math.max(s, -6);

  // Virage : plus vif à vitesse moyenne, réduit en l'air ; la planche dérape un peu (grip)
  const turn = 2.5 * (0.5 + 0.5 * Math.min(Math.abs(s) / 12, 1)) * (B.hovering ? 1 : 0.6);
  B.heading -= steer * turn * dt * (s < -0.5 ? -1 : 1);
  lat *= Math.exp(-dt * (boost ? 2.2 : 3.5));
  fx = Math.sin(B.heading); fz = Math.cos(B.heading);
  const sx = Math.cos(B.heading), sz = -Math.sin(B.heading);
  B.vel.set(fx * s + sx * lat, 0, fz * s + sz * lat);
  B.speed = s;

  const gy = B.pos.y - HOVER;
  const r = resolve(B.pos.x, B.pos.z, B.pos.x + B.vel.x * dt, B.pos.z + B.vel.z * dt, gy, 0.9, false);
  if (r) { B.pos.x = r[0]; B.pos.z = r[1]; }
  else if (Math.hypot(B.vel.x, B.vel.z) > 4) { B.vel.multiplyScalar(-0.35); P.sqv -= 3; bloop(180, 90, 0.1, 0.25); }
  else B.vel.set(0, 0, 0);

  // Lévitation à ressort au-dessus du sol
  const { g, water } = groundUnder(B.pos.x, B.pos.z, gy);
  const target = g + HOVER + Math.sin(t * 3) * 0.07;
  if (input.jump && B.hovering) {
    B.vy = 10; B.hovering = false; P.sqv += 4; bloop(300, 700);
    bubbleBurst(B.pos.x, g + 0.3, B.pos.z, 12, 3, 1.5, 0.17, 1.0);
  }
  if (B.pos.y < target + 0.5 && B.vy <= 2) {
    if (!B.hovering && B.vy < -6) { P.sqv -= Math.min(-B.vy * 0.4, 6); bloop(500, 220, 0.05); bubbleBurst(B.pos.x, g + 0.2, B.pos.z, 10, 3, 1, 0.16, 0.9); }
    B.hovering = true;
    B.vy += ((target - B.pos.y) * 45 - B.vy * 9) * dt;
  } else { B.hovering = false; B.vy -= 24 * dt; }
  B.pos.y += B.vy * dt;
  if (B.pos.y < g + 0.3) { B.pos.y = g + 0.3; B.vy = Math.max(B.vy, 0); }
  const zk = zoneAt(B.pos.x, B.pos.z);
  if (zk && gy < zk.ceil && B.pos.y + 1.8 > zk.ceil) { B.pos.y = zk.ceil - 1.8; if (B.vy > 0) B.vy = 0; }

  // Inclinaisons : on se penche du côté du virage, le nez suit la pente et monte à l'accélération
  const hF = Math.max(H(B.pos.x + fx * 1.3, B.pos.z + fz * 1.3), 0), hB = Math.max(H(B.pos.x - fx * 1.3, B.pos.z - fz * 1.3), 0);
  const slope = B.hovering ? -Math.atan2(hF - hB, 2.6) : 0;
  const pitchT = slope - thr * 0.07 - clamp(B.vy * 0.03, -0.35, 0.35) * (B.hovering ? 0.3 : 1);
  const carve = Math.min(Math.abs(s) / 14, 1);
  const rollT = steer * carve * 0.6 + clamp(-lat * 0.04, -0.25, 0.25);
  B.pitch += (pitchT - B.pitch) * damp(6, dt);
  B.roll += (rollT - B.roll) * damp(5, dt);
  B.crouch += (Math.abs(steer) * carve + (boost ? 0.5 : 0) - B.crouch) * damp(4, dt);

  // Bulles qui s'échappent derrière la planche (plus nombreuses en carving) ; gerbes d'eau sur le lac
  const spd = Math.hypot(B.vel.x, B.vel.z), rr = () => Math.random() - 0.5;
  const tx = B.pos.x - fx * 1.4, tz = B.pos.z - fz * 1.4;
  if (boost && spd > 2) B.emitAcc += dt * (8 + spd * 0.45 + (Math.abs(steer) * spd > 10 ? 6 : 0));   // seulement en boost
  while (B.emitAcc > 1) {
    B.emitAcc--;
    spawnBubble(tx + rr() * 0.7, B.pos.y - 0.1 + Math.random() * 0.3, tz + rr() * 0.7,
      -B.vel.x * 0.05 + rr() * 0.8, 0.3 + Math.random() * 0.7, -B.vel.z * 0.05 + rr() * 0.8, boost ? 0.2 : 0.14, 1.4);
  }
  if (water && B.pos.y - g < 1.6) {
    if (spd > 5) for (let k = 0; k < 2; k++) {
      const side = Math.random() < 0.5 ? -1 : 1, out = (1.5 + spd * 0.12) * side;
      droplet(B.pos.x + sx * 0.5 * side - fx * 0.6, g + 0.1, B.pos.z + sz * 0.5 * side - fz * 0.6, sx * out - B.vel.x * 0.15, 3 + Math.random() * 2.5, sz * out - B.vel.z * 0.15, 0.07, 1.2, g, false);
    }
    B.wakeT = (B.wakeT || 0) - dt;
    if (B.wakeT <= 0 && spd > 1.5) { B.wakeT = 0.12; ripple(B.pos.x - fx * 1.2, g, B.pos.z - fz * 1.2, 2.5 + spd * 0.08, 1.4); }
  }
  return { moving: spd > 1, fast: boost && s > 18, speed: Math.abs(s) };
}

// Planche garée : elle flotte et ralentit
export function idleBoard(dt, t) {
  B.vel.multiplyScalar(Math.exp(-dt * 2));
  const r = resolve(B.pos.x, B.pos.z, B.pos.x + B.vel.x * dt, B.pos.z + B.vel.z * dt, B.pos.y - HOVER, 0.9, false);
  if (r) { B.pos.x = r[0]; B.pos.z = r[1]; } else B.vel.set(0, 0, 0);
  const { g } = groundUnder(B.pos.x, B.pos.z, B.pos.y - HOVER);
  const target = g + 0.7 + Math.sin(t * 2) * 0.08;
  B.vy += ((target - B.pos.y) * 30 - B.vy * 7) * dt;
  B.pos.y += B.vy * dt;
  B.roll *= 1 - Math.min(1, dt * 3); B.pitch *= 1 - Math.min(1, dt * 3); B.crouch *= 1 - Math.min(1, dt * 3);
  B.speed = 0;
}

export function placeBoard(t) {
  board.position.copy(B.pos);
  board.rotation.set(B.pitch, B.heading, B.roll);
  halo.material.opacity = 0.55 + Math.sin(t * 6) * 0.15;
  halo.scale.setScalar(1 + Math.min(Math.abs(B.speed) / 34, 1) * 0.3);
  noseLight.visible = Math.sin(t * 8) > -0.3;
}

// Étiquette qui surgit (petit rebond) devant la planche quand on s'en approche
const tag = makeLabel('Hoverboard - Surf');
const TAG = { s: 0, v: 0 };
export const boardTagShown = () => TAG.s > 0;
export function updateBoardTag(dt, show) {
  const dx = P.pos.x - B.pos.x, dz = P.pos.z - B.pos.z, d = Math.hypot(dx, dz) || 1;
  tag.position.set(B.pos.x + dx / d * 0.9, B.pos.y + 1.1, B.pos.z + dz / d * 0.9);
  popSpring(TAG, show && inSight(tag), dt);
  tag.visible = TAG.s > 0.01;
  if (!tag.visible) return;
  tag.scale.setScalar(2.2 * TAG.s);
  faceCamera(tag, dt, performance.now() / 1000);
}
