// Drone FPV : posé près de la guitare, vol à la première personne avec filtre analogique et parcours d'anneaux
import { THREE, C, clamp, damp, wrap, FLOOR, ROOF, R, CH, CZ, CX0, CX1, RX1, RZ, RH, OPEN, H, LIMIT, G, PC, LAKE, ROOMS, LINTELS, addCol, segs, platforms, colliders } from './core.js';
import { scene, camera, renderer } from './scene.js';
import { whiteGloss, rbox } from './materials.js';
import { keys, input } from './input.js';
import { tone, bloop } from './audio.js';
import { howTo, countdown } from './intro.js';
import { bubbleBurst } from './bubbles.js';
import { setPointScale } from './particles.js';
import { addPOI } from './interact.js';
import { TOWER, TOWER_BOXES } from './world/aloha.js';
import { ROOF_HOLE } from './world/pavilion.js';

// ---------- Modèle ----------
export function makeQuad() {
  const q = new THREE.Group();
  const dark = new THREE.MeshPhysicalMaterial({ color: C(0x1d2c3c), roughness: 0.1, clearcoat: 1 });
  q.add(new THREE.Mesh(rbox(0.34, 0.12, 0.46, 0.05), whiteGloss));
  [0.785, -0.785].forEach(a => { const arm = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, 0.95), dark); arm.rotation.y = a; q.add(arm); });
  const rotorMat = new THREE.MeshBasicMaterial({ color: C(0x8fe6ff), transparent: true, opacity: 0.45, side: THREE.DoubleSide });
  q.userData.rotors = [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([sx, sz]) => {
    const r = new THREE.Mesh(new THREE.CircleGeometry(0.17, 16), rotorMat); r.rotation.x = -Math.PI / 2; r.position.set(sx * 0.33, 0.06, sz * 0.33); q.add(r); return r;
  });
  const cam = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 0.08), dark); cam.position.set(0, 0.02, 0.25); cam.rotation.x = -0.3; q.add(cam);
  const led = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshBasicMaterial({ color: C(0x6dff7a) })); led.scale.setScalar(0.03); led.position.set(0, 0.08, -0.2); q.add(led);
  return q;
}

// Posé sur un socle à gauche du point d'arrivée, un peu en retrait pour ne pas déclencher l'invite tout de suite
const DX = -4.6, DZ = 8.6;
export const DRONE_SPOT = { x: DX, z: DZ };
const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.85, 24), whiteGloss); stand.position.set(DX, FLOOR + 0.52, DZ); scene.add(stand);
const parked = makeQuad(); parked.scale.setScalar(1.3); parked.position.set(DX, FLOOR + 1.05, DZ); scene.add(parked);
addCol(DX, DZ, 0.5, FLOOR + 1.3);
addPOI({ x: DX, y: FLOOR, z: DZ + 1.3, r: 1.4, label: 'FPV drone · fly', labelPos: [DX, FLOOR + 2.1, DZ + 0.2], facing: 0, size: 1.7, open: () => { howTo('drone', () => { enterDrone(); countdown({ live: isFlying }); }); return null; } });

// ---------- Parcours d'anneaux ----------
const gh = (x, z, h) => [x, Math.max(H(x, z), 0) + h, z];
const tr = [Math.cos(TOWER.face), -Math.sin(TOWER.face)];
// Les 12 anneaux d'origine (le 4e au-dessus de l'ancienne tour de plateformes, à l'ouest)
const BASE = [
  [0, ROOF + 5, -6], gh(-24, -30, 12), gh(-50, 10, 9), [PC.x, Math.max(H(PC.x, PC.z), 0) + 1.6 + 6 * 1.6 + 4, PC.z],
  gh(-30, 70, 7), [G.x, FLOOR + 6, G.z], gh(35, 60, 8), gh(70, 15, 6),
  gh(LAKE.x - 15, LAKE.z + 12, 4), [TOWER.x + tr[0] * 10, TOWER.y + 22, TOWER.z + tr[1] * 10], gh(55, -20, 12), [15, ROOF + 8, -10]
].map(p => new THREE.Vector3(...p));
// Un anneau intermédiaire entre chaque paire : parcours plus long et anneaux régulièrement espacés.
// Il reste au-dessus du relief et des obstacles, et s'écarte des plateformes du parkour.
function clearSpot(p) {
  p.y = Math.max(p.y, Math.max(H(p.x, p.z), 0) + 5);
  for (const c of colliders) if (Math.hypot(p.x - c.x, p.z - c.z) < c.r + 3.5 && p.y < c.top + 3.5) p.y = c.top + 3.5;
  for (let k = 0; k < 40 && platforms.some(q => Math.hypot(p.x - q.x, p.z - q.z) < q.r + 3.4 && Math.abs(p.y - q.top) < 3.4); k++) p.y += 1.5;
  return p;
}
const OUT = BASE.flatMap((p, i) => i ? [clearSpot(BASE[i - 1].clone().lerp(p, 0.5)), p] : [p]);
// Suite à l'intérieur : on plonge par le puits de lumière du pavillon, puis on passe par chaque salle par les portes,
// jusqu'au court de tennis. Anneaux plus petits (s = échelle) pour passer les portes sans toucher les murs.
const IN = [
  [1.5, ROOF + 3, -3.1, 0.9], [1.5, FLOOR + 3.5, -3.1, 0.9],        // puits de lumière, puis sous le toit
  [-22, FLOOR + 2.1, 0, 0.5], [-38, FLOOR + 2.1, 0, 0.5],             // porte du couloir, couloir des projets
  [-50, FLOOR + 2.5, 0, 0.5], [-52.5, FLOOR + 2.1, 16, 0.5],          // salon, couloir nord
  [-52.5, FLOOR + 2.0, 30, 0.5],                                       // salle des écoles
  [-52.5, FLOOR + 2.5, -4, 0.5], [-74, FLOOR + 2.1, 0, 0.5],          // retour au salon, couloir ouest
  [-90, FLOOR + 2.1, 0, 0.5],                                          // salle des expériences
  [-56, FLOOR + 2.5, 2, 0.5], [-52.5, FLOOR + 2.1, -16, 0.5],         // salon, couloir sud
  [-53, FLOOR + 2.2, -31, 0.5], [-59.7, FLOOR + 2.0, -40, 0.5],       // magasin, porte du tennis
  [-52.5, FLOOR + 1.6, -58, 0.5]                                       // arrivée sur le court
];
const COURSE = [...OUT, ...IN.map(([x, y, z]) => new THREE.Vector3(x, y, z))];
const SCALE = [...OUT.map(() => 1), ...IN.map(q => q[3])];
const RING_R = 2.8;
const ringGeo = new THREE.TorusGeometry(RING_R, 0.3, 12, 48), haloGeo = new THREE.TorusGeometry(RING_R, 0.75, 10, 48);
const ringNext = new THREE.MeshBasicMaterial({ color: 0xc8ff00, fog: false });
const ringTodo = new THREE.MeshBasicMaterial({ color: 0xff2fd0, fog: false, transparent: true, opacity: 0.8 });
const haloMat = new THREE.MeshBasicMaterial({ color: 0xc8ff00, fog: false, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false });
const Z = new THREE.Vector3(0, 0, 1);
const rings = COURSE.map((p, i) => {
  const n = (i < COURSE.length - 1 ? COURSE[i + 1].clone().sub(p) : p.clone().sub(COURSE[i - 1])).normalize();
  const m = new THREE.Mesh(ringGeo, ringTodo); m.position.copy(p); m.quaternion.setFromUnitVectors(Z, n); m.visible = false; scene.add(m);
  return { m, p, n, s: SCALE[i] };
});
const halo = new THREE.Mesh(haloGeo, haloMat); halo.visible = false; scene.add(halo);

// Flèche 3D verte (la même que pour l'avion et le tennis), devant la caméra : elle pointe vers le prochain anneau
const arrow = new THREE.Group(); arrow.visible = false; scene.add(arrow);
{
  const sh = new THREE.Shape([[0, 0.55], [0.42, 0.08], [0.17, 0.08], [0.17, -0.45], [-0.17, -0.45], [-0.17, 0.08], [-0.42, 0.08]].map(([x, y]) => new THREE.Vector2(x, y)));
  const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.04, bevelSegments: 4 });
  geo.rotateX(Math.PI / 2); geo.translate(0, 0.05, 0);   // à plat, pointe vers +z local (lookAt l'oriente vers l'anneau)
  const m = new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({ color: C(0x3ee81a), roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.03, emissive: C(0x2bd61a), emissiveIntensity: 0.35, fog: false }));
  m.renderOrder = 999; m.frustumCulled = false; arrow.add(m); arrow.scale.setScalar(0.9);
}
const camUp = new THREE.Vector3();
const arrowOffset = new THREE.Vector3(0, 2.3, -2.6);   // en haut de l’écran

// ---------- Filtre analogique (rendu dans une texture puis passe plein écran) ----------
const rt = new THREE.WebGLRenderTarget(1, 1); rt.texture.encoding = THREE.sRGBEncoding;
const fx = new THREE.ShaderMaterial({
  uniforms: { tDiffuse: { value: rt.texture }, time: { value: 0 }, noise: { value: 0 }, crash: { value: 0 }, res: { value: new THREE.Vector2(1, 1) } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float time; uniform float noise; uniform float crash; uniform vec2 res; varying vec2 vUv;
    float rand(vec2 c){ return fract(sin(dot(c, vec2(12.9898, 78.233))) * 43758.5453); }
    void main(){
      vec2 c = vUv - .5; float r2 = dot(c, c);
      vec2 uv = .5 + c * (1. + .14 * r2);                                   // objectif grand angle
      float line = floor(uv.y * res.y / 3.);
      float jitter = (rand(vec2(line, floor(time * 30.))) - .5) * (.003 + noise * .02);
      float roll = step(.988, fract(uv.y * .9 + time * .3));                // ligne parasite qui défile
      uv.x += jitter + roll * .015;
      float ca = .003 + .006 * r2 + noise * .004;                           // aberration chromatique
      vec3 col = vec3(texture2D(tDiffuse, uv + vec2(ca, 0.)).r, texture2D(tDiffuse, uv).g, texture2D(tDiffuse, uv - vec2(ca, 0.)).b);
      vec3 smear = (texture2D(tDiffuse, uv + vec2(.003, 0.)).rgb + texture2D(tDiffuse, uv - vec2(.003, 0.)).rgb) * .5;
      col = mix(col, smear, .35);                                           // bande passante limitée
      float l = dot(col, vec3(.299, .587, .114));
      col = mix(vec3(l), col, .72) * vec3(1.03, 1., .93);                   // couleurs délavées, légèrement chaudes
      col = mix(col, vec3(rand(uv * res + time * 61.)), .07 + noise * .55); // grain et neige selon la portée
      col *= .9 + .1 * sin(uv.y * res.y * 1.6);                             // lignes de balayage
      col *= smoothstep(.9, .25, length(c));                                // vignette
      col *= 1. - roll * .35;
      if (uv.x < 0. || uv.x > 1. || uv.y < 0. || uv.y > 1.) col = vec3(0.);
      // Crash : image perdue, neige et bandes qui défilent
      float snow = rand(floor(vUv * res / 2.) + floor(time * 40.) * 7.13);
      col = mix(col, vec3(snow) * (.75 + .25 * sin(vUv.y * 30. + time * 50.)), crash);
      gl_FragColor = vec4(col, 1.);
    }`,
  depthTest: false, depthWrite: false
});
const fxScene = new THREE.Scene(), fxCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), fx); quad.frustumCulled = false; fxScene.add(quad);
const bufSize = new THREE.Vector2();

// ---------- État du vol ----------
const D = { pos: new THREE.Vector3(), prev: new THREE.Vector3(), vel: new THREE.Vector3(), q: new THREE.Quaternion(), rate: new THREE.Vector3(), thr: 1, yaw: 0, tp: 0, tr: 0, mode: 'easy', fx: false, arrow: true, flying: false, crashT: 0, doneT: 0, next: 0, time: 0, done: false, best: null, msgT: 0, noise: 0 };
const SPAWN = new THREE.Vector3(0, ROOF + 6, 12);
const $ = id => document.getElementById(id);
export const isFlying = () => D.flying;
export const droneState = D;

function msg(text, dur = 1.6) { $('osdMsg').textContent = text; D.msgT = dur; }
// Crash : écran brouillé un instant, puis la course reprend du début
function crash() {
  if (D.crashT > 0 || D.done) return;
  D.crashT = 1.3; msg('SIGNAL LOST', 1.3); bloop(500, 90, 0.12, 0.5);
}
function resetRings() {
  D.next = 0; D.time = 0; D.done = false; D.doneT = 0;
  rings.forEach((r, i) => { r.m.visible = true; r.m.material = i === 0 ? ringNext : ringTodo; r.m.scale.setScalar(r.s); });
  halo.visible = true; arrow.visible = D.arrow;
}

// Boutons de vol : mode acro / simple et filtre analogique (aussi M et V au clavier)
const KEYS_TXT = {
  acro: 'ACRO · W/S throttle · A/D yaw · ↑/↓ pitch · ←/→ roll · R reset · M mode · V filter · F land',
  easy: 'EASY · W/S up/down · A/D turn · ↑/↓ forward · ←/→ strafe · R reset · M mode · V filter · F land'
};
function syncUI() {
  $('droneMode').textContent = D.mode === 'acro' ? 'Mode · Acro' : 'Mode · Easy';
  $('droneMode').setAttribute('aria-pressed', D.mode === 'acro');
  $('droneFx').textContent = D.fx ? 'Analog filter · On' : 'Analog filter · Off';
  $('droneFx').setAttribute('aria-pressed', D.fx);
  $('droneArrow').textContent = `Arrow · ${D.arrow ? 'On' : 'Off'}`; $('droneArrow').setAttribute('aria-pressed', D.arrow);
  $('osdKeys').textContent = KEYS_TXT[D.mode];
}
function toggleMode() {
  D.mode = D.mode === 'acro' ? 'easy' : 'acro';
  D.rate.set(0, 0, 0); D.thr = 1; D.tp = D.tr = 0;
  if (D.mode === 'acro') camera.rotation.order = 'XYZ';
  msg(D.mode === 'acro' ? 'ACRO MODE' : 'EASY MODE'); syncUI();
}
// Flèche vers le prochain anneau : bouton « Arrow », choix mémorisé
try { D.arrow = localStorage.getItem('droneArrow') !== '0'; } catch (e) { /* stockage indisponible */ }
function toggleArrow() {
  D.arrow = !D.arrow; arrow.visible = D.arrow && D.flying && !D.done; syncUI();
  try { localStorage.setItem('droneArrow', D.arrow ? '1' : '0'); } catch (e) { /* stockage indisponible */ }
}
function toggleFx() { D.fx = !D.fx; syncUI(); try { localStorage.setItem('droneFx', D.fx ? 'analog' : 'digital'); } catch (e) { /* stockage indisponible */ } }
$('droneMode').addEventListener('click', e => { toggleMode(); e.currentTarget.blur(); });
$('droneFx').addEventListener('click', e => { toggleFx(); e.currentTarget.blur(); });
$('droneArrow').addEventListener('click', e => { toggleArrow(); e.currentTarget.blur(); });
addEventListener('keydown', e => {
  if (!D.flying || e.repeat) return;
  if (e.code === 'KeyM') toggleMode();
  if (e.code === 'KeyV') toggleFx();
});

export function enterDrone() {
  D.flying = true; resetRings(); respawn(); parked.visible = false;
  try { D.fx = localStorage.getItem('droneFx') === 'analog'; } catch (e) { D.fx = false; }   // choix de la fenêtre de départ (numérique par défaut)
  camera.fov = 115; camera.updateProjectionMatrix(); setPointScale();
  $('osd').hidden = false; $('droneUI').hidden = false; document.body.classList.add('fpv'); syncUI();
  msg('ARMED'); bloop(200, 900, 0.08, 0.4);
}
export function exitDrone(fov) {
  D.flying = false; parked.visible = true;
  rings.forEach(r => { r.m.visible = false; });
  halo.visible = arrow.visible = false;
  camera.fov = fov; camera.updateProjectionMatrix(); setPointScale();
  $('osd').hidden = true; $('droneUI').hidden = true; document.body.classList.remove('fpv');
  bloop(700, 200, 0.06, 0.3);
}

const fmt = s => `${String(Math.floor(s / 60)).padStart(2, '0')}:${(s % 60).toFixed(1).padStart(4, '0')}`;
const rel = new THREE.Vector3(), relPrev = new THREE.Vector3();

// Replace le drone à plat au dernier anneau passé (ou au départ), tourné vers le prochain
function respawn() {
  const from = D.next > 0 ? rings[D.next - 1].p : SPAWN;
  const to = rings[Math.min(D.next, rings.length - 1)].p;
  D.pos.copy(from); D.prev.copy(from); D.vel.set(0, 0, 0); D.rate.set(0, 0, 0);
  D.q.setFromAxisAngle(UP, D.next > 0 ? Math.atan2(-(to.x - from.x), -(to.z - from.z)) : 0);
}

// Mode acro : les commandes donnent des vitesses de rotation (pas d'auto-stabilisation),
// la poussée suit l'axe vertical du drone, la gravité fait le reste
const UP = new THREE.Vector3(0, 1, 0), RATES = new THREE.Vector3(3.6, 2.6, 4.2);   // tangage, lacet, roulis (rad/s)
const UPTILT = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), THREE.MathUtils.degToRad(40));   // caméra relevée de 40°
const dq = new THREE.Quaternion(), w = new THREE.Vector3(), thrust = new THREE.Vector3(), fwd = new THREE.Vector3(), level = new THREE.Quaternion();
const GRAV = 9.8;
// ---------- Collisions avec la maison et l'Aloha Tower ----------
const DR = 0.45;   // rayon du drone
function inPoly(x, z, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i], [xj, zj] = poly[j];
    if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}
// Repousse le drone le long de la normale et annule la vitesse qui rentre dans l'obstacle (petit rebond)
function bump(nx, ny, nz, pen) {
  D.pos.x += nx * pen; D.pos.y += ny * pen; D.pos.z += nz * pen;
  const vn = D.vel.x * nx + D.vel.y * ny + D.vel.z * nz;
  if (vn >= 0) return;
  if (vn < -10) { crash(); bubbleBurst(D.pos.x, D.pos.y, D.pos.z, 12, 3, 1, 0.16, 0.9); }
  D.vel.x -= 1.3 * vn * nx; D.vel.y -= 1.3 * vn * ny; D.vel.z -= 1.3 * vn * nz;
  D.vel.multiplyScalar(0.8);
}
// Dalle horizontale (toit) : on ressort du côté d'où l'on vient
function slab(y0, y1) {
  const p = D.pos;
  const crossed = (D.prev.y - y0) * (p.y - y0) < 0 || (D.prev.y - y1) * (p.y - y1) < 0;
  if (!(p.y + DR > y0 && p.y - DR < y1) && !crossed) return;
  if (D.prev.y >= (y0 + y1) / 2) bump(0, 1, 0, y1 + DR - p.y); else bump(0, -1, 0, p.y - (y0 - DR));
}
function collide() {
  const p = D.pos;
  // Murs de verre du pavillon (on passe par la porte et l'entrée du couloir)
  const r = Math.hypot(p.x, p.z), r0 = Math.hypot(D.prev.x, D.prev.z);
  if (p.y > FLOOR - 0.5 && p.y < ROOF + 1.2 && r > 1e-3 && (Math.abs(r - R) < DR || (r0 - R) * (r - R) < 0)) {
    const ang = Math.atan2(p.x, p.z);
    const open = OPEN.some(o => Math.abs(wrap(ang - o.a)) < o.h - DR / R && p.y < (o.a === 0 ? ROOF - DR : FLOOR + CH - DR));
    if (!open) { if (r0 < R) bump(-p.x / r, 0, -p.z / r, r - (R - DR)); else bump(p.x / r, 0, p.z / r, R + DR - r); }
  }
  // Toit du pavillon, sauf dans le puits de lumière
  if (Math.hypot(p.x, p.z) < R + 1.4 && !inPoly(p.x, p.z, ROOF_HOLE)) slab(ROOF - 0.05, ROOF + 1.55);
  // Toits du couloir et du salon
  if (p.x < CX0 && p.x > CX1 && Math.abs(p.z) < CZ + 0.3) slab(FLOOR + CH, FLOOR + CH + 0.3);
  if (p.x < CX1 + 0.3 && p.x > RX1 - 0.3 && Math.abs(p.z) < RZ + 0.3) slab(FLOOR + RH, FLOOR + RH + 0.3);
  // Couloirs nord et sud, magasin de musique, salle des écoles : toits, et murs pleins au-dessus des portes
  for (const q of ROOMS) if (p.x > q.x0 - 0.3 && p.x < q.x1 + 0.3 && p.z > q.z0 - 0.3 && p.z < q.z1 + 0.3) slab(FLOOR + q.h, FLOOR + q.h + 0.4);
  for (const l of LINTELS) {
    if (p.y < l.y0 - DR || p.y > l.y1) continue;
    const ax = l.x != null;   // mur perpendiculaire à x (sinon à z)
    if (ax ? p.z < l.z0 || p.z > l.z1 : p.x < l.x0 || p.x > l.x1) continue;
    const s0 = ax ? D.prev.x - l.x : D.prev.z - l.z, s1 = ax ? p.x - l.x : p.z - l.z;
    if (s0 * s1 < 0 || Math.abs(s1) < DR) { const n = s0 < 0 ? -1 : 1; ax ? bump(n, 0, 0, DR - n * s1) : bump(0, 0, n, DR - n * s1); }
  }
  // Murs du couloir, du salon et gros meubles
  for (const sg of segs) {
    if (p.y > sg.top + DR || p.y < FLOOR - 0.5) continue;
    const ex = sg.bx - sg.ax, ez = sg.bz - sg.az, L2 = ex * ex + ez * ez;
    const u = clamp(((p.x - sg.ax) * ex + (p.z - sg.az) * ez) / L2, 0, 1);
    const qx = sg.ax + ex * u, qz = sg.az + ez * u, dx = p.x - qx, dz = p.z - qz, d = Math.hypot(dx, dz);
    const s0 = ex * (D.prev.z - sg.az) - ez * (D.prev.x - sg.ax), s1 = ex * (p.z - sg.az) - ez * (p.x - sg.ax);
    if (s0 * s1 < 0 && u > 0 && u < 1) { p.x = D.prev.x; p.z = D.prev.z; D.vel.x *= -0.3; D.vel.z *= -0.3; continue; }   // traversée d'un mur en une image : on revient
    if (d < DR && d > 1e-4) bump(dx / d, 0, dz / d, DR - d);
  }
  // Aloha Tower : boîtes alignées sur la tour
  const c = Math.cos(TOWER.face), sn = Math.sin(TOWER.face);
  const dx = p.x - TOWER.x, dz = p.z - TOWER.z, lx = dx * c - dz * sn, lz = dx * sn + dz * c, ly = p.y - (TOWER.y - 0.1);
  for (const [hw, y0, y1] of TOWER_BOXES) {
    const ax = hw + DR - Math.abs(lx), az = hw + DR - Math.abs(lz), top = y1 + DR - ly, bot = y0 > 0 ? ly - (y0 - DR) : Infinity;
    if (ax <= 0 || az <= 0 || top <= 0 || bot <= 0) continue;
    const m = Math.min(ax, az, top, bot);
    if (m === top) bump(0, 1, 0, top);
    else if (m === bot) bump(0, -1, 0, bot);
    else {
      const nlx = m === ax ? Math.sign(lx) || 1 : 0, nlz = m === az ? Math.sign(lz) || 1 : 0;
      bump(nlx * c + nlz * sn, 0, -nlx * sn + nlz * c, m);
    }
  }
}

// Mode simple (le premier) : le drone reste à plat, avance et se décale ; l'image penche juste un peu
function flyEasy(dt, t, stickR, stickF, yawIn, thrIn) {
  D.yaw -= yawIn * 2.1 * dt;
  const fx_ = -Math.sin(D.yaw), fz_ = -Math.cos(D.yaw), rx = Math.cos(D.yaw), rz = -Math.sin(D.yaw), MAX = 20, k = damp(2.2, dt);
  D.vel.x += ((fx_ * stickF + rx * stickR) * MAX - D.vel.x) * k;
  D.vel.z += ((fz_ * stickF + rz * stickR) * MAX - D.vel.z) * k;
  D.vel.y += (thrIn * 9 - D.vel.y) * damp(3, dt);
  D.prev.copy(D.pos); D.pos.addScaledVector(D.vel, dt);
  D.pos.x = clamp(D.pos.x, -LIMIT, LIMIT); D.pos.z = clamp(D.pos.z, -LIMIT, LIMIT); D.pos.y = Math.min(D.pos.y, 90);
  const ground = Math.max(H(D.pos.x, D.pos.z), 0);
  if (D.pos.y < ground + 0.6) { D.pos.y = ground + 0.6; if (D.vel.y < 0) D.vel.y = 0; }
  collide();
  D.tp += (stickF * 0.35 - D.tp) * damp(4, dt);
  D.tr += (yawIn * 0.35 + stickR * 0.25 - D.tr) * damp(4, dt);
  D.q.setFromAxisAngle(UP, D.yaw);                         // garde l'orientation pour repasser en acro sans à-coup
  camera.position.copy(D.pos);
  camera.rotation.set(0.12 - D.tp * 0.5 + Math.sin(t * 23) * 0.003, D.yaw, -D.tr * 0.6 + Math.sin(t * 17) * 0.003, 'YXZ');
  return ground;
}

export function updateDrone(dt, t, mv) {
  if (D.crashT > 0) {   // image perdue : on attend, puis retour au départ de la course
    D.crashT -= dt;
    if (D.crashT <= 0) { resetRings(); respawn(); msg('RESTART'); }
    return 0;
  }
  if (D.done) D.doneT += dt;
  // « Mode 2 » : W/S gaz, A/D lacet (manche gauche) ; flèches haut/bas tangage, gauche/droite roulis (manche droit)
  const joy = input.joy;
  const pitchIn = clamp((keys.ArrowUp ? 1 : 0) - (keys.ArrowDown ? 1 : 0) + joy.y, -1, 1);
  const rollIn = clamp((keys.ArrowRight ? 1 : 0) - (keys.ArrowLeft ? 1 : 0) + joy.x, -1, 1);
  const yawIn = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0);
  const thrIn = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0);
  if (input.jump) D.vel.y += 4;   // bouton tactile
  if (input.reset && !D.done) { resetRings(); respawn(); msg('RESTART'); }   // R : la course repart du début
  let ground;
  if (D.mode === 'easy') ground = flyEasy(dt, t, rollIn, pitchIn, yawIn, thrIn);
  else {

  // Vitesses angulaires avec un léger lissage (expo), appliquées dans le repère du drone
  const ex = v => v * (0.35 + 0.65 * v * v);
  D.rate.x += (-ex(pitchIn) * RATES.x - D.rate.x) * damp(14, dt);
  D.rate.y += (-ex(yawIn) * RATES.y - D.rate.y) * damp(14, dt);
  D.rate.z += (-ex(rollIn) * RATES.z - D.rate.z) * damp(14, dt);
  w.copy(D.rate).multiplyScalar(dt);
  const ang = w.length();
  if (ang > 1e-6) { dq.setFromAxisAngle(w.divideScalar(ang), ang); D.q.multiply(dq).normalize(); }

  // Gaz : au neutre on compense juste la gravité si le drone est à plat
  D.thr += ((thrIn > 0 ? 2.5 : thrIn < 0 ? 0.1 : 1.0) - D.thr) * damp(8, dt);
  thrust.copy(UP).applyQuaternion(D.q).multiplyScalar(D.thr * GRAV);
  D.vel.addScaledVector(thrust, dt); D.vel.y -= GRAV * dt;
  D.vel.multiplyScalar(Math.exp(-0.45 * dt));                       // traînée
  D.prev.copy(D.pos);
  D.pos.addScaledVector(D.vel, dt);
  D.pos.x = clamp(D.pos.x, -LIMIT, LIMIT); D.pos.z = clamp(D.pos.z, -LIMIT, LIMIT);
  if (D.pos.y > 90) { D.pos.y = 90; D.vel.y = Math.min(D.vel.y, 0); }

  // Sol : on se pose (ou on s'écrase) puis le drone se remet à plat pour redécoller
  ground = Math.max(H(D.pos.x, D.pos.z), 0);
  if (D.pos.y < ground + 0.3) {
    if (D.vel.y < -11) { crash(); bubbleBurst(D.pos.x, ground + 0.3, D.pos.z, 14, 3, 1.5, 0.18, 1); }
    D.pos.y = ground + 0.3; D.vel.y = Math.max(D.vel.y, 0); D.vel.x *= 0.85; D.vel.z *= 0.85;
    fwd.set(0, 0, -1).applyQuaternion(D.q);
    level.setFromAxisAngle(UP, Math.atan2(-fwd.x, -fwd.z));
    D.q.slerp(level, damp(5, dt));
  }

  collide();

  // Caméra fixée au châssis, relevée comme une vraie caméra FPV, avec un peu de vibration moteur
  camera.position.copy(D.pos);
  camera.quaternion.copy(D.q).multiply(UPTILT);
  camera.rotateZ(Math.sin(t * 23) * 0.002 * D.thr); camera.rotateX(Math.sin(t * 19) * 0.002 * D.thr);
  fwd.set(0, 0, -1).applyQuaternion(D.q);
  D.yaw = Math.atan2(-fwd.x, -fwd.z);
  }

  // Anneaux : on passe le prochain dans n'importe quel sens
  if (!D.done) {
    D.time += dt;
    const r = rings[D.next];
    rel.copy(D.pos).sub(r.p); relPrev.copy(D.prev).sub(r.p);
    const s0 = relPrev.dot(r.n), s1 = rel.dot(r.n);
    if (s0 * s1 <= 0 && s0 !== s1 && rel.addScaledVector(r.n, -s1).length() < RING_R * r.s) {
      r.m.visible = false;
      bubbleBurst(r.p.x, r.p.y, r.p.z, 18, 4, 2, 0.2, 1.2);
      D.next++;
      if (D.next === rings.length) {
        D.done = true; D.best = D.best == null ? D.time : Math.min(D.best, D.time);
        tone([784, 988, 1175, 1568, 1976], 'sine', 0.1, 1.0);
        msg(`COURSE COMPLETE · ${fmt(D.time)}`, 4);
      } else {
        tone([1175, 1568], 'sine', 0.06, 0.4, 0.1);
        rings[D.next].m.material = ringNext;
      }
    }
    if (!D.done) {
      const r = rings[D.next], k = 1 + Math.sin(t * 6) * 0.06;
      r.m.scale.setScalar(k * r.s);
      halo.position.copy(r.p); halo.quaternion.copy(r.m.quaternion); halo.scale.setScalar(k * r.s * (1.05 + Math.sin(t * 6) * 0.05));
      arrow.position.copy(arrowOffset).applyQuaternion(camera.quaternion).add(camera.position);
      arrow.up.copy(camUp.set(0, 1, 0).applyQuaternion(camera.quaternion));   // le chevron reste face à la caméra
      arrow.lookAt(r.p);
    }
  }
  if (D.done) halo.visible = arrow.visible = false;
  else if (!D.arrow) arrow.visible = false;

  // Portée : le signal se dégrade loin de la maison
  D.noise = clamp((Math.hypot(D.pos.x, D.pos.z) - 70) / 110, 0, 0.75) + (D.pos.y - ground < 1.2 ? 0.1 : 0);

  // OSD
  const spd = Math.hypot(D.vel.x, D.vel.y, D.vel.z) * 3.6;
  $('osdTime').textContent = fmt(D.time) + (D.best != null ? `  BEST ${fmt(D.best)}` : '');
  $('osdRings').textContent = `RINGS ${D.next}/${rings.length}`;
  if (!D.done) {
    const r = rings[D.next], d = r.p.distanceTo(D.pos);
    const bearing = wrap(Math.atan2(-(r.p.x - D.pos.x), -(r.p.z - D.pos.z)) - D.yaw);
    $('osdNext').textContent = `${bearing > 0.35 ? '◀ ' : bearing < -0.35 ? '' : '▲ '}NEXT ${Math.round(d)} M${bearing < -0.35 ? ' ▶' : ''}`;
  } else $('osdNext').textContent = 'F · LAND   R · RESTART';
  if (D.done && input.reset) { resetRings(); respawn(); msg('GO!'); }
  $('osdAlt').textContent = `ALT ${Math.round(D.pos.y - ground)} M`;
  $('osdSpd').textContent = `SPD ${Math.round(spd)} KM/H` + (D.mode === 'acro' ? `  THR ${Math.round(Math.min(D.thr / 2.5, 1) * 100)}%` : '');
  $('osdBat').textContent = `${D.mode === 'acro' ? 'ACRO' : 'EASY'}  ${Math.max(16.8 - D.time * 0.008, 14.2).toFixed(1)}V`;
  $('osdSig').textContent = `LQ ${Math.round(99 - D.noise * 110)}`;
  if (D.msgT > 0) { D.msgT -= dt; if (D.msgT <= 0) $('osdMsg').textContent = ''; }
  return Math.hypot(D.vel.x, D.vel.z);
}

export function renderFPV(t) {
  renderer.getDrawingBufferSize(bufSize);
  if (rt.width !== bufSize.x || rt.height !== bufSize.y) { rt.setSize(bufSize.x, bufSize.y); fx.uniforms.res.value.copy(bufSize); }
  const lost = clamp(D.crashT / 0.3, 0, 1);   // brouillage du crash (aussi sans le filtre analogique)
  if (!D.fx && !lost) { renderer.render(scene, camera); return; }   // filtre analogique désactivé
  renderer.setRenderTarget(rt);
  renderer.render(scene, camera);
  renderer.setRenderTarget(null);
  fx.uniforms.time.value = t; fx.uniforms.noise.value = D.fx ? D.noise : 0; fx.uniforms.crash.value = lost;
  renderer.render(fxScene, fxCam);
}

// Rotors du drone posé (au ralenti) et des anneaux
for (const r of parked.userData.rotors) r.rotation.z = Math.random() * 6;
