// Horloge commune : l'écart avec l'horloge du serveur est mesuré par le module réseau.
// En solo l'écart reste à 0 et tout marche pareil.
export const horloge = { decalage: 0 };

// Millisecondes, identiques chez tous les joueurs (à quelques ms près).
export function tempsServeur() { return Date.now() + horloge.decalage; }

// Secondes qui tournent sur une heure : sert à caler les plateformes mobiles chez tout le monde.
export function tempsPartage() { return (tempsServeur() % 3600000) / 1000; }
