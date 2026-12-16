# Pelagos

Jeu d’exploration sous-marine en 3D pour navigateur. Choisis ton matériel, plonge à Raja Ampat, dans l’atoll de Baa ou à Exuma, puis conserve tes photos et vidéos dans un carnet local.

![Tortue à Raja Ampat, visuel du menu](assets/0.jpg)

## Essai du rendu sous-marin

En plongée, le bouton en forme d’œil ou la touche C masquent les commandes. Réutilise le bouton ou la touche pour rétablir les commandes. La caméra suit la faune dès l’immersion. Tu peux reprendre la main à tout instant. Le déplacement reste limité à la zone de plongée.

Le rendu combine une géométrie animée en temps réel, un éclairage directionnel et des ombres portées. Deux textures générées par IA servent de référence pour la lumière de la surface et pour le calcaire du récif. Les animaux, les colonies, le sable et les bancs de poissons sont modélisés dans le moteur. Le décor est une interprétation visuelle des sites.

Un ordinateur avec accélération graphique permet d’évaluer la mise au point et les ombres mobiles. La résolution d’affichage s’ajuste selon la cadence. Le rendu logiciel utilise une variante allégée avec ombres fixes sur le récif, sans effets optiques de profondeur. Le bouton photo conserve la résolution maximale du profil actif.

## Atlas des sites

[Ouvrir la carte du monde](https://pelago-diving.netlify.app/#atlas) pour découvrir les 50 fiches, réparties en 7 régions et 10 familles de milieux. La recherche accepte un site, un pays ou une espèce. L’onglet Priorités reprend les dix sites retenus pour le développement. Le marque-page de chaque fiche l’ajoute aux favoris du carnet sur ce navigateur. L’onglet Plongées 3D donne accès aux trois décors jouables.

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

Pour nager, utilise ZQSD, WASD ou le joystick. Appuie sur F pour suivre un animal, P pour le photographier et V pour filmer. Consulte le [guide de jeu](LISEZ-MOI.txt) pour les commandes complètes et les formats d’export.

## Déploiement sur Netlify

Le site suit la branche `main`. Laisse le répertoire de base à la racine du dépôt. Le fichier [netlify.toml](netlify.toml) lance la compilation et copie le jeu autonome dans `dist/index.html`. Netlify publie uniquement `dist`. La page de téléchargement des vidéos reste réservée aux exports locaux.

## Architecture

Le script `build.cjs` assemble le jeu, ses polices, ses images et ses sons dans un seul fichier HTML. Il enregistre également une copie dans `public/index.html`. Le code de l’interface se trouve dans `app.js` et `style.css`.

Le moteur WebGL 2 et les déplacements sont dans ocean.js. Les modules water.js et lens.js gèrent la lumière et la mise au point. Les modèles et animations sont dans fauna.js, manta.js, shark.js, shoals.js, reef.js et seabed.js. Le journal utilise IndexedDB pour les médias, localStorage pour les plongées et les préférences. L’interface, le monde et la bande-son sont livrés localement, sans collecte ni serveur de données. Le fond de carte est issu de Natural Earth via world-atlas. Voir Licences.txt pour les composants.

## Test et fabrication des supports

Les scripts de production ciblent Linux avec Chromium dans /usr/bin/chromium, Playwright pour Node, FFmpeg et Python avec NumPy, Pillow et SciPy. Installer Playwright avec `npm install --no-save playwright`. Les scripts utilisent /tmp pour les rendus intermédiaires. Depuis la racine du projet, serveur de jeu lancé, `npm test` vérifie les trois plongées, le carnet et le téléchargement.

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
