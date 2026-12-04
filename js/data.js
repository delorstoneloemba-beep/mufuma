/* Mufuma — Racines & Héritage — Données de démonstration
   Fichier local, sans serveur. Chargé en <script> classique (file:// compatible).
   Modèle : person = { id, prenom, nom, sexe, naissance, deces, lieuNaissance, lieuDeces,
   profession, bio, pereId, mereId }
   Union = { id, aId, bId } — couple affiché ensemble dans l'arbre.
*/
window.DEMO_USER = {
  nom: "Invité Démo",
  email: "demo@racines.local",
  password: "racines2026"
};

window.DEMO_PERSONS = [
  /* ── Génération 1 : ancêtres racines ─────────────────────────── */
  { id:"p01", prenom:"Henri",  nom:"MOREAU",  sexe:"M", naissance:"1882-03-14", deces:"1954-11-02", lieuNaissance:"Lyon (69)", lieuDeces:"Lyon (69)", profession:"Menuisier", pereId:null, mereId:null, bio:"Fondateur de la lignée Moreau. Menuisier, il a bâti la maison familiale de la rue des Tilleuls." },
  { id:"p02", prenom:"Claire", nom:"DUBOIS",  sexe:"F", naissance:"1888-07-21", deces:"1961-05-17", lieuNaissance:"Saint-Étienne (42)", lieuDeces:"Lyon (69)", profession:"Institutrice", pereId:null, mereId:null, bio:"Institutrice très aimée dans son quartier. Tenait le journal de la famille." },

  { id:"p03", prenom:"René",   nom:"PERRIN",  sexe:"M", naissance:"1885-09-30", deces:"1933-02-11", lieuNaissance:"Grenoble (38)", lieuDeces:"Grenoble (38)", profession:"Cheminot", pereId:null, mereId:null, bio:"Cheminot, passionné de jardinage. Décédé jeune, mais sa bibliothèque se transmet encore." },
  { id:"p04", prenom:"Madeleine", nom:"FAURE", sexe:"F", naissance:"1892-01-08", deces:"1980-08-24", lieuNaissance:"Valence (26)", lieuDeces:"Grenoble (38)", profession:"Coiffeuse", pereId:null, mereId:null, bio:"Coiffeuse et grand-mère bienveillante. Recettes de famille conservées avec soin." },

  /* ── Génération 2 ────────────────────────────────────────────── */
  { id:"p05", prenom:"Jean",   nom:"MOREAU",  sexe:"M", naissance:"1910-04-05", deces:"1981-06-19", lieuNaissance:"Lyon (69)", lieuDeces:"Lyon (69)", profession:"Mécanicien", pereId:"p01", mereId:"p02", bio:"Mécanicien automobile. Transmet sa passion des moteurs à son fils Thomas." },
  { id:"p06", prenom:"Andrée", nom:"MOREAU",  sexe:"F", naissance:"1914-12-02", deces:"1999-10-03", lieuNaissance:"Lyon (69)", lieuDeces:"Annecy (74)", profession:"Infirmière", pereId:"p01", mereId:"p02", bio:"Infirmière au grand cœur. A beaucoup voyagé et rapporté des récits du bord du lac." },

  { id:"p07", prenom:"Pierre", nom:"PERRIN",  sexe:"M", naissance:"1915-06-18", deces:"1989-03-27", lieuNaissance:"Grenoble (38)", lieuDeces:"Grenoble (38)", profession:"Comptable", pereId:"p03", mereId:"p04", bio:"Comptable rigoureux et joueur de pétanque. A constitué le dossier d'archives familial." },
  { id:"p08", prenom:"Suzanne", nom:"PERRIN", sexe:"F", naissance:"1919-09-12", deces:"2005-01-22", lieuNaissance:"Grenoble (38)", lieuDeces:"Grenoble (38)", profession:"Pharmacienne", pereId:"p03", mereId:"p04", bio:"Pharmacienne, elle a mené la pharmacie du centre-ville pendant 40 ans." },

  { id:"p09", prenom:"Marie",  nom:"BERNARD", sexe:"F", naissance:"1912-02-14", deces:"1990-04-08", lieuNaissance:"Bourg-en-Bresse (01)", lieuDeces:"Lyon (69)", profession:"Dactylographe", pereId:null, mereId:null, bio:"Épouse de Jean Moreau. Dactylographe, gardienne des lettres de famille." },
  { id:"p10", prenom:"Michel", nom:"LEROY",   sexe:"M", naissance:"1916-11-25", deces:"1997-07-30", lieuNaissance:"Annecy (74)", lieuDeces:"Annecy (74)", profession:"Menuisier", pereId:null, mereId:null, bio:"Époux d'Andrée. Ébéniste, il fabrique la table de la salle à manger encore en service." },
  { id:"p11", prenom:"Aline",  nom:"ROSSI",   sexe:"F", naissance:"1918-05-03", deces:"2001-12-15", lieuNaissance:"Chambéry (73)", lieuDeces:"Grenoble (38)", profession:"Professeure de musique", pereId:null, mereId:null, bio:"Professeure de piano. Tous les petits-enfants ont pris quelques leçons chez elle." },

  /* ── Génération 3 ────────────────────────────────────────────── */
  { id:"p12", prenom:"Sophie", nom:"MOREAU",  sexe:"F", naissance:"1940-08-16", deces:null, lieuNaissance:"Lyon (69)", lieuDeces:null, profession:"Médecin", pereId:"p05", mereId:"p09", bio:"Médecin généraliste. A numérisé les anciennes photographies de famille." },
  { id:"p13", prenom:"Thomas", nom:"MOREAU",  sexe:"M", naissance:"1942-10-01", deces:null, lieuNaissance:"Lyon (69)", lieuDeces:null, profession:"Ingénieur", pereId:"p05", mereId:"p09", bio:"Ingénieur informaticien. Investi dans la conservation numérique du patrimoine familial." },

  { id:"p14", prenom:"Karim",  nom:"LEROY",   sexe:"M", naissance:"1941-03-19", deces:null, lieuNaissance:"Annecy (74)", lieuDeces:null, profession:"Architecte", pereId:"p10", mereId:"p06", bio:"Architecte. A rénové la maison des grands-parents et y a ajouté un étage." },
  { id:"p15", prenom:"Julie",  nom:"LEROY",   sexe:"F", naissance:"1945-07-23", deces:null, lieuNaissance:"Annecy (74)", lieuDeces:null, profession:"Avocate", pereId:"p10", mereId:"p06", bio:"Avocate en droit des familles. Tenuele cahier des naissances et des mariages." },

  { id:"p16", prenom:"Emma",   nom:"PERRIN",  sexe:"F", naissance:"1944-11-11", deces:null, lieuNaissance:"Grenoble (38)", lieuDeces:null, profession:"Illustratrice", pereId:"p07", mereId:"p11", bio:"Illustratrice jeunesse. A dessiné l'album « Nos racines en images »." },
  { id:"p17", prenom:"Lucas",  nom:"PERRIN",  sexe:"M", naissance:"1947-02-08", deces:null, lieuNaissance:"Grenoble (38)", lieuDeces:null, profession:"Professeur d'histoire", pereId:"p07", mereId:"p11", bio:"Professeur d'histoire. A retrouvé les actes d'état civil des années 1880." },

  { id:"p18", prenom:"David",  nom:"MARTIN",  sexe:"M", naissance:"1939-05-27", deces:null, lieuNaissance:"Villeurbanne (69)", lieuDeces:null, profession:"Pompier", pereId:null, mereId:null, bio:"Époux de Sophie. Ancien pompier volontaire, très apprécié dans le village." },
  { id:"p19", prenom:"Léa",    nom:"CHEN",    sexe:"F", naissance:"1943-09-29", deces:null, lieuNaissance:"Paris (75)", lieuDeces:null, profession:"Traductrice", pereId:null, mereId:null, bio:"Épouse de Thomas. Traduit les correspondances anciennes écrites en italien." },
  { id:"p20", prenom:"Nadia",  nom:"BENALI",  sexe:"F", naissance:"1942-06-15", deces:null, lieuNaissance:"Béjaïa", lieuDeces:null, profession:"Médecin", pereId:null, mereId:null, bio:"Épouse de Karim. Médecin, elle réunit la famille chaque été au lac d'Annecy." },
  { id:"p21", prenom:"Hugo",   nom:"DUBOIS",  sexe:"M", naissance:"1943-12-20", deces:null, lieuNaissance:"Saint-Étienne (42)", lieuDeces:null, profession:"Pharmacien", pereId:null, mereId:null, bio:"Époux de Julie. Pharmacien, il garde les dossiers de santé anciens." },
  { id:"p22", prenom:"Mia",    nom:"KANE",    sexe:"F", naissance:"1945-04-17", deces:null, lieuNaissance:"Lyon (69)", lieuDeces:null, profession:"Comptable", pereId:null, mereId:null, bio:"Épouse de Lucas. Comptable, elle tient à jour les archives des photos." },

  /* ── Génération 4 ────────────────────────────────────────────── */
  { id:"p23", prenom:"Noah",   nom:"MARTIN",  sexe:"M", naissance:"1968-01-30", deces:null, lieuNaissance:"Lyon (69)", lieuDeces:null, profession:"Développeur", pereId:"p18", mereId:"p12", bio:"Développeur web. A créé la première version de cet arbre en 2024." },
  { id:"p24", prenom:"Alice",  nom:"MOREAU",  sexe:"F", naissance:"1970-10-07", deces:null, lieuNaissance:"Lyon (69)", lieuDeces:null, profession:"Archiviste", pereId:"p13", mereId:"p19", bio:"Archiviste. Elle classe et inventorie les documents d'état civil." },
  { id:"p25", prenom:"Sara",   nom:"LEROY",   sexe:"F", naissance:"1972-08-24", deces:null, lieuNaissance:"Annecy (74)", lieuDeces:null, profession:"Graphiste", pereId:"p14", mereId:"p20", bio:"Graphiste. A réalisé le logo de la famille « racines et liens »." },
  { id:"p26", prenom:"Louis",  nom:"DUBOIS",  sexe:"M", naissance:"1974-05-11", deces:null, lieuNaissance:"Annecy (74)", lieuDeces:null, profession:"Agriculteur", pereId:"p21", mereId:"p15", bio:"Agriculteur. Cultive le verger planté par Henri Moreau en 1920." },
  { id:"p27", prenom:"Chloé",  nom:"PERRIN",  sexe:"F", naissance:"1976-09-03", deces:null, lieuNaissance:"Grenoble (38)", lieuDeces:null, profession:"Enseignante", pereId:"p17", mereId:"p22", bio:"Enseignante. Anime l'atelier « Mémoire des anciens » chaque jeudi." },
  { id:"p28", prenom:"Enzo",   nom:"MARTIN",  sexe:"M", naissance:"1999-02-19", deces:null, lieuNaissance:"Lyon (69)", lieuDeces:null, profession:"Étudiant", pereId:"p23", mereId:null, bio:"Petit-fils de Sophie et David. Étudiant en histoire, il apprend les gestes du métier." }
];

window.DEMO_UNIONS = [
  { id:"u01", aId:"p01", bId:"p02" },
  { id:"u02", aId:"p03", bId:"p04" },
  { id:"u03", aId:"p05", bId:"p09" },
  { id:"u04", aId:"p06", bId:"p10" },
  { id:"u05", aId:"p07", bId:"p11" },
  { id:"u06", aId:"p12", bId:"p18" },
  { id:"u07", aId:"p13", bId:"p19" },
  { id:"u08", aId:"p14", bId:"p20" },
  { id:"u09", aId:"p15", bId:"p21" },
  { id:"u10", aId:"p17", bId:"p22" }
];
