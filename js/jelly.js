// Matière « gelée » partagée par Lumo et les dauphins : coque translucide, cœur citron, contour bleu
import { THREE, C, clamp } from './core.js';
import { fresnelVS } from './materials.js';

export const jelly = new THREE.MeshPhysicalMaterial({
  color: 0xffffff, vertexColors: true, emissive: C(0x1f7a00), emissiveIntensity: 0.3, roughness: 0.03, metalness: 0,
  clearcoat: 1, clearcoatRoughness: 0.02, transparent: true, opacity: 0.82, envMapIntensity: 1.8
});
export const jellyCore = new THREE.MeshPhysicalMaterial({ color: C(0xd4f53c), emissive: C(0x9ad400), emissiveIntensity: 0.55, roughness: 0.2, transparent: true, opacity: 0.95 });
export const jellyRim = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  vertexShader: fresnelVS,
  fragmentShader: `
    varying vec3 vN; varying vec3 vV;
    void main(){
      float f = pow(1. - abs(dot(vN, vV)), 2.2);
      gl_FragColor = vec4(vec3(.2,.55,1.) * f * 1.7, f);
    }`
});

// Dégradé vertical par sommet (vert en haut, jaune en bas)
export function tint(geo, top, bottom, y0, y1) {
  const p = geo.attributes.position, a = C(top), b = C(bottom), t = new THREE.Color(), cols = [];
  for (let i = 0; i < p.count; i++) { t.copy(b).lerp(a, clamp((p.getY(i) - y0) / (y1 - y0), 0, 1)); cols.push(t.r, t.g, t.b); }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  return geo;
}

// Une pièce de gelée : cœur lumineux, coque translucide, contour fresnel
export function layered(geo, parent, [x, y, z], [sx, sy, sz], { core = true, coreY = 0 } = {}) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.scale.set(sx, sy, sz); parent.add(g);
  if (core) { const c = new THREE.Mesh(geo, jellyCore); c.scale.setScalar(0.72); c.position.y = coreY; c.renderOrder = 1; g.add(c); }
  const s = new THREE.Mesh(geo, jelly); s.castShadow = true; s.renderOrder = 2; g.add(s);
  const r = new THREE.Mesh(geo, jellyRim); r.scale.setScalar(1.01); r.renderOrder = 3; g.add(r);
  return g;
}

// Fins liserés (sourire des dauphins)
export const frameMat = new THREE.MeshPhysicalMaterial({ color: C(0x2f8cff), roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.85, emissive: C(0x0a4cc0), emissiveIntensity: 0.3 });
export const tube = (pts, r = 0.02, mat = frameMat) => new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, r, 6), mat);
