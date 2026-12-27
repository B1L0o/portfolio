// Petit avion jaune à aile haute (gelée brillante) : nez vers +z, dessus vers +y, envergure ~4,2
import { THREE, C } from './core.js';
import { rbox, canvasTex } from './materials.js';

const yellow = new THREE.MeshPhysicalMaterial({ color: C(0xffc21a), roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.03, emissive: C(0xffb000), emissiveIntensity: 0.12 });
const glass = new THREE.MeshPhysicalMaterial({ color: C(0x9fdcff), roughness: 0.02, metalness: 0.2, clearcoat: 1, transparent: true, opacity: 0.75, envMapIntensity: 2 });
const white = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.1, clearcoat: 1 });
const tyre = new THREE.MeshPhysicalMaterial({ color: C(0x3a2218), roughness: 0.5 });

const bodyGeo = (() => {
  const g = new THREE.LatheGeometry([[0.001, 0], [0.06, 0.05], [0.14, 0.4], [0.24, 1.0], [0.33, 1.6], [0.36, 1.95], [0.34, 2.3], [0.29, 2.55], [0.2, 2.66], [0.001, 2.7]]
    .map(([r, y]) => new THREE.Vector2(r, y)), 28);
  g.rotateX(Math.PI / 2); g.translate(0, 0, -1.4); g.scale(0.85, 1, 1);
  return g;
})();
const finShape = new THREE.Shape([[0, 0], [0.55, 0], [0.4, 0.55], [0.15, 0.62], [-0.05, 0.4]].map(([x, y]) => new THREE.Vector2(x, y)));
const finGeo = new THREE.ExtrudeGeometry(finShape, { depth: 0.04, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 2 });
// Fuselage peint : éclair marron sur chaque flanc (u = tour du fuselage, flancs à 0,25 et 0,75 ; v = queue → nez)
const bodyTex = canvasTex(512, 256, g => {
  g.fillStyle = '#ffc21a'; g.fillRect(0, 0, 512, 256);
  g.strokeStyle = '#6b2a12'; g.lineWidth = 9; g.lineJoin = 'miter';
  [0.25, 0.75].forEach((u, i) => {
    const s = i ? -1 : 1, P = (du, v) => [(u + s * du) * 512, (1 - v) * 256];
    g.beginPath(); g.moveTo(...P(0.01, 0.08)); g.lineTo(...P(-0.005, 0.62)); g.lineTo(...P(0.045, 0.6)); g.lineTo(...P(-0.03, 0.82)); g.stroke();
  });
});
const bodyMat = new THREE.MeshPhysicalMaterial({ map: bodyTex, roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.03 });

function procedural(g, prop) {
  const add = (geo, m, x, y, z, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = true; g.add(o); return o; };
  add(bodyGeo, bodyMat, 0, 0, 0);
  // Aile haute, stabilisateur, dérive
  add(rbox(4.2, 0.08, 0.72, 0.035), yellow, 0, 0.42, 0.45);
  add(rbox(1.5, 0.05, 0.42, 0.02), yellow, 0, 0.08, -1.2);
  const fin = add(finGeo, yellow, -0.02, 0.05, -1.45, 0, -Math.PI / 2, 0); fin.scale.set(1, 1.1, 1);
  // Mâts d'aile
  const strutGeo = new THREE.CylinderGeometry(0.018, 0.018, 1.25, 6);
  [-1, 1].forEach(s => { const st = add(strutGeo, white, s * 0.7, 0.05, 0.45, 0, 0, -s * 1.08); st.castShadow = false; });
  // Cabine vitrée
  [-1, 1].forEach(s => add(new THREE.BoxGeometry(0.02, 0.22, 0.75), glass, s * 0.29, 0.2, 0.55));
  add(new THREE.BoxGeometry(0.48, 0.2, 0.02), glass, 0, 0.27, 0.95, -0.5, 0, 0);
  // Train d'atterrissage
  const legGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.5, 6), wheelGeo = new THREE.CylinderGeometry(0.15, 0.15, 0.08, 20);
  [-1, 1].forEach(s => {
    add(legGeo, yellow, s * 0.22, -0.42, 0.75, 0, 0, s * 0.5);
    add(wheelGeo, tyre, s * 0.36, -0.62, 0.75, 0, 0, Math.PI / 2);
  });
  add(new THREE.CylinderGeometry(0.05, 0.05, 0.04, 12), tyre, 0, -0.17, -1.38, 0, 0, Math.PI / 2);
  // Hélice
  prop.position.set(0, 0.02, 1.33);
  const spin = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.18, 16), white); spin.rotation.x = Math.PI / 2; spin.position.z = 0.06; prop.add(spin);
  [0, Math.PI].forEach(a => { const bl = new THREE.Mesh(rbox(0.09, 0.62, 0.025, 0.01), white); bl.position.set(Math.sin(a) * 0.3 * 0, Math.cos(a) * 0.32, 0); prop.add(bl); });
}

export function makePlane() {
  const g = new THREE.Group(), prop = new THREE.Group(); g.add(prop);
  procedural(g, prop);
  g.userData.prop = prop;
  g.userData.tips = [new THREE.Vector3(2.05, 0.42, 0.4), new THREE.Vector3(-2.05, 0.42, 0.4)];   // bouts d'aile (traînées)
  return g;
}
