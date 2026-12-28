// Bâtiment moins cubique : toits « coussins » aux angles très arrondis et bords bombés, grosses colonnes rondes
// aux angles extérieurs (le pavillon est déjà rond)
import { THREE, FLOOR, CZ, CX0, CX1, CH, RX1, RZ, RH, HX, HW, HALLS, WHALL, SHOP, EDU, EXP, TENNIS } from '../core.js';
import { scene } from '../scene.js';
import { whiteGloss } from '../materials.js';
import { mergeStatic } from '../merge.js';

const g = new THREE.Group(); scene.add(g);
// Toit coussin sur le rectangle (murs compris), angles de rayon r, posé à la hauteur y
function pillow(x0, x1, z0, z1, y, r) {
  r = Math.min(r, (x1 - x0) / 2 - 0.01, (z1 - z0) / 2 - 0.01);
  const s = new THREE.Shape();   // dans le plan (x, -z)
  s.moveTo(x0 + r, -z0); s.lineTo(x1 - r, -z0); s.quadraticCurveTo(x1, -z0, x1, -z0 - r);
  s.lineTo(x1, -z1 + r); s.quadraticCurveTo(x1, -z1, x1 - r, -z1); s.lineTo(x0 + r, -z1); s.quadraticCurveTo(x0, -z1, x0, -z1 + r);
  s.lineTo(x0, -z0 - r); s.quadraticCurveTo(x0, -z0, x0 + r, -z0);
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.25, bevelEnabled: true, bevelThickness: 0.45, bevelSize: 0.45, bevelSegments: 6, curveSegments: 16 });
  geo.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(geo, whiteGloss); m.position.y = y + 0.47; m.castShadow = true; m.receiveShadow = true; g.add(m);   // 2 cm au-dessus des plafonds
}
// Grosse colonne ronde à un angle extérieur, du sol jusque sous le toit
const R = 1.0;
function corner(x, z, y) {
  const c = new THREE.Mesh(new THREE.CylinderGeometry(R, R, y - FLOOR, 28), whiteGloss); c.position.set(x, (FLOOR + y) / 2, z); c.castShadow = true; g.add(c);
}
// Salle rectangulaire (murs à 0,15 m hors de la boîte) : toit coussin et colonnes aux angles listés
function room(q, h, corners = [0, 1, 2, 3]) {
  const x0 = q.x0 - 0.15, x1 = q.x1 + 0.15, z0 = q.z0 - 0.15, z1 = q.z1 + 0.15, y = FLOOR + h;
  pillow(x0, x1, z0, z1, y, 2.2);
  const P = [[x0 + 0.3, z0 + 0.3], [x1 - 0.3, z0 + 0.3], [x1 - 0.3, z1 - 0.3], [x0 + 0.3, z1 - 0.3]];
  corners.forEach(i => corner(...P[i], y));
}

// Salon : quatre angles extérieurs, les couloirs arrivent au milieu des murs
room({ x0: RX1, x1: CX1, z0: -RZ, z1: RZ }, RH);
// Couloirs : toit coussin, sans colonnes (ils se raccordent aux salles)
const cy = FLOOR + CH;
pillow(CX1, CX0, -CZ - 0.15, CZ + 0.15, cy, 1.2);
HALLS.forEach(q => pillow(HX - HW - 0.15, HX + HW + 0.15, q.z0, q.z1, cy, 1.2));
pillow(WHALL.x0, WHALL.x1, -HW - 0.15, HW + 0.15, cy, 1.2);
// Salles
room(EDU, EDU.h);
room(EXP, EXP.h, []);   // pas de colonnes dans la station spatiale
room({ x0: SHOP.x0, x1: SHOP.x1, z0: TENNIS.z0, z1: SHOP.z1 }, SHOP.h);   // magasin et tennis sous un même toit

mergeStatic(g);
