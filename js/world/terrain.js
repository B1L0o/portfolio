// Collines, lac, nuages, bulles d'ambiance et plateformes de verre
import { THREE, C, rnd, H, LAKE, animators, regCull } from '../core.js';
import { scene } from '../scene.js';
import { lowSphere, whiteGloss, leafMats, waterMat } from '../materials.js';
import { mergeStatic } from '../merge.js';

// Sol
const groundGeo = new THREE.PlaneGeometry(600, 600, 200, 200);
groundGeo.rotateX(-Math.PI / 2);
const pos = groundGeo.attributes.position, colors = [];
const sand = C(0xfff1b0), grassA = C(0x18c93a), grassB = C(0x9cff2a), tmp = new THREE.Color();
for (let i = 0; i < pos.count; i++) {
  const x = pos.getX(i), z = pos.getZ(i), y = H(x, z);
  pos.setY(i, y);
  if (y < 0.7 || (Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r + 12 && y < 2.4)) tmp.copy(sand);
  else tmp.copy(grassA).lerp(grassB, THREE.MathUtils.clamp((y - 0.7) / 6 + Math.sin(x * .3) * Math.cos(z * .3) * .1, 0, 1));
  colors.push(tmp.r, tmp.g, tmp.b);
}
groundGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
groundGeo.computeVertexNormals();
const ground = new THREE.Mesh(groundGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, envMapIntensity: 0.5 }));
ground.receiveShadow = true;
scene.add(ground);

// Lac
export const water = new THREE.Mesh(new THREE.CircleGeometry(LAKE.r + 4, 64), waterMat);
water.rotation.x = -Math.PI / 2; water.position.set(LAKE.x, 0, LAKE.z);
scene.add(water); regCull(water, { area: { x: LAKE.x, z: LAKE.z, r: LAKE.r + 4 } });
animators.push(t => { water.position.y = Math.sin(t * 0.8) * 0.05; });


// Nuages
const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, emissive: 0xffffff, emissiveIntensity: 0.45 });
const clouds = [];
for (let i = 0; i < 26; i++) {
  const c = new THREE.Group(), n = 4 + Math.floor(rnd() * 4);
  for (let j = 0; j < n; j++) {
    const m = new THREE.Mesh(lowSphere, cloudMat);
    m.position.set((j - n / 2) * 4 + rnd() * 2, rnd() * 2.5, rnd() * 4 - 2);
    m.scale.setScalar(3 + rnd() * 3.5); m.scale.y *= 0.75; c.add(m);
  }
  c.position.set(rnd() * 500 - 250, 48 + rnd() * 35, rnd() * 500 - 250);
  clouds.push(c); scene.add(c);
}
animators.push((t, dt) => { for (const c of clouds) { c.position.x += dt * 2; if (c.position.x > 260) c.position.x = -260; } });

