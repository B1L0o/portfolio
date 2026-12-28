// Aloha Tower (clin d'œil à Hawaii Pacific University), sur la rive en face de la plage
import { THREE, C, H, LAKE, addCol, animators, regCull } from '../core.js';
import { scene } from '../scene.js';
import { whiteGloss, canvasTex } from '../materials.js';
import { BA, bp, palm } from './beach.js';
import { box } from './common.js';
import { mergeStatic } from '../merge.js';
import { addPOI } from '../interact.js';
import { cards } from '../cards.js';

const [tx, tz] = bp(BA + 1.75, LAKE.r + 10);
const ty = H(tx, tz);
const face = Math.atan2(LAKE.x - tx, LAKE.z - tz);   // l'entrée regarde le lagon
export const TOWER = { x: tx, y: ty, z: tz, face, top: ty + 36 };
// Volumes pleins pour les collisions du drone : [demi-largeur, bas, haut] au-dessus du pied de la tour
export const TOWER_BOXES = [[5.5, 0, 7.35], [3.25, 7.35, 26.85], [3.7, 26.35, 31.45], [2.3, 31.45, 34.35], [2.0, 34.35, 36.6]];

const stone = new THREE.MeshPhysicalMaterial({ color: C(0xf4ead0), roughness: 0.25, clearcoat: 0.6 });
const glass = new THREE.MeshPhysicalMaterial({ color: C(0x1d4f8a), roughness: 0.05, metalness: 0.3, clearcoat: 1, envMapIntensity: 1.5 });
const copper = new THREE.MeshPhysicalMaterial({ color: C(0x2fbf9f), roughness: 0.15, clearcoat: 1 });

const T = new THREE.Group(); T.position.set(tx, ty - 0.1, tz); T.rotation.y = face; scene.add(T);
regCull(T, { area: { x: tx, z: tz, r: 60 } });   // repère visible de loin
const P = { parent: T }, PC = { parent: T, cast: true };

// Socle avec entrée en arc
box(11, 7, 11, stone, 0, 3.5, 0, PC);
box(11.6, 0.5, 11.6, whiteGloss, 0, 7.1, 0, P);
// Porte d'entrée : arche de pierre en relief, deux battants en bois verni, imposte vitrée en éventail, marche et lanternes
const archShape = (w, r, h) => { const a = new THREE.Shape(); a.moveTo(-w, 0); a.lineTo(w, 0); a.lineTo(w, h); a.absarc(0, h, r, 0, Math.PI, false); a.lineTo(-w, 0); return a; };
{
  const frame = archShape(2.3, 2.3, 3.2); frame.holes.push(archShape(1.8, 1.8, 3.2));
  const fg = new THREE.ExtrudeGeometry(frame, { depth: 0.3, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 2, curveSegments: 24 });
  const fm = new THREE.Mesh(fg, whiteGloss); fm.position.set(0, 0.2, 5.45); fm.castShadow = true; T.add(fm);
  const keystone = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.7, 0.4), whiteGloss); keystone.position.set(0, 5.5, 5.62); T.add(keystone);
  const wood = new THREE.MeshPhysicalMaterial({ color: C(0x7a3f1c), roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.15 });
  const woodLite = new THREE.MeshPhysicalMaterial({ color: C(0x9a5a2c), roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.15 });
  const brass = new THREE.MeshPhysicalMaterial({ color: C(0xffc21a), metalness: 0.6, roughness: 0.2, clearcoat: 1 });
  [-1, 1].forEach(sd => {
    box(1.76, 3.2, 0.12, wood, sd * 0.9, 1.8, 5.52, PC);                                         // battant
    [2.55, 1.05].forEach(y => box(1.25, y > 2 ? 1.0 : 1.4, 0.05, woodLite, sd * 0.9, y, 5.6, P));   // panneaux moulurés
    const h = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.5, 12), brass); h.position.set(sd * 0.16, 1.75, 5.66); T.add(h);
  });
  const fan = new THREE.Mesh(new THREE.CircleGeometry(1.8, 32, 0, Math.PI), glass); fan.position.set(0, 3.4, 5.57); T.add(fan);   // imposte vitrée (devant la façade : pas de scintillement)
  for (let k = 1; k < 6; k++) { const a = k / 6 * Math.PI, sp = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.75, 0.04), whiteGloss); sp.position.set(Math.cos(a) * 0.9, 3.4 + Math.sin(a) * 0.9, 5.6); sp.rotation.z = a - Math.PI / 2; T.add(sp); }
  box(1.8 * 2 + 0.1, 0.12, 0.08, whiteGloss, 0, 3.44, 5.62, P);
  box(5.4, 0.22, 1.3, whiteGloss, 0, 0.11, 6.1, PC);                                              // marche
  // Lanternes de part et d'autre (elles brillent la nuit)
  const glow = new THREE.MeshBasicMaterial({ color: C(0xffe9a8) });
  [-1, 1].forEach(sd => {
    box(0.08, 0.5, 0.35, brass, sd * 3.0, 3.6, 5.6, P);
    const l = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.18, 0.55, 6), glow); l.position.set(sd * 3.0, 3.35, 5.85); T.add(l);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.25, 6), brass); cap.position.set(sd * 3.0, 3.75, 5.85); T.add(cap);
  });
}
const alohaTex = canvasTex(512, 96, g => {
  g.clearRect(0, 0, 512, 96);
  g.fillStyle = '#26364a'; g.font = 'bold 72px Georgia, "Times New Roman", serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('A L O H A', 256, 52);
});
const alohaMat = new THREE.MeshBasicMaterial({ map: alohaTex, transparent: true });
const sign = new THREE.Mesh(new THREE.PlaneGeometry(4, 0.75), alohaMat); sign.position.set(0, 6.45, 5.53); T.add(sign);   // au-dessus de l'arche

// Fût avec bandes de fenêtres et corniches
box(6.5, 19, 6.5, stone, 0, 16.85, 0, PC);
for (let k = 0; k < 4; k++) {
  const side = new THREE.Group(); side.rotation.y = k * Math.PI / 2; T.add(side);
  const S = { parent: side };
  [-1.6, 0, 1.6].forEach(x => box(0.7, 14.5, 0.1, glass, x, 16, 3.27, S));
  for (let y = 10.5; y < 24; y += 3) box(6.6, 0.18, 0.25, whiteGloss, 0, y, 3.3, S);
  const a = new THREE.Mesh(new THREE.PlaneGeometry(4, 0.75), alohaMat); a.position.set(0, 25.4, 3.27); side.add(a);
}

// Étage de l'horloge : un cadran par face, aiguilles à l'heure locale du visiteur
box(7.4, 0.5, 7.4, whiteGloss, 0, 26.6, 0, P);
box(7, 4.2, 7, stone, 0, 28.95, 0, PC);
const clockTex = canvasTex(256, 256, g => {
  g.clearRect(0, 0, 256, 256);
  g.fillStyle = '#fbf8ee'; g.beginPath(); g.arc(128, 128, 124, 0, 7); g.fill();
  g.strokeStyle = '#26364a'; g.lineWidth = 8; g.beginPath(); g.arc(128, 128, 116, 0, 7); g.stroke();
  g.fillStyle = '#26364a'; g.font = 'bold 30px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  ['XII', 'III', 'VI', 'IX'].forEach((t, i) => { const a = i * Math.PI / 2; g.fillText(t, 128 + Math.sin(a) * 84, 128 - Math.cos(a) * 84); });
  for (let i = 0; i < 12; i++) { if (i % 3 === 0) continue; const a = i / 12 * Math.PI * 2; g.beginPath(); g.arc(128 + Math.sin(a) * 92, 128 - Math.cos(a) * 92, 5, 0, 7); g.fill(); }
});
const clockMat = new THREE.MeshBasicMaterial({ map: clockTex, transparent: true });
const handMat = new THREE.MeshBasicMaterial({ color: 0x26364a });
const hands = [];
for (let k = 0; k < 4; k++) {
  const side = new THREE.Group(); side.rotation.y = k * Math.PI / 2; T.add(side);
  const dial = new THREE.Mesh(new THREE.CircleGeometry(1.5, 48), clockMat); dial.position.set(0, 29, 3.52); side.add(dial);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.08, 8, 48), whiteGloss); rim.position.set(0, 29, 3.52); side.add(rim);
  const mk = (w, l, z) => {
    const pivot = new THREE.Group(); pivot.position.set(0, 29, 3.52 + z); side.add(pivot);
    const h = new THREE.Mesh(new THREE.BoxGeometry(w, l, 0.04), handMat); h.position.y = l / 2 - 0.1; h.userData.dyn = true; pivot.add(h);
    return pivot;
  };
  hands.push({ h: mk(0.12, 0.85, 0.04), m: mk(0.08, 1.25, 0.08) });
}
animators.push(() => {
  const d = new Date(), h = d.getHours() % 12 + d.getMinutes() / 60, m = d.getMinutes() + d.getSeconds() / 60;
  for (const p of hands) { p.h.rotation.z = -h / 12 * Math.PI * 2; p.m.rotation.z = -m / 60 * Math.PI * 2; }
});

// Lanterne, coupole verte et mât
box(7.6, 0.4, 7.6, whiteGloss, 0, 31.25, 0, P);
box(4.6, 2.6, 4.6, stone, 0, 32.75, 0, PC);
for (let k = 0; k < 4; k++) {
  const side = new THREE.Group(); side.rotation.y = k * Math.PI / 2; T.add(side);
  const w = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.8), glass); w.position.set(0, 32.75, 2.31); side.add(w);
}
box(5, 0.3, 5, whiteGloss, 0, 34.2, 0, P);
const dome = new THREE.Mesh(new THREE.SphereGeometry(2, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), copper); dome.scale.y = 1.1; dome.position.y = 34.35; dome.castShadow = true; T.add(dome);
const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 6, 8), whiteGloss); mast.position.y = 39.3; T.add(mast);
box(4, 0.08, 0.08, whiteGloss, 0, 40.5, 0, P);

mergeStatic(T);
addCol(tx, tz, 6.6, ty + 40);

// Promenade de palmiers autour de la tour
[[-0.2, 4], [0.2, 4], [-0.32, 12], [0.3, 13], [0.05, 16]].forEach(([o, r], i) => {
  const a = BA + 1.75 + o, [x, z] = bp(a, LAKE.r + r);
  palm(x, z, 0.3 + (i % 2) * 0.2, Math.PI - a);
});

const fx = Math.sin(face), fz = Math.cos(face);
addPOI({ x: tx + fx * 8, y: ty, z: tz + fz * 8, r: 3.5, label: 'Aloha Tower · Hawaii Pacific University', labelPos: [tx + fx * 5.9, ty + 8.4, tz + fz * 5.9], facing: face, size: 3.2, open: () => cards.school(2) });
