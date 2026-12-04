// Tests du module de dates — lancer avec : node --test
const test = require("node:test");
const assert = require("node:assert/strict");
const D = require("../js/dates.js");

test("parse : dates complètes, partielles et vides", () => {
  assert.deepEqual(D.parse("14/03/1882"), { v: "1882-03-14", q: "" });
  assert.deepEqual(D.parse("3/1882"), { v: "1882-03", q: "" });
  assert.deepEqual(D.parse("1882"), { v: "1882", q: "" });
  assert.deepEqual(D.parse("1882-03-14"), { v: "1882-03-14", q: "" });
  assert.deepEqual(D.parse("14.03.1882"), { v: "1882-03-14", q: "" });
  assert.deepEqual(D.parse("   "), { v: null, q: "" });
});

test("parse : qualificatifs vers / avant / après", () => {
  assert.deepEqual(D.parse("vers 1880"), { v: "1880", q: "abt" });
  assert.deepEqual(D.parse("~1880"), { v: "1880", q: "abt" });
  assert.deepEqual(D.parse("Avant 03/1900"), { v: "1900-03", q: "bef" });
  assert.deepEqual(D.parse("après 1850"), { v: "1850", q: "aft" });
  assert.deepEqual(D.parse("apres 01/02/1850"), { v: "1850-02-01", q: "aft" });
});

test("parse : saisies invalides refusées", () => {
  for (const bad of ["hier", "32/01/1900", "29/02/1900", "13/1900", "00/00/1900", "82", "vers"]) {
    assert.equal(D.parse(bad), null, bad);
  }
  assert.deepEqual(D.parse("29/02/1904"), { v: "1904-02-29", q: "" }); // année bissextile
});

test("format : court, long, année seule, et aller-retour avec parse", () => {
  assert.equal(D.format("1882-03-14", ""), "14/03/1882");
  assert.equal(D.format("1882-03", "abt"), "vers 03/1882");
  assert.equal(D.format("1882", "bef"), "avant 1882");
  assert.equal(D.format(null, ""), "");
  assert.equal(D.formatLong("1882-03-01", ""), "1er mars 1882");
  assert.equal(D.formatLong("1882-08", "aft"), "après août 1882");
  assert.equal(D.yearLabel("1882-03-14", "abt"), "~1882");
  for (const [v, q] of [["1882-03-14", ""], ["1882-03", "abt"], ["1882", "bef"], ["1850", "aft"]]) {
    assert.deepEqual(D.parse(D.format(v, q)), { v, q });
  }
});

test("isValid / isPartial", () => {
  assert.ok(D.isValid("1900") && D.isValid("1900-12") && D.isValid("1900-12-31"));
  assert.ok(!D.isValid("1900-13") && !D.isValid("1900-02-30") && !D.isValid("12/1900") && !D.isValid(null));
  assert.ok(D.isPartial("1900", "") && D.isPartial("1900-01-01", "abt") && !D.isPartial("1900-01-01", ""));
});

test("yearsBetween : âges", () => {
  assert.equal(D.yearsBetween("1882-03-14", "1954-11-02"), 72);
  assert.equal(D.yearsBetween("1882-03-14", "1954-03-13"), 71); // veille de l'anniversaire
  assert.equal(D.yearsBetween("1882-03-14", "1954-03-14"), 72);
  assert.equal(D.yearsBetween("1882", "1954-01-01"), 72);       // année seule : différence des années
  assert.equal(D.yearsBetween("1882-06", "1954-03"), 71);
  assert.equal(D.yearsBetween("1954", "1882"), 0);
  assert.equal(D.yearsBetween(null, "1900"), null);
});

test("GEDCOM : écriture et lecture des dates", () => {
  assert.equal(D.toGedcom("1882-03-14", ""), "14 MAR 1882");
  assert.equal(D.toGedcom("1882-03", "abt"), "ABT MAR 1882");
  assert.equal(D.toGedcom("1882", "bef"), "BEF 1882");
  assert.deepEqual(D.fromGedcom("14 MAR 1882"), { v: "1882-03-14", q: "" });
  assert.deepEqual(D.fromGedcom("abt 1880"), { v: "1880", q: "abt" });
  assert.deepEqual(D.fromGedcom("EST JUN 1880"), { v: "1880-06", q: "abt" });
  assert.deepEqual(D.fromGedcom("AFT 1 JAN 1900"), { v: "1900-01-01", q: "aft" });
  assert.deepEqual(D.fromGedcom("BET 1880 AND 1885"), { v: "1880", q: "abt" });
  assert.equal(D.fromGedcom("(date inconnue)"), null);
  assert.equal(D.fromGedcom(""), null);
});
