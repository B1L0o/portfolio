// Traînées de bulles irisées qui montent, gonflent puis éclatent
import { THREE } from './core.js';
import { scene } from './scene.js';
import { bubbleMat } from './materials.js';

const N = 160;
const geo = new THREE.SphereGeometry(1, 16, 12);
const pool = [];
for (let i = 0; i < N; i++) {
  const m = new THREE.Mesh(geo, bubbleMat);
  m.visible = false; m.frustumCulled = false;
  m.userData = { vel: new THREE.Vector3(), life: 0, max: 1, size: 0.1, ph: 0 };
  scene.add(m); pool.push(m);
}
let head = 0;

export function spawnBubble(x, y, z, vx, vy, vz, size = 0.14, life = 1.2) {
  const m = pool[head]; head = (head + 1) % N;
  const u = m.userData;
  m.visible = true; m.position.set(x, y, z);
  u.vel.set(vx, vy, vz);
  u.size = size * (0.7 + Math.random() * 0.6);
  u.life = u.max = life * (0.8 + Math.random() * 0.4);
  u.ph = Math.random() * 6;
}

// Rafale de bulles (sauts, atterrissages, téléportation)
export function bubbleBurst(x, y, z, n, spd, up, size = 0.15, life = 1) {
  for (let k = 0; k < n; k++) {
    const a = Math.random() * Math.PI * 2, s = spd * (0.4 + Math.random() * 0.6);
    spawnBubble(x + Math.cos(a) * 0.2, y, z + Math.sin(a) * 0.2, Math.cos(a) * s, up * (0.4 + Math.random() * 0.6) + 0.3, Math.sin(a) * s, size, life);
  }
}

export function updateBubbles(dt, t) {
  const drag = 1 - 1.5 * dt;
  for (const m of pool) {
    if (!m.visible) continue;
    const u = m.userData;
    u.life -= dt;
    if (u.life <= 0) { m.visible = false; continue; }
    u.vel.multiplyScalar(drag); u.vel.y += 1.2 * dt;   // poussée d'Archimède
    m.position.addScaledVector(u.vel, dt);
    m.position.x += Math.sin(t * 3 + u.ph) * 0.25 * dt;
    const k = 1 - u.life / u.max;
    let s = u.size * (0.4 + 0.6 * Math.min(k * 4, 1));
    if (u.life < 0.12) s *= 1 + (0.12 - u.life) * 6;      // gonfle juste avant d'éclater
    m.scale.set(s, s * (1 + Math.sin(t * 9 + u.ph) * 0.06), s);
  }
}
