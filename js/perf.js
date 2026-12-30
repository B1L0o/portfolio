// Fluidité : on ne dessine que ce qui peut se voir, et la résolution s'adapte à la machine
// (les sols miroirs ne sont pas touchés)
import { THREE, zoneAt, cullList } from './core.js';
import { renderer, scene, camera, perf } from './scene.js';
import { lumo } from './player.js';

// ---------- 1. Masquage progressif ----------
// Dans le bâtiment (dans une zone), le décor extérieur est caché ; dehors, il n'est dessiné qu'à portée de la caméra.
// Une salle est dessinée quand on est dehors (on voit sa coque) ou à moins de box.m mètres d'elle (vue par la porte).
const DRAW = 110;   // distance d'affichage du décor extérieur, au-delà de son rayon
const inBox = (b, x, z) => x > b.x0 - b.m && x < b.x1 + b.m && z > b.z0 - b.m && z < b.z1 + b.m;
function cull(px, pz, inside) {
  const cx = camera.position.x, cz = camera.position.z;
  for (const c of cullList) {
    const vis = c.box ? !inside || inBox(c.box, px, pz)
      : c.area ? !inside && Math.hypot(cx - c.area.x, cz - c.area.z) < c.area.r + DRAW
      : !inside;
    if (c.obj.visible !== vis) c.obj.visible = vis;
    const mg = c.obj.userData.merged; if (mg && mg.visible !== vis) mg.visible = vis;
  }
}

// ---------- 2. Ombres : les petits objets n'en projettent plus (Lumo garde la sienne) ----------
const sc = new THREE.Vector3();
export function pruneShadows() {
  scene.traverse(o => {
    if (!o.isMesh || !o.castShadow) return;
    for (let p = o; p; p = p.parent) if (p === lumo) return;
    if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
    o.getWorldScale(sc);
    if (o.geometry.boundingSphere.radius * Math.max(sc.x, sc.y, sc.z) < 0.45) o.castShadow = false;
  });
}

// ---------- 3. Résolution adaptative : vise 55–60 images/s, entre 1× (jamais flou) et la résolution maximale ----------
const res = { ratio: renderer.getPixelRatio(), t: 0, n: 0 };
function adapt(dt) {
  res.t += dt; res.n++;
  if (res.t < 1) return;
  const fps = res.n / res.t, max = perf.lite ? 1 : Math.min(devicePixelRatio, 1.5);
  let r = Math.min(res.ratio, max);
  if (fps < 50) r = Math.max(1, r - 0.1); else if (fps > 58) r = Math.min(max, r + 0.05);
  if (Math.abs(r - renderer.getPixelRatio()) > 0.01) { renderer.setPixelRatio(r); renderer.setSize(innerWidth, innerHeight); }
  res.ratio = r; res.t = res.n = 0;
}

export function updatePerf(dt, pos) {
  cull(pos.x, pos.z, !!zoneAt(pos.x, pos.z));
  if (!document.hidden) adapt(dt);
}
