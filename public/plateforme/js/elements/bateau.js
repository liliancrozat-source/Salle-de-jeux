// Bateau : amarré en haut d'une rivière, il part dès qu'un joueur monte dedans et descend au fil du courant
// (plus vite dans les passages raides). Arrivé en bas, il attend puis revient au quai.
// Son trajet ne dépend que de l'heure de départ (horloge du serveur) : tous les joueurs le voient au même
// endroit sans s'envoyer sa position. Pour l'instant il n'y a pas de rames : il suit le milieu de la rivière.
const DT = 1 / 60, DEMARRAGE = 1.5; // secondes pour prendre sa vitesse

function boite(x, y, z, w, h, d) { return { x, y, z, w, h, d, ox: x, oy: y, oz: z, solide: true, porteur: true, mobile: true, dx: 0, dy: 0, dz: 0 }; }

// Trajet calculé une fois : position z à chaque 1/60 s depuis le départ.
function calculerTrajet(inst, ctx) {
  const courants = ctx.elements.filter((e) => e.type === "courant");
  const dans = (z) => courants.find((c) => inst.cx >= c.x && inst.cx <= c.x + c.w && z >= c.z && z <= c.z + c.d);
  inst.surface = (z) => { const c = dans(z); return c ? c.T.surface(c, inst.cx, z) : inst.dernierSurf; };
  const vitesse = (z) => { let s = 0, n = 0; for (let k = -2; k <= 2; k++) { const c = dans(z + k); if (c) { s += c.force; n++; } } return n ? s / n : 0; };
  const zs = [inst.cz];
  let z = inst.cz, t = 0;
  while (z < inst.zFin && zs.length < 60 * 300) {
    t += DT;
    const v = Math.max(0.3, vitesse(z)) * Math.min(1, t / DEMARRAGE);
    z = Math.min(inst.zFin, z + v * DT);
    zs.push(z);
  }
  inst.trajet = zs;
  inst.duree = (zs.length - 1) * DT;
}

export default {
  creer(def, ctx) {
    const L = def.largeur || 3.2, D = def.longueur || 5, BORD = 0.7, EP = 0.2;
    const inst = { def, cx: def.cx, cz: def.cz, zFin: def.zFin, retour: def.retour != null ? def.retour : 5, L, D, T0: null, trajet: null, dernierSurf: 0 };
    // morceaux solides, en coordonnées relatives au coin arrière gauche du fond
    inst.parties = [
      boite(0, 0, 0, L, 0.5, D),                 // fond (dessus à 0,5)
      boite(0, 0.5, 0, EP, BORD, D),             // bord gauche
      boite(L - EP, 0.5, 0, EP, BORD, D),        // bord droit
      boite(EP, 0.5, 0, L - 2 * EP, BORD, EP),   // arrière
      boite(EP, 0.5, D - EP, L - 2 * EP, BORD, EP) // avant
    ];
    // visuel
    const g = new THREE.Group(), bois = new THREE.MeshLambertMaterial({ color: 0xa8703f }), fonce = new THREE.MeshLambertMaterial({ color: 0x74481f });
    inst.parties.forEach((p, i) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(p.w, p.h, p.d), i ? fonce : bois);
      m.position.set(p.x + p.w / 2, p.y + p.h / 2, p.z + p.d / 2); m.castShadow = true; m.receiveShadow = true; g.add(m);
    });
    // proue : un biseau de la hauteur de la coque, pointé vers l'aval (+z)
    const forme = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(L, 0), new THREE.Vector2(L / 2, -1.3)]);
    const geo = new THREE.ExtrudeGeometry(forme, { depth: 0.5 + BORD, bevelEnabled: false });
    geo.rotateX(-Math.PI / 2);
    const proue = new THREE.Mesh(geo, bois); proue.position.set(0, 0, D); proue.castShadow = true; g.add(proue);
    ctx.groupe.add(g);
    inst.groupe = g;
    return inst;
  },
  maj(inst, dt, ctx) {
    if (!inst.trajet) calculerTrajet(inst, ctx);
    const maintenant = ctx.tempsServeur();
    // départ : le joueur local vient de se poser dans le bateau amarré
    if (inst.T0 == null) {
      const fond = inst.parties[0], haut = fond.y + fond.h;
      for (const c of ctx.corps()) {
        if (c.local && c.x > fond.x && c.x < fond.x + fond.w && c.z > fond.z && c.z < fond.z + fond.d && Math.abs(c.y - haut) < 0.15) {
          inst.T0 = maintenant;
          ctx.emettre(inst, { a: "depart" });
          ctx.signaler("son", { nom: "plouf", x: c.x, y: c.y, z: c.z });
          break;
        }
      }
    }
    // position sur le trajet
    let z = inst.cz;
    if (inst.T0 != null) {
      const t = (maintenant - inst.T0) / 1000;
      if (t < inst.duree) { const k = t / DT, i = Math.floor(k); z = inst.trajet[i] + (inst.trajet[Math.min(i + 1, inst.trajet.length - 1)] - inst.trajet[i]) * (k - i); }
      else if (t < inst.duree + inst.retour) z = inst.zFin;
      else inst.T0 = null; // retour au quai
    }
    const surf = inst.surface(z + inst.D / 2); inst.dernierSurf = surf;
    const ox = inst.cx - inst.L / 2, oy = surf - 0.3, oz = z - inst.D / 2;
    for (const p of inst.parties) {
      const nx = ox + p.ox, ny = oy + p.oy, nz = oz + p.oz;
      const saut = Math.abs(nx - p.x) + Math.abs(ny - p.y) + Math.abs(nz - p.z) > 3; // retour au quai : on ne transporte personne
      p.dx = saut ? 0 : nx - p.x; p.dy = saut ? 0 : ny - p.y; p.dz = saut ? 0 : nz - p.z;
      p.x = nx; p.y = ny; p.z = nz;
    }
    inst.groupe.position.set(ox, oy, oz);
  },
  reseau(inst, msg) {
    if (msg.a === "depart" && inst.T0 == null) inst.T0 = msg.t;
  }
};
