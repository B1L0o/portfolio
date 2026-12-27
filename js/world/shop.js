// Magasin de musique « Aero Riffs » : murs de guitares, amplis, petite scène avec la guitare jouable
import { THREE, C, FLOOR, SHOP, TENNIS, HX, rects, regCull, addSeg as addSegW, addCol as addColW } from '../core.js';
import { scene } from '../scene.js';
import { whiteGloss, glassMat, canvasTex, rbox, rrShape } from '../materials.js';
import { box } from './common.js';
import { addPOI } from '../interact.js';
import { cards } from '../cards.js';
import { mergeStatic } from '../merge.js';

// Construit dans un repère local (entrée en x0, fond en x1), puis tourné pour que l'entrée donne
// sur le couloir sud du salon : local (x, z) -> monde (HX + z - 30, SHOP.z1 - (x - 33))
const x0 = 33, x1 = 51, z0 = 20, z1 = 40, door = [27, 33], { h: SH, doorH } = SHOP;
const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
const W = (x, z) => [HX + z - cz, SHOP.z1 - (x - x0)];
const addSeg = (ax, az, bx, bz, top) => addSegW(...W(ax, az), ...W(bx, bz), top);
const addCol = (x, z, r, top) => addColW(...W(x, z), r, top);
const addRect = (q) => { const [ax, az] = W(q.x0, q.z0), [bx, bz] = W(q.x1, q.z1); rects.push({ x0: Math.min(ax, bx), x1: Math.max(ax, bx), z0: Math.min(az, bz), z1: Math.max(az, bz), top: q.top }); };
const shop = new THREE.Group(); shop.rotation.y = Math.PI / 2; shop.position.set(HX - cz, 0, SHOP.z1 + x0); scene.add(shop);
const S = { parent: shop }, SC = { parent: shop, cast: true };
regCull(shop, { box: { x0: SHOP.x0, x1: SHOP.x1, z0: TENNIS.z0, z1: SHOP.z1, m: 8 } });

const wallIn = new THREE.MeshPhysicalMaterial({ color: C(0xeaf8ff), roughness: 0.15, clearcoat: 1, emissive: C(0xe2f4ff), emissiveIntensity: 0.18 });
const lime = new THREE.MeshPhysicalMaterial({ color: C(0x3ee81a), roughness: 0.1, clearcoat: 1, emissive: C(0x3ee81a), emissiveIntensity: 0.1 });
const dark = new THREE.MeshPhysicalMaterial({ color: C(0x18263a), roughness: 0.3, clearcoat: 0.6 });
const chrome = new THREE.MeshPhysicalMaterial({ color: C(0xe4eef6), metalness: 0.8, roughness: 0.12, clearcoat: 1 });
const lightMat = new THREE.MeshBasicMaterial({ color: C(0xf2fdff) });

// ---------- Sol en lattes claires et vernies ----------
const plankTex = canvasTex(256, 256, g => {
  for (let i = 0; i < 8; i++) {
    g.fillStyle = ['#f3dcb0', '#eed2a2', '#f6e2bc', '#ebcd9a'][i % 4]; g.fillRect(0, i * 32, 256, 32);
    g.fillStyle = 'rgba(120,80,30,.18)'; g.fillRect(0, i * 32, 256, 2); g.fillRect((i * 97) % 256, i * 32, 2, 32);
  }
});
plankTex.wrapS = plankTex.wrapT = THREE.RepeatWrapping; plankTex.repeat.set(5, 5);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), new THREE.MeshPhysicalMaterial({ map: plankTex, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.05 }));
floor.rotation.x = -Math.PI / 2; floor.position.set(cx, FLOOR + 0.03, cz); shop.add(floor);

// ---------- Coque : murs blancs, façade vitrée, toit à auvent ----------
const T = 0.3;
// Mur du fond percé d'une porte vers la salle de tennis (z local 21.2 → 24.4)
const BD = [21.2, 24.4];
box(T, SH, BD[0] - z0 + T / 2, whiteGloss, x1, FLOOR + SH / 2, (z0 - T / 2 + BD[0]) / 2, SC);
box(T, SH, z1 + T / 2 - BD[1], whiteGloss, x1, FLOOR + SH / 2, (BD[1] + z1 + T / 2) / 2, SC);
box(T, SH - doorH, BD[1] - BD[0], whiteGloss, x1, FLOOR + doorH + (SH - doorH) / 2, (BD[0] + BD[1]) / 2, SC);
[z0, z1].forEach(z => box(x1 - x0 - T / 2, SH, T, whiteGloss, cx - T / 4, FLOOR + SH / 2, z, SC));   // s'arrête contre le mur du fond
// Parois intérieures teintées (légèrement en retrait pour éviter le scintillement)
box(0.02, SH - 0.1, BD[0] - z0 - T / 2, wallIn, x1 - T / 2 - 0.02, FLOOR + SH / 2, (z0 + T / 2 + BD[0]) / 2, S);
box(0.02, SH - 0.1, z1 - T / 2 - BD[1], wallIn, x1 - T / 2 - 0.02, FLOOR + SH / 2, (BD[1] + z1 - T / 2) / 2, S);
[[z0, 1], [z1, -1]].forEach(([z, s]) => box(x1 - x0 - T, SH - 0.1, 0.02, wallIn, cx, FLOOR + SH / 2, z + s * (T / 2 + 0.02), S));
// Façade : vitrines de part et d'autre de la porte, linteau plein au-dessus
[[z0, door[0]], [door[1], z1]].forEach(([a, b]) => {
  const g = new THREE.Mesh(new THREE.PlaneGeometry(b - a, SH - 0.6), glassMat); g.rotation.y = -Math.PI / 2; g.position.set(x0, FLOOR + 0.3 + (SH - 0.6) / 2, (a + b) / 2); g.renderOrder = 1; shop.add(g);
  box(0.4, 0.3, b - a, whiteGloss, x0, FLOOR + 0.15, (a + b) / 2, S);
  box(0.4, 0.3, b - a, whiteGloss, x0, FLOOR + SH - 0.15, (a + b) / 2, S);
});
[z0, door[0], door[1], z1].forEach(z => box(0.5, SH, 0.5, whiteGloss, x0, FLOOR + SH / 2, z, SC));
box(0.4, SH - doorH, door[1] - door[0], whiteGloss, x0, FLOOR + (SH + doorH) / 2, cz, SC);
box(x1 - x0 + 3, 0.4, z1 - z0 + 1, whiteGloss, cx - 1.5, FLOOR + SH + 0.2, cz, SC);
box(0.5, 0.25, z1 - z0 + 1, lime, x0 - 3, FLOOR + SH + 0.15, cz, S);
// Rampes lumineuses au plafond
for (let x = x0 + 2.5; x < x1 - 1; x += 3.2) box(0.35, 0.04, z1 - z0 - 4, lightMat, x, FLOOR + SH - 0.03, cz, S);

// Enseigne en façade et médiator géant sur le toit
const logoTex = canvasTex(1024, 256, g => {
  g.clearRect(0, 0, 1024, 256);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  const tg = g.createLinearGradient(0, 40, 0, 200); tg.addColorStop(0, '#5cf05a'); tg.addColorStop(1, '#0a9a2c');
  g.lineWidth = 14; g.strokeStyle = '#ffffff'; g.font = '150px "Varela Round", "Segoe UI", sans-serif';
  g.strokeText('Aero Riffs', 512, 120); g.fillStyle = tg; g.fillText('Aero Riffs', 512, 120);
  g.fillStyle = '#0062e0'; g.font = '44px "Istok Web", "Segoe UI", sans-serif'; g.fillText('GUITARS · AMPS · LIVE STAGE', 512, 222);
});
const logoMat = new THREE.MeshBasicMaterial({ map: logoTex, transparent: true });
const facade = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 1.35), logoMat); facade.rotation.y = -Math.PI / 2; facade.position.set(x0 - 0.22, FLOOR + SH - 0.75, cz); facade.renderOrder = 2; shop.add(facade);
{
  const pick = new THREE.Shape();
  pick.moveTo(0, -1.6); pick.bezierCurveTo(0.6, -1.0, 1.5, 0.2, 1.4, 0.8); pick.bezierCurveTo(1.3, 1.4, -1.3, 1.4, -1.4, 0.8); pick.bezierCurveTo(-1.5, 0.2, -0.6, -1.0, 0, -1.6);
  const pg = new THREE.ExtrudeGeometry(pick, { depth: 0.25, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.08, bevelSegments: 3, curveSegments: 16 });
  pg.translate(0, 0, -0.125);
  const pm = new THREE.Mesh(pg, new THREE.MeshPhysicalMaterial({ color: C(0x19b6ff), roughness: 0.08, clearcoat: 1, emissive: C(0x19b6ff), emissiveIntensity: 0.15 }));
  pm.position.set(x0 + 3, FLOOR + SH + 2.2, cz); pm.rotation.y = -Math.PI / 2; pm.castShadow = true; shop.add(pm);
  const note = canvasTex(256, 256, g => { g.clearRect(0, 0, 256, 256); g.fillStyle = '#fff'; g.font = '200px "Segoe UI Symbol", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('♫', 128, 136); });
  const nm = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.7), new THREE.MeshBasicMaterial({ map: note, transparent: true }));
  nm.position.set(x0 + 3 - 0.24, FLOOR + SH + 2.3, cz); nm.rotation.y = -Math.PI / 2; nm.renderOrder = 2; shop.add(nm);
  box(0.12, 0.8, 0.12, whiteGloss, x0 + 3, FLOOR + SH + 0.5, cz, S);
}
// Paillasson d'entrée
const mat = new THREE.Mesh(new THREE.ShapeGeometry(rrShape(2.4, 3.6, 0.4)), lime); mat.rotation.x = -Math.PI / 2; mat.position.set(x0 - 1.6, FLOOR + 0.04, cz); shop.add(mat);

// Collisions : murs avec l'ouverture de la porte
const top = FLOOR + SH + 0.3;
addSeg(x0, z0, x0, door[0], top); addSeg(x0, door[1], x0, z1, top);
addSeg(x1, z0, x1, BD[0], top); addSeg(x1, BD[1], x1, z1, top); addSeg(x0, z0, x1, z0, top); addSeg(x0, z1, x1, z1, top);

// ---------- Guitares électriques en gelée ----------
const bodyCols = [0x19b6ff, 0x3ee81a, 0xff3fa8, 0xffd21e, 0xa64dff, 0xff7a1a, 0x00d0c0, 0xffffff, 0xff4040];
const bodyMats = bodyCols.map(c => new THREE.MeshPhysicalMaterial({ color: C(c), roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.03, emissive: C(c), emissiveIntensity: 0.08 }));
const neckMat = new THREE.MeshPhysicalMaterial({ color: C(0xf0cf96), roughness: 0.3, clearcoat: 0.6 });
const fretMat = new THREE.MeshPhysicalMaterial({ color: C(0x4a2c18), roughness: 0.4 });
const guardMat = new THREE.MeshPhysicalMaterial({ color: C(0xfafafa), roughness: 0.1, clearcoat: 1 });

const doubleCut = new THREE.Shape();
doubleCut.moveTo(0, 0);
doubleCut.bezierCurveTo(0.2, 0, 0.2, 0.17, 0.13, 0.22);
doubleCut.bezierCurveTo(0.1, 0.26, 0.17, 0.34, 0.15, 0.43);
doubleCut.bezierCurveTo(0.13, 0.47, 0.09, 0.42, 0.04, 0.36);
doubleCut.lineTo(-0.04, 0.36);
doubleCut.bezierCurveTo(-0.08, 0.41, -0.11, 0.5, -0.15, 0.47);
doubleCut.bezierCurveTo(-0.18, 0.42, -0.1, 0.27, -0.13, 0.22);
doubleCut.bezierCurveTo(-0.2, 0.17, -0.2, 0, 0, 0);
const roundBody = new THREE.Shape();
roundBody.moveTo(0, 0);
roundBody.bezierCurveTo(0.24, 0, 0.22, 0.2, 0.14, 0.25);
roundBody.bezierCurveTo(0.2, 0.3, 0.16, 0.4, 0.04, 0.38);
roundBody.lineTo(-0.04, 0.38);
roundBody.bezierCurveTo(-0.16, 0.4, -0.2, 0.3, -0.14, 0.25);
roundBody.bezierCurveTo(-0.22, 0.2, -0.24, 0, 0, 0);
const extrude = sh => { const g = new THREE.ExtrudeGeometry(sh, { depth: 0.04, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 2, curveSegments: 10 }); g.translate(0, 0, -0.02); return g; };
const bodyGeos = [extrude(doubleCut), extrude(roundBody)];
const guardGeo = new THREE.ShapeGeometry(roundBody, 6); guardGeo.scale(0.55, 0.5, 1);
const neckGeo = new THREE.BoxGeometry(0.05, 0.52, 0.025), boardGeo = new THREE.BoxGeometry(0.052, 0.5, 0.008);
const headGeo = rbox(0.075, 0.16, 0.022, 0.02), pickupGeo = new THREE.BoxGeometry(0.075, 0.022, 0.012), bridgeGeo = new THREE.BoxGeometry(0.08, 0.03, 0.014);

// Guitare debout (hauteur ~1 m), table tournée vers +z ; k choisit couleur et forme
export const electricGuitar = k => { const p = new THREE.Group(), g = guitar(k, p); p.remove(g); return g; };
function guitar(k, parent) {
  const g = new THREE.Group(); parent.add(g);
  const add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o; };
  add(bodyGeos[k % 2], bodyMats[k % bodyMats.length], 0, 0, 0);
  add(guardGeo, guardMat, 0.03, 0.05, 0.033);
  add(neckGeo, neckMat, 0, 0.6, 0); add(boardGeo, fretMat, 0, 0.6, 0.016);
  add(headGeo, bodyMats[k % bodyMats.length], 0, 0.93, 0);
  add(pickupGeo, dark, 0, 0.2, 0.034); add(pickupGeo, dark, 0, 0.29, 0.034); add(bridgeGeo, chrome, 0, 0.1, 0.034);
  return g;
}

// Murs de guitares accrochées : fond (de part et d'autre de la scène) et côtés
let k = 0;
const hang = (x, y, z, rotY) => {
  const g = guitar(k++, shop); g.position.set(x, y, z); g.rotation.y = rotY; g.rotation.z = (k % 3 - 1) * 0.04;
  const hook = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.18, 6), chrome); hook.rotation.x = Math.PI / 2;
  hook.position.set(x - Math.sin(rotY) * 0.06, y + 0.95, z - Math.cos(rotY) * 0.06); shop.add(hook);
};
[FLOOR + 1.3, FLOOR + 2.75, FLOOR + 4.2].forEach(y => {
  for (let z = 35.6; z < z1 - 1; z += 0.95) hang(x1 - 0.32, y, z, -Math.PI / 2);
});
[FLOOR + 1.6, FLOOR + 3.1].forEach(y => {
  for (let x = x0 + 2.4; x < x1 - 1.4; x += 0.95) { hang(x, y, z0 + 0.32, 0); hang(x, y, z1 - 0.32, Math.PI); }
});
// Bandeaux à rayures vertes sous les guitares
[[z0 + 0.19, 0], [z1 - 0.19, Math.PI]].forEach(([z]) => box(x1 - x0 - 2, 0.12, 0.04, lime, cx + 0.5, FLOOR + 1.35, z, S));

// ---------- Amplis : petits combos le long des murs, grandes piles sur scène ----------
const grillTex = canvasTex(128, 128, g => {
  g.fillStyle = '#1b2433'; g.fillRect(0, 0, 128, 128);
  g.fillStyle = '#2d3a4f'; for (let y = 0; y < 128; y += 6) for (let x = (y / 6) % 2 * 3; x < 128; x += 6) g.fillRect(x, y, 3, 3);
});
const grill = new THREE.MeshPhysicalMaterial({ map: grillTex, roughness: 0.5 });
const ampShell = new THREE.MeshPhysicalMaterial({ color: C(0xf5fbff), roughness: 0.1, clearcoat: 1 });
function amp(x, z, rotY, w, hgt, d, y = FLOOR) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = rotY; shop.add(g);
  const sh = new THREE.Mesh(rbox(w, hgt, d, 0.06), ampShell); sh.position.y = hgt / 2; sh.castShadow = true; g.add(sh);
  const fr = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.14, hgt - 0.2), grill); fr.position.set(0, hgt / 2 - 0.04, d / 2 + 0.003); g.add(fr);
  const strip = new THREE.Mesh(new THREE.BoxGeometry(w - 0.14, 0.05, 0.01), lime); strip.position.set(0, hgt - 0.08, d / 2 + 0.006); g.add(strip);
  return g;
}
for (let x = x0 + 2.6; x < x1 - 2; x += 1.5) { amp(x, z0 + 0.6, 0, 0.9, 0.7, 0.5); amp(x, z1 - 0.6, Math.PI, 0.9, 0.7, 0.5); }
addSeg(x0 + 2, z0 + 0.9, x1 - 1.6, z0 + 0.9, FLOOR + 0.8); addSeg(x0 + 2, z1 - 0.9, x1 - 1.6, z1 - 0.9, FLOOR + 0.8);

// ---------- Scène au fond, sous une bannière lumineuse ----------
const ST = { x0: 45.4, x1: x1 - 0.2, z0: 25, z1: 35, top: FLOOR + 0.35 };
const stage = new THREE.Mesh(rbox(ST.x1 - ST.x0, 0.35, ST.z1 - ST.z0, 0.08), new THREE.MeshPhysicalMaterial({ color: C(0x1d2c3c), roughness: 0.2, clearcoat: 1 }));
stage.position.set((ST.x0 + ST.x1) / 2, FLOOR + 0.175, cz); shop.add(stage);
box(0.06, 0.06, ST.z1 - ST.z0, lime, ST.x0 + 0.02, FLOOR + 0.3, cz, S);
addRect(ST);
[[49.4, 26.4], [49.4, 33.6]].forEach(([x, z]) => {
  amp(x, z, -Math.PI / 2, 1.3, 1.3, 0.75, ST.top);
  amp(x, z, -Math.PI / 2, 1.3, 1.3, 0.75, ST.top + 1.32);
  amp(x, z, -Math.PI / 2, 1.3, 0.5, 0.75, ST.top + 2.64);
  addCol(x, z, 0.9, FLOOR + 3.6);
});
const bannerTex = canvasTex(1024, 256, g => {
  const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#0a2a66'); gr.addColorStop(1, '#0050c0');
  g.fillStyle = gr; g.fillRect(0, 0, 1024, 256);
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '130px "Varela Round", "Segoe UI", sans-serif';
  g.shadowColor = '#5cf0ff'; g.shadowBlur = 30; g.fillStyle = '#c8ffff'; g.fillText('LIVE STAGE', 512, 120);
  g.shadowBlur = 0; g.fillStyle = '#9cff2a'; g.font = '40px "Istok Web", "Segoe UI", sans-serif'; g.fillText('grab the guitar · play the riff', 512, 215);
});
const banner = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 1.6), new THREE.MeshBasicMaterial({ map: bannerTex }));
banner.rotation.y = -Math.PI / 2; banner.position.set(x1 - 0.2, FLOOR + 4.3, cz); shop.add(banner);
// Faisceaux de projecteurs vers la scène
const beamMat = new THREE.MeshBasicMaterial({ color: C(0x8fe6ff), transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
[27.5, 30, 32.5].forEach(z => {
  const b = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 1.1, SH - 0.6, 20, 1, true), beamMat); b.position.set(47.6, FLOOR + 0.35 + (SH - 0.6) / 2 - 0.1, z); b.renderOrder = 3; shop.add(b);
  const can = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.3, 14), dark); can.position.set(47.6, FLOOR + SH - 0.25, z); shop.add(can);
});

// La guitare fournie, sur son pied au centre de la scène
const [sx, sz] = W(47.6, cz);
export const STAGE = { x: sx, y: ST.top, z: sz, face: 0 };   // face : direction du public
export const standGuitar = new THREE.Group(); standGuitar.position.set(47.6, ST.top, cz); standGuitar.scale.setScalar(1.6); shop.add(standGuitar);   // grande guitare sous les projecteurs
{
  const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.55, 6), chrome);
  [0, 2.1, 4.2].forEach(a => { const l = leg.clone(); l.position.set(Math.sin(a) * 0.18, 0.2, Math.cos(a) * 0.18); l.rotation.set(Math.cos(a) * 0.5, 0, -Math.sin(a) * 0.5); standGuitar.add(l); });
  const yoke = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.8, 6), chrome); yoke.position.y = 0.6; standGuitar.add(yoke);
}
{   // guitare électrique rouge, tournée vers le public, légèrement penchée en arrière
  const g = guitar(8, standGuitar); g.position.y = 0.14; g.rotation.set(-0.12, -Math.PI / 2, 0, 'YXZ');
}
addCol(47.6, cz, 0.6, FLOOR + 2.4);
// Pied de micro et tabouret de bar sur la scène
{
  const mic = new THREE.Group(); mic.position.set(46.3, ST.top, cz - 2.2); shop.add(mic);
  const add = (geo, m, x, y, z, rx = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, 0, rz); o.castShadow = true; mic.add(o); return o; };
  add(new THREE.CylinderGeometry(0.28, 0.32, 0.04, 24), dark, 0, 0.02, 0);
  add(new THREE.CylinderGeometry(0.022, 0.022, 1.5, 10), chrome, 0, 0.77, 0);
  add(new THREE.CylinderGeometry(0.016, 0.016, 0.55, 8), chrome, -0.2, 1.62, 0, 0, 0.9);   // perche inclinée vers le public
  add(new THREE.CylinderGeometry(0.045, 0.035, 0.16, 14), dark, -0.42, 1.78, 0, 0, 0.9);
  add(new THREE.SphereGeometry(0.055, 16, 12), chrome, -0.48, 1.84, 0);
  const stool = new THREE.Group(); stool.position.set(48.9, ST.top, cz + 2.0); shop.add(stool);
  const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.25, 0.1, 24), new THREE.MeshPhysicalMaterial({ color: C(0xff3fa8), roughness: 0.15, clearcoat: 1 })); seat.position.y = 0.78; seat.castShadow = true; stool.add(seat);
  [0, 2.1, 4.2].forEach(a => { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.78, 8), chrome); l.position.set(Math.sin(a) * 0.17, 0.39, Math.cos(a) * 0.17); l.rotation.set(Math.cos(a) * 0.12, 0, -Math.sin(a) * 0.12); stool.add(l); });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.012, 6, 24), chrome); ring.rotation.x = Math.PI / 2; ring.position.y = 0.3; stool.add(ring);
  addCol(46.3, cz - 2.2, 0.35, FLOOR + 2.2); addCol(48.9, cz + 2.0, 0.35, FLOOR + 1.2);
}

// ---------- Présentoirs, comptoir, clavier ----------
[[39.8, 24.4], [39.8, 35.6]].forEach(([x, z], i) => {
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.4, 0.3, 40), whiteGloss); plinth.position.set(x, FLOOR + 0.15, z); plinth.castShadow = true; shop.add(plinth);
  [-0.8, 0, 0.8].forEach((o, j) => {
    const g = guitar(i * 3 + j + 2, shop), a = (j - 1) * 0.5 + (i ? Math.PI : 0);
    g.position.set(x + Math.sin(a) * 0.4 - 0.2, FLOOR + 0.38, z + o); g.rotation.set(-0.12, -Math.PI / 2, 0, 'YXZ');
  });
  addCol(x, z, 1.5, FLOOR + 1.6);
});
const counter = new THREE.Mesh(rbox(2.8, 1.1, 1.0, 0.12), whiteGloss); counter.position.set(36.2, FLOOR + 0.55, 37.7); counter.castShadow = true; shop.add(counter);
box(2.6, 0.04, 0.9, lime, 36.2, FLOOR + 1.12, 37.7, S);
const reg = new THREE.Mesh(rbox(0.5, 0.35, 0.4, 0.06), dark); reg.position.set(35.6, FLOOR + 1.32, 37.7); shop.add(reg);
addSeg(34.6, 37.2, 37.8, 37.2, FLOOR + 1.2);
const keysTex = canvasTex(512, 64, g => {
  g.fillStyle = '#fff'; g.fillRect(0, 0, 512, 64); g.fillStyle = '#9fb4c8'; for (let i = 0; i <= 28; i++) g.fillRect(i * 512 / 28, 0, 2, 64);
  g.fillStyle = '#18263a'; for (let i = 0; i < 28; i++) if ([0, 1, 3, 4, 5].includes(i % 7)) g.fillRect((i + 0.65) * 512 / 28, 0, 10, 38);
});
// Clavier près de l'entrée, contre le mur latéral (touches vers l'intérieur du magasin)
const KB = [36, 22.6];
const kb = new THREE.Group(); kb.position.set(KB[0], FLOOR, KB[1]); kb.rotation.y = Math.PI / 2; shop.add(kb);
{
  const top = new THREE.Mesh(rbox(1.6, 0.1, 0.42, 0.04), dark); top.position.y = 0.95; kb.add(top);
  const keysP = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.18), new THREE.MeshBasicMaterial({ map: keysTex })); keysP.rotation.x = -Math.PI / 2; keysP.position.set(0, 1.002, 0.08); kb.add(keysP);
  [-1, 1].forEach(s => { const l = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.9, 0.05), chrome); l.position.set(s * 0.6, 0.45, 0); l.rotation.z = s * 0.15; kb.add(l); });
}
addCol(KB[0], KB[1], 0.9, FLOOR + 1.1);
// Place du joueur devant le clavier (face au clavier), pour le mini-jeu de piano
// Caméra du mini-jeu calculée dans le repère du magasin : derrière le pianiste, côté intérieur de la pièce (jamais dans le mur)
export const PIANO = (() => {
  const [x, z] = W(KB[0] + 1.15, KB[1]), [kx, kz] = W(KB[0], KB[1]);
  return { x, z, face: Math.atan2(kx - x, kz - z), cam: W(KB[0] + 4.2, KB[1] + 1.6), aim: W(KB[0] - 0.6, KB[1] - 1.5) };
})();

mergeStatic(shop);

// Centres d'intérêt, au comptoir
{
  const [px, pz] = W(36.2, 35.9), [lx, lz] = W(36.2, 37.6);
  addPOI({ x: px, y: FLOOR, z: pz, r: 2, label: 'Interests', labelPos: [lx, FLOOR + 2.3, lz], facing: Math.PI / 2 + Math.PI, size: 1.5, open: cards.interests });
}
