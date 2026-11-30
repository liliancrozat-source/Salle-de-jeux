// Qui de nous ? : toute la logique de la partie tourne ici, sur le serveur.
// Les téléphones envoient leurs choix, le serveur fait avancer la partie et
// n'envoie à chacun que ce qu'il a le droit de voir.
"use strict";
var MIN=3,MAX=10,TOURS_MIN=2,TOURS_MAX=10,ATTENTE_FORCER=45000,GRACE_BAC=4000;
function nettoyer(n){return String(n||"").replace(/[<>&"'`\\]/g,"").replace(/\s+/g," ").trim().slice(0,16)}
function nettoyerRep(t){return String(t==null?"":t).replace(/[<>`\\]/g,"").replace(/\s+/g," ").trim().slice(0,60)}
function clone(o){return o==null?o:JSON.parse(JSON.stringify(o))}
function melange(a){a=a.slice();for(var i=a.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1)),t=a[i];a[i]=a[j];a[j]=t}return a}
function hasard(a){return a[Math.floor(Math.random()*a.length)]}
  // ================= Les mini-jeux (contenus) =================
  // Pour ajouter un jeu : une entrée dans JEUX, sa banque de questions,
  // son déroulé dans tourSuivant/resoudre et ses vues plus bas.
  var JEUX={
    qui:{nom:"Qui a répondu ça ?",couleur:"var(--accent)",
      regle:"Tout le monde répond en secret à la même question sur soi. Ensuite, le jeu affiche une des réponses, sans dire de qui elle vient. À vous de deviner qui l'a écrite !"},
    note:{nom:"Devine la note",couleur:"var(--menthe)",
      regle:"Chacun donne en secret une note sur 20. Ensuite, le jeu tire un joueur au sort : les autres doivent deviner la note qu'il a mise."},
    jamais:{nom:"Je n'ai jamais",couleur:"var(--ciel)",
      regle:"Chacun dit en secret s'il l'a déjà fait ou jamais. Ensuite, devinez combien d'entre vous l'ont déjà fait. La révélation dit tout… et qui."},
    combien:{nom:"Tu te mets combien ?",couleur:"var(--violet)",
      regle:"Chacun son tour, un thème tombe : tu te notes de 1 à 10, puis tu reçois une question sur ce thème. Plus ta note est haute, plus elle est dure. Les réponses tombent à la fin du tour."},
    bac:{nom:"Le petit bac",couleur:"var(--or)",
      regle:"Une lettre, 7 catégories, 1 minute. Trouve un mot qui commence par la lettre pour chaque catégorie. Le chrono démarre sur ton écran, et tout s'envoie tout seul à la fin."},
    prefere:{nom:"Tu préfères ?",couleur:"var(--pomme)",
      regle:"Chacun fait son choix en secret entre deux options. Ensuite, le jeu tire un joueur au sort : les autres doivent deviner ce qu'il a choisi."},
    pareil:{nom:"Pensez pareil",couleur:"var(--rose)",
      regle:"Le jeu donne un thème, chacun écrit un mot en secret. Le but : répondre la même chose que les autres. On voit ensuite qui pense comme qui."}
  };
  var Q_QUI=[
    {t:"n",q:"Combien de pays as-tu visités ?"},
    {t:"n",q:"À quel âge as-tu eu ton premier téléphone ?"},
    {t:"n",q:"Combien de fois as-tu pris l'avion dans ta vie ?"},
    {t:"n",q:"Combien de cafés bois-tu par semaine ?"},
    {t:"n",q:"Combien de séries as-tu commencées sans jamais les finir ?"},
    {t:"n",q:"Combien de notifications non lues as-tu en ce moment ?"},
    {t:"n",q:"Combien de paires de chaussures as-tu ?"},
    {t:"n",q:"Combien de minutes mets-tu à te préparer le matin ?"},
    {t:"n",q:"Combien de fois es-tu allé(e) au cinéma cette année ?"},
    {t:"n",q:"Combien de livres as-tu lus cette année ?"},
    {t:"n",q:"À quel âge aimerais-tu avoir ton premier enfant ?"},
    {t:"n",q:"Combien de contacts as-tu dans ton téléphone ?"},
    {t:"n",q:"Combien d'heures as-tu dormi la nuit dernière ?"},
    {t:"n",q:"À combien de mariages es-tu allé(e) ?"},
    {t:"t",q:"Quel est ton plat préféré ?"},
    {t:"t",q:"Quel métier voulais-tu faire quand tu étais petit(e) ?"},
    {t:"t",q:"Quelle est ta destination de rêve ?"},
    {t:"t",q:"Quel était ton surnom quand tu étais petit(e) ?"},
    {t:"t",q:"Quel est le dernier truc inutile que tu as acheté ?"},
    {t:"t",q:"Quelle est la chanson que tu écoutes en cachette ?"},
    {t:"t",q:"Quel film peux-tu revoir 100 fois ?"},
    {t:"t",q:"Ta pire honte en soirée, en quelques mots ?"},
    {t:"t",q:"La première chose que tu ferais si tu gagnais au loto ?"},
    {t:"t",q:"Quel est ton talent caché ?"},
    {t:"t",q:"Avec quelle célébrité partirais-tu en vacances ?"},
    {t:"t",q:"Quel a été ton pire job ou ton pire stage ?"},
    {t:"t",q:"La pire chose que tu aies mangée ?"},
    {t:"t",q:"Ta plus grosse peur ?"},
    {t:"t",q:"Le premier concert que tu as vu ?"},
    {t:"t",q:"L'objet que tu sauverais en premier en cas d'incendie ?"}
  ];
  var Q_NOTE=["Les pâtes carbonara","La pizza à l'ananas","Les sushis","Le fromage qui sent fort","Les épinards","Les huîtres","Le kebab à 3 h du matin",
    "Les brocolis","La raclette","Les frites","Le foie gras","Les escargots","Les choux de Bruxelles","Le Nutella","La salade niçoise",
    "Les cuisses de grenouille","La choucroute","Le tiramisu","Les céréales au dîner","Le McDo","Les olives","La coriandre","Le café",
    "La bière","Le vin rouge","Le thé","Le jambon-beurre","Les lasagnes","Le couscous","Les tacos français","Le pain au chocolat",
    "Les endives au jambon","Le boudin noir","Le riz au lait","La fondue savoyarde","Le guacamole","Les chips au vinaigre","La mayonnaise",
    "Le saumon fumé","Les moules-frites","Le cassoulet","La glace à la pistache","La purée maison","Les nuggets","La socca","La pissaladière"];
  var Q_JAMAIS=["Je n'ai jamais dormi à la belle étoile.","Je n'ai jamais raté un avion ou un train.","Je n'ai jamais menti sur mon âge.",
    "Je n'ai jamais fait semblant d'être malade pour éviter le travail ou les cours.","Je n'ai jamais pleuré devant un dessin animé.",
    "Je n'ai jamais envoyé un message à la mauvaise personne.","Je n'ai jamais été pris(e) en photo par un radar.","Je n'ai jamais chanté au karaoké.",
    "Je n'ai jamais mangé quelque chose tombé par terre.","Je n'ai jamais ghosté quelqu'un.","Je n'ai jamais dormi plus de 14 heures d'affilée.",
    "Je n'ai jamais fait de stop.","Je n'ai jamais oublié l'anniversaire d'un proche.","Je n'ai jamais regardé une série entière en un week-end.",
    "Je n'ai jamais été recalé(e) à l'entrée d'une boîte.","Je n'ai jamais fait une nuit blanche pour réviser.","Je n'ai jamais perdu mes clés plus d'une journée.",
    "Je n'ai jamais copié sur quelqu'un pendant un contrôle.","Je n'ai jamais fait de chute en public.","Je n'ai jamais mangé un plat entier seul(e) en cachette.",
    "Je n'ai jamais dansé sur une table.","Je n'ai jamais fait un tatouage.","Je n'ai jamais sauté en parachute.","Je n'ai jamais stalké un ex sur les réseaux.",
    "Je n'ai jamais dit « je t'aime » sans le penser.","Je n'ai jamais fini aux urgences après une soirée.","Je n'ai jamais pris un vol long-courrier.",
    "Je n'ai jamais rendu un cadeau.","Je n'ai jamais fait une fausse excuse pour annuler une soirée.","Je n'ai jamais lu un message en faisant croire que je ne l'avais pas vu.",
    "Je n'ai jamais dépensé plus de 100 € en une soirée.","Je n'ai jamais été en retard à un entretien.","Je n'ai jamais cassé un téléphone.",
    "Je n'ai jamais fait de camping sauvage.","Je n'ai jamais eu une amende dans les transports."];
  var Q_PAREIL=["Cite un fruit","Un animal de la ferme","Une couleur","Un pays où partir en vacances","Un prénom de chien","Un plat du dimanche",
    "Une marque de voiture","Un sport","Un super-héros","Un réseau social","Une boisson de soirée","Un chiffre entre 1 et 10","Un jour de la semaine",
    "Un dessert","Une ville de France","Une saison","Un footballeur","Un instrument de musique","Un légume","Un dessin animé","Un fast-food",
    "Un métier dangereux","Une île","Un pays d'Asie","Un fromage","Un Pokémon","Une chose qu'on emporte à la plage","Un jeu de société","Un parfum de glace","Un mot pour dire « argent »"];
  var Q_PREF=[["Ne plus jamais manger de fromage","Ne plus jamais boire d'alcool"],["Vivre sans téléphone pendant un an","Vivre sans amis pendant un an"],
    ["Toujours dire ce que tu penses","Ne plus jamais pouvoir parler"],["Être riche et détesté","Être pauvre et adoré"],["Avoir 10 ans de plus","Revivre tes 10 dernières années"],
    ["Vivre à la montagne","Vivre au bord de la mer"],["Gagner 1 million aujourd'hui","Gagner 5 000 € par mois à vie"],["Ne plus jamais voyager","Ne plus jamais regarder de film ou de série"],
    ["Pouvoir voler","Pouvoir devenir invisible"],["Connaître la date de ta mort","Connaître la cause de ta mort"],["Avoir toujours trop chaud","Avoir toujours trop froid"],
    ["Ne manger que des pâtes toute ta vie","Ne manger que du riz toute ta vie"],["Que tes parents lisent tous tes messages","Que ton patron voie tout ton historique internet"],
    ["Être célèbre","Être le meilleur ami d'une célébrité"],["Parler toutes les langues","Parler aux animaux"],["Avoir un chef insupportable très bien payé","Un chef génial mal payé"],
    ["Revoir ton ex à chaque soirée","Ne plus jamais sortir le samedi"],["Ne plus jamais utiliser les réseaux sociaux","Ne plus jamais écouter de musique"],
    ["Vivre en 1990","Vivre en 2060"],["Avoir un chat qui parle","Un chien qui fait le ménage"],["Être bloqué(e) dans un ascenseur avec ton patron","Avec ton ex"],
    ["Travailler 4 jours par semaine payé 80 %","Travailler 6 jours payé 130 %"],["Ne plus jamais pouvoir mentir","Ne plus jamais pouvoir garder un secret"],
    ["Voir ta vie en film","Lire tes pensées en livre"],["Dormir 4 heures par nuit sans fatigue","Avoir 4 heures de plus par jour mais dormir 10 heures"],
    ["Que ta mère tombe sur ton historique de recherche","Que tes potes lisent ta conversation la plus gênante"],["Avoir un bouton reculer de 10 secondes","Un bouton pause de 10 minutes"],
    ["Ne plus jamais manger de pizza","Ne plus jamais manger de chocolat"],["Gagner la Ligue des champions avec ton club","Gagner au loto"],["Partir en vacances avec tes parents","Avec ton ex"]];
  var BAC_LETTRES="ABCDEFGLMNPRST".split("");
  var BAC_CAT=["Prénom","Pays","Ville","Animal","Fruit ou légume","Métier","Marque","Célébrité","Sport","Objet de la maison","Plat","Film ou série",
    "Footballeur","Chanteur ou chanteuse","Pokémon","Vêtement","Couleur","Instrument de musique","Partie du corps","Boisson","Moyen de transport",
    "Personnage de dessin animé","Mot anglais","Chose qu'on trouve à la plage","Excuse pour être en retard","Fleur ou plante","Dessert","Jeu ou jouet"];
  // Tu te mets combien : 10 thèmes, des questions faciles (1-3), moyennes (4-7) et difficiles (8-10)
  var CM={
    "Géographie":[[["Quelle est la capitale de l'Italie ?","Rome"],["Sur quel continent se trouve l'Égypte ?","L'Afrique"]],
      [["Quelle est la capitale de l'Australie ?","Canberra"],["Quel est le plus long fleuve de France ?","La Loire"]],
      [["Quelle est la capitale du Kazakhstan ?","Astana"],["Avec combien de pays la France métropolitaine a-t-elle une frontière terrestre ?","8"]]],
    "Histoire":[[["En quelle année a eu lieu la prise de la Bastille ?","1789"],["Qui a été le premier homme à marcher sur la Lune ?","Neil Armstrong"]],
      [["En quelle année a commencé la Première Guerre mondiale ?","1914"],["Qui a été le premier président de la Ve République ?","Charles de Gaulle"]],
      [["En quelle année a eu lieu la bataille de Marignan ?","1515"],["En quelle année Napoléon a-t-il été sacré empereur ?","1804"]]],
    "Foot":[[["Combien de joueurs une équipe a-t-elle sur le terrain ?","11"],["Quel pays a gagné la Coupe du monde 2018 ?","La France"]],
      [["Quel club a gagné le plus de Ligues des champions ?","Le Real Madrid"],["En quelle année la France a-t-elle gagné sa première Coupe du monde ?","1998"]],
      [["Qui est le meilleur buteur de l'histoire de la Ligue des champions ?","Cristiano Ronaldo"],["En quelle année l'OM a-t-il gagné la Ligue des champions ?","1993"]]],
    "Cinéma":[[["Comment s'appelle le lionceau du Roi lion ?","Simba"],["Dans quel film Jack et Rose se rencontrent-ils sur un paquebot ?","Titanic"]],
      [["Qui a réalisé Pulp Fiction ?","Quentin Tarantino"],["Dans Friends, comment s'appelle le café où se retrouve la bande ?","Central Perk"]],
      [["Combien de films compte la saga Harry Potter ?","8"],["Quel acteur joue le Joker dans The Dark Knight (2008) ?","Heath Ledger"]]],
    "Musique":[[["De quel pays viennent les Beatles ?","L'Angleterre"],["Quel instrument a 88 touches ?","Le piano"]],
      [["Quel chanteur est surnommé « le King » ?","Elvis Presley"],["Comment s'appelle le chanteur de Queen ?","Freddie Mercury"]],
      [["En quelle année est sorti l'album Thriller de Michael Jackson ?","1982"],["Quel compositeur a écrit Les Quatre Saisons ?","Vivaldi"]]],
    "Sciences":[[["Combien y a-t-il de planètes dans le système solaire ?","8"],["Quelle est la formule chimique de l'eau ?","H2O"]],
      [["Quelle est la planète la plus proche du Soleil ?","Mercure"],["Combien d'os compte le corps humain adulte ?","206"]],
      [["Quel est l'élément le plus abondant dans l'univers ?","L'hydrogène"],["Quelle est la vitesse de la lumière, environ, en km par seconde ?","Environ 300 000 km/s"]]],
    "Cuisine":[[["Quel est l'ingrédient principal du guacamole ?","L'avocat"],["De quel pays vient la paella ?","L'Espagne"]],
      [["Avec quel fromage fait-on une vraie tartiflette ?","Le reblochon"],["Quelle ville est célèbre pour la bouillabaisse ?","Marseille"]],
      [["Quelle est l'épice la plus chère du monde ?","Le safran"],["Dans quel village affine-t-on le roquefort ?","Roquefort-sur-Soulzon"]]],
    "Culture G":[[["Combien de jours compte une année bissextile ?","366"],["Combien de cases y a-t-il sur un échiquier ?","64"]],
      [["Qui a peint La Joconde ?","Léonard de Vinci"],["Dans quelle ville se trouve le Christ Rédempteur ?","Rio de Janeiro"]],
      [["Qui a peint Guernica ?","Pablo Picasso"],["Qui a écrit Les Fleurs du mal ?","Charles Baudelaire"]]],
    "Animaux":[[["Quel est le plus grand animal du monde ?","La baleine bleue"],["Combien de pattes a une araignée ?","8"]],
      [["Quel est l'animal terrestre le plus rapide ?","Le guépard"],["Comment s'appelle le petit de la biche ?","Le faon"]],
      [["Combien de cœurs a une pieuvre ?","3"],["Quel mammifère pond des œufs et a un bec de canard ?","L'ornithorynque"]]],
    "Français":[[["Quel est le pluriel de « cheval » ?","Chevaux"],["Combien de lettres compte l'alphabet ?","26"]],
      [["Quel est le féminin de « loup » ?","Louve"],["Que veut dire « procrastiner » ?","Remettre à plus tard"]],
      [["Quel est le seul mot français qui contient la lettre « ù » ?","Où"],["Comment appelle-t-on un mot qui se lit dans les deux sens, comme « kayak » ?","Un palindrome"]]]
  };
  function niveauDe(n){return n<=3?0:n<=7?1:2}
  var NIVEAUX=["question facile","question moyenne","question difficile"];
  function bank(jeu){return {qui:Q_QUI,note:Q_NOTE,jamais:Q_JAMAIS,pareil:Q_PAREIL,prefere:Q_PREF}[jeu]}

  // ================= Moteur (données partagées) =================
  function nomDe(G,id){return (G&&G.noms&&G.noms[id])||"?"}
  function etape(G,type,extra){G.seq=(G.seq||0)+1;G.etape=Object.assign({type:type,cle:G.id+"-"+G.seq,debut:Date.now()},extra||{});if(G.etape.jeu==="bac"&&type==="repondre")G.etape.fin=G.etape.debut+G.etape.duree*1000+GRACE_BAC}
  function nouveauJeu(joueurs,nbTours){
    var G={id:Date.now()+"-"+Math.random().toString(36).slice(2,6),ordre:joueurs.map(function(j){return j.pid}),noms:{},
      nbTours:Math.max(TOURS_MIN,Math.min(TOURS_MAX,+nbTours||5)),tour:0,historique:[],utilisees:{},cibles:{},jeuxFaits:[],seq:0,acts:{}};
    joueurs.forEach(function(j){G.noms[j.pid]=nettoyer(j.nom);G.cibles[j.pid]=0});
    tourSuivant(G);
    return G;
  }
  // On tire d'abord les jeux pas encore joués, et jamais deux fois le même d'affilée
  function choisirJeu(G){
    var ids=Object.keys(JEUX),der=G.jeuxFaits[G.jeuxFaits.length-1];
    var pas=ids.filter(function(k){return G.jeuxFaits.indexOf(k)<0});
    if(!pas.length){G.jeuxFaits=der?[der]:[];pas=ids.filter(function(k){return k!==der})}
    var k=hasard(pas);G.jeuxFaits.push(k);return k;
  }
  function tirerIndex(G,cle,n){
    var u=G.utilisees[cle]=G.utilisees[cle]||[];
    var libres=[];for(var i=0;i<n;i++)if(u.indexOf(i)<0)libres.push(i);
    if(!libres.length){u.length=0;for(i=0;i<n;i++)libres.push(i)}
    var x=hasard(libres);u.push(x);return x;
  }
  function tirerQuestion(G,jeu){
    var b=bank(jeu),i=tirerIndex(G,jeu,b.length);
    if(jeu==="qui")return {t:b[i].t,q:b[i].q};
    if(jeu==="note")return {t:"note",q:b[i]};
    if(jeu==="prefere")return {t:"prefere",q:"Tu préfères…",a:b[i][0],b:b[i][1]};
    return {t:jeu,q:b[i]};
  }
  function tourSuivant(G){
    if(G.tour>=G.nbTours){etape(G,"fin");return}
    G.tour++;
    var jeu=choisirJeu(G);
    if(jeu==="combien"){
      var themes=Object.keys(CM),ordre=melange(G.ordre),th={};
      ordre.forEach(function(id){th[id]=themes[tirerIndex(G,"cm-theme",themes.length)]});
      G.cm={ordre:ordre,themes:th,res:{},i:0};
      etape(G,"cm-note",{jeu:"combien",qui:ordre[0],theme:th[ordre[0]]});
      return;
    }
    if(jeu==="bac"){
      var cats=melange(BAC_CAT).slice(0,7);
      etape(G,"repondre",{jeu:"bac",lettre:hasard(BAC_LETTRES),cats:cats,duree:60});
      return;
    }
    etape(G,"repondre",{jeu:jeu,question:tirerQuestion(G,jeu)});
  }
  function requis(G){
    var t=G.etape.type;
    if(t==="fin")return [];
    if(t==="cm-note"||t==="cm-rep")return [G.etape.qui];
    if(t==="deviner"&&G.etape.cible)return G.ordre.filter(function(id){return id!==G.etape.cible});
    return G.ordre.slice();
  }
  function actsDe(G,acts){var m={};for(var id in acts){var a=acts[id];if(a&&a.cle===G.etape.cle)m[id]=a}return m}
  function etapeComplete(G,acts){
    if(G.etape.type==="fin")return false;
    var A=actsDe(G,acts);
    return requis(G).every(function(id){return !!A[id]});
  }
  function normal(v){return String(v).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g,"").replace(/^(le|la|les|l|un|une|des)\s+/,"").replace(/[^a-z0-9]/g,"").replace(/s$/,"")}
  // Le joueur ciblé : celui qui l'a été le moins souvent, si possible avec une réponse unique
  function choisirCible(G,rep,jeu){
    var ids=Object.keys(rep);if(!ids.length)return null;
    var min=Math.min.apply(null,ids.map(function(id){return G.cibles[id]||0}));
    var cand=ids.filter(function(id){return (G.cibles[id]||0)===min});
    if(jeu==="qui"){
      var compte={};ids.forEach(function(id){var k=normal(rep[id]);compte[k]=(compte[k]||0)+1});
      var uniques=cand.filter(function(id){return compte[normal(rep[id])]===1});
      if(uniques.length)cand=uniques;
      else{var u2=ids.filter(function(id){return compte[normal(rep[id])]===1});if(u2.length)cand=u2}
    }
    return hasard(cand);
  }
  function lireRep(e,v){
    if(v==null||v==="")return null;
    if(e.jeu==="note"){v=Math.round(+v);return v>=1&&v<=20?v:null}
    if(e.jeu==="jamais")return v==="oui"||v==="non"?v:null;
    if(e.jeu==="prefere")return v==="a"||v==="b"?v:null;
    if(e.jeu==="qui"&&e.question.t==="n"){v=Math.round(+v);return isFinite(v)&&v>=0?v:null}
    if(e.jeu==="bac"){if(!Array.isArray(v))return null;return e.cats.map(function(_,i){return nettoyerRep(v[i]||"").slice(0,30)})}
    v=nettoyerRep(v);return v||null;
  }
  function resoudre(G,A){
    var e=G.etape,t=e.type;
    if(t==="cm-note"){
      var a=A[e.qui],n=a&&a.choix&&Math.round(+a.choix.note);
      if(!(n>=1&&n<=10)){G.cm.res[e.qui]={theme:e.theme,absent:true};return cmSuivant(G)}
      var niv=niveauDe(n),qs=CM[e.theme][niv],k=tirerIndex(G,"cm-"+e.theme+"-"+niv,qs.length);
      etape(G,"cm-rep",{jeu:"combien",qui:e.qui,theme:e.theme,note:n,q:qs[k][0],bonne:qs[k][1],niv:niv});
      return;
    }
    if(t==="cm-rep"){
      var b=A[e.qui],r=b&&b.choix&&nettoyerRep(b.choix.rep);
      G.cm.res[e.qui]={theme:e.theme,note:e.note,q:e.q,bonne:e.bonne,niv:e.niv,rep:r||null};
      return cmSuivant(G);
    }
    if(t==="repondre"){
      var rep={};
      G.ordre.forEach(function(id){var x=A[id],v=lireRep(e,x&&x.choix&&x.choix.rep);if(v!=null)rep[id]=v});
      var base={tour:G.tour,jeu:e.jeu,question:e.question,reponses:rep};
      if(e.jeu==="bac"){base.lettre=e.lettre;base.cats=e.cats;G.historique.push(base);etape(G,"revele",{jeu:e.jeu,h:G.historique.length-1});return}
      if(e.jeu==="pareil"){G.historique.push(base);etape(G,"revele",{jeu:e.jeu,h:G.historique.length-1});return}
      if(e.jeu==="jamais"){
        var nb=Object.keys(rep).length;
        if(nb<2){base.devines={};G.historique.push(base);tourSuivant(G);return}
        etape(G,"deviner",{jeu:"jamais",question:e.question,reponses:rep,cible:null,total:nb});
        return;
      }
      var cible=choisirCible(G,rep,e.jeu);
      if(!cible){base.cible=null;base.devines={};G.historique.push(base);tourSuivant(G);return}
      G.cibles[cible]=(G.cibles[cible]||0)+1;
      etape(G,"deviner",{jeu:e.jeu,question:e.question,reponses:rep,cible:cible});
      return;
    }
    if(t==="deviner"){
      var dev={};
      G.ordre.forEach(function(id){if(id===e.cible)return;var x=A[id],v=x&&x.choix&&x.choix.dev;if(v==null)return;
        if(e.jeu==="note"){v=Math.round(+v);if(!(v>=1&&v<=20))return}
        else if(e.jeu==="jamais"){v=Math.round(+v);if(!(v>=0&&v<=e.total))return}
        else if(e.jeu==="prefere"){if(v!=="a"&&v!=="b")return}
        else if(!G.noms[v]||v===id)return;
        dev[id]=v});
      G.historique.push({tour:G.tour,jeu:e.jeu,question:e.question,reponses:e.reponses,cible:e.cible||null,total:e.total,devines:dev});
      etape(G,"revele",{jeu:e.jeu,h:G.historique.length-1});
      return;
    }
    if(t==="revele"){tourSuivant(G);return}
  }
  function cmSuivant(G){
    var c=G.cm;c.i++;
    if(c.i<c.ordre.length){var id=c.ordre[c.i];etape(G,"cm-note",{jeu:"combien",qui:id,theme:c.themes[id]});return}
    G.historique.push({tour:G.tour,jeu:"combien",ordre:c.ordre,res:c.res});
    etape(G,"revele",{jeu:"combien",h:G.historique.length-1});
  }


  // ================= Interface avec le serveur =================
  function reglages(r){
    return {joueurs:Math.max(MIN,Math.min(MAX,Math.round(+r.joueurs)||5)),tours:Math.max(TOURS_MIN,Math.min(TOURS_MAX,Math.round(+r.tours)||5))};
  }
  function nouveau(joueurs,r){return nouveauJeu(joueurs,r.tours)}
  function avancerTantQue(G){var n=0;while(etapeComplete(G,G.acts)&&n++<50)resoudre(G,actsDe(G,G.acts))}
  function agir(G,pid,m){
    if(!m||m.cle!==G.etape.cle||G.etape.type==="fin")return false;
    if(requis(G).indexOf(pid)<0)return false;
    var deja=G.acts[pid]&&G.acts[pid].cle===G.etape.cle;
    if(deja)return false;
    var ch=m.choix;if(!ch||typeof ch!=="object")return false;
    G.acts[pid]={cle:G.etape.cle,choix:clone(ch),at:Date.now()};
    avancerTantQue(G);
    return true;
  }
  function forcer(G,pid,cle){
    if(cle!==G.etape.cle||G.etape.type==="fin"||G.ordre.indexOf(pid)<0)return false;
    var delai=G.etape.fin?(G.etape.fin-G.etape.debut):ATTENTE_FORCER;
    if(Date.now()-G.etape.debut<delai)return false;
    resoudre(G,actsDe(G,G.acts));avancerTantQue(G);return true;
  }
  function prochainReveil(G){return G.etape.fin&&G.etape.type==="repondre"?G.etape.fin:null}
  function tic(G,t){
    if(!G.etape.fin||t<G.etape.fin||G.etape.type!=="repondre")return false;
    resoudre(G,actsDe(G,G.acts));avancerTantQue(G);return true;
  }
  function fini(G){return G.etape.type==="fin"}
  // Ce que chaque joueur a le droit de voir
  function vue(G,pid){
    var V=clone(G),e=V.etape;delete V.acts;delete V.utilisees;delete V.cibles;
    var R=requis(G),A=actsDe(G,G.acts);
    var attente=R.map(function(id){return {pid:id,fait:!!A[id]}});
    if(e.type==="deviner"){
      if(e.jeu==="qui"){
        e.affiche=G.etape.reponses[G.etape.cible];e.moiCible=pid===G.etape.cible;
        // la personne ciblée apparaît comme « a répondu » pour ne pas se trahir
        attente=G.ordre.map(function(id){return {pid:id,fait:id===G.etape.cible||!!A[id]}});
        if(!e.moiCible)e.cible=null;
      }else{e.moiCible=pid===G.etape.cible;e.monChoix=e.moiCible?G.etape.reponses[pid]:undefined}
      delete e.reponses;
    }
    if(V.cm){Object.keys(V.cm.res).forEach(function(id){delete V.cm.res[id].rep;delete V.cm.res[id].bonne})}
    if(e.type==="cm-rep")delete e.bonne;
    var mien=A[pid];
    return {G:V,attente:attente,moi:mien?mien.choix:null,doitJouer:R.indexOf(pid)>=0&&!mien,serveurNow:Date.now()};
  }
  module.exports={MIN:MIN,MAX:MAX,reglages:reglages,nouveau:nouveau,agir:agir,forcer:forcer,vue:vue,prochainReveil:prochainReveil,tic:tic,fini:fini};
