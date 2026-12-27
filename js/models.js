// Modèle 3D externe (télé cathodique) : chargé une fois, normalisé, puis cloné
import { THREE } from './core.js';
import { TV_GLB } from './data/models.js';

const cache = {};
const box = new THREE.Box3(), v = new THREE.Vector3();

// Ramène un modèle à une hauteur de 1, posé sur y=0 et centré en x/z
function normalize(obj) {
  obj.updateMatrixWorld(true);
  box.setFromObject(obj);
  obj.scale.multiplyScalar(1 / (box.max.y - box.min.y));
  obj.updateMatrixWorld(true);
  box.setFromObject(obj);
  box.getCenter(v);
  obj.position.x -= v.x; obj.position.z -= v.z; obj.position.y -= box.min.y;
  const g = new THREE.Group(); g.add(obj);
  return g;
}

function prepare(obj) {
  obj.traverse(o => {
    if (!o.isMesh) return;
    o.castShadow = true;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    mats.forEach(m => { if (m.map) m.map.encoding = THREE.sRGBEncoding; m.side = THREE.DoubleSide; m.needsUpdate = true; });
  });
  return normalize(obj);
}

const buffer = b64 => Uint8Array.from(atob(b64), c => c.charCodeAt(0)).buffer;

export const loadTV = () => cache.tv || (cache.tv = new Promise((ok, ko) =>
  new THREE.GLTFLoader().parse(buffer(TV_GLB), '', g => ok(prepare(g.scene)), ko)));

// Proportions de la télé (modèle d'origine : boîte 0.37 × 0.34 × 0.42) pour caler l'écran animé sur la dalle
export const TV = { w: 0.37 / 0.34, d: 0.42 / 0.34, screenW: 0.30 / 0.34, screenH: 0.26 / 0.34, screenY: 0.185 / 0.34, front: 0.21 / 0.34 };
