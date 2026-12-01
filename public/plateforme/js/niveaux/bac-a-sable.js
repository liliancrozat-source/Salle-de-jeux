// Terrain plat pour essayer les mouvements et les nouveaux éléments, sans chrono ni arrivée.
export default {
  id: "bac-a-sable",
  nom: "Bac à sable",
  description: "Grand terrain plat avec des marches, des murs et quelques éléments pour tester.",
  construire(n) {
    const C = n.COUL;
    n.ambiance({ ciel: 0x9fc7ff, mer: -40 });
    n.vide(-25);
    n.depart(0, 0, 6);
    n.plat(0, 0, 0, 60, 60);

    // marches de 1, 2, 3 et 4 blocs
    [1, 2, 3, 4].forEach((h, i) => n.bloc(-14 + i * 4, 0, -10, 3, h, 3, C.pierre));
    n.texte("Marches : 1, 2, 3, 4 blocs (accroche-toi à la 4)", -8, 6, -8.5);

    // deux murs face à face (pour de futurs essais de saut contre un mur)
    n.bloc(10, 0, -24, 1, 9, 14, C.pierre);
    n.bloc(14, 0, -24, 1, 9, 14, C.pierre);
    n.texte("Rebondis d'un mur à l'autre pour monter", 12.5, 10.5, -17);
    n.plat(12.5, 9, -27, 5, 6, C.arrivee); // palier en haut du couloir

    // quelques éléments
    n.trampoline(-20, 1, 8, 3, 3, 8);
    n.texte("Trampoline", -20, 3.2, 8);
    n.mobile(20, 1, 10, 3, 3, { y: 6 }, 5);
    n.texte("Ascenseur", 20, 3.2, 12);
    [-20, -24, -28].forEach((z) => n.fragile(-20, 3, z, 2.5, 2.5));
    n.texte("Fragiles", -20, 5.2, -18);
  }
};
