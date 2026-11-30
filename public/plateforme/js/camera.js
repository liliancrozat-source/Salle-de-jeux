// Caméra à la 3e personne : derrière le perso, tournée à la souris, qui se replace toute seule
// quand on avance et décrit un arc quand on va sur le côté. Elle ne traverse pas les murs.
import { R, HAUT } from "./config.js";
import { cam } from "./rendu.js";
import { entrees, directions, sur } from "./entrees.js";
import { ecartAngle } from "./outils.js";

export const vue = { yaw: 0, pitch: 0.32 };

sur("souris", (dx, dy) => {
  vue.yaw -= dx * 0.0025 * R.sensi;
  vue.pitch = Math.max(-0.35, Math.min(1.25, vue.pitch + dy * 0.0025 * R.sensi));
});

const ray = new THREE.Raycaster(), tete = new THREE.Vector3(), dir = new THREE.Vector3(), pos = new THREE.Vector3();
let lisse = null;

export function placerDerriere(angle) { vue.yaw = angle + Math.PI; lisse = null; }

// J : joueur local, obstacles : maillages qui bloquent la caméra
export function majCamera(J, obstacles, dt) {
  const d = directions(), vh = Math.hypot(J.v.x, J.v.z);
  const cote = (d.ga || d.dr) && !d.av && !d.re;
  const libre = performance.now() / 1000 - entrees.derniereSouris > 1.2;
  let taux = 0;
  if (vh > 1 && libre) {
    if (d.av && !d.re) taux = R.camAuto * 3;      // on avance : elle se replace derrière
    else if (cote) taux = R.camCote * 1.2;        // sur le côté : elle tourne doucement (arc de cercle)
  }                                               // en arrière : elle ne bouge pas
  if (taux > 0) vue.yaw += ecartAngle(vue.yaw, J.angle + Math.PI) * Math.min(1, taux * dt);

  tete.set(J.p.x, J.p.y + HAUT + R.camHaut * 0.4, J.p.z);
  const cp = Math.cos(vue.pitch);
  dir.set(Math.sin(vue.yaw) * cp, Math.sin(vue.pitch), Math.cos(vue.yaw) * cp);
  let dist = R.camDist;
  ray.set(tete, dir); ray.far = dist;
  const hits = ray.intersectObjects(obstacles, false);
  if (hits.length) dist = Math.max(0.6, hits[0].distance - 0.3);
  pos.copy(tete).addScaledVector(dir, dist); pos.y += R.camHaut * 0.6;
  if (!lisse) lisse = pos.clone();
  lisse.lerp(pos, 1 - Math.pow(0.0001, dt));
  if (hits.length) lisse.copy(pos); // contre un mur : pas de lissage, sinon on voit à travers
  cam.position.copy(lisse);
  cam.lookAt(tete.x, tete.y + R.camHaut * 0.3, tete.z);
}
