// Fusion des objets statiques : un seul maillage par matériau et par cellule de 40 m
// (moins d'appels de dessin, tout en gardant l'élimination hors champ et hors ombre)
import { THREE } from './core.js';
import { scene } from './scene.js';

const CELL = 40;
const KEEP = ['position', 'normal', 'uv'];
const isReflector = o => THREE.Reflector && o instanceof THREE.Reflector;

export function mergeStatic(root) {
  root.updateMatrixWorld(true);
  const buckets = new Map(), done = [];
  const p = new THREE.Vector3();
  root.traverse(o => {
    if (!o.isMesh || o.isInstancedMesh || isReflector(o) || o.userData.dyn) return;
    if (Array.isArray(o.material) || o.material.isShaderMaterial || o.renderOrder) return;
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    g.applyMatrix4(o.matrixWorld);
    for (const k of Object.keys(g.attributes)) if (!KEEP.includes(k)) g.deleteAttribute(k);
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    g.clearGroups();
    o.getWorldPosition(p);
    const key = `${o.material.uuid}|${o.castShadow ? 1 : 0}${o.receiveShadow ? 1 : 0}|${Math.floor(p.x / CELL)},${Math.floor(p.z / CELL)}`;
    if (!buckets.has(key)) buckets.set(key, { mat: o.material, cast: o.castShadow, recv: o.receiveShadow, geos: [] });
    buckets.get(key).geos.push(g);
    done.push(o);
  });
  done.forEach(o => o.parent.remove(o));
  // Les maillages fusionnés (déjà en coordonnées monde) vont dans un groupe à part, retenu par la racine pour le masquage
  const holder = root.userData.merged || new THREE.Group();
  if (!root.userData.merged) { scene.add(holder); root.userData.merged = holder; }
  for (const b of buckets.values()) {
    const m = new THREE.Mesh(THREE.BufferGeometryUtils.mergeBufferGeometries(b.geos), b.mat);
    m.castShadow = b.cast; m.receiveShadow = b.recv;
    m.matrixAutoUpdate = false; m.updateMatrix();
    holder.add(m);
    b.geos.forEach(g => g.dispose());
  }
}
