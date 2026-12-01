// Registre des types d'éléments qu'on peut poser dans un niveau.
//
// Pour inventer un nouvel élément (tapis roulant, pièce, vent, bouton, porte, bateau...) :
//   1. créer un fichier dans ce dossier qui exporte un objet décrit ci-dessous ;
//   2. l'ajouter dans TYPES en bas de ce fichier ;
//   3. l'utiliser dans un niveau : n.ajouter({ type: "monType", ... }) ou une aide dans niveaux/aides.js.
//
// Un type d'élément est un objet avec ces fonctions (toutes facultatives sauf creer) :
//
//   creer(def, ctx)        Construit l'élément à partir de sa description (def) et renvoie l'instance.
//                          Une instance solide porte une boîte : x, y, z (coin bas), w, h, d et solide: true.
//                          Mettre mobile: true si la boîte bouge (elle reste alors hors de la grille de collisions).
//                          Mettre porteur: true si elle transporte le joueur posé dessus (dx, dy, dz = déplacement du pas).
//   maj(inst, dt, ctx)     Appelée à chaque pas de physique (120 fois par seconde).
//   anim(inst, dt, ctx)    Appelée à chaque image, pour ce qui n'est que visuel.
//   zone(inst, J, ctx)     Appelée à chaque pas pour les éléments non solides qui réagissent au joueur.
//   pose(inst, J, ctx)     Le joueur atterrit dessus. Renvoyer true pour annuler l'atterrissage (rebond...).
//   porte(inst, J, ctx)    Le joueur se tient dessus (à chaque pas).
//   reseau(inst, msg, ctx) Message reçu d'un autre joueur pour cet élément (voir ctx.emettre).
//   reinit(inst, ctx)      Le joueur recommence le niveau.
//
// ctx donne accès au monde : ctx.groupe (où ajouter les objets 3D), ctx.tempsPartage() (secondes, identique
// chez tous les joueurs), ctx.tempsServeur() (millisecondes, horloge du serveur), ctx.emettre(inst, msg)
// (prévenir les autres joueurs), ctx.signaler(nom, donnée) (prévenir la partie : checkpoint, arrivée...),
// ctx.touffes (positions des touffes d'herbe à dessiner).

import bloc from "./bloc.js";
import mobile from "./mobile.js";
import fragile from "./fragile.js";
import trampoline from "./trampoline.js";
import checkpoint from "./checkpoint.js";
import arrivee from "./arrivee.js";
import etiquette from "./etiquette.js";
import caisse from "./caisse.js";
import plaque from "./plaque.js";
import porte from "./porte.js";
import pente from "./pente.js";
import courant from "./courant.js";
import bateau from "./bateau.js";

export const TYPES = { bloc, mobile, fragile, trampoline, checkpoint, arrivee, etiquette, caisse, plaque, porte, pente, courant, bateau };
