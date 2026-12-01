// Outils pour écrire un niveau. Un niveau est un fichier qui exporte :
//   { id, nom, description, construire(n) }
// construire(n) pose les éléments avec les fonctions ci-dessous. Tout est en blocs (1 unité = 1 bloc),
// y vers le haut, et le joueur part vers -z (vers le fond de l'écran) avec la caméra derrière lui.
//
// Le résultat est une simple liste de descriptions ({ type, x, y, z, ... }) : un futur éditeur de niveaux
// pourra produire exactement la même chose en JSON.

export const COUL = {
  mobile: "#7cc4ff", fragile: "#f2a35e", trampoline: "#ff6fae", tour: "#a690e8", arrivee: "#ffd84d", pierre: "#b9b4a8"
};

export function fabriquer(niveau) {
  const elements = [];
  let nbCheckpoints = 0, ambiance = {}, vide = -25;
  const n = {
    COUL,
    // Ajout brut d'un élément de n'importe quel type (voir elements/index.js).
    ajouter(def) { elements.push(def); return def; },
    // Bloc par son coin bas (x, y, z) et sa taille. aspect : "herbe" ou une couleur.
    bloc(x, y, z, w, h, d, aspect) { return n.ajouter({ type: "bloc", x, y, z, w, h, d, aspect: aspect || "herbe" }); },
    // Plateforme centrée en (cx, cz), dont le dessus est à la hauteur « haut ». Épaisseur 1 par défaut.
    plat(cx, haut, cz, w, d, aspect, epaisseur) {
      const h = epaisseur || 1;
      return n.bloc(cx - w / 2, haut - h, cz - d / 2, w, h, d, aspect);
    },
    // Plateforme qui fait l'aller-retour : mouv = {x, y, z} déplacement total, periode en secondes.
    mobile(cx, haut, cz, w, d, mouv, periode, options) {
      return n.ajouter(Object.assign({ type: "mobile", x: cx - w / 2, y: haut - 1, z: cz - d / 2, w, h: 1, d, mouv, periode }, options));
    },
    fragile(cx, haut, cz, w, d, options) {
      return n.ajouter(Object.assign({ type: "fragile", x: cx - w / 2, y: haut - 1, z: cz - d / 2, w, h: 1, d }, options));
    },
    // force = hauteur atteinte en blocs
    trampoline(cx, haut, cz, w, d, force, options) {
      return n.ajouter(Object.assign({ type: "trampoline", x: cx - w / 2, y: haut - 1, z: cz - d / 2, w, h: 1, d, force }, options));
    },
    // Point de départ (= checkpoint 0). angle : direction du regard au départ (π = vers -z).
    depart(x, y, z, angle) { n.ajouter({ type: "checkpoint", index: 0, x, y, z, angle: angle == null ? Math.PI : angle }); nbCheckpoints = Math.max(nbCheckpoints, 1); },
    // Checkpoints numérotés dans l'ordre où on les pose.
    checkpoint(x, y, z) { if (!nbCheckpoints) nbCheckpoints = 1; return n.ajouter({ type: "checkpoint", index: nbCheckpoints++, x, y, z }); },
    arrivee(x, y, z, angle) { return n.ajouter({ type: "arrivee", x, y, z, angle: angle || 0 }); },
    // Caisse à pousser, centrée en (cx, cz), posée à la hauteur « haut ». taille : côté en blocs.
    caisse(cx, haut, cz, taille) { const t = taille || 1; return n.ajouter({ type: "caisse", x: cx - t / 2, y: haut, z: cz - t / 2, w: t, h: t, d: t }); },
    // Plaque de pression posée sur le sol à la hauteur « haut ». lien : nom des portes qu'elle ouvre.
    // poids : nombre de joueurs ou de caisses nécessaires.
    plaque(cx, haut, cz, w, d, lien, poids) { return n.ajouter({ type: "plaque", x: cx - w / 2, y: haut, z: cz - d / 2, w, d, lien, poids: poids || 1 }); },
    // Porte par son coin bas. Elle monte quand ses plaques sont enfoncées. options : { toutes: true }
    porte(x, y, z, w, h, d, lien, options) { return n.ajouter(Object.assign({ type: "porte", x, y, z, w, h, d, lien }, options)); },
    texte(texte, x, y, z) { return n.ajouter({ type: "etiquette", texte, x, y, z }); },
    // { ciel, brouillard: [début, fin], mer: hauteur ou null, couleurMer }
    ambiance(a) { ambiance = a; },
    // Hauteur sous laquelle on retombe au dernier checkpoint.
    vide(y) { vide = y; }
  };
  niveau.construire(n);
  if (!elements.some((e) => e.type === "checkpoint" && e.index === 0)) elements.unshift({ type: "checkpoint", index: 0, x: 0, y: 0, z: 0, angle: Math.PI });
  return { elements, ambiance, vide };
}
