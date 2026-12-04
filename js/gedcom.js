/* Mufuma — Import / export GEDCOM 5.5.1 (format d'échange standard des logiciels de généalogie)
   Logique pure, sans DOM : window.MufumaGedcom dans le navigateur, module.exports dans Node (tests).
   Limites connues : encodage UTF-8 uniquement (pas ANSEL), une seule date par événement,
   sources, médias et événements autres que naissance / décès / mariage / divorce ignorés. */
(function (root) {
  "use strict";
  const D = root.MufumaDates || (typeof require !== "undefined" ? require("./dates.js") : null);

  const oneLine = (s) => String(s == null ? "" : s).replace(/\s*[\r\n]+\s*/g, " ").trim();
  const at = (s) => String(s).replace(/@/g, "@@");
  const pairKey = (a, b) => [a || "", b || ""].sort().join("|");

  /* Texte long : coupé en lignes CONT (retour à la ligne) et CONC (suite de ligne) */
  function longText(level, tag, text, out) {
    const rows = String(text).split(/\r?\n/);
    rows.forEach((row, i) => {
      let rest = at(row), first = true;
      do {
        const chunk = rest.slice(0, 180); rest = rest.slice(180);
        const t = i === 0 && first ? `${level} ${tag}` : `${level + 1} ${first ? "CONT" : "CONC"}`;
        out.push(chunk ? `${t} ${chunk}` : t);
        first = false;
      } while (rest.length);
    });
  }
  function event(level, tag, v, q, place, flag, out) {
    const date = D.toGedcom(v, q), plac = oneLine(place);
    if (!date && !plac && !flag) return;
    out.push(`${level} ${tag}${!date && !plac ? " Y" : ""}`);
    if (date) out.push(`${level + 1} DATE ${date}`);
    if (plac) out.push(`${level + 1} PLAC ${at(plac)}`);
  }

  function exportGedcom(persons, unions) {
    const byId = new Map(persons.map((p) => [p.id, p]));
    const iRef = new Map(persons.map((p, i) => [p.id, `@I${i + 1}@`]));
    // Familles : une par union, plus une par couple (ou parent seul) ayant des enfants
    const fams = new Map();
    const fam = (key, init) => { if (!fams.has(key)) fams.set(key, { husb: null, wife: null, kids: [], union: null, ...init }); return fams.get(key); };
    unions.forEach((u) => {
      const a = byId.get(u.aId), b = byId.get(u.bId);
      if (!a || !b) return;
      const husb = a.sexe === "M" || b.sexe !== "M" ? a : b, wife = husb === a ? b : a;
      const f = fam(pairKey(a.id, b.id), { husb: husb.id, wife: wife.id });
      if (!f.union) f.union = u;
    });
    const famcOf = new Map();
    persons.forEach((p) => {
      const pere = byId.has(p.pereId) ? p.pereId : null, mere = byId.has(p.mereId) ? p.mereId : null;
      if (!pere && !mere) return;
      const key = pairKey(pere, mere);
      fam(key, { husb: pere, wife: mere }).kids.push(p.id);
      famcOf.set(p.id, key);
    });
    const fRef = new Map([...fams.keys()].map((k, i) => [k, `@F${i + 1}@`]));
    const famsOf = new Map();
    fams.forEach((f, key) => [f.husb, f.wife].forEach((id) => { if (id) { if (!famsOf.has(id)) famsOf.set(id, []); famsOf.get(id).push(key); } }));

    const out = ["0 HEAD", "1 SOUR Mufuma", "2 NAME Mufuma — Racines & Héritage", "2 VERS 1.0", "1 GEDC", "2 VERS 5.5.1", "2 FORM LINEAGE-LINKED", "1 CHAR UTF-8", "1 LANG French"];
    persons.forEach((p) => {
      const given = oneLine(p.prenom), sur = oneLine(p.nom);
      out.push(`0 ${iRef.get(p.id)} INDI`);
      out.push(`1 NAME ${at(given)} /${at(sur)}/`);
      if (given) out.push(`2 GIVN ${at(given)}`);
      if (sur) out.push(`2 SURN ${at(sur)}`);
      out.push(`1 SEX ${p.sexe === "M" ? "M" : "F"}`);
      event(1, "BIRT", p.naissance, p.naissanceQ, p.lieuNaissance, false, out);
      event(1, "DEAT", p.deces, p.decesQ, p.lieuDeces, !!p.decede, out);
      if (oneLine(p.profession)) out.push(`1 OCCU ${at(oneLine(p.profession))}`);
      if (p.bio) longText(1, "NOTE", p.bio, out);
      if (famcOf.has(p.id)) {
        out.push(`1 FAMC ${fRef.get(famcOf.get(p.id))}`);
        if (p.filiation === "adoptive") out.push("2 PEDI adopted");
        else if (p.filiation === "accueil") out.push("2 PEDI foster");
      }
      (famsOf.get(p.id) || []).forEach((k) => out.push(`1 FAMS ${fRef.get(k)}`));
    });
    fams.forEach((f, key) => {
      out.push(`0 ${fRef.get(key)} FAM`);
      if (f.husb) out.push(`1 HUSB ${iRef.get(f.husb)}`);
      if (f.wife) out.push(`1 WIFE ${iRef.get(f.wife)}`);
      const u = f.union;
      if (u) {
        event(1, "MARR", u.date, u.dateQ, u.lieu, false, out);
        event(1, "DIV", u.fin, u.finQ, "", !!u.termine, out);
      }
      f.kids.forEach((id) => out.push(`1 CHIL ${iRef.get(id)}`));
    });
    out.push("0 TRLR");
    return out.join("\r\n") + "\r\n";
  }

  /* Lecture : lignes « niveau [@id@] ÉTIQUETTE [valeur] » → arbre d'enregistrements */
  function parseLines(text) {
    const recs = [], stack = [];
    String(text).replace(/^﻿/, "").split(/\r\n|\r|\n/).forEach((raw) => {
      const m = /^\s*(\d+)\s+(?:(@[^@\s]+@)\s+)?([A-Za-z0-9_]+)(?: (.*))?$/.exec(raw);
      if (!m) return;
      const node = { level: +m[1], xref: m[2] || null, tag: m[3].toUpperCase(), value: (m[4] || "").replace(/@@/g, "@"), kids: [] };
      while (stack.length && stack[stack.length - 1].level >= node.level) stack.pop();
      const parent = stack[stack.length - 1];
      if (parent && node.tag === "CONC") { parent.value += node.value; return; }
      if (parent && node.tag === "CONT") { parent.value += "\n" + node.value; return; }
      if (node.level === 0) recs.push(node); else if (parent) parent.kids.push(node); else return;
      stack.push(node);
    });
    return recs;
  }
  const kid = (n, tag) => (n ? n.kids.find((k) => k.tag === tag) : null) || null;
  const kidsOf = (n, tag) => n.kids.filter((k) => k.tag === tag);
  const val = (n, tag) => { const k = kid(n, tag); return k ? k.value.trim() : ""; };

  function importGedcom(text) {
    const recs = parseLines(text);
    if (!recs.some((r) => r.tag === "HEAD") && !recs.some((r) => r.tag === "INDI")) throw new Error("gedcom");
    const notes = new Map(recs.filter((r) => r.tag === "NOTE" && r.xref).map((r) => [r.xref, r.value]));
    const used = new Set(), idOf = new Map();
    const mkId = (xref, pfx) => {
      let base = String(xref || "").replace(/@/g, "").replace(/[^A-Za-z0-9_-]/g, "_").slice(0, 30) || pfx, id = base, n = 2;
      while (used.has(id)) id = `${base}_${n++}`;
      used.add(id);
      return id;
    };
    const dateOf = (ev) => { const d = ev ? D.fromGedcom(val(ev, "DATE")) : null; return d || { v: null, q: "" }; };

    const persons = [], pedi = new Map();
    recs.filter((r) => r.tag === "INDI").forEach((r) => {
      const id = mkId(r.xref, "I"); if (r.xref) idOf.set(r.xref, id);
      const nameNode = kid(r, "NAME"), nm = /^([^/]*)\/([^/]*)\/?(.*)$/.exec(nameNode ? nameNode.value : "");
      const given = val(nameNode, "GIVN") || (nm ? nm[1].trim() : (nameNode ? nameNode.value.trim() : ""));
      const sur = val(nameNode, "SURN") || (nm ? nm[2].trim() : "");
      const birt = kid(r, "BIRT"), deat = kid(r, "DEAT"), b = dateOf(birt), d = dateOf(deat);
      const note = kidsOf(r, "NOTE").map((n) => (notes.has(n.value.trim()) ? notes.get(n.value.trim()) : n.value)).join("\n").trim();
      persons.push({
        id, prenom: given, nom: sur.toUpperCase(), sexe: val(r, "SEX").toUpperCase() === "M" ? "M" : "F",
        naissance: b.v, naissanceQ: b.q, deces: d.v, decesQ: d.q, decede: !!deat,
        lieuNaissance: val(birt, "PLAC"), lieuDeces: val(deat, "PLAC"),
        profession: val(r, "OCCU"), bio: note, pereId: null, mereId: null, filiation: ""
      });
      kidsOf(r, "FAMC").forEach((fc) => {
        const p = val(fc, "PEDI").toLowerCase();
        if (p === "adopted" || p === "foster") pedi.set(`${id}|${fc.value.trim()}`, p === "adopted" ? "adoptive" : "accueil");
      });
    });
    const pById = new Map(persons.map((p) => [p.id, p]));
    const unions = [];
    recs.filter((r) => r.tag === "FAM").forEach((r) => {
      const husb = idOf.get(val(r, "HUSB")) || null, wife = idOf.get(val(r, "WIFE")) || null;
      if (husb && wife && husb !== wife) {
        const marr = kid(r, "MARR"), div = kid(r, "DIV"), m = dateOf(marr), f = dateOf(div);
        unions.push({ id: mkId(r.xref, "F"), aId: husb, bId: wife, date: m.v, dateQ: m.q, lieu: val(marr, "PLAC"), fin: f.v, finQ: f.q, termine: !!div && !f.v });
      }
      kidsOf(r, "CHIL").forEach((c) => {
        const child = pById.get(idOf.get(c.value.trim()));
        if (!child || child.pereId || child.mereId) return; // première famille d'origine rencontrée
        if (husb && husb !== child.id) child.pereId = husb;
        if (wife && wife !== child.id) child.mereId = wife;
        child.filiation = pedi.get(`${child.id}|${r.xref}`) || "";
      });
    });
    return { persons, unions };
  }

  const api = { exportGedcom, importGedcom };
  root.MufumaGedcom = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
