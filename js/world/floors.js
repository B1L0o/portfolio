// Puits de lumière du pavillon, étendus au reste du bâtiment (hors magasin de musique et salle spatiale)
import { THREE, C, FLOOR, CZ, CX0, CX1, CH, RX1, RZ, RH, HX, HALLS, WHALL, EDU } from '../core.js';
import { scene, perf, fakeMirrorMat } from '../scene.js';
import { canvasTex } from '../materials.js';

// ---------- Sols miroirs permanents (salon et salle des écoles), comme dans le pavillon ----------
function mirrorFloor(x0, x1, z0, z1) {
  const w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  const m = new THREE.Reflector(new THREE.PlaneGeometry(w, d), { textureWidth: 512, textureHeight: 512, color: 0x8a9aa0, clipBias: 0.003 });
  m.rotation.x = -Math.PI / 2; m.position.set(cx, FLOOR + 0.104, cz); scene.add(m);   // juste au-dessus des dalles, sous le tapis
  perf.mirrors.push(m); m.visible = !perf.lite;
  const fake = new THREE.Mesh(new THREE.PlaneGeometry(w, d), fakeMirrorMat);
  fake.rotation.x = -Math.PI / 2; fake.position.set(cx, FLOOR + 0.1, cz); fake.userData.dyn = true; scene.add(fake); perf.fakes.push(fake); fake.visible = perf.lite;
  const gloss = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({
    color: C(0xf2fbff), roughness: 0.15, transparent: true, opacity: 0.5, emissive: C(0xe6f7ff), emissiveIntensity: 0.2, depthWrite: false
  }));
  gloss.rotation.x = -Math.PI / 2; gloss.position.set(cx, FLOOR + 0.109, cz); scene.add(gloss);
}
mirrorFloor(RX1, CX1, -RZ, RZ);
mirrorFloor(EDU.x0, EDU.x1, EDU.z0, EDU.z1);

// ---------- Puits de lumière : ciel bleu, nuages doux et liseré lumineux, comme le toit du pavillon ----------
const skyTex = canvasTex(512, 512, g => {
  const gr = g.createRadialGradient(256, 256, 20, 256, 256, 330);
  gr.addColorStop(0, '#e6fbff'); gr.addColorStop(0.45, '#8fdcff'); gr.addColorStop(1, '#2aa8ff');
  g.fillStyle = gr; g.fillRect(0, 0, 512, 512);
  let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 9; i++) {
    const x = 60 + r() * 392, y = 60 + r() * 392, w = 40 + r() * 50;
    g.fillStyle = 'rgba(255,255,255,.55)';
    for (let k = 0; k < 4; k++) { g.beginPath(); g.ellipse(x + (k - 1.5) * w * 0.45, y + (k % 2) * 8, w * 0.42, w * 0.3, 0, 0, 7); g.fill(); }
  }
});
const skyMat = new THREE.MeshBasicMaterial({ map: skyTex });
const rimMat = new THREE.MeshBasicMaterial({ color: 0xeaffff });
const haloMat = new THREE.MeshBasicMaterial({ color: C(0xbff0ff), transparent: true, opacity: 0.45, depthWrite: false });
// Forme organique (même formule que le puits du pavillon), rx le long de x, rz le long de z, à la hauteur y du plafond
function skylight(cx, y, cz, rx, rz, ph) {
  const contour = r => {
    const pts = [];
    for (let i = 0; i < 80; i++) {
      const a = i / 80 * Math.PI * 2, f = 1 + 0.2 * Math.sin(2 * a + ph) + 0.1 * Math.sin(3 * a + ph * 1.7);
      pts.push(new THREE.Vector2(Math.cos(a) * rx * f * r, Math.sin(a) * rz * f * r));
    }
    return pts;
  };
  const inner = contour(1), outer = contour(1.12);
  const geo = new THREE.ShapeGeometry(new THREE.Shape(inner), 1);
  const uv = geo.attributes.uv, R = Math.max(rx, rz) * 1.3;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5 + uv.getX(i) / (2 * R), 0.5 + uv.getY(i) / (2 * R));
  geo.rotateX(Math.PI / 2);   // face visible vers le bas
  const sky = new THREE.Mesh(geo, skyMat); sky.position.set(cx, y - 0.01, cz); scene.add(sky);
  const halo = new THREE.Shape(outer); halo.holes.push(new THREE.Path(inner));
  const hg = new THREE.ShapeGeometry(halo, 1); hg.rotateX(Math.PI / 2);
  const hm = new THREE.Mesh(hg, haloMat); hm.position.set(cx, y - 0.015, cz); scene.add(hm);
  const curve = new THREE.CatmullRomCurve3(inner.map(p => new THREE.Vector3(cx + p.x, y - 0.03, cz + p.y)), true);
  scene.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 160, 0.07, 8, true), rimMat));
}
// Couloir des projets : une rangée le long de x
for (let x = CX0 - 3.5, k = 0; x > CX1 + 2; x -= 5, k++) skylight(x, FLOOR + CH, 0, 1.9, 1.5, k * 1.3);
// Salon : un grand puits autour du lustre, et deux plus petits
skylight(-59, FLOOR + RH, 0, 2.0, 1.8, 0.6);
skylight(RX1 + 4, FLOOR + RH, -5, 1.8, 1.4, 2.1);
skylight(CX1 - 4.5, FLOOR + RH, 5.5, 1.6, 1.4, 3.3);
// Couloirs nord, sud et ouest
HALLS.forEach(({ z0, z1 }, h) => { for (let z = z0 + 3, k = 0; z < z1 - 2; z += 4.5, k++) skylight(HX, FLOOR + CH, z, 1.5, 1.6, k + h * 2); });
for (let x = WHALL.x0 + 3, k = 0; x < WHALL.x1 - 2; x += 4.5, k++) skylight(x, FLOOR + CH, 0, 1.6, 1.5, k * 0.9 + 1);
// Salle des écoles : un grand puits central
skylight((EDU.x0 + EDU.x1) / 2, FLOOR + EDU.h, (EDU.z0 + EDU.z1) / 2 + 0.5, 5.2, 3.6, 1.1);
