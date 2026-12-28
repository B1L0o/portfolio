// Grand pavillon de verre blanc avec puits de lumière
import { THREE, C, FLOOR, R, ROOF, OPEN, CH, addCol } from '../core.js';
import { scene, perf, fakeMirrorMat } from '../scene.js';
import { sphereGeo, bowlGeo, whiteGloss, leafMats, rbox } from '../materials.js';
import { mergeStatic } from '../merge.js';

const pav = new THREE.Group(); scene.add(pav);

// Sol miroir blanc
export const mirror = new THREE.Reflector(new THREE.CircleGeometry(R, 64), { textureWidth: 512, textureHeight: 512, color: 0x8a9aa0, clipBias: 0.003 });
mirror.rotation.x = -Math.PI / 2; mirror.position.y = FLOOR + 0.05; pav.add(mirror);
perf.mirrors.push(mirror); mirror.visible = !perf.lite;
{ const fake = new THREE.Mesh(new THREE.CircleGeometry(R, 64), fakeMirrorMat); fake.rotation.x = -Math.PI / 2; fake.position.y = FLOOR + 0.045; fake.receiveShadow = true; fake.userData.dyn = true; pav.add(fake); perf.fakes.push(fake); fake.visible = perf.lite; }   // dyn : jamais fusionné, pour pouvoir le masquer
// Sol blanc sous le miroir : c'est lui qu'on voit en mode allégé (miroir coupé)
{ const base = new THREE.Mesh(new THREE.CircleGeometry(R, 64), new THREE.MeshStandardMaterial({ color: C(0xc9e4f2), roughness: 0.2 })); base.rotation.x = -Math.PI / 2; base.position.y = FLOOR + 0.02; base.receiveShadow = true; pav.add(base); }
export const floorGloss = new THREE.Mesh(new THREE.CircleGeometry(R, 96), new THREE.MeshStandardMaterial({
  color: C(0xf2fbff), roughness: 0.15, transparent: true, opacity: 0.5, emissive: C(0xe6f7ff), emissiveIntensity: 0.2
}));
floorGloss.rotation.x = -Math.PI / 2; floorGloss.position.y = FLOOR + 0.09; floorGloss.receiveShadow = true; floorGloss.userData.dyn = true; pav.add(floorGloss);

// Murs de verre : grande entrée vers le jardin (+z), une porte vers chaque côté du village
const glassWallMat = new THREE.MeshPhysicalMaterial({ color: C(0xc8f0ff), transparent: true, opacity: 0.14, roughness: 0, metalness: 0.1, envMapIntensity: 2.2, side: THREE.DoubleSide, depthWrite: false });
const sillMat = whiteGloss.clone(); sillMat.side = THREE.DoubleSide;
const mullionGeo = new THREE.CylinderGeometry(0.12, 0.12, ROOF - FLOOR, 10);
// Arcs de verre entre les ouvertures (angles ramenés dans [0, 2π), triés)
const gaps = OPEN.map(o => ({ a: (o.a + Math.PI * 2) % (Math.PI * 2), h: o.h })).sort((p, q) => p.a - q.a);
const arcs = gaps.map((g, i) => { const n = gaps[(i + 1) % gaps.length]; return [g.a + g.h, n.a - n.h + (i === gaps.length - 1 ? Math.PI * 2 : 0)]; });
arcs.forEach(([a0, a1]) => {
  const g = new THREE.Mesh(new THREE.CylinderGeometry(R, R, ROOF - FLOOR, 64, 1, true, a0, a1 - a0), glassWallMat);
  g.position.y = (FLOOR + ROOF) / 2; pav.add(g);
  const s = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.05, R + 0.05, 0.5, 64, 1, true, a0, a1 - a0), sillMat);
  s.position.y = FLOOR + 0.25; pav.add(s);
  const n = Math.round((a1 - a0) / 0.42);
  for (let k = 0; k <= n; k++) {
    const a = a0 + k * (a1 - a0) / n;
    const m = new THREE.Mesh(mullionGeo, whiteGloss); m.position.set(Math.sin(a) * R, (FLOOR + ROOF) / 2, Math.cos(a) * R); m.castShadow = true; pav.add(m);
  }
});
// Vitrage au-dessus des portes latérales (la grande entrée monte jusqu'au toit)
gaps.filter(g => g.a !== 0).forEach(g => {
  const o = new THREE.Mesh(new THREE.CylinderGeometry(R, R, ROOF - FLOOR - CH - 0.3, 12, 1, true, g.a - g.h, g.h * 2), glassWallMat);
  o.position.y = (FLOOR + CH + 0.3 + ROOF) / 2; pav.add(o);
});

// Toit blanc avec puits de lumière organique
export const kS = R / 18;
const holePts = [];
for (let i = 0; i < 100; i++) {
  const a = -i / 100 * Math.PI * 2;
  const r = (7.5 + 1.8 * Math.sin(2 * a + 0.6) + 1.0 * Math.sin(3 * a + 1.2)) * kS;
  holePts.push(new THREE.Vector2(kS + Math.cos(a) * r * 1.2, 2 * kS + Math.sin(a) * r));
}
export const ROOF_HOLE = holePts.map(p => [p.x, -p.y]);   // contour du puits de lumière en coordonnées monde (x, z)
const roofShape = new THREE.Shape(); roofShape.absarc(0, 0, R + 1.4, 0, Math.PI * 2, false);
roofShape.holes.push(new THREE.Path(holePts));
const roofGeo = new THREE.ExtrudeGeometry(roofShape, { depth: 0.7, bevelEnabled: true, bevelThickness: 0.4, bevelSize: 0.4, bevelSegments: 5, curveSegments: 80 });
roofGeo.rotateX(-Math.PI / 2);
const roof = new THREE.Mesh(roofGeo, whiteGloss); roof.position.y = ROOF + 0.4; roof.castShadow = true; pav.add(roof);
const rimCurve = new THREE.CatmullRomCurve3(holePts.map(p => new THREE.Vector3(p.x, ROOF - 0.05, -p.y)), true);
pav.add(new THREE.Mesh(new THREE.TubeGeometry(rimCurve, 300, 0.14, 8, true), new THREE.MeshBasicMaterial({ color: 0xeaffff })));

// Fauteuils blancs arrondis
const seatGeo = rbox(1.4, 0.4, 1.3, 0.16), backGeo = rbox(1.4, 1.5, 0.32, 0.14), armGeo = rbox(0.26, 0.34, 1.2, 0.1);
const chairBase = new THREE.CylinderGeometry(0.75, 0.8, 0.08, 32), chairStem = new THREE.CylinderGeometry(0.09, 0.09, 0.4, 12);
function chair(x, z, face) {
  const g = new THREE.Group();
  const add = (geo, px, py, pz, rx = 0) => { const m = new THREE.Mesh(geo, whiteGloss); m.position.set(px, py, pz); m.rotation.x = rx; m.castShadow = true; g.add(m); };
  add(chairBase, 0, 0.04, 0); add(chairStem, 0, 0.28, 0);
  add(seatGeo, 0, 0.66, 0.05); add(backGeo, 0, 1.35, -0.55, -0.15);
  add(armGeo, -0.74, 0.95, 0.05); add(armGeo, 0.74, 0.95, 0.05);
  g.position.set(x, FLOOR + 0.08, z); g.rotation.y = face;
  pav.add(g); addCol(x, z, 1.0);
}
[2.45, 2.8, 3.15, 3.5, 3.85].forEach(a => { const x = Math.sin(a) * 22, z = Math.cos(a) * 22; chair(x, z, Math.atan2(x, z)); });
chair(-14, 8, 0.9); chair(-11, 12, 2.3);

// Colonnes et plantes en pot
[[2.15, 23], [4.25, 23], [1.0, 14]].forEach(([a, r]) => {
  const x = Math.sin(a) * r, z = Math.cos(a) * r;
  const p = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, ROOF - FLOOR, 24), whiteGloss);
  p.position.set(x, (FLOOR + ROOF) / 2, z); p.castShadow = true; pav.add(p); addCol(x, z, 0.55, ROOF);
});
[1.3, 5.1, 0.75, 5.55, 1.75].forEach(a => {
  const x = Math.sin(a) * 25, z = Math.cos(a) * 25;
  const bowl = new THREE.Mesh(bowlGeo, whiteGloss); bowl.scale.set(1.3, 1.0, 1.3); bowl.position.set(x, FLOOR + 1.0, z); bowl.castShadow = true; pav.add(bowl);
  const bush = new THREE.Mesh(sphereGeo, leafMats[1]); bush.scale.setScalar(1.15); bush.position.set(x, FLOOR + 1.6, z); bush.castShadow = true; pav.add(bush);
  addCol(x, z, 1.4, FLOOR + 2.6);
});

mergeStatic(pav);

