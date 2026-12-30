// Contenu du portfolio placé dans le monde : accueil, projets, expérience, distinctions
import { THREE, C, FLOOR, LAKE, H, HX, HW, RZ, EDU, addCol, animators } from '../core.js';
import { scene } from '../scene.js';
import { whiteGloss, canvasTex, rbox } from '../materials.js';
import { DESK_X, DESK_Z } from './interior.js';
import { CV } from '../data/cv.js';
import { cards } from '../cards.js';
import { addPOI } from '../interact.js';

// ---------- Accueil : grand panneau de verre face au point de départ ----------
const heroTex = canvasTex(1024, 512, g => {
  g.clearRect(0, 0, 1024, 512);
  const gr = g.createLinearGradient(0, 0, 0, 512);
  gr.addColorStop(0, 'rgba(255,255,255,.92)'); gr.addColorStop(0.5, 'rgba(225,246,255,.82)'); gr.addColorStop(0.52, 'rgba(195,236,255,.8)'); gr.addColorStop(1, 'rgba(235,250,255,.9)');
  g.fillStyle = gr; g.fillRect(0, 0, 1024, 512);
  g.textAlign = 'center';
  const tg = g.createLinearGradient(0, 120, 0, 230); tg.addColorStop(0, '#2ec5ff'); tg.addColorStop(1, '#0058d0');
  g.fillStyle = tg; g.font = '112px "Varela Round", "Segoe UI", sans-serif'; g.fillText(CV.name, 512, 210);
  g.fillStyle = '#053a70'; g.font = '44px "Istok Web", "Segoe UI", sans-serif'; g.fillText(CV.tagline, 512, 290);
  g.fillStyle = '#2a6fb0'; g.font = '34px "Istok Web", "Segoe UI", sans-serif'; g.fillText(CV.location, 512, 350);
  g.fillStyle = '#18a83a'; g.font = '32px "Varela Round", "Segoe UI", sans-serif'; g.fillText('Walk up to a glowing label and press F to open it', 512, 440);
});
const hero = new THREE.Group(); hero.position.set(0, FLOOR, 3); scene.add(hero);
const heroFrame = new THREE.Mesh(rbox(6.4, 3.4, 0.12, 0.12), whiteGloss); heroFrame.position.set(0, 3.2, -0.14); heroFrame.castShadow = true; hero.add(heroFrame);
const heroPane = new THREE.Mesh(new THREE.PlaneGeometry(6.1, 3.05), new THREE.MeshBasicMaterial({ map: heroTex, transparent: true }));
heroPane.position.set(0, 3.2, 0); hero.add(heroPane);
[-2.6, 2.6].forEach(x => {
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 1.5, 12), whiteGloss); post.position.set(x, 0.75, -0.14); hero.add(post);
  addCol(x, 3, 0.3, FLOOR + 5);
});
addPOI({ x: 0, y: FLOOR, z: 5, r: 3.6, label: 'About & Contact', labelPos: [0, FLOOR + 5.4, 3], open: cards.contact });

// ---------- Panneaux à logo ----------
const loader = new THREE.TextureLoader();
export function logoBoard(file, aspect, w, x, y, z, rotY, { postsTo = null, back = false } = {}) {
  const h = w / aspect;
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = rotY; scene.add(g);
  const frame = new THREE.Mesh(rbox(w + 0.25, h + 0.25, 0.1, 0.1), whiteGloss); frame.position.z = -0.12; frame.castShadow = true; g.add(frame);
  const tex = loader.load(`assets/logos/${file}`); tex.encoding = THREE.sRGBEncoding; tex.anisotropy = 4;
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true });
  g.add(new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat));
  if (back) { const b = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); b.position.z = -0.24; b.rotation.y = Math.PI; g.add(b); }
  if (postsTo != null) {
    const ph = y - h / 2 - postsTo;
    [-1, 1].forEach(sx => { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, ph, 10), whiteGloss); p.position.set(sx * w * 0.38, -h / 2 - ph / 2, -0.12); g.add(p); });
  }
  return g;
}

// ---------- Projets : un PC rétro par projet dans le couloir ----------
DESK_X.forEach((x, i) => addPOI({ x, y: FLOOR, z: DESK_Z - 1.6, r: 2.1, label: CV.projects[i].short, labelPos: [x - 0.15, FLOOR + 2.45, DESK_Z - 0.75], facing: Math.PI, open: () => cards.project(i) }));

// ---------- Couloir de la salle des écoles : trophées ICPC (argent) et IQM QEC Challenge (or) ----------
// Contre le mur du fond (vu de profil), de part et d'autre de l'anneau du drone
function trophy(x, z, color, label, open) {
  // Peu métallique (l'intérieur se reflète mal) mais brillant et légèrement lumineux : l'argent et l'or se lisent bien
  const metal = new THREE.MeshPhysicalMaterial({ color: C(color), metalness: 0.45, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05, emissive: C(color), emissiveIntensity: 0.22, envMapIntensity: 1.4 });
  const y = FLOOR + 0.1;
  const p = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 0.9, 28), whiteGloss); p.position.set(x, y + 0.45, z); p.castShadow = true; scene.add(p);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.06, 28), new THREE.MeshBasicMaterial({ color: C(0x22b8ff) })); band.position.set(x, y + 0.8, z); scene.add(band);
  const cup = new THREE.Mesh(new THREE.LatheGeometry([
    new THREE.Vector2(0.001, 0), new THREE.Vector2(0.28, 0), new THREE.Vector2(0.08, 0.12), new THREE.Vector2(0.06, 0.4),
    new THREE.Vector2(0.18, 0.5), new THREE.Vector2(0.34, 0.75), new THREE.Vector2(0.38, 1.05), new THREE.Vector2(0.34, 1.07)
  ], 32), metal);
  cup.position.set(x, y + 0.9, z); cup.castShadow = true; scene.add(cup);
  [-1, 1].forEach(s => { const h = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.035, 8, 20), metal); h.position.set(x, y + 1.65, z + s * 0.4); scene.add(h); });
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.12), metal); star.position.set(x, y + 2.12, z); scene.add(star);
  animators.push(t => { star.rotation.y = t * 1.5; });
  addCol(x, z, 0.6, y + 2.2);
  addPOI({ x: x + 1.4, y: FLOOR, z, r: 1.9, label, labelPos: [x, FLOOR + 3.0, z], size: 1.5, facing: Math.PI / 2, open });
}
trophy(HX - HW + 0.8, RZ + 2.6, 0xe8f0f8, 'ICPC · Silver', cards.icpc);
trophy(HX - HW + 0.8, EDU.z0 - 2.6, 0xffcc33, 'IQM QEC · 1st place', cards.iqm);
