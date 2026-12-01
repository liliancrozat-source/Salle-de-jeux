// Le bonhomme : tête, corps, bras avec mains, jambes avec pieds. Les membres pivotent pour l'animation.
// Utilisé pour le joueur local comme pour les autres joueurs.
import { couleur } from "./outils.js";
import { panneauTexte } from "./rendu.js";

const M_PEAU = new THREE.MeshLambertMaterial({ color: couleur(0xf6c79a) });
const M_SOMBRE = new THREE.MeshLambertMaterial({ color: couleur(0x2f3547) });
// géométries communes à tous les bonshommes
const G = {
  corps: new THREE.CapsuleGeometry(0.24, 0.32, 6, 12),
  tete: new THREE.SphereGeometry(0.26, 18, 14),
  oeil: new THREE.SphereGeometry(0.045, 8, 6),
  bonnet: new THREE.SphereGeometry(0.27, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2.2),
  visiere: new THREE.BoxGeometry(0.3, 0.04, 0.18),
  bras: new THREE.CapsuleGeometry(0.075, 0.3, 4, 8),
  main: new THREE.SphereGeometry(0.095, 10, 8),
  jambe: new THREE.CapsuleGeometry(0.095, 0.42, 4, 8),
  pied: new THREE.BoxGeometry(0.17, 0.1, 0.28)
};

function piece(geo, mat, parent, x, y, z) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; parent.add(m); return m;
}
function membre(g, x, y, longueur, rayon, geo, mat, bout, boutMat, enAvant) {
  const pivot = new THREE.Group(); pivot.position.set(x, y, 0); g.add(pivot);
  piece(geo, mat, pivot, 0, -longueur / 2 - rayon * 0.5, 0);
  piece(bout, boutMat, pivot, 0, -longueur - rayon * 1.2, enAvant ? 0.06 : 0);
  return pivot;
}

export function creerBonhomme(coul) {
  const g = new THREE.Group(), M = new THREE.MeshLambertMaterial({ color: couleur(coul) });
  const B = { g, mat: M, phase: 0, etiquette: null };
  B.corps = piece(G.corps, M, g, 0, 1.0, 0);
  B.tete = piece(G.tete, M_PEAU, g, 0, 1.47, 0);
  piece(G.oeil, M_SOMBRE, B.tete, -0.09, 0.03, 0.235);
  piece(G.oeil, M_SOMBRE, B.tete, 0.09, 0.03, 0.235);
  piece(G.bonnet, M, B.tete, 0, 0.03, 0);
  piece(G.visiere, M, B.tete, 0, 0.1, 0.25);
  B.brasG = membre(g, -0.33, 1.2, 0.3, 0.075, G.bras, M, G.main, M_PEAU);
  B.brasD = membre(g, 0.33, 1.2, 0.3, 0.075, G.bras, M, G.main, M_PEAU);
  B.jambeG = membre(g, -0.12, 0.72, 0.42, 0.095, G.jambe, M_SOMBRE, G.pied, M_SOMBRE, true);
  B.jambeD = membre(g, 0.12, 0.72, 0.42, 0.095, G.jambe, M_SOMBRE, G.pied, M_SOMBRE, true);
  return B;
}

export function changerCouleur(B, coul) { B.mat.color.copy(couleur(coul)); }

export function nommer(B, nom, coul) {
  if (B.etiquette) { B.g.remove(B.etiquette); B.etiquette.material.map.dispose(); B.etiquette.material.dispose(); }
  B.etiquette = panneauTexte(nom, { taille: 30, gras: 700, echelle: 0.5, fond: "rgba(20,22,32,.7)", couleur: "#" + new THREE.Color(coul).getHexString(), devant: true });
  B.etiquette.position.y = 2.15;
  B.g.add(B.etiquette);
}

export function supprimerBonhomme(B) {
  if (B.g.parent) B.g.parent.remove(B.g);
  B.mat.dispose();
  if (B.etiquette) { B.etiquette.material.map.dispose(); B.etiquette.material.dispose(); }
}

// v : vitesse horizontale, vy : vitesse verticale, pose : "mur" (glisse le long d'un mur), "accroche" (suspendu à un rebord)
export function animerBonhomme(B, v, sol, vy, sprint, dt, pose) {
  const k = Math.min(1, v / 7);
  if (pose === "accroche") {
    // bras tendus vers le haut, jambes qui pendent
    const f = Math.min(1, dt * 16);
    B.brasG.rotation.x += (-2.8 - B.brasG.rotation.x) * f; B.brasD.rotation.x += (-2.8 - B.brasD.rotation.x) * f;
    B.brasG.rotation.z += (-0.12 - B.brasG.rotation.z) * f; B.brasD.rotation.z += (0.12 - B.brasD.rotation.z) * f;
    B.jambeG.rotation.x += (0.2 - B.jambeG.rotation.x) * f; B.jambeD.rotation.x += (0.05 - B.jambeD.rotation.x) * f;
    B.corps.rotation.x += (0 - B.corps.rotation.x) * f;
  } else if (pose === "mur") {
    // mains plaquées contre le mur au-dessus de la tête, une jambe repliée
    const f = Math.min(1, dt * 14);
    B.brasG.rotation.x += (-2.6 - B.brasG.rotation.x) * f; B.brasD.rotation.x += (-2.6 - B.brasD.rotation.x) * f;
    B.brasG.rotation.z += (-0.25 - B.brasG.rotation.z) * f; B.brasD.rotation.z += (0.25 - B.brasD.rotation.z) * f;
    B.jambeG.rotation.x += (0.9 - B.jambeG.rotation.x) * f; B.jambeD.rotation.x += (0.1 - B.jambeD.rotation.x) * f;
    B.corps.rotation.x += (-0.12 - B.corps.rotation.x) * f;
  } else if (sol) {
    B.phase += dt * (4 + v * 1.25);
    const amp = 0.95 * k, s1 = Math.sin(B.phase);
    B.jambeG.rotation.x = s1 * amp; B.jambeD.rotation.x = -s1 * amp;
    B.brasG.rotation.x = -s1 * amp * 0.9; B.brasD.rotation.x = s1 * amp * 0.9;
    B.brasG.rotation.z = -0.08; B.brasD.rotation.z = 0.08;
    B.corps.rotation.x = 0.12 * k + (sprint ? 0.12 : 0);
    const rebond = Math.abs(Math.cos(B.phase)) * 0.05 * k + (k < 0.05 ? Math.sin(performance.now() / 500) * 0.012 : 0);
    B.corps.position.y = 1.0 + rebond; B.tete.position.y = 1.47 + rebond;
  } else {
    const montee = vy > 0 ? 1 : 0.6, f = Math.min(1, dt * 12), f2 = Math.min(1, dt * 10);
    B.jambeG.rotation.x += (0.7 * montee - B.jambeG.rotation.x) * f;
    B.jambeD.rotation.x += (-0.35 - B.jambeD.rotation.x) * f;
    B.brasG.rotation.x += (-0.4 - B.brasG.rotation.x) * f2; B.brasD.rotation.x += (-0.4 - B.brasD.rotation.x) * f2;
    B.brasG.rotation.z += (-1.0 - B.brasG.rotation.z) * f2; B.brasD.rotation.z += (1.0 - B.brasD.rotation.z) * f2;
    B.corps.rotation.x *= 0.9;
  }
}
