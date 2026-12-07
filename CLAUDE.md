# CDL Destiny

Jeu publié avec GitHub Pages depuis la racine de `main`. Les fichiers à la racine sont générés.

- Le code et le contenu sont dans `source/`. Modifie `source/content/content.json` et `source/web/`, jamais `index.html` à la main.
- Change de contenu seulement : augmente `revision`, lance `npm run validate`, puis copie `content.json` à la racine.
- Change de moteur : lance `npm test` et `npm run build` dans `source/`, puis copie tout `source/dist-pwa/` à la racine.
- Réponds à l'utilisateur en français, sur un ton simple : il joue sur iPhone, sans ordinateur.

## Modèle pour d'autres jeux

- `modele/` contient le moteur rendu générique et `modele/jeux/<id>/` un dossier par jeu (voir `modele/README.md`).
- `rugby-destiny/` à la racine est la version publiée du jeu d'essai : copie de `modele/jeux/rugby-destiny/dist/`.
- Ne pas modifier `source/` pour un autre jeu : CDL Destiny garde son propre moteur.
- Chaque jeu a un `id` unique dans `jeu.json` : il sépare sauvegardes et caches sur le même site.

## CDL Manager

- Code dans `manager/` (`engine.js` moteur, `game.html` interface). `cdl-manager/` à la racine est généré : ne pas le modifier à la main.
- Effectifs de la saison dans `manager/data-2027.json` (pas dans `source/`). Noms générés et règles viennent de `source/content/content.json`.
- Après un changement : `node manager/build.mjs`, puis vérifier une saison complète.

## CDL Manager 2 (refonte façon Esports Manager 2026)

- Code dans `manager2/` : `engine.js` (moteur, testable avec Node), `game.html` (interface), `live-map.js` et `live-ui.js` (centre de match). Publié dans `cdl-manager-v2/` (généré).
- Effectifs partagés avec la V1 : `manager/data-2027.json`.
- Après un changement : `node manager2/build.mjs`, simuler une saison complète avec le moteur, puis vérifier la page dans un navigateur.
- Sauvegarde sous la clé `cdl-manager2-save-1` : séparée de la V1. Emplacements `cdl-manager2-save-1-slot-N`, réglages `cdl-manager2-settings`, images importées par le joueur `cdl-manager2-images` (restent sur l'appareil, jamais dans le dépôt).
- Pas de vrais logos ni de photos de joueurs dans le dépôt : écussons et silhouettes sont dessinés par le jeu.

- Tactiques personnalisées : réglages par mode (`team.set`, 0 à 4) et consignes par joueur (`team.instr`) dans `manager2/engine.js`. Aucun réglage ne doit être bon en soi (`setComp` compense), l'avantage vient du contre (`styleEdge`) et du rodage (`team.fam`). Vérifier avec un contre parfait qu'une petite équipe gagne parfois contre OpTic, sans que ce soit automatique.
- Académies : vraies académies Huntsmen (OpTic), Falcons Academy (Riyadh), Gentle Green et Gentle Pink (Gentle Mates, deux équipes), les autres s'ouvrent pour 300 000 $. Circuit Challengers simulé rapidement chaque samedi de janvier à juin (`quickSeries`).
- Spawns : début de map et S&D fixes ; ensuite en Hardpoint et Hijack, `pickSpawn` choisit parmi `L.spawnPts` (sûr, ton côté d'abord, flip si l'adversaire pousse). Hardpoint sans limite de temps réelle (fin à 250, garde-fou 30 min).
- Jour par jour : `continueGame(S, null, {oneDay:true})` avance d'un jour, sans option jusqu'au prochain match. Scrims automatiques mardi et jeudi (`scrimDay`) : rodage, infos adverses (`S.intel`, 45 jours) et l'adversaire voit aussi tes réglages (`S.seenBy`, 30 jours).
- Carrière joueur (`S.mode = "player"`, `S.me`, `S.car`) : code moteur dans `manager2/engine.js` (bloc « Carrière joueur », `newCareer`, `careerContinue`), interface dans `manager2/career-ui.js`. `S.userTeam` reste `null` : toutes les équipes sont gérées par l'IA, `followTid(S)` donne l'équipe du joueur. Moments clés en match : `momentDefs`, `detectMoment`, `resolveMoment` (2 à 4 par map). Vérifier avec `node` sur plusieurs saisons (progression, offres, réseaux) en plus de la page.
- Mercato IA en saison : `aiMercato` (mercredi, janvier → 11 juin, hors semaines de LAN), journal dans `S.transfers`. Ne touche jamais `S.userTeam`, ses académies ni `S.me`. Fiche d'équipe `vTeamSheet` (game.html) : les écussons (`crest`) l'ouvrent partout sauf pendant un match en direct. Vérifier avec `node` sur 3 saisons : environ 8 à 12 transferts par saison.

## Sang & Whisky (jeu de pègre façon Crusader Kings, Prohibition)

- Code dans `sangwhisky/` : `content.js` (noms, traits, quartiers, missions, événements, brèves du journal), `engine.js` (moteur testable avec Node), `game.html` (interface), polices libres dans `sangwhisky/fonts/`. Publié dans `sang-et-whisky/` (généré par `node sangwhisky/build.mjs`, ne pas modifier à la main).
- Personnages, familles et ville (Lakeport) inventés : aucun vrai gangster ni politicien. Pas de combat joué : les actions sont racontées (carnet, journal, rumeurs).
- Étape 1 « La rue » : rangs 0 à 3 (gamin, associé, soldat, capo). Étapes suivantes prévues : complots et secrets, devenir boss, lignée et héritiers.
- Un tour = un mois (`newTurn`, `endTurn` ; `endWeek` reste un alias). 4 actions au départ, 5 associé et soldat, 6 capo, 2 en prison. Peines, ancienneté au rang (`monthsInRank`) et revenus comptés en mois. Les anciennes sauvegardes (format semaine) sont converties dans `restore`.
- Missions : chaque mission a ses donneurs (`from` : capo, boss, rue, famille, rival, flic, presse, politique, soi). Les grands coups (`CHAINS` dans content.js) se font en 3 étapes, une par mois, et sont perdus après 2 mois sans avancer. Les petites affaires régulières sont dans `me.side`. Vérifier avec Node : associé vers 3-4 mois, soldat vers 8, capo vers 17-19.
- Sauvegarde `sangwhisky-save-1` (séparée des autres jeux). Après un changement : `node sangwhisky/build.mjs`, simuler plusieurs années avec le moteur, vérifier la page.
