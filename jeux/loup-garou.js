// Loup-Garou : toute la partie tourne ici, sur le serveur.
// Chaque joueur ne reçoit que ce que son rôle lui permet de savoir.
"use strict";
var MIN=3,MAX=10,ATTENTE_FORCER=60000;
function nettoyer(n){return String(n||"").replace(/[<>&"'`\\]/g,"").replace(/\s+/g," ").trim().slice(0,16)}
function clone(o){return o==null?o:JSON.parse(JSON.stringify(o))}
function melange(a){a=a.slice();for(var i=a.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1)),t=a[i];a[i]=a[j];a[j]=t}return a}
  var COMPO={
    3:["loup","sorciere","villageois"],
    4:["loup","voyante","sorciere","villageois"],
    5:["loup","voyante","sorciere","chasseur","villageois"],
    6:["loup","loup","voyante","sorciere","chasseur","villageois"],
    7:["loup","loup","voyante","sorciere","chasseur","cupidon","villageois"],
    8:["loup","loup","voyante","sorciere","chasseur","cupidon","salvateur","villageois"],
    9:["loup","loup","voyante","sorciere","chasseur","cupidon","salvateur","villageois","villageois"],
    10:["loup","loup","loup","voyante","sorciere","chasseur","cupidon","salvateur","villageois","villageois"]
  };
  // ---------------- Moteur de jeu (données partagées) ----------------
  function vivants(G){return G.ordre.filter(function(id){return G.vivants[id]})}
  function estLoup(G,id){return G.roles[id]==="loup"}
  function loupsVivants(G){return vivants(G).filter(function(id){return estLoup(G,id)})}
  function vivantDuRole(G,r){return vivants(G).filter(function(id){return G.roles[id]===r})[0]||null}
  function nomDe(G,id){return (G&&G.noms&&G.noms[id])||"?"}
  function etape(G,type,extra){G.seq=(G.seq||0)+1;G.etape=Object.assign({type:type,cle:G.id+"-"+G.seq,debut:Date.now()},extra||{})}
  function nouveauJeu(joueurs){
    var ids=joueurs.map(function(j){return j.pid}),roles=melange(COMPO[ids.length]),G={
      id:Date.now()+"-"+Math.random().toString(36).slice(2,6),ordre:ids,noms:{},roles:{},vivants:{},
      nuit:0,jour:0,amoureux:null,potions:{vie:true,mort:true},salvateurDernier:null,protege:null,cibleLoups:null,
      annonce:[],journal:[],chasseurs:[],apres:null,dernierVote:null,visions:{},gagnant:null,seq:0,acts:{}};
    joueurs.forEach(function(j,i){G.noms[j.pid]=nettoyer(j.nom);G.roles[j.pid]=roles[i];G.vivants[j.pid]=true});
    etape(G,"role");
    return G;
  }
  function requis(G){
    var t=G.etape.type;
    if(t==="role")return G.ordre.slice();
    if(t==="chasseur")return [G.etape.qui];
    if(t==="fin")return [];
    return vivants(G);
  }
  function actsDe(G,acts){var m={};for(var id in acts){var a=acts[id];if(a&&a.cle===G.etape.cle)m[id]=a}return m}
  function accordLoups(G,A,souple){
    var L=loupsVivants(G),c=null;
    for(var i=0;i<L.length;i++){var a=A[L[i]],x=a&&a.choix;
      if(!x||!x.cible||(!souple&&!x.ok))return null;
      if(c===null)c=x.cible;else if(c!==x.cible)return null}
    return c;
  }
  function etapeComplete(G,acts){
    if(G.etape.type==="fin")return false;
    var A=actsDe(G,acts);
    if(!requis(G).every(function(id){return !!A[id]}))return false;
    if(G.etape.type==="nuitA"&&loupsVivants(G).length&&!accordLoups(G,A,false))return false;
    return true;
  }
  function tuer(G,id,cause){
    if(!G.vivants[id])return;
    G.vivants[id]=false;
    var ev={id:id,role:G.roles[id],cause:cause,quand:G.etape.type==="vote"||G.etape.type==="resultat"?"jour "+G.jour:"nuit "+G.nuit};
    G.annonce.push(ev);G.journal.push(ev);
    if(G.roles[id]==="chasseur")G.chasseurs.push(id);
    var a=G.amoureux;
    if(a&&a.indexOf(id)>=0){var o=a[0]===id?a[1]:a[0];if(G.vivants[o])tuer(G,o,"chagrin")}
  }
  function gagnant(G){
    var v=vivants(G),L=v.filter(function(id){return estLoup(G,id)}).length,a=G.amoureux;
    if(!v.length)return "personne";
    if(a&&v.length===2&&G.vivants[a[0]]&&G.vivants[a[1]]&&estLoup(G,a[0])!==estLoup(G,a[1]))return "amoureux";
    if(L===0)return "village";
    if(L>=v.length-L)return "loups";
    return null;
  }
  function suite(G,apres){
    if(G.chasseurs.length){var q=G.chasseurs.shift();G.apres=apres;etape(G,"chasseur",{qui:q});return}
    var g=gagnant(G);if(g){G.gagnant=g;etape(G,"fin");return}
    if(apres==="vote"){G.jour=G.nuit;etape(G,"vote",{tour:1,candidats:null});return}
    G.nuit++;etape(G,"nuitA");
  }
  function resoudre(G,A,forcer){
    var t=G.etape.type;
    if(t==="role"){G.nuit=1;G.annonce=[];etape(G,"nuitA");return}
    if(t==="nuitA"){
      G.cibleLoups=accordLoups(G,A,false)||(forcer?accordLoups(G,A,true):null);
      var s=vivantDuRole(G,"salvateur");G.protege=s&&A[s]&&A[s].choix?A[s].choix.cible||null:null;G.salvateurDernier=G.protege;
      var c=vivantDuRole(G,"cupidon");
      if(G.nuit===1&&c&&A[c]&&A[c].choix&&A[c].choix.couple&&A[c].choix.couple.length===2&&A[c].choix.couple[0]!==A[c].choix.couple[1])G.amoureux=A[c].choix.couple.slice();
      var v=vivantDuRole(G,"voyante");
      if(v&&A[v]&&A[v].choix&&A[v].choix.cible){G.visions[v]=G.visions[v]||[];G.visions[v].push({nuit:G.nuit,id:A[v].choix.cible,role:G.roles[A[v].choix.cible]})}
      etape(G,"nuitB");return;
    }
    if(t==="nuitB"){
      G.annonce=[];
      var so=vivantDuRole(G,"sorciere"),x=(so&&A[so]&&A[so].choix)||{};
      var sauve=!!(x.sauver&&G.potions.vie&&G.cibleLoups);if(sauve)G.potions.vie=false;
      var poison=x.tuer&&G.potions.mort&&G.vivants[x.tuer]?x.tuer:null;if(poison)G.potions.mort=false;
      if(G.cibleLoups&&G.cibleLoups!==G.protege&&!sauve)tuer(G,G.cibleLoups,"nuit");
      if(poison)tuer(G,poison,"nuit");
      G.cibleLoups=null;
      suite(G,"vote");return;
    }
    if(t==="chasseur"){
      var ch=A[G.etape.qui],cb=ch&&ch.choix&&ch.choix.cible;
      if(cb&&G.vivants[cb])tuer(G,cb,"chasseur");
      suite(G,G.apres);return;
    }
    if(t==="vote"){
      var votes={},tally={},cand=G.etape.candidats;
      vivants(G).forEach(function(id){var a=A[id],c2=a&&a.choix&&a.choix.cible;
        if(c2&&G.vivants[c2]&&c2!==id&&(!cand||cand.indexOf(c2)>=0)){votes[id]=c2;tally[c2]=(tally[c2]||0)+1}});
      var max=0;for(var k in tally)max=Math.max(max,tally[k]);
      var tops=Object.keys(tally).filter(function(k){return tally[k]===max});
      G.dernierVote={tour:G.etape.tour,votes:votes,tally:tally,elimine:null,egalite:tops.length>1};
      if(max>0&&tops.length===1){G.annonce=[];tuer(G,tops[0],"vote");G.dernierVote.elimine=tops[0];G.dernierVote.morts=clone(G.annonce);etape(G,"resultat");return}
      if(G.etape.tour===1&&tops.length>1){etape(G,"vote",{tour:2,candidats:tops});return}
      G.annonce=[];G.dernierVote.morts=[];etape(G,"resultat");return;
    }
    if(t==="resultat"){suite(G,"nuit");return}
  }


  // ================= Interface avec le serveur =================
  function reglages(r){return {joueurs:MAX}}
  function nouveau(joueurs){return nouveauJeu(joueurs)}
  function avancerTantQue(G){var n=0;while(etapeComplete(G,G.acts)&&n++<20)resoudre(G,actsDe(G,G.acts),false)}
  function choixValide(G,pid,c){
    var t=G.etape.type,r=G.roles[pid];
    if(!c||typeof c!=="object")return false;
    function vivant(x){return typeof x==="string"&&G.vivants[x]===true}
    if(t==="role")return c.vu===true;
    if(t==="nuitA"){
      if(r==="loup")return vivant(c.cible)&&!estLoup(G,c.cible);
      if(r==="cupidon"&&G.nuit===1)return Array.isArray(c.couple)&&c.couple.length===2&&vivant(c.couple[0])&&vivant(c.couple[1])&&c.couple[0]!==c.couple[1];
      if(r==="salvateur")return vivant(c.cible)&&c.cible!==G.salvateurDernier;
      return vivant(c.cible)&&c.cible!==pid;
    }
    if(t==="nuitB"){if(r==="sorciere")return !c.tuer||vivant(c.tuer);return true}
    if(t==="chasseur")return vivant(c.cible);
    if(t==="vote")return vivant(c.cible)&&c.cible!==pid&&(!G.etape.candidats||G.etape.candidats.indexOf(c.cible)>=0);
    if(t==="resultat")return true;
    return false;
  }
  function agir(G,pid,m){
    if(!m||m.cle!==G.etape.cle||G.etape.type==="fin")return false;
    if(requis(G).indexOf(pid)<0)return false;
    var c=m.choix&&typeof m.choix==="object"?clone(m.choix):null;
    if(!choixValide(G,pid,c))return false;
    if(G.etape.type==="nuitA"&&G.roles[pid]==="loup")c={cible:c.cible,ok:!!c.ok};
    G.acts[pid]={cle:G.etape.cle,choix:c,at:Date.now()};
    avancerTantQue(G);
    return true;
  }
  function forcer(G,pid,cle){
    if(cle!==G.etape.cle||G.etape.type==="fin")return false;
    if(!G.vivants[pid]&&G.etape.type!=="role")return false;
    if(Date.now()-G.etape.debut<ATTENTE_FORCER)return false;
    resoudre(G,actsDe(G,G.acts),true);avancerTantQue(G);return true;
  }
  function fini(G){return G.etape.type==="fin"}
  // Ce que chaque joueur a le droit de savoir
  function vue(G,pid){
    var V=clone(G),fin=G.etape.type==="fin",r=G.roles[pid],A=actsDe(G,G.acts);
    delete V.acts;delete V.protege;
    if(!fin){
      var roles={};roles[pid]=r;
      G.ordre.forEach(function(id){if(!G.vivants[id])roles[id]=G.roles[id]});
      if(r==="loup")G.ordre.forEach(function(id){if(G.roles[id]==="loup")roles[id]="loup"});
      var a=G.amoureux,amour=a&&a.indexOf(pid)>=0;
      if(amour){var o=a[0]===pid?a[1]:a[0];roles[o]=G.roles[o]}
      if(r==="voyante"){
        (G.visions[pid]||[]).forEach(function(x){roles[x.id]=x.role});
        var mien=A[pid];if(G.etape.type==="nuitA"&&mien&&mien.choix&&mien.choix.cible)roles[mien.choix.cible]=G.roles[mien.choix.cible];
      }
      V.roles=roles;
      var vis={};if(G.visions[pid])vis[pid]=G.visions[pid];V.visions=vis;
      if(!(amour||r==="cupidon"))V.amoureux=null;
      if(r!=="sorciere"&&r!=="loup")V.cibleLoups=null;
      if(r!=="sorciere")V.potions={vie:false,mort:false};
      if(r!=="salvateur")V.salvateurDernier=null;
      V.chasseurs=[];
    }
    var acts={},loupVoit=G.etape.type==="nuitA"&&r==="loup";
    Object.keys(A).forEach(function(id){
      var voit=id===pid||(loupVoit&&G.roles[id]==="loup");
      acts[id]={cle:A[id].cle,choix:voit?clone(A[id].choix):{}};
    });
    return {G:V,acts:acts,serveurNow:Date.now()};
  }
  module.exports={MIN:MIN,MAX:MAX,reglages:reglages,nouveau:nouveau,agir:agir,forcer:forcer,vue:vue,fini:fini};
