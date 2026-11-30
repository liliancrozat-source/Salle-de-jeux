// Niveau d'essai : sert à tester les sensations. Il ne sera pas dans la version finale.
export default {
  id: "essai",
  nom: "Niveau d'essai",
  description: "Plateformes mobiles, fragiles, saut au sprint et tour à gravir.",
  construire(n) {
    const C = n.COUL;
    n.ambiance({ ciel: 0x9fc7ff, mer: -40 });
    n.vide(-25);
    n.depart(0, 0, 0);

    // A. On avance au-dessus du vide
    n.plat(0, 0, 0, 8, 8);
    n.plat(0, 0, -9, 4, 4); n.plat(0, 0, -16, 3, 3); n.plat(0, 1, -22, 3, 3); n.plat(0, 2, -28, 3, 3);
    n.mobile(0, 2, -35, 3, 3, { z: -8 }, 5);                 // traverse le grand trou
    n.plat(0, 2, -48, 6, 6);
    n.checkpoint(0, 2, -48);
    n.texte("Plateforme mobile", 0, 4.2, -31);

    // B. Plateformes fragiles puis saut au sprint
    [-54, -58, -62, -66].forEach((z) => n.fragile(0, 2, z, 2.2, 2.2));
    n.plat(0, 2, -72, 5, 5);
    n.plat(0, 2, -83.5, 5, 6);                                // écart de 6 : il faut sprinter (ou double sauter)
    n.checkpoint(0, 2, -83.5);
    n.texte("Fragiles : ne traîne pas !", 0, 4.2, -52);
    n.texte("Écart de 6 : sprinte (Z Z) !", 0, 4.2, -76);

    // C. L'ascension autour de la tour
    n.plat(0, 2, -92, 4, 4);
    n.bloc(-2, -12, -102, 4, 36, 4, C.tour);                 // la tour (dessus à 24)
    const R = 4.25;
    const spirale = (k) => { const a = k * Math.PI / 3; return [Math.sin(a) * R, -100 + Math.cos(a) * R]; };
    const pose = (k, haut) => { const [x, z] = spirale(k); n.plat(x, haut, z, 2.5, 2.5); };
    pose(0, 4); pose(1, 6); pose(2, 8); pose(3, 10);
    let [x, z] = spirale(4); n.trampoline(x, 10, z, 2.5, 2.5, 8.5); n.texte("Trampoline", x, 12, z);
    [x, z] = spirale(5); n.plat(x, 17, z, 2.5, 2.5); n.checkpoint(x, 17, z);
    [x, z] = spirale(6); n.mobile(x, 17, z, 2.5, 2.5, { y: 8.5 }, 6); n.texte("Ascenseur", x, 19.5, z);
    n.plat(0, 25, -100, 6, 6, C.arrivee);                    // arrivée, posée sur la tour
    n.arrivee(0, 25, -100);
  }
};
