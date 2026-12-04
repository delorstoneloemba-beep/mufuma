/* Mufuma — Racines & Héritage — Application 100% locale (sans serveur)
   Scripts classiques (file:// OK) + localStorage. Aucune dépendance externe. */
(function () {
  "use strict";
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));
  const LS = { persons: "rh_persons_v1", unions: "rh_unions_v1", users: "rh_users_v1", session: "rh_session_v1", theme: "rh_theme_v1", avatars: "rh_avatars_v1", photos: "rh_photos_v1", migrated: "rh_migrated_v1" };

  /* ── État ─────────────────────────────────────────────── */
  let persons = [], unions = [], users = [], session = null;
  let selectedId = null, editingId = null, mode = "clan"; // clan | asc
  let currentView = "arbre";
  let photos = [];      // galerie : { id, data, caption, personId, date }
  let lbIndex = 0;     // index de la photo affichée dans la visionneuse
  let pvId = null;     // personne affichée dans la petite fiche
  let galleryView = "cards"; // cards | list (galerie)
  let lbId = null;     // identifiant de la photo affichée (stable même si le tri change)
  const genCache = new Map(), genBusy = new Set(); // cache des générations (vidé à chaque sauvegarde)

  const byId = (id) => persons.find((p) => p.id === id) || null;
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fullName = (p) => `${p.prenom} ${p.nom}`;
  const D = window.MufumaDates, GED = window.MufumaGedcom;
  const isAlive = (p) => !(p.deces || p.decede);
  const initials = (p) => ((p.prenom || "?")[0] + (p.nom || "?")[0]).toUpperCase();
  const uid = (p) => "p" + Math.random().toString(36).slice(2, 9);
  // Dates partielles ou approximatives : valeur (AAAA, AAAA-MM, AAAA-MM-JJ) + qualificatif (vers / avant / après)
  const birthFmt = (p) => D.format(p.naissance, p.naissanceQ);
  const deathFmt = (p) => D.format(p.deces, p.decesQ);
  function datesLine(p) {
    const n = birthFmt(p), d = deathFmt(p) || (p.decede ? "†" : "");
    if (n && d) return `${n} – ${d}`;
    if (n) return `* ${n}`;
    if (d) return d === "†" ? "† date inconnue" : `† ${d}`;
    return "Dates inconnues";
  }
  function ageOf(p) { // null si la naissance est inconnue, ou si la personne est décédée sans date connue
    if (!p.naissance || (p.decede && !p.deces)) return null;
    const a = D.yearsBetween(p.naissance, p.deces || null);
    return !p.deces && a > 120 ? null : a; // « vivant » depuis plus de 120 ans : décès simplement non renseigné
  }
  // « 72 ans », ou « env. 72 ans » quand une des dates est partielle ou approximative
  function ageLabel(p) {
    const a = ageOf(p);
    if (!a) return "";
    return `${D.isPartial(p.naissance, p.naissanceQ) || D.isPartial(p.deces, p.decesQ) ? "env. " : ""}${a} ans`;
  }
  const FILIATION = { adoptive: "adoptifs", accueil: "d'accueil" };
  function toast(msg) {
    const t = document.createElement("div"); t.className = "toast"; t.textContent = msg;
    $("#toasts").appendChild(t); setTimeout(() => t.remove(), 2600);
  }

  /* ── Thème clair / sombre (via la liste Deconnexion) ─── */
  function currentTheme() { return localStorage.getItem(LS.theme) === "dark" ? "dark" : "light"; }
  function applyTheme(t) {
    const dark = t === "dark";
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    localStorage.setItem(LS.theme, dark ? "dark" : "light");
    const lbl = $("#themeMenuLabel"); if (lbl) lbl.textContent = dark ? "Mode clair" : "Mode sombre";
    const ico = $("#themeMenuIco");
    if (ico) ico.innerHTML = dark
      ? `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="5"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4m0-14-1.4 1.4M6.3 17.7l-1.4 1.4"/></svg>`
      : `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>`;
  }
  function toggleTheme() {
    const t = currentTheme() === "dark" ? "light" : "dark";
    applyTheme(t);
    toast(t === "dark" ? "Mode sombre activé." : "Mode clair activé.");
  }
  applyTheme(currentTheme());
  document.addEventListener("DOMContentLoaded", () => applyTheme(currentTheme()));

  /* ── Photo de profil (par compte, local) ──────────────── */
  function getAvatar(email) {
    const map = loadJSON(LS.avatars, {});
    return map[email] || null;
  }
  function setAvatar(email, dataURL) {
    const map = loadJSON(LS.avatars, {});
    if (dataURL) map[email] = dataURL; else delete map[email];
    localStorage.setItem(LS.avatars, JSON.stringify(map));
  }
  function displayNameFor(u) {
    if (!u) return "?";
    const full = `${u.prenom || ""} ${u.nom || ""}`.trim();
    return full || u.email || "?";
  }
  function refreshProfileUI(email, nom) {
    const u = users.find((x) => x.email === email) || { nom, email };
    const disp = displayNameFor(u);
    const init = disp.trim().split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase() || "?";
    const av = getAvatar(email);
    const top = $("#userAv"), menuAva = $("#menuAvatar"), prev = $("#profilePreview");
    if (top) {
      if (av) top.innerHTML = `<img src="${av}" alt="Photo de profil">`;
      else top.textContent = init;
    }
    if (menuAva) {
      if (av) menuAva.innerHTML = `<img src="${av}" alt="Photo de profil">`;
      else menuAva.textContent = init;
    }
    if (prev) {
      if (av) prev.innerHTML = `<img src="${av}" alt="Aperçu photo de profil">`;
      else prev.innerHTML = `<span>${esc(init)}</span>`;
    }
    const mn = $("#menuName"); if (mn) mn.textContent = disp;
    const me = $("#menuEmail"); if (me) me.textContent = email;
  }

  /* ── Persistance ──────────────────────────────────────── */
  function loadJSON(k, dflt) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : dflt; } catch { return dflt; } }
  // Chaque compte a son propre espace : les clés de données sont suffixées par l'e-mail du compte.
  const dataKey = (base, owner = session) => (owner ? `${base}::${owner}` : base);
  function saveAll() {
    genCache.clear();
    try {
      localStorage.setItem(dataKey(LS.persons), JSON.stringify(persons));
      localStorage.setItem(dataKey(LS.unions), JSON.stringify(unions));
    } catch { toast("Stockage local plein : les modifications n'ont pas pu être enregistrées."); }
  }
  function loadAccounts() {
    users = loadJSON(LS.users, []);
    if (!Array.isArray(users)) users = [];
    if (!users.some((u) => u.email === window.DEMO_USER.email)) users.push({ ...window.DEMO_USER });
    localStorage.setItem(LS.users, JSON.stringify(users));
    session = loadJSON(LS.session, null);
  }
  /* Charge l'espace du compte connecté. Première ouverture d'un compte :
     - reprise des données de l'ancienne version (clés communes), une seule fois ;
     - sinon démo pour le compte de démonstration, arbre vide pour les autres.
     Un arbre volontairement vidé reste vide (il n'est plus remplacé par la démo). */
  function loadSpace() {
    genCache.clear();
    let adoptLegacy = false;
    if (localStorage.getItem(dataKey(LS.persons)) === null) {
      const legacy = loadJSON(LS.persons, null);
      if (!localStorage.getItem(LS.migrated) && Array.isArray(legacy)) {
        persons = legacy; unions = loadJSON(LS.unions, []); adoptLegacy = true;
        localStorage.setItem(LS.migrated, "1");
      } else if (session === window.DEMO_USER.email) {
        persons = JSON.parse(JSON.stringify(window.DEMO_PERSONS)); unions = JSON.parse(JSON.stringify(window.DEMO_UNIONS));
      } else { persons = []; unions = []; }
      if (!Array.isArray(unions)) unions = [];
      saveAll();
    } else {
      persons = loadJSON(dataKey(LS.persons), []); unions = loadJSON(dataKey(LS.unions), []);
      if (!Array.isArray(persons)) persons = [];
      if (!Array.isArray(unions)) unions = [];
    }
    photos = [];
    loadPhotos(adoptLegacy);
  }

  /* ── Photos : IndexedDB (grande capacité), repli sur localStorage si indisponible ── */
  const photoStore = (() => {
    let dbP = null;
    const lsKey = (owner) => dataKey(LS.photos, owner);
    const lsSave = (owner) => localStorage.setItem(lsKey(owner), JSON.stringify(photos));
    function open() {
      if (!dbP) dbP = new Promise((res, rej) => {
        let rq;
        try { rq = window.indexedDB.open("mufuma_v1", 1); } catch (e) { return rej(e); }
        rq.onupgradeneeded = () => rq.result.createObjectStore("photos", { keyPath: "id" }).createIndex("owner", "owner");
        rq.onsuccess = () => res(rq.result);
        rq.onerror = () => rej(rq.error);
      });
      return dbP;
    }
    const done = (tx) => new Promise((res, rej) => { tx.oncomplete = () => res(); tx.onerror = tx.onabort = () => rej(tx.error || new Error("transaction")); });
    const run = (idbOp, lsOp) => open().then(idbOp, () => lsOp());
    return {
      load: (owner) => run(
        (db) => new Promise((res, rej) => {
          const r = db.transaction("photos").objectStore("photos").index("owner").getAll(owner);
          r.onsuccess = () => res(r.result.map(({ owner: _o, ...ph }) => ph));
          r.onerror = () => rej(r.error);
        }),
        () => { const l = loadJSON(lsKey(owner), []); return Array.isArray(l) ? l : []; }),
      putMany: (list, owner) => run(
        (db) => { const tx = db.transaction("photos", "readwrite"); const st = tx.objectStore("photos"); list.forEach((ph) => st.put({ ...ph, owner })); return done(tx); },
        () => lsSave(owner)),
      remove: (id, owner) => run(
        (db) => { const tx = db.transaction("photos", "readwrite"); tx.objectStore("photos").delete(id); return done(tx); },
        () => lsSave(owner)),
      clear: (owner) => run(
        (db) => {
          const tx = db.transaction("photos", "readwrite"); const st = tx.objectStore("photos");
          const r = st.index("owner").getAllKeys(owner);
          r.onsuccess = () => r.result.forEach((k) => st.delete(k));
          return done(tx);
        },
        () => localStorage.removeItem(lsKey(owner)))
    };
  })();
  const photoFail = () => toast("Les photos n'ont pas pu être enregistrées (stockage plein ou indisponible).");
  function persistPhoto(ph) { photoStore.putMany([ph], session).catch(photoFail); }
  function deletePhoto(id) { photos = photos.filter((x) => x.id !== id); photoStore.remove(id, session).catch(photoFail); }
  function loadPhotos(adoptLegacy) {
    const owner = session;
    photoStore.load(owner).then((list) => {
      if (session !== owner) return;
      photos = list.sort((a, b) => (b.date || "").localeCompare(a.date || ""));
      if (!adoptLegacy) return;
      const legacy = loadJSON(LS.photos, []);
      if (!Array.isArray(legacy) || !legacy.length) return;
      photos = legacy.concat(photos);
      return photoStore.putMany(legacy, owner).then(() => localStorage.removeItem(LS.photos));
    }).catch(photoFail).then(() => {
      if (session !== owner) return;
      $("#countPhotos").textContent = photos.length;
      if (currentView === "galerie") renderGallery();
    });
  }

  /* ── Relations dérivées ──────────────────────────────── */
  function childrenOf(id) { return persons.filter((p) => p.pereId === id || p.mereId === id); }
  /* Unions : une personne peut en avoir plusieurs (remariage, polygamie).
     union = { id, aId, bId, date, dateQ, lieu, fin, finQ, termine } */
  const unionEnded = (u) => !!(u.fin || u.termine);
  const unionOther = (u, id) => byId(u.aId === id ? u.bId : u.aId);
  function unionsOf(id) { // unions en cours d'abord, puis par date
    return unions.filter((u) => (u.aId === id || u.bId === id) && unionOther(u, id))
      .sort((a, b) => (unionEnded(a) - unionEnded(b)) || (a.date || "9999").localeCompare(b.date || "9999"));
  }
  function partnersOf(id) {
    const out = [];
    unionsOf(id).forEach((u) => { const o = unionOther(u, id); if (o.id !== id && !out.includes(o)) out.push(o); });
    return out;
  }
  function partnerOf(id) { return partnersOf(id)[0] || null; } // conjoint principal (affichages à une seule place)
  function unionBetween(a, b) { return unions.find((u) => (u.aId === a && u.bId === b) || (u.aId === b && u.bId === a)) || null; }
  function unionLabel(u) {
    const bits = [];
    const d = D.format(u.date, u.dateQ);
    if (d || u.lieu) bits.push(`union ${d}${d && u.lieu ? " · " : ""}${u.lieu || ""}`.trim());
    if (u.fin) bits.push(`fin ${D.format(u.fin, u.finQ)}`); else if (u.termine) bits.push("terminée");
    return bits.join(" — ");
  }
  function parentsOf(p) { return { pere: byId(p.pereId), mere: byId(p.mereId) }; }
  function siblingsOf(p) {
    const s = persons.filter((x) => x.id !== p.id && ((p.pereId && x.pereId === p.pereId) || (p.mereId && x.mereId === p.mereId)));
    return s;
  }
  function sortKids(list) {
    return [...list].sort((a, b) => (a.naissance || "9999").localeCompare(b.naissance || "9999"));
  }
  function generationOf(p) { // profondeur depuis la racine la plus lointaine, par le père OU la mère
    if (!p) return 0;
    if (genCache.has(p.id)) return genCache.get(p.id);
    if (genBusy.has(p.id)) return 0; // boucle de parenté : on s'arrête
    genBusy.add(p.id);
    let g = 0;
    [p.pereId, p.mereId].forEach((pid) => { const par = pid ? byId(pid) : null; if (par) g = Math.max(g, generationOf(par) + 1); });
    genBusy.delete(p.id); genCache.set(p.id, g);
    return g;
  }
  function descendsFrom(id, ancId) { // vrai si ancId est la personne elle-même ou l'un de ses ancêtres
    const seen = new Set(), todo = [id];
    while (todo.length) {
      const p = byId(todo.pop());
      if (!p || seen.has(p.id)) continue;
      if (p.id === ancId) return true;
      seen.add(p.id); todo.push(p.pereId, p.mereId);
    }
    return false;
  }

  /* ── Splash → Auth → App ──────────────────────────────── */
  window.addEventListener("DOMContentLoaded", () => {
    loadAccounts();
    bindAuth();
    setTimeout(() => {
      $("#splash").classList.add("hide");
      if (session && users.some((u) => u.email === session)) enterApp(session);
      else { $("#auth").classList.remove("hide"); }
    }, session ? 700 : 2000); // écran de lancement raccourci quand une session est déjà ouverte
  });

  /* Mots de passe : jamais stockés en clair quand le navigateur fournit WebCrypto
     (empreinte PBKDF2-SHA-256 salée). Les anciens comptes sont convertis à la première connexion réussie.
     Attention : cela protège le mot de passe, pas les données, qui restent lisibles dans ce navigateur. */
  const canHash = !!(window.crypto && window.crypto.subtle);
  const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
  const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  async function derive(pw, salt) {
    const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(pw), "PBKDF2", false, ["deriveBits"]);
    return b64(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: 150000 }, key, 256));
  }
  async function setPassword(u, pw) {
    if (!canHash) { u.password = pw; return; }
    const salt = crypto.getRandomValues(new Uint8Array(16));
    u.pwHash = await derive(pw, salt); u.pwSalt = b64(salt); delete u.password;
  }
  async function checkPassword(u, pw) {
    if (u.pwHash) return canHash && (await derive(pw, unb64(u.pwSalt))) === u.pwHash;
    return typeof u.password === "string" && u.password === pw;
  }
  const saveUsers = () => localStorage.setItem(LS.users, JSON.stringify(users));

  function authMsg(msg, ok) {
    const el = $("#authMsg"); el.textContent = msg; el.className = "auth-msg " + (ok ? "ok" : "err");
  }
  function bindAuth() {
    let toRegister = false;
    const toggle = () => {
      toRegister = !toRegister;
      $("#formLogin").classList.toggle("hidden", toRegister);
      $("#formRegister").classList.toggle("hidden", !toRegister);
      $("#authTitle").textContent = toRegister ? "Créer votre espace" : "Bon retour";
      $("#authSub").textContent = toRegister ? "Ce compte ne quitte pas cet appareil." : "Connectez-vous pour retrouver votre arbre familial.";
      $("#toggleAuth").textContent = toRegister ? "Déjà un compte ? Se connecter" : "Créer un compte local";
    };
    $("#toggleAuth").addEventListener("click", toggle);

    const isDemo = (u) => u.email === window.DEMO_USER.email; // mot de passe public, affiché à l'écran
    $("#formLogin").addEventListener("submit", async (e) => {
      e.preventDefault();
      const em = $("#email").value.trim().toLowerCase();
      const pw = $("#password").value;
      const u = users.find((x) => x.email.toLowerCase() === em);
      if (!u) return authMsg("Aucun compte pour cet e-mail. Créez un compte local ou utilisez la démo.");
      try {
        if (!(await checkPassword(u, pw))) return authMsg("Mot de passe incorrect. Réessayez.");
        if (u.password != null && canHash && !isDemo(u)) { await setPassword(u, pw); saveUsers(); }
      } catch { return authMsg("Vérification du mot de passe impossible dans ce navigateur."); }
      $("#password").value = "";
      localStorage.setItem(LS.session, JSON.stringify(u.email)); session = u.email; enterApp(u.email);
    });
    $("#formRegister").addEventListener("submit", async (e) => {
      e.preventDefault();
      const nom = $("#regName").value.trim(), em = $("#regEmail").value.trim().toLowerCase(), pw = $("#regPass").value;
      if (users.some((x) => x.email.toLowerCase() === em)) return authMsg("Cet e-mail existe déjà sur cet appareil.");
      const u = { nom, email: em };
      try { await setPassword(u, pw); } catch { return authMsg("Création du compte impossible dans ce navigateur."); }
      users.push(u); saveUsers(); $("#regPass").value = "";
      localStorage.setItem(LS.session, JSON.stringify(em)); session = em; enterApp(em);
    });
    $("#btnDemo").addEventListener("click", () => {
      localStorage.setItem(LS.session, JSON.stringify(window.DEMO_USER.email)); session = window.DEMO_USER.email; enterApp(session);
    });
  }

  function enterApp(email) {
    $("#splash").classList.add("hide");
    $("#auth").classList.add("hide");
    $("#app").classList.add("show");
    const u = users.find((x) => x.email === email) || { nom: email };
    const nameEl = $("#userName"); if (nameEl) nameEl.textContent = displayNameFor(u);
    refreshProfileUI(email, displayNameFor(u));
    applyTheme(currentTheme());
    session = email; loadSpace();
    if (!selectedId || !byId(selectedId)) selectedId = (byId("p12") ? "p12" : persons[0]?.id) ?? null;
    renderAll(); toast("Bon retour ! Votre arbre est prêt.");
  }
  function doLogout() {
    localStorage.removeItem(LS.session); session = null;
    $("#app").classList.remove("show"); $("#auth").classList.remove("hide");
    $("#formLogin").classList.remove("hidden"); $("#formRegister").classList.add("hidden"); authMsg("", true); $("#authMsg").className = "auth-msg";
    hideProfileMenu();
  }
  /* Zone Déconnexion (haut-droite) : ouvre le menu profil (photo + profil complet + déconnexion) */
  function toggleProfileMenu(force) {
    const m = $("#profileMenu"); if (!m) return;
    const show = force != null ? force : m.classList.contains("hidden");
    m.classList.toggle("hidden", !show);
    // animate via class
    requestAnimationFrame(() => m.classList.toggle("show", show));
    if (!show) setTimeout(() => { if (!m.classList.contains("show")) m.classList.add("hidden"); }, 180);
  }
  function hideProfileMenu() { const m = $("#profileMenu"); if (!m) return; m.classList.remove("show"); m.classList.add("hidden"); }
  $("#btnProfileMenu").addEventListener("click", (e) => { e.stopPropagation(); toggleProfileMenu(); });
  $("#btnLogout").addEventListener("click", (e) => { e.stopPropagation(); toggleProfileMenu(); });
  document.addEventListener("click", (e) => { const m = $("#profileMenu"); if (m && !m.contains(e.target) && !e.target.closest("#btnProfileMenu") && !e.target.closest("#btnLogout")) hideProfileMenu(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") { hideProfileMenu(); $$(".overlay.show").forEach((o) => o.classList.remove("show")); } }); // Échap ferme le menu et toute fenêtre ouverte
  $("#btnLogoutNow").addEventListener("click", doLogout);
  $("#btnThemeMenu").addEventListener("click", toggleTheme);

  /* Paramètres photo de profil — dans le menu (zone Déconnexion) */
  function handleAvatarFile(f) {
    if (!f || !f.type.startsWith("image/")) return toast("Veuillez choisir un fichier image.");
    if (session == null) return toast("Connectez-vous d'abord.");
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const S = 256, c = document.createElement("canvas"); c.width = c.height = S;
        const ctx = c.getContext("2d");
        const side = Math.min(img.width, img.height);
        ctx.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, S, S);
        try {
          setAvatar(session, c.toDataURL("image/jpeg", 0.88));
          const u = users.find((x) => x.email === session) || { nom: session };
          refreshProfileUI(session, displayNameFor(u));
          if ($("#overlayAvatarView").classList.contains("show")) openAvatarView();
          if ($("#overlayProfileView").classList.contains("show")) openViewProfile();
          toast("Photo de profil mise à jour.");
        } catch { toast("Photo trop lourde pour le stockage local."); }
      };
      img.onerror = () => toast("Image illisible.");
      img.src = reader.result;
    };
    reader.readAsDataURL(f);
  }
  function removeAvatar() {
    if (session == null) return toast("Connectez-vous d'abord.");
    if (!getAvatar(session)) return toast("Aucune photo à retirer.");
    setAvatar(session, null);
    const u = users.find((x) => x.email === session) || { nom: session };
    refreshProfileUI(session, displayNameFor(u));
    $("#overlayAvatarView").classList.remove("show");
    if ($("#overlayProfileView").classList.contains("show")) openViewProfile();
    toast("Photo de profil retirée.");
  }
  $("#fileAvatarMenu").addEventListener("change", (e) => { const f = e.target.files[0]; e.target.value = ""; handleAvatarFile(f); });
  /* Clic sur la photo → petite page d'affichage (image + légende), sans remplacer le fichier */
  function openAvatarView() {
    hideProfileMenu();
    const u = users.find((x) => x.email === session) || { email: session };
    const av = getAvatar(session);
    const disp = displayNameFor(u);
    const init = disp.trim().split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase() || "?";
    const box = $("#avatarViewBox");
    if (av) box.innerHTML = `<img src="${av}" alt="${esc(disp)}">`;
    else box.innerHTML = `<span>${esc(init)}</span>`;
    $("#avatarViewTitle").textContent = disp;
    $("#avPrenom").textContent = u.prenom || "—";
    $("#avNom").textContent = u.nom || "—";
    $("#avEmail").textContent = u.email || "—";
    $("#avBirth").textContent = u.birth ? new Date(u.birth + "T00:00").toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }) : "—";
    $("#avPlace").textContent = u.birthPlace || "—";
    $("#avProf").textContent = u.profession || "—";
    $("#avBio").textContent = u.bio || "—";
    $("#overlayAvatarView").classList.add("show");
  }
  $("#userAv").addEventListener("click", (e) => { e.stopPropagation(); openAvatarView(); });
  /* Photo du menu Déconnexion : non interactive (intouchable) */
  $("#viewAvatar").addEventListener("click", () => $("#fileAvatarMenu").click());
  $("#avatarViewClose").addEventListener("click", () => $("#overlayAvatarView").classList.remove("show"));
  $("#overlayAvatarView").addEventListener("click", (e) => { if (e.target.id === "overlayAvatarView") e.currentTarget.classList.remove("show"); });
  $("#btnViewChangeAvatar").addEventListener("click", () => $("#fileAvatarMenu").click());
  $("#btnViewRemoveAvatar").addEventListener("click", removeAvatar);
  /* Voir le profil (consultation) */
  function openViewProfile() {
    const u = users.find((x) => x.email === session); if (!u) return toast("Utilisateur introuvable.");
    const av = getAvatar(session);
    const disp = displayNameFor(u);
    const init = disp.trim().split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase() || "?";
    const va = $("#viewAvatar");
    if (av) va.innerHTML = `<img src="${av}" alt="Photo de profil">`; else va.textContent = init;
    $("#viewName").textContent = disp; $("#viewEmail").textContent = u.email || "—";
    const parts = [];
    if (u.birth) parts.push(new Date(u.birth + "T00:00").toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }));
    if (u.birthPlace) parts.push(u.birthPlace);
    if (u.profession) parts.push(u.profession);
    $("#viewMeta").textContent = parts.join(" · ") || "Aucune information complémentaire";
    $("#vPrenom").textContent = u.prenom || "—"; $("#vNom").textContent = u.nom || "—";
    $("#vBirth").textContent = u.birth ? new Date(u.birth + "T00:00").toLocaleDateString("fr-FR") : "—";
    $("#vBirthPlace").textContent = u.birthPlace || "—"; $("#vProfession").textContent = u.profession || "—";
    $("#vBio").textContent = u.bio || "—";
    $("#overlayProfileView").classList.add("show");
  }
  $("#btnViewProfile").addEventListener("click", () => { hideProfileMenu(); openViewProfile(); });
  $("#btnCloseProfileViewX").addEventListener("click", () => $("#overlayProfileView").classList.remove("show"));
  $("#overlayProfileView").addEventListener("click", (e) => { if (e.target.id === "overlayProfileView") e.currentTarget.classList.remove("show"); });

  /* Modifier tout le profil (menu Déconnexion) */
  $("#btnEditProfile").addEventListener("click", () => {
    hideProfileMenu();
    const u = users.find((x) => x.email === session); if (!u) return toast("Utilisateur introuvable.");
    $("#uPrenom").value = u.prenom || ""; $("#uNom").value = u.nom || "";
    $("#uEmail").value = u.email || ""; $("#uBirth").value = u.birth || "";
    $("#uBirthPlace").value = u.birthPlace || ""; $("#uProfession").value = u.profession || "";
    $("#uPass").value = ""; $("#uBio").value = u.bio || "";
    $("#overlayProfile").classList.add("show");
  });
  $("#btnCancelProfile").addEventListener("click", () => $("#overlayProfile").classList.remove("show"));
  $("#overlayProfile").addEventListener("click", (e) => { if (e.target.id === "overlayProfile") e.currentTarget.classList.remove("show"); });
  $("#formProfile").addEventListener("submit", async (e) => {
    e.preventDefault();
    const u = users.find((x) => x.email === session); if (!u) return toast("Utilisateur introuvable.");
    const prenom = $("#uPrenom").value.trim(), nom = $("#uNom").value.trim();
    const emailNew = ($("#uEmail").value.trim() || u.email).toLowerCase();
    const emailLegacy = u.email;
    if (emailNew && emailNew !== emailLegacy && users.some((x) => x.email.toLowerCase() === emailNew)) return toast("Cet e-mail est déjà utilisé.");
    if (!nom && !prenom) return toast("Indiquez au moins le nom.");
    // email change : migre session + photo (conserve l'ancien av
    if (emailNew && emailNew !== emailLegacy) {
      const map = loadJSON(LS.avatars, {}); if (map[emailLegacy]) { map[emailNew] = map[emailLegacy]; delete map[emailLegacy]; localStorage.setItem(LS.avatars, JSON.stringify(map)); }
      // l'espace de données (arbre + photos) suit le compte
      try {
        [LS.persons, LS.unions].forEach((b) => {
          const v = localStorage.getItem(dataKey(b, emailLegacy));
          if (v !== null) { localStorage.setItem(dataKey(b, emailNew), v); localStorage.removeItem(dataKey(b, emailLegacy)); }
        });
      } catch { return toast("Stockage local plein : changement d'e-mail impossible."); }
      photoStore.putMany(photos, emailNew).then(() => photoStore.clear(emailLegacy)).catch(photoFail);
      u.email = emailNew; localStorage.setItem(LS.session, JSON.stringify(emailNew)); session = emailNew;
    }
    u.prenom = prenom; u.nom = nom;
    u.birth = $("#uBirth").value || ""; u.birthPlace = $("#uBirthPlace").value.trim();
    u.profession = $("#uProfession").value.trim(); u.bio = $("#uBio").value.trim();
    const newPass = $("#uPass").value;
    if (newPass) { try { await setPassword(u, newPass); } catch { toast("Le mot de passe n'a pas pu être changé dans ce navigateur."); } }
    localStorage.setItem(LS.users, JSON.stringify(users));
    const nameEl = $("#userName"); if (nameEl) nameEl.textContent = displayNameFor(u);
    refreshProfileUI(session, displayNameFor(u));
    $("#overlayProfile").classList.remove("show");
    toast("Profil mis à jour.");
  });

  /* ── Petite page : fiche d'une personne ───────────────── */
  function photoFor(personId) { return photos.find((ph) => ph.personId === personId) || null; }
  function namesOf(list) {
    if (!list.length) return "—";
    return list.map((p) => `${p.prenom} ${p.nom}`).join(", ");
  }
  function openPersonView(id) {
    const p = byId(id); if (!p) return;
    pvId = id;
    const ph = photoFor(id);
    const box = $("#pvBox");
    if (ph) box.innerHTML = `<img src="${ph.data}" alt="${esc(fullName(p))}">`;
    else box.innerHTML = `<span>${esc(initials(p))}</span>`;
    $("#pvTitle").textContent = fullName(p);
    const sub = [];
    if (p.naissance) sub.push(`* ${birthFmt(p)}`);
    if (ageLabel(p)) sub.push(ageLabel(p));
    if (p.profession) sub.push(p.profession);
    $("#pvSub").textContent = sub.join(" · ") || "—";
    $("#pvPrenom").textContent = p.prenom || "—";
    $("#pvNom").textContent = p.nom || "—";
    $("#pvBirth").textContent = D.formatLong(p.naissance, p.naissanceQ) || "—";
    $("#pvPlace").textContent = p.lieuNaissance || "—";
    $("#pvDeath").textContent = isAlive(p) ? "—" : (D.formatLong(p.deces, p.decesQ) || "Date inconnue") + (p.lieuDeces ? ` — ${p.lieuDeces}` : "");
    $("#pvProf").textContent = p.profession || "—";
    const { pere, mere } = parentsOf(p);
    $("#pvParents").textContent = namesOf([pere, mere].filter(Boolean)) + ((pere || mere) && FILIATION[p.filiation] ? ` (parents ${FILIATION[p.filiation]})` : "");
    $("#pvPartner").textContent = unionsOf(p.id).map((u) => { const l = unionLabel(u); return fullName(unionOther(u, p.id)) + (l ? ` (${l})` : ""); }).join(" ; ") || "—";
    $("#pvKids").textContent = namesOf(sortKids(childrenOf(p.id)));
    $("#pvSibs").textContent = namesOf(siblingsOf(p));
    $("#pvBio").textContent = p.bio || "—";
    const nb = photos.filter((x) => x.personId === id).length;
    $("#pvPhotoCount").textContent = nb;
    $("#overlayPersonView").classList.add("show");
  }
  $("#pvClose").addEventListener("click", () => $("#overlayPersonView").classList.remove("show"));
  $("#overlayPersonView").addEventListener("click", (e) => { if (e.target.id === "overlayPersonView") e.currentTarget.classList.remove("show"); });
  $("#pvGotoTree").addEventListener("click", () => {
    $("#overlayPersonView").classList.remove("show");
    if (!pvId) return;
    selectedId = pvId;
    goToView("arbre"); setMode("clan"); centerOnSelected();
  });
  $("#pvGotoGallery").addEventListener("click", () => {
    $("#overlayPersonView").classList.remove("show");
    goToView("galerie");
    const sel = $("#gPerson");
    if (sel && pvId) { sel.value = pvId; renderGallery(); }
  });

  /* ── Galerie : photos & images des proches ───────────── */
  function resizeImage(file, max, cb) { // cb(dataURL) ou cb(null) si l'image est illisible
    const reader = new FileReader();
    reader.onerror = () => cb(null);
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const ratio = Math.min(1, max / Math.max(img.width, img.height));
        const w = Math.round(img.width * ratio), h = Math.round(img.height * ratio);
        const c = document.createElement("canvas"); c.width = w; c.height = h;
        c.getContext("2d").drawImage(img, 0, 0, w, h);
        try { cb(c.toDataURL("image/jpeg", 0.82)); }
        catch { cb(reader.result); }
      };
      img.onerror = () => cb(null);
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  }
  function galleryFiltered() {
    const pid = $("#gPerson")?.value || "";
    const tri = $("#gTri")?.value || "recent";
    let list = photos.filter((ph) => {
      if (pid && ph.personId !== pid) return false;
      return true;
    });
    if (tri === "recent") list.sort((a, b) => (b.date || "").localeCompare(a.date || ""));
    else if (tri === "ancien") list.sort((a, b) => (a.date || "").localeCompare(b.date || ""));
    else list.sort((a, b) => (a.caption || "").localeCompare(b.caption || "", "fr"));
    return list;
  }
  function renderGallery() {
    fillGalleryPersonSelect();
    const list = galleryFiltered();
    $("#countPhotos").textContent = photos.length;
    $("#galerieCrumb").textContent = `${list.length} image${list.length > 1 ? "s" : ""}${list.length !== photos.length ? ` sur ${photos.length}` : ""}`;
    $("#galleryEmpty").classList.toggle("hidden", photos.length > 0);
    $("#galleryGrid").innerHTML = list.map((ph, i) => {
      const p = ph.personId ? byId(ph.personId) : null;
      return `<figure class="gcard" data-idx="${i}" title="${esc(ph.caption || "Voir l'image")}">
        <div class="gcard-img"><img src="${ph.data}" alt="${esc(ph.caption || "Photo")}" loading="lazy">
        ${p ? `<span class="gcard-badge">${esc(fullName(p))}</span>` : ""}
        <button type="button" class="gcard-del" data-del="${ph.id}" title="Supprimer">×</button></div>
        <figcaption class="gcard-info"><b>${esc(ph.caption || "Sans légende")}</b><small>${esc(p ? fullName(p) : "Image sans personne liée")}</small></figcaption>
      </figure>`;
    }).join("");
    $("#galleryGrid").querySelectorAll(".gcard").forEach((card) => {
      card.addEventListener("click", (e) => {
        if (e.target.closest("[data-del]")) return;
        lbIndex = +card.dataset.idx; openLightbox();
      });
    });
    $("#galleryGrid").querySelectorAll("[data-del]").forEach((b) => b.addEventListener("click", (e) => {
      e.stopPropagation();
      const id = b.dataset.del;
      if (!confirm("Supprimer définitivement cette image ?")) return;
      deletePhoto(id); renderGallery();
      toast("Image supprimée.");
    }));

    /* Mode liste : une ligne par image avec les informations de la personne */
    $("#galleryRows").innerHTML = list.map((ph, i) => {
      const p = ph.personId ? byId(ph.personId) : null;
      const meta = p ? [
        p.naissance ? `* ${birthFmt(p)}` : "",
        p.profession || "",
        p.lieuNaissance || ""
      ].filter(Boolean).join(" · ") : "Aucune personne liée";
      return `<div class="grow" data-idx="${i}" title="${esc(ph.caption || "Voir l'image")}">
        <span class="grow-img"><img src="${ph.data}" alt="${esc(ph.caption || "Photo")}" loading="lazy"></span>
        <div class="grow-name"><b>${esc(ph.caption || "Sans légende")}</b><small>${esc(p ? fullName(p) : "—")}</small></div>
        <div class="grow-cell"><span class="lr-k">Personne</span><b>${esc(p ? fullName(p) : "—")}</b></div>
        <div class="grow-cell"><span class="lr-k">Informations</span><b>${esc(meta)}</b></div>
        <div class="grow-cell"><span class="lr-k">Ajoutée le</span><b>${esc(ph.date ? new Date(ph.date).toLocaleDateString("fr-FR") : "—")}</b></div>
        <button type="button" class="grow-del" data-del="${ph.id}" title="Supprimer">×</button>
      </div>`;
    }).join("");
    $("#galleryRows").querySelectorAll(".grow").forEach((row) => {
      row.addEventListener("click", (e) => {
        if (e.target.closest("[data-del]")) return;
        lbIndex = +row.dataset.idx; openLightbox();
      });
    });
    $("#galleryRows").querySelectorAll("[data-del]").forEach((b) => b.addEventListener("click", (e) => {
      e.stopPropagation();
      const id = b.dataset.del;
      if (!confirm("Supprimer définitivement cette image ?")) return;
      deletePhoto(id); renderGallery();
      toast("Image supprimée.");
    }));

    const isList = galleryView === "list";
    $("#galleryGrid").classList.toggle("hidden", isList);
    $("#galleryRows").classList.toggle("hidden", !isList);
  }
  $("#gViewCards").addEventListener("click", () => {
    galleryView = "cards";
    $("#gViewCards").classList.add("on"); $("#gViewList").classList.remove("on");
    renderGallery();
  });
  $("#gViewList").addEventListener("click", () => {
    galleryView = "list";
    $("#gViewList").classList.add("on"); $("#gViewCards").classList.remove("on");
    renderGallery();
  });
  function fillGalleryPersonSelect() {
    const sel = $("#gPerson"); if (!sel) return;
    const v = sel.value;
    sel.innerHTML = `<option value="">Personne : toutes</option>` + persons.slice()
      .sort((a, b) => fullName(a).localeCompare(fullName(b), "fr"))
      .map((p) => `<option value="${p.id}">${esc(fullName(p))}</option>`).join("");
    sel.value = v;
  }
  /* Visionneuse */
  function openLightbox() {
    const list = galleryFiltered();
    if (!list.length) return;
    lbIndex = Math.min(Math.max(0, lbIndex), list.length - 1);
    const ph = list[lbIndex];
    lbId = ph.id;
    $("#lbImage").src = ph.data;
    $("#lbImage").alt = ph.caption || "Photo";
    $("#lbCaption").value = ph.caption || "";
    $("#lbDate").textContent = ph.date ? `Ajoutée le ${new Date(ph.date).toLocaleDateString("fr-FR")}` : "";
    const sel = $("#lbPerson");
    sel.innerHTML = `<option value="">— Aucune personne liée —</option>` + persons.slice()
      .sort((a, b) => fullName(a).localeCompare(fullName(b), "fr"))
      .map((p) => `<option value="${p.id}"${p.id === ph.personId ? " selected" : ""}>${esc(fullName(p))}</option>`).join("");
    $("#lightbox").classList.add("show");
  }
  function closeLightbox() { $("#lightbox").classList.remove("show"); renderGallery(); }
  function lbPhoto() { return photos.find((x) => x.id === lbId) || null; }
  function lbNav(step) {
    const list = galleryFiltered(); if (!list.length) return;
    const cur = list.findIndex((x) => x.id === lbId); // la position peut avoir changé (tri par légende)
    lbIndex = ((cur < 0 ? lbIndex : cur) + step + list.length) % list.length;
    openLightbox();
  }
  $("#btnAddPhoto").addEventListener("click", () => $("#filePhoto").click());
  $("#filePhoto").addEventListener("change", (e) => {
    const files = Array.from(e.target.files || []).filter((f) => f.type.startsWith("image/"));
    e.target.value = "";
    if (!files.length) return toast("Veuillez choisir un ou plusieurs fichiers image.");
    let done = 0; const added = [];
    files.forEach((f) => {
      resizeImage(f, 900, (data) => {
        if (data) added.push({ id: "ph" + Math.random().toString(36).slice(2, 11), data, caption: "", personId: null, date: new Date().toISOString() });
        if (++done < files.length) return;
        if (!added.length) return toast("Image illisible.");
        const n = added.length;
        photos.unshift(...added); photoStore.putMany(added, session).catch(photoFail);
        renderGallery(); toast(`${n} image${n > 1 ? "s" : ""} ajoutée${n > 1 ? "s" : ""}.`);
      });
    });
  });
  $("#gPerson").addEventListener("change", renderGallery);
  $("#gTri").addEventListener("change", renderGallery);
  $("#lbClose").addEventListener("click", closeLightbox);
  $("#lbPrev").addEventListener("click", () => lbNav(-1));
  $("#lbNext").addEventListener("click", () => lbNav(1));
  $("#lightbox").addEventListener("click", (e) => { if (e.target.id === "lightbox") closeLightbox(); });
  $("#lbCaption").addEventListener("input", (e) => {
    const ph = lbPhoto(); if (!ph) return;
    ph.caption = e.target.value; persistPhoto(ph); // la grille est rafraîchie à la fermeture
  });
  $("#lbPerson").addEventListener("change", (e) => {
    const ph = lbPhoto(); if (!ph) return;
    ph.personId = e.target.value || null; persistPhoto(ph);
  });
  $("#lbDelete").addEventListener("click", () => {
    const ph = lbPhoto(); if (!ph) return;
    if (!confirm("Supprimer définitivement cette image ?")) return;
    deletePhoto(ph.id); closeLightbox();
    toast("Image supprimée.");
  });
  document.addEventListener("keydown", (e) => {
    if (!$("#lightbox").classList.contains("show")) return;
    if (e.key === "Escape") return closeLightbox();
    if (/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return; // les flèches servent à la saisie
    if (e.key === "ArrowLeft") lbNav(-1);
    if (e.key === "ArrowRight") lbNav(1);
  });

  /* ── Navigation ───────────────────────────────────────── */
  function goToView(v) {
    currentView = v;
    $("#detail").classList.remove("open"); // petits écrans : la fiche ne reste pas ouverte par-dessus une autre vue
    $$(".sidebar button[data-view]").forEach((x) => x.classList.toggle("on", x.dataset.view === v));
    $$("[data-view-pane]").forEach((p) => p.classList.toggle("on", p.dataset.viewPane === v));
    if (v === "stats") renderStats();
    if (v === "personnes") renderPersons();
    if (v === "arbre") renderTree();
    if (v === "liens") renderOrganigramme();
    if (v === "galerie") renderGallery();
  }
  $$(".sidebar button[data-view]").forEach((b) => b.addEventListener("click", () => goToView(b.dataset.view)));
  $("#tabClan").addEventListener("click", () => setMode("clan"));
  $("#tabAnc").addEventListener("click", () => setMode("asc"));
  $("#tabLiens").addEventListener("click", () => goToView("liens"));
  function setMode(m) { mode = m; $("#tabClan").classList.toggle("on", m === "clan"); $("#tabAnc").classList.toggle("on", m === "asc"); renderTree(); }

  /* ── Rendu : arbre (Clan) ─────────────────────────────── */
  const NW = 208, NH = 66; // taille carte personne (élargie pour loger les dates sans débordement)
  function coupleCardWidth() { return NW * 2 + 34; }
  // évite tout débordement : ellipse si nom/date trop long pour la carte
  function shortName(p) { const s = `${p.prenom} ${p.nom}`; return s.length > 24 ? s.slice(0, 23).trimEnd() + "…" : s; }
  function shortDates(p) { // trop long pour la carte (dates approximatives) : on passe aux années seules
    const s = datesLine(p);
    if (s.length <= 24) return s;
    const n = D.yearLabel(p.naissance, p.naissanceQ), d = D.yearLabel(p.deces, p.decesQ) || (p.decede ? "†" : "");
    return n && d ? `${n} – ${d}` : n ? `* ${n}` : `† ${d}`;
  }
  // Carte SVG d'une personne (arbre, ascendants, organigramme)
  function cardMarkup(p, x, y) {
    const sel = p.id === selectedId ? " sel" : "";
    const sexCol = p.sexe === "M" ? "#3A6EA5" : "#C46A63";
    return `<g class="node-card${sel}" data-id="${p.id}">
        <rect x="${x}" y="${y}" width="${NW}" height="${NH}" rx="13"/>
        <circle cx="${x + 30}" cy="${y + 33}" r="18" fill="${sexCol}"/>
        <text class="av" x="${x + 30}" y="${y + 38}" text-anchor="middle" font-size="12">${esc(initials(p))}</text>
        <text class="nm" x="${x + 54}" y="${y + 30}" font-size="12.5">${esc(shortName(p))}</text>
        <text class="dt" x="${x + 54}" y="${y + 49}" font-size="10.2">${esc(shortDates(p))}</text>
      </g>`;
  }
  function heartPath(hx, hy, ended) {
    return `<path class="heart${ended ? " ended" : ""}" d="M ${hx} ${hy + 7} C ${hx - 9} ${hy - 2}, ${hx - 3} ${hy - 11}, ${hx} ${hy - 4} C ${hx + 3} ${hy - 11}, ${hx + 9} ${hy - 2}, ${hx} ${hy + 7} Z"/>`;
  }

  function renderTree() {
    const pan = $("#canvasPan");
    if (mode === "asc") return renderAncestors(pan);
    renderClan(pan);
    renderDetail(); updateCounts();
    $("#crumb").textContent = selectedId && byId(selectedId) ? `Focus : ${fullName(byId(selectedId))}` : "Sélectionnez une personne";
  }

  function renderClan(pan) {
    $("#treeEmpty").classList.toggle("hidden", persons.length > 0);
    const hasParents = (p) => !!(byId(p.pereId) || byId(p.mereId));
    // Racines : sans parents connus, triées par naissance
    const roots = persons.filter((p) => !hasParents(p))
      .sort((a, b) => (a.naissance || "9999").localeCompare(b.naissance || "9999"));

    const pos = new Map(); // id -> {x,y}
    const lines = [];      // { d, cls }
    const far = [];        // liens vers un enfant déjà placé dans une autre lignée
    const hearts = [];     // { x, y, ended }
    const GAP = 34, STEP = NW + GAP;
    let maxX = 0, maxY = 0;

    // Enfants du foyer : ceux de la personne et ceux des conjoints placés à ses côtés (demi-frères et sœurs inclus)
    function familyKids(group) {
      const ids = new Set(group.map((x) => x.id));
      return sortKids(persons.filter((p) => !ids.has(p.id) && (ids.has(p.pereId) || ids.has(p.mereId))));
    }
    /* Passe 1 — plan : chaque personne n'est réservée qu'une fois. Un enfant déjà réservé
       (conjoint d'une autre lignée, boucle de parenté) ne reçoit pas de place : il sera relié par un lien en tirets. */
    const seen = new Set();
    function plan(person) {
      seen.add(person.id);
      const parts = partnersOf(person.id).filter((x) => !seen.has(x.id));
      parts.forEach((x) => seen.add(x.id));
      const node = { person, parts, kids: [], farKids: [], w: 0 };
      familyKids([person, ...parts]).forEach((k) => { if (seen.has(k.id)) node.farKids.push(k.id); else node.kids.push(plan(k)); });
      const own = Math.max(coupleCardWidth(), (parts.length + 1) * NW + parts.length * GAP);
      node.w = Math.max(own, node.kids.reduce((s, c) => s + c.w + 26, -26));
      return node;
    }
    /* Passe 2 — positions et liens. Les conjoints se répartissent de part et d'autre de la personne :
       le 1er à droite, le 2e à gauche, le 3e à droite… */
    function layout(node, depth, cx) {
      const y = depth * 118;
      const rights = node.parts.filter((_, i) => i % 2 === 0), lefts = node.parts.filter((_, i) => i % 2 === 1).reverse();
      const row = [...lefts, node.person, ...rights];
      const x0 = cx - (row.length * NW + (row.length - 1) * GAP) / 2;
      row.forEach((p, i) => pos.set(p.id, { x: x0 + i * STEP, y }));
      // un cœur dans l'intervalle situé du côté de la personne (creux si l'union est terminée)
      row.forEach((p, i) => {
        if (p === node.person) return;
        const u = unionBetween(node.person.id, p.id);
        const gapLeft = i > lefts.length ? x0 + i * STEP - GAP / 2 : x0 + (i + 1) * STEP - GAP / 2;
        hearts.push({ x: gapLeft, y: y + 30, ended: !!(u && unionEnded(u)) });
      });
      node.farKids.forEach((id) => far.push({ x: cx, y: y + NH, id }));
      if (!node.kids.length) return;
      const total = node.kids.reduce((s, c) => s + c.w + 26, -26);
      const childY = (depth + 1) * 118, bus = childY - 14;
      let kx = cx - total / 2;
      const centers = node.kids.map((c) => { const m = kx + c.w / 2; kx += c.w + 26; return m; });
      lines.push({ d: `M ${cx} ${y + NH} V ${bus}`, cls: "link" });
      lines.push({ d: `M ${Math.min(cx, centers[0])} ${bus} H ${Math.max(cx, centers[centers.length - 1])}`, cls: "link" });
      centers.forEach((m, i) => lines.push({ d: `M ${m} ${bus} V ${childY}`, cls: node.kids[i].person.filiation ? "link link-adopt" : "link" }));
      node.kids.forEach((c, i) => layout(c, depth + 1, centers[i]));
    }

    // Une racine dont un conjoint a des parents connus est placée avec lui, dans sa lignée (pas comme racine).
    const trees = [];
    const joinsPartner = (p) => partnersOf(p.id).some(hasParents);
    roots.forEach((r) => { if (!seen.has(r.id) && !joinsPartner(r)) trees.push(plan(r)); });
    // Filet de sécurité : personne restée sans place (données incohérentes, boucle de parenté…)
    [...roots, ...persons].forEach((p) => { if (!seen.has(p.id)) trees.push(plan(p)); });
    let cursorX = 0;
    trees.forEach((t) => { layout(t, 0, cursorX + t.w / 2); cursorX += t.w + 80; });
    maxX = cursorX;
    pos.forEach((v) => { maxX = Math.max(maxX, v.x + NW); maxY = Math.max(maxY, v.y + NH); });
    maxY += 40;

    const W = Math.max(maxX + 40, 900), H = Math.max(maxY + 40, 420);
    const farSVG = far.map((f) => {
      const t = pos.get(f.id); if (!t) return "";
      const tx = t.x + NW / 2, ty = t.y;
      return `<path class="link link-far" d="M ${f.x} ${f.y} C ${f.x} ${f.y + 50}, ${tx} ${ty - 50}, ${tx} ${ty}"/>`;
    }).join("");
    const linksSVG = lines.map((l) => `<path class="${l.cls}" d="${l.d}"/>`).join("") + farSVG;
    const cards = persons.map((p) => { const pt = pos.get(p.id); return pt ? cardMarkup(p, pt.x, pt.y) : ""; }).join("");
    const heartsSVG = hearts.map((h) => heartPath(h.x, h.y, h.ended)).join("");
    pan.innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">${linksSVG}${heartsSVG}${cards}</svg>`;
    bindNodes(pan);
    // Centrage initial sur la sélection
    const sp = pos.get(selectedId);
    if (sp) { treePZ.st.x = $("#canvasWrap").clientWidth / 2 - (sp.x + NW / 2) * treePZ.st.zoom; treePZ.st.y = 60; }
    treePZ.apply();
  }

  function renderAncestors(pan) {
    const focus = byId(selectedId) || persons[0];
    $("#crumb").textContent = focus ? `Ancêtres de ${fullName(focus)}` : "—";
    if (!focus) { pan.innerHTML = ""; return; }
    // Générations : 0 = focus, 1 = parents, 2 = grands-parents…
    const gens = [ [focus.id] ];
    let frontier = [focus], g = 1, guard = 0;
    while (frontier.length && g <= 5 && guard++ < 10) {
      const next = [];
      frontier.forEach((p) => { if (p.pereId) next.push(p.pereId); if (p.mereId) next.push(p.mereId); });
      const uniq = [...new Set(next)].filter((id) => byId(id) && !gens.flat().includes(id));
      if (!uniq.length) break;
      gens.push(uniq); frontier = uniq.map(byId).filter(Boolean); g++;
    }
    const pos = new Map();
    const maxRows = Math.max(...gens.map((l) => l.length), 1);
    gens.forEach((list, gi) => {
      list.forEach((id, i) => pos.set(id, { x: 60 + gi * 250, y: 60 + (i - (list.length - 1) / 2) * 104 }));
    });
    const W = 60 + gens.length * 250, H = 120 + maxRows * 104;
    let links = "";
    gens.flat().forEach((id) => {
      const p = byId(id); if (!p) return;
      [p.pereId, p.mereId].forEach((par) => {
        const a = pos.get(id), b = pos.get(par); if (!a || !b) return;
        const x1 = a.x + NW, y1 = a.y + NH / 2, x2 = b.x, y2 = b.y + NH / 2, mx = (x1 + x2) / 2;
        links += `<path class="link${id === selectedId ? " hl" : ""}" d="M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}"/>`;
      });
    });
    const cards = gens.flat().map((id) => { const p = byId(id), pt = pos.get(id); return p && pt ? cardMarkup(p, pt.x, pt.y) : ""; }).join("");
    pan.innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${links}${cards}</svg>`;
    bindNodes(pan);
    treePZ.apply();
    renderDetail(); updateCounts();
  }

  /* ── Organigramme : origines + descendances ──────────── */
  function renderOrganigramme() {
    const pan = $("#liensPan");
    const focus = byId(selectedId) || persons[0];
    const ancDepth = Math.max(0, Math.min(4, parseInt($("#selAncDepth")?.value ?? "3", 10) || 0));
    const descDepth = Math.max(0, Math.min(3, parseInt($("#selDescDepth")?.value ?? "2", 10) || 0));
    const showFratrie = $("#chkFratrie")?.checked !== false;
    if (!focus) { pan.innerHTML = ""; $("#liensCrumb").textContent = "—"; return; }

    const SEL = $("#liensSelect");
    if (SEL) {
      const opts = persons.slice().sort((a, b) => fullName(a).localeCompare(fullName(b), "fr"))
        .map((p) => `<option value="${p.id}"${p.id === focus.id ? " selected" : ""}>${esc(fullName(p))} (${esc(datesLine(p))})</option>`).join("");
      if (SEL.innerHTML !== opts) SEL.innerHTML = opts;
    }
    $("#liensCrumb").textContent = `Personne centrale : ${fullName(focus)}`;
    $("#detail").classList.remove("open");

    const pos = new Map(); // id -> {x,y}
    const lines = [];      // {d, cls}
    const CW = coupleCardWidth();
    const GAP_COUPLE = 40, LEVEL = 122;

    /* — Origines : pedigree (0 = focus) — */
    const pedigree = [[focus.id]];
    let frontier = [focus];
    for (let g = 1; g <= ancDepth; g++) {
      const next = [];
      frontier.forEach((p) => { next.push(p?.pereId || null); next.push(p?.mereId || null); });
      pedigree.push(next);
      frontier = next.map((id) => (id ? byId(id) : null));
    }
    // positions ancêtres : y négatif, couples centrés
    for (let g = 1; g < pedigree.length; g++) {
      const arr = pedigree[g];
      const ncouples = Math.max(1, Math.ceil(arr.length / 2));
      const total = ncouples * CW + (ncouples - 1) * GAP_COUPLE;
      const startX = -total / 2;
      const y = -g * LEVEL;
      arr.forEach((id, i) => {
        if (!id || !byId(id) || pos.has(id)) return;
        const c = Math.floor(i / 2);
        const left = startX + c * (CW + GAP_COUPLE);
        const x = i % 2 === 0 ? left : left + NW + 34;
        pos.set(id, { x, y });
      });
    }
    // — Focus + conjoint centrés (0,0) —
    const fPart = partnerOf(focus.id);
    pos.set(focus.id, { x: fPart ? -CW / 2 : -NW / 2, y: 0 });
    if (fPart && !pos.has(fPart.id)) pos.set(fPart.id, { x: -CW / 2 + NW + 34, y: 0 });

    // — Liaisons ancêtres (pedigree) —
    const cxOf = (id) => { const p = pos.get(id); return p ? p.x + NW / 2 : null; };
    const topYOf = (id) => pos.get(id)?.y ?? 0;
    const botYOf = (id) => (pos.get(id)?.y ?? 0) + NH;
    for (let g = 0; g < pedigree.length - 1; g++) {
      const childs = pedigree[g], parents = pedigree[g + 1];
      childs.forEach((cid, i) => {
        if (!cid) return;
        const pId = parents[i * 2] || null, mId = parents[i * 2 + 1] || null;
        const known = [];
        if (pId && pos.has(pId)) known.push(pId);
        if (mId && pos.has(mId)) known.push(mId);
        const cX = cxOf(cid); if (cX == null) return;
        if (!known.length) return;
        const pY = botYOf(known[0]); // même y pour le couple
        const jy = (topYOf(cid) + pY) / 2;
        if (known.length === 2) {
          const a = cxOf(known[0]), b = cxOf(known[1]);
          lines.push({ d: `M ${cX} ${topYOf(cid)} V ${jy} M ${a} ${jy} H ${b} M ${a} ${jy} V ${pY} M ${b} ${jy} V ${pY}`, cls: "link" });
        } else {
          const a = cxOf(known[0]);
          lines.push({ d: `M ${cX} ${topYOf(cid)} V ${jy} H ${a} V ${pY}`, cls: "link" });
        }
      });
    }

    /* — Descendances : arbre sous le focus — */
    function kidsOfU(person) { return sortKids(persons.filter((p) => p.pereId === person.id || p.mereId === person.id)); }
    function widthDesc(person, remain) {
      const kids = remain > 0 ? kidsOfU(person) : [];
      if (!kids.length) return CW;
      let w = 0;
      kids.forEach((k) => { w += widthDesc(k, remain - 1) + 26; });
      return Math.max(CW, w - 26);
    }
    function placeDesc(person, level, centerX, remain) {
      const y = level * LEVEL;
      const part = partnerOf(person.id);
      if (!pos.has(person.id)) {
        if (part && !pos.has(part.id)) { pos.set(person.id, { x: centerX - CW / 2, y }); pos.set(part.id, { x: centerX - CW / 2 + NW + 34, y }); }
        else pos.set(person.id, { x: centerX - (part ? CW / 2 : NW / 2), y });
      }
      const kids = remain > 0 ? kidsOfU(person) : [];
      if (kids.length) {
        const widths = kids.map((k) => widthDesc(k, remain - 1));
        const total = widths.reduce((s, v) => s + v, 0) + 26 * (kids.length - 1);
        let kx = centerX - total / 2;
        const centers = kids.map((k, i) => { const c = kx + widths[i] / 2; kx += widths[i] + 26; return c; });
        const childY = (level + 1) * LEVEL;
        lines.push({ d: `M ${centerX} ${y + NH} V ${childY - 14} M ${centers[0]} ${childY - 14} H ${centers[centers.length - 1]}`, cls: "link" });
        centers.forEach((c) => lines.push({ d: `M ${c} ${childY - 14} V ${childY}`, cls: "link" }));
        kids.forEach((k, i) => placeDesc(k, level + 1, centers[i], remain - 1));
      }
    }
    if (descDepth > 0) {
      const kids = kidsOfU(focus);
      if (kids.length) {
        const widths = kids.map((k) => widthDesc(k, descDepth - 1));
        const total = widths.reduce((s, v) => s + v, 0) + 26 * (kids.length - 1);
        let kx = -total / 2;
        const centers = kids.map((k, i) => { const c = kx + widths[i] / 2; kx += widths[i] + 26; return c; });
        const childY = LEVEL;
        lines.push({ d: `M 0 ${NH} V ${childY - 14} M ${centers[0]} ${childY - 14} H ${centers[centers.length - 1]}`, cls: "link" });
        centers.forEach((c) => lines.push({ d: `M ${c} ${childY - 14} V ${childY}`, cls: "link" }));
        kids.forEach((k, i) => placeDesc(k, 1, centers[i], descDepth - 1));
      }
    }

    /* — Fratrie (même génération que le focus, pointillés) — */
    if (showFratrie) {
      const sibs = sortKids(siblingsOf(focus));
      const startX = CW / 2 + 56;
      const parents = pedigree[1] || [];
      const pY = parents.some((id) => id && pos.has(id)) ? -LEVEL + NH : null;
      sibs.forEach((s, i) => {
        if (pos.has(s.id)) return;
        const x = startX + i * (NW + 30), y = 0;
        pos.set(s.id, { x, y });
        if (pY != null) lines.push({ d: `M ${x + NW / 2} ${y} V ${pY + 30} H 0 V ${pY}`, cls: "link-dashed" });
      });
    }

    /* — Bornes + translation (les liens et les cartes doivent être dans le même repère) — */
    let minX = 0, maxX = 0;
    pos.forEach((v) => { minX = Math.min(minX, v.x); maxX = Math.max(maxX, v.x + NW); });
    const minY = -ancDepth * LEVEL, maxY = descDepth * LEVEL + NH;
    const pad = 110;
    const W = Math.max(maxX - minX + pad * 2, 1000);
    const H = (maxY - minY) + pad * 2;
    const OX = -minX + pad, OY = -minY + pad;
    const P2 = new Map();
    pos.forEach((v, k) => P2.set(k, { x: v.x + OX, y: v.y + OY }));
    // Translate un path M/V/H (coordonnées absolues) de (OX,OY)
    function shiftPath(d) {
      const toks = d.trim().split(/\s+/);
      let cmd = null, isX = false, out = [];
      toks.forEach((tok) => {
        if (/^[MHVL]$/.test(tok)) { cmd = tok; isX = true; out.push(tok); return; }
        const n = parseFloat(tok);
        if (isNaN(n)) { out.push(tok); return; }
        if (cmd === "M") { out.push(isX ? n + OX : n + OY); isX = !isX; }
        else if (cmd === "H") out.push(n + OX);
        else if (cmd === "V") out.push(n + OY);
        else out.push(n);
      });
      return out.join(" ");
    }

    function cardSVG2(p) { const pt = P2.get(p.id); return pt ? cardMarkup(p, pt.x, pt.y) : ""; }
    const heartSVG2 = (u) => {
      const a = P2.get(u.aId), b = P2.get(u.bId);
      if (!a || !b || a.y !== b.y || Math.abs(Math.abs(a.x - b.x) - (NW + 34)) > 1) return "";
      return heartPath(Math.min(a.x, b.x) + NW + 17, a.y + 30, unionEnded(u));
    };

    const linksSVG = lines.map((l) => `<path class="${l.cls}" d="${shiftPath(l.d)}"/>`).join("");
    const cards = [...P2.keys()].map((id) => cardSVG2(byId(id))).join("");
    const hearts = unions.map(heartSVG2).join("");
    const labels = `
      ${ancDepth > 0 ? `<text class="org-label" x="${OX}" y="${pad - 34}" text-anchor="middle">▲ Origines — ancêtres</text>` : ""}
      ${descDepth > 0 ? `<text class="org-label" x="${OX}" y="${H - pad + 30}" text-anchor="middle">▼ Descendances — descendants</text>` : ""}`;
    pan.innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" id="orgSVG"><rect x="0" y="0" width="${W}" height="${H}" fill="transparent"/>${linksSVG}${hearts}${cards}${labels}</svg>`;
    bindNodes(pan);
    renderDetail(); updateCounts();
    // centrage sur la personne centrale
    const sp = P2.get(focus.id);
    if (sp) orgPZ.centerOn(focus.id); else orgPZ.apply();
  }
  function bindNodes(container) {
    container.querySelectorAll(".node-card").forEach((el) => {
      el.addEventListener("click", () => {
        const id = el.dataset.id; if (!id) return;
        selectedId = id;
        container.querySelectorAll(".node-card").forEach((n) => n.classList.toggle("sel", n.dataset.id === id));
        renderDetail();
        const lbl = byId(id) ? `Focus : ${fullName(byId(id))}` : "—";
        if (currentView !== "liens") $("#crumb").textContent = lbl;
        if (window.innerWidth <= 960) {
          const det = $("#detail"); det.classList.add("open");
          // téléphone : le volet couvre le bas de l'arbre, on remonte la carte choisie dans la partie restée visible
          const pz = currentView === "liens" ? orgPZ : treePZ;
          const wr = container.parentElement.getBoundingClientRect(), dr = det.getBoundingClientRect();
          if (dr.width >= wr.width * 0.9 && dr.top > wr.top && dr.top < wr.bottom) {
            pz.centerOn(id); pz.st.y -= (wr.bottom - dr.top) / 2; pz.apply();
          }
        }
      });
      el.addEventListener("dblclick", () => { const id = el.dataset.id; if (byId(id)) { selectedId = id; currentView === "liens" ? renderOrganigramme() : renderTree(); toast(`Recentré sur ${fullName(byId(id))}`); } });
    });
  }

  /* Zoom / déplacement — un seul mécanisme pour l'arbre et l'organigramme :
     boutons, molette (ancrée sous le curseur), glisser à la souris ou au doigt, pincement à deux doigts. */
  function makePanZoom(wrapSel, panSel, badgeSel) {
    const baseZoom = () => (window.innerWidth <= 640 ? 0.7 : 1); // téléphone : vue d'ensemble plus large au départ
    const wrap = $(wrapSel), panEl = $(panSel), st = { zoom: baseZoom(), x: 0, y: 0 };
    function apply() {
      panEl.style.transform = `translate(${st.x}px,${st.y}px) scale(${st.zoom})`;
      $(badgeSel).textContent = Math.round(st.zoom * 100) + " %";
    }
    function centerOn(id) {
      const el = id ? panEl.querySelector(`.node-card[data-id="${id}"] rect`) : null;
      if (el) {
        st.x = wrap.clientWidth / 2 - (+el.getAttribute("x") + NW / 2) * st.zoom;
        st.y = wrap.clientHeight / 2 - (+el.getAttribute("y") + NH / 2) * st.zoom;
      }
      apply();
    }
    function zoomBy(factor, mx, my) {
      if (mx == null) { mx = wrap.clientWidth / 2; my = wrap.clientHeight / 2; }
      const nz = Math.min(3.5, Math.max(0.25, st.zoom * factor));
      if (nz === st.zoom) return;
      st.x = mx - (mx - st.x) * (nz / st.zoom); st.y = my - (my - st.y) * (nz / st.zoom);
      st.zoom = nz; apply();
    }
    const pts = new Map(); // pointeurs actifs : id -> {x,y}
    let drag = null, pinch = 0;
    const local = (e) => { const r = wrap.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    const spread = () => { const [a, b] = [...pts.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 }; };
    wrap.addEventListener("pointerdown", (e) => {
      if (e.target.closest(".zoom-ctl")) return;
      pts.set(e.pointerId, local(e));
      if (pts.size === 1) drag = { sx: e.clientX - st.x, sy: e.clientY - st.y, x0: e.clientX, y0: e.clientY, moved: false };
      else if (pts.size === 2) { drag = null; pinch = spread().d; }
    });
    wrap.addEventListener("pointermove", (e) => {
      if (!pts.has(e.pointerId)) return;
      pts.set(e.pointerId, local(e));
      if (pts.size === 2 && pinch) { const s = spread(); zoomBy(s.d / pinch, s.mx, s.my); pinch = s.d; return; }
      if (!drag) return;
      // on ne capture le pointeur qu'après un vrai déplacement : un simple clic reste un clic sur la carte
      if (!drag.moved) {
        if (Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 5) return;
        drag.moved = true;
        try { wrap.setPointerCapture(e.pointerId); } catch { /* pointeur déjà relâché */ }
      }
      st.x = e.clientX - drag.sx; st.y = e.clientY - drag.sy; apply();
    });
    const release = (e) => { pts.delete(e.pointerId); pinch = 0; drag = null; };
    wrap.addEventListener("pointerup", release);
    wrap.addEventListener("pointercancel", release);
    wrap.addEventListener("wheel", (e) => { e.preventDefault(); const p = local(e); zoomBy(e.deltaY < 0 ? 1.12 : 1 / 1.12, p.x, p.y); }, { passive: false });
    const reset = (id) => { st.zoom = baseZoom(); centerOn(id); };
    return { st, apply, centerOn, zoomBy, reset };
  }
  const treePZ = makePanZoom("#canvasWrap", "#canvasPan", "#zoomBadge");
  const orgPZ = makePanZoom("#liensWrap", "#liensPan", "#lZoomBadge");
  const centerOnSelected = () => treePZ.centerOn(selectedId);
  const centerOnOrg = () => orgPZ.centerOn(selectedId);
  $("#zIn").addEventListener("click", () => treePZ.zoomBy(1.25));
  $("#zOut").addEventListener("click", () => treePZ.zoomBy(1 / 1.25));
  $("#zReset").addEventListener("click", () => treePZ.reset(selectedId));
  $("#lzIn").addEventListener("click", () => orgPZ.zoomBy(1.25));
  $("#lzOut").addEventListener("click", () => orgPZ.zoomBy(1 / 1.25));
  $("#lzReset").addEventListener("click", () => orgPZ.reset(selectedId));
  /* Contrôles de l'organigramme */
  $("#liensSelect").addEventListener("change", (e) => { selectedId = e.target.value; renderOrganigramme(); });
  $("#selAncDepth").addEventListener("change", renderOrganigramme);
  $("#selDescDepth").addEventListener("change", renderOrganigramme);
  $("#chkFratrie").addEventListener("change", renderOrganigramme);
  $("#btnSaveSVG").addEventListener("click", () => {
    const svg = $("#orgSVG"); if (!svg) return;
    const blobBody = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${svg.getAttribute("viewBox")}" width="${svg.getAttribute("width")}" height="${svg.getAttribute("height")}"><style>.node-card rect{fill:#fff;stroke:#D8CCB4;stroke-width:1.4}.node-card .nm{font-family:sans-serif;font-weight:700;fill:#1C2420}.node-card .dt{font-family:sans-serif;fill:#7A8B82}.node-card .av{font-weight:800;fill:#fff}.link{stroke:#B9A87F;stroke-width:1.8;fill:none}.link-dashed{stroke:#9FAEA6;stroke-width:1.4;stroke-dasharray:5 5;fill:none}.heart{fill:#C46A63}.node-card.sel rect{stroke:#C9A86A;stroke-width:2.6;fill:#FFF9E8}.org-label{font-family:sans-serif;font-size:11px;font-weight:800;letter-spacing:.16em;fill:#1E4A3F}</style>${svg.innerHTML}</svg>`;
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([blobBody], { type: "image/svg+xml" }));
    a.download = `organigramme-${selectedId || "famille"}.svg`; a.click(); URL.revokeObjectURL(a.href);
    toast("Organigramme téléchargé (SVG).");
  });
  $("#btnPrintLiens").addEventListener("click", () => window.print());

  /* ── Panneau détail ───────────────────────────────────── */
  function pill(p) { return `<button class="pill" data-goto="${p.id}" title="Aller à ${esc(fullName(p))}">${esc(p.prenom)} ${esc(p.nom)}</button>`; }
  function renderDetail() {
    const p = byId(selectedId);
    const d = $("#detail");
    if (!p) { d.innerHTML = `<div class="empty-detail">Cliquez sur une personne dans l'arbre<br>pour voir sa fiche et ses liens.<br><br>Double-clic : recentrer.</div>`; return; }
    const { pere, mere } = parentsOf(p);
    const pUnions = unionsOf(p.id);
    const kids = sortKids(childrenOf(p.id));
    const sibs = siblingsOf(p);
    const age = ageLabel(p);
    const sexCol = p.sexe === "M" ? "#3A6EA5" : "#C46A63";
    const none = `<span style="font-size:13px;color:var(--gris)">—</span>`;
    const unionRow = (u) => {
      const label = unionLabel(u);
      return `<div class="union-row${unionEnded(u) ? " ended" : ""}">${pill(unionOther(u, p.id))}
        ${label ? `<small>${esc(label)}</small>` : ""}
        <span class="union-acts"><button type="button" data-uedit="${u.id}" title="Modifier l'union (dates, lieu, fin)">✎</button><button type="button" data-udel="${u.id}" title="Retirer l'union">×</button></span></div>`;
    };
    d.innerHTML = `
      <button type="button" class="detail-close" id="btnCloseDetail" aria-label="Fermer la fiche" title="Fermer la fiche">×</button>
      <div class="big-av" style="background:linear-gradient(135deg,${sexCol},var(--vert-900))">${esc(initials(p))}</div>
      <h3>${esc(p.prenom)} ${esc(p.nom)}</h3>
      <div class="dates">${esc(datesLine(p))}${age ? ` · ${esc(age)}` : ""}${p.profession ? ` · ${esc(p.profession)}` : ""}</div>
      <dl class="kv">
        ${(p.lieuNaissance ? `<dt>Naissance</dt><dd>${esc(p.lieuNaissance)}</dd>` : "")}
        ${(p.lieuDeces ? `<dt>Décès</dt><dd>${esc(p.lieuDeces)}</dd>` : "")}
        ${(p.bio ? `<dt>Note</dt><dd>${esc(p.bio)}</dd>` : "")}
      </dl>
      <div class="rel"><h4>Parents${(pere || mere) && FILIATION[p.filiation] ? ` ${FILIATION[p.filiation]}` : ""}</h4>${pere || mere ? `${pere ? pill(pere) : ""}${mere ? pill(mere) : ""}` : `<span style="font-size:13px;color:var(--gris)">Inconnus (racine de l'arbre)</span>`}</div>
      <div class="rel"><h4>Unions (${pUnions.length})</h4>${pUnions.map(unionRow).join("")}
        <button type="button" class="btn btn-ghost btn-sm" id="btnAddUnion" style="margin-top:8px">＋ Ajouter une union</button></div>
      <div class="rel"><h4>Enfants (${kids.length})</h4>${kids.length ? kids.map(pill).join("") : none}</div>
      ${sibs.length ? `<div class="rel"><h4>Frères &amp; sœurs (${sibs.length})</h4>${sibs.map(pill).join("")}</div>` : ""}
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:16px">
        <button class="btn btn-or btn-sm" id="btnLiens">🧬 Organigramme des liens</button>
        <button class="btn btn-vert btn-sm" id="btnCenter">⌖ Centrer</button>
        <button class="btn btn-ghost btn-sm" id="btnEdit">✎ Modifier</button>
        <button class="btn btn-danger btn-sm" id="btnDelete">🗑 Supprimer</button>
      </div>`;
    const refresh = () => { currentView === "liens" ? renderOrganigramme() : renderTree(); };
    d.querySelectorAll("[data-goto]").forEach((b) => b.addEventListener("click", () => { selectedId = b.dataset.goto; refresh(); }));
    d.querySelectorAll("[data-uedit]").forEach((b) => b.addEventListener("click", () => openUnionModal(p.id, b.dataset.uedit)));
    d.querySelectorAll("[data-udel]").forEach((b) => b.addEventListener("click", () => {
      const u = unions.find((x) => x.id === b.dataset.udel); if (!u) return;
      if (!confirm(`Retirer l'union entre ${fullName(p)} et ${fullName(unionOther(u, p.id))} ? Les personnes et leurs enfants sont conservés.`)) return;
      unions = unions.filter((x) => x.id !== u.id); saveAll(); renderPersons(); refresh(); toast("Union retirée.");
    }));
    $("#btnCloseDetail").addEventListener("click", () => d.classList.remove("open"));
    $("#btnAddUnion").addEventListener("click", () => openUnionModal(p.id));
    $("#btnLiens").addEventListener("click", () => goToView("liens"));
    $("#btnCenter").addEventListener("click", () => { currentView === "liens" ? centerOnOrg() : centerOnSelected(); });
    $("#btnEdit").addEventListener("click", () => openModal(p.id));
    $("#btnDelete").addEventListener("click", () => {
      if (!confirm(`Supprimer définitivement ${fullName(p)} ?`)) return;
      persons = persons.filter((x) => x.id !== p.id);
      unions = unions.filter((u) => u.aId !== p.id && u.bId !== p.id);
      persons.forEach((x) => { if (x.pereId === p.id) x.pereId = null; if (x.mereId === p.id) x.mereId = null; });
      selectedId = persons[0]?.id ?? null; saveAll(); renderAll(); toast("Personne supprimée.");
    });
  }

  /* ── Liste personnes (filtres + mode cartes / liste) ───── */
  function updateCounts() { $("#countPersons").textContent = persons.length; }
  let personsView = "cards"; // cards | list

  function fillFilterOptions() {
    const gSel = $("#fGeneration"), lSel = $("#fLieu");
    if (!gSel || !lSel) return;
    const gens = [...new Set(persons.map((p) => generationOf(p)))].sort((a, b) => a - b);
    const gVal = gSel.value, lVal = lSel.value;
    gSel.innerHTML = `<option value="">Génération : toutes</option>` + gens.map((g) => `<option value="${g}">Génération ${g + 1}</option>`).join("");
    const lieux = [...new Set(persons.map((p) => p.lieuNaissance).filter(Boolean))].sort((a, b) => a.localeCompare(b, "fr"));
    lSel.innerHTML = `<option value="">Lieu de naissance : tous</option>` + lieux.map((l) => `<option value="${esc(l)}">${esc(l)}</option>`).join("");
    gSel.value = gVal; lSel.value = lVal;
  }

  function filteredPersons() {
    const q = ($("#personsSearch")?.value || "").toLowerCase().trim();
    const sexe = $("#fSexe")?.value || "";
    const statut = $("#fStatut")?.value || "";
    const gen = $("#fGeneration")?.value ?? "";
    const lieu = $("#fLieu")?.value || "";
    const tri = $("#fTri")?.value || "az";

    let list = persons.filter((p) => {
      const hay = `${p.prenom} ${p.nom} ${p.lieuNaissance || ""} ${p.lieuDeces || ""} ${p.profession || ""} ${p.bio || ""}`.toLowerCase();
      if (q && !hay.includes(q)) return false;
      if (sexe && p.sexe !== sexe) return false;
      if (statut === "vivant" && !isAlive(p)) return false;
      if (statut === "dec" && isAlive(p)) return false;
      if (gen !== "" && String(generationOf(p)) !== String(gen)) return false;
      if (lieu && p.lieuNaissance !== lieu) return false;
      return true;
    });
    const cmpName = (a, b) => fullName(a).localeCompare(fullName(b), "fr");
    if (tri === "az") list.sort(cmpName);
    else if (tri === "za") list.sort((a, b) => cmpName(b, a));
    else if (tri === "naissance") list.sort((a, b) => (a.naissance || "9999").localeCompare(b.naissance || "9999"));
    else if (tri === "naissance-desc") list.sort((a, b) => (b.naissance || "9999").localeCompare(a.naissance || "9999"));
    return list;
  }

  function renderPersons() {
    fillFilterOptions();
    const list = filteredPersons();
    const n = list.length;
    $("#personsCrumb").textContent = `${n} personne${n > 1 ? "s" : ""} affichée${n > 1 ? "s" : ""}${n !== persons.length ? ` sur ${persons.length}` : ""}`;

    const cardHTML = list.map((p) => {
      const sexCol = p.sexe === "M" ? "#3A6EA5" : "#C46A63";
      const name = `${p.prenom} ${p.nom}`;
      return `<div class="pcard" data-id="${p.id}" title="${esc(name)}"><div class="row"><span class="mini-av" style="background:${sexCol}">${esc(initials(p))}</span>
      <div><b>${esc(p.prenom)} ${esc(p.nom)}</b><small>${esc(datesLine(p))}${p.profession ? ` · ${esc(p.profession)}` : ""}</small></div></div>
      ${p.bio ? `<div class="bio">${esc(p.bio)}</div>` : ""}</div>`;
    }).join("") || `<p style="color:var(--gris)">Aucun résultat pour ces filtres.</p>`;

    const listHTML = list.map((p) => {
      const sexCol = p.sexe === "M" ? "#3A6EA5" : "#C46A63";
      return `<div class="list-row" data-id="${p.id}" title="${esc(fullName(p))}">
        <span class="lr-av" style="background:${sexCol}">${esc(initials(p))}</span>
        <div class="lr-name"><b>${esc(p.prenom)} ${esc(p.nom)}</b><small>${esc(datesLine(p))}</small></div>
        <div class="lr-cell"><span class="lr-k">Profession</span><b>${esc(p.profession || "—")}</b></div>
        <div class="lr-cell"><span class="lr-k">Lieu de naissance</span><b>${esc(p.lieuNaissance || "—")}</b></div>
        <div class="lr-cell"><span class="lr-k">Statut</span><b>${esc(isAlive(p) ? "Vivant·e" : "Décédé·e")}</b>${p.deces ? `<em>${esc(deathFmt(p))}</em>` : ""}</div>
        <span class="lr-go" aria-hidden="true">›</span>
      </div>`;
    }).join("") || `<p style="color:var(--gris)">Aucun résultat pour ces filtres.</p>`;

    $("#personsGrid").innerHTML = cardHTML;
    $("#personsList").innerHTML = listHTML;
    const isList = personsView === "list";
    $("#personsGrid").classList.toggle("hidden", isList);
    $("#personsList").classList.toggle("hidden", !isList);

    const select = (id) => {
      $$(`#personsGrid .pcard, #personsList .list-row`).filter((c) => c.dataset.id === id)
        .forEach((c) => c.addEventListener("click", () => { openPersonView(id); }));
    };
    list.forEach((p) => select(p.id));
    updateCounts();
  }
  $("#personsSearch").addEventListener("input", renderPersons);
  ["#fSexe", "#fStatut", "#fGeneration", "#fLieu", "#fTri"].forEach((sel) => {
    const el = $(sel); if (el) el.addEventListener("change", renderPersons);
  });
  $("#btnResetFilters").addEventListener("click", () => {
    $("#personsSearch").value = ""; $("#fSexe").value = ""; $("#fStatut").value = "";
    $("#fGeneration").value = ""; $("#fLieu").value = ""; $("#fTri").value = "az";
    renderPersons(); toast("Filtres réinitialisés.");
  });
  $("#viewCards").addEventListener("click", () => {
    personsView = "cards";
    $("#viewCards").classList.add("on"); $("#viewList").classList.remove("on");
    renderPersons();
  });
  $("#viewList").addEventListener("click", () => {
    personsView = "list";
    $("#viewList").classList.add("on"); $("#viewCards").classList.remove("on");
    renderPersons();
  });

  /* ── Statistiques ─────────────────────────────────────── */
  function renderStats() {
    const alive = persons.filter(isAlive).length;
    const gens = {}; persons.forEach((p) => { const g = generationOf(p); gens[g] = (gens[g] || 0) + 1; });
    const places = {}; persons.forEach((p) => { if (p.lieuNaissance) places[p.lieuNaissance] = (places[p.lieuNaissance] || 0) + 1; });
    const ages = persons.map(ageOf).filter((a) => a != null);
    $("#statsGrid").innerHTML = [
      [persons.length, "personnes au total"], [alive, "personnes vivantes"], [unions.length, "unions (couples)"],
      [Math.max(0, ...Object.keys(gens).map(Number)) + 1, "générations"], [ages.length ? Math.round(ages.reduce((s, x) => s + x, 0) / ages.length) : "—", "âge moyen (ans)"]
    ].map(([n, l]) => `<div class="stat"><div class="big">${n}</div><div class="lbl">${l}</div></div>`).join("");
    const bar = (obj, fmt) => {
      const max = Math.max(1, ...Object.values(obj));
      return Object.entries(obj).sort((a, b) => b[1] - a[1]).map(([k, v]) =>
        `<div class="bar-row"><span>${fmt ? fmt(k) : esc(k)}</span><div class="bar"><i style="width:${(v / max) * 100}%"></i></div><b>${v}</b></div>`).join("");
    };
    $("#genBars").innerHTML = bar(gens, (k) => `Génération ${+k + 1}`) || "<p style='color:var(--gris)'>—</p>";
    $("#placeBars").innerHTML = bar(places) || "<p style='color:var(--gris)'>—</p>";
    // lignée la plus profonde
    let best = [];
    persons.forEach((p) => {
      if (generationOf(p) + 1 <= best.length) return;
      const chain = []; let cur = p;
      while (cur && chain.length < 60) { // on remonte par le parent dont la lignée est la plus longue
        chain.unshift(cur);
        cur = [byId(cur.pereId), byId(cur.mereId)].filter(Boolean).sort((a, b) => generationOf(b) - generationOf(a))[0] || null;
      }
      best = chain;
    });
    const bestP = best[best.length - 1] || null;
    $("#deepChain").innerHTML = best.length ? `${best.map((p, i) => `<span style="${i === best.length - 1 ? "font-weight:800;color:var(--vert-800)" : ""}">${esc(p.prenom)} ${esc(p.nom)}</span>`).join(" <span style='color:var(--or-fonce)'>→</span> ")}<br><small style="color:var(--gris)">De la racine à ${bestP ? esc(fullName(bestP)) : ""} — ${best.length} générations.</small>` : "—";
  }

  /* ── Modale ajout / modification ──────────────────────── */
  const byName = (a, b) => fullName(a).localeCompare(fullName(b), "fr");
  const personOption = (p) => `<option value="${p.id}">${esc(fullName(p))} (${esc(datesLine(p))})</option>`;
  function fillSelects(excludeId) {
    const opts = (filter) => `<option value="">— Non renseigné —</option>` + persons.filter((p) => p.id !== excludeId && filter(p)).sort(byName).map(personOption).join("");
    $("#fPere").innerHTML = opts((p) => p.sexe === "M");
    $("#fMere").innerHTML = opts((p) => p.sexe === "F");
    const already = new Set(excludeId ? partnersOf(excludeId).map((x) => x.id) : []);
    $("#fPartenaire").innerHTML = `<option value="">— Aucun(e) à ajouter —</option>` + persons.filter((p) => p.id !== excludeId && !already.has(p.id)).sort(byName).map(personOption).join("");
  }
  function openModal(id = null) {
    editingId = id;
    $("#modalTitle").textContent = id ? "Modifier la personne" : "Ajouter une personne";
    fillSelects(id);
    const p = id ? byId(id) : null;
    $("#fPrenom").value = p?.prenom || ""; $("#fNom").value = p?.nom || "";
    $("#mSexe").value = p?.sexe === "M" ? "M" : "F"; $("#fProfession").value = p?.profession || "";
    $("#fNaissance").value = p ? birthFmt(p) : ""; $("#fDeces").value = p ? deathFmt(p) : "";
    $("#fDecede").checked = !!(p && !isAlive(p));
    $("#fLieuN").value = p?.lieuNaissance || ""; $("#fLieuD").value = p?.lieuDeces || "";
    $("#fPere").value = p?.pereId || ""; $("#fMere").value = p?.mereId || "";
    $("#fFiliation").value = FILIATION[p?.filiation] ? p.filiation : "";
    $("#fPartenaire").value = ""; $("#fBio").value = p?.bio || "";
    $("#overlay").classList.add("show");
  }
  $("#btnAddPerson").addEventListener("click", () => openModal());
  $("#btnCancelModal").addEventListener("click", () => $("#overlay").classList.remove("show"));
  $("#overlay").addEventListener("click", (e) => { if (e.target.id === "overlay") e.currentTarget.classList.remove("show"); });
  const DATE_HELP = "Formats acceptés : 14/03/1882, 03/1882, 1882, « vers 1880 », « avant 1900 », « après 1850 ».";

  $("#formPerson").addEventListener("submit", (e) => {
    e.preventDefault();
    const nais = D.parse($("#fNaissance").value), dec = D.parse($("#fDeces").value);
    if (!nais) return toast(`Date de naissance non comprise. ${DATE_HELP}`);
    if (!dec) return toast(`Date de décès non comprise. ${DATE_HELP}`);
    if (nais.v && dec.v && !nais.q && !dec.q && dec.v < nais.v.slice(0, dec.v.length) ) return toast("Le décès ne peut pas précéder la naissance.");
    const data = {
      prenom: $("#fPrenom").value.trim(), nom: $("#fNom").value.trim().toUpperCase(),
      sexe: $("#mSexe").value, profession: $("#fProfession").value.trim(),
      naissance: nais.v, naissanceQ: nais.q, deces: dec.v, decesQ: dec.q,
      decede: !!(dec.v || $("#fDecede").checked || $("#fLieuD").value.trim()),
      lieuNaissance: $("#fLieuN").value.trim(), lieuDeces: $("#fLieuD").value.trim(),
      pereId: $("#fPere").value || null, mereId: $("#fMere").value || null,
      filiation: $("#fFiliation").value, bio: $("#fBio").value.trim()
    };
    if (data.pereId && data.pereId === data.mereId) return toast("Le père et la mère doivent être différents.");
    if (editingId && (data.pereId === editingId || data.mereId === editingId)) return toast("Une personne ne peut pas être son propre parent.");
    if (editingId && [data.pereId, data.mereId].some((pid) => pid && descendsFrom(pid, editingId))) return toast("Impossible : ce parent est un descendant de cette personne.");
    const partId = $("#fPartenaire").value || null;
    let id;
    if (editingId) { Object.assign(byId(editingId), data); id = editingId; }
    else { id = uid(); persons.push({ id, ...data }); }
    // Le conjoint choisi ici s'ajoute aux unions existantes (dates et fin d'union : fiche de la personne).
    if (partId && !unionBetween(id, partId)) unions.push(newUnion(id, partId));
    selectedId = id; saveAll(); $("#overlay").classList.remove("show");
    goToView("arbre"); renderAll(); centerOnSelected();
    toast(editingId ? "Personne mise à jour." : "Personne ajoutée à l'arbre.");
  });

  /* ── Unions : ajout / modification / suppression (depuis la fiche) ── */
  const newUnion = (aId, bId) => ({ id: "u" + Math.random().toString(36).slice(2, 10), aId, bId, date: null, dateQ: "", lieu: "", fin: null, finQ: "", termine: false });
  let unionCtx = null; // { personId, unionId | null }
  function openUnionModal(personId, unionId = null) {
    const p = byId(personId); if (!p) return;
    const u = unionId ? unions.find((x) => x.id === unionId) : null;
    unionCtx = { personId, unionId: u ? u.id : null };
    $("#unionTitle").textContent = u ? "Modifier l'union" : "Ajouter une union";
    $("#unionSub").textContent = `Union de ${fullName(p)}. Une personne peut avoir plusieurs unions (remariage, polygamie).`;
    const current = u ? unionOther(u, personId) : null;
    const taken = new Set(partnersOf(personId).map((x) => x.id));
    $("#unPartner").innerHTML = (current ? "" : `<option value="">— Choisir —</option>`) +
      persons.filter((x) => x.id !== personId && (x === current || !taken.has(x.id))).sort(byName).map(personOption).join("");
    $("#unPartner").value = current ? current.id : "";
    $("#unPartner").disabled = !!current;
    $("#unDate").value = u ? D.format(u.date, u.dateQ) : ""; $("#unLieu").value = u?.lieu || "";
    $("#unFin").value = u ? D.format(u.fin, u.finQ) : ""; $("#unTermine").checked = !!(u && unionEnded(u));
    $("#overlayUnion").classList.add("show");
  }
  $("#btnCancelUnion").addEventListener("click", () => $("#overlayUnion").classList.remove("show"));
  $("#overlayUnion").addEventListener("click", (e) => { if (e.target.id === "overlayUnion") e.currentTarget.classList.remove("show"); });
  $("#formUnion").addEventListener("submit", (e) => {
    e.preventDefault();
    if (!unionCtx) return;
    const date = D.parse($("#unDate").value), fin = D.parse($("#unFin").value);
    if (!date) return toast(`Date de l'union non comprise. ${DATE_HELP}`);
    if (!fin) return toast(`Date de fin non comprise. ${DATE_HELP}`);
    let u = unionCtx.unionId ? unions.find((x) => x.id === unionCtx.unionId) : null;
    if (!u) {
      const partId = $("#unPartner").value;
      if (!partId || !byId(partId)) return toast("Choisissez le conjoint ou la conjointe.");
      if (unionBetween(unionCtx.personId, partId)) return toast("Cette union existe déjà.");
      u = newUnion(unionCtx.personId, partId); unions.push(u);
    }
    Object.assign(u, { date: date.v, dateQ: date.q, lieu: $("#unLieu").value.trim(), fin: fin.v, finQ: fin.q, termine: !fin.v && $("#unTermine").checked });
    saveAll(); $("#overlayUnion").classList.remove("show");
    renderAll(); if (currentView === "liens") renderOrganigramme();
    toast(unionCtx.unionId ? "Union mise à jour." : "Union ajoutée.");
  });

  /* ── Outils : export / import / reset ─────────────────── */
  function download(content, type, name) {
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([content], { type }));
    a.download = name; a.click(); URL.revokeObjectURL(a.href);
  }
  const stamp = () => new Date().toISOString().slice(0, 10);
  $("#btnExport").addEventListener("click", () => {
    download(JSON.stringify({ persons, unions, photos, exportedAt: new Date().toISOString(), app: "Mufuma v1" }, null, 2), "application/json", `arbre-genealogique-${stamp()}.json`);
    toast("Arbre exporté en JSON.");
  });
  $("#btnExportGed").addEventListener("click", () => {
    if (!persons.length) return toast("L'arbre est vide : rien à exporter.");
    download(GED.exportGedcom(persons, unions), "text/plain;charset=utf-8", `arbre-genealogique-${stamp()}.ged`);
    toast("Arbre exporté en GEDCOM (sans les photos).");
  });
  /* Import (JSON ou GEDCOM) : on ne garde que des champs connus et valides (identifiants sûrs, dates partielles valides,
     parents et conjoints existants, images en data:image). Les fichiers sans photos gardent la galerie actuelle. */
  function sanitizeImport(j) {
    const rawP = Array.isArray(j) ? j : j?.persons;
    if (!Array.isArray(rawP)) throw new Error("format");
    const str = (v, n) => (v == null ? "" : String(v)).slice(0, n);
    const okId = (v) => typeof v === "string" && /^[A-Za-z0-9_-]{1,40}$/.test(v);
    const okDate = (v) => (typeof v === "string" && D.isValid(v) ? v : null);
    const okQual = (v, q) => (v && D.isQual(q) ? q : "");
    const rand = () => Math.random().toString(36).slice(2, 11);
    const ids = new Set(), ps = [];
    rawP.forEach((p) => {
      if (!p || typeof p !== "object" || !okId(p.id) || ids.has(p.id)) return;
      ids.add(p.id);
      const naissance = okDate(p.naissance), deces = okDate(p.deces);
      ps.push({
        id: p.id, prenom: str(p.prenom, 80), nom: str(p.nom, 80), sexe: p.sexe === "M" ? "M" : "F",
        naissance, naissanceQ: okQual(naissance, p.naissanceQ), deces, decesQ: okQual(deces, p.decesQ), decede: !!(deces || p.decede === true),
        lieuNaissance: str(p.lieuNaissance, 120), lieuDeces: str(p.lieuDeces, 120),
        profession: str(p.profession, 120), bio: str(p.bio, 2000), pereId: p.pereId, mereId: p.mereId,
        filiation: FILIATION[p.filiation] ? p.filiation : ""
      });
    });
    if (!ps.length) throw new Error("format");
    ps.forEach((p) => ["pereId", "mereId"].forEach((k) => { if (!ids.has(p[k]) || p[k] === p.id) p[k] = null; }));
    const pairs = new Set(), us = [];
    (Array.isArray(j?.unions) ? j.unions : []).forEach((u) => {
      if (!u || !ids.has(u.aId) || !ids.has(u.bId) || u.aId === u.bId) return;
      const key = [u.aId, u.bId].sort().join("|");
      if (pairs.has(key)) return; // une seule union par couple
      pairs.add(key);
      const date = okDate(u.date), fin = okDate(u.fin);
      us.push({ id: okId(u.id) ? u.id : "u" + rand(), aId: u.aId, bId: u.bId, date, dateQ: okQual(date, u.dateQ), lieu: str(u.lieu, 120), fin, finQ: okQual(fin, u.finQ), termine: !fin && u.termine === true });
    });
    let ph = null;
    if (Array.isArray(j?.photos)) {
      ph = j.photos
        .filter((x) => x && typeof x.data === "string" && /^data:image\/(jpeg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(x.data))
        .map((x) => ({
          id: "ph" + rand(), data: x.data, caption: str(x.caption, 200), personId: ids.has(x.personId) ? x.personId : null,
          date: typeof x.date === "string" && !isNaN(Date.parse(x.date)) ? new Date(x.date).toISOString() : new Date().toISOString()
        }));
    }
    return { ps, us, ph };
  }
  function applyImport(raw, label) {
    const { ps, us, ph } = sanitizeImport(raw);
    persons = ps; unions = us; selectedId = persons[0]?.id ?? null;
    saveAll();
    if (ph) {
      const owner = session; photos = ph;
      photoStore.clear(owner).then(() => photoStore.putMany(ph, owner)).catch(photoFail);
      $("#countPhotos").textContent = photos.length;
    }
    renderAll();
    toast(`${label} importé : ${persons.length} personne${persons.length > 1 ? "s" : ""}, ${unions.length} union${unions.length > 1 ? "s" : ""}${ph ? `, ${ph.length} photo${ph.length > 1 ? "s" : ""}` : ""}.`);
  }
  function bindImport(sel, read, label) {
    $(sel).addEventListener("change", (e) => {
      const f = e.target.files[0]; if (!f) return;
      f.text().then((txt) => {
        try {
          if (persons.length && !confirm(`Importer « ${f.name} » ? L'arbre actuel de ce compte sera remplacé.`)) return;
          applyImport(read(txt), label);
        } catch { toast("Fichier invalide : import annulé."); }
      }).finally(() => { e.target.value = ""; });
    });
  }
  bindImport("#fileImport", (txt) => JSON.parse(txt), "Arbre");
  bindImport("#fileImportGed", (txt) => GED.importGedcom(txt), "GEDCOM");
  $("#btnSeed").addEventListener("click", () => {
    if (!confirm("Recharger les données de démonstration ? Vos modifications seront remplacées.")) return;
    persons = JSON.parse(JSON.stringify(window.DEMO_PERSONS));
    unions = JSON.parse(JSON.stringify(window.DEMO_UNIONS));
    selectedId = "p12"; saveAll(); renderAll(); toast("Données de démo rechargées (28 personnes).");
  });
  $("#btnWipe").addEventListener("click", () => {
    if (!confirm("Tout effacer ? Cette action est irréversible (pensez à exporter d'abord).")) return;
    persons = []; unions = []; selectedId = null; saveAll(); renderAll(); toast("Arbre effacé. Ajoutez vos premières personnes !");
  });

  function renderAll() { renderTree(); renderPersons(); }

  // capture globale pour le debug console
  window.__RH__ = { get persons() { return persons; }, get unions() { return unions; } };
})();
