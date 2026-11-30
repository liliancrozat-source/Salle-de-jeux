// Arrivée : une arche à damier. On finit le niveau en se posant à côté.
let texArche = null;

export default {
  creer(def, ctx) {
    const inst = { def, x: def.x, y: def.y, z: def.z };
    const g = new THREE.Group(), m = new THREE.MeshLambertMaterial({ color: 0x22252f });
    const p1 = new THREE.Mesh(new THREE.BoxGeometry(0.3, 3, 0.3), m); p1.position.set(-2, 1.5, 0); p1.castShadow = true; g.add(p1);
    const p2 = p1.clone(); p2.position.x = 2; g.add(p2);
    if (!texArche) {
      const c = document.createElement("canvas"); c.width = 256; c.height = 64; const k = c.getContext("2d");
      for (let i = 0; i < 16; i++) for (let j = 0; j < 4; j++) { k.fillStyle = (i + j) % 2 ? "#111" : "#fff"; k.fillRect(i * 16, j * 16, 16, 16); }
      texArche = new THREE.CanvasTexture(c); texArche.encoding = THREE.sRGBEncoding; texArche.userData.partage = true;
    }
    const ban = new THREE.Mesh(new THREE.BoxGeometry(4.3, 0.7, 0.2), new THREE.MeshLambertMaterial({ map: texArche })); ban.position.y = 3; g.add(ban);
    g.position.set(def.x, def.y, def.z + 1.5);
    if (def.angle) g.rotation.y = def.angle;
    ctx.groupe.add(g);
    return inst;
  },
  zone(inst, J, ctx) {
    if (J.sol && Math.abs(J.p.y - inst.y) < 0.2 && Math.hypot(J.p.x - inst.x, J.p.z - inst.z) < 3) ctx.signaler("arrivee", inst);
  }
};
