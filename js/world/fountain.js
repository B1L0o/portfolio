// Grande fontaine à l'extérieur : bassin de 15 m, trois vasques étagées, jet central et huit jets en arc depuis le bord
import { THREE, C, FLOOR, FOUNTAIN, addCol, animators, regCull } from '../core.js';
import { scene } from '../scene.js';
import { bowlGeo, whiteGloss, waterMat } from '../materials.js';
import { droplet } from '../splash.js';
import { mergeStatic } from '../merge.js';

const { x: FX, z: FZ } = FOUNTAIN, RB = 7.5, WY = FLOOR + 0.45;
const f = new THREE.Group(); scene.add(f); regCull(f, { area: { x: FOUNTAIN.x, z: FOUNTAIN.z, r: 10 } });
const add = (geo, m, x, y, z, s = [1, 1, 1], rx = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.scale.set(...s); o.rotation.x = rx; o.castShadow = true; f.add(o); return o; };

// Bassin : margelle épaisse, fond turquoise, eau
add(new THREE.TorusGeometry(RB, 0.45, 16, 96), whiteGloss, FX, FLOOR + 0.5, FZ, [1, 1, 1], Math.PI / 2);
add(new THREE.CylinderGeometry(RB + 0.3, RB + 0.5, 0.5, 96, 1, true), whiteGloss, FX, FLOOR + 0.25, FZ);
add(new THREE.CircleGeometry(RB, 64), new THREE.MeshStandardMaterial({ color: C(0x19c8e8), roughness: 0.6 }), FX, FLOOR + 0.05, FZ, [1, 1, 1], -Math.PI / 2);
add(new THREE.CircleGeometry(RB, 64), waterMat, FX, WY, FZ, [1, 1, 1], -Math.PI / 2);
// Trois vasques étagées sur leurs colonnes
[[0.7, 0.9, 1.8, 0, 3.0], [0.45, 0.6, 1.4, 2.2, 1.8], [0.3, 0.4, 1.1, 3.9, 1.0]].forEach(([rt, rb, h, y0, bowlR]) => {
  add(new THREE.CylinderGeometry(rt, rb, h, 24), whiteGloss, FX, FLOOR + y0 + h / 2, FZ);
  add(bowlGeo, whiteGloss, FX, FLOOR + y0 + h + 0.15, FZ, [bowlR, 0.55, bowlR]);
  add(new THREE.CircleGeometry(bowlR * 0.92, 40), waterMat, FX, FLOOR + y0 + h + 0.1, FZ, [1, 1, 1], -Math.PI / 2);
});
add(new THREE.SphereGeometry(0.28, 20, 14), whiteGloss, FX, FLOOR + 5.35, FZ);
// Huit becs sur la margelle
for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; add(new THREE.CylinderGeometry(0.12, 0.2, 0.5, 12), whiteGloss, FX + Math.cos(a) * (RB - 0.2), FLOOR + 1.0, FZ + Math.sin(a) * (RB - 0.2)); }
mergeStatic(f);
addCol(FX, FZ, RB + 0.6, FLOOR + 1.0);

// Jets : gerbe au sommet, rideaux qui débordent des vasques, arcs depuis le bord vers le centre
animators.push(() => {
  if (!f.visible) return;   // pas de jets quand la fontaine n'est pas affichée
  for (let k = 0; k < 3; k++) {
    const a = Math.random() * Math.PI * 2, s = 0.4 + Math.random() * 0.7;
    droplet(FX, FLOOR + 5.6, FZ, Math.cos(a) * s * 1.2, 6 + Math.random() * 2.5, Math.sin(a) * s * 1.2, 0.07, 2.4, WY, Math.random() < 0.3);
  }
  [[3.0, FLOOR + 2.0], [1.8, FLOOR + 3.75], [1.0, FLOOR + 5.05]].forEach(([r, y]) => {
    const a = Math.random() * Math.PI * 2;
    droplet(FX + Math.cos(a) * r, y, FZ + Math.sin(a) * r, Math.cos(a) * 0.6, 0.2, Math.sin(a) * 0.6, 0.06, 1.6, WY, Math.random() < 0.2);
  });
  for (let k = 0; k < 8; k++) {
    if (Math.random() < 0.55) continue;
    const a = k / 8 * Math.PI * 2;
    droplet(FX + Math.cos(a) * (RB - 0.3), FLOOR + 1.25, FZ + Math.sin(a) * (RB - 0.3), -Math.cos(a) * 2.6, 4.2 + Math.random() * 0.6, -Math.sin(a) * 2.6, 0.06, 2, WY, Math.random() < 0.25);
  }
});
