// Plaque de pression : enfoncée tant qu'il y a assez de poids dessus (joueurs ou caisses).
// poids : nombre de corps nécessaires (2 = il faut être deux). lien : nom partagé avec les portes qu'elle commande.
// Chaque joueur la calcule à partir des positions qu'il voit : pas besoin de message réseau.
const ROUGE = 0xe0524a, VERT = 0x5fdc6e;

export default {
  creer(def, ctx) {
    const inst = { def, x: def.x, y: def.y, z: def.z, w: def.w, d: def.d, lien: def.lien, poids: def.poids || 1, appuye: false, n: 0 };
    const socle = new THREE.Mesh(new THREE.BoxGeometry(def.w + 0.3, 0.06, def.d + 0.3), new THREE.MeshLambertMaterial({ color: 0x3a3f52 }));
    socle.position.set(def.x + def.w / 2, def.y + 0.03, def.z + def.d / 2); socle.receiveShadow = true;
    inst.dessus = new THREE.Mesh(new THREE.BoxGeometry(def.w, 0.14, def.d), new THREE.MeshLambertMaterial({ color: ROUGE }));
    inst.dessus.position.set(def.x + def.w / 2, def.y + 0.1, def.z + def.d / 2); inst.dessus.castShadow = true;
    ctx.groupe.add(socle, inst.dessus);
    return inst;
  },
  maj(inst, dt, ctx) {
    let n = 0;
    for (const c of ctx.corps()) {
      if (c.x > inst.x - 0.2 && c.x < inst.x + inst.w + 0.2 && c.z > inst.z - 0.2 && c.z < inst.z + inst.d + 0.2 && c.y > inst.y - 0.3 && c.y < inst.y + 0.45) n++;
    }
    inst.n = n;
    const appuye = n >= inst.poids;
    if (appuye !== inst.appuye) {
      inst.appuye = appuye;
      inst.dessus.material.color.set(appuye ? VERT : ROUGE);
      ctx.signaler("son", { nom: appuye ? "clic" : "declic", x: inst.x, y: inst.y, z: inst.z });
    }
    const cible = inst.y + (appuye ? 0.03 : 0.1);
    inst.dessus.position.y += (cible - inst.dessus.position.y) * Math.min(1, dt * 20);
  }
};
