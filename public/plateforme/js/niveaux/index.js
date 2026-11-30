// Liste des niveaux proposés dans le menu, dans l'ordre d'affichage.
// Pour ajouter un niveau : créer son fichier dans ce dossier (voir aides.js) et l'ajouter ici.
import essai from "./essai.js";
import bacASable from "./bac-a-sable.js";

export const NIVEAUX = [essai, bacASable];

export function trouverNiveau(id) { return NIVEAUX.find((n) => n.id === id) || NIVEAUX[0]; }
