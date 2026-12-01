// Courant d'eau peu profonde : on y marche plus lentement et l'eau nous entraîne.
// def : x, z, w, d (emprise), surf1 / surf2 (hauteur de la surface au début et à la fin), axe "z" ou "x",
// force (vitesse du courant en blocs/s). Le courant va du côté le plus haut vers le plus bas
// (sens: 1 ou -1 pour le forcer sur de l'eau plate).
let texEau = null;
function texture() {
  if (texEau) return texEau;
  const c = document.createElement("canvas"); c.width = 128; c.height = 256; const k = c.getContext("2d");
  k.fillStyle = "#3f8fd8"; k.fillRect(0, 0, 128, 256);
  for (let i = 0; i < 40; i++) {
    const y = (i * 53) % 256, x = (i * 37) % 128;
    k.strokeStyle = i % 3 ? "rgba(170,220,255,.55)" : "rgba(255,255,255,.7)"; k.lineWidth = 2;
    k.beginPath(); k.moveTo(x, y); k.quadraticCurveTo(x + 10, y - 4, x + 22, y); k.stroke();
  }
  texEau = new THREE.CanvasTexture(c);
  texEau.encoding = THREE.sRGBEncoding; texEau.wrapS = texEau.wrapT = THREE.RepeatWrapping; texEau.userData.partage = true;
  return texEau;
}

export default {
  creer(def, ctx) {
    const axe = def.axe || "z";
    const inst = { def, x: def.x, z: def.z, w: def.w, d: def.d, axe, surf1: def.surf1, surf2: def.surf2, force: def.force != null ? def.force : 3.5 };
    const sens = def.sens || (def.surf2 < def.surf1 ? 1 : def.surf2 > def.surf1 ? -1 : 1); // +1 = vers la fin
    inst.dir = axe === "x" ? { x: sens, z: 0 } : { x: 0, z: sens };
    // surface : un quadrilatère incliné, texture qui défile dans le sens du courant
    const x0 = def.x, x1 = def.x + def.w, z0 = def.z, z1 = def.z + def.d, s1 = def.surf1, s2 = def.surf2;
    const p = axe === "x" ? [x0, s1, z0, x1, s2, z0, x0, s1, z1, x1, s2, z1] : [x0, s1, z0, x1, s1, z0, x0, s2, z1, x1, s2, z1];
    const long = axe === "x" ? def.w : def.d, larg = axe === "x" ? def.d : def.w;
    const uv = axe === "x" ? [0, 0, 0, long / 4, larg / 4, 0, larg / 4, long / 4] : [0, 0, larg / 4, 0, 0, long / 4, larg / 4, long / 4];
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex([0, 2, 1, 1, 2, 3]);
    g.computeVertexNormals();
    const tex = texture().clone(); tex.needsUpdate = true;
    inst.tex = tex;
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: tex, transparent: true, opacity: 0.78, depthWrite: false, side: THREE.DoubleSide }));
    m.renderOrder = 2;
    ctx.groupe.add(m);
    inst.mesh = m; inst.sens = sens;
    return inst;
  },
  surface(inst, x, z) {
    const t = inst.axe === "x" ? (x - inst.x) / inst.w : (z - inst.z) / inst.d;
    return inst.surf1 + (inst.surf2 - inst.surf1) * Math.max(0, Math.min(1, t));
  },
  zone(inst, J) {
    const p = J.p;
    if (J.sol && J.support && J.support.parent) return; // dans un bateau : c'est le bateau qui avance, pas nous
    if (p.x < inst.x || p.x > inst.x + inst.w || p.z < inst.z || p.z > inst.z + inst.d) return;
    const s = inst.T.surface(inst, p.x, p.z);
    if (p.y > s || p.y < s - 2.5) return;
    J.dansEau = true;
    J.courantX += inst.dir.x * inst.force; J.courantZ += inst.dir.z * inst.force;
  },
  anim(inst, dt) {
    // l'eau défile à la vitesse du courant
    const v = inst.force * dt / 4 * inst.sens;
    if (inst.axe === "x") inst.tex.offset.y -= v; else inst.tex.offset.y -= v;
  }
};
