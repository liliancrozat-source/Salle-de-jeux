// Panneau de texte flottant (indications dans le niveau).
import { panneauTexte } from "../rendu.js";

export default {
  creer(def, ctx) {
    const sp = panneauTexte(def.texte, { echelle: def.taille || 0.6 });
    sp.position.set(def.x, def.y, def.z);
    ctx.groupe.add(sp);
    return { def, sp };
  }
};
