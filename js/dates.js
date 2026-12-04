/* Mufuma — Dates généalogiques (partielles et approximatives)
   Une date est stockée en deux champs :
     v : "AAAA", "AAAA-MM" ou "AAAA-MM-JJ" (ou null si inconnue) — triable comme une chaîne
     q : "" (exacte), "abt" (vers), "bef" (avant), "aft" (après)
   Logique pure, sans DOM : utilisable dans le navigateur (window.MufumaDates) et dans Node (tests). */
(function (root) {
  "use strict";
  const RE = /^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?$/;
  const QUAL_LABEL = { abt: "vers", bef: "avant", aft: "après" };
  const MONTHS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
  const GED_MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
  const pad = (n, l) => String(n).padStart(l, "0");

  function parts(v) {
    const m = RE.exec(v || "");
    if (!m) return null;
    return { y: +m[1], m: m[2] ? +m[2] : null, d: m[3] ? +m[3] : null };
  }
  function daysIn(y, m) { return [31, (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0 ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1]; }
  function isValid(v) {
    const p = parts(v);
    if (!p || p.y < 1) return false;
    if (p.m != null && (p.m < 1 || p.m > 12)) return false;
    if (p.d != null && (p.d < 1 || p.d > daysIn(p.y, p.m))) return false;
    return true;
  }
  const isQual = (q) => q === "abt" || q === "bef" || q === "aft";
  function build(y, m, d) {
    const v = pad(y, 4) + (m != null ? "-" + pad(m, 2) + (d != null ? "-" + pad(d, 2) : "") : "");
    return isValid(v) ? v : null;
  }

  /* Saisie libre → { v, q }. Renvoie { v: null, q: "" } si vide, null si incompréhensible.
     Acceptés : 14/03/1882 · 03/1882 · 1882 · 1882-03-14 · « vers 1880 » · « avant 03/1900 » · « après 1850 » · ~1880 */
  function parse(text) {
    let s = String(text == null ? "" : text).trim().toLowerCase();
    if (!s) return { v: null, q: "" };
    let q = "";
    const quals = [
      [/^(?:vers|environ|env\.?|circa|ca\.?|~)\s*/, "abt"],
      [/^(?:avant|av\.?|<)\s*/, "bef"],
      [/^(?:apr[eè]s|ap\.?|>)\s*/, "aft"]
    ];
    for (const [re, code] of quals) { if (re.test(s)) { q = code; s = s.replace(re, ""); break; } }
    let m, v = null;
    if ((m = /^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})$/.exec(s))) v = build(+m[3], +m[2], +m[1]);
    else if ((m = /^(\d{4})-(\d{1,2})(?:-(\d{1,2}))?$/.exec(s))) v = build(+m[1], +m[2], m[3] ? +m[3] : null);
    else if ((m = /^(\d{1,2})[\/.\-](\d{4})$/.exec(s))) v = build(+m[2], +m[1], null);
    else if ((m = /^(\d{4})$/.exec(s))) v = build(+m[1], null, null);
    return v ? { v, q } : null;
  }

  function prefix(q) { return isQual(q) ? QUAL_LABEL[q] + " " : ""; }
  /* Format court : 14/03/1882 · 03/1882 · 1882 (précédé de vers / avant / après) */
  function format(v, q) {
    const p = parts(v);
    if (!p) return "";
    const body = p.d != null ? `${pad(p.d, 2)}/${pad(p.m, 2)}/${pad(p.y, 4)}` : p.m != null ? `${pad(p.m, 2)}/${pad(p.y, 4)}` : pad(p.y, 4);
    return prefix(q) + body;
  }
  /* Format long : 14 mars 1882 · mars 1882 · 1882 */
  function formatLong(v, q) {
    const p = parts(v);
    if (!p) return "";
    const body = p.d != null ? `${p.d === 1 ? "1er" : p.d} ${MONTHS[p.m - 1]} ${p.y}` : p.m != null ? `${MONTHS[p.m - 1]} ${p.y}` : String(p.y);
    return prefix(q) + body;
  }
  /* Année seule, compacte : 1882 · ~1882 · <1882 · >1882 */
  function yearLabel(v, q) {
    const p = parts(v);
    if (!p) return "";
    return (q === "abt" ? "~" : q === "bef" ? "<" : q === "aft" ? ">" : "") + p.y;
  }
  const isPartial = (v, q) => !!v && (isQual(q) || String(v).length < 10);

  function todayISO() { const t = new Date(); return build(t.getFullYear(), t.getMonth() + 1, t.getDate()); }
  /* Nombre d'années révolues entre deux dates (la seconde vaut aujourd'hui si absente).
     Si le mois manque d'un côté, on se contente de la différence des années. */
  function yearsBetween(a, b) {
    const pa = parts(a), pb = parts(b || todayISO());
    if (!pa || !pb) return null;
    let n = pb.y - pa.y;
    if (pa.m != null && pb.m != null) {
      const bothDays = pa.d != null && pb.d != null;
      if (pb.m < pa.m || (pb.m === pa.m && bothDays && pb.d < pa.d)) n--;
    }
    return Math.max(0, n);
  }

  /* GEDCOM : « ABT 14 MAR 1882 », « BEF 1900 », « MAR 1882 »… */
  function toGedcom(v, q) {
    const p = parts(v);
    if (!p) return "";
    const body = (p.d != null ? p.d + " " : "") + (p.m != null ? GED_MONTHS[p.m - 1] + " " : "") + p.y;
    return (q === "abt" ? "ABT " : q === "bef" ? "BEF " : q === "aft" ? "AFT " : "") + body;
  }
  function fromGedcom(text) {
    let s = String(text == null ? "" : text).trim().toUpperCase().replace(/\s+/g, " ");
    if (!s) return null;
    let q = "", m;
    if ((m = /^(?:BET|FROM) (.+?) (?:AND|TO) .+$/.exec(s))) { s = m[1]; q = "abt"; }  // intervalle : on garde le début, « vers »
    else if ((m = /^(ABT|EST|CAL|BEF|AFT|FROM|TO|INT) (.+)$/.exec(s))) {
      q = m[1] === "BEF" || m[1] === "TO" ? "bef" : m[1] === "AFT" || m[1] === "FROM" ? "aft" : "abt";
      s = m[2];
    }
    s = s.replace(/^@#D[^@]*@ /, "").replace(/ \(.*\)$/, "");
    if (!(m = /^(?:(?:(\d{1,2}) )?([A-Z]{3}) )?(\d{1,4})(?:\/\d{2})?$/.exec(s))) return null; // les dates « B.C. » ne sont pas gérées
    const mo = m[2] ? GED_MONTHS.indexOf(m[2]) + 1 : null;
    if (m[2] && !mo) return null;
    const v = build(+m[3], mo, m[1] ? +m[1] : null);
    return v ? { v, q } : null;
  }

  const api = { parse, format, formatLong, yearLabel, isValid, isQual, isPartial, yearsBetween, todayISO, toGedcom, fromGedcom };
  root.MufumaDates = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
