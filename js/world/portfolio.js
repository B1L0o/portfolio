// Contenu du portfolio placé dans le monde : accueil, projets, expérience, distinctions
import { THREE, C, FLOOR, LAKE, H, HX, HW, RZ, EDU, addCol, animators } from '../core.js';
import { scene } from '../scene.js';
import { whiteGloss, canvasTex, rbox } from '../materials.js';
import { DESK_P, DESK_X, DESK_Z } from './interior.js';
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
DESK_X.forEach((x, i) => addPOI({ x, y: FLOOR, z: DESK_Z - 1.6, r: 2.1, label: CV.projects[DESK_P[i]].short, labelPos: [x - 0.15, FLOOR + 2.45, DESK_Z - 0.75], facing: Math.PI, open: () => cards.project(DESK_P[i]) }));

// ---------- Couloir de la salle des écoles : trophées ICPC (argent) et IQM QEC Challenge (or) ----------
// Contre le mur du fond (vu de profil), de part et d'autre de l'anneau du drone
function trophy(x, z, color, label, plate, open) {
  const metal = new THREE.MeshPhysicalMaterial({ color: C(color), metalness: 0.45, roughness: 0.1, clearcoat: 1, clearcoatRoughness: 0.04, emissive: C(color), emissiveIntensity: 0.22, envMapIntensity: 1.5 });
  const g = new THREE.Group(); g.position.set(x, FLOOR + 0.1, z); scene.add(g);
  // Socle arrondi blanc, liseré lumineux et plaque gravée tournée vers le couloir (+x)
  const base = new THREE.Mesh(rbox(0.7, 0.62, 0.7, 0.1), whiteGloss); base.position.y = 0.31; base.castShadow = true; g.add(base);
  const led = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.035, 0.72), new THREE.MeshBasicMaterial({ color: C(0x22b8ff) })); led.position.y = 0.56; g.add(led);
  const tex = canvasTex(256, 96, c => {
    const gr = c.createLinearGradient(0, 0, 0, 96); gr.addColorStop(0, '#fdfdfd'); gr.addColorStop(1, '#dfe8ee'); c.fillStyle = gr; c.fillRect(0, 0, 256, 96);
    c.strokeStyle = '#' + color.toString(16).padStart(6, '0'); c.lineWidth = 6; c.strokeRect(4, 4, 248, 88);
    c.fillStyle = '#053a70'; c.textAlign = 'center'; c.font = '30px "Varela Round", sans-serif'; c.fillText(plate[0], 128, 44); c.font = '20px "Istok Web", sans-serif'; c.fillText(plate[1], 128, 74);
  });
  const pl = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.19), new THREE.MeshBasicMaterial({ map: tex })); pl.rotation.y = Math.PI / 2; pl.position.set(0.356, 0.3, 0); g.add(pl);
  // Coupe : pied, tige avec nœud, vasque évasée à rebord
  const prof = [[0.001, 0], [0.2, 0], [0.2, 0.04], [0.09, 0.07], [0.045, 0.12], [0.04, 0.28], [0.075, 0.31], [0.04, 0.34], [0.05, 0.38], [0.16, 0.45], [0.25, 0.6], [0.28, 0.76], [0.3, 0.8], [0.27, 0.81], [0.25, 0.78]];
  const cup = new THREE.Mesh(new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 48), metal); cup.position.y = 0.62; cup.castShadow = true; g.add(cup);
  // Anses courbes de chaque côté
  [-1, 1].forEach(s => {
    const c = new THREE.CatmullRomCurve3([[0, 1.36, 0.27], [0, 1.4, 0.4], [0, 1.25, 0.44], [0, 1.12, 0.34], [0, 1.1, 0.2]].map(([a, b, d]) => new THREE.Vector3(a, b, s * d)));
    const h = new THREE.Mesh(new THREE.TubeGeometry(c, 24, 0.022, 8), metal); g.add(h);
  });
  // Étoile qui tourne au-dessus et halo lumineux à la base de la coupe
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.075), metal); star.position.y = 1.58; g.add(star);
  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.018, 8, 40), new THREE.MeshBasicMaterial({ color: C(color), transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
  halo.rotation.x = Math.PI / 2; halo.position.y = 0.66; g.add(halo);
  animators.push(t => { star.rotation.y = t * 1.5; star.position.y = 1.58 + Math.sin(t * 2) * 0.03; halo.scale.setScalar(1 + Math.sin(t * 2.5) * 0.08); });
  addCol(x, z, 0.5, FLOOR + 1.8);
  addPOI({ x: x + 1.4, y: FLOOR, z, r: 1.9, label, labelPos: [x, FLOOR + 2.4, z], size: 1.4, facing: Math.PI / 2, open });
}
trophy(HX - HW + 0.8, RZ + 2.6, 0xe8f0f8, 'ICPC · Silver', ['ICPC 2024', 'Silver Medal'], cards.icpc);
trophy(HX - HW + 0.8, EDU.z0 - 2.6, 0xffcc33, 'IQM QEC · 1st place', ['IQM QEC', '1st place · 2026'], cards.iqm);
