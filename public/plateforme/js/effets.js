// Petits effets autour du joueur local : ombre ronde sous lui (pour viser l'atterrissage),
// anneau au double saut, écrasement à l'atterrissage.
import { scene } from "./rendu.js";
import { candidats } from "./monde.js";

const ombre = new THREE.Mesh(new THREE.CircleGeometry(0.42, 24), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35, depthWrite: false }));
ombre.rotation.x = -Math.PI / 2;
scene.add(ombre);

const anneau = new THREE.Mesh(new THREE.RingGeometry(0.35, 0.55, 28), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false }));
anneau.rotation.x = -Math.PI / 2;
anneau.visible = false;
scene.add(anneau);
let anneauT = 0;

export function lancerAnneau(p) { anneau.position.set(p.x, p.y + 0.05, p.z); anneauT = 0.35; anneau.visible = true; }

// Hauteur du sol juste sous le joueur (ou -Infinity au-dessus du vide).
function solSous(p) {
  let top = -Infinity;
  const l = candidats(p.x, p.x, p.z, p.z);
  for (let i = 0; i < l.length; i++) {
    const b = l[i];
    if (!b.solide || p.x <= b.x || p.x >= b.x + b.w || p.z <= b.z || p.z >= b.z + b.d) continue;
    const h = b.pente ? b.hauteur(p.x, p.z) : b.y + b.h;
    if (h <= p.y + 0.01) top = Math.max(top, h);
  }
  return top;
}

// J : joueur local, B : son bonhomme
export function majEffets(J, B, dt) {
  const e = J.ecrase;
  B.g.scale.set(1 + e * 0.25, 1 - e * 0.3, 1 + e * 0.25);
  const sol = solSous(J.p);
  ombre.visible = isFinite(sol);
  if (ombre.visible) {
    ombre.position.set(J.p.x, sol + 0.02, J.p.z);
    const hh = J.p.y - sol;
    ombre.scale.setScalar(Math.max(0.45, 1 - hh * 0.06));
    ombre.material.opacity = Math.max(0.15, 0.4 - hh * 0.02);
  }
  if (anneau.visible) {
    anneauT -= dt;
    const k = 1 - anneauT / 0.35;
    anneau.scale.setScalar(1 + k * 1.8);
    anneau.material.opacity = 0.8 * (1 - k);
    if (anneauT <= 0) anneau.visible = false;
  }
}
