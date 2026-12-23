# Pelagos

Jeu d’exploration sous-marine en 3D pour navigateur. Équipe-toi, explore douze sites en visite guidée ou en nage libre, puis conserve tes photos et vidéos dans un carnet local.

![Banc de barracudas de Sipadan en temps réel](assets/dives/3.jpg)

## Douze destinations

Utilise **Tout voir** pour choisir une plongée, puis **Plonger** pour l’ouvrir. Le filtre **Jouables** de l’atlas réunit les dix sites prioritaires dont les fiches permettent de lancer une immersion. Cape Kri ouvre la scène régionale de Raja Ampat. Baa et Exuma sont les deux destinations supplémentaires du jeu, accessibles depuis le sélecteur. Les neuf nouvelles vignettes sont des captures du moteur.

| Destination | Sujet photo | Accès depuis la racine du jeu |
| --- | --- | --- |
| Barracuda Point, Sipadan | Le tourbillon de barracudas vu d’en dessous | `#spot/2` |
| SS Thistlegorm, Égypte | La proue, le treuil et les camions dans les cales | `#spot/11` |
| Fakarava, Polynésie française | Les requins de récif dans la passe | `#spot/28` |
| Cenote Angelita, Mexique | Les branches au-dessus du nuage de sulfure | `#spot/34` |
| Silfra, Islande | Les parois de la faille de basalte | `#spot/45` |
| Kona, Hawaï | Les mantas sous les projecteurs de nuit | `#spot/30` |
| Point Lobos, Californie | Les garibaldis entre les frondes de kelp | `#spot/44` |
| Yonaguni, Japon | Les grandes terrasses rocheuses | `#spot/32` |
| Great Blue Hole, Belize | Les stalactites sous le surplomb | `#spot/33` |
| Raja Ampat, Indonésie | La tortue imbriquée | `#spot/1` |
| Atoll de Baa, Maldives | La raie manta | Tout voir |
| Exuma, Bahamas | Le requin de récif | Tout voir |


## Essai du rendu sous-marin

En plongée, le bouton en forme d’œil ou la touche C masquent les commandes. Réutilise le bouton ou la touche pour rétablir les commandes. La caméra suit le sujet dès l’immersion. Tu peux reprendre la main à tout instant. Le déplacement reste limité à la zone de plongée.

Le rendu combine une géométrie animée en temps réel, un éclairage directionnel et des ombres portées. Deux textures générées par IA servent de référence pour la lumière de la surface et pour le calcaire du récif. Les animaux, les colonies, le sable et les bancs de poissons sont modélisés dans le moteur. Le décor est une interprétation visuelle des sites.

Un ordinateur avec accélération graphique permet d’évaluer la mise au point et les ombres mobiles. La résolution d’affichage s’ajuste selon la cadence. Le rendu logiciel utilise une variante allégée avec ombres fixes sur le récif, sans effets optiques de profondeur. Le bouton photo conserve la résolution maximale du profil actif.

## Atlas des sites

[Ouvrir la carte du monde](https://pelago-diving.netlify.app/#atlas) pour découvrir les 50 fiches, réparties en 7 régions et 10 familles de milieux. La recherche accepte un site, un pays ou une espèce. Le filtre Jouables reprend les dix sites prioritaires. Le marque-page de chaque fiche l’ajoute aux favoris du carnet sur ce navigateur. L’onglet Plongées 3D donne accès aux douze décors jouables.

Le bouton de partage copie un lien vers la fiche, par exemple [Barracuda Point](https://pelago-diving.netlify.app/#atlas/2). Chaque fiche propose une idée de photo. Les illustrations générées par IA évoquent les milieux et peuvent servir à plusieurs fiches.

Le fichier [data/sites.json](data/sites.json) contient la sélection éditoriale. Chaque `id` est stable et sert au partage et aux favoris. Les champs `region` et `family` sont des indices à partir de zéro. Les repères `map` sont approximatifs et impropres à la navigation. Les coordonnées GPS précises, la bathymétrie et les autres données manquantes restent à documenter. Une valeur `null` indique une information absente ou sans objet. Les références générales n’ont pas été vérifiées site par site.

## Démarrage rapide

Utilise Node.js 22 ou 24 avec npm. Depuis un terminal, exécute les commandes suivantes.

```sh
git clone https://github.com/michelruiz56380-afk/pelagos.git
cd pelagos
npm ci
npm run build
```

Ouvre `Pelagos.html` dans un navigateur compatible WebGL 2 ou lance `npm start` avec Python 3 et rends-toi sur [localhost:3000](http://localhost:3000). Relance `npm run build` après chaque modification des sources.

Sur mobile, touche le décor pour nager vers le point choisi. Un cercle turquoise indique la cible. Touche ailleurs pour changer de cap. La nage ralentit puis s’arrête à environ un mètre du décor ou plus tôt si un obstacle bloque le passage. En pleine eau, chaque toucher fait avancer le plongeur de cinq mètres au maximum. Glisse le doigt pour arrêter la nage et regarder autour de toi. Sur ordinateur, un clic a le même effet.

Le joystick, les chevrons, ZQSD et WASD permettent de reprendre la main. Appuie sur F pour reprendre le parcours, P pour photographier le sujet et V pour filmer. Consulte le [guide de jeu](LISEZ-MOI.txt) pour les commandes complètes et les formats d’export.

## Déploiement sur Netlify

Le site suit la branche `main`. Laisse le répertoire de base à la racine du dépôt. Le fichier [netlify.toml](netlify.toml) lance la compilation et copie le jeu autonome dans `dist/index.html`. Netlify publie uniquement `dist`. La page de téléchargement des vidéos reste réservée aux exports locaux.

## Architecture

Le script `build.cjs` assemble le jeu, ses polices, ses images et ses sons dans un seul fichier HTML. Il enregistre également une copie dans `public/index.html`. Le code de l’interface se trouve dans `app.js` et `style.css`.

`destinations.js` définit les conditions de jeu. Pour préserver les entrées du carnet, ajoute les futures destinations en fin de liste sans changer les indices existants. `sites.js` associe les identifiants de l’atlas aux scènes de `geology.js`, `pacific.js`, `sipadan.js`, `wreck.js` et `kelp.js`. Les coordonnées de l’atlas sont approximatives et les profondeurs du jeu sont fictives.

Le moteur WebGL 2 et les contraintes de déplacement sont dans ocean.js. Le module gestures.js distingue le toucher bref du glissement. Le module swim.js projette le point touché dans la scène et pilote la nage jusqu’à une position fixe. Le repère reste en dehors du canevas pour préserver les photos et vidéos. Les modules water.js et lens.js gèrent la lumière et la mise au point. Les modèles et animations sont dans fauna.js, manta.js, shark.js, shoals.js, reef.js et seabed.js. Le journal utilise IndexedDB pour les médias, localStorage pour les plongées et les préférences. L’interface, le monde et la bande-son sont livrés localement, sans collecte ni serveur de données. Le fond de carte est issu de Natural Earth via world-atlas. Voir Licences.txt pour les composants.

## Test et fabrication des supports

Les scripts de production ciblent Linux avec Chromium dans /usr/bin/chromium, Playwright pour Node, FFmpeg et Python avec NumPy, Pillow et SciPy. Installer Playwright avec `npm install --no-save playwright`. Les scripts utilisent /tmp pour les rendus intermédiaires. Depuis la racine du projet, serveur de jeu lancé, `npm test` vérifie les trois plongées d’origine, le carnet et le téléchargement.

`npm run test:spots` vérifie les douze scènes 3D en rendu logiciel via Chromium. Il teste les images et leur animation, le cadrage initial, la nage libre, le retour au suivi et la libération des ressources graphiques. Pour ne tester que Silfra et Kona, utilise `npm run test:spots -- 7 8` depuis le répertoire du projet. Ce test ne nécessite aucun serveur.

Après compilation, `npm run test:mobile` vérifie les distances d’arrêt et la gestion des gestes, puis simule un écran tactile dans Chromium. Il teste la nage, le glissement, le retour au suivi et le cadrage vertical en mode paysage. Sans `PELAGOS_URL`, le test utilise le jeu local.

Après compilation, `npm run test:atlas` vérifie les 50 fiches, la carte, les filtres, les favoris et le partage sur ordinateur et en format mobile. Ce test local fonctionne sans serveur. Pour tester une version déployée, définir `PELAGOS_URL` avec l’adresse de la racine du jeu, barre oblique finale comprise.

Pour reproduire les montages, lancer les commandes suivantes dans leur ordre. Le rendu peut prendre plusieurs minutes selon le matériel.

```sh
python soundtrack.py
python mix.py
mkdir -p /tmp/frames
node_modules/.bin/esbuild render.js --bundle --loader:.jpg=dataurl --outfile=/tmp/render.js
node shot.cjs full
node titles.cjs
node hud.cjs
python montage.py
node vision.cjs
```

La position initiale des poissons est reproductible pour chaque site. La répartition des particules en suspension varie à chaque immersion.

Les fichiers exportés sont exclus du dépôt. Pour préparer la page locale de téléchargement, exécuter ces commandes après le rendu des vidéos, avec les utilitaires zip et ImageMagick.

```sh
cp Pelagos-horizontal.mp4 Pelagos-vertical.mp4 public/videos/
zip -0 public/videos/Pelagos-videos.zip Pelagos-horizontal.mp4 Pelagos-vertical.mp4
convert /tmp/reel0end.png -quality 95 public/videos/Pelagos-couverture-horizontale.jpg
```

La page se trouve à [localhost:3000/videos/](http://localhost:3000/videos/). Pour envoyer les fichiers en pièces jointes HTTP, arrêter le serveur de développement et lancer `python downloads.py` sur le même port.
