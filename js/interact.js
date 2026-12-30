// Points d'intérêt : étiquettes flottantes, détection de proximité, cartes d'info
import { THREE, segs } from './core.js';
import { scene, camera } from './scene.js';
import { canvasTex } from './materials.js';

const pois = [];

// ---------- Étiquettes en 3D : pastille de verre épaisse, texte sur les deux faces ----------
function textTex(text) {
  // Double résolution et filtrage anisotrope : texte net même de près ou vu de biais
  const t = canvasTex(1024, 256, g => {
    g.clearRect(0, 0, 1024, 256);
    g.font = '100px "Varela Round", "Segoe UI", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = 16; g.strokeStyle = 'rgba(255,255,255,.9)'; g.strokeText(text, 512, 132, 880);
    g.fillStyle = '#053a70'; g.fillText(text, 512, 132, 880);
  });
  t.anisotropy = 8;
  return t;
}
const pill = (() => {
  const w = 1, h = 0.25, r = 0.1, s = new THREE.Shape();
  s.moveTo(-w / 2 + r, -h / 2); s.lineTo(w / 2 - r, -h / 2); s.absarc(w / 2 - r, -h / 2 + r, r, -Math.PI / 2, 0); s.lineTo(w / 2, h / 2 - r);
  s.absarc(w / 2 - r, h / 2 - r, r, 0, Math.PI / 2); s.lineTo(-w / 2 + r, h / 2); s.absarc(-w / 2 + r, h / 2 - r, r, Math.PI / 2, Math.PI);
  s.lineTo(-w / 2, -h / 2 + r); s.absarc(-w / 2 + r, -h / 2 + r, r, Math.PI, Math.PI * 1.5);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.025, bevelSegments: 4, curveSegments: 10 });
  g.translate(0, 0, -0.025); return g;
})();
const pillMat = new THREE.MeshPhysicalMaterial({ color: 0xeaf8ff, roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.02, emissive: 0xbfeaff, emissiveIntensity: 0.35, envMapIntensity: 1.6 });
const rimMat = new THREE.MeshPhysicalMaterial({ color: 0x19b6ff, roughness: 0.1, clearcoat: 1, emissive: 0x19b6ff, emissiveIntensity: 0.3 });
const rimGeo = pill.clone(); rimGeo.scale(1.04, 1.16, 0.6);
const faceGeo = new THREE.PlaneGeometry(1, 0.25);
export function makeLabel(text) {
  const g = new THREE.Group(), tex = textTex(text);
  g.add(new THREE.Mesh(pill, pillMat), new THREE.Mesh(rimGeo, rimMat));
  [0, Math.PI].forEach(ry => {
    const f = new THREE.Mesh(faceGeo, new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
    f.rotation.y = ry; f.position.z = ry ? -0.058 : 0.058; f.renderOrder = 3; g.add(f);
  });
  g.visible = false; g.scale.setScalar(0.001); scene.add(g);
  return g;
}

// On ne montre une étiquette que si on est proche et que la caméra la regarde (et, si elle est fixe, qu'on est devant)
const fwd = new THREE.Vector3(), to = new THREE.Vector3();
export function inSight(obj, facing) {
  camera.getWorldDirection(fwd);
  to.subVectors(obj.position, camera.position);
  const d = to.length(); if (d < 1e-3) return false;
  const halfH = Math.atan(Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) * camera.aspect);   // demi-champ horizontal
  if (fwd.dot(to) / d < Math.cos(halfH * 0.9)) return false;
  return facing == null || Math.sin(facing) * -to.x + Math.cos(facing) * -to.z > 0;
}
// Étiquette flottante : se tourne vers la caméra avec un peu de retard (on voit son épaisseur), et se balance
export function faceCamera(obj, dt, t) {
  const want = Math.atan2(camera.position.x - obj.position.x, camera.position.z - obj.position.z);
  obj.rotation.y += Math.atan2(Math.sin(want - obj.rotation.y), Math.cos(want - obj.rotation.y)) * (1 - Math.exp(-4 * dt));
  obj.rotation.z = Math.sin(t * 1.3 + obj.position.x) * 0.04;
}

// Un mur entre le joueur et le point d'intérêt ? (segments 2D des murs, plus hauts que le joueur)
const cross = (ax, az, bx, bz, cx, cz) => (bx - ax) * (cz - az) - (bz - az) * (cx - ax);
function wallBetween(px, pz, py, qx, qz) {
  const L = Math.hypot(qx - px, qz - pz), k = Math.max(0, 1 - 0.6 / Math.max(L, 1e-3));   // s'arrête avant le point (souvent collé au mur)
  qx = px + (qx - px) * k; qz = pz + (qz - pz) * k;
  for (const w of segs) {
    if (w.top < py + 2.3) continue;   // meubles bas : on voit par-dessus
    const d1 = cross(px, pz, qx, qz, w.ax, w.az), d2 = cross(px, pz, qx, qz, w.bx, w.bz);
    const d3 = cross(w.ax, w.az, w.bx, w.bz, px, pz), d4 = cross(w.ax, w.az, w.bx, w.bz, qx, qz);
    if (d1 * d2 < 0 && d3 * d4 < 0) return true;
  }
  return false;
}
// Écarte l'étiquette (tournée vers la caméra, demi-largeur hw) des murs proches, du côté de son point d'intérêt
function keepOffWalls(o, hw) {
  const sp = o.sp, rx = Math.cos(sp.rotation.y), rz = -Math.sin(sp.rotation.y), M = 0.25;
  for (let pass = 0; pass < 2; pass++) for (const w of segs) {
    if (w.top < sp.position.y - 0.4) continue;
    const ex = w.bx - w.ax, ez = w.bz - w.az, L = Math.hypot(ex, ez); if (L < 1e-3) continue;
    const tx = ex / L, tz = ez / L;
    let nx = -tz, nz = tx;
    if ((o.x - w.ax) * nx + (o.z - w.az) * nz < 0) { nx = -nx; nz = -nz; }   // normale tournée vers le point d'intérêt
    const cx = sp.position.x, cz = sp.position.z;
    // L'étiquette chevauche-t-elle le mur dans sa longueur ?
    const u = (cx - w.ax) * tx + (cz - w.az) * tz, span = Math.abs(rx * tx + rz * tz) * hw;
    if (u < -span - M || u > L + span + M) continue;
    const dn = (cx - w.ax) * nx + (cz - w.az) * nz, reach = Math.abs(rx * nx + rz * nz) * hw + M;
    if (dn < reach && dn > -reach - 1) { sp.position.x += nx * (reach - dn); sp.position.z += nz * (reach - dn); }
  }
}

// facing (angle) : orientation de départ de l'étiquette
export function addPOI({ x, y, z, r = 2.5, label, labelPos, open, size = 2.1, facing }) {
  // Toutes les étiquettes flottent et se tournent vers la caméra, comme celle de la planche
  const sp = makeLabel(label);
  if (facing != null) sp.rotation.y = facing;
  const base = labelPos || [x, y + 2.8, z];
  sp.position.set(...base);
  pois.push({ x, y, z, r, label, open, sp, base, size, s: 0, v: 0 });
}

export function nearestPOI(p) {
  let best = null, bd = Infinity;
  for (const o of pois) {
    const d = Math.hypot(p.x - o.x, p.z - o.z);
    if (d < o.r && Math.abs(p.y - o.y) < 3 && d < bd) { best = o; bd = d; }
  }
  return best;
}

// Les étiquettes surgissent avec un petit rebond quand on s'approche, et se replient quand on s'éloigne
export function popSpring(o, show, dt) {
  if (show) { o.v += (1 - o.s) * 180 * dt - o.v * 14 * dt; o.s = Math.max(0, o.s + o.v * dt); }
  else { o.v = 0; o.s = Math.max(0, o.s - dt * 7); }   // repli rapide (~0,15 s)
  return o.s;
}
// Une seule étiquette à la fois : celle qu'on peut ouvrir, sinon la plus proche en vue.
// rivalD / rivalShown : l'étiquette de la planche, qui concourt aussi. La nouvelle attend que l'ancienne soit repliée.
export function updateLabels(t, dt, p, active, enabled = true, rivalD = Infinity, rivalShown = false) {
  let win = null, wd = Infinity;
  if (enabled) for (const o of pois) {
    const d = Math.hypot(p.x - o.x, p.z - o.z);
    if (d >= o.r + 3 || Math.abs(p.y - o.y) >= 4 || !inSight(o.sp) || wallBetween(p.x, p.z, p.y, o.x, o.z)) continue;
    if (o === active) { win = o; wd = d; break; }
    if (d < wd) { win = o; wd = d; }
  }
  if (win && wd >= rivalD && win !== active) { win = null; wd = Infinity; }
  const busy = rivalShown || pois.some(o => o !== win && o.s > 0);
  for (const o of pois) {
    const k = popSpring(o, o === win && !busy, dt);   // une seule taille : affichée ou repliée, jamais « à moitié »
    o.sp.visible = k > 0.01;
    if (!o.sp.visible) continue;
    o.sp.position.set(o.base[0], o.base[1] + Math.sin(t * 2 + o.x) * 0.08, o.base[2]); faceCamera(o.sp, dt, t);
    o.sp.scale.setScalar(o.size * k);
    keepOffWalls(o, o.size * k * 0.55);
  }
  return { d: wd, shown: pois.some(o => o.s > 0) };
}

// ---------- Carte d'info en verre ----------
const cardEl = document.getElementById('card');
const cardTitle = document.getElementById('cardTitle'), cardBody = document.getElementById('cardBody');
let lastFocus = null;
export const isCardOpen = () => !cardEl.hidden;
export function openCard({ title, html }) {
  cardTitle.textContent = title; cardBody.innerHTML = html;
  lastFocus = document.activeElement;
  cardEl.hidden = false;
  document.getElementById('cardClose').focus();
}
export function closeCard() {
  cardEl.hidden = true;
  if (lastFocus && lastFocus.focus) lastFocus.blur();
}
document.getElementById('cardClose').addEventListener('click', closeCard);
cardEl.addEventListener('click', e => { if (e.target === cardEl) closeCard(); });

// Boutons « Copy » dans les cartes et la version texte
document.addEventListener('click', e => {
  const b = e.target.closest('[data-copy]');
  if (!b) return;
  const done = () => { b.textContent = 'Copied'; setTimeout(() => { b.textContent = 'Copy'; }, 1500); };
  const fallback = () => {
    const v = b.parentElement.querySelector('.v');
    if (v) { const r = document.createRange(); r.selectNodeContents(v); const s = getSelection(); s.removeAllRanges(); s.addRange(r); }
    b.textContent = 'Press Ctrl+C';
  };
  try { navigator.clipboard.writeText(b.dataset.copy).then(done, fallback); } catch (err) { fallback(); }
});
