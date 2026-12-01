// Le monde : construit un niveau à partir de sa description, range ses éléments et les fait vivre.
// Les blocs fixes sont rangés dans une grille : le perso ne teste que les blocs proches de lui,
// donc un grand niveau ne ralentit pas la physique.
import { TYPES } from "./elements/index.js";
import { scene, appliquerAmbiance, creerTouffes } from "./rendu.js";
import { liberer } from "./outils.js";
import { tempsServeur, tempsPartage } from "./horloge.js";
import { fabriquer } from "./niveaux/aides.js";

const CASE = 8;
const grille = new Map();
let groupe = null, marque = 0;
const trouves = [];
const ecouteurs = {};
let emetteur = null;

export const monde = {
  niveau: null,     // le niveau chargé (module de niveaux/)
  elements: [],     // toutes les instances, dans l'ordre : leur indice sert d'identifiant réseau
  mobiles: [],      // boîtes qui bougent (hors grille)
  porteurs: [],     // boîtes qui transportent le joueur posé dessus
  zones: [],        // éléments qui réagissent quand le joueur passe
  avecMaj: [],
  avecAnim: [],
  obstacles: [],    // maillages qui arrêtent la caméra
  checkpoints: [],  // par numéro, 0 = départ
  vide: -25         // en dessous, on retombe au dernier checkpoint
};

const ctx = {
  groupe: null, touffes: [], obstacles: monde.obstacles, tempsServeur, tempsPartage,
  emettre(inst, msg) { if (emetteur) emetteur(Object.assign({ id: inst.id }, msg)); },
  signaler(nom, donnee) { (ecouteurs[nom] || []).forEach((f) => f(donnee)); },
  elements: monde.elements,
  moi: () => "solo",   // identifiant du joueur local (remplacé en ligne)
  corps: () => [],     // positions des pieds de tous les joueurs : [{ x, y, z }]
  candidats: null      // rempli plus bas
};
ctx.candidats = (x0, x1, z0, z1) => candidats(x0, x1, z0, z1);

// Branchements fournis par le jeu : qui suis-je, où sont les joueurs.
export function brancherIdentite(fn) { ctx.moi = fn; }
export function brancherCorps(fn) { ctx.corps = fn; }

// Écouter ce que signalent les éléments ("checkpoint", "arrivee", ...).
export function surMonde(nom, fn) { (ecouteurs[nom] || (ecouteurs[nom] = [])).push(fn); }
// Fonction appelée quand un élément veut prévenir les autres joueurs.
export function brancherEmetteur(fn) { emetteur = fn; }

function cle(i, j) { return i * 100003 + j; }
function ranger(inst) {
  for (let i = Math.floor(inst.x / CASE); i <= Math.floor((inst.x + inst.w) / CASE); i++)
    for (let j = Math.floor(inst.z / CASE); j <= Math.floor((inst.z + inst.d) / CASE); j++) {
      const k = cle(i, j); let l = grille.get(k); if (!l) grille.set(k, (l = [])); l.push(inst);
    }
}

// Boîtes solides (fixes et mobiles) qui touchent la zone x0..x1, z0..z1. Le tableau renvoyé est réutilisé.
export function candidats(x0, x1, z0, z1) {
  marque++; trouves.length = 0;
  for (let i = Math.floor(x0 / CASE); i <= Math.floor(x1 / CASE); i++)
    for (let j = Math.floor(z0 / CASE); j <= Math.floor(z1 / CASE); j++) {
      const l = grille.get(cle(i, j)); if (!l) continue;
      for (let n = 0; n < l.length; n++) { const b = l[n]; if (b._m !== marque) { b._m = marque; trouves.push(b); } }
    }
  for (let n = 0; n < monde.mobiles.length; n++) trouves.push(monde.mobiles[n]);
  return trouves;
}

// Appelle une fonction du type d'un élément si elle existe (pose, porte...).
export function appeler(inst, nom, J, a, b) { const f = inst && inst.T && inst.T[nom]; return f ? f(inst, J, ctx, a, b) : undefined; }

function vider() {
  if (groupe) { scene.remove(groupe); liberer(groupe); }
  grille.clear();
  ["elements", "mobiles", "porteurs", "zones", "avecMaj", "avecAnim", "obstacles", "checkpoints"].forEach((k) => (monde[k].length = 0));
}

export function charger(niveau) {
  vider();
  groupe = new THREE.Group(); scene.add(groupe);
  ctx.groupe = groupe; ctx.touffes = [];
  const desc = fabriquer(niveau);
  appliquerAmbiance(desc.ambiance);
  monde.niveau = niveau;
  monde.vide = desc.vide;
  desc.elements.forEach((def) => {
    const T = TYPES[def.type];
    if (!T) { console.warn("Type d'élément inconnu :", def.type); return; }
    const inst = T.creer(def, ctx);
    inst.id = monde.elements.length; inst.type = def.type; inst.T = T;
    monde.elements.push(inst);
    if (inst.solide !== undefined) (inst.mobile ? monde.mobiles.push(inst) : ranger(inst));
    if (inst.porteur) monde.porteurs.push(inst);
    // un élément fait de plusieurs boîtes (bateau : fond + bords) déclare ses morceaux dans « parties »
    if (inst.parties) inst.parties.forEach((b) => { b.parent = inst; monde.mobiles.push(b); if (b.porteur) monde.porteurs.push(b); });
    if (T.zone) monde.zones.push(inst);
    if (T.maj) monde.avecMaj.push(inst);
    if (T.anim) monde.avecAnim.push(inst);
    if (def.type === "checkpoint") monde.checkpoints[def.index] = inst;
  });
  if (ctx.touffes.length) groupe.add(creerTouffes(ctx.touffes));
}

export function majMonde(dt) { for (const inst of monde.avecMaj) inst.T.maj(inst, dt, ctx); }
export function animerMonde(dt) { for (const inst of monde.avecAnim) inst.T.anim(inst, dt, ctx); }
export function zonesMonde(J) { for (const inst of monde.zones) inst.T.zone(inst, J, ctx); }
export function reinitMonde() { for (const inst of monde.elements) if (inst.T.reinit) inst.T.reinit(inst, ctx); }

// Message d'un autre joueur pour un élément : { id, t (ms serveur), ... }
export function messageElement(msg) {
  const inst = monde.elements[msg.id];
  if (inst && inst.T.reseau) inst.T.reseau(inst, msg, ctx);
}
