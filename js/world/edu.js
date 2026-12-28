// Salle des écoles au bout du couloir nord : logos EPITA, Boston University et Hawaii Pacific University, avion du tour du monde, bibliothèque
import { THREE, C, FLOOR, CH, CX1, EX, HW, EDU, addSeg, addCol, animators, regCull } from '../core.js';
import { scene } from '../scene.js';
import { sphereGeo, bowlGeo, whiteGloss, leafMats, flowerCols, canvasTex, rbox } from '../materials.js';
import { box } from './common.js';
import { mergeStatic } from '../merge.js';
import { logoBoard } from './portfolio.js';
import { addPOI } from '../interact.js';
import { cards } from '../cards.js';
import { CV } from '../data/cv.js';
import { makePlane } from '../plane.js';
import { enterFlight, isFlightOn, isFlightReady } from '../flight.js';
import { howTo, countdown } from '../intro.js';

const { x0, x1, z0, z1, h: EH } = EDU;
const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
const room = new THREE.Group(); scene.add(room);
const EBOX = { box: { ...EDU, m: 8 } }; regCull(room, EBOX);
const S = { parent: room }, SC = { parent: room, cast: true };

const wallIn = new THREE.MeshPhysicalMaterial({ color: C(0xf2fbff), roughness: 0.15, clearcoat: 1, emissive: C(0xe8f6ff), emissiveIntensity: 0.15 });
const floorMat = new THREE.MeshPhysicalMaterial({ color: C(0xeaf6ff), roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.3 });
const lime = new THREE.MeshPhysicalMaterial({ color: C(0x3ee81a), roughness: 0.1, clearcoat: 1, emissive: C(0x3ee81a), emissiveIntensity: 0.1 });
const navy = new THREE.MeshPhysicalMaterial({ color: C(0x0a2a66), roughness: 0.2, clearcoat: 1 });
const chrome = new THREE.MeshPhysicalMaterial({ color: C(0xe4eef6), metalness: 0.8, roughness: 0.12, clearcoat: 1 });

// ---------- Coque ----------
const T = 0.3, dA = EX - HW, dB = EX + HW;
box(x1 - x0, 0.1, z1 - z0, floorMat, cx, FLOOR + 0.05, cz, S);
box(x1 - x0 + T * 2, EH, T, whiteGloss, cx, FLOOR + EH / 2, z1 + T / 2, SC);
[[x0 - T / 2], [x1 + T / 2]].forEach(([x]) => box(T, EH, z1 - z0, whiteGloss, x, FLOOR + EH / 2, cz, SC));
box(dA - x0 + T, EH, T, whiteGloss, (x0 - T + dA) / 2, FLOOR + EH / 2, z0 - T / 2, SC);
box(x1 + T - dB, EH, T, whiteGloss, (dB + x1 + T) / 2, FLOOR + EH / 2, z0 - T / 2, SC);
box(HW * 2, EH - CH, T, whiteGloss, EX, FLOOR + CH + (EH - CH) / 2, z0 - T / 2, SC);
box(x1 - x0 + T * 2, 0.4, z1 - z0 + T * 2, whiteGloss, cx, FLOOR + EH + 0.2, cz, SC);
box(x1 - x0 - 0.1, EH - 0.1, 0.02, wallIn, cx, FLOOR + EH / 2, z1 - 0.02, S);
[[x0 + 0.02], [x1 - 0.02]].forEach(([x]) => box(0.02, EH - 0.1, z1 - z0 - 0.1, wallIn, x, FLOOR + EH / 2, cz, S));
// Bandeau vert et plinthes lumineuses
box(x1 - x0 - 0.1, 0.1, 0.03, lime, cx, FLOOR + 4.6, z1 - 0.04, S);
const top = FLOOR + EH + 0.3;
addSeg(x0, z1, x1, z1, top); addSeg(x0, z0, x0, z1, top); addSeg(x1, z0, x1, z1, top);
addSeg(x0, z0, dA, z0, top); addSeg(dB, z0, x1, z0, top);

// ---------- Un logo par école sur le mur du fond, pupitre et faisceau de lumière ----------
// Gauche → droite vue depuis l'entrée : EPITA, Boston University au centre, Hawaii Pacific University
const beamMat = new THREE.MeshBasicMaterial({ color: C(0xbff4ff), transparent: true, opacity: 0.09, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
[[0, EX + 5.6], [1, EX], [2, EX - 5.6]].forEach(([i, x]) => {
  const s = CV.education[i], w = Math.min(3, 1.85 * s.logoAspect);
  logoBoard(s.logo, s.logoAspect, w, x, FLOOR + 2.9, z1 - 0.2, Math.PI);
  const lec = new THREE.Mesh(rbox(2.6, 1.0, 0.5, 0.1), whiteGloss); lec.position.set(x, FLOOR + 0.5, z1 - 0.7); lec.castShadow = true; room.add(lec);
  const plate = canvasTex(512, 160, g => {
    g.clearRect(0, 0, 512, 160); g.textAlign = 'center';
    g.fillStyle = '#053a70'; g.font = '44px "Varela Round", "Segoe UI", sans-serif'; g.fillText(s.short, 256, 62, 490);
    g.fillStyle = '#0062e0'; g.font = '28px "Istok Web", "Segoe UI", sans-serif'; g.fillText(`${s.place.split(',')[0]} · ${s.dates.replace(' (expected)', '')}`, 256, 116, 490);
  });
  const pm = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 0.72), new THREE.MeshBasicMaterial({ map: plate, transparent: true })); pm.rotation.y = Math.PI; pm.position.set(x, FLOOR + 0.55, z1 - 0.96); pm.renderOrder = 2; room.add(pm);
  box(2.4, 0.04, 0.04, lime, x, FLOOR + 1.02, z1 - 0.95, S);
  const b = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 1.5, EH - 0.4, 24, 1, true), beamMat); b.position.set(x, FLOOR + EH / 2 - 0.1, z1 - 1.2); b.renderOrder = 3; room.add(b);
  addSeg(x - 1.35, z1 - 0.95, x + 1.35, z1 - 0.95, FLOOR + 1.1);
  addPOI({ x, y: FLOOR, z: z1 - 3.2, r: 2.4, label: s.short, labelPos: [x, FLOOR + 4.55, z1 - 0.3], facing: Math.PI, size: 2.3, open: () => cards.school(i) });
});

// ---------- Avion jaune sur son socle (mur de gauche) : lance le tour du monde ----------
{
  const PX = x1 - 2.4, PZ = cz + 1;
  const base = new THREE.Mesh(rbox(2.6, 0.5, 3.4, 0.15), whiteGloss); base.position.set(PX, FLOOR + 0.25, PZ); base.castShadow = true; room.add(base);
  box(2.4, 0.04, 0.04, lime, PX, FLOOR + 0.52, PZ - 1.68, S);
  const plane = makePlane(); plane.position.set(PX, FLOOR + 1.95, PZ); plane.rotation.set(0.08, Math.PI, 0); plane.scale.setScalar(0.85); scene.add(plane); regCull(plane, EBOX);
  animators.push((t, dt) => {
    plane.position.y = FLOOR + 1.95 + Math.sin(t * 1.2) * 0.06; plane.rotation.z = Math.sin(t * 0.9) * 0.05;
    plane.userData.prop.rotation.z += dt * 6;
  });
  addCol(PX, PZ, 1.9, FLOOR + 2.8);
  const back = { x: PX - 3.4, y: FLOOR, z: PZ, face: Math.PI / 2 };
  addPOI({ x: PX - 1.2, y: FLOOR, z: PZ - 2.0, r: 3.6, label: 'Plane - Fly around the world', labelPos: [PX - 0.4, FLOOR + 3.3, PZ], size: 2.1, open: () => { howTo('plane', () => { enterFlight(back); countdown({ ready: isFlightReady, live: isFlightOn }); }); return null; } });
}

// ---------- Bibliothèque (mur de droite) ----------
const bk = new THREE.Group(); bk.position.set(x0 + 0.3, FLOOR, cz - 0.5); room.add(bk);
{
  const B = { parent: bk };
  box(0.5, 3.2, 0.08, whiteGloss, 0, 1.6, -3, B); box(0.5, 3.2, 0.08, whiteGloss, 0, 1.6, 3, B); box(0.04, 3.2, 6, whiteGloss, -0.23, 1.6, 0, B);
  for (let r = 0; r < 5; r++) box(0.5, 0.06, 6, whiteGloss, 0, 0.05 + r * 0.78, 0, B);
  let k = 0;
  for (let r = 0; r < 4; r++) for (let z = -2.85; z < 2.8;) {
    const w = 0.12 + ((k * 37) % 7) * 0.02, hb = 0.45 + ((k * 53) % 5) * 0.05;
    if ((k * 13) % 9 !== 0) box(0.34, hb, w, flowerCols[k % 5], 0, 0.08 + r * 0.78 + hb / 2, z + w / 2, B);
    z += w + 0.015; k++;
  }
}
addSeg(x0 + 0.6, cz - 3.6, x0 + 0.6, cz + 2.6, FLOOR + 3.3);

// ---------- Bancs, plantes ----------
[[EX + 2.2, cz + 0.6], [EX - 4.4, cz + 0.6]].forEach(([x, z]) => {
  const seat = new THREE.Mesh(rbox(2.4, 0.18, 0.7, 0.08), whiteGloss); seat.position.set(x, FLOOR + 0.5, z); seat.castShadow = true; room.add(seat);
  [-0.9, 0.9].forEach(o => box(0.12, 0.42, 0.55, whiteGloss, x + o, FLOOR + 0.21, z, S));
  addCol(x, z, 1.2, FLOOR + 0.6);
});
[[x0 + 1.1, z1 - 1.1], [x1 - 1.1, z1 - 1.1], [x0 + 1.1, z0 + 1.1], [x1 - 1.1, z0 + 1.1]].forEach(([x, z]) => {
  const bowl = new THREE.Mesh(bowlGeo, whiteGloss); bowl.scale.set(0.7, 0.6, 0.7); bowl.position.set(x, FLOOR + 0.6, z); room.add(bowl);
  const bush = new THREE.Mesh(sphereGeo, leafMats[1]); bush.scale.setScalar(0.7); bush.position.set(x, FLOOR + 1.0, z); room.add(bush);
  addCol(x, z, 0.8, FLOOR + 1.6);
});

// ---------- Toque qui flotte au-dessus d'un socle ----------
const GX = EX - 5.5, GZ = z0 + 3.4;   // sur le côté, pour ne pas masquer le logo du milieu
const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.5, 0.9, 24), whiteGloss); stand.position.set(GX, FLOOR + 0.45, GZ); room.add(stand);
mergeStatic(room);

const cap = new THREE.Group(); cap.position.set(GX, FLOOR + 1.6, GZ); scene.add(cap); regCull(cap, EBOX);
{
  const board = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.06, 1.0), navy); cap.add(board);
  const skull = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.36, 0.3, 24), navy); skull.position.y = -0.17; cap.add(skull);
  const btn = new THREE.Mesh(sphereGeo, lime); btn.scale.setScalar(0.05); btn.position.y = 0.05; cap.add(btn);
  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.5, 6), lime); cord.position.set(0.25, 0.04, 0.25); cord.rotation.set(Math.PI / 2, 0, Math.PI / 4); cap.add(cord);
  const tassel = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.07, 0.25, 10), lime); tassel.position.set(0.47, -0.08, 0.47); cap.add(tassel);
}
animators.push(t => {
  cap.rotation.y = t * 0.6; cap.position.y = FLOOR + 1.6 + Math.sin(t * 1.4) * 0.1; cap.rotation.z = Math.sin(t * 1.1) * 0.08;
});
addCol(GX, GZ, 0.6, FLOOR + 1.9);

// ---------- Enseignes au-dessus des portes (Formation, Projets) ----------
const doorSign = (txt, sub) => canvasTex(512, 128, g => {
  const gr = g.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, '#5cf05a'); gr.addColorStop(0.5, '#18c23a'); gr.addColorStop(1, '#0a9a2c');
  g.fillStyle = gr; g.fillRect(0, 0, 512, 128); g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(0, 0, 512, 56);
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = '52px "Varela Round", "Segoe UI", sans-serif'; g.fillText(txt, 256, 66);
  g.font = '26px "Istok Web", "Segoe UI", sans-serif'; g.fillText(sub, 256, 108, 490);
});
// Enseigne au-dessus de la porte, côté extérieur (face au sud)
{
  const m = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 0.9), new THREE.MeshBasicMaterial({ map: doorSign('EDUCATION', 'EPITA · Boston University · Hawaii Pacific University') }));
  m.rotation.y = Math.PI; m.position.set(EX, FLOOR + CH + 0.62, z0 - 0.32); scene.add(m);
}
{
  const m = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 0.9), new THREE.MeshBasicMaterial({ map: doorSign('PROJECTS', 'IQM QEC · Shor · Tiger compiler · 42sh') }));
  m.rotation.y = Math.PI / 2; m.position.set(CX1 + 0.32, FLOOR + CH + 0.62, 0); scene.add(m);
}
