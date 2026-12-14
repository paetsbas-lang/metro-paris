# Métro Paris — Trouvez toutes les stations

Jeu de placement des stations du métro parisien sur une carte interactive :
tapez le nom d'une station dans la barre de recherche et elle apparaît sur la carte.
Objectif : compléter tout le réseau (310 stations, lignes 1 à 14 + 3bis et 7bis).

## Deux versions, une seule logique

| Version | Fichier | Usage |
|---|---|---|
| **Navigateur** | `index.html` | Desktop & navigateur mobile, mise en page adaptative |
| **Mobile (PWA)** | `mobile/index.html` | Installable sur tablette/smartphone, plein écran, **hors-ligne** |

La logique de jeu (`js/app.js`) et les données (`js/data.js`) sont partagées ;
seules les feuilles de style diffèrent (`style.css` + `mobile/mobile.css`).

## Modes de jeu

- **Défi complet** — trouvez les 310 stations à la barre de recherche.
- **Par ligne** — choisissez une ligne et complétez uniquement ses stations
  (badges de progression par ligne, emplacements vides activables).
- **Placement libre** — touchez la carte : la station la plus proche est révélée avec sa distance.
- **Chrono 10 min** — un maximum de stations en temps limité.

Fonctionnalités : autocomplétion tolérante (accents, casse, tirets), indices (💡),
tracés des lignes colorés, noms affichables, liste des stations trouvées,
sauvegarde automatique de la progression (localStorage), écran de victoire.

## Lancer

Aucun build. Servez le dossier (requis pour la PWA et le service worker) :

```bash
python3 -m http.server 8000
# Version navigateur : http://localhost:8000/
# Version mobile/PWA : http://localhost:8000/mobile/
```

Sur smartphone/tablette : ouvrez `…/mobile/`, puis « Ajouter à l'écran d'accueil ».
L'app s'installe alors comme une application native (plein écran, icône, hors-ligne).

## Données

- Stations : base « Gares & stations » Île-de-France Mobilités (~2021), complétée
  avec les ouvertures 2021-2024 (M11 est, M14 nord : Pont Cardinet, Porte de Clichy,
  Saint-Denis Pleyel ; M4 : Bagneux - Lucie Aubrac). Coordonnées de ces ajouts
  approximatives à ~100 m.
- Tracés : géométries OpenStreetMap (via le projet open-source *les-stations-de-metro*) ;
  tracés M6, M7b, M8, M13 et prolongements récents reconstruits par chaînage des stations.
- Fond de plan : **dessiné localement** (Seine, îles, bois, labels) — aucune tuile externe,
  aucune clé API, fonctionne intégralement hors-ligne.
- Polices : Inter / Outfit (Google Fonts, avec repli système hors-ligne).

## Structure

```
index.html            Version navigateur
style.css             Styles partagés (thème sombre)
js/data.js            Stations + tracés (données intégrées)
js/app.js             Logique de jeu partagée
mobile/
  index.html          Version PWA (même DOM, surcharges tactiles)
  mobile.css          Surcharges mobile/tablette (bottom sheet, safe-areas)
  manifest.webmanifest  Manifeste PWA
  sw.js               Service worker (coque hors-ligne + cache tuiles)
  icons/              Icônes PWA (192/512/maskable/180)
```
