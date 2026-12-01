// Point d'entrée : relie les modules entre eux et fait tourner la boucle de jeu.
//
//   config.js     réglages du perso et de la caméra, constantes
//   entrees.js    clavier et souris
//   joueur.js     physique du joueur local
//   camera.js     caméra à la 3e personne
//   monde.js      chargement d'un niveau, grille de collisions, vie des éléments
//   elements/     un fichier par type d'élément (bloc, mobile, fragile, trampoline...)
//   niveaux/      un fichier par niveau, écrit avec les aides de niveaux/aides.js
//   partie.js     chrono, checkpoints, arrivée, record
//   reseau.js     coop en ligne (relais du serveur)
//   autres.js     affichage et collisions des autres joueurs
//   bonhomme.js   le personnage (modèle et animation)
//   rendu.js      scène, lumière, textures, matières partagées
//   effets.js     ombre, anneau de double saut, écrasement
//   hud.js        textes par-dessus le jeu, panneau des réglages
//   menu.js       menu de départ et touche M
import { PAS, COULEURS } from "./config.js";
import { moteur, scene, cam, suivreSoleil } from "./rendu.js";
import { entrees, sur, directions, tientSaut, relacher, libererSouris } from "./entrees.js";
import { vue, majCamera, placerDerriere } from "./camera.js";
import { monde, charger, majMonde, animerMonde, brancherEmetteur, messageElement, brancherIdentite, brancherCorps } from "./monde.js";
import { Joueur } from "./joueur.js";
import { creerBonhomme, animerBonhomme, changerCouleur } from "./bonhomme.js";
import { majEffets, lancerAnneau } from "./effets.js";
import { partie, surPartie, recommencer, avancerTemps, demarrerChrono, pointDeReapparition } from "./partie.js";
import { NET, surReseau, envoyerEtat, envoyerEvt, choisirNiveau, enLigne } from "./reseau.js";
import { ajouterAutre, retirerAutre, retirerTous, idsAutres, recevoirEtat, majAutres, afficherAutres, boites } from "./autres.js";
import { majHud, annonce, afficherFin, cacherFin, afficherNiveau, majClic, basculerReglages, reglagesOuverts, majJoueurs } from "./hud.js";
import { initMenu, ouvrirMenu, fermerMenu, menuOuvert, majMenu } from "./menu.js";
import { trouverNiveau } from "./niveaux/index.js";
import { lireLocal } from "./outils.js";
import { jouer, glissade, positionEcoute } from "./son.js";
import { surMonde } from "./monde.js";
import { quandSautAutre } from "./autres.js";

const J = new Joueur();
const MOI = creerBonhomme(COULEURS[0]);
scene.add(MOI.g);
let aJoue = false;

// ---------- Niveau ----------
function lancer(id) {
  charger(trouverNiveau(id));
  afficherNiveau();
  recommencerLocal();
}
function recommencerLocal() {
  recommencer();
  const c = monde.checkpoints[0];
  J.placer(c.x, c.y, c.z, c.def.angle != null ? c.def.angle : Math.PI);
  placerDerriere(J.angle);
  cacherFin();
}
J.surSon = (nom, force) => jouer(nom, { force });
surMonde("son", (s) => jouer(s.nom, s));
quandSautAutre((x, y, z) => jouer("saut", { x, y, z }));
positionEcoute(J.p);
J.surChute = () => { jouer("chute"); partie.chutes++; const c = pointDeReapparition(); J.placer(c.x, c.y, c.z); };
J.surDoubleSaut = (j) => lancerAnneau(j.p);
J.surSautMural = (j) => lancerAnneau(j.p);
surPartie("checkpoint", (i) => { annonce("Checkpoint " + i + " !"); jouer("checkpoint"); });
surPartie("arrivee", (t) => { jouer("arrivee"); afficherFin(t); libererSouris(); });

// ---------- Réseau ----------
brancherEmetteur(envoyerEvt);
brancherIdentite(() => (enLigne() && NET.moi) || "solo");
// Pieds de tous les corps qui pèsent (joueurs et caisses) : utilisé par les plaques de pression.
const corps = [];
brancherCorps(() => {
  corps.length = 0;
  corps.push({ x: J.p.x, y: J.p.y, z: J.p.z, local: true });
  for (const b of boites) corps.push({ x: b.cx, y: b.y, z: b.cz });
  for (const e of monde.mobiles) if (e.type === "caisse") corps.push({ x: e.x + e.w / 2, y: e.y, z: e.z + e.d / 2, caisse: true });
  return corps;
});
surReseau("evt", messageElement);
surReseau("etat", (id, m) => recevoirEtat(id, m.e, m.t));
surReseau("joueurs", (liste) => {
  const ids = {};
  liste.forEach((j) => {
    ids[j.id] = 1;
    if (j.id === NET.moi) changerCouleur(MOI, COULEURS[j.slot % 4]); else ajouterAutre(j, NET.moi);
  });
  idsAutres().forEach((id) => { if (!ids[id]) retirerAutre(id); });
  if (!enLigne()) { retirerTous(); changerCouleur(MOI, COULEURS[0]); }
  majJoueurs(); majMenu();
});
surReseau("niveau", (id) => { lancer(id); annonce(trouverNiveau(id).nom); majMenu(); });
surReseau("ping", majJoueurs);
surReseau("perdu", (msg) => { retirerTous(); changerCouleur(MOI, COULEURS[0]); majJoueurs(); annonce(msg); });

// ---------- Menu ----------
initMenu({
  jouer: (id) => lancer(id),
  lancerPourTous: (id) => choisirNiveau(id),
  quitte: () => { retirerTous(); changerCouleur(MOI, COULEURS[0]); majJoueurs(); },
  annonce,
  reglages: () => { if (!reglagesOuverts()) basculerReglages(); },
  ouvert: (oui) => {
    entrees.actif = !oui;
    if (oui) { relacher(); libererSouris(); }
    majClic(!oui && !aJoue && !entrees.verrou);
  }
});

// ---------- Commandes ----------
sur("saut", () => J.appuiSaut());
sur("avancer", () => J.appuiAvancer());
sur("courir", () => J.appuiCourir());
sur("avancerLache", () => J.lacherAvancer());
sur("jeu", () => { demarrerChrono(); if (!aJoue) { aJoue = true; majClic(false); } });
sur("clicJeu", () => { if (!aJoue && entrees.actif) { aJoue = true; majClic(false); } });
sur("verrou", (v) => majClic(!v && !aJoue && entrees.actif));
// Échap (ou M) : ouvre / ferme le menu. Avec la souris capturée, le navigateur peut envoyer
// à la fois la libération de la souris et la touche : on ne compte qu'un seul Échap.
let dernierEchap = 0;
function basculerMenu() {
  const t = performance.now(); if (t - dernierEchap < 400) return; dernierEchap = t;
  if (reglagesOuverts()) { basculerReglages(); return; }
  menuOuvert() ? fermerMenu() : ouvrirMenu();
}
sur("echap", basculerMenu);
sur("touche", (code) => {
  if (code === "KeyM") { basculerMenu(); return; }
  if (menuOuvert()) return;
  if (code === "Tab") { if (basculerReglages()) libererSouris(); }
  else if (code === "KeyR") recommencerLocal();
});

// ---------- Boucle ----------
function etape(dt) {
  majMonde(dt);
  majAutres();
  J.etape(dt, directions(), tientSaut(), vue.yaw, boites);
  avancerTemps(dt);
}
let acc = 0, prec = performance.now();
function boucle(t) {
  const dt = Math.min(0.1, (t - prec) / 1000); prec = t;
  acc += dt;
  while (acc >= PAS) { etape(PAS); acc -= PAS; }
  MOI.g.position.copy(J.p); MOI.g.rotation.y = J.angle;
  const phaseAvant = MOI.phase;
  animerBonhomme(MOI, Math.hypot(J.v.x, J.v.z), J.sol, J.v.y, J.sprint, dt, J.accroche || J.grimpe ? "accroche" : J.glisse ? "mur" : null);
  // un bruit de pas à chaque pied posé
  if (J.sol && Math.hypot(J.v.x, J.v.z) > 1 && Math.floor(MOI.phase / Math.PI) !== Math.floor(phaseAvant / Math.PI)) jouer("pas");
  glissade(J.glisse && entrees.actif);
  majEffets(J, MOI, dt);
  afficherAutres(dt);
  animerMonde(dt);
  envoyerEtat(J);
  suivreSoleil(J.p);
  majCamera(J, monde.obstacles, dt);
  majHud(J);
  moteur.render(scene, cam);
  requestAnimationFrame(boucle);
}

// Le niveau tourne derrière le menu dès l'ouverture de la page.
lancer(lireLocal("pf-niveau", "essai"));
ouvrirMenu(false);
requestAnimationFrame(boucle);

// Accès pour les tests automatiques et le débogage dans la console.
window.__pf = { J, monde, partie, NET, vue, tp: (x, y, z) => { J.p.set(x, y, z); J.v.set(0, 0, 0); }, lancer,
  // un pas de jeu complet avec des commandes simulées (tests automatiques)
  pas: (dirs, tient, yaw) => { majMonde(PAS); majAutres(); J.etape(PAS, dirs, !!tient, yaw, boites); avancerTemps(PAS); } };
