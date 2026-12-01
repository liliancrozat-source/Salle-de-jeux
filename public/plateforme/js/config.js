// Réglages du personnage et de la caméra (valeurs validées en test), constantes partagées.

export const LARG = 0.35;   // demi-largeur du perso (il fait 0,7 bloc de large)
export const HAUT = 1.6;    // hauteur du perso
export const PAS = 1 / 120; // pas fixe de la physique
export const COULEURS = [0xff8a1f, 0x3fa9ff, 0x4fcf5a, 0xff5fa8]; // une couleur par place dans la partie

export const DEFAUT = {
  vitesse: 7, accel: 45, frein: 55, airControle: 0.7, saut: 2.6, gravite: 38, chute: 1.6, chuteMax: 28,
  coyote: 0.10, tampon: 0.12, camDist: 7, camHaut: 1.2, sensi: 1, rotation: 14, camAuto: 0.6, camCote: 0.35,
  doubleSaut: 1.6, sprint: 1.6, doubleAppui: 0.3,
  murSaut: 2.2, murPousse: 6.5, murGlisse: 3.5, murBlocage: 0.18,
  accroche: 1, grimpe: 0.3
};

// [clé, libellé, unité, min, max, pas, aide]
export const CURSEURS = [
  ["vitesse", "Vitesse max", "blocs/s", 3, 14, 0.1, "Vitesse en courant."],
  ["accel", "Accélération", "", 10, 150, 1, "Plus c'est haut, plus il atteint vite sa vitesse max."],
  ["frein", "Freinage", "", 10, 150, 1, "Plus c'est bas, plus il glisse en lâchant la touche."],
  ["airControle", "Contrôle en l'air", "×", 0.2, 1, 0.05, "1 = on dirige autant en l'air qu'au sol."],
  ["saut", "Hauteur du saut", "blocs", 1, 6, 0.1, "Hauteur des pieds en gardant la touche appuyée."],
  ["gravite", "Gravité", "", 15, 100, 1, "Plus c'est haut, plus le saut est court et sec."],
  ["chute", "Chute plus rapide", "×", 1, 3, 0.05, "La descente est plus rapide que la montée (moins « flottant »)."],
  ["chuteMax", "Vitesse de chute max", "blocs/s", 10, 50, 0.5, ""],
  ["coyote", "Tolérance au bord", "s", 0, 0.25, 0.01, "On peut encore sauter un instant après avoir quitté une plateforme."],
  ["tampon", "Saut anticipé", "s", 0, 0.25, 0.01, "Un appui juste avant d'atterrir déclenche quand même le saut."],
  ["doubleSaut", "Hauteur du double saut", "blocs", 0, 4, 0.1, "Deuxième appui sur Espace en l'air. 0 = pas de double saut."],
  ["sprint", "Vitesse de sprint", "×", 1, 2.5, 0.05, "Double appui sur avancer, puis garde la touche enfoncée."],
  ["doubleAppui", "Délai du double appui", "s", 0.15, 0.5, 0.01, "Temps max entre les deux appuis pour déclencher le sprint."],
  ["murSaut", "Saut contre un mur : hauteur", "blocs", 0, 4, 0.1, "En l'air collé à un mur, Espace fait rebondir en s'éloignant du mur. 0 = désactivé."],
  ["murPousse", "Saut contre un mur : éjection", "blocs/s", 2, 12, 0.1, "À quelle vitesse le rebond t'écarte du mur."],
  ["murGlisse", "Glissade le long du mur", "blocs/s", 0.5, 28, 0.5, "Vitesse de chute max collé à un mur. Au maximum, on ne glisse plus du tout."],
  ["murBlocage", "Contrôle coupé après le rebond", "s", 0, 0.5, 0.01, "Un court instant sans diriger le perso après le rebond, pour ne pas revenir dans le mur tout de suite."],
  ["accroche", "Accroche au rebord", "", 0, 1, 1, "1 = activée : en l'air contre un bord à portée de mains, on s'y accroche. Espace pour monter, partir à l'opposé du mur pour lâcher."],
  ["grimpe", "Durée pour se hisser", "s", 0.1, 0.8, 0.01, "Temps pour monter sur le rebord après Espace."],
  ["rotation", "Vitesse de rotation du perso", "", 4, 30, 1, "À quelle vitesse il se tourne vers où il va."],
  ["camDist", "Distance de la caméra", "blocs", 3, 14, 0.1, ""],
  ["camHaut", "Hauteur de la caméra", "blocs", 0, 4, 0.1, "Au-dessus de la tête du perso."],
  ["sensi", "Sensibilité de la souris", "×", 0.2, 3, 0.05, ""],
  ["camCote", "Suivi sur les côtés", "", 0, 1, 0.05, "Quand tu vas à droite ou à gauche, la caméra tourne doucement : tu décris un arc. 0 = pas de suivi."],
  ["camAuto", "Caméra automatique", "", 0, 1, 0.05, "0 = la caméra ne bouge qu'à la souris. Plus c'est haut, plus elle se replace vite derrière le perso quand tu avances."]
];

const CLE = "bac3d-reglages";

// Objet unique, modifié en place : tous les modules lisent R.xxx au moment où ils en ont besoin.
export const R = Object.assign({}, DEFAUT);
try {
  const s = JSON.parse(localStorage.getItem(CLE) || "null");
  if (s) for (const k in DEFAUT) if (typeof s[k] === "number") R[k] = s[k];
} catch (e) {}

export function sauverReglages() { try { localStorage.setItem(CLE, JSON.stringify(R)); } catch (e) {} }
export function reglagesParDefaut() { Object.assign(R, DEFAUT); sauverReglages(); }
