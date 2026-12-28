// Lumo : bonhomme en gelée vert-citron, déplacements à pied
import { THREE, wrap, ease, clamp, damp, FLOOR, floorAt, resolve, zoneAt } from './core.js';
import { scene, camera } from './scene.js';
import { sphereGeo, shine, whiteGloss } from './materials.js';
import { spawnBubble, bubbleBurst } from './bubbles.js';
import { ripple } from './splash.js';
import { bloop } from './audio.js';
import { input } from './input.js';
import { tint, layered } from './jelly.js';

// ---------- Modèle ----------
// Gelée verte qui vire au jaune vers le bas, cœur citron, contour bleu

const bodyGeo = tint(new THREE.LatheGeometry(new THREE.SplineCurve([
  new THREE.Vector2(0.001, 0), new THREE.Vector2(0.5, 0.03), new THREE.Vector2(0.66, 0.25), new THREE.Vector2(0.64, 0.6),
  new THREE.Vector2(0.52, 0.92), new THREE.Vector2(0.3, 1.1), new THREE.Vector2(0.001, 1.15)
]).getPoints(40), 48), 0x45d41c, 0xdcf53a, 0, 1.15);
const headGeo = tint(new THREE.SphereGeometry(1, 40, 24), 0x38cc2a, 0xc6f040, -1, 1);
const armGeo = tint(new THREE.SphereGeometry(1, 24, 16), 0x52d622, 0xa8ea32, -1, 1);

export const lumo = new THREE.Group();
export const spinG = new THREE.Group(); spinG.position.y = 0.9; lumo.add(spinG);   // pivot des saltos et roulades
const jellyG = new THREE.Group(); jellyG.position.y = -0.9; spinG.add(jellyG);     // écrasement depuis la base
const body = new THREE.Group(); jellyG.add(body);


layered(bodyGeo, body, [0, 0, 0], [1, 1, 0.85], { coreY: 0.15 });
const bodyShine = new THREE.Mesh(sphereGeo, shine); bodyShine.position.set(-0.25, 0.82, 0.35); bodyShine.scale.set(0.16, 0.08, 0.05); bodyShine.rotation.z = 0.5; bodyShine.renderOrder = 4; body.add(bodyShine);

const head = new THREE.Group(); head.position.y = 1.54; body.add(head);
layered(headGeo, head, [0, 0, 0], [0.52, 0.5, 0.5]);
const hs = new THREE.Mesh(sphereGeo, shine); hs.position.set(-0.2, 0.3, 0.26); hs.scale.set(0.14, 0.07, 0.05); hs.rotation.set(-0.5, -0.4, 0.5); hs.renderOrder = 4; head.add(hs);
const hs2 = new THREE.Mesh(sphereGeo, shine); hs2.position.set(0.22, 0.32, 0.22); hs2.scale.set(0.05, 0.03, 0.02); hs2.renderOrder = 4; head.add(hs2);


function limb(x, y, sx, sy) {
  const pivot = new THREE.Group(); pivot.position.set(x, y, 0); body.add(pivot);
  layered(armGeo, pivot, [0, -sy * 0.7, 0], [sx, sy, sx], { core: false }); return pivot;
}
const armL = limb(-0.6, 0.8, 0.15, 0.3), armR = limb(0.6, 0.8, 0.15, 0.3);
// ---------- Casquette à l'envers et lunettes de soleil Aero ----------
{
  const capMat = new THREE.MeshPhysicalMaterial({ color: 0x1a8cff, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05, emissive: 0x0a4cc0, emissiveIntensity: 0.15 });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.56, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), capMat);
  dome.scale.set(1, 0.72, 1); dome.position.y = 0.1; dome.rotation.x = -0.12; head.add(dome);
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.035, 10, 40), whiteGloss); band.rotation.x = Math.PI / 2 - 0.12; band.position.y = 0.11; head.add(band);
  const brim = new THREE.Mesh(sphereGeo, capMat); brim.scale.set(0.34, 0.035, 0.3); brim.rotation.x = 0.18; brim.position.set(0, 0.1, -0.6); head.add(brim);   // visière plate, vers l'arrière
  const btn = new THREE.Mesh(sphereGeo, whiteGloss); btn.scale.setScalar(0.06); btn.position.set(0, 0.5, -0.05); head.add(btn);
  const lensMat = new THREE.MeshPhysicalMaterial({ color: 0x19c8ff, metalness: 0.6, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.02, transparent: true, opacity: 0.88, envMapIntensity: 2.2, emissive: 0x0a5cc0, emissiveIntensity: 0.25 });
  [-1, 1].forEach(sd => {
    const lens = new THREE.Mesh(sphereGeo, lensMat); lens.scale.set(0.19, 0.12, 0.05); lens.position.set(sd * 0.19, 0.02, 0.47); lens.rotation.y = sd * 0.35; head.add(lens);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(1, 0.12, 8, 32), whiteGloss); rim.scale.set(0.19, 0.12, 0.12); rim.position.copy(lens.position); rim.rotation.y = sd * 0.35; head.add(rim);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.42), whiteGloss); arm.position.set(sd * 0.47, 0.04, 0.22); arm.rotation.y = sd * 0.25; head.add(arm);
  });
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.03, 0.03), whiteGloss); bridge.position.set(0, 0.05, 0.52); head.add(bridge);
}
scene.add(lumo);

// Bras en première personne : suivent la caméra, se balancent en marchant (plus fort en courant)
const fpArms = new THREE.Group(); fpArms.visible = false; scene.add(fpArms);
const fpL = new THREE.Group(), fpR = new THREE.Group(); fpArms.add(fpL, fpR);
[fpL, fpR].forEach(a => { layered(armGeo, a, [0, 0, -0.12], [0.11, 0.11, 0.3], { core: false }); a.rotation.y = 0; });
let fpAmp = 0;
export function updateFPArms(dt, t, on, { moving, fast }) {
  fpArms.visible = on; lumo.visible = !on;
  if (!on) return;
  fpArms.position.copy(camera.position); fpArms.quaternion.copy(camera.quaternion);
  fpAmp += ((moving ? (fast ? 1 : 0.6) : 0) - fpAmp) * damp(8, dt);
  const ph = P.phase, br = Math.sin(t * 2) * 0.01;
  [[fpL, -1], [fpR, 1]].forEach(([a, sd]) => {
    const sw = Math.sin(ph) * sd;   // bras opposés
    a.position.set(sd * 0.36, -0.4 + br + Math.abs(Math.cos(ph)) * 0.04 * fpAmp, -0.62 + sw * 0.16 * fpAmp);
    a.rotation.set(-0.15 + sw * 0.45 * fpAmp, sd * -0.12, sd * 0.1);
  });
}

export const blob = new THREE.Mesh(new THREE.CircleGeometry(0.7, 24), new THREE.MeshBasicMaterial({ color: 0x003080, transparent: true, opacity: 0.2, depthWrite: false }));
blob.rotation.x = -Math.PI / 2; scene.add(blob);

// ---------- État ----------
export const SPAWN = [0, FLOOR, 12];
export const P = {
  pos: new THREE.Vector3(...SPAWN), vx: 0, vz: 0, vy: 0, grounded: true, face: Math.PI, phase: 0,
  sq: 0, sqv: 0, jumps: 0, flipT: -1, rollT: -1, rollDir: 1, lean: 0, emitAcc: 0
};

const fwd = new THREE.Vector3(), right = new THREE.Vector3(), move = new THREE.Vector3();

// Déplacement à pied relatif à la caméra
export function updateFoot(dt, mv, camYaw) {
  let moving = false, fast = false;
  fwd.set(-Math.sin(camYaw), 0, -Math.cos(camYaw));
  right.set(Math.cos(camYaw), 0, -Math.sin(camYaw));
  move.copy(fwd).multiplyScalar(mv.iy).addScaledVector(right, mv.ix);
  const amt = Math.min(move.length(), 1);
  const { swim } = floorAt(P.pos.x, P.pos.z, P.pos.y);
  const speed = (swim ? (mv.sprint ? 6.5 : 4.5) : (mv.sprint ? 13 : 7.5)) * amt;
  if (amt > 0.05) move.normalize(); else move.set(0, 0, 0);
  const acc = damp(P.grounded ? 10 : 4, dt);
  P.vx += (move.x * speed - P.vx) * acc; P.vz += (move.z * speed - P.vz) * acc;

  // Roulade latérale
  if (input.roll && P.rollT < 0) { P.rollT = 0; P.rollDir = input.roll; P.sqv -= 2; bloop(420, 260, 0.06, 0.18); }
  let dx = P.vx * dt, dz = P.vz * dt;
  if (P.rollT >= 0) {
    P.rollT += dt;
    const p = Math.min(P.rollT / 0.5, 1);
    const rx = -Math.cos(P.face) * P.rollDir, rz = Math.sin(P.face) * P.rollDir;
    dx += rx * 12 * (1 - p * 0.6) * dt; dz += rz * 12 * (1 - p * 0.6) * dt;
    spinG.rotation.z = P.rollDir * Math.PI * 2 * ease(p);
    if (Math.random() < 0.35) spawnBubble(P.pos.x, P.pos.y + 0.4, P.pos.z, Math.random() - .5, 0.6 + Math.random(), Math.random() - .5, 0.14, 1.0);
    if (p >= 1) { P.rollT = -1; spinG.rotation.z = 0; }
  }
  const hv = Math.hypot(P.vx, P.vz);
  if (Math.abs(dx) + Math.abs(dz) > 1e-5) {
    const r = resolve(P.pos.x, P.pos.z, P.pos.x + dx, P.pos.z + dz, P.pos.y, 0.45, P.grounded);
    if (r) { P.pos.x = r[0]; P.pos.z = r[1]; } else { P.vx *= 0.2; P.vz *= 0.2; }
  }
  // Rotation douce vers la direction de course, avec inclinaison dans les virages
  if (hv > 0.4 && P.rollT < 0) {
    moving = true; fast = mv.sprint && hv > 9;
    const d = wrap(Math.atan2(P.vx, P.vz) - P.face);
    P.face += d * damp(fast ? 7 : 5.5, dt);
    P.lean += (clamp(d, -1, 1) * 0.3 * Math.min(hv / 8, 1) - P.lean) * damp(6, dt);
    P.phase += dt * hv * 1.2;
  } else {
    P.lean *= 1 - Math.min(1, dt * 6);
    // Retour en douceur à la pose de repos : on vise le multiple de π le plus proche
    // (réduire la phase brute la faisait défiler sur des dizaines de pas en une fraction de seconde : tremblement)
    P.phase %= Math.PI * 2;
    P.phase += (Math.round(P.phase / Math.PI) * Math.PI - P.phase) * damp(10, dt);
  }

  // Saut et double saut
  if (input.jump) {
    if (P.grounded) {
      P.vy = swim ? 7.5 : 10.5; P.grounded = false; P.jumps = 1; P.sqv += 5; bloop();
      bubbleBurst(P.pos.x, P.pos.y + 0.2, P.pos.z, 10, 2.2, 1.5, 0.16, 1.0);
    } else if (P.jumps < 2) {
      P.vy = 10; P.jumps = 2; P.flipT = 0; P.sqv += 4; bloop(480, 1100, 0.08, 0.22);
      for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2; spawnBubble(P.pos.x, P.pos.y + 0.5, P.pos.z, Math.cos(a) * 3.5, 0.3, Math.sin(a) * 3.5, 0.15, 0.9); }
    }
  }
  if (P.flipT >= 0) {
    P.flipT += dt; const p = Math.min(P.flipT / 0.55, 1);
    spinG.rotation.x = Math.PI * 2 * ease(p);
    if (p >= 1) { P.flipT = -1; spinG.rotation.x = 0; }
  }
  P.vy -= 26 * dt;
  P.pos.y += P.vy * dt;
  const fl = floorAt(P.pos.x, P.pos.z, P.pos.y);
  if (P.pos.y <= fl.f) {
    if (!P.grounded && P.vy < -4) {
      P.sqv -= Math.min(-P.vy * 0.45, 7); bloop(500, 220, 0.05);
      bubbleBurst(P.pos.x, fl.f + 0.15, P.pos.z, 6 + Math.round(Math.min(-P.vy, 10) * 0.6), 2, 0.8, 0.14, 0.9);
    }
    P.pos.y = fl.f; P.vy = 0; P.grounded = true; P.jumps = 0;
  } else if (P.pos.y > fl.f + 0.05) P.grounded = false;
  const zc = zoneAt(P.pos.x, P.pos.z);
  if (zc && P.pos.y < zc.ceil && P.pos.y + 1.9 > zc.ceil) { P.pos.y = zc.ceil - 1.9; if (P.vy > 0) P.vy = 0; }

  // Ondes quand on nage
  if (fl.swim && P.grounded) {
    P.ripT = (P.ripT || 0) - dt;
    if (P.ripT <= 0) { P.ripT = moving ? 0.25 : 0.9; ripple(P.pos.x, 0, P.pos.z, moving ? 2.2 : 1.4, 1.3); }
  }

  // Bulles qui s'échappent derrière, seulement en sprint
  if (moving && fast && P.grounded) {
    P.emitAcc += dt * 12;
    while (P.emitAcc > 1) {
      P.emitAcc--;
      spawnBubble(P.pos.x - P.vx * 0.06 + (Math.random() - .5) * 0.5, P.pos.y + 0.3 + Math.random() * 0.4, P.pos.z - P.vz * 0.06 + (Math.random() - .5) * 0.5,
        -P.vx * 0.08, 0.4 + Math.random() * 0.6, -P.vz * 0.08, fast ? 0.16 : 0.12, 1.1);
    }
  }
  return { moving, fast, speed: hv };
}

// Animation de la gelée (à pied ou debout sur la planche)
export function animateLumo(dt, t, { moving, fast, riding, roll = 0, crouch = 0, play = null }) {
  if (moving && P.grounded && !riding) P.sqv += Math.sin(P.phase * 2) * dt * 8;
  P.sqv += (-170 * P.sq - 7 * P.sqv) * dt;
  P.sq = clamp(P.sq + P.sqv * dt, -0.35, 0.35);
  const cw = crouch * 0.06, ch = crouch * 0.14;
  jellyG.scale.set(1 - P.sq * 0.5 + cw, 1 + P.sq - ch, 1 - P.sq * 0.5 + cw);
  head.position.y = 1.54 + P.sq * 0.15;
  head.rotation.z = Math.sin(t * 1.5) * 0.04 + P.sqv * 0.01;
  head.rotation.x = -P.sqv * 0.012;

  if (play) {
    // Sur scène : une main sur le manche, l'autre gratte, la tête bat la mesure
    body.position.y = play.bob; body.rotation.set(0.05, 0, 0);
    head.rotation.x = play.bob * 2.5;
    armR.rotation.set(-0.75, 0, 1.0);
    armL.rotation.set(-0.85 - play.strum * 0.55, 0, -0.35);
    lumo.position.copy(P.pos); lumo.rotation.y = P.face;
    blob.position.set(P.pos.x, P.pos.y + 0.12, P.pos.z); blob.scale.setScalar(1);
    return;
  }
  if (riding) {
    // Posture de surf : de profil, bras écartés, on se penche avec la planche
    body.position.y = 0;
    body.rotation.set(-roll * 0.9, 0, 0);
    armL.rotation.x = Math.sin(t * 2.1) * 0.12; armR.rotation.x = -armL.rotation.x;
    armL.rotation.z += (-1.25 + roll * 0.5 - armL.rotation.z) * damp(10, dt);
    armR.rotation.z += (1.25 + roll * 0.5 - armR.rotation.z) * damp(10, dt);
    return;
  }
  const s = Math.sin(P.phase);
  body.position.y = Math.abs(Math.sin(P.phase)) * (fast ? 0.22 : 0.14);
  armL.rotation.x = -s * (fast ? 1.3 : 0.8); armR.rotation.x = s * (fast ? 1.3 : 0.8);
  const up = P.grounded ? 0.3 : 1.3;
  armL.rotation.z += (-up - armL.rotation.z) * damp(10, dt);
  armR.rotation.z += (up - armR.rotation.z) * damp(10, dt);
  body.rotation.set(fast ? 0.18 : 0.06 * Math.min(Math.hypot(P.vx, P.vz) / 7, 1), 0, -P.lean);
  lumo.position.copy(P.pos); lumo.rotation.y = P.face;
  const gy = Math.max(floorAt(P.pos.x, P.pos.z, P.pos.y).f, 0.01);
  blob.position.set(P.pos.x, gy + 0.12, P.pos.z);
  blob.scale.setScalar(1 / (1 + (P.pos.y - gy) * 0.25));
}
