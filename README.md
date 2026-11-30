# Salle de jeux

Site de jeux entre potes : chacun joue depuis son téléphone ou son ordi, avec un code de partie.

## Lancer en local
```
npm install
npm start
```
Puis ouvrir http://localhost:3000

## Mettre en ligne (Render)
- New > Web Service, relier ce dépôt GitHub
- Build command : `npm install`
- Start command : `npm start`
- Instance type : Free

## Structure
- `server.js` : serveur (salles, codes, reconnexion)
- `jeux/` : la logique de chaque jeu, côté serveur
- `public/` : les pages (accueil + un dossier par jeu)
