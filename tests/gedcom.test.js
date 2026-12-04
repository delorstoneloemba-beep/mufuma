// Tests de l'import / export GEDCOM — lancer avec : node --test
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const fs = require("node:fs");
const vm = require("node:vm");
const G = require("../js/gedcom.js");

// Données de démonstration : data.js est un script navigateur (window.DEMO_*), chargé dans un bac à sable
function demo() {
  const sandbox = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, "..", "js", "data.js"), "utf8"), sandbox);
  return { persons: JSON.parse(JSON.stringify(sandbox.window.DEMO_PERSONS)), unions: JSON.parse(JSON.stringify(sandbox.window.DEMO_UNIONS)) };
}
const nameOf = (p) => `${p.prenom} ${p.nom}`;
const byName = (list) => new Map(list.map((p) => [nameOf(p), p]));

test("export : structure GEDCOM 5.5.1", () => {
  const { persons, unions } = demo();
  const ged = G.exportGedcom(persons, unions);
  const lines = ged.trim().split("\r\n");
  assert.equal(lines[0], "0 HEAD");
  assert.equal(lines[lines.length - 1], "0 TRLR");
  assert.ok(lines.includes("1 CHAR UTF-8"));
  assert.equal(lines.filter((l) => / INDI$/.test(l)).length, persons.length);
  assert.ok(lines.includes("1 NAME Henri /MOREAU/"));
  assert.ok(lines.includes("2 DATE 14 MAR 1882"));
  assert.ok(lines.every((l) => /^\d+ /.test(l)), "chaque ligne commence par un niveau");
});

test("aller-retour : la démo exportée puis réimportée garde personnes, parents et unions", () => {
  const { persons, unions } = demo();
  const back = G.importGedcom(G.exportGedcom(persons, unions));
  assert.equal(back.persons.length, persons.length);
  assert.equal(back.unions.length, unions.length);
  const src = new Map(persons.map((p) => [p.id, p])), got = byName(back.persons), gotById = new Map(back.persons.map((p) => [p.id, p]));
  for (const p of persons) {
    const q = got.get(nameOf(p));
    assert.ok(q, `personne retrouvée : ${nameOf(p)}`);
    assert.equal(q.sexe, p.sexe);
    assert.equal(q.naissance, p.naissance);
    assert.equal(q.deces, p.deces);
    assert.equal(q.lieuNaissance, p.lieuNaissance);
    assert.equal(q.profession, p.profession);
    assert.equal(q.bio, p.bio);
    const parentName = (id, from) => (id ? nameOf(from.get(id)) : null);
    assert.equal(parentName(q.pereId, gotById), parentName(p.pereId, src), `père de ${nameOf(p)}`);
    assert.equal(parentName(q.mereId, gotById), parentName(p.mereId, src), `mère de ${nameOf(p)}`);
  }
});

test("aller-retour : dates approximatives, décès sans date, adoption, union datée et terminée, note longue", () => {
  const persons = [
    { id: "a", prenom: "Kalala", nom: "MUFUMA", sexe: "M", naissance: "1880", naissanceQ: "abt", deces: null, decesQ: "", decede: true, lieuNaissance: "", lieuDeces: "", profession: "", bio: "Ligne 1\nLigne 2 " + "x".repeat(400), pereId: null, mereId: null, filiation: "" },
    { id: "b", prenom: "Ngalula", nom: "KABONGO", sexe: "F", naissance: "1885-06", naissanceQ: "", deces: "1950", decesQ: "bef", decede: true, lieuNaissance: "Kananga", lieuDeces: "", profession: "", bio: "", pereId: null, mereId: null, filiation: "" },
    { id: "c", prenom: "Mbuyi", nom: "TSHALA", sexe: "F", naissance: null, naissanceQ: "", deces: null, decesQ: "", decede: false, lieuNaissance: "", lieuDeces: "", profession: "", bio: "", pereId: null, mereId: null, filiation: "" },
    { id: "d", prenom: "Ilunga", nom: "MUFUMA", sexe: "M", naissance: "1910-02-03", naissanceQ: "", deces: null, decesQ: "", decede: false, lieuNaissance: "", lieuDeces: "", profession: "", bio: "", pereId: "a", mereId: "b", filiation: "adoptive" },
    { id: "e", prenom: "Seule", nom: "MERE", sexe: "F", naissance: null, naissanceQ: "", deces: null, decesQ: "", decede: false, lieuNaissance: "", lieuDeces: "", profession: "", bio: "", pereId: null, mereId: "c", filiation: "" }
  ];
  const unions = [
    { id: "u1", aId: "a", bId: "b", date: "1905-06-12", dateQ: "", lieu: "Kananga", fin: null, finQ: "", termine: false },
    { id: "u2", aId: "a", bId: "c", date: "1920", dateQ: "abt", lieu: "", fin: null, finQ: "", termine: true } // seconde épouse, union terminée
  ];
  const back = G.importGedcom(G.exportGedcom(persons, unions));
  const got = byName(back.persons), id = (n) => got.get(n).id;
  const kalala = got.get("Kalala MUFUMA");
  assert.equal(kalala.naissance, "1880"); assert.equal(kalala.naissanceQ, "abt");
  assert.equal(kalala.decede, true); assert.equal(kalala.deces, null);
  assert.equal(kalala.bio, persons[0].bio);
  const ngalula = got.get("Ngalula KABONGO");
  assert.equal(ngalula.naissance, "1885-06"); assert.equal(ngalula.deces, "1950"); assert.equal(ngalula.decesQ, "bef");
  assert.equal(got.get("Mbuyi TSHALA").decede, false);
  const ilunga = got.get("Ilunga MUFUMA");
  assert.equal(ilunga.pereId, id("Kalala MUFUMA")); assert.equal(ilunga.mereId, id("Ngalula KABONGO"));
  assert.equal(ilunga.filiation, "adoptive");
  const seule = got.get("Seule MERE");
  assert.equal(seule.pereId, null); assert.equal(seule.mereId, id("Mbuyi TSHALA")); // parent unique conservé
  assert.equal(back.unions.length, 2); // deux unions pour la même personne
  const u1 = back.unions.find((u) => u.bId === id("Ngalula KABONGO"));
  assert.equal(u1.date, "1905-06-12"); assert.equal(u1.lieu, "Kananga"); assert.equal(u1.termine, false);
  const u2 = back.unions.find((u) => u.bId === id("Mbuyi TSHALA"));
  assert.equal(u2.date, "1920"); assert.equal(u2.dateQ, "abt"); assert.equal(u2.termine, true);
});

test("import : fichier écrit par un autre logiciel", () => {
  const ged = [
    "0 HEAD", "1 SOUR AUTRE", "1 CHAR UTF-8",
    "0 @I1@ INDI", "1 NAME Jean Paul /Dupont/", "1 SEX M", "1 BIRT", "2 DATE ABT 1850", "2 PLAC Lille, Nord", "1 DEAT Y", "1 NOTE @N1@", "1 FAMS @F1@",
    "0 @I2@ INDI", "1 NAME Marie /Petit/", "1 SEX F", "1 FAMS @F1@",
    "0 @I3@ INDI", "1 NAME Luc /Dupont/", "1 SEX M", "1 BIRT", "2 DATE 3 FEB 1880", "1 FAMC @F1@", "2 PEDI foster",
    "0 @F1@ FAM", "1 HUSB @I1@", "1 WIFE @I2@", "1 MARR", "2 DATE JUN 1875", "1 DIV", "2 DATE 1890", "1 CHIL @I3@",
    "0 @N1@ NOTE Charpentier de marine", "1 CONC , puis menuisier.", "1 CONT Deuxième ligne.",
    "0 TRLR"
  ].join("\n");
  const { persons, unions } = G.importGedcom("﻿" + ged);
  assert.equal(persons.length, 3);
  const [jean, marie, luc] = persons;
  assert.equal(jean.prenom, "Jean Paul"); assert.equal(jean.nom, "DUPONT");
  assert.equal(jean.naissance, "1850"); assert.equal(jean.naissanceQ, "abt"); assert.equal(jean.lieuNaissance, "Lille, Nord");
  assert.equal(jean.decede, true);
  assert.equal(jean.bio, "Charpentier de marine, puis menuisier.\nDeuxième ligne.");
  assert.equal(luc.pereId, jean.id); assert.equal(luc.mereId, marie.id); assert.equal(luc.filiation, "accueil");
  assert.equal(luc.naissance, "1880-02-03");
  assert.equal(unions.length, 1);
  assert.equal(unions[0].date, "1875-06"); assert.equal(unions[0].fin, "1890");
});

test("import : un texte qui n'est pas du GEDCOM est refusé", () => {
  assert.throws(() => G.importGedcom("bonjour\nceci n'est pas un arbre"));
  assert.throws(() => G.importGedcom(""));
});
