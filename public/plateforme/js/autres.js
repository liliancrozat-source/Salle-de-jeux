// Les autres joueurs : on les affiche avec 120 ms de retard en glissant entre deux positions reçues,
// ce qui rend leur mouvement fluide malgré le réseau. Chacun a une boîte utilisée par la physique locale
// (tête sur laquelle on peut monter, séparation douce sur les côtés).
import { HAUT, COULEURS } from "./config.js";
import { scene } from "./rendu.js";
import { creerBonhomme, animerBonhomme, nommer, supprimerBonhomme } from "./bonhomme.js";
import { tempsServeur } from "./horloge.js";
import { ecartAngle } from "./outils.js";

const RETARD = 120; // ms
const liste = {};   // id -> joueur distant
export const boites = []; // boîtes des joueurs visibles, recalculées à chaque pas

export function ajouterAutre(j, monId) {
  if (liste[j.id]) return;
  const coul = COULEURS[j.slot % 4], B = creerBonhomme(coul);
  nommer(B, j.nom, coul);
  B.g.visible = false;
  scene.add(B.g);
  liste[j.id] = {
    B, buf: [], nom: j.nom, pret: false, x: 0, y: 0, z: 0, a: 0, v: 0, vy: 0, sol: true, sp: false,
    boite: { x: 0, y: 0, z: 0, w: 0.7, h: HAUT, d: 0.7, cx: 0, cz: 0, solide: true, porteur: true, autre: true, dx: 0, dy: 0, dz: 0, ordre: j.id < monId ? -1 : 1 }
  };
}
export function retirerAutre(id) { const o = liste[id]; if (!o) return; supprimerBonhomme(o.B); delete liste[id]; }
export function retirerTous() { for (const id in liste) retirerAutre(id); boites.length = 0; }
export function idsAutres() { return Object.keys(liste); }

// État reçu : e = [x, y, z, angle, vitesse horizontale, vitesse verticale, au sol, sprint], t = ms serveur
// Fonction appelée quand un autre joueur saute (pour le bruitage).
let surSautAutre = null;
export function quandSautAutre(fn) { surSautAutre = fn; }

export function recevoirEtat(id, e, t) {
  const o = liste[id]; if (!o) return;
  const der = o.buf[o.buf.length - 1];
  if (der && surSautAutre && der.sol && e[6] !== 1 && e[5] > 4) surSautAutre(e[0], e[1], e[2]);
  o.buf.push({ t, x: e[0], y: e[1], z: e[2], a: e[3], v: e[4], vy: e[5], sol: e[6] === 1, pose: e[6] === 3 ? "accroche" : e[6] === 2 ? "mur" : null, sp: !!e[7] });
  if (o.buf.length > 30) o.buf.shift();
}

// À chaque pas de physique : position interpolée et déplacement depuis le pas précédent.
export function majAutres() {
  const t = tempsServeur() - RETARD;
  boites.length = 0;
  for (const id in liste) {
    const o = liste[id], b = o.buf;
    if (!b.length) continue;
    while (b.length > 2 && b[1].t <= t) b.shift();
    const A = b[0], N = b[1] || b[0];
    let k = N.t > A.t ? Math.max(0, Math.min(1.25, (t - A.t) / (N.t - A.t))) : 1;
    if (Math.abs(N.x - A.x) + Math.abs(N.y - A.y) + Math.abs(N.z - A.z) > 6) k = k < 0.5 ? 0 : 1; // réapparition : pas de glissade
    const nx = A.x + (N.x - A.x) * k, ny = A.y + (N.y - A.y) * k, nz = A.z + (N.z - A.z) * k;
    const bo = o.boite;
    if (o.pret && Math.abs(nx - o.x) + Math.abs(ny - o.y) + Math.abs(nz - o.z) < 3) { bo.dx = nx - o.x; bo.dy = ny - o.y; bo.dz = nz - o.z; }
    else { bo.dx = bo.dy = bo.dz = 0; }
    o.pret = true;
    o.x = nx; o.y = ny; o.z = nz;
    bo.x = nx - 0.35; bo.y = ny; bo.z = nz - 0.35; bo.cx = nx; bo.cz = nz;
    o.a = A.a + ecartAngle(A.a, N.a) * Math.min(1, k);
    o.v = N.v; o.vy = N.vy; o.sol = N.sol; o.pose = N.pose; o.sp = N.sp;
    boites.push(bo);
  }
}

// À chaque image : position et animation des bonshommes.
export function afficherAutres(dt) {
  for (const id in liste) {
    const o = liste[id];
    if (!o.pret) { o.B.g.visible = false; continue; }
    o.B.g.visible = true;
    o.B.g.position.set(o.x, o.y, o.z);
    o.B.g.rotation.y = o.a;
    animerBonhomme(o.B, o.v, o.sol, o.vy, o.sp, dt, o.pose);
  }
}
