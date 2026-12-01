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

    // --- Rivière et bateau (côté droit) : on monte l'escalier, on saute dans le bateau ---
    // Profil irrégulier : calme, raide, presque plat, petite remontée, raide, puis calme jusqu'au bout.
    n.riviere(23, 8, [[-26, 6.4], [-19, 5.9], [-12, 4.3], [-5, 3.9], [1, 4.15], [8, 2.4], [15, 1.5], [22, 0.6], [30, 0]]);
    n.bloc(22, 0, -31, 10, 7, 5);                                    // quai (même hauteur que le haut de l'escalier) en haut de la rivière
    for (let i = 1; i <= 7; i++) n.bloc(14 + i, 0, -31, 1, i, 4);   // escalier pour y monter
    n.bloc(22, 0, 30, 10, 1.6, 1, C.pierre);                         // butée au bout de la rivière
    n.bateau(27, -23, 26.5);
    n.texte("Saute dans le bateau !", 27, 10, -26);

    // --- Objets coop (derrière le départ) : plaques, portes, caisses ---
    n.texte("Retourne-toi : portes et caisses", 0, 2.6, 9);
    const P = C.pierre, H = 7;
    // façade avec deux portes, salle du fond séparée en deux
    n.bloc(-12, 0, 20, 3.5, H, 1, P); n.bloc(-6.5, 0, 20, 13, H, 1, P); n.bloc(8.5, 0, 20, 3.5, H, 1, P);
    n.bloc(-8.5, 3, 20, 2, H - 3, 1, P); n.bloc(6.5, 3, 20, 2, H - 3, 1, P);    // au-dessus des portes
    n.bloc(-12, 0, 27, 24, H, 1, P); n.bloc(-12, 0, 21, 1, H, 6, P); n.bloc(11, 0, 21, 1, H, 6, P); n.bloc(-0.5, 0, 21, 1, H, 6, P);
    // porte A : une plaque, un poids suffit
    n.plaque(-7.5, 0, 15, 2, 2, "A", 1);
    n.porte(-8.5, 0, 20, 2, 3, 1, "A");
    n.caisse(-3, 0, 13);
    n.texte("Plaque A", -7.5, 2.2, 15);
    n.texte("Porte A ouverte !", -6, 2.5, 24);
    // porte B : il faut deux poids (deux joueurs, ou un joueur et une caisse)
    n.plaque(7.5, 0, 15, 2, 2, "B", 2);
    n.porte(6.5, 0, 20, 2, 3, 1, "B");
    n.caisse(3, 0, 13);
    n.texte("Plaque B : il faut 2 poids", 7.5, 2.2, 15);
    n.texte("Porte B ouverte !", 6, 2.5, 24);
  }
};
