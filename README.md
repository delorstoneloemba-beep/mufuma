# Mufuma — Racines & Héritage

**Mufuma** · *Racines & Héritage* — Arbre généalogique **100% local**.

Application de généalogie **sans serveur** : ouvrez `index.html` en double-clic dans votre navigateur (Chrome, Edge, Firefox…). Aucune installation, aucun réseau, aucune donnée ne quitte votre appareil.

## Lancement
1. Double-cliquez sur `index.html`.
2. L'écran de lancement (logo animé) s'affiche ~2 s.
3. Connectez-vous : bouton **« Accéder à la démo en 1 clic »** (compte `demo@racines.local` / `racines2026`) ou créez un compte local.
4. Explorez l'arbre de démonstration (28 personnes, 5 générations, lignées Moreau / Perrin / Leroy…). Un nouveau compte local démarre avec un arbre vide (**Outils → Recharger la démo** pour y charger l'exemple).

## Mise en ligne
Le site est entièrement statique : il peut être servi tel quel par n'importe quel hébergeur de fichiers (GitHub Pages, Netlify, Cloudflare Pages…), sans étape de construction. Avec GitHub Pages : dépôt → **Settings → Pages → Deploy from a branch → `main` / racine**. Le fichier `.nojekyll` indique à GitHub de publier les fichiers sans transformation.

Une fois en ligne, le site est accessible depuis n'importe quel appareil, mais **les données restent dans le navigateur de chaque visiteur** : rien n'est envoyé à l'hébergeur, et un arbre saisi sur un téléphone n'apparaît pas sur un ordinateur. Pour passer d'un appareil à l'autre : **Outils → Exporter (JSON)** puis **Importer (JSON)**.

## Fonctionnalités
- 🌳 **Arbre interactif** — vue Clan (descendants) et vue Ancêtres, zoom **+/−/⌖ + molette** ancré au centre (badge % visible), déplacement à la souris, clic pour la fiche, double-clic pour recentrer.
- 🧬 **Organigramme des liens** — diagramme centré sur une personne : ▲ origines (parents, grands-parents jusqu'à 4 générations) et ▼ descendances (enfants, petits-enfants jusqu'à 3 générations), conjoint, fratrie en pointillés. Sélecteur de personne, réglage des profondeurs, zoom **+/−/⌖ + molette**, **export SVG** et **impression**. Accessible via le menu *Organigramme*, l'onglet *Liens complets* ou le bouton de la fiche *« Organigramme des liens »*. Double-clic sur un nœud pour en faire la nouvelle personne centrale.
- 👥 **Personnes** — barre de filtres complète : **recherche** (nom, lieu, profession, note), **sexe**, **statut** (vivants/décédés), **génération**, **lieu de naissance**, **tri** (A→Z, Z→A, naissance) + **réinitialisation**. Deux affichages : **▦ Cartes** (grille) et **≡ Liste** (lignes avec dates, profession, lieu, statut), chacun avec **sa propre barre de défilement**. Survol : la bordure de la ligne/carte change de couleur (or / vert) — y compris en thème sombre. **Clic sur une personne** → petite page avec sa **photo** (issue de la Galerie) et toutes ses informations (parents, conjoint, enfants, frères & sœurs, dates, lieux, profession, note), plus les raccourcis **🌳 Voir dans l'arbre** et **🖼 Photos**.
- 🖼 **Galerie** — photos et images de vos proches : ajout multiple (JPG/PNG/WebP, redimensionnées localement), légende, **rattachement à une personne**, filtres (personne, tri) et **visionneuse plein écran** (navigation ←/→, `Échap` pour fermer, suppression). Stockage local dans **IndexedDB** (grande capacité ; repli sur `localStorage` si indisponible).
- 📊 **Statistiques** — totaux, générations, lieux, lignée la plus profonde.
- ➕ **Ajout / modification / suppression** avec liens automatiques (père, mère, conjoints, enfants, frères et sœurs).
- 🛠 **Outils** — export et import JSON (sauvegarde complète), export et import GEDCOM, recharge de la démo, effacement (photo et profil complets sont dans la zone Déconnexion, voir ci-dessous).
- 💾 **Barre supérieure** — avatar cliquable (petite page profil) + icône circulaire **Déconnexion** (contour rouge). L'export JSON reste accessible dans **Outils → Exporter**.
- 👤 **Profil (zone Déconnexion)** — cliquez la **photo** (en haut à droite ou dans le menu) : une **petite page** s'ouvre avec l'image en grand et les **informations de l'utilisateur** (prénom, nom, e-mail, naissance, lieu, profession, à propos). Les éléments du menu sont affichés **en liste** (icône + désignation) : 👁 **Voir le profil** · ✎ Modifier mon profil (prénom, nom, e-mail, date/lieu de naissance, profession, mot de passe, à propos) · 🌙 Mode sombre/clair · ⎋ Se déconnecter. Le changement de photo se fait depuis **Voir le profil** (📷 Changer / 🗑 Retirer).
- 🔒 **Confidentialité** — stockage uniquement dans le navigateur (`localStorage` pour l'arbre, le profil et le thème ; IndexedDB pour la galerie). Chaque compte a **son propre arbre et sa propre galerie** ; les « comptes » servent uniquement à séparer vos espaces sur cette machine (mots de passe non chiffrés, ne pas réutiliser un mot de passe personnel).
- 👫 **Unions multiples** — une personne peut avoir plusieurs unions (remariage, polygamie). Chaque union porte une date, un lieu et une fin éventuelle (séparation, divorce). Elles se gèrent dans la fiche de la personne : **＋ Ajouter une union**, ✎ modifier, × retirer. Dans l'arbre, les conjoints sont placés de part et d'autre de la personne ; un cœur creux signale une union terminée. L'organigramme n'affiche que le conjoint principal (union en cours la plus ancienne).
- 📅 **Dates partielles et approximatives** — naissance, décès et unions acceptent `14/03/1882`, `03/1882`, `1882`, ainsi que « vers 1880 », « avant 1900 », « après 1850 ». Une personne peut être marquée décédée sans date connue. L'âge est précédé de « env. » quand une date est incomplète.
- 🤝 **Adoption / accueil** — le lien avec les parents peut être biologique, adoptif ou d'accueil (trait en pointillés dans l'arbre).
- 🔁 **GEDCOM** — import et export au format GEDCOM 5.5.1 (**Outils**), pour échanger avec les autres logiciels de généalogie : personnes, parenté, unions, dates, lieux, professions, notes. Les photos ne sont pas transportées ; seul l'encodage UTF-8 est lu.
- 🔑 **Mots de passe** — enregistrés sous forme d'empreinte salée (PBKDF2-SHA-256), jamais en clair ; les comptes créés avec une version antérieure sont convertis à la première connexion. **Les données de l'arbre, elles, ne sont pas chiffrées** : toute personne ayant accès au navigateur peut les lire.
- 📱 **Tactile** — déplacement au doigt et zoom par pincement dans l'arbre et l'organigramme.
- 🖥 **Responsive** (`css/responsive.css`) — l'interface s'adapte à la largeur de l'écran :
  - **téléphone (≤ 640 px)** : navigation en bas de l'écran, fiche de la personne en volet bas (bouton × pour fermer), formulaires et filtres sur une colonne, arbre ouvert à 70 % ;
  - **tablette (641–960 px)** : barre latérale en icônes, fiche en tiroir à droite ;
  - **bureau (961–1499 px)** : trois colonnes ;
  - **grand écran (≥ 1500 px)** : panneaux latéraux élargis.
  Les téléphones à l'horizontale (faible hauteur) ont une barre supérieure réduite.

## Architecture
```
index.html          écran de lancement + connexion + structure app
css/style.css       design system (vert forêt / or / crème), aucune ressource externe
css/aero.css        couche Aero : verre dépoli, profondeur, reflets, animations
css/responsive.css  adaptation aux écrans : téléphone, tablette, bureau, grand écran
js/data.js          données de démonstration (28 personnes, 10 unions)
js/dates.js         dates partielles / approximatives (logique pure, testée)
js/gedcom.js        import / export GEDCOM 5.5.1 (logique pure, testée)
js/app.js           interface : auth locale, arbre SVG, CRUD, unions, galerie, export/import
tests/              tests automatiques (node --test)
assets/logo.svg     logo arbre : couronne, tronc, branches, sol et racines + nœuds famille
```
- Technologies : **HTML + CSS + JavaScript vanilla**, scripts classiques (compatible `file://`), SVG pour l'arbre, `localStorage` pour la persistance.
- Aucune CDN, police externe ou bibliothèque : tout fonctionne hors-ligne et sans serveur.
- Tous les chemins sont relatifs : le site fonctionne aussi bien en double-clic que depuis un hébergement statique, y compris dans un sous-dossier (aucun backend).

## Couche Aero (`css/aero.css`)
- **Verre dépoli** : `backdrop-filter` sur barre supérieure, barre latérale, fiche détail, barre d'outils, cartes, panneaux, modales et menus — avec version **sombre** dédiée
- **Profondeur** : ombres portées douces + liseré lumineux interne (`inset`) sur chaque surface
- **Reflets** : brillance haute sur les cartes et les boutons, balayage lumineux au survol, halo conique animé derrière le logo de l'écran de lancement
- **Fond aurora** : dégradés radiaux verts/or en lente dérive derrière l'interface (30 s)
- **Animations** : apparition des vues (fade + translation), modales (montée), menus (pop), toasts, nœuds de l'arbre (survol), icônes et pastilles
- **Accessibilité** : `focus-visible` doré, `prefers-reduced-motion` désactive toutes les animations

## Export / Import
**Outils → Exporter (JSON)** enregistre `{ persons, unions, photos }` : l'arbre et les photos de la galerie. Réimportable via **Outils → Importer (JSON)** : l'import remplace l'arbre du compte connecté, et la galerie seulement si le fichier contient des photos. Les données importées sont vérifiées (identifiants, dates, liens de parenté, images).

## Tests
Les modules de dates et de GEDCOM sont couverts par des tests automatiques (Node.js 20 ou plus, aucune dépendance) :
```
node --test
```
Pour essayer l'application via un serveur local plutôt qu'en double-clic : `python -m http.server 8765` puis `http://localhost:8765`.

## Modèle de données
```
personne = { id, prenom, nom, sexe, naissance, naissanceQ, deces, decesQ, decede,
             lieuNaissance, lieuDeces, profession, bio, pereId, mereId, filiation }
union    = { id, aId, bId, date, dateQ, lieu, fin, finQ, termine }
```
Une date vaut `AAAA`, `AAAA-MM` ou `AAAA-MM-JJ` ; son qualificatif (`…Q`) vaut `""`, `abt` (vers), `bef` (avant) ou `aft` (après). `filiation` vaut `""`, `adoptive` ou `accueil`.

## Réinitialiser
**Outils → Recharger la démo** restaure les 28 personnes de démonstration.
