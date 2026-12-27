// Petits constructeurs réutilisés par les zones du monde
import { THREE, FLOOR, addCol } from '../core.js';
import { scene } from '../scene.js';
import { whiteGloss, canvasTex } from '../materials.js';

export function box(w, h, d, mat, x, y, z, { cast = false, receive = false, parent = scene } = {}) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = receive; parent.add(m);
  return m;
}

const signTexture = lines => canvasTex(256, 320, g => {
  const gr = g.createLinearGradient(0, 0, 0, 320); gr.addColorStop(0, '#5cf05a'); gr.addColorStop(0.5, '#18c23a'); gr.addColorStop(1, '#0a9a2c');
  g.fillStyle = gr; g.fillRect(0, 0, 256, 320);
  g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(0, 0, 256, 140);
  g.fillStyle = '#fff';
  g.font = 'bold 44px "Varela Round", sans-serif'; g.fillText(lines[0], 24, 70);
  g.font = '28px "Varela Round", sans-serif';
  lines.slice(1).forEach((l, i) => g.fillText(l, 24, 170 + i * 50));
});

// Panneau vert brillant sur pied
export function sign(x, z, rotY, lines, y = FLOOR) {
  const s = new THREE.Group();
  const panel = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.75, 0.06),
    [whiteGloss, whiteGloss, whiteGloss, whiteGloss, new THREE.MeshBasicMaterial({ map: signTexture(lines) }), whiteGloss]);
  panel.position.y = 2.1; panel.castShadow = true; s.add(panel);
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.4, 8), whiteGloss); post.position.y = 0.7; s.add(post);
  s.position.set(x, y, z); s.rotation.y = rotY; scene.add(s);
  addCol(x, z, 0.4, y + 2.6);
}
