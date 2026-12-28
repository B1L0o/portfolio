// Salle des expériences en station spatiale : ciel étoilé, planètes, fusée, un logo et un écran par poste
import { THREE, C, FLOOR, CH, HW, EXP, addSeg, addCol, animators, regCull } from '../core.js';
import { scene } from '../scene.js';
import { sphereGeo, whiteGloss, canvasTex, rbox } from '../materials.js';
import { box } from './common.js';
import { mergeStatic } from '../merge.js';
import { logoBoard } from './portfolio.js';
import { tv } from './interior.js';
import { addPOI } from '../interact.js';
import { cards } from '../cards.js';
import { CV } from '../data/cv.js';

const { x0, x1, z0, z1, h: EH } = EXP;
const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
const room = new THREE.Group(); scene.add(room);
const XBOX = { box: { ...EXP, m: 8 } }; regCull(room, XBOX);
const S = { parent: room }, SC = { parent: room, cast: true };
const neon = new THREE.MeshBasicMaterial({ color: C(0x5cf0ff) });
const chrome = new THREE.MeshPhysicalMaterial({ color: C(0xe4eef6), metalness: 0.8, roughness: 0.12, clearcoat: 1 });

// ---------- Ciel étoilé avec nébuleuse (murs et plafond) ----------
const starTex = (w, h, seed) => canvasTex(w, h, g => {
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#030a24'); gr.addColorStop(1, '#0a1f5c');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  let s = seed; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  [['rgba(255,63,168,.18)', 0.25], ['rgba(46,230,255,.16)', 0.7], ['rgba(166,77,255,.16)', 0.5]].forEach(([c, fx]) => {
    const ng = g.createRadialGradient(w * fx, h * (0.3 + r() * 0.4), 0, w * fx, h * 0.5, h * 0.7); ng.addColorStop(0, c); ng.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = ng; g.fillRect(0, 0, w, h);
  });
  for (let i = 0; i < w * h / 700; i++) {
    const x = r() * w, y = r() * h, b = r();
    g.fillStyle = `rgba(255,255,255,${0.4 + b * 0.6})`; g.fillRect(x, y, b > 0.95 ? 3 : b > 0.7 ? 2 : 1, b > 0.95 ? 3 : b > 0.7 ? 2 : 1);
  }
});
const wallTex = new THREE.MeshBasicMaterial({ map: starTex(1024, 384, 11) }), ceilTex = new THREE.MeshBasicMaterial({ map: starTex(1024, 1024, 29) });
const floorTex = canvasTex(512, 512, g => {
  g.fillStyle = '#0b1d4a'; g.fillRect(0, 0, 512, 512);
  g.strokeStyle = 'rgba(92,240,255,.55)'; g.lineWidth = 2;
  for (let i = 0; i <= 512; i += 64) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 512); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(512, i); g.stroke(); }
});
floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping; floorTex.repeat.set(4, 4);

// ---------- Coque blanche, intérieur étoilé ----------
const T = 0.3, dA = -HW, dB = HW;
const fl = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), new THREE.MeshPhysicalMaterial({ map: floorTex, roughness: 0.15, clearcoat: 1, clearcoatRoughness: 0.05 }));
fl.rotation.x = -Math.PI / 2; fl.position.set(cx, FLOOR + 0.03, cz); room.add(fl);
box(T, EH, z1 - z0 + T * 2, whiteGloss, x0 - T / 2, FLOOR + EH / 2, cz, SC);
[[z0 - T / 2], [z1 + T / 2]].forEach(([z]) => box(x1 - x0, EH, T, whiteGloss, cx, FLOOR + EH / 2, z, SC));
box(T, EH, dA - z0 + T, whiteGloss, x1 + T / 2, FLOOR + EH / 2, (z0 - T + dA) / 2, SC);
box(T, EH, z1 + T - dB, whiteGloss, x1 + T / 2, FLOOR + EH / 2, (dB + z1 + T) / 2, SC);
box(T, EH - CH, HW * 2, whiteGloss, x1 + T / 2, FLOOR + CH + (EH - CH) / 2, 0, SC);
box(x1 - x0 + T * 2, 0.4, z1 - z0 + T * 2, whiteGloss, cx, FLOOR + EH + 0.2, cz, SC);
const panel = (w, h, mat, x, y, z, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(x, y, z); m.rotation.y = ry; room.add(m); };
panel(z1 - z0, EH, wallTex, x0 + 0.01, FLOOR + EH / 2, cz, Math.PI / 2);
panel(x1 - x0, EH, wallTex, cx, FLOOR + EH / 2, z0 + 0.01, 0);
panel(x1 - x0, EH, wallTex, cx, FLOOR + EH / 2, z1 - 0.01, Math.PI);
[[z0, dA], [dB, z1]].forEach(([a, b]) => panel(b - a, EH, wallTex, x1 - 0.01, FLOOR + EH / 2, (a + b) / 2, -Math.PI / 2));
panel(HW * 2, EH - CH, wallTex, x1 - 0.01, FLOOR + CH + (EH - CH) / 2, 0, -Math.PI / 2);
{ const c = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), ceilTex); c.rotation.x = Math.PI / 2; c.position.set(cx, FLOOR + EH - 0.01, cz); room.add(c); }
// Liserés lumineux au sol et autour de la porte
[[cx, z0 + 0.05, x1 - x0, 0.06], [cx, z1 - 0.05, x1 - x0, 0.06]].forEach(([x, z, w, d]) => box(w, 0.04, d, neon, x, FLOOR + 0.06, z, S));
box(0.06, 0.04, z1 - z0, neon, x0 + 0.05, FLOOR + 0.06, cz, S);
[-1, 1].forEach(s => box(0.08, CH, 0.08, neon, x1 - 0.05, FLOOR + CH / 2, s * (HW - 0.04), S));
box(0.08, 0.08, HW * 2, neon, x1 - 0.05, FLOOR + CH - 0.04, 0, S);
const top = FLOOR + EH + 0.3;
addSeg(x0, z0, x0, z1, top); addSeg(x0, z0, x1, z0, top); addSeg(x0, z1, x1, z1, top);
addSeg(x1, z0, x1, dA, top); addSeg(x1, dB, x1, z1, top);

// ---------- Un poste par logo sur le mur du fond, écran animé sur un socle ----------
// Gauche → droite vue depuis l'entrée : Space Applications, EPITA, Sopra Steria (ordre chronologique)
const beamMat = new THREE.MeshBasicMaterial({ color: C(0x8fe6ff), transparent: true, opacity: 0.08, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
const KINDS = ['qubo', 'sql', 'telemetry'];
[[2, 6], [1, 0], [0, -6]].forEach(([i, z]) => {
  const j = CV.experience[i], aspect = { 'sopra.png': 1, 'epita.png': 542 / 369, 'spaceapps.png': 1 }[j.logo] || 1;
  logoBoard(j.logo, aspect, Math.min(3, 1.8 * aspect), x0 + 0.2, FLOOR + 3.4, z, Math.PI / 2);
  const ped = new THREE.Mesh(rbox(0.9, 1.0, 1.6, 0.1), whiteGloss); ped.position.set(x0 + 1.0, FLOOR + 0.5, z); ped.castShadow = true; room.add(ped);
  box(0.04, 0.04, 1.5, neon, x0 + 1.47, FLOOR + 0.98, z, S);
  tv(room, x0 + 1.0, FLOOR + 1.0, z, Math.PI / 2, KINDS[i], i + 7, 0.95);
  const plate = canvasTex(512, 160, g => {
    g.clearRect(0, 0, 512, 160); g.textAlign = 'center';
    g.fillStyle = '#c8ffff'; g.font = '34px "Varela Round", "Segoe UI", sans-serif'; g.fillText(j.role, 256, 60, 490);
    g.fillStyle = '#9cff5a'; g.font = '28px "Istok Web", "Segoe UI", sans-serif'; g.fillText(`${j.place.split(',')[0]} · ${j.dates}`, 256, 112, 490);
  });
  const pm = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.47), new THREE.MeshBasicMaterial({ map: plate, transparent: true })); pm.rotation.y = Math.PI / 2; pm.position.set(x0 + 1.47, FLOOR + 0.5, z); pm.renderOrder = 2; room.add(pm);
  const b = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 1.6, EH - 0.4, 24, 1, true), beamMat); b.position.set(x0 + 1.4, FLOOR + EH / 2 - 0.1, z); b.renderOrder = 3; room.add(b);
  addSeg(x0 + 1.5, z - 0.85, x0 + 1.5, z + 0.85, FLOOR + 2);
  addPOI({ x: x0 + 3.6, y: FLOOR, z, r: 2.4, label: j.org.replace(' NV/SA', ''), labelPos: [x0 + 0.6, FLOOR + 5.2, z], size: 2.3, open: () => cards.job(i) });
});

// ---------- Fusée sur son pas de tir ----------
const RX = x1 - 3, RZ_ = z1 - 3;
{
  const pad = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.6, 0.3, 32), chrome); pad.position.set(RX, FLOOR + 0.15, RZ_); room.add(pad);
  const body = new THREE.Mesh(new THREE.LatheGeometry([[0.001, 0], [0.42, 0.05], [0.5, 0.6], [0.5, 2.6], [0.42, 3.3], [0.22, 3.8], [0.001, 4.0]].map(([r, y]) => new THREE.Vector2(r, y)), 32), whiteGloss);
  body.position.set(RX, FLOOR + 0.5, RZ_); body.castShadow = true; room.add(body);
  const red = new THREE.MeshPhysicalMaterial({ color: C(0xff3f5a), roughness: 0.1, clearcoat: 1 });
  const nose = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.43, 0.65, 32), red); nose.position.set(RX, FLOOR + 3.9, RZ_); room.add(nose);
  const win = new THREE.Mesh(new THREE.CircleGeometry(0.16, 24), new THREE.MeshBasicMaterial({ color: C(0x5cf0ff) })); win.position.set(RX - 0.501, FLOOR + 2.7, RZ_); win.rotation.y = -Math.PI / 2; room.add(win);
  const finShape = new THREE.Shape([[0, 0], [0.7, -0.2], [0.7, 0.3], [0, 1.1]].map(([x, y]) => new THREE.Vector2(x, y)));
  const finGeo = new THREE.ExtrudeGeometry(finShape, { depth: 0.06, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 2 });
  for (let k = 0; k < 4; k++) { const f = new THREE.Mesh(finGeo, red); const a = k * Math.PI / 2 + Math.PI / 4; f.position.set(RX + Math.cos(a) * 0.45, FLOOR + 0.55, RZ_ - Math.sin(a) * 0.45); f.rotation.y = a; room.add(f); }
  addCol(RX, RZ_, 1.6, FLOOR + 4.6);
}
const flame = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.9, 20, 1, true), new THREE.MeshBasicMaterial({ color: C(0xffb02e), transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false }));
flame.rotation.x = Math.PI; flame.position.set(RX, FLOOR + 0.35, RZ_); flame.renderOrder = 3; scene.add(flame); regCull(flame, XBOX);

mergeStatic(room);

// ---------- Planètes qui flottent, satellite en orbite ----------
const planetMat = (a, b) => new THREE.MeshPhysicalMaterial({ map: canvasTex(256, 128, g => {
  const gr = g.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, a); gr.addColorStop(0.5, b); gr.addColorStop(1, a);
  g.fillStyle = gr; g.fillRect(0, 0, 256, 128);
  for (let y = 10; y < 128; y += 14) { g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(0, y, 256, 4); }
}), roughness: 0.2, clearcoat: 1, emissive: C(0x222244), emissiveIntensity: 0.4 });
// Planète à anneaux dans le coin symétrique de la fusée (même distance aux murs, côté sud)
const saturn = new THREE.Group(); saturn.position.set(RX, FLOOR + 3.8, z0 + (z1 - RZ_)); scene.add(saturn); regCull(saturn, XBOX);
{
  const p = new THREE.Mesh(sphereGeo, planetMat('#ff9a3c', '#ffd27a')); p.scale.setScalar(1.0); saturn.add(p);
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.35, 2.0, 64), new THREE.MeshBasicMaterial({ color: C(0xffe2a8), transparent: true, opacity: 0.7, side: THREE.DoubleSide, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2 + 0.35; saturn.add(ring);
}
const small = [['#3ee81a', '#0a9a2c', 0.45, -4, 4.4, -5], ['#ff3fa8', '#a64dff', 0.35, 4, 4.6, 5.5], ['#19b6ff', '#0050c0', 0.3, -2, 5.0, 6]].map(([a, b, r, dx, y, dz]) => {
  const m = new THREE.Mesh(sphereGeo, planetMat(a, b)); m.scale.setScalar(r); m.position.set(cx + dx, FLOOR + y, cz + dz); scene.add(m); regCull(m, XBOX); return { m, y };
});
const sat = new THREE.Group(); scene.add(sat); regCull(sat, XBOX);
{
  const core = new THREE.Mesh(rbox(0.3, 0.3, 0.4, 0.05), chrome); sat.add(core);
  [-1, 1].forEach(s => { const pnl = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.02, 0.3), new THREE.MeshPhysicalMaterial({ color: C(0x1a4fd0), roughness: 0.1, clearcoat: 1, metalness: 0.3 })); pnl.position.x = s * 0.55; sat.add(pnl); });
}
animators.push((t, dt, ctx) => {
  if (ctx.focus.x > x1 + 15) return;   // seulement à proximité
  saturn.rotation.y = t * 0.15; saturn.position.y = FLOOR + 3.8 + Math.sin(t * 0.7) * 0.15;
  for (const s of small) { s.m.position.y = FLOOR + s.y + Math.sin(t * 0.9 + s.y) * 0.12; s.m.rotation.y = t * 0.4; }
  const a = t * 0.5; sat.position.set(saturn.position.x + Math.cos(a) * 2.5, saturn.position.y + Math.sin(a * 1.3) * 0.4, saturn.position.z + Math.sin(a) * 2.5); sat.rotation.set(0.3, -a, 0.2);
  flame.scale.set(1 + Math.sin(t * 30) * 0.08, 1 + Math.sin(t * 23) * 0.2, 1 + Math.sin(t * 30) * 0.08);
});

// Panneau au-dessus de la porte, côté salon
{
  const tex = canvasTex(512, 128, g => {
    const gr = g.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, '#0a2a66'); gr.addColorStop(1, '#0050c0');
    g.fillStyle = gr; g.fillRect(0, 0, 512, 128);
    g.fillStyle = '#c8ffff'; g.textAlign = 'center'; g.font = '50px "Varela Round", "Segoe UI", sans-serif'; g.shadowColor = '#5cf0ff'; g.shadowBlur = 16; g.fillText('EXPERIENCE', 256, 66);
    g.shadowBlur = 0; g.fillStyle = '#9cff5a'; g.font = '26px "Istok Web", "Segoe UI", sans-serif'; g.fillText('Space Applications · EPITA · Sopra Steria', 256, 108, 490);
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 0.9), new THREE.MeshBasicMaterial({ map: tex }));
  m.rotation.y = Math.PI / 2; m.position.set(EXP.x1 + 0.32, FLOOR + CH + 0.62, 0); scene.add(m);   // au-dessus de la porte, côté extérieur
}
