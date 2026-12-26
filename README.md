# Frater Fortis : Legio Invicta

**[Jouer en ligne](https://frater-fortis-legio-invicta.vercel.app)** - miroir sur [GitHub Pages](https://louis75011.github.io/frater-fortis-legio-invicta/)

Run-and-gun 2D rétro inspiré de Broforce, dans une légion romaine d'arcade. Décors destructibles, un ou deux joueurs sur le même écran.

## Principe

- 9 niveaux et une arène de survie, tous en accès libre.
- Depuis la 1.7.0, quatre provinces après le niveau V : la mer (VI), les Alpes (VII), la ville assiégée (VIII) et les catacombes (IX), chacune avec son boss. Dans chacune, une cage retient un héros de la Chrétienté (Don Juan d’Autriche, Roland, Jeanne d’Arc, saint Georges) qui donne deux spéciaux de plus.
- Libérer les frères d'armes en cage donne une vie et change de héros.
- Les drapeaux (points de contrôle) fixent le point de retour. À deux, si un frère est tombé à court de vies, le survivant qui touche un drapeau le ramène au combat, avec le dernier héros qu'il jouait et une vie. Un drapeau ne ramène qu'une fois : s'il est touché alors que le frère est debout, il garde son rappel pour plus tard. Seul, il n'y a personne à rappeler.
- Visée haut et bas en marchant (1.5.0) : le tir part en diagonale ou à la verticale sans que le héros s'arrête (voir « Viser en haut et en bas »).
- Position baissée pour esquiver les tirs hauts et les lasers.
- Extraction finale en hélicoptère : quelques secondes de pilotage avant le décollage, par chacun des survivants.
- Trois difficultés : Facile (4 vies, moins d'ennemis), Normal (3 vies), Difficile (2 vies, plus d'ennemis). Appliquées au lancement d'une mission.

## Comment jouer

- À la première partie de chaque genre (campagne solo, coop, arène de survie, défense de zone, capture du drapeau), quatre bulles montrent le but, les commandes de l’appareil utilisé (clavier, manette ou tactile) et la règle qui surprend. La partie est figée pendant la lecture ; « Passer » (ou Échap, B) les ferme.
- Le bouton « Comment jouer » de l’écran titre présente le jeu en trois bulles et fait revenir l’aide à la prochaine partie.
- « Comment jouer » dans le menu Pause rejoue les bulles de la partie en cours.

## Arènes versus

Depuis l'écran titre, « Arènes versus » : deux modes locaux, sur le même écran, à 1 contre 1 ou 2 contre 2. Chaque place est tenue par le joueur 1, le joueur 2 ou l'IA, et chaque joueur choisit son héros.

- **Défense de zone** : un point par seconde quand seule votre équipe occupe la zone, rien si elle est disputée. La zone change de place toutes les 20 s. Premier à 50, en 3 minutes.
- **Capture du drapeau** : rapporter le drapeau adverse à sa base quand le sien y est. Un porteur touché le lâche ; il rentre au contact de son équipe ou après 6 s. Premier à 3, en 4 minutes.
- À la fin du temps, le meilleur score gagne. En cas d'égalité : mort subite d'une minute, puis match nul.
- Trois arènes symétriques : Forum, Pons, Fornax. Le décor n'y est pas destructible.
- Pas de tir ami. Les combattants ont une barre de vie, réapparaissent à leur base (2 s en zone, 3,5 s au drapeau) et disposent de 2 spéciaux par vie.
- La difficulté du menu Pause règle l'IA (appliquée au match suivant).
- Tactile : un seul joueur (J1). Sur petit écran, la vue suit le joueur et des flèches montrent les objectifs hors champ.

## Héros

Guillaumus, Florianus, Emilius, Luigus, Super Marius, Ludovicus, Maximus et Seneca, chacun avec son arme et son attaque spéciale.

## Ennemis et boss

- Pierra Hillardum, éclaireuse peureuse, et les molosses Crux Joachimus.
- Miles Gregarius, Funditor Ignis, Venator Umbrae, Pyrophorus, drones Vespula, Scutarius Ferreus, Praetorianus.
- Centurio Ferreus (I, Vallum Ferreum), Centurio Vipera (II, Silva Umbrae), Ignis Colossus (III, Fornax Vulcani), Machina Belli (IV, Arx Fratrum).
- Kassandrum la Timp, en boss direct au niveau V.
- Leviathan (VI), Gigas Alpium (VII), Turris Ambulans (VIII), Draco Subterraneus (IX).

## Depuis la 1.8.0

- **Saut plus tolérant** : on peut encore sauter 0,1 s après avoir quitté un bord, et un appui jusqu'à 0,12 s avant de toucher le sol est retenu. Hauteur inchangée, pas de double saut. Solo, coop et versus, clavier, manette et tactile (l'IA garde sa physique).
- **Niveaux I à IV redessinés** : la frontière (palissades, ponts de corde, colline), la forêt (arbres géants, marais, deux étages), les forges (voûte, deux lacs de lave), la forteresse (douves, courtine, donjon à trois étages, rempart).
- **Boss I à IV** : chacun son tir, son geste annoncé et une seconde phase sous la moitié de sa vie. Javelots (I), piqué à esquiver baissé (II), geysers (III), roue à faux puis rayon (IV).
- **Mise en scène** : ouverture animée à la première campagne (rejouée après « Comment jouer » ; coupée avec le réglage « Écrans d'ouverture »), carton d'entrée des neuf boss, grands portraits à la sélection et dans le Codex.
- **Décors** : vue un peu plus rapprochée sur grand écran, plateformes propres à chaque lieu, arrière-plans animés.
- **Manette** : vibrations (dégâts, explosions, boss abattu), à couper dans le menu Pause.

## Commandes

| Action | Joueur 1 | Joueur 2 | Manette | Tactile |
|---|---|---|---|---|
| Bouger | Q D | flèches | stick, croix | ◀ ▶ |
| Sauter | Z | ↑ | A, croix haut | Saut |
| Se baisser | S | ↓ | stick ou croix bas | ▼ |
| Viser en haut (maintenu) | R | I | stick gauche haut en marchant, ou stick droit | ▲ et coins ↖ ↗ |
| Viser en bas (maintenu) | V | N | stick droit ; en l'air, stick gauche bas | coins ↙ ↘ ; en l'air, ▼ |
| Tirer | F | K | X, RB, RT | Tir |
| Mêlée | G | L | B, LB | épées |
| Spécial | H | M | Y, LT | Spé |
| Pause et réglages | Échap | Échap | Start (n'importe quelle manette, sur tous les écrans) | bouton ⏸ en haut à gauche |
| Quartier général | Tab | Tab | Select | bouton Légion |
| Couper le son | M (hors coop en mission) | | menu Pause | bouton Son |
| Plein écran | menu Pause | | Select hors mission | bouton |

En coop et en arène versus, les touches sont les mêmes ; la première manette branchée est celle du joueur 1, la seconde celle du joueur 2. À un seul joueur, toutes les manettes jouent le héros. Dans les menus (titre, carte, choix du frère, réglages, codex, pause), n'importe quelle manette pilote : croix, A pour valider, B pour revenir.

Pavé numérique du joueur 2 : 1 tir, 2 mêlée, 3 spécial, 0 saut, 4 viser en haut, 5 viser en bas.

Les réglages proposent les dispositions AZERTY, QWERTY et solo aux flèches. À la manette, les menus se parcourent à la croix, A valide, B revient ; dans le Codex, haut et bas font défiler.

## Viser en haut et en bas (1.5.0)

Demande des joueurs : tirer vers le haut et vers le bas sans s'arrêter. Le saut reste sur Z, ↑ et A, et se baisser sur S, ↓ et la croix bas : aucune touche de visée n'est une touche de saut.

- **En marchant**, la visée haut ou bas donne un tir à 45 degrés vers l'avant. **À l'arrêt**, elle donne un tir droit vers le haut ou vers le bas. Sans visée, le tir part à plat comme avant.
- **Au sol, sur un sol plein**, un tir vers le bas part toujours en diagonale (un tir droit ne ferait que creuser sous les pieds). Il part droit vers le bas en l'air ou sur une plateforme traversable. Un tir en diagonale vers le bas peut entamer le sol devant soi : le décor reste destructible.
- **En l'air**, maintenir la touche du bas (S, ↓, ▼, stick bas) vise vers le bas ; au sol elle fait toujours se baisser.
- **Manette** : le stick droit vise librement, par 8 directions (au-delà d'une zone morte), et retourne le héros du côté visé ; le stick gauche poussé vers le haut vise en haut pendant la marche. La croix haut reste le saut.
- **Tactile** : la croix a huit boutons. Les coins ↖ ↗ font avancer en visant en haut, ↙ ↘ en visant en bas ; ▲ vise droit en haut.
- **Armes** : toutes suivent la visée (la dispersion se fait de part et d'autre de la visée). Les spéciaux lancés (Ignis Sacer de Florianus, Stella Invicta de Super Marius), les orbes de Luigus et la volée de Seneca suivent aussi la visée. Les frappes venues du ciel (Tempestas Caeli, Pluvia Ferri) et l'onde de choc de Maximus gardent leur géométrie. Le recul du fusil à pompe et du lance-roquettes ne pousse que sur l'axe horizontal.
- **Repère** : le bras et l'arme du héros suivent la visée, et un petit viseur apparaît à 46 px quand le tir quitte l'horizontale.
- **IA des arènes versus** : elle vise en haut ou en bas quand un adversaire est droit au-dessus, au-dessous ou sur la diagonale à 45 degrés avec ligne dégagée, avec les mêmes temps de réaction et salves qu'à plat. Un tir vertical renvoyé par la mêlée repart en sens inverse.
- **Équilibre** : aucun ennemi de la campagne n'a été modifié (mêmes tirs, mêmes points de vie, même cadence), et la cadence des armes est inchangée. Les boucliers des Scutarii ne bloquent que les tirs de face : un tir droit venu d'en haut ou d'en bas les contourne.

## Pause et quartier général

- **Pause** (commun à la salle de jeux) : reprendre, comment jouer, volume de la musique et des bruitages, difficulté, plein écran, records, sauvegarde, commandes, retour au titre, salle de jeux.
- **Quartier général** (en mission) : Codex, réglages d'affichage, recommencer le niveau, carte de campagne.

Les réglages et les records sont conservés d'une visite à l'autre. Il n'y a pas de progression à sauvegarder : tous les niveaux sont ouverts.

## Records et code de sauvegarde

- **Records** (menu Pause), affichés pour la difficulté choisie : temps par niveau, ennemis en une mission, frères libérés, meilleure arène de survie, victoires et défaites contre l'IA en zone et au drapeau.
- Seules les parties terminées comptent. En versus, il faut que les joueurs soient tous du même côté, face à des IA seulement.
- **Sauvegarde** (menu Pause) : un code à copier ou un fichier, pour passer réglages et records d'un appareil à l'autre.

## Lancer en local

Ouvrir `index.html`, ou servir le dossier :

```
python3 -m http.server 8080
```

## Structure

```
index.html            le jeu complet (HTML, CSS, JavaScript)
js/socle.js           menu Pause commun à la salle de jeux (ne pas modifier ici)
js/records.js         records des missions et des arènes
js/guide.js           bulles « Comment jouer » de chaque genre de partie
js/niveaux.js         niveaux I à IV
js/bosses.js          boss des niveaux I à IV
js/provinces.js       niveaux VI à IX, leurs boss, dangers et décors
js/decor.js           tuiles, plateformes, décors et arrière-plans
js/portraits.js       portraits des héros et des boss (sélection, Codex, entrées)
js/scenes.js          ouverture de campagne, entrées des boss, vibrations
js/entree.js          carton d'entrée et vibrations communs à la salle (ne pas modifier ici)
js/versus.js          arènes versus : cartes, règles, IA
js/extras.js          plein écran, version, hors ligne, menus à la manette (toutes les manettes)
js/intro.js           écrans d'ouverture communs (FloMilio, Waitoz), au lancement seulement
outils/controle.mjs   contrôles automatiques (saut contre un mur, drapeau, deux manettes, intro, bouton pause)
outils/controle_provinces.mjs   contrôles des niveaux VI à IX
outils/controle_ameliorations.mjs   contrôles de la 1.8.0 (saut, niveaux I à IV, boss, mise en scène, vibrations)
outils/controle_visee.mjs   contrôles de la visée haut et bas (clavier, manette, tactile, armes, ennemis touchés, IA, écrans)
sw.js, manifest.webmanifest, icons/
```

## Contrôler

```
node outils/controle.mjs        # navigateur invisible et muet (Playwright), zéro erreur de console attendue
node outils/controle.mjs --only=1   # une seule série (1 à 5)
node outils/controle_visee.mjs  # la visée haut et bas ; --only=n pour une série (1 à 6)
node outils/controle_provinces.mjs
node outils/controle_ameliorations.mjs  # --only=n pour une série (1 à 5)
```

## Mettre à jour

Un `git push` sur `main` redéploie le site. À chaque version, incrémenter `VERSION` dans `js/extras.js` et dans `sw.js`.

## Crédits et licence

Code sous licence MIT, Louis Rouanet ([arx-systema.fr](https://arx-systema.fr)).

Parodie amateur, gratuite et non officielle, sans lien avec Free Lives, Devolver Digital ou Nintendo. Les noms qui évoquent leurs œuvres appartiennent à leurs détenteurs et ne sont pas couverts par la licence MIT. Toute ressemblance de nom avec une personne existante est fortuite. Thème d'introduction d'après *Casse-Noisette* de Tchaïkovski (domaine public).
