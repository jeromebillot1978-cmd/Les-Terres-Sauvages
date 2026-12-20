# Les Terres Sauvages

Jeu 3D de garde forestier dans le navigateur (Three.js, sans installation).

- Éteindre les feux de forêt qui se propagent (orages et foudre compris)
- Guetter la fumée du haut des tours de guet
- Remplir sa citerne aux réservoirs ou à la mare
- Ramasser les 130 déchets de la vallée (dont 6 décharges sauvages)
- Observer les animaux en liberté : cerfs, lapins, renards, sangliers, ours, bêtes des fermes, oiseaux (carnet de faune)
- Retrouver 12 trésors cachés avec le détecteur

- Survie : faim, chaleur, bois, pierres, baies, feux de camp et cabane à construire en 3 étapes

- Rénovation des 5 fermes abandonnées : déblayer, réparer clôtures et murets, abreuvoirs, potagers ; provisions chaque matin

- Quad tout-terrain et 3 circuits chronométrés (forêt, pâturages, cimes) avec médailles et records

- Carrière : 6 grades avec avantages réels, réputation de la vallée de 0 à 100 % en 5 paliers, missions du jour, journal (J)

- Monde vivant : animaux avec besoins, territoires, petits, sommeil et réactions au bruit et aux feux ; sauvetages (blessés, malades, piégés, égarés) ; personnages (vétérinaire, mécanicien, marchande, garde, fermiers, randonneurs) ; événements aléatoires ; incendies avec vent, sécheresse, 3 niveaux, pare-feu, zones brûlées et bâtiments menacés

- Base évolutive en 5 niveaux, fabrication de 8 équipements et de trousses, cultures (blé, carottes, pommes de terre, maïs, tomates), élevage (œufs, lait, laine), cuisine (6 recettes dont 2 à découvrir), pêche (6 espèces dont une légendaire)

- Exploration : 12 lieux (grotte des cristaux, cascade, mine abandonnée, refuge des cimes, ruines, 3 points de vue, 3 lieux secrets), pistage d’animaux rares (lynx, loup gris, cerf blanc), tente de campement, expédition des cimes, trésor mystérieux
- Quad : carburant, usure, révision, moteur, pneus tout-terrain, phares, coffre, remorque et missions de transport
- Météo : tempête (arbres abattus), neige (sol enneigé, froid, déplacements ralentis), brouillard (moins de visibilité), sécheresse
- Restauration écologique : replanter les zones brûlées, décharges devenues clairières, retour de la faune et des promeneurs
- 24 succès, conseil automatique de qualité graphique si le jeu manque de fluidité

À venir : intégration Playgama.

Lancer : servir le dossier avec n'importe quel serveur web statique et ouvrir `index.html`.

## Version Playgama

Le jeu est prêt à être envoyé sur [Playgama](https://playgama.com) : on zippe le contenu du dépôt (sans `.git`), avec `index.html` à la racine.

- **Bridge SDK** (`vendor/playgama-bridge.js`, v2.5.3) chargé en premier, avec `playgama-bridge-config.json`. Le jeu attend `bridge.initialize()` (`js/boot.js`), envoie la progression de chargement puis `game_ready`.
- **Aucune ressource externe** : Three.js, polices et sons sont dans le dépôt (`vendor/`, `fonts/`, `audio/`).
- **Sauvegardes** via `bridge.storage` (`js/platform.js`) au lieu de `localStorage`.
- **Son** : vrais fichiers `.ogg` (`audio/`), bouton muet, coupure quand la plateforme ou l’onglet met en pause ou coupe le son.
- **Pause** : touche P (Échap n’est plus utilisée) ; le jeu se fige pendant les pauses de la plateforme.
- **Publicités** interstitielles seulement aux pauses naturelles : sortie du menu pause, sommeil (cabane, tente), évanouissement, fin de course.
- **Langues** : anglais par défaut, français si la plateforme est en français (`platform.language`). Les textes source sont en français ; `js/i18n.js` les traduit à l’affichage avec `js/lang-en.js`.
- **Mobile** (selon `device.type`) : commandes tactiles, aucune indication de touches clavier, pas de sélection de texte par appui long.

Le titre du jeu reste « Les Terres Sauvages » dans les deux langues : c’est ce nom qu’il faut donner à la fiche Playgama.
