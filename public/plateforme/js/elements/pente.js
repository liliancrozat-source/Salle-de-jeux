// Pente : un bloc dont le dessus monte ou descend en ligne droite (rampe, toboggan, lit de rivière...).
// def : x, z, w, d (emprise au sol), base (hauteur du dessous), haut1 / haut2 (hauteur du dessus au début
// et à la fin), axe : "z" (la pente suit z, par défaut) ou "x".
// Le joueur marche dessus en montant ou en descendant ; sur les côtés plus hauts que lui, c'est un mur.
import { maillageBloc } from "../rendu.js";

export function hauteurPente(b, x, z) {
  const t = b.axe === "x" ? (x - b.x) / b.w : (z - b.z) / b.d;
  return b.haut1 + (b.haut2 - b.haut1) * Math.max(0, Math.min(1, t));
}

export default {
  creer(def, ctx) {
    const haut = Math.max(def.haut1, def.haut2);
    const inst = { def, x: def.x, y: def.base, z: def.z, w: def.w, h: haut - def.base, d: def.d, solide: true, pente: true,
      haut1: def.haut1, haut2: def.haut2, axe: def.axe || "z", dx: 0, dy: 0, dz: 0 };
    inst.hauteur = (x, z) => hauteurPente(inst, x, z);
    // une boîte dont on remonte les sommets du dessus à la hauteur de la pente
    const m = maillageBloc(def.w, 1, def.d, def.aspect || "herbe");
    const pos = m.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const lx = pos.getX(i), lz = pos.getZ(i);
      pos.setY(i, pos.getY(i) > 0 ? inst.hauteur(def.x + def.w / 2 + lx, def.z + def.d / 2 + lz) : def.base);
    }
    pos.needsUpdate = true;
    m.geometry.computeVertexNormals();
    m.geometry.computeBoundingSphere(); m.geometry.computeBoundingBox();
    m.position.set(def.x + def.w / 2, 0, def.z + def.d / 2);
    ctx.groupe.add(m); ctx.obstacles.push(m);
    inst.mesh = m;
    return inst;
  }
};
