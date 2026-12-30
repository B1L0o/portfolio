// Portes coulissantes Frutiger Aero aux entrées des salles : deux battants de verre bleuté encadrés de blanc,
// bande dépolie à bulles et liseré vert ; elles s'ouvrent toutes seules quand Lumo (ou la caméra du drone) approche
import { THREE, C, FLOOR, CH, HX, HW, SHOP, EDU, EXP, TENNIS, animators } from '../core.js';
import { scene, camera } from '../scene.js';
import { whiteGloss, canvasTex } from '../materials.js';
import { P } from '../player.js';
import { bloop } from '../audio.js';

const glass = new THREE.MeshPhysicalMaterial({ color: C(0x9be8ff), transparent: true, opacity: 0.32, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 2.2, depthWrite: false, side: THREE.DoubleSide });
const frostTex = canvasTex(256, 128, g => {
  g.clearRect(0, 0, 256, 128);
  const gr = g.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, 'rgba(255,255,255,.75)'); gr.addColorStop(1, 'rgba(200,245,255,.55)');
  g.fillStyle = gr; g.fillRect(0, 34, 256, 60);
  for (let i = 0; i < 14; i++) { g.fillStyle = 'rgba(255,255,255,.9)'; g.beginPath(); g.arc(12 + i * 18, 64 + Math.sin(i * 1.7) * 14, 3 + (i % 3) * 2, 0, 7); g.fill(); }   // bulles
});
const frost = new THREE.MeshBasicMaterial({ map: frostTex, transparent: true, depthWrite: false, side: THREE.DoubleSide });
const led = new THREE.MeshBasicMaterial({ color: C(0x5cff6a) });

const doors = [];
// Porte centrée en (cx, cz), largeur w, hauteur h ; along = 'x' si elle s'étend le long de x, sinon le long de z
function slidingDoor(cx, cz, w, h, along) {
  const root = new THREE.Group(); root.position.set(cx, FLOOR, cz); if (along === 'z') root.rotation.y = Math.PI / 2; scene.add(root);
  const pw = w / 2 + 0.06, leaves = [];
  [-1, 1].forEach(s => {
    const leaf = new THREE.Group(); root.add(leaf);
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(pw - 0.12, h - 0.16), glass); pane.position.set(0, h / 2, 0); pane.renderOrder = 2; leaf.add(pane);
    const band = new THREE.Mesh(new THREE.PlaneGeometry(pw - 0.12, 0.7), frost); band.position.set(0, h * 0.42, 0.01); band.renderOrder = 3; leaf.add(band);
    // Cadre blanc brillant aux bords arrondis
    [[pw, 0.08, 0, h - 0.04], [pw, 0.08, 0, 0.04]].forEach(([fw, fh, x, y]) => { const m = new THREE.Mesh(new THREE.BoxGeometry(fw, fh, 0.08), whiteGloss); m.position.set(x, y, 0); leaf.add(m); });
    [-1, 1].forEach(e => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, h, 12), whiteGloss); m.position.set(e * (pw / 2 - 0.02), h / 2, 0); leaf.add(m); });
    // Liseré vert lumineux et poignée sur le bord qui se rejoint au milieu
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.03, h - 0.3, 0.1), led); strip.position.set(-s * (pw / 2 - 0.02), h / 2, 0); leaf.add(strip);
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.9, 10), whiteGloss); handle.position.set(-s * (pw / 2 - 0.22), h * 0.45, 0.07); leaf.add(handle);
    leaves.push({ leaf, s, home: s * pw / 2 });
  });
  const d = { root, leaves, w, open: 0, target: 0 };
  doors.push(d);
}

// Magasin de musique (sur le couloir sud), salle des écoles et salle des expériences (au bout des couloirs), tennis (au fond du magasin)
slidingDoor(HX, SHOP.z1 + 0.2, SHOP.door[1] - SHOP.door[0], SHOP.doorH, 'x');
slidingDoor(HX, EDU.z0 - 0.35, HW * 2, CH, 'x');
slidingDoor(EXP.x1 + 0.35, 0, HW * 2, CH, 'z');
slidingDoor((TENNIS.door[0] + TENNIS.door[1]) / 2, SHOP.z0 + 0.25, TENNIS.door[1] - TENNIS.door[0], CH, 'x');

const tmp = new THREE.Vector3();
animators.push((t, dt) => {
  for (const d of doors) {
    d.root.getWorldPosition(tmp);
    const near = Math.min(Math.hypot(P.pos.x - tmp.x, P.pos.z - tmp.z), camera.position.distanceTo(tmp.setY(FLOOR + 2))) < 5.5 ? 1 : 0;
    if (near !== d.target) { d.target = near; bloop(near ? 260 : 520, near ? 520 : 260, 0.025, 0.3); }   // petit « fshh »
    d.open += (d.target - d.open) * (1 - Math.exp(-dt * 7));
    for (const l of d.leaves) l.leaf.position.x = l.home + l.s * d.open * (d.w / 2) * 0.96;
  }
});
