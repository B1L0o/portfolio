// Jardin : chemin, haies, massifs, bancs, papillons (le parcours de plateformes est dans parkour.js)
import { THREE, C, FLOOR, G, R, H, rnd, wrap, addCol, platforms, animators, regCull } from '../core.js';
import { scene } from '../scene.js';
import { tinySphere, bowlGeo, whiteGloss, glassMat, leafMats, flowerCols, waterMat, rbox } from '../materials.js';
import { droplet } from '../splash.js';
import { mergeStatic } from '../merge.js';

const garden = new THREE.Group(); scene.add(garden); regCull(garden, { area: { x: G.x, z: G.z, r: 20 } });

// Pas japonais depuis le pavillon : on marche dessus ; au-dessus du chenal, chaque pierre repose sur un pilier
const stoneGeo = new THREE.CylinderGeometry(1.0, 1.05, 0.14, 28), postGeo = new THREE.CylinderGeometry(0.32, 0.38, 1, 16);
for (let z = R + 1.5, i = 0; z < G.z - 15; z += 2.1, i++) {
  const x = Math.sin(i * 1.7) * 0.4, top = FLOOR + 0.14;
  const s = new THREE.Mesh(stoneGeo, whiteGloss); s.position.set(x, FLOOR + 0.07, z); s.receiveShadow = true; s.castShadow = true; garden.add(s);
  platforms.push({ x, z, r: 1.15, top });
  const g = H(x, z);
  if (g < FLOOR - 0.2) { const p = new THREE.Mesh(postGeo, whiteGloss); p.scale.y = FLOOR - g; p.position.set(x, (FLOOR + g) / 2, z); garden.add(p); }
}


// Cercle de haies arrondies (ouvert au nord et au sud)
const hedgeGeo = rbox(3.4, 1.4, 1.3, 0.5);
for (let k = 0; k < 18; k++) {
  const a = k / 18 * Math.PI * 2;
  if (Math.abs(wrap(a - Math.PI)) < 0.3 || Math.abs(wrap(a)) < 0.3) continue;
  const x = G.x + Math.sin(a) * 17, z = G.z + Math.cos(a) * 17;
  const h = new THREE.Mesh(hedgeGeo, leafMats[0]); h.position.set(x, FLOOR + 0.7, z); h.rotation.y = a + Math.PI / 2; h.castShadow = true; garden.add(h);
  const tx = Math.cos(a), tz = -Math.sin(a);
  addCol(x + tx * 0.9, z + tz * 0.9, 0.9, FLOOR + 1.4); addCol(x - tx * 0.9, z - tz * 0.9, 0.9, FLOOR + 1.4);
}

// Massifs de fleurs
const stemGeo = new THREE.CylinderGeometry(0.03, 0.03, 1, 6);
const soilMat = new THREE.MeshStandardMaterial({ color: C(0x1fa83a), roughness: 0.7 });
for (let b = 0; b < 6; b++) {
  const a = (b + 0.5) / 6 * Math.PI * 2, bx = G.x + Math.sin(a) * 10, bz = G.z + Math.cos(a) * 10;
  const pl = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.5, 0.6, 32), whiteGloss); pl.position.set(bx, FLOOR + 0.3, bz); pl.castShadow = true; garden.add(pl);
  const soil = new THREE.Mesh(new THREE.CircleGeometry(1.55, 32), soilMat); soil.rotation.x = -Math.PI / 2; soil.position.set(bx, FLOOR + 0.61, bz); garden.add(soil);
  for (let f = 0; f < 8; f++) {
    const fa = rnd() * Math.PI * 2, fr = rnd() * 1.15, h = 0.5 + rnd() * 0.6;
    const fx = bx + Math.cos(fa) * fr, fz = bz + Math.sin(fa) * fr;
    const st = new THREE.Mesh(stemGeo, leafMats[2]); st.scale.y = h; st.position.set(fx, FLOOR + 0.6 + h / 2, fz); garden.add(st);
    const head = new THREE.Group(); head.position.set(fx, FLOOR + 0.62 + h, fz); head.rotation.set(rnd() * 0.5 - 0.25, rnd() * 6, rnd() * 0.5 - 0.25); garden.add(head);
    const mat = flowerCols[(b + f) % 5];
    for (let p = 0; p < 5; p++) {
      const pa = p / 5 * Math.PI * 2, pt = new THREE.Mesh(tinySphere, mat);
      pt.scale.set(0.14, 0.05, 0.09); pt.position.set(Math.cos(pa) * 0.13, 0, Math.sin(pa) * 0.13); pt.rotation.y = -pa; head.add(pt);
    }
    const ctr = new THREE.Mesh(tinySphere, flowerCols[1 + (b % 2) * 4]); ctr.scale.setScalar(0.07); ctr.position.y = 0.02; head.add(ctr);
  }
  addCol(bx, bz, 1.8, FLOOR + 0.9);
}

// Bancs de verre
const benchSeat = rbox(2.6, 0.18, 0.8, 0.08), benchLeg = new THREE.CylinderGeometry(0.06, 0.06, 0.5, 8);
[1.15, -1.15, 2.2, -2.2].forEach(a => {
  const x = G.x + Math.sin(a) * 13.5, z = G.z + Math.cos(a) * 13.5;
  const g = new THREE.Group(); g.position.set(x, FLOOR, z); g.rotation.y = a + Math.PI / 2; garden.add(g);
  const s = new THREE.Mesh(benchSeat, glassMat); s.position.y = 0.55; g.add(s);
  [-1.1, 1.1].forEach(lx => { const l = new THREE.Mesh(benchLeg, whiteGloss); l.position.set(lx, 0.25, 0); g.add(l); });
  addCol(x, z, 1.3, FLOOR + 0.7);
});

mergeStatic(garden);

// Papillons
const butterflies = [];
const wingGeo = new THREE.CircleGeometry(0.22, 12); wingGeo.translate(0.2, 0, 0);
for (let k = 0; k < 9; k++) {
  const b = new THREE.Group(), mat = new THREE.MeshBasicMaterial({ color: [0xff3fa8, 0xffe02e, 0x2ee6ff, 0xa64dff, 0xffffff][k % 5], side: THREE.DoubleSide });
  const wl = new THREE.Mesh(wingGeo, mat), wr = new THREE.Mesh(wingGeo, mat); wr.rotation.y = Math.PI;
  const pl = new THREE.Group(), pr = new THREE.Group(); pl.add(wl); pr.add(wr); b.add(pl, pr);
  pl.rotation.x = pr.rotation.x = -Math.PI / 2;
  b.userData = { pl, pr, r: 4 + rnd() * 9, sp: 0.3 + rnd() * 0.4, ph: rnd() * 6, h: 1.4 + rnd() * 2 };
  butterflies.push(b); scene.add(b); regCull(b, { area: { x: G.x, z: G.z, r: 15 } });
}
animators.push(t => {
  for (const b of butterflies) {
    const u = b.userData, a = t * u.sp + u.ph;
    b.position.set(G.x + Math.cos(a) * u.r, FLOOR + u.h + Math.sin(t * 2 + u.ph) * 0.4, G.z + Math.sin(a * 1.3) * u.r);
    b.rotation.y = -a;
    const f = Math.sin(t * 18 + u.ph) * 1.1;
    u.pl.rotation.y = f; u.pr.rotation.y = -f;
  }
});
