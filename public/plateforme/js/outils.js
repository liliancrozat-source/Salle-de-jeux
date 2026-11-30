// Petites fonctions utilisées un peu partout.

// Couleur écrite en sRGB (comme en CSS) convertie pour le rendu.
export function couleur(h) { return new THREE.Color(h).convertSRGBToLinear(); }

// Nombre pseudo-aléatoire stable : la même graine donne toujours la même valeur (décor identique chez tous).
export function alea(n) { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); }

// Écart d'angle ramené entre -π et π.
export function ecartAngle(de, vers) { return ((vers - de + Math.PI * 3) % (Math.PI * 2)) - Math.PI; }

export function chrono(t) {
  const m = Math.floor(t / 60), s = t - m * 60;
  return m + ":" + (s < 10 ? "0" : "") + s.toFixed(2);
}

export function texte(s) { return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]); }

export function lireLocal(cle, defaut) { try { const v = localStorage.getItem(cle); return v == null ? defaut : v; } catch (e) { return defaut; } }
export function ecrireLocal(cle, v) { try { localStorage.setItem(cle, String(v)); } catch (e) {} }

// Libère la mémoire graphique d'un objet et de ses enfants (quand on change de niveau).
export function liberer(obj) {
  obj.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
    ms.forEach((m) => { if (m.userData && m.userData.partage) return; if (m.map && !(m.map.userData && m.map.userData.partage)) m.map.dispose(); m.dispose(); });
  });
}
