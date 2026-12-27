// Effets d'eau : gouttelettes brillantes en arc et ondes circulaires qui s'élargissent à la surface
import { THREE } from './core.js';
import { scene } from './scene.js';

const dropGeo = new THREE.SphereGeometry(1, 10, 8);
const dropMat = new THREE.MeshPhysicalMaterial({ color: 0xe8fbff, roughness: 0.02, clearcoat: 1, transparent: true, opacity: 0.85, envMapIntensity: 2.2 });
const ND = 180, drops = [];
for (let i = 0; i < ND; i++) {
  const m = new THREE.Mesh(dropGeo, dropMat); m.visible = false;
  m.userData = { v: new THREE.Vector3(), life: 0, max: 1, s: 0.05, floor: 0, rip: false };
  scene.add(m); drops.push(m);
}
let dh = 0;

const ringGeo = new THREE.RingGeometry(0.82, 1, 40); ringGeo.rotateX(-Math.PI / 2);
const NR = 40, ripples = [];
for (let i = 0; i < NR; i++) {
  const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false }));
  m.visible = false; m.renderOrder = 2;
  m.userData = { life: 0, max: 1, size: 1 };
  scene.add(m); ripples.push(m);
}
let rh = 0;

// Une goutte qui retombe ; floor = hauteur où elle disparaît (surface de l'eau ou bassin)
export function droplet(x, y, z, vx, vy, vz, size = 0.06, life = 1.2, floor = 0, rip = false) {
  const m = drops[dh]; dh = (dh + 1) % ND;
  const u = m.userData;
  m.visible = true; m.position.set(x, y, z); u.v.set(vx, vy, vz);
  u.s = size * (0.7 + Math.random() * 0.6); u.life = u.max = life; u.floor = floor; u.rip = rip;
}

export function ripple(x, y, z, size = 2, life = 1.2) {
  const m = ripples[rh]; rh = (rh + 1) % NR;
  m.visible = true; m.position.set(x, y + 0.03, z);
  m.userData.life = m.userData.max = life; m.userData.size = size;
}

// Éclaboussure complète : couronne de gouttes et une ou deux ondes
export function splash(x, y, z, n = 14, power = 4, floor = y) {
  for (let k = 0; k < n; k++) {
    const a = Math.random() * Math.PI * 2, s = power * (0.25 + Math.random() * 0.5);
    droplet(x, y + 0.05, z, Math.cos(a) * s, power * (0.7 + Math.random() * 0.6), Math.sin(a) * s, 0.07, 1.4, floor);
  }
  ripple(x, floor, z, power * 0.8, 1.4);
  ripple(x, floor, z, power * 0.45, 1.0);
}

export function updateSplash(dt) {
  for (const m of drops) {
    if (!m.visible) continue;
    const u = m.userData;
    u.life -= dt; u.v.y -= 14 * dt;
    m.position.addScaledVector(u.v, dt);
    if (u.v.y < 0 && m.position.y < u.floor) { m.visible = false; if (u.rip) ripple(m.position.x, u.floor, m.position.z, 0.7, 0.8); continue; }
    if (u.life <= 0) { m.visible = false; continue; }
    const k = u.life / u.max;
    m.scale.set(u.s, u.s * (1 + Math.min(u.v.length() * 0.08, 0.8)), u.s);   // s'étire avec la vitesse
    m.scale.multiplyScalar(0.6 + 0.4 * k);
  }
  for (const m of ripples) {
    if (!m.visible) continue;
    const u = m.userData;
    u.life -= dt;
    if (u.life <= 0) { m.visible = false; continue; }
    const p = 1 - u.life / u.max;
    m.scale.setScalar(0.2 + p * u.size);
    m.material.opacity = 0.55 * (1 - p) * (1 - p);
  }
}
