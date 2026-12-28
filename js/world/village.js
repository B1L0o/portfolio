// Village : allées dallées entre les entrées du lobby et la porte de chaque bâtiment, bordées de lampadaires
import { THREE, C, R, H, FLOOR, DOORS, PROJ, SHOP, EDU, EXP, TENNIS, addCol, regCull } from '../core.js';
import { scene } from '../scene.js';
import { canvasTex, whiteGloss, rbox } from '../materials.js';
import { mergeStatic } from '../merge.js';

const village = new THREE.Group(); scene.add(village); regCull(village);

// Dalles blanches aux joints bleu ciel, liseré vert sur les bords
const paveTex = canvasTex(256, 256, g => {
  g.fillStyle = '#f4fbff'; g.fillRect(0, 0, 256, 256);
  g.fillStyle = '#bfe6f7';
  for (let i = 0; i <= 4; i++) { g.fillRect(0, i * 64 - 2, 256, 4); }
  for (let r = 0; r < 4; r++) for (let i = 0; i <= 2; i++) g.fillRect((i * 128 + (r % 2) * 64) % 256 - 2, r * 64, 4, 64);
  g.fillStyle = '#5ad81e'; g.fillRect(0, 0, 14, 256); g.fillRect(242, 0, 14, 256);
});
paveTex.wrapT = THREE.RepeatWrapping;
const paveMat = new THREE.MeshStandardMaterial({ map: paveTex, roughness: 0.35 });

// Ruban qui épouse le relief le long d'une ligne brisée (pts : [[x, z], …])
const W = 3.2;
let lift = 0.045;   // chaque allée un peu plus haute que la précédente : pas de scintillement aux embranchements
function path(pts) {
  const pos = [], uv = [], idx = [];
  let base = 0; lift += 0.006;
  for (let s = 0; s < pts.length - 1; s++) {
    const [ax, az] = pts[s], [bx, bz] = pts[s + 1], L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(L));
    const nx = -(bz - az) / L * W / 2, nz = (bx - ax) / L * W / 2;
    for (let k = s ? 1 : 0; k <= n; k++) {
      const x = ax + (bx - ax) * k / n, z = az + (bz - az) * k / n, v = (base + L * k / n) / W;
      [[x - nx, z - nz, 0], [x + nx, z + nz, 1]].forEach(([px, pz, u]) => { pos.push(px, Math.max(H(px, pz), FLOOR) + lift, pz); uv.push(u, v); });
    }
    base += L;
  }
  for (let i = 0; i < pos.length / 6 - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx); geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, paveMat); m.receiveShadow = true; village.add(m);
  // Lampadaires tous les 9 m environ, en alternant les côtés
  let d = 4, side = 1;
  for (let s = 0; s < pts.length - 1; s++) {
    const [ax, az] = pts[s], [bx, bz] = pts[s + 1], L = Math.hypot(bx - ax, bz - az);
    for (; d < L - 2; d += 9, side = -side) {
      const x = ax + (bx - ax) * d / L - (bz - az) / L * (W / 2 + 0.6) * side, z = az + (bz - az) * d / L + (bx - ax) / L * (W / 2 + 0.6) * side;
      lamp(x, z);
    }
    d = Math.max(0, d - L);
  }
}
const poleGeo = new THREE.CylinderGeometry(0.06, 0.09, 2.6, 10), globeGeo = new THREE.SphereGeometry(0.26, 20, 14);
const globeMat = new THREE.MeshStandardMaterial({ color: C(0xeafcff), emissive: C(0x9fe8ff), emissiveIntensity: 0.9, roughness: 0.1 });
function lamp(x, z) {
  const y = Math.max(H(x, z), FLOOR);
  const pole = new THREE.Mesh(poleGeo, whiteGloss); pole.position.set(x, y + 1.3, z); pole.castShadow = true; village.add(pole);
  const globe = new THREE.Mesh(globeGeo, globeMat); globe.position.set(x, y + 2.75, z); village.add(globe);
  addCol(x, z, 0.2, y + 2.9);
}

// Les entrées du lobby (juste à l'extérieur du verre) vers chaque porte
const out = R + 1.2;
path([[-out, 0], DOORS.projects]);
path([[-38, 0], [-38, -PROJ.z1 - 4], [DOORS.exp[0] + 3, -PROJ.z1 - 4], [DOORS.exp[0] + 3, 0], DOORS.exp]);
path([[0, -out], DOORS.shop]);
path([[0, -40], [DOORS.tennis[0], -40], DOORS.tennis]);
path([[out, 0], [DOORS.edu[0], 0], DOORS.edu]);

// Toit de couleur propre à chaque bâtiment : dalle bombée brillante et liseré lumineux, reconnaissables de loin
[[PROJ, 0x3ee81a], [SHOP, 0xffb21e], [EDU, 0x19b6ff], [EXP, 0x7a5cff], [TENNIS, 0xff4fa8]].forEach(([q, col]) => {
  const w = q.x1 - q.x0 + 1.6, d = q.z1 - q.z0 + 1.6, cx = (q.x0 + q.x1) / 2, cz = (q.z0 + q.z1) / 2, y = FLOOR + q.h + 0.4;
  const mat = new THREE.MeshPhysicalMaterial({ color: C(col), roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05, emissive: C(col), emissiveIntensity: 0.12 });
  const roof = new THREE.Mesh(rbox(w, d, 0.5, 0.25), mat); roof.rotation.x = -Math.PI / 2; roof.position.set(cx, y + 0.25, cz); roof.castShadow = true; village.add(roof);
  const rim = new THREE.Mesh(new THREE.BoxGeometry(w - 1.2, 0.12, d - 1.2), new THREE.MeshBasicMaterial({ color: C(0xeafcff) })); rim.position.set(cx, y + 0.02, cz); village.add(rim);
});
mergeStatic(village);
