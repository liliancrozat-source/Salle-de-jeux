// Checkpoint : un drapeau qu'on valide en passant à côté. Le numéro 0 est le point de départ (sans drapeau).
const GRIS = 0xb0b0b0, VERT = 0x5fdc6e;
const geoMat = new THREE.CylinderGeometry(0.06, 0.06, 2.2, 8), geoTissu = new THREE.BoxGeometry(0.9, 0.55, 0.05);

export default {
  creer(def, ctx) {
    const inst = { def, index: def.index, x: def.x, y: def.y, z: def.z, tissu: null };
    if (def.index > 0 && def.drapeau !== false) {
      const g = new THREE.Group();
      const mat = new THREE.Mesh(geoMat.clone(), new THREE.MeshLambertMaterial({ color: 0xdddddd })); mat.position.y = 1.1; mat.castShadow = true; g.add(mat);
      inst.tissu = new THREE.Mesh(geoTissu.clone(), new THREE.MeshLambertMaterial({ color: GRIS })); inst.tissu.position.set(0.48, 1.9, 0); inst.tissu.castShadow = true; g.add(inst.tissu);
      g.position.set(def.x + 1.2, def.y, def.z);
      ctx.groupe.add(g);
    }
    return inst;
  },
  zone(inst, J, ctx) {
    if (inst.index > 0 && Math.abs(J.p.y - inst.y) < 1.5 && Math.hypot(J.p.x - inst.x, J.p.z - inst.z) < 2.6) ctx.signaler("checkpoint", inst);
  },
  allumer(inst, oui) { if (inst.tissu) inst.tissu.material.color.set(oui ? VERT : GRIS); },
  reinit(inst) { if (inst.tissu) inst.tissu.material.color.set(GRIS); }
};
