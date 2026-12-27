// Plage du lagon : palmiers, parasols, ballon
import { THREE, C, H, LAKE, LIMIT, rnd, colliders, animators, regCull } from '../core.js';
import { scene } from '../scene.js';
import { sphereGeo, whiteGloss, leafMats, flowerCols, rbox, starShape, stripeTex } from '../materials.js';
import { puff, PAL } from '../particles.js';
import { bloop } from '../audio.js';
import { splash } from '../splash.js';
import { mergeStatic } from '../merge.js';

export const BA = Math.atan2(-LAKE.z, -LAKE.x);   // côté du lac tourné vers le pavillon
export const bp = (a, rr) => [LAKE.x + Math.cos(a) * rr, LAKE.z + Math.sin(a) * rr];
export let RS = LAKE.r * 0.8;                      // rayon du rivage
for (let r = LAKE.r; r > 5; r -= 0.05) { const [x, z] = bp(BA, r); if (H(x, z) < 0) { RS = r; break; } }

const shore = new THREE.Group(); scene.add(shore); regCull(shore, { area: { x: LAKE.x, z: LAKE.z, r: LAKE.r + 20 } });

// Écume
const foamMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75 });
const foams = [0, 1].map(i => {
  const f = new THREE.Mesh(new THREE.TorusGeometry(RS + i * 0.7, 0.12, 6, 180), foamMat);
  f.rotation.x = Math.PI / 2; f.position.set(LAKE.x, 0.04, LAKE.z); scene.add(f); return f;
});

// Palmiers
const palmTrunk = new THREE.MeshPhysicalMaterial({ color: C(0xe6c98f), roughness: 0.3, clearcoat: 0.8 });
const nutMat = new THREE.MeshPhysicalMaterial({ color: C(0x8a5a2b), roughness: 0.3, clearcoat: 1 });
const palmSeg = new THREE.CylinderGeometry(0.2, 0.26, 0.75, 10);
export function palm(x, z, lean, dir) {
  const y0 = H(x, z), g = new THREE.Group(); g.position.set(x, y0 - 0.1, z); g.rotation.y = dir; shore.add(g);
  let px = 0, py = 0;
  for (let i = 0; i < 9; i++) {
    const tilt = lean * i / 9, s = new THREE.Mesh(palmSeg, palmTrunk);
    s.position.set(px, py + 0.35, 0); s.rotation.z = -tilt; s.castShadow = true; g.add(s);
    px += Math.sin(tilt) * 0.7; py += Math.cos(tilt) * 0.7;
  }
  const crown = new THREE.Group(); crown.position.set(px, py + 0.2, 0); g.add(crown);
  for (let k = 0; k < 8; k++) {
    const arm = new THREE.Group(); arm.rotation.y = k / 8 * Math.PI * 2; crown.add(arm);
    const leaf = new THREE.Mesh(sphereGeo, leafMats[k % 2]); leaf.scale.set(0.32, 0.05, 1.5); leaf.position.set(0, -0.35, 1.3); leaf.rotation.x = 0.45; leaf.castShadow = true; arm.add(leaf);
  }
  for (let k = 0; k < 3; k++) { const n = new THREE.Mesh(sphereGeo, nutMat); n.scale.setScalar(0.16); n.position.set(Math.cos(k * 2.1) * 0.2, -0.2, Math.sin(k * 2.1) * 0.2); crown.add(n); }
  colliders.push({ x, z, r: 0.4, top: y0 + 6 });
}
for (let i = 0; i < 11; i++) { const a = BA + (i - 5) * 0.16, [x, z] = bp(a, LAKE.r + 5 + (i % 3) * 3); palm(x, z, 0.35 + (i % 2) * 0.25, Math.PI - a); }

// Parasols et transats
const umbMats = [['#ffffff', '#16c8ff'], ['#ffffff', '#ff4fa8'], ['#ffffff', '#ffd21e']].map(c => new THREE.MeshPhysicalMaterial({ map: stripeTex(c, 8), side: THREE.DoubleSide, roughness: 0.2, clearcoat: 1 }));
const towelMats = [0x16c8ff, 0xff4fa8, 0x3ee81a, 0xffd21e].map(c => new THREE.MeshStandardMaterial({ color: C(c), roughness: 0.7 }));
const lSeat = rbox(0.8, 0.12, 1.4, 0.05), lBack = rbox(0.8, 0.12, 0.9, 0.05), lLeg = new THREE.CylinderGeometry(0.04, 0.04, 0.25, 6);
export const umbrellaTops = [];
[-0.45, -0.15, 0.15, 0.45].forEach((o, i) => {
  const [x, z] = bp(BA + o, LAKE.r + 2.5), y = H(x, z);
  const u = new THREE.Group(); u.position.set(x, y, z); shore.add(u);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.8, 8), whiteGloss); pole.position.y = 1.4; u.add(pole);
  const top = new THREE.Mesh(new THREE.ConeGeometry(2, 0.7, 16, 1, true), umbMats[i % 3]); top.position.y = 2.75; top.castShadow = true; u.add(top);
  const knob = new THREE.Mesh(sphereGeo, whiteGloss); knob.scale.setScalar(0.08); knob.position.y = 3.12; u.add(knob);
  colliders.push({ x, z, r: 0.25, top: y + 2.4 }); umbrellaTops.push([x, y + 3.2, z]);
  const [lx, lz] = bp(BA + o + 0.04, LAKE.r + 4.6);
  const lg = new THREE.Group(); lg.position.set(lx, H(lx, lz) + 0.25, lz); lg.rotation.y = Math.atan2(LAKE.x - lx, LAKE.z - lz); shore.add(lg);
  const s1 = new THREE.Mesh(lSeat, whiteGloss); s1.position.set(0, 0, 0.3); s1.castShadow = true; lg.add(s1);
  const s2 = new THREE.Mesh(lBack, whiteGloss); s2.position.set(0, 0.25, -0.75); s2.rotation.x = 0.7; s2.castShadow = true; lg.add(s2);
  const tw = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.03, 1.3), towelMats[i]); tw.position.set(0, 0.08, 0.3); lg.add(tw);
  [[-0.32, 0.85], [0.32, 0.85], [-0.32, -0.3], [0.32, -0.3]].forEach(([a, b]) => { const l = new THREE.Mesh(lLeg, whiteGloss); l.position.set(a, -0.13, b); lg.add(l); });
  colliders.push({ x: lx, z: lz, r: 0.9, top: H(lx, lz) + 0.6 });
});

// Étoiles de mer
const seaStarG = new THREE.ExtrudeGeometry(starShape(0.3, 0.12), { depth: 0.04, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 2 }); seaStarG.rotateX(-Math.PI / 2);
for (let k = 0; k < 10; k++) {
  const [x, z] = bp(BA + (rnd() - 0.5) * 1.4, RS + 1 + rnd() * 9);
  const st = new THREE.Mesh(seaStarG, flowerCols[k % 2 ? 4 : 0]); st.position.set(x, H(x, z) + 0.03, z); st.rotation.y = rnd() * 6; shore.add(st);
}

mergeStatic(shore);

// Bouée
const buoy = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.17, 12, 32), new THREE.MeshPhysicalMaterial({ map: stripeTex(['#ff3b3b', '#ffffff'], 4), roughness: 0.2, clearcoat: 1 }));
{ const [x, z] = bp(BA + 0.35, RS - 4); buoy.position.set(x, 0.05, z); buoy.rotation.x = Math.PI / 2; scene.add(buoy); }


animators.push(t => {
  buoy.position.y = 0.05 + Math.sin(t * 1.4) * 0.06; buoy.rotation.z = t * 0.2;
  foams.forEach((f, i) => { const s = 1 + Math.sin(t * 1.1 + i * 1.6) * 0.012; f.scale.set(s, s, 1); });
  foamMat.opacity = 0.6 + Math.sin(t * 1.1) * 0.2;
});

// Ballon de plage qu'on pousse en marchant, en roulant ou en surfant dessus
const ballMesh = new THREE.Mesh(sphereGeo, new THREE.MeshPhysicalMaterial({ map: stripeTex(['#ff3b5c', '#ffffff', '#1ea7ff', '#ffd21e', '#ffffff', '#3ee81a'], 1), roughness: 0.15, clearcoat: 1 }));
ballMesh.scale.setScalar(0.55); ballMesh.castShadow = true; scene.add(ballMesh);
const ball = (() => { const [x, z] = bp(BA, LAKE.r - 1); return { pos: new THREE.Vector3(x, H(x, z) + 0.55, z), vel: new THREE.Vector3(), cd: 0 }; })();

export function updateBall(dt, actor) {
  ball.cd -= dt;
  const dx = ball.pos.x - actor.x, dz = ball.pos.z - actor.z, d = Math.hypot(dx, dz);
  if (d < actor.rad && d > 0.001 && Math.abs(ball.pos.y - actor.y - 0.6) < 2.2 && ball.cd <= 0) {
    ball.vel.set(dx / d * actor.power, 3 + actor.power * 0.35, dz / d * actor.power); ball.cd = 0.25;
    bloop(260, 160, 0.07, 0.15); puff(ball.pos.x, ball.pos.y, ball.pos.z, 8, 3, 2, PAL.dust, 0.18, 0.5);
  }
  ball.vel.y -= 20 * dt; ball.pos.addScaledVector(ball.vel, dt);
  const gh = H(ball.pos.x, ball.pos.z), bf = Math.max(gh, -0.25) + 0.55;
  const onGround = ball.pos.y <= bf + 0.05;
  if (ball.pos.y < bf) { ball.pos.y = bf; ball.vel.y = Math.abs(ball.vel.y) > 1.5 ? -ball.vel.y * 0.55 : 0; }
  const fr = 1 - (onGround ? (gh < 0 ? 1.8 : 0.9) : 0.1) * dt;
  ball.vel.x *= fr; ball.vel.z *= fr;
  ball.pos.x = THREE.MathUtils.clamp(ball.pos.x, -LIMIT, LIMIT); ball.pos.z = THREE.MathUtils.clamp(ball.pos.z, -LIMIT, LIMIT);
  ballMesh.position.copy(ball.pos);
  ballMesh.rotation.x += ball.vel.z * dt / 0.55; ballMesh.rotation.z -= ball.vel.x * dt / 0.55;
}
