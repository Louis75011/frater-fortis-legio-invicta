# Broforce: Legio Invicta

**[Jouer en ligne](https://broforce-legio-invicta.vercel.app)** - miroir sur [GitHub Pages](https://louis75011.github.io/broforce-legio-invicta/)

Run-and-gun 2D rétro inspiré de Broforce, dans une légion romaine d'arcade. Décors destructibles, un ou deux joueurs sur le même écran.

## Principe

- 5 niveaux et une arène de survie, tous en accès libre.
- Libérer les frères d'armes en cage donne une vie et change de héros.
- Position baissée pour esquiver les tirs hauts et les lasers.
- Extraction finale en hélicoptère, à piloter soi-même.

## Héros

Guillaumus, Florianus, Emilius, Luigus, Super Marius, Ludovicus, Maximus et Seneca, chacun avec son arme et son attaque spéciale.

## Ennemis et boss

- Pierra Hillardum, éclaireuse peureuse, et les molosses Crux Joachimus.
- Miles Gregarius, Funditor Ignis, Venator Umbrae, Pyrophorus, drones Vespula, Scutarius Ferreus.
- Centurio Ferreus, Centurio Vipera, Ignis Colossus, Machina Belli.
- Kassandrum la Timp, en boss direct au niveau V.

## Commandes

| Action | Joueur 1 | Joueur 2 | Manette | Tactile |
|---|---|---|---|---|
| Bouger | Q D | flèches | stick, croix | ◀ ▶ |
| Sauter | Z | ↑ | A, croix haut | Saut |
| Se baisser | S | ↓ | stick ou croix bas | ▼ |
| Tirer | F | K | X, RB, RT | Tir |
| Mêlée | G | L | B, LB | épées |
| Spécial | H | M | Y, LT | Spé |
| Pause | Échap | Échap | Start | bouton Pause |
| Plein écran | bouton | bouton | Select | bouton |

Les réglages proposent les dispositions AZERTY, QWERTY et solo aux flèches. À la manette, les menus se parcourent à la croix, A valide, B revient.

## Lancer en local

Ouvrir `index.html`, ou servir le dossier :

```
python3 -m http.server 8080
```

## Structure

```
index.html            le jeu complet (HTML, CSS, JavaScript)
js/extras.js          plein écran, version, hors ligne, menus à la manette
sw.js, manifest.webmanifest, icons/
```

## Mettre à jour

Un `git push` sur `main` redéploie le site. À chaque version, incrémenter `VERSION` dans `js/extras.js` et dans `sw.js`.

## Crédits et licence

Code sous licence MIT, Louis Rouanet ([arx-systema.fr](https://arx-systema.fr)).

Parodie amateur, gratuite et non officielle, sans lien avec Free Lives, Devolver Digital ou Nintendo. Les noms qui évoquent leurs œuvres appartiennent à leurs détenteurs et ne sont pas couverts par la licence MIT. Toute ressemblance de nom avec une personne existante est fortuite. Thème d'introduction d'après *Casse-Noisette* de Tchaïkovski (domaine public).
