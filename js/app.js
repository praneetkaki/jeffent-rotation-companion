/* app.js, view logic for the ENT Companion.
 * Reads window.JEFFENT.tracks + window.JEFFENT.modules and renders the
 * topic-browser UI: a subspecialty-tile Home, a track module list (when a
 * track has more than one module), a tabbed module view
 * (Anatomy / Clinical / Cases / Cards), a cross-module "All Due Cards" study
 * screen, and a functional topbar search. Pure DOM; no framework.
 * Content is trusted local data (innerHTML is fine here).
 */
(function () {
  "use strict";

  var TRACKS = window.JEFFENT.tracks || [];
  var TABS = ["anatomy", "clinical", "cases", "cards"];
  var TAB_LABELS = { anatomy: "Anatomy", clinical: "Clinical", cases: "Cases", cards: "Cards" };
  var SCREENS = ["welcome", "home", "track", "module", "study", "pimp", "roadmap", "about", "tools", "library", "weak"];

  /* Active Recall Mode: trial run on Facial Plastics & Trauma only (see
   * initActiveRecall()/applyActiveRecallMask() below) before considering a
   * wider rollout. Drug list is curated from what actually appears in
   * content/facial-plastics.js rather than a generic dictionary. */
  var PROCEDURES_MODULE_ID = "procedures-2min";
  var ACTIVE_RECALL_ENABLED = false; /* paused per user feedback 9/17 -- flip true to resume the trial */
  var ACTIVE_RECALL_MODULE_ID = "facial-plastics-trauma";
  var ACTIVE_RECALL_DRUGS = [
    "Amoxicillin-clavulanate", "Augmentin", "Cefazolin", "doxycycline", "metronidazole",
    "clindamycin", "penicillin", "fluoroquinolone", "azithromycin", "ceftriaxone"
  ];

  var state = { screen: "home", trackId: null, moduleId: null, tab: "anatomy", session: null, anatomyTopic: null, caseSession: null, activeRecall: false };

  /* ---------- helpers ---------- */
  function el(id) { return document.getElementById(id); }
  function h(html) { var d = document.createElement("div"); d.innerHTML = html.trim(); return d.firstChild; }
  function esc(s) { return String(s).replace(/[&<>]/g, function (c) { return { "&":"&amp;","<":"&lt;",">":"&gt;" }[c]; }); }
  function on(node, evt, fn) { node.addEventListener(evt, fn); return node; }
  /* A styled dropdown that replaces the browser's native <select> (whose
   * open list is drawn by the OS, not the page -- it can't be themed and
   * looks jarring next to the app's own surfaces). Same role/keyboard
   * behavior as a listbox: click or Enter/Space opens it, arrow keys move
   * through options, Enter/Space picks one, Escape or an outside click
   * closes it. `opts`: { value, options:[{value,label}], ariaLabel,
   * className, onChange(value) }. Returns the wrapper node with
   * .getValue()/.setValue(v) for callers that need to read/drive it
   * imperatively (mirrors el(id).value on a real <select>). */
  function buildCustomSelect(opts) {
    var current = opts.value;
    var wrap = document.createElement("div");
    wrap.className = "csel" + (opts.className ? " " + opts.className : "");
    var btn = document.createElement("button");
    btn.type = "button"; btn.className = "csel-trigger mono";
    btn.setAttribute("aria-haspopup", "listbox");
    btn.setAttribute("aria-expanded", "false");
    if (opts.ariaLabel) btn.setAttribute("aria-label", opts.ariaLabel);
    var labelSpan = document.createElement("span");
    labelSpan.className = "csel-value";
    btn.appendChild(labelSpan);
    btn.appendChild(h('<span class="csel-chev" aria-hidden="true">&#9662;</span>'));
    var list = document.createElement("ul");
    list.className = "csel-list"; list.setAttribute("role", "listbox"); list.hidden = true;
    if (opts.ariaLabel) list.setAttribute("aria-label", opts.ariaLabel);

    function findOpt(v) {
      var found = null;
      opts.options.forEach(function (o) { if (String(o.value) === String(v)) found = o; });
      return found;
    }
    function renderLabel() {
      var o = findOpt(current);
      labelSpan.textContent = o ? o.label : "";
    }
    function renderOptions() {
      list.innerHTML = "";
      opts.options.forEach(function (o) {
        var isActive = String(o.value) === String(current);
        var li = document.createElement("li");
        li.className = "csel-opt" + (isActive ? " active" : "");
        li.setAttribute("role", "option");
        li.setAttribute("aria-selected", isActive ? "true" : "false");
        li.tabIndex = -1;
        li.textContent = o.label;
        li.addEventListener("click", function () { select(o.value); close(); btn.focus(); });
        list.appendChild(li);
      });
    }
    function select(v) {
      if (String(v) === String(current)) return;
      current = v;
      renderLabel(); renderOptions();
      if (opts.onChange) opts.onChange(v);
    }
    function open() {
      renderOptions();
      list.hidden = false; btn.setAttribute("aria-expanded", "true"); wrap.classList.add("open");
      var activeLi = list.querySelector(".active") || list.querySelector(".csel-opt");
      if (activeLi) activeLi.focus();
    }
    function close() {
      list.hidden = true; btn.setAttribute("aria-expanded", "false"); wrap.classList.remove("open");
    }
    on(btn, "click", function (e) { e.stopPropagation(); if (list.hidden) open(); else close(); });
    on(list, "keydown", function (e) {
      var items = Array.prototype.slice.call(list.querySelectorAll(".csel-opt"));
      var idx = items.indexOf(document.activeElement);
      if (e.key === "ArrowDown") { e.preventDefault(); (items[idx + 1] || items[0]).focus(); }
      else if (e.key === "ArrowUp") { e.preventDefault(); (items[idx - 1] || items[items.length - 1]).focus(); }
      else if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        var it = document.activeElement, i = items.indexOf(it);
        if (i > -1) { select(opts.options[i].value); close(); btn.focus(); }
      } else if (e.key === "Escape") { close(); btn.focus(); }
    });
    document.addEventListener("click", function (e) { if (!wrap.contains(e.target)) close(); });
    renderLabel(); renderOptions();
    wrap.appendChild(btn);
    wrap.appendChild(list);
    wrap.getValue = function () { return current; };
    wrap.setValue = function (v) { current = v; renderLabel(); renderOptions(); };
    return wrap;
  }
  if (window.JEFFENT_TOOLS) window.JEFFENT_TOOLS.makeSelect = buildCustomSelect;
  function stripHtml(html) { var d = document.createElement("div"); d.innerHTML = String(html || "").replace(/<\/(p|li|h[1-6]|div|tr|td|th|figcaption|figure|ul|ol|table)>|<br\s*\/?>/gi, "$& "); return (d.textContent || "").trim(); }
  /* Wraps every case-insensitive occurrence of `q` in `text` with a highlight
   * mark, escaping everything else. Used to show the searched phrase inside
   * the search-results dropdown. Falls back to plain escaped text if `q` is
   * empty or not found. */
  function highlightText(text, q) {
    var t = String(text || "");
    if (!q) return esc(t);
    var terms = String(q).toLowerCase().split(/\s+/).filter(function (x) { return x; });
    if (!terms.length) return esc(t);
    var out = "";
    var re = /[A-Za-z0-9]+/g;
    var last = 0;
    var m;
    while ((m = re.exec(t)) !== null) {
      var word = m[0];
      var wlower = word.toLowerCase();
      var best = 0;
      terms.forEach(function (term) {
        if (wlower.indexOf(term) === 0 && term.length > best) best = term.length;
      });
      out += esc(t.slice(last, m.index));
      if (best > 0) {
        out += '<mark class="search-hl">' + esc(word.slice(0, best)) + '</mark>' + esc(word.slice(best));
      } else {
        out += esc(word);
      }
      last = m.index + word.length;
    }
    out += esc(t.slice(last));
    return out;
  }

  function modulesFor(trackId) {
    return window.JEFFENT.modules
      .filter(function (m) { return m.track === trackId; })
      .sort(function (a, b) { return (a.order || 0) - (b.order || 0); });
  }
  function isReviewed(mod) { return !/draft/i.test(mod.status || ""); }
  function trackById(id) {
    for (var i = 0; i < TRACKS.length; i++) { if (TRACKS[i].id === id) return TRACKS[i]; }
    return null;
  }
  /* The JeffENT brand mark: a line-art ear with two sound arcs, drawn as a
   * real vector path (not a raster crop) so it stays crisp at any size.
   * Same paths as the static topbar copy in index.html; `gradId` just needs
   * to be unique per instance on the page so the <linearGradient>s don't
   * collide. */
  function jeffentMarkSvg(gradId, size) {
    return '<svg viewBox="0 0 120 120" width="' + size + '" height="' + size + '" fill="none">' +
      '<defs><linearGradient id="' + gradId + '" x1="0" y1="1" x2="1" y2="0">' +
        '<stop offset="0" style="stop-color:var(--accent)"/><stop offset="1" style="stop-color:var(--primary)"/>' +
      '</linearGradient></defs>' +
      '<path d="M46 96c-8-8-14-18-14-34 0-22 14-38 32-38s30 14 30 32c0 14-8 20-14 26-5 5-4 12-12 12-6 0-8-4-8-8M52 62c0-9 6-16 13-16s12 6 12 13c0 8-6 10-9 14" stroke="url(#' + gradId + ')" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<path d="M16 50c-4 8-4 16 0 24M8 42c-8 12-8 28 0 40" stroke="currentColor" style="color:var(--accent)" stroke-width="3.5" stroke-linecap="round" opacity=".7"/>' +
    '</svg>';
  }

  /* Small per-track line icon, wrapped in the same stroke/viewBox convention
   * as the header brand mark. track.icon is trusted local inner-SVG markup
   * (see content/tracks.js), no wrapping <svg> tag stored there. */
  function trackSymbol(track, size) {
    if (!track) return "";
    var s = size || 20;
    if (track.icon) {
      return '<svg class="track-symbol" width="' + s + '" height="' + s + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + track.icon + '</svg>';
    }
    return "";
  }
  function trackBadge(track, extraClass, size) {
    if (!track) return "";
    return '<span class="track-badge' + (extraClass ? " " + extraClass : "") + '">' + trackSymbol(track, size) + '</span>';
  }

  /* A module's "content count" for tile/roadmap meta lines: normally flashcard
   * count, but a reference-only module (e.g. Key Abbreviations, no cards of
   * its own, just lookup tables) has zero cards -- showing "0 cards" there
   * reads as broken/empty content rather than what it actually is. Falls
   * back to counting reference/table rows so it still shows a real number. */
  function contentCountLabel(mods, cardCount) {
    if (cardCount > 0) return cardCount + " card" + (cardCount === 1 ? "" : "s");
    var refCount = 0;
    mods.forEach(function (m) {
      ((m.clinical && m.clinical.blocks) || []).forEach(function (b) {
        if (b.table && b.table.rows) refCount += b.table.rows.length;
      });
      refCount += (m.reference || []).length;
    });
    if (refCount > 0) return refCount + " reference " + (refCount === 1 ? "entry" : "entries");
    return cardCount + " cards";
  }

  function aggregateStats(mods) {
    var total = 0, due = 0, mastered = 0, seen = 0;
    mods.forEach(function (m) {
      var s = window.SRS.stats(m.id, m.cards || []);
      total += s.total; due += s.due; mastered += s.mastered; seen += s.seen;
    });
    return { total: total, due: due, mastered: mastered, seen: seen };
  }

  /* ---------- theme ---------- */
  function toggleTheme() {
    var cur = document.documentElement.getAttribute("data-theme");
    var next = cur === "dark" ? "light" : cur === "light" ? "dark"
      : (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "light" : "dark");
    var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!reduceMotion) {
      document.documentElement.classList.add("theme-crossfade");
      setTimeout(function () { document.documentElement.classList.remove("theme-crossfade"); }, 320);
    }
    document.documentElement.setAttribute("data-theme", next);
    try { localStorage.setItem("jeffent.theme", next); } catch (e) {}
  }
  /* Color themes. The default is violet. Forest lives in :root; the rest are
     :root[data-palette="..."] blocks at the end of styles.css. */
  var PALETTES = [
    { id: "violet", name: "White and violet", sw: ["#f5f5f9", "#17171c", "#6a4cf5"], meta: "#17171c" },
    { id: "forest", name: "Forest and paper", sw: ["#f6f4ec", "#0f3e17", "#3f7d5a"], meta: "#0f3e17" },
    { id: "navy", name: "Hospital navy", sw: ["#f3f5f8", "#12335c", "#2a9d8f"], meta: "#12335c" },
    { id: "teal-sand", name: "Teal and sand", sw: ["#f6f2e9", "#0d4a52", "#d98b3a"], meta: "#0d4a52" },
    { id: "oxblood", name: "Oxblood and bone", sw: ["#f7f2ec", "#5e1f2b", "#4f9a86"], meta: "#5e1f2b" },
    { id: "graphite", name: "Graphite and sage", sw: ["#f3f4f1", "#232a27", "#6f9e75"], meta: "#232a27" },
    { id: "ink-coral", name: "Ink blue and coral", sw: ["#f6f5f2", "#1c2a4a", "#e0603c"], meta: "#1c2a4a" },
    { id: "mint", name: "Scrub mint", sw: ["#eef6f5", "#0a5a5f", "#2f9a8c"], meta: "#0a5a5f" }
  ];
  function getPalette() {
    var id; try { id = localStorage.getItem("jeffent.palette"); } catch (e) {}
    return PALETTES.some(function (p) { return p.id === id; }) ? id : "violet";
  }
  function applyPalette(id) {
    var root = document.documentElement;
    if (id === "forest") root.removeAttribute("data-palette"); else root.setAttribute("data-palette", id);
    var pal = PALETTES.filter(function (p) { return p.id === id; })[0];
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta && pal) meta.setAttribute("content", pal.meta);
    try { localStorage.setItem("jeffent.palette", id); } catch (e) {}
  }
  function buildPaletteGrid() {
    var cur = getPalette();
    var grid = h('<div class="palette-grid" role="radiogroup" aria-label="Color theme"></div>');
    PALETTES.forEach(function (p) {
      var b = h('<button type="button" class="palette-opt" role="radio" aria-label="' + esc(p.name) + '" title="' + esc(p.name) + '" aria-checked="' + (p.id === cur) + '"><span class="palette-sw">' +
        p.sw.map(function (c) { return '<i style="background:' + c + '"></i>'; }).join("") + '</span></button>');
      b.addEventListener("click", function () {
        applyPalette(p.id);
        grid.querySelectorAll(".palette-opt").forEach(function (o) { o.setAttribute("aria-checked", o === b ? "true" : "false"); });
      });
      grid.appendChild(b);
    });
    return grid;
  }
  function initTheme() {
    var saved;
    try { saved = localStorage.getItem("jeffent.theme"); } catch (e) {}
    /* New visitors always start in light mode; only an explicit toggle saves dark. */
    document.documentElement.setAttribute("data-theme", saved === "dark" ? "dark" : "light");
    applyPalette(getPalette());
    el("themeToggle").addEventListener("click", toggleTheme);
  }

  /* ---------- last-tab memory ---------- */
  function loadLastTab(moduleId) {
    try { return localStorage.getItem("jeffent.tab." + moduleId); } catch (e) { return null; }
  }
  function saveLastTab(moduleId, tab) {
    try { localStorage.setItem("jeffent.tab." + moduleId, tab); } catch (e) {}
  }

  /* ---------- "Jump back in": the last few places the student read ---------- */
  var RECENT_KEY = "jeffent.lastRead";
  function loadRecents() {
    try { var r = JSON.parse(localStorage.getItem(RECENT_KEY) || "[]"); return Array.isArray(r) ? r : []; } catch (e) { return []; }
  }
  function recordRecent(moduleId, tab, topic, title) {
    var list = loadRecents().filter(function (r) { return r && r.m !== moduleId; });
    list.unshift({ m: moduleId, t: tab || "anatomy", k: topic ? topic.kind : null, i: topic ? topic.index : null, n: title || null, ts: Date.now() });
    try { localStorage.setItem(RECENT_KEY, JSON.stringify(list.slice(0, 5))); } catch (e) {}
  }
  function jumpToRecent(r) {
    var mod = window.JEFFENT.get(r.m);
    if (!mod) return;
    pushNav();
    state.screen = "module"; state.moduleId = r.m; state.session = null; state.caseSession = null;
    state.tab = r.t || "anatomy"; if (TABS.indexOf(state.tab) === -1) state.tab = "anatomy";
    state.anatomyTopic = r.k ? { kind: r.k, index: r.i } : null;
    if (state.tab === "cases" && r.c != null) state.caseSession = freshCaseSession(r.c);
    renderModule(r.m);
    showScreen("module");
    if (r.y) setTimeout(function () { window.scrollTo(0, r.y); }, 120);
  }
  /* Remember where on the page the student stopped, per module. */
  (function () {
    var timer = null;
    window.addEventListener("scroll", function () {
      if (state.screen !== "module" || !state.moduleId) return;
      clearTimeout(timer);
      timer = setTimeout(function () {
        var list = loadRecents();
        if (!list.length || list[0].m !== state.moduleId) return;
        list[0].y = Math.round(window.scrollY || 0);
        list[0].c = state.tab === "cases" && state.caseSession ? state.caseSession.index : null;
        try { localStorage.setItem(RECENT_KEY, JSON.stringify(list)); } catch (e) {}
      }, 350);
    }, { passive: true });
  })();
  function buildJumpRow() {
    var recents = loadRecents().filter(function (r) { return window.JEFFENT.get(r.m); }).slice(0, 2);
    var starter = !recents.length;
    if (starter) {
      var f = window.JEFFENT.get("ent-exam");
      if (!f) return null;
      recents = [{ m: f.id, t: "anatomy", k: null, i: null, n: null }];
    }
    var tabNames = { anatomy: "Anatomy", clinical: "Clinical", cases: "Cases", cards: "Cards" };
    var row = h('<section class="jump-row" aria-label="' + (starter ? "Start here" : "Jump back in") + '"><div class="eyebrow">' + (starter ? "Start here" : "Jump back in") + '</div><div class="jump-chips"></div></section>');
    var chips = row.querySelector(".jump-chips");
    recents.forEach(function (r) {
      var mod = window.JEFFENT.get(r.m);
      var tr = trackById(mod.track);
      var sub = esc(mod.title) + (r.n ? " &middot; " + esc(tabNames[r.t] || "Anatomy") : "");
      var b = h('<button type="button" class="jump-chip"' + (tr && tr.color ? ' style="--track-color:' + tr.color + '"' : "") + '>' +
        '<span class="jump-main">' + esc(r.n || mod.title) + '</span>' +
        '<span class="jump-sub">' + (r.n ? sub : esc(tabNames[r.t] || "Anatomy")) + '</span>' +
        '<span class="jump-arrow" aria-hidden="true">&rarr;</span></button>');
      b.addEventListener("click", function () { jumpToRecent(r); });
      chips.appendChild(b);
    });
    var tools = h('<button type="button" class="jump-chip"><span class="jump-main">Tools</span><span class="jump-sub">Audiogram, scores, staging</span><span class="jump-arrow" aria-hidden="true">&rarr;</span></button>');
    tools.addEventListener("click", function () { goTools(); });
    if (chips.children.length < 2) chips.appendChild(tools);
    return row;
  }

  /* ---------- Active Recall Mode memory ---------- */
  function loadActiveRecall() {
    try { return localStorage.getItem("jeffent.activeRecall") === "1"; } catch (e) { return false; }
  }
  function saveActiveRecall(on) {
    try { localStorage.setItem("jeffent.activeRecall", on ? "1" : "0"); } catch (e) {}
  }

  /* ---------- personal card edits + notes (this browser only) ----------
   * Cards are shared curriculum content (content/*.js, faculty-reviewed --
   * see CLAUDE.md), so a learner's own edits and notes are never written
   * back into that data. They live as a patch layered on top, keyed by
   * "<moduleId>::<cardId>", and every place a card is displayed reads the
   * effective front/back/note through the helpers below instead of the
   * raw card fields. Clearing an override just removes the patch --
   * the original content/*.js content is always still there underneath. */
  function getCardOverrides() {
    try { return JSON.parse(localStorage.getItem("jeffent.cardOverrides") || "{}"); } catch (e) { return {}; }
  }
  function cardOverrideKey(moduleId, cardId) { return moduleId + "::" + cardId; }
  function getCardOverride(moduleId, cardId) {
    return getCardOverrides()[cardOverrideKey(moduleId, cardId)] || null;
  }
  function saveCardOverride(moduleId, cardId, patch) {
    var all = getCardOverrides();
    var key = cardOverrideKey(moduleId, cardId);
    var merged = {}; var existing = all[key] || {};
    for (var k in existing) merged[k] = existing[k];
    for (var k2 in patch) merged[k2] = patch[k2];
    all[key] = merged;
    try { localStorage.setItem("jeffent.cardOverrides", JSON.stringify(all)); } catch (e) {}
  }
  function clearCardEditOverride(moduleId, cardId) {
    var all = getCardOverrides();
    var key = cardOverrideKey(moduleId, cardId);
    if (!all[key]) return;
    delete all[key].front; delete all[key].back;
    if (!all[key].note) delete all[key];
    try { localStorage.setItem("jeffent.cardOverrides", JSON.stringify(all)); } catch (e) {}
  }
  function cardOwnerId(card, fallbackModId) { return card._owner || fallbackModId; }
  function effectiveFront(moduleId, card) {
    var ov = getCardOverride(moduleId, card.id);
    return (ov && ov.front != null) ? ov.front : card.front;
  }
  function effectiveBack(moduleId, card) {
    var ov = getCardOverride(moduleId, card.id);
    return (ov && ov.back != null) ? ov.back : card.back;
  }
  /* Cloze cards: the front has blanks and the back repeats the sentence with the
     answers marked. On reveal, put the answers into the front itself and show only
     the extra text underneath. Returns null for cards that do not follow the pattern. */
  function splitCloze(front, back) {
    var BLANK = '[...]</span>';
    var n = (String(front).match(/class="cloze-blank"/g) || []).length;
    if (!n || String(back).indexOf("cloze-answer") === -1) return null;
    var marks = [], re = /<mark class="cloze-answer">([\s\S]*?)<\/mark>/g, m;
    while ((m = re.exec(back)) && marks.length < n) marks.push({ html: m[1], end: re.lastIndex });
    if (marks.length !== n) return null;
    var i = 0;
    var filled = String(front).replace(/<span class="cloze-blank">\[\.\.\.\]<\/span>/g, function () {
      return '<mark class="cloze-answer">' + marks[i++].html + '</mark>';
    });
    if (i !== n) return null;
    var tail = front.slice(front.lastIndexOf(BLANK) + BLANK.length).trim();
    var after = back.slice(marks[n - 1].end);
    var extras = null;
    function words(h) { return String(h).replace(/<[^>]+>/g, " ").toLowerCase().replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter(Boolean); }
    var sm = /^[^<]*?[.?!](?=\s|<|$)/.exec(after);
    if (tail) {
      var at = after.trim();
      if (at.indexOf(tail) === 0) extras = at.slice(tail.length);
      else if (sm) {
        /* The back reworded the sentence. If it is still mostly the same words, treat it as the echo. */
        var tw = words(tail), bw = words(sm[0]), hit = 0;
        tw.forEach(function (w) { if (bw.indexOf(w) !== -1) hit++; });
        if (tw.length && hit / tw.length >= 0.6) extras = after.slice(sm[0].length);
      }
    } else if (sm) {
      extras = after.slice(sm[0].length);
    }
    if (extras === null) {
      /* Different wording: keep everything the back says, minus the opening words the front already shows. */
      var pre = String(front).slice(0, front.indexOf('<span class="cloze-blank">'));
      extras = back.indexOf(pre) === 0 ? back.slice(pre.length) : back;
    }
    extras = extras.replace(/^(\s|<br\s*\/?>)+/, "").trim();
    return { front: filled, extras: extras };
  }
  function cardFaces(ownerId, card, revealed) {
    var f = effectiveFront(ownerId, card), b = effectiveBack(ownerId, card);
    var sp = splitCloze(f, b);
    if (!sp) return { front: f, back: b, hasBack: true };
    return { front: revealed ? sp.front : f, back: sp.extras, hasBack: !!sp.extras };
  }
  function cardNote(moduleId, card) {
    var ov = getCardOverride(moduleId, card.id);
    return (ov && ov.note) || "";
  }
  function cardIsEdited(moduleId, card) {
    var ov = getCardOverride(moduleId, card.id);
    return !!(ov && (ov.front != null || ov.back != null));
  }

  /* ---------- navigation ---------- */
  function showScreen(id) {
    var incoming = el("screen-" + id);
    if (incoming) incoming.style.setProperty("--sx", (navDir < 0 ? -12 : 12) + "px");
    navDir = 1;
    SCREENS.forEach(function (s) { el("screen-" + s).hidden = (s !== id); });
    document.body.classList.toggle("on-home", id === "home");
    document.body.classList.toggle("on-welcome", id === "welcome");
    if (id !== "module") document.documentElement.style.removeProperty("--current-track-color");
    if (id !== "pimp") { var pimpScreen = el("screen-pimp"); if (pimpScreen) pimpScreen.classList.remove("pq-theater"); }
    window.scrollTo(0, 0);
    if (typeof refreshSideNav === "function") refreshSideNav();
    if (typeof measureTopbarHeightVar === "function") measureTopbarHeightVar();
    updateHash();
  }

  /* ---------- back/forward history ----------
   * A lightweight in-app breadcrumb stack (not the browser's own history),
   * so a "back" control can retrace where the learner actually came from
   * across every top-level screen. Each go*() records a snapshot of the
   * screen it's LEAVING before it navigates away; goBack() pops the most
   * recent one and replays it. navSuppress guards goBack()'s own replay so
   * stepping back doesn't also push a new forward-facing entry. */
  var navStack = [];
  var navSuppress = false;
  function navSnapshot() {
    if (state.screen === "home") return { fn: "home" };
    if (state.screen === "track" && state.trackId) return { fn: "track", id: state.trackId };
    if (state.screen === "module" && state.moduleId) return { fn: "module", id: state.moduleId };
    if (state.screen === "study") return { fn: "study" };
    if (state.screen === "pimp") return { fn: "pimp" };
    if (state.screen === "roadmap") return { fn: "roadmap" };
    if (state.screen === "library") return { fn: "library" };
    if (state.screen === "about") return { fn: "about" };
    if (state.screen === "tools") return { fn: "tools", id: state.toolId || null };
    if (state.screen === "weak") return { fn: "weak" };
    return null;
  }
  var navDir = 1; /* 1 = forward, -1 = back; read by showScreen for the slide direction */
  function pushNav() {
    if (navSuppress) return;
    navDir = 1;
    var snap = navSnapshot();
    if (snap) navStack.push(snap);
    updateBackButton();
  }
  function updateBackButton() {
    var b = el("navBack");
    if (b) b.disabled = navStack.length === 0;
  }
  function goBack() {
    if (!navStack.length) return;
    navDir = -1;
    var prev = navStack.pop();
    navSuppress = true;
    if (prev.fn === "home") goHome();
    else if (prev.fn === "track") goTrack(prev.id);
    else if (prev.fn === "module") goModule(prev.id);
    else if (prev.fn === "study") goStudyAll();
    else if (prev.fn === "pimp") goPimp();
    else if (prev.fn === "roadmap") goRoadmap();
    else if (prev.fn === "library") goCardLibrary();
    else if (prev.fn === "about") goAbout();
    else if (prev.fn === "tools") goTools(prev.id);
    else if (prev.fn === "weak") goWeakSpots();
    navSuppress = false;
    updateBackButton();
  }

  /* A plain cover screen shown once at boot, before the dashboard --
   * separates "opening the app" from "here is today's queue" instead of
   * landing straight on the bento grid. Not part of the back-stack: it's
   * an entry gate, not a screen a learner ever navigates back to. */
  /* ---------- URL hash routing ----------
   * Every screen has its own link (e.g. #/m/ent-exam/anatomy/note/0), so a
   * refresh, a bookmark, or a shared link lands on the same page, and the
   * browser's back and forward buttons move between pages. */
  var routing = false;
  var lastHash = "";
  var HASH_SCREENS = { study: "study", pimp: "faq", roadmap: "roadmap", library: "library", about: "about", tools: "tools", weak: "weak" };
  function hashForState() {
    var sc = state.screen;
    if (sc === "home") return "#/";
    if (sc === "track" && state.trackId) return "#/track/" + encodeURIComponent(state.trackId);
    if (sc === "module" && state.moduleId) {
      var h = "#/m/" + encodeURIComponent(state.moduleId) + "/" + encodeURIComponent(state.tab || "anatomy");
      if (state.anatomyTopic && state.tab === "anatomy") h += "/" + state.anatomyTopic.kind + "/" + state.anatomyTopic.index;
      return h;
    }
    if (sc === "tools") return "#/tools" + (state.toolId ? "/" + encodeURIComponent(state.toolId) : "");
    if (HASH_SCREENS[sc]) return "#/" + HASH_SCREENS[sc];
    return null;
  }
  function updateHash() {
    if (routing) return;
    var h = hashForState();
    if (h === null) return;
    var cur = location.hash || "";
    if (cur === h || (h === "#/" && (cur === "" || cur === "#"))) return;
    lastHash = h;
    location.hash = h;
  }
  function routeFromHash(hashStr) {
    var raw = (hashStr === undefined ? location.hash : hashStr) || "";
    var p = raw.replace(/^#\/?/, "").split("/").map(function (x) { try { return decodeURIComponent(x); } catch (e) { return x; } });
    var a = p[0];
    routing = true;
    try {
      if (a === "m" && window.JEFFENT.get(p[1])) {
        var kind = (p[3] === "note" || p[3] === "diagram") ? p[3] : null;
        jumpToRecent({ m: p[1], t: p[2] || "anatomy", k: kind, i: kind ? (parseInt(p[4], 10) || 0) : null });
      } else if (a === "track" && trackById(p[1])) goTrack(p[1]);
      else if (a === "study") goStudyAll();
      else if (a === "faq") goPimp();
      else if (a === "roadmap") goRoadmap();
      else if (a === "library") goCardLibrary();
      else if (a === "about") goAbout();
      else if (a === "tools") goTools(p[1]);
      else if (a === "weak") goWeakSpots();
      else goHome();
    } finally { routing = false; }
    lastHash = "";
    updateHash();
  }
  window.addEventListener("hashchange", function () {
    if (location.hash === lastHash) { lastHash = ""; return; }
    routeFromHash();
  });

  function goWelcome() {
    state.screen = "welcome"; state.session = null;
    renderWelcome();
    showScreen("welcome");
  }

  function renderWelcome() {
    var root = el("screen-welcome");
    root.innerHTML = "";
    var stage = h(
      '<div class="welcome-stage">' +
        '<button type="button" class="welcome-card" aria-label="Enter ENT Companion">' +
          '<span class="welcome-mark-wrap">' +
            '<span class="welcome-ring" aria-hidden="true"></span>' +
            '<span class="welcome-mark-plate">' +
              '<span class="welcome-mark">' + jeffentMarkSvg("jeffentMarkWelcome", 148) + '</span>' +
            '</span>' +
          '</span>' +
          '<span class="welcome-wordmark">ENT Companion</span>' +
          '<span class="welcome-cta" aria-hidden="true">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="#05060f" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="m13 6 6 6-6 6"/></svg>' +
          '</span>' +
        '</button>' +
      '</div>'
    );
    stage.querySelector(".welcome-card").addEventListener("click", goHome);
    root.appendChild(stage);
  }

  function goHome() {
    pushNav();
    state.screen = "home"; state.session = null;
    renderHome();
    showScreen("home");
    initFirstRunTour();
  }

  function goTrack(trackId) {
    var mods = modulesFor(trackId);
    if (mods.length === 0) return;
    if (mods.length === 1) { goModule(mods[0].id); return; }
    pushNav();
    state.screen = "track"; state.trackId = trackId; state.session = null;
    renderTrack(trackId);
    showScreen("track");
  }

  function goModule(moduleId) {
    var mod = window.JEFFENT.get(moduleId);
    if (!mod) return;
    pushNav();
    state.screen = "module"; state.moduleId = moduleId; state.session = null; state.anatomyTopic = null; state.caseSession = null;
    state.tab = loadLastTab(moduleId) || "anatomy";
    if (TABS.indexOf(state.tab) === -1) state.tab = "anatomy";
    renderModule(moduleId);
    showScreen("module");
  }

  function goStudyAll() {
    pushNav();
    state.screen = "study"; state.session = null;
    renderStudyAllIntro();
    showScreen("study");
  }

  function goPimp() {
    pushNav();
    state.screen = "pimp"; state.session = null; pq = null;
    renderPimpIntro();
    showScreen("pimp");
  }

  function goAbout() { goHome(); }

  /* ---------- interactive tools (js/tools.js) ---------- */
  var TOOL_NOTE = "Teaching aid, not for clinical decisions. Verify against the source guideline or staging manual.";
  /* Embedded in a clinical block or note: a collapsible box that renders on first open. */
  function appendToolBox(parent, ids, opts) {
    var T = window.JEFFENT_TOOLS; if (!T) return;
    opts = opts || {};
    (typeof ids === "string" ? [ids] : ids).forEach(function (id) {
      var def = T.get(id); if (!def) return;
      var box = h('<details class="tk-box"' + (opts.open ? " open" : "") + '><summary><span class="tk-sum-title">' + esc(def.title) + '</span><span class="tk-sum-blurb">' + esc(def.blurb || "") + '</span></summary><div class="tk-body"></div></details>');
      var body = box.querySelector(".tk-body"), done = false;
      function build() {
        if (done) return; done = true;
        try { def.render(body); body.appendChild(h('<p class="tk-foot">' + TOOL_NOTE + '</p>')); } catch (e) { body.textContent = "This tool could not load."; }
      }
      box.addEventListener("toggle", function () { if (box.open) build(); });
      if (opts.open) build();
      parent.appendChild(box);
    });
  }
  function goTools(id) {
    pushNav();
    state.screen = "tools"; state.session = null;
    state.toolId = (id && window.JEFFENT_TOOLS && window.JEFFENT_TOOLS.get(id)) ? id : null;
    renderTools();
    showScreen("tools");
  }
  function toolColor(def) { var t = def.track ? trackById(def.track) : null; return t && t.color ? t.color : ""; }
  function renderTools() {
    var root = el("screen-tools");
    root.innerHTML = "";
    var T = window.JEFFENT_TOOLS; if (!T) return;
    var def = state.toolId ? T.get(state.toolId) : null;
    var crumb = h('<button class="crumb">&larr; ' + (def ? "Tools" : "Home") + '</button>');
    crumb.addEventListener("click", def ? function () { goTools(); } : goHome);
    root.appendChild(crumb);
    if (def) { renderToolView(root, def); return; }

    root.appendChild(h('<h1 class="h-lead">Tools</h1>'));
    var lead = T.defs.filter(function (d) { return d.lead; })[0];
    if (lead) {
      var lt = h('<button type="button" class="tk-lead"' + (toolColor(lead) ? ' style="--tk-c:' + toolColor(lead) + '"' : "") + '>' +
        '<span class="tk-lead-copy"><span class="tk-tile-g">' + esc(lead.group) + '</span><span class="tk-lead-t">' + esc(lead.title) + '</span>' +
        '<span class="tk-lead-b">' + esc(lead.blurb) + '</span><span class="tk-lead-go">Open simulator &rarr;</span></span><span class="tk-lead-art" aria-hidden="true"></span></button>');
      lt.querySelector(".tk-lead-art").appendChild(T.thumb());
      lt.addEventListener("click", function () { goTools(lead.id); });
      root.appendChild(lt);
    }
    var groups = {}, order = [];
    T.defs.forEach(function (d) { if (d.lead) return; if (!groups[d.group]) { groups[d.group] = []; order.push(d.group); } groups[d.group].push(d); });
    var grid = h('<div class="tk-tiles"></div>');
    order.forEach(function (g) {
      groups[g].forEach(function (d) {
        var tile = h('<button type="button" class="tk-tile"' + (toolColor(d) ? ' style="--tk-c:' + toolColor(d) + '"' : "") + '>' +
          '<span class="tk-tile-g">' + esc(d.group) + '</span><span class="tk-tile-t">' + esc(d.short || d.title) + '</span>' +
          '<span class="tk-tile-b">' + esc(d.blurb) + '</span><span class="tk-tile-r">' + esc(d.range || "") + '</span></button>');
        tile.addEventListener("click", function () { goTools(d.id); });
        grid.appendChild(tile);
      });
    });
    root.appendChild(grid);
    root.appendChild(h('<p class="tk-foot tk-foot-page">' + TOOL_NOTE + '</p>'));
  }
  function renderToolView(root, def) {
    var c = toolColor(def);
    var head = h('<header class="tk-head"' + (c ? ' style="--tk-c:' + c + '"' : "") + '><div class="tk-tile-g">' + esc(def.group) + '</div><h1 class="tk-title">' + esc(def.title) + '</h1><p class="tk-blurb">' + esc(def.blurb) + '</p></header>');
    root.appendChild(head);
    var stage = h('<div class="tk-stage"' + (c ? ' style="--tk-c:' + c + '"' : "") + '></div>');
    root.appendChild(stage);
    try { def.render(stage); } catch (e) { stage.textContent = "This tool could not load."; }
    if (def.related && def.related.length) {
      var rel = h('<div class="tk-related"><span class="tk-related-l">Related</span></div>');
      def.related.forEach(function (r) {
        rel.appendChild(h('<a class="xref tk-rel" href="javascript:void(0)" data-mod="' + esc(r[1]) + '" data-tab="' + esc(r[2]) + '">' + esc(r[0]) + ' &rarr;</a>'));
      });
      root.appendChild(rel);
    }
    root.appendChild(h('<p class="tk-foot tk-foot-page">' + TOOL_NOTE + '</p>'));
  }

  function goRoadmap() {
    pushNav();
    state.screen = "roadmap"; state.session = null;
    renderRoadmap();
    showScreen("roadmap");
  }

  function goCardLibrary() {
    pushNav();
    state.screen = "library"; state.session = null;
    renderCardLibrary();
    showScreen("library");
  }

  function goWeakSpots() {
    pushNav();
    state.screen = "weak"; state.session = null;
    renderWeakSpots();
    showScreen("weak");
  }

  /* Jump straight into the full-page FAQ quiz with a specific question list
   * (e.g. the cross-module missed set, or a single question from the weak-
   * spot dashboard) instead of landing on the set-picker intro first. */
  function goPimpWithQuestions(questions, label) {
    pushNav();
    state.screen = "pimp"; state.session = null;
    showScreen("pimp");
    startPimpQuiz(questions, label);
  }

  /* Open the flashcard panel with an explicit, already-built card list (the
   * weak-spot queue) instead of going through setFlashQueue()'s track/mode
   * scoping -- same tail as openFlash(), just skipping the scope lookup. */
  function openFlashQueueDirect(cards, ctx) {
    closePimpPanel();
    fp = { cards: cards.slice(), i: 0, revealed: false, ctx: ctx, mode: "all", scope: "all", history: [] };
    document.body.classList.add("flash-open");
    var t = el("flashToggle"); if (t) t.setAttribute("aria-expanded", "true");
    renderFlash();
  }

  /* Cross-module weak-spot aggregation: flashcards stuck at a low box after
   * repeated reviews (see SRS.weakCards' header comment for why box/seen is
   * the only signal available, not a lifetime miss count), worst first. */
  function aggregateWeakCards(limit) {
    var out = [];
    window.JEFFENT.modules.forEach(function (m) {
      window.SRS.weakCards(m.id, m.cards || []).forEach(function (w) {
        out.push({ mod: m, card: w.card, seen: w.seen, box: w.box });
      });
    });
    out.sort(function (a, b) { return (a.box - b.box) || (b.seen - a.seen); });
    return limit ? out.slice(0, limit) : out;
  }

  /* ---------- WEAK SPOTS ----------
   * A cross-module dashboard combining the two weakness signals the app
   * already tracks: flashcards you keep rating "again" (SRS.weakCards) and
   * FAQ questions you keep missing (the pqmiss tally, already cross-module
   * and exact -- see pqMissAdjust's header comment). Nothing new is
   * measured here, it's just surfaced in one place instead of buried inside
   * each panel's own "review missed" button. */
  function renderWeakSpots() {
    var root = el("screen-weak");
    root.innerHTML = "";
    var crumb = h('<button class="crumb">&larr; Home</button>');
    crumb.addEventListener("click", goHome);
    root.appendChild(crumb);
    root.appendChild(h('<div class="eyebrow">Cross-module review</div>'));
    root.appendChild(h('<h1 class="h-lead">Areas for Improvement</h1>'));
    root.appendChild(h('<p class="weak-lede">Flashcards you keep rating &ldquo;again,&rdquo; and procedure questions you keep missing, pulled from every module into one place.</p>'));

    var weakCardEntries = aggregateWeakCards(40);
    var missMap = pqMissLoad();
    var missedQs = pqMissedQuestions().slice(0, 40);

    var cardSec = h('<div class="weak-section"></div>');
    cardSec.appendChild(h('<div class="section-head"><h2>Flashcards (' + weakCardEntries.length + ')</h2></div>'));
    if (!weakCardEntries.length) {
      cardSec.appendChild(h('<p class="empty-note">No struggling flashcards yet.</p>'));
    } else {
      var reviewCardsBtn = h('<button type="button" class="btn">Review all (' + weakCardEntries.length + ') &rarr;</button>');
      reviewCardsBtn.addEventListener("click", function () {
        openFlashQueueDirect(weakCardEntries.map(function (e) { return e.card; }), "Areas for Improvement");
      });
      cardSec.appendChild(reviewCardsBtn);
      var cardList = h('<div class="weak-list"></div>');
      weakCardEntries.forEach(function (e) {
        var row = h(
          '<button type="button" class="weak-row">' +
            '<span class="weak-row-main">' +
              '<span class="weak-row-title">' + esc(stripHtml(effectiveFront(e.mod.id, e.card))) + '</span>' +
              '<span class="weak-row-mod mono">' + esc(e.mod.title) + '</span>' +
            '</span>' +
            '<span class="weak-row-tag">' + (e.box <= 1 ? "Recently missed" : "Still shaky") + '</span>' +
          '</button>'
        );
        row.addEventListener("click", function () {
          goModule(e.mod.id);
          state.tab = "cards"; saveLastTab(e.mod.id, "cards");
          renderTabState(el("screen-module"), e.mod);
          var cardsPane = el("pane-cards");
          if (cardsPane) startSession(cardsPane, e.mod, "search", [e.card]);
        });
        cardList.appendChild(row);
      });
      cardSec.appendChild(cardList);
    }
    root.appendChild(cardSec);

    var qSec = h('<div class="weak-section"></div>');
    qSec.appendChild(h('<div class="section-head"><h2>Procedure questions (' + missedQs.length + ')</h2></div>'));
    if (!missedQs.length) {
      qSec.appendChild(h('<p class="empty-note">No missed procedure questions yet.</p>'));
    } else {
      var reviewQBtn = h('<button type="button" class="btn">Review all (' + missedQs.length + ') &rarr;</button>');
      reviewQBtn.addEventListener("click", function () { goPimpWithQuestions(pqMissedQuestions(), "Most missed"); });
      qSec.appendChild(reviewQBtn);
      var qList = h('<div class="weak-list"></div>');
      missedQs.forEach(function (item) {
        var n = missMap[item.qid] || 0;
        var row = h(
          '<button type="button" class="weak-row">' +
            '<span class="weak-row-main">' +
              '<span class="weak-row-title">' + esc(item.q) + '</span>' +
              '<span class="weak-row-mod mono">' + esc(item.setTitle || "") + '</span>' +
            '</span>' +
            '<span class="weak-row-tag">missed ' + n + (n === 1 ? " time" : " times") + '</span>' +
          '</button>'
        );
        row.addEventListener("click", function () { goPimpWithQuestions([item], item.setTitle || "Question"); });
        qList.appendChild(row);
      });
      qSec.appendChild(qList);
    }
    root.appendChild(qSec);
  }

  /* ---------- CARD LIBRARY ----------
   * Every flashcard, individually, grouped by module/specialty, searchable,
   * with a personal note field and an inline editor. Edits and notes are
   * per-browser overrides (see the card-override helpers above) -- they
   * never touch content/*.js, so the shared curriculum data stays intact
   * for every other student. */
  var libraryState = { filter: "all", query: "", openKey: null, editingKey: null };

  function renderCardLibrary() {
    ensureLibraryMenuOutsideClose();
    var root = el("screen-library");
    root.innerHTML = "";
    var crumb = h('<button class="crumb">&larr; Home</button>');
    crumb.addEventListener("click", goHome);
    root.appendChild(crumb);
    root.appendChild(h('<div class="eyebrow">Every flashcard, in one place</div>'));
    root.appendChild(h('<h1 class="h-lead">Card Library</h1>'));
    root.appendChild(h(
      '<p class="sub">Browse every card by specialty, or search across all of them. ' +
      'Add a personal note or edit a card’s wording for your own review. It saves to this browser only, ' +
      'the shared card is never changed.</p>'
    ));

    var controls = h('<div class="lib-controls"></div>');
    var searchInput = h('<input type="text" class="lib-search" placeholder="Search all cards…" aria-label="Search all cards">');
    searchInput.value = libraryState.query;
    controls.appendChild(searchInput);
    root.appendChild(controls);

    var filterBar = h('<div class="filter-bar lib-filter-bar"></div>');
    var allPill = h('<button type="button" class="filter-pill' + (libraryState.filter === "all" ? " active" : "") + '" data-filter="all">All specialties</button>');
    filterBar.appendChild(allPill);
    TRACKS.forEach(function (t) {
      var hasCards = modulesFor(t.id).some(function (m) { return (m.cards || []).length; });
      if (!hasCards) return;
      var pill = h('<button type="button" class="filter-pill' + (libraryState.filter === t.id ? " active" : "") + '" data-filter="' + t.id + '">' + esc(t.name) + '</button>');
      filterBar.appendChild(pill);
    });
    root.appendChild(filterBar);

    var listWrap = h('<div class="lib-groups"></div>');
    root.appendChild(listWrap);

    searchInput.addEventListener("input", function () {
      libraryState.query = searchInput.value;
      renderLibraryList(listWrap);
    });
    filterBar.querySelectorAll(".filter-pill").forEach(function (p) {
      p.addEventListener("click", function () {
        filterBar.querySelectorAll(".filter-pill").forEach(function (x) { x.classList.toggle("active", x === p); });
        libraryState.filter = p.dataset.filter;
        libraryState.openKey = null; libraryState.editingKey = null;
        renderLibraryList(listWrap);
      });
    });

    renderLibraryList(listWrap);
  }

  function renderLibraryList(listWrap) {
    listWrap.innerHTML = "";
    var q = libraryState.query.trim().toLowerCase();
    var groups = [];
    window.JEFFENT.modules.forEach(function (m) {
      if (libraryState.filter !== "all" && m.track !== libraryState.filter) return;
      var cards = (m.cards || []).filter(function (c) {
        if (!q) return true;
        var hay = (stripHtml(effectiveFront(m.id, c)) + " " + stripHtml(effectiveBack(m.id, c)) + " " + (c.tags || []).join(" ")).toLowerCase();
        return hay.indexOf(q) !== -1;
      });
      if (cards.length) groups.push({ mod: m, cards: cards });
    });

    if (!groups.length) {
      listWrap.appendChild(emptyNote(q ? "No cards match “" + libraryState.query + "”." : "No cards in this specialty yet."));
      return;
    }

    groups.forEach(function (g) {
      var t = trackById(g.mod.track);
      var style = t && t.color ? ' style="--track-color:' + t.color + '"' : "";
      var section = h(
        '<section class="lib-group"' + style + '>' +
          '<div class="lib-group-head"><span class="lib-group-dot"></span>' +
            '<h3 class="lib-group-title">' + esc(g.mod.title) + '</h3>' +
            '<span class="lib-group-rule" aria-hidden="true"></span>' +
            '<span class="lib-group-count mono">' + g.cards.length + '</span></div>' +
          '<div class="lib-rows"></div>' +
        '</section>'
      );
      var rows = section.querySelector(".lib-rows");
      g.cards.forEach(function (c) { rows.appendChild(buildLibraryRow(g.mod, c, listWrap)); });
      listWrap.appendChild(section);
    });
  }

  /* Anki-style status label for a card's current scheduling state, shown as
   * a small pill in the Card Library row (New / Learning / Review / Due now
   * / Due in Xd / Suspended), so a learner can see their own SRS state
   * without opening each card. */
  function fmtCardStatus(info) {
    if (info.status === "suspended") return { label: "Suspended", cls: "suspended" };
    if (info.status === "new") return { label: "New", cls: "new" };
    var now = Date.now();
    if (info.due != null && info.due <= now) return { label: "Due now", cls: "due" };
    var mins = info.due != null ? Math.round((info.due - now) / 60000) : 0;
    if (mins < 60) return { label: "Due in " + Math.max(1, mins) + "m", cls: "upcoming" };
    var days = Math.round(mins / 1440);
    if (days < 1) return { label: "Due in " + Math.round(mins / 60) + "h", cls: "upcoming" };
    return { label: "Due in " + days + "d", cls: info.status === "learning" ? "learning" : "review" };
  }

  /* One shared document-level listener (attached once, lazily, the first
   * time the Card Library renders) that closes any open row action menu on
   * an outside click or Escape. Queries the live DOM each time rather than
   * closing over specific elements, so it stays correct across re-renders
   * without needing to be re-attached on every renderLibraryList() call. */
  var libraryMenuListenerAttached = false;
  function closeAllLibraryMenus(exceptEl) {
    document.querySelectorAll(".lib-row-menu:not([hidden])").forEach(function (m) {
      if (m === exceptEl) return;
      m.hidden = true;
      var btn = m.previousElementSibling;
      if (btn && btn.classList.contains("lib-row-menu-btn")) btn.setAttribute("aria-expanded", "false");
    });
  }
  function ensureLibraryMenuOutsideClose() {
    if (libraryMenuListenerAttached) return;
    libraryMenuListenerAttached = true;
    document.addEventListener("click", function (e) {
      if (e.target.closest && (e.target.closest(".lib-row-menu") || e.target.closest(".lib-row-menu-btn"))) return;
      closeAllLibraryMenus();
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") closeAllLibraryMenus();
    });
  }

  function buildLibraryRow(mod, card, listWrap) {
    var key = cardOverrideKey(mod.id, card.id);
    var isOpen = libraryState.openKey === key;
    var info = window.SRS.cardInfo(mod.id, card.id);
    var status = fmtCardStatus(info);
    var row = h('<div class="lib-row' + (isOpen ? " open" : "") + (info.suspended ? " suspended" : "") + '"></div>');

    var top = h('<div class="lib-row-top"></div>');

    var head = h(
      '<button type="button" class="lib-row-head">' +
        '<span class="lib-row-front">' + esc(teaserOf(effectiveFront(mod.id, card), 110)) + '</span>' +
        '<span class="lib-row-flags">' +
          '<span class="pill status-pill ' + status.cls + '">' + status.label + '</span>' +
          (info.flagged ? '<span class="lib-flag-dot" role="img" aria-label="Flagged" title="Flagged"></span>' : "") +
          (cardIsEdited(mod.id, card) ? '<span class="pill edited">Edited</span>' : "") +
          (cardNote(mod.id, card) ? '<span class="pill noted">Note</span>' : "") +
        '</span>' +
        '<span class="lib-row-chev" aria-hidden="true">' + (isOpen ? "▾" : "▸") + '</span>' +
      '</button>'
    );
    head.addEventListener("click", function () {
      libraryState.openKey = isOpen ? null : key;
      libraryState.editingKey = null;
      renderLibraryList(listWrap);
    });
    top.appendChild(head);

    /* Anki-style per-card actions menu: suspend, flag, reset progress, and
     * the existing edit/reset-wording actions (moved here from the old
     * always-visible body buttons so they're reachable without expanding
     * the card first, closer to how a desktop card browser behaves). */
    var menuWrap = h('<div class="lib-row-menu-wrap"></div>');
    var menuBtn = h('<button type="button" class="lib-row-menu-btn" aria-haspopup="true" aria-expanded="false" aria-label="Card actions">&#8942;</button>');
    var menuEl = h('<div class="lib-row-menu" hidden role="menu"></div>');

    function addMenuItem(label, onClick, extraClass) {
      var item = h('<button type="button" class="lib-row-menu-item' + (extraClass ? " " + extraClass : "") + '" role="menuitem">' + esc(label) + '</button>');
      item.addEventListener("click", function (e) {
        e.stopPropagation();
        menuEl.hidden = true;
        onClick();
      });
      menuEl.appendChild(item);
    }

    addMenuItem(info.suspended ? "Unsuspend" : "Suspend", function () {
      window.SRS.setSuspended(mod.id, card.id, !info.suspended);
      renderLibraryList(listWrap);
    });
    addMenuItem(info.flagged ? "Remove flag" : "Flag card", function () {
      window.SRS.setFlagged(mod.id, card.id, !info.flagged);
      renderLibraryList(listWrap);
    });
    if (info.status !== "new") {
      addMenuItem("Reset progress", function () {
        if (!window.confirm("Reset this card's study progress (due date, box, history)? This can't be undone.")) return;
        window.SRS.resetCard(mod.id, card.id);
        renderLibraryList(listWrap);
      }, "danger");
    }
    addMenuItem("Edit card & note", function () {
      libraryState.openKey = key;
      libraryState.editingKey = key;
      renderLibraryList(listWrap);
    });
    if (cardIsEdited(mod.id, card)) {
      addMenuItem("Reset wording to original", function () {
        if (!window.confirm("Reset this card's wording to the original? Your note, if any, is kept.")) return;
        clearCardEditOverride(mod.id, card.id);
        renderLibraryList(listWrap);
      });
    }

    menuBtn.addEventListener("click", function (e) {
      e.stopPropagation();
      var wasHidden = menuEl.hidden;
      closeAllLibraryMenus(menuEl);
      if (wasHidden) {
        /* position:fixed (so the menu can't be clipped by .lib-row's
         * overflow:hidden, used for its rounded corners) means it isn't
         * positioned by CSS alone: anchor it to the "..." button's own
         * position each time it opens. */
        var rect = menuBtn.getBoundingClientRect();
        menuEl.style.top = (rect.bottom + 4) + "px";
        menuEl.style.right = (window.innerWidth - rect.right) + "px";
      }
      menuEl.hidden = !wasHidden;
      menuBtn.setAttribute("aria-expanded", wasHidden ? "true" : "false");
    });
    menuWrap.appendChild(menuBtn);
    menuWrap.appendChild(menuEl);
    top.appendChild(menuWrap);

    row.appendChild(top);

    if (isOpen) {
      var body = h('<div class="lib-row-body"></div>');
      if (libraryState.editingKey === key) {
        body.appendChild(buildCardEditForm(mod, card, listWrap));
      } else {
        body.appendChild(h('<div class="lib-face"><div class="lib-face-label mono">Front</div><div class="lib-face-content">' + effectiveFront(mod.id, card) + '</div></div>'));
        body.appendChild(h('<div class="lib-face"><div class="lib-face-label mono">Back</div><div class="lib-face-content">' + effectiveBack(mod.id, card) + '</div></div>'));
        linkGlossaryTerms(body);
        enhanceReferenceTables(body);
        var noteVal = cardNote(mod.id, card);
        if (noteVal) body.appendChild(h('<div class="card-note"><strong>Your note:</strong> ' + esc(noteVal) + '</div>'));
      }
      row.appendChild(body);
    }
    return row;
  }

  function buildCardEditForm(mod, card, listWrap) {
    var wrap = h('<div class="lib-edit-form"></div>');
    wrap.appendChild(h('<label class="lib-edit-label mono">Front</label>'));
    var frontTa = document.createElement("textarea");
    frontTa.className = "lib-edit-textarea"; frontTa.rows = 3; frontTa.value = effectiveFront(mod.id, card);
    wrap.appendChild(frontTa);
    wrap.appendChild(h('<label class="lib-edit-label mono">Back</label>'));
    var backTa = document.createElement("textarea");
    backTa.className = "lib-edit-textarea"; backTa.rows = 6; backTa.value = effectiveBack(mod.id, card);
    wrap.appendChild(backTa);
    wrap.appendChild(h('<label class="lib-edit-label mono">Your note <span class="lib-edit-hint">(only you see this)</span></label>'));
    var noteTa = document.createElement("textarea");
    noteTa.className = "lib-edit-textarea"; noteTa.rows = 2; noteTa.value = cardNote(mod.id, card);
    wrap.appendChild(noteTa);

    var actions = h('<div class="lib-row-actions"></div>');
    var saveBtn = h('<button type="button" class="btn small">Save</button>');
    saveBtn.addEventListener("click", function () {
      saveCardOverride(mod.id, card.id, { front: frontTa.value, back: backTa.value, note: noteTa.value });
      libraryState.editingKey = null;
      renderLibraryList(listWrap);
    });
    var cancelBtn = h('<button type="button" class="btn ghost small">Cancel</button>');
    cancelBtn.addEventListener("click", function () { libraryState.editingKey = null; renderLibraryList(listWrap); });
    actions.appendChild(saveBtn); actions.appendChild(cancelBtn);
    wrap.appendChild(actions);
    return wrap;
  }

  /* ---------- ROADMAP: the full curriculum map, one row per track,
     in tracks.js order, each showing its modules/status/card count so the
     whole program is visible at a glance instead of just the tiles you've
     already unlocked visually on Home. ---------- */
  function renderRoadmap() {
    var root = el("screen-roadmap");
    root.innerHTML = "";
    var crumb = h('<button class="crumb">&larr; Home</button>');
    crumb.addEventListener("click", goHome);
    root.appendChild(crumb);
    root.appendChild(h('<div class="eyebrow">The full curriculum</div>'));
    root.appendChild(h('<h1 class="h-lead">Curriculum roadmap</h1>'));

    /* Tree: one root, a branch per category, a node per track, and module
     * leaves hanging off each node. Connectors are pure CSS (see .rm-tree). */
    var CATS = [
      { id: "core", label: "Core breadth" },
      { id: "subspecialty", label: "Subspecialties" },
      { id: "atlas", label: "Reference tools" }
    ];
    var tree = h('<div class="rm-tree roadmap-list"></div>');
    tree.appendChild(h('<div class="rm-root"><span class="rm-root-dot"></span>ENT rotation</div>'));
    CATS.forEach(function (cat) {
      var tracks = TRACKS.filter(function (t) { return (t.category || "subspecialty") === cat.id; });
      if (!tracks.length) return;
      var branch = h('<div class="rm-branch"></div>');
      branch.appendChild(h('<div class="rm-cat"><strong>' + esc(cat.label) + '</strong></div>'));
      tracks.forEach(function (t) {
        var mods = modulesFor(t.id);
        var cardCount = mods.reduce(function (n, m) { return n + (m.cards || []).length; }, 0);
        var rowStyle = t.color ? ' style="--track-color:' + t.color + '"' : "";
        var node = h(
          '<div class="rm-row rm-node"' + rowStyle + '>' +
            '<button type="button" class="rm-head">' +
              '<span class="rm-icon">' + trackBadge(t, "rm-badge", 20) + '</span>' +
              '<span class="rm-body"><h3>' + esc(t.name) + '</h3>' +
              '<span class="rm-meta mono">' + (mods.length ? (mods.length + ' module' + (mods.length === 1 ? '' : 's') + ' · ' + contentCountLabel(mods, cardCount)) : 'Coming soon') + '</span></span>' +
            '</button>' +
            (mods.length ? '<div class="rm-mods"></div>' : '') +
          '</div>'
        );
        node.querySelector(".rm-head").addEventListener("click", function () { goTrack(t.id); });
        if (mods.length) {
          var modsWrap = node.querySelector(".rm-mods");
          mods.forEach(function (m) {
            var chip = h('<button type="button" class="rm-modchip">' + esc(m.title || m.id) +
              (isReviewed(m) ? '' : '<span class="rm-draft">draft</span>') + '</button>');
            chip.addEventListener("click", function () { goModule(m.id); });
            modsWrap.appendChild(chip);
          });
        }
        branch.appendChild(node);
      });
      tree.appendChild(branch);
    });
    var list = tree;
    root.appendChild(list);
  }

  /* ---------- study streak (consecutive days with at least one card rated) ----------
     A real, if simple, signal: no fabricated number. Stored locally only. */
  function dayStr(d) { return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(); }
  function bumpStreak() {
    var today = new Date();
    var todayKey = dayStr(today);
    var last, count;
    try {
      last = localStorage.getItem("jeffent.streak.last");
      count = parseInt(localStorage.getItem("jeffent.streak.count"), 10) || 0;
    } catch (e) { last = null; count = 0; }
    if (last === todayKey) return; /* already counted today */
    var yesterday = new Date(today); yesterday.setDate(today.getDate() - 1);
    count = (last === dayStr(yesterday)) ? count + 1 : 1;
    try {
      localStorage.setItem("jeffent.streak.last", todayKey);
      localStorage.setItem("jeffent.streak.count", String(count));
    } catch (e) {}
    announceStreakMilestone(count);
  }
  function getStreak() {
    try {
      var last = localStorage.getItem("jeffent.streak.last");
      var count = parseInt(localStorage.getItem("jeffent.streak.count"), 10) || 0;
      if (!last || !count) return 0;
      var today = new Date(), yesterday = new Date(today); yesterday.setDate(today.getDate() - 1);
      return (last === dayStr(today) || last === dayStr(yesterday)) ? count : 0;
    } catch (e) { return 0; }
  }
  /* A short celebratory toast the moment a streak crosses a round number --
   * only fires the day it's first reached, since bumpStreak() only reaches
   * this line on a day that actually advances the count. */
  var STREAK_MILESTONES = [7, 30, 100, 200, 365];
  function announceStreakMilestone(count) {
    if (STREAK_MILESTONES.indexOf(count) === -1) return;
    showToast(count + "-day streak.", "milestone");
    fireConfetti();
  }

  /* A small, cheap confetti burst (CSS keyframes, no canvas/library) for the
   * streak-milestone toast. Pieces are absolutely positioned divs dropped
   * from just under the topbar, each with a randomized horizontal drift,
   * rotation, color and delay, then removed once the longest animation can
   * possibly have finished. Skipped entirely under prefers-reduced-motion
   * (the toast alone still announces the milestone). */
  var CONFETTI_COLORS = ["#0f3e17", "#3f7d5a", "#8fd19c", "#b9dcc0", "#b6ced5", "#a0781f"];
  function fireConfetti() {
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    var wrap = document.createElement("div");
    wrap.className = "confetti-burst"; wrap.setAttribute("aria-hidden", "true");
    for (var i = 0; i < 18; i++) {
      var p = document.createElement("i");
      p.className = "confetti-piece";
      p.style.left = (48 + Math.random() * 4 - 2) + "%";
      p.style.background = CONFETTI_COLORS[i % CONFETTI_COLORS.length];
      p.style.setProperty("--drift", (Math.random() * 220 - 110) + "px");
      p.style.setProperty("--spin", (Math.random() * 540 - 270) + "deg");
      p.style.animationDelay = (Math.random() * 150) + "ms";
      p.style.animationDuration = (900 + Math.random() * 500) + "ms";
      wrap.appendChild(p);
    }
    document.body.appendChild(wrap);
    setTimeout(function () { wrap.remove(); }, 1700);
  }

  /* ---------- OFFLINE BADGE ----------
   * The service worker already caches the app shell + content for offline
   * use (see index.html's registration and sw.js); this just makes that
   * fact visible so a student on OR wifi trusts the app instead of
   * wondering why nothing looks "connected." Toggles on the browser's own
   * online/offline events, plus a one-time check at load. */
  function initConnectivityBadge() {
    var badge = el("connBadge");
    if (!badge) return;
    function update(showToastMsg) {
      var offline = !navigator.onLine;
      var msg = offline ? "Offline: using saved content" : "Online";
      badge.classList.toggle("offline", offline);
      badge.setAttribute("aria-label", msg); badge.setAttribute("title", msg);
      if (showToastMsg) {
        showToast(offline ? "You're offline: showing saved content" : "Back online", offline ? "warn" : null);
      }
    }
    update(false);
    window.addEventListener("online", function () { update(true); });
    window.addEventListener("offline", function () { update(true); });
  }

  /* Cmd/Ctrl+K jumps straight to the topbar search, same convention as the
     reference's "Press ⌘+F to search" hint. */
  function initSearchShortcut() {
    document.addEventListener("keydown", function (e) {
      var mod = e.metaKey || e.ctrlKey;
      if (mod && (e.key === "k" || e.key === "K")) {
        e.preventDefault();
        var input = el("searchInput");
        if (input) input.focus();
      }
    });
  }

  /* Cmd/Ctrl+Shift+F toggles the flashcards panel from anywhere in the app. */
  function initFlashShortcut() {
    document.addEventListener("keydown", function (e) {
      var mod = e.metaKey || e.ctrlKey;
      if (mod && e.shiftKey && (e.key === "f" || e.key === "F")) {
        e.preventDefault();
        toggleFlash();
      }
    });
  }

  /* Ambient scroll tint: keeps --scroll-progress (0 at the top of the page,
   * 1 at the bottom) in sync with scroll position; the body rule in
   * styles.css reads it to ease the page canvas from --ground toward the
   * deeper --scroll-deep going down, and back lighter coming back up.
   * rAF-throttled so it costs nothing beyond one style write per frame. */
  function initScrollTint() {
    var ticking = false;
    var backToTop = document.getElementById("backToTop");
    var wasDeep = false;
    function update() {
      var doc = document.documentElement;
      var scrollable = doc.scrollHeight - doc.clientHeight;
      var progress = scrollable > 0 ? window.scrollY / scrollable : 0;
      if (progress < 0) progress = 0; else if (progress > 1) progress = 1;
      doc.style.setProperty("--scroll-progress", progress.toFixed(3));
      /* Back-to-top button: appears once the reader is a couple of
         screens deep, not on the first scroll nudge. */
      if (backToTop) {
        var deep = window.scrollY > window.innerHeight * 1.2;
        if (deep !== wasDeep) { backToTop.hidden = !deep; wasDeep = deep; }
      }
      ticking = false;
    }
    window.addEventListener("scroll", function () {
      if (!ticking) { ticking = true; requestAnimationFrame(update); }
    }, { passive: true });
    if (backToTop) {
      backToTop.addEventListener("click", function () {
        var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" });
      });
    }
    update();
  }

  /* Again/Good/Easy rating-button hints, read live from the configured
     Study Settings intervals (10 min / 1 day / 3 days by default) instead
     of the old hardcoded "< 1 day"/"step up"/"skip ahead" copy, so the
     buttons always say exactly when the card comes back. */
  function rateHintLabels() {
    var s = window.SRS.getSettings();
    return {
      again: s.againMinutes + " min",
      good: s.goodDays + (s.goodDays === 1 ? " day" : " days"),
      easy: s.easyDays + (s.easyDays === 1 ? " day" : " days")
    };
  }

  /* Tiny bar-sparkline (SVG) for the last N days of review activity, shown
     under the streak stat. Pure decoration -- no interactivity. */
  function sparklineSvg(values, w, h) {
    w = w || 60; h = h || 18;
    var n = values.length || 1;
    var max = Math.max.apply(null, values.concat([1]));
    var slot = w / n;
    var bw = Math.max(2, slot * 0.55);
    var bars = values.map(function (v, i) {
      var bh = Math.max(1.5, (v / max) * (h - 2));
      var x = i * slot + (slot - bw) / 2;
      var y = h - bh;
      return '<rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + bh.toFixed(1) + '" rx="1"></rect>';
    }).join("");
    return '<svg class="spark" viewBox="0 0 ' + w + ' ' + h + '" width="' + w + '" height="' + h + '" aria-hidden="true">' + bars + '</svg>';
  }

  /* Streak chip -> a small hover/click popover showing the last 30 days of
   * review activity as a color-intensity grid (darker/more saturated = more
   * cards that day), the same window.SRS.dailyActivity() feed that already
   * backs the home dashboard's sparkline. Click toggles it (and keeps it
   * open, e.g. for touch devices without hover); hovering the chip or the
   * popover itself shows it, with a short close delay so the mouse can
   * travel from one to the other without it vanishing. */
  function wireStreakHeatmap(chip) {
    var pop = null, closeTimer = null;
    function build() {
      var days = 30;
      var activity = window.SRS.dailyActivity(days);
      var max = Math.max.apply(null, activity.concat([1]));
      var box = h('<div class="streak-pop" role="tooltip"></div>');
      box.appendChild(h('<div class="streak-pop-title mono">Cards reviewed, last ' + days + ' days</div>'));
      var grid = h('<div class="streak-pop-grid"></div>');
      var today = new Date();
      activity.forEach(function (count, i) {
        var daysAgo = days - 1 - i;
        var d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - daysAgo);
        var pct = count > 0 ? Math.round(15 + (count / max) * 80) : 0;
        var cell = h('<div class="streak-cell"></div>');
        cell.style.background = count > 0 ? "color-mix(in srgb, var(--primary) " + pct + "%, var(--surface-2))" : "";
        cell.title = d.toLocaleDateString(undefined, { month: "short", day: "numeric" }) + ": " + count + " card" + (count === 1 ? "" : "s");
        grid.appendChild(cell);
      });
      box.appendChild(grid);
      box.appendChild(h('<div class="streak-pop-legend mono">Less &rarr; more</div>'));
      return box;
    }
    function open() {
      clearTimeout(closeTimer);
      if (pop) return;
      pop = build();
      pop.addEventListener("mouseenter", function () { clearTimeout(closeTimer); });
      pop.addEventListener("mouseleave", scheduleClose);
      chip.appendChild(pop);
    }
    function close() { if (pop) { pop.remove(); pop = null; } }
    function scheduleClose() { clearTimeout(closeTimer); closeTimer = setTimeout(close, 220); }
    chip.addEventListener("mouseenter", open);
    chip.addEventListener("mouseleave", scheduleClose);
    chip.addEventListener("click", function (e) { e.stopPropagation(); if (pop) close(); else open(); });
    chip.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); if (pop) close(); else open(); }
      else if (e.key === "Escape") close();
    });
  }

  /* Small circular mastery ring (SVG) used in the spaced-repetition queue --
     replaces a linear bar with a compact at-a-glance percentage. */
  function masteryRing(pct, color, size, showLabel, trackColor, textColor, fromPct) {
    size = size || 40;
    if (showLabel === undefined) showLabel = true;
    var stroke = size < 24 ? 2.5 : 4, r = (size - stroke) / 2, c = 2 * Math.PI * r;
    var offset = c * (1 - Math.max(0, Math.min(100, pct)) / 100);
    /* Painted at fromPct (default 0, i.e. empty -- the usual first-load
       entrance) so animateMasteryRing() has a real "from" state to
       transition out of on the next frame. Passing the ring's own previous
       reading as fromPct turns that into an update animation instead of an
       entrance one -- see the study session's live mastery ring. */
    var fromOffset = c * (1 - Math.max(0, Math.min(100, fromPct || 0)) / 100);
    var cx = size / 2, cy = size / 2;
    return '<svg class="mastery-ring" width="' + size + '" height="' + size + '" viewBox="0 0 ' + size + ' ' + size + '" aria-hidden="true">' +
      '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="none" stroke="' + esc(trackColor || "rgba(255,255,255,.16)") + '" stroke-width="' + stroke + '"></circle>' +
      '<circle class="mastery-ring-fill" cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="none" stroke="' + esc(color) + '" stroke-width="' + stroke + '" stroke-linecap="round" ' +
        'stroke-dasharray="' + c.toFixed(1) + '" stroke-dashoffset="' + fromOffset.toFixed(1) + '" transform="rotate(-90 ' + cx + ' ' + cy + ')" data-target-offset="' + offset.toFixed(1) + '"></circle>' +
      (showLabel ? '<text x="' + cx + '" y="' + (cy + 4) + '" text-anchor="middle" font-size="11" fill="' + esc(textColor || "#fff") + '" font-family="Source Serif 4, Georgia, serif">' + Math.round(pct) + '</text>' : '') +
    '</svg>';
  }
  /* Animates a masteryRing()'s stroke from empty to its target percentage --
     called after the SVG is actually in the DOM (a transition on
     stroke-dashoffset needs the "from" value painted on one frame before
     the "to" value is set on the next). */
  function animateMasteryRing(container, instant) {
    if (!container) return;
    var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    container.querySelectorAll(".mastery-ring-fill[data-target-offset]").forEach(function (circle) {
      var target = circle.getAttribute("data-target-offset");
      if (reduce || instant) { circle.style.strokeDashoffset = target; return; }
      requestAnimationFrame(function () {
        requestAnimationFrame(function () { circle.style.strokeDashoffset = target; });
      });
    });
  }

  /* One deliberate load moment for the Home stat row: numbers count up from
     zero instead of appearing static. Respects prefers-reduced-motion. */
  function animateStatCounts(scope) {
    var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var nodes = scope.querySelectorAll("[data-count]");
    nodes.forEach(function (node) {
      var target = parseInt(node.getAttribute("data-count"), 10) || 0;
      var suffix = node.getAttribute("data-suffix") || "";
      if (reduced || !target) { node.textContent = target + suffix; return; }
      var start = null, dur = 650;
      function step(ts) {
        if (start === null) start = ts;
        var p = Math.min(1, (ts - start) / dur);
        var eased = 1 - Math.pow(1 - p, 3);
        node.textContent = Math.round(target * eased) + suffix;
        if (p < 1) requestAnimationFrame(step);
      }
      requestAnimationFrame(step);
    });
  }

  /* ---------- HOME ---------- */
  var HOME_FILTERS = [
    { id: "all", label: "All tracks" },
    { id: "core", label: "Core clerkship" },
    { id: "subspecialty", label: "Subspecialties" },
    { id: "atlas", label: "Atlas & high-yield tools" }
  ];
  var homeFilter = "all";
  var homeFilterIndicatorResizeHandler = null;

  function applyHomeFilter(grid, list) {
    [grid, list].forEach(function (container) {
      if (!container) return;
      container.querySelectorAll(".tile, .feature-row").forEach(function (el) {
        var show = homeFilter === "all" || el.dataset.category === homeFilter;
        el.style.display = show ? "" : "none";
      });
    });
    if (grid && grid._tgLayout) grid._tgLayout();
  }

  /* Glides the filter-bar's background pill behind whichever tab is active
   * -- measured (not hardcoded) so it works with any label/count width and
   * survives reflow (also called on window resize). Positioned with
   * left/top rather than transform so it still lands correctly if the bar
   * wraps to a second line on a narrow screen. */
  function moveFilterIndicator(bar) {
    var indicator = bar.querySelector(".filter-pill-indicator");
    var activePill = bar.querySelector(".filter-pill.active");
    if (!indicator || !activePill) return;
    placeIndicator(indicator, activePill.offsetLeft, activePill.offsetTop, activePill.offsetWidth, activePill.offsetHeight);
  }
  /* Slides a pill/underline with transform (not left/top). The first placement skips the transition. */
  function placeIndicator(ind, x, y, w, hgt) {
    var first = !ind._placed;
    if (first) ind.style.transition = "none";
    if (w != null) ind.style.width = w + "px";
    if (hgt != null) ind.style.height = hgt + "px";
    ind.style.transform = "translate(" + x + "px," + y + "px)";
    if (first) { void ind.offsetWidth; ind.style.transition = ""; if (w > 0 || w == null) ind._placed = true; }
  }

  /* Re-triggers a staggered fade-in-up on whichever tiles/rows are visible
   * after a filter switch (inline animation-delay per visible index, since
   * nth-child delays defined in CSS can't skip elements hidden by the
   * previous filter). */
  function restaggerHomeGrid(grid, list) {
    [grid, list].forEach(function (container) {
      if (!container) return;
      var visible = Array.prototype.filter.call(container.querySelectorAll(".tile, .feature-row"), function (el) {
        return el.style.display !== "none";
      });
      visible.forEach(function (el, i) {
        el.classList.remove("filter-pop");
        void el.offsetWidth; /* force reflow so the animation restarts */
        el.style.animationDelay = Math.min(i * 30, 240) + "ms";
        el.classList.add("filter-pop");
      });
    });
  }

  /* Home showcase under the hero: a slow marquee of every track (links) and a
   * panel that cycles through real cards from the deck, question then answer. */
  function buildHomeShowcase(root, mods) {
    var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var pool = [];
    mods.forEach(function (m) {
      (m.cards || []).forEach(function (c) {
        var q = stripHtml(c.front), a = stripHtml(c.back);
        if (q.length >= 25 && q.length <= 120 && a.length >= 8 && a.length <= 130) pool.push({ track: m.trackName || m.title, q: q, a: a });
      });
    });
    if (pool.length < 3) return;
    var picks = [];
    while (picks.length < 8 && pool.length) picks.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
    var peek = h(
      '<section class="home-peek" aria-label="Sample flashcards">' +
        '<div class="peek-card" role="button" tabindex="0" aria-live="polite">' +
          '<span class="peek-tag"></span><div class="peek-text"></div><small class="peek-hint"></small>' +
        '</div><button type="button" class="peek-skip">Next card &rarr;</button></section>'
    );
    var card = peek.querySelector(".peek-card"), tag = peek.querySelector(".peek-tag"),
        txt = peek.querySelector(".peek-text"), hint = peek.querySelector(".peek-hint");
    var idx = 0, showA = false, paused = false, lastTap = 0;
    function paint() {
      var p = picks[idx];
      tag.textContent = p.track;
      txt.textContent = showA ? p.a : p.q;
      hint.textContent = showA ? "Answer" : "Tap to reveal";
      card.classList.toggle("is-answer", showA);
    }
    var busy = false;
    function swap(fn) {
      if (reduce) { fn(); paint(); return; }
      if (busy) return;
      busy = true;
      txt.classList.add("out");
      setTimeout(function () { fn(); paint(); txt.classList.remove("out"); busy = false; }, 320);
    }
    function step() { swap(function () { if (!showA) showA = true; else { showA = false; idx = (idx + 1) % picks.length; } }); }
    card.addEventListener("click", function () { lastTap = Date.now(); step(); });
    peek.querySelector(".peek-skip").addEventListener("click", function () {
      lastTap = Date.now();
      swap(function () { showA = false; idx = (idx + 1) % picks.length; });
    });
    card.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); card.click(); } });
    ["mouseenter", "focusin"].forEach(function (ev) { card.addEventListener(ev, function () { paused = true; }); });
    ["mouseleave", "focusout"].forEach(function (ev) { card.addEventListener(ev, function () { paused = false; }); });
    paint();
    if (!reduce) {
      var timer = setInterval(function () {
        if (!document.body.contains(peek)) { clearInterval(timer); return; }
        if (!paused && !document.hidden && Date.now() - lastTap > 3000) step();
      }, 4200);
    }
    var jumpRow = buildJumpRow();
    var sec1 = h('<section class="home-sec home-sec-1"></section>');
    if (jumpRow) sec1.appendChild(jumpRow);
    (root.querySelector(".hl-side") || sec1).appendChild(peek);
    root.appendChild(sec1);
  }

  /* Thin grid lines between the home tiles. They sit in the gaps, grow outward
   * from the middle of the grid, and are driven by scroll position so the
   * whole grid is ruled by the time it has scrolled into view. Positions are
   * measured from the visible tiles, so filters and the centered last row
   * are handled. Drawn complete (no scroll link) for reduced motion. */
  function initTileGridLines(grid) {
    var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var layer = document.createElement("div");
    layer.className = "tg-lines"; layer.setAttribute("aria-hidden", "true");
    grid.appendChild(layer);
    var lines = [];
    function update() {
      var r = grid.getBoundingClientRect(), vh = window.innerHeight || 800;
      var p = reduce ? 1 : Math.min(1, Math.max(0, (vh * 0.92 - r.top) / Math.max(1, Math.min(r.height, vh * 0.9))));
      lines.forEach(function (l) {
        var t = reduce ? 1 : Math.min(1, Math.max(0, (p - l.rank * 0.6) / 0.4));
        l.el.style.transform = (l.kind === "h" ? "scaleX(" : "scaleY(") + t + ")";
        l.el.style.opacity = t > 0 ? "1" : "0";
      });
    }
    function layout() {
      layer.innerHTML = ""; lines = [];
      var tiles = Array.prototype.filter.call(grid.querySelectorAll(".tile"), function (t) {
        return t.style.display !== "none" && t.offsetParent !== null;
      });
      if (tiles.length < 2) return;
      var gap = parseFloat(getComputedStyle(grid).columnGap) || 18;
      var rows = [];
      tiles.forEach(function (t) {
        var last = rows[rows.length - 1];
        if (last && Math.abs(last.top - t.offsetTop) < 4) last.items.push(t); else rows.push({ top: t.offsetTop, items: [t] });
      });
      rows.forEach(function (r) {
        r.bottom = Math.max.apply(null, r.items.map(function (t) { return t.offsetTop + t.offsetHeight; }));
      });
      var minL = Math.min.apply(null, tiles.map(function (t) { return t.offsetLeft; }));
      var maxR = Math.max.apply(null, tiles.map(function (t) { return t.offsetLeft + t.offsetWidth; }));
      var cx = (minL + maxR) / 2, cy = (rows[0].top + rows[rows.length - 1].bottom) / 2;
      function add(kind, x, y, len) {
        var d = document.createElement("i");
        d.className = "tg-line " + kind;
        if (kind === "h") { d.style.left = minL + "px"; d.style.top = y + "px"; d.style.width = (maxR - minL) + "px"; }
        else { d.style.left = x + "px"; d.style.top = y + "px"; d.style.height = len + "px"; }
        layer.appendChild(d);
        var mx = kind === "h" ? cx : x, my = kind === "h" ? y : y + len / 2;
        lines.push({ el: d, kind: kind, dist: Math.sqrt((mx - cx) * (mx - cx) + (my - cy) * (my - cy)) });
      }
      for (var i = 1; i < rows.length; i++) add("h", 0, (rows[i - 1].bottom + rows[i].top) / 2, 0);
      rows.forEach(function (r, ri) {
        var y0 = r.top - (ri > 0 ? gap / 2 : 0), y1 = r.bottom + (ri < rows.length - 1 ? gap / 2 : 0);
        for (var k = 1; k < r.items.length; k++) {
          var a = r.items[k - 1], b = r.items[k];
          add("v", (a.offsetLeft + a.offsetWidth + b.offsetLeft) / 2, y0, y1 - y0);
        }
      });
      lines.sort(function (a, b) { return a.dist - b.dist; });
      lines.forEach(function (l, i) { l.rank = i / Math.max(1, lines.length - 1); });
      update();
    }
    grid._tgLayout = layout;
    var tick = false;
    function onScroll() {
      if (!document.body.contains(grid)) { window.removeEventListener("scroll", onScroll); window.removeEventListener("resize", layout); return; }
      if (tick) return; tick = true;
      (window.requestAnimationFrame || setTimeout)(function () { tick = false; update(); });
    }
    if (!reduce) window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", layout);
    if (window.ResizeObserver) new ResizeObserver(layout).observe(grid);
    (window.requestAnimationFrame || setTimeout)(layout);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(layout);
  }

  /* ---------- progress history, daily goal, today's plan ---------- */
  function localDayKey(d) {
    d = d || new Date();
    return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2);
  }
  function lsGet(key, fallback) {
    try { var v = JSON.parse(localStorage.getItem(key)); return v == null ? fallback : v; } catch (e) { return fallback; }
  }
  function lsSet(key, val) { try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) {} }

  /* A daily mastery snapshot per track, so the hero can say what moved this week. */
  function recordMasterySnapshot() {
    var snap = {};
    var all = aggregateStats(window.JEFFENT.modules);
    snap.all = all.total ? Math.round((all.mastered / all.total) * 100) : 0;
    TRACKS.forEach(function (t) {
      var mods = modulesFor(t.id);
      if (!mods.length) return;
      var a = aggregateStats(mods);
      snap[t.id] = a.total ? Math.round((a.mastered / a.total) * 100) : 0;
    });
    var hist = lsGet("jeffent.masteryHist", {});
    hist[localDayKey()] = snap;
    var keys = Object.keys(hist).sort();
    while (keys.length > 45) delete hist[keys.shift()];
    lsSet("jeffent.masteryHist", hist);
    return { hist: hist, today: snap };
  }
  /* Change since the oldest snapshot that is 2 to 14 days old. Null until there is history. */
  function masteryDeltas(info) {
    var now = Date.now(), best = null, bestAge = -1;
    Object.keys(info.hist).forEach(function (k) {
      var age = (now - new Date(k + "T12:00:00").getTime()) / 86400000;
      if (age >= 1.5 && age <= 14.5 && age > bestAge) { best = info.hist[k]; bestAge = age; }
    });
    if (!best) return null;
    var out = {};
    Object.keys(info.today).forEach(function (k) { if (best[k] != null) out[k] = info.today[k] - best[k]; });
    return out;
  }

  var PLAN_FOCUS_KEY = "jeffent.plan.focus", PLAN_DONE_KEY = "jeffent.plan.done";
  function planDone() {
    var d = lsGet(PLAN_DONE_KEY, null);
    return d && d.day === localDayKey() ? d.items || {} : {};
  }
  function planToggle(id) {
    var items = planDone();
    if (items[id]) delete items[id]; else items[id] = 1;
    lsSet(PLAN_DONE_KEY, { day: localDayKey(), items: items });
  }
  function planFocusTracks() {
    return TRACKS.filter(function (t) { return (t.category === "core" || t.category === "subspecialty") && modulesFor(t.id).length; });
  }
  /* Today's plan from existing data only: due cards first, then the next unread notes, then one case. */

  /* ---------- "New in ENT literature" (data/research.json, built weekly by
     scripts/fetch-research.js from PubMed). Titles and links only. ---------- */
  function buildResearchFeed(root) {
    if (!window.fetch) return;
    var sec = h('<section class="home-sec research-sec" aria-labelledby="researchHead" hidden></section>');
    root.appendChild(sec);
    window.fetch("data/research.json", { cache: "no-cache" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
      if (!d || !d.items || !d.items.length || !document.body.contains(sec)) return;
      var items = d.items, SHOW = 5, expanded = false;
      var months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
      function fmt(iso) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || ""); return m ? months[+m[2] - 1] + " " + (+m[3]) : ""; }
      var upd = fmt(d.updated);
      sec.innerHTML = '<div class="section-head"><h2 id="researchHead">New in ENT literature</h2>' + (upd ? '<span class="research-upd mono">Updated ' + esc(upd) + '</span>' : '') + '</div>' +
        '<ul class="research-list"></ul><div class="research-foot"><button type="button" class="research-more"></button>' +
        '<span class="research-src">From PubMed</span></div>';
      var ul = sec.querySelector(".research-list"), more = sec.querySelector(".research-more");
      function paint() {
        ul.innerHTML = "";
        items.slice(0, expanded ? items.length : SHOW).forEach(function (it, i) {
          var d = /^(\d{4})-(\d{2})-(\d{2})/.exec(it.date || "");
          var cite = d ? d[1] + " " + months[+d[2] - 1] + " " + (+d[3]) : "";
          ul.appendChild(h('<li class="research-item" data-type="' + esc(String(it.type).split(" ")[0].toLowerCase()) + '"><span class="research-type">' + esc(it.type) + '</span><div class="research-body">' +
            '<a class="research-title" href="' + esc(it.url) + '" target="_blank" rel="noopener noreferrer">' + esc(it.title) + '</a>' +
            (it.authors ? '<div class="research-auth">' + esc(it.authors) + '</div>' : '') +
            '<div class="research-cit"><span class="research-journal">' + esc(it.journal) + '</span> · ' + esc(cite) + ' · PMID ' + esc(it.pmid) + '</div></div></li>'));
        });
        more.textContent = expanded ? "Show fewer" : "Show all " + items.length;
        more.hidden = items.length <= SHOW;
        more.setAttribute("aria-expanded", expanded ? "true" : "false");
      }
      more.addEventListener("click", function () { expanded = !expanded; paint(); });
      paint();
      sec.hidden = false;
    }).catch(function () {});
  }

  /* The Home count-ups and ring draws play once per calendar day (plan 004). */
  function homeIntroSeen() {
    var key = "jeffent.homeIntro", day = localDayKey();
    try {
      if (localStorage.getItem(key) === day) return true;
      localStorage.setItem(key, day);
    } catch (e) {}
    return false;
  }
  function renderHome() {
    var allMods = window.JEFFENT.modules;
    var agg = aggregateStats(allMods);
    var pct = agg.total ? Math.round((agg.mastered / agg.total) * 100) : 0;
    var reviewedCount = allMods.filter(isReviewed).length;
    var streak = getStreak();
    var seenIntro = homeIntroSeen();
    var snapInfo = recordMasterySnapshot();
    var deltas = masteryDeltas(snapInfo);
    var deltaChip = "";
    if (deltas && deltas.all != null && deltas.all !== 0) deltaChip = '<span class="bento-delta ' + (deltas.all > 0 ? "up" : "down") + '">Mastery ' + (deltas.all > 0 ? "up " : "down ") + Math.abs(deltas.all) + '% this week</span>';
    var insightLine = "";
    (function () {
      var bestT = null, bestD = 0;
      if (deltas) TRACKS.forEach(function (t) { if (deltas[t.id] != null && deltas[t.id] > bestD) { bestD = deltas[t.id]; bestT = t; } });
      if (bestT) {
        var due = aggregateStats(modulesFor(bestT.id)).due;
        insightLine = esc(bestT.name.split(",")[0]) + " up " + bestD + "% this week." + (due ? " " + due + " card" + (due === 1 ? "" : "s") + " due." : "");
      } else if (agg.seen === 0) {
        insightLine = "";
      } else if (agg.due > 0) {
        var top = TRACKS.map(function (t) { return { t: t, due: aggregateStats(modulesFor(t.id)).due }; }).sort(function (a, b) { return b.due - a.due; })[0];
        insightLine = top && top.due ? "Most cards are due in " + esc(top.t.name.split(",")[0]) + ": " + top.due + "." : "";
      } else { insightLine = "Nothing due. Read a note or work a case."; }
    })();

    var root = el("screen-home");
    root.innerHTML = "";
    root.classList.toggle("is-new", agg.seen === 0);
    var heroSec = h('<section class="home-hero-sec" aria-label="Daily review"></section>');

    /* Unified bento dashboard: a single dark hero card holds the queue CTA,
     * streak, a horizontally swipeable rack of every subspecialty with cards
     * due, and the mastery ring + due-today stat -- replacing the earlier
     * "hero beside two light stat tiles" split so mastery/due-today read as
     * part of the same at-a-glance panel instead of separate boxes. */
    var bento = h('<div class="home-bento"></div>');
    var activity7 = window.SRS.dailyActivity(7);
    var weakN = aggregateWeakCards().length + pqMissCount();

    var heroTile = h(
      '<div class="bento-tile bento-hero bento-hero-unified">' +
        '<div class="bento-hero-top">' +
          '<div class="bento-hero-copy">' +
            '<h1 class="bento-hero-title">Focus Queue</h1>' +
            '<div class="bento-hero-sub">' + (agg.seen === 0 ? agg.total + ' cards to learn across ' + allMods.length + ' modules.' : agg.due + ' card' + (agg.due === 1 ? '' : 's') + ' due across ' + allMods.length + ' modules.') + deltaChip + '</div>' +
            (insightLine ? '<div class="bento-hero-insight">' + insightLine + '</div>' : '') +
          '</div>' +
          '<div class="bento-streak-chip" data-dash="streak" role="button" tabindex="0" aria-label="' + (streak ? streak + '-day study streak. ' : 'No study streak yet. ') + 'Show daily review activity.">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a6 6 0 1 1-12 0c0-1.088.348-2.05.5-2.5"/></svg>' +
            (streak ? '<span><span data-count="' + streak + '">0</span>-day streak</span>' : '<span>No streak yet</span>') +
          "</div>" +
        "</div>" +
        '<div class="bento-hero-metrics">' +
          '<button type="button" class="bento-metric bento-metric-mastery" aria-label="Overall mastery ' + pct + ' percent. ' + reviewedCount + ' of ' + allMods.length + ' modules reviewed. Open curriculum roadmap.">' +
            '<span class="bento-metric-ring">' + masteryRing(pct, "#9fc1ff", 46, false, "rgba(255,255,255,.16)") + '</span>' +
            '<span class="bento-metric-copy">' +
              '<span class="bento-metric-value" data-count="' + pct + '" data-suffix="%">0%</span>' +
              '<span class="bento-metric-label">Overall mastery</span>' +
              '<span class="bento-metric-sub">' + reviewedCount + '/' + allMods.length + ' modules reviewed</span>' +
            '</span>' +
          '</button>' +
          '<div class="bento-metric-divider" aria-hidden="true"></div>' +
          '<button type="button" class="bento-metric bento-metric-weak" aria-label="' + weakN + ' area' + (weakN === 1 ? '' : 's') + ' for improvement. Open areas for improvement.">' +
            '<span class="bento-metric-copy">' +
              '<span class="bento-metric-value" data-count="' + weakN + '">0</span>' +
              '<span class="bento-metric-label">Areas for Improvement</span>' +
              '<span class="bento-metric-sub">cards + questions</span>' +
            '</span>' +
          '</button>' +
          '<div class="bento-metric-divider" aria-hidden="true"></div>' +
          '<button type="button" class="bento-metric bento-metric-due" data-dash="due" aria-label="' + agg.due + ' cards due today. Start due queue.">' +
            '<span class="bento-metric-copy">' +
              '<span class="bento-metric-value big" data-count="' + agg.due + '">0</span>' +
              '<span class="bento-metric-label">Cards due today</span>' +
            '</span>' +
            '<span class="bento-metric-spark">' + sparklineSvg(activity7, 84, 26) + '</span>' +
          '</button>' +
          '<button type="button" class="btn bento-start-btn">' + (agg.seen === 0 ? 'Start learning' : 'Start due queue (' + agg.due + ')') + ' &rarr;</button>' +
        "</div>" +
      "</div>"
    );
    heroTile.querySelector(".bento-start-btn").addEventListener("click", goStudyAll);
    var streakChip = heroTile.querySelector(".bento-streak-chip");
    wireStreakHeatmap(streakChip);

    /* Middle of the hero: a week of activity, mastery by subspecialty, and the weakest cards. */
    var panels = h('<div class="bento-panels"></div>');
    var dayLetters = ["S", "M", "T", "W", "T", "F", "S"], now = new Date(), weekTotal = 0, dailyGoal = parseInt(lsGet("jeffent.dailyGoal", 0), 10) || 0, peak = Math.max.apply(null, activity7.concat([10, dailyGoal]));
    activity7.forEach(function (v) { weekTotal += v; });
    var activeDays = activity7.filter(function (v) { return v > 0; }).length, best = Math.max.apply(null, activity7);
    var peakLabel = "best day";
    if (best > 0) {
      var bi = activity7.lastIndexOf(best), bd = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (activity7.length - 1 - bi));
      peakLabel = "peak, " + ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][bd.getDay()];
    }
    var weekLabel = weekTotal + " reviewed";
    var bars = activity7.map(function (v, i) {
      var d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (activity7.length - 1 - i));
      var md = (d.getMonth() + 1) + "/" + d.getDate();
      return '<button type="button" class="bp-col' + (i === activity7.length - 1 ? ' today' : '') + '" data-tip="' + md + ': ' + v + ' reviewed" style="--i:' + i + '">' +
        '<span class="bp-bar" style="--h:' + Math.max(4, Math.round((v / peak) * 100)) + '%"></span>' +
        '<span class="bp-day">' + dayLetters[d.getDay()] + '<b>' + md + '</b></span></button>';
    }).join("");
    var cp = h(
      '<section class="bento-panel bp-activity"><header><h3>Last 7 days</h3><span class="bp-figure">' + weekLabel + '</span></header>' +
      '<div class="bp-chart" role="group" aria-label="Cards reviewed per day over the last 7 days">' + bars + '</div>' +
      '<div class="bp-stats"><span><b>' + best + '</b> ' + peakLabel + '</span><span>' + (streak ? '<b>' + streak + '</b>-day streak' : 'No streak yet') + '</span>' +
      '<label class="bp-goal-wrap">Daily goal <input type="number" class="bp-goal-in" min="0" max="999" inputmode="numeric" value="' + (dailyGoal || "") + '" placeholder="Set" aria-label="Daily review goal"></label></div></section>'
    );
    var chartEl = cp.querySelector(".bp-chart");
    function placeGoal() {
      var g = parseInt(cp.querySelector(".bp-goal-in").value, 10) || 0;
      var line = chartEl.querySelector(".bp-goalline");
      if (!g) { if (line) line.remove(); return; }
      if (!line) { line = h('<i class="bp-goalline" aria-hidden="true"><em></em></i>'); chartEl.appendChild(line); }
      var pk = Math.max.apply(null, activity7.concat([10, g]));
      line.style.setProperty("--g", (g / pk).toFixed(3));
      line.firstChild.textContent = "Goal " + g;
    }
    placeGoal();
    cp.querySelector(".bp-goal-in").addEventListener("change", function () {
      var g = Math.max(0, Math.min(999, parseInt(this.value, 10) || 0));
      this.value = g || "";
      lsSet("jeffent.dailyGoal", g);
      renderHome();
    });
    var fig = cp.querySelector(".bp-figure");
    cp.querySelectorAll(".bp-col").forEach(function (c) {
      function on() { fig.textContent = c.getAttribute("data-tip"); cp.classList.add("is-scrubbing"); }
      function off() { fig.textContent = weekLabel; cp.classList.remove("is-scrubbing"); }
      c.addEventListener("mouseenter", on); c.addEventListener("focus", on);
      c.addEventListener("mouseleave", off); c.addEventListener("blur", off);
    });
    /* Week wheel: one segment per day, filled when that day had a review. */
    var SEG = 2 * Math.PI * 40 / 7;
    var wheel = h('<div class="bp-wheel"><svg viewBox="0 0 100 100" role="img" aria-label="' + activeDays + ' of the last 7 days active">' +
      activity7.map(function (v, i) {
        return '<circle cx="50" cy="50" r="40" fill="none" stroke-width="10" class="bp-seg' + (v > 0 ? ' on' : '') + '" stroke-dasharray="' + (SEG - 3).toFixed(1) + ' ' + (SEG * 7 - SEG + 3).toFixed(1) + '" stroke-dashoffset="' + (-SEG * i).toFixed(1) + '" transform="rotate(-90 50 50)"/>';
      }).join("") +
      '<text x="50" y="52" text-anchor="middle" class="bp-wheel-n">' + activeDays + '/7</text><text x="50" y="66" text-anchor="middle" class="bp-wheel-l">days</text></svg></div>');
    var week = h('<div class="bp-week"></div>');
    cp.insertBefore(week, chartEl);
    week.appendChild(wheel);
    week.appendChild(chartEl);

    if (seenIntro) {
      heroSec.classList.add("home-static");
      cp.classList.add("is-in");
    } else (window.requestAnimationFrame || setTimeout)(function () {
      (window.requestAnimationFrame || setTimeout)(function () { cp.classList.add("is-in"); });
    });
    /* Lighter hero: start button on the left, a sample card on the right, the week below. */
    heroSec.classList.add("hero-light");
    var heroLeft = h('<div class="hl-left"></div>');
    heroLeft.appendChild(heroTile.querySelector(".bento-hero-top"));
    heroLeft.appendChild(heroTile.querySelector(".bento-start-btn"));
    heroLeft.appendChild(heroTile.querySelector(".bento-hero-metrics"));
    var heroSide = h('<div class="hl-side"></div>');
    panels.appendChild(cp);
    heroTile.appendChild(heroLeft);
    heroTile.appendChild(heroSide);
    heroTile.appendChild(panels);

    heroTile.querySelector(".bento-metric-mastery").addEventListener("click", goRoadmap);
    heroTile.querySelector(".bento-metric-weak").addEventListener("click", goWeakSpots);
    heroTile.querySelector(".bento-metric-due").addEventListener("click", goStudyAll);

    bento.appendChild(heroTile);
    heroSec.appendChild(bento);
    var scrollCue = h(
      '<button type="button" class="home-scroll-cue" aria-label="Scroll to study modules">' +
        '<span>Study modules</span>' +
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>' +
      '</button>'
    );
    scrollCue.addEventListener("click", function () { if (pager) pager.next(); });
    var pager = null;
    heroSec.appendChild(scrollCue);
    function hideCue() {
      var gone = (window.scrollY || document.documentElement.scrollTop) > 60;
      scrollCue.classList.toggle("is-gone", gone);
      if (!document.body.contains(heroSec)) window.removeEventListener("scroll", hideCue);
    }
    window.addEventListener("scroll", hideCue, { passive: true });
    root.appendChild(heroSec);
    if (seenIntro) {
      [].forEach.call(bento.querySelectorAll("[data-count]"), function (node) {
        node.textContent = (parseInt(node.getAttribute("data-count"), 10) || 0) + (node.getAttribute("data-suffix") || "");
      });
      animateMasteryRing(bento, true);
    } else {
      animateStatCounts(bento);
      animateMasteryRing(bento);
    }
    buildHomeShowcase(root, allMods);

    var sectionHead = h(
      '<div class="section-head feed-head"><h2>Browse by subspecialty</h2>' +
        '<div class="home-view-toggle" role="group" aria-label="Layout">' +
          '<button type="button" class="hv-btn" data-view="grid" aria-label="Grid view" data-tip="Grid">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="8" height="8" rx="1.5"/><rect x="13" y="3" width="8" height="8" rx="1.5"/><rect x="3" y="13" width="8" height="8" rx="1.5"/><rect x="13" y="13" width="8" height="8" rx="1.5"/></svg>' +
          '</button>' +
          '<button type="button" class="hv-btn" data-view="list" aria-label="Scroll view" data-tip="Scroll">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 6h13M8 12h13M8 18h13"/><path d="M3 6h.01M3 12h.01M3 18h.01"/></svg>' +
          '</button>' +
        '</div>' +
      '</div>'
    );
    var sec2 = h('<section class="home-sec home-sec-2"></section>');
    sec2.appendChild(sectionHead);

    var filterBar = h('<div class="filter-bar filter-bar-sliding"><i class="filter-pill-indicator"></i></div>');
    var grid = h('<div class="tile-grid"></div>');
    var list = h('<div class="feature-list"></div>');
    var activeTrackCount = TRACKS.filter(function (t) { return modulesFor(t.id).length > 0; }).length;
    HOME_FILTERS.forEach(function (f) {
      var count = f.id === "all" ? activeTrackCount :
        TRACKS.filter(function (t) { return modulesFor(t.id).length > 0 && (t.category || "subspecialty") === f.id; }).length;
      var pill = h(
        '<button type="button" class="filter-pill' + (f.id === homeFilter ? ' active' : '') + '" data-filter="' + f.id + '">' +
          esc(f.label) + '<span class="filter-pill-count">' + count + '</span>' +
        '</button>'
      );
      pill.addEventListener("click", function () {
        homeFilter = f.id;
        filterBar.querySelectorAll(".filter-pill").forEach(function (p) { p.classList.toggle("active", p.getAttribute("data-filter") === homeFilter); });
        moveFilterIndicator(filterBar);
        applyHomeFilter(grid, list);
        restaggerHomeGrid(grid, list);
      });
      filterBar.appendChild(pill);
    });
    sec2.appendChild(filterBar);
    root.appendChild(sec2);
    moveFilterIndicator(filterBar);
    if (homeFilterIndicatorResizeHandler) window.removeEventListener("resize", homeFilterIndicatorResizeHandler);
    homeFilterIndicatorResizeHandler = function () { moveFilterIndicator(filterBar); };
    /* The bar is still detached (all offsets 0) when it is first measured above, so measure again once it is laid out and the web fonts have settled. */
    requestAnimationFrame(function () { moveFilterIndicator(filterBar); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { moveFilterIndicator(filterBar); });
    window.addEventListener("resize", homeFilterIndicatorResizeHandler);

    TRACKS.forEach(function (t) {
      var mods = modulesFor(t.id);
      var cardCount = mods.reduce(function (n, m) { return n + (m.cards || []).length; }, 0);
      var s = aggregateStats(mods);
      var tpct = s.total ? Math.round((s.mastered / s.total) * 100) : 0;
      var disabled = mods.length === 0;
      var category = t.category || "subspecialty";
      var chipLabel = category === "core" ? "core" : category === "atlas" ? "tool" : "specialty";
      var chip = disabled ? '<span class="chip">coming soon</span>' : '<span class="chip">' + chipLabel + '</span>';
      var meta = disabled ? 'No modules yet' : contentCountLabel(mods, cardCount);
      var tileStyle = t.color ? ' style="--track-color:' + t.color + '"' : "";
      var tile = h(
        '<button class="tile" type="button" data-category="' + category + '"' + tileStyle + (disabled ? ' disabled aria-disabled="true"' : '') + '>' +
          '<div class="tile-banner">' + trackBadge(t, "tile-icon", 21) + chip + '</div>' +
          '<div class="tile-body">' +
            '<h3>' + esc(t.name) + '</h3>' +
            '<div class="meta">' + meta + '</div>' +
            '<div class="bar"><i style="width:' + tpct + '%"></i></div>' +
          '</div>' +
        '</button>'
      );
      if (!disabled) tile.addEventListener("click", function () { goTrack(t.id); });
      grid.appendChild(tile);
    });
    sec2.appendChild(grid);
    initTileGridLines(grid);

    TRACKS.forEach(function (t) {
      var mods = modulesFor(t.id);
      var cardCount = mods.reduce(function (n, m) { return n + (m.cards || []).length; }, 0);
      var s = aggregateStats(mods);
      var tpct = s.total ? Math.round((s.mastered / s.total) * 100) : 0;
      var disabled = mods.length === 0;
      var category = t.category || "subspecialty";
      var rowStyle = t.color ? ' style="--track-color:' + t.color + '"' : "";
      var anchors = topicAnchors(mods[0]);
      var row = h(
        '<button class="feature-row" type="button" data-category="' + category + '" data-track="' + t.id + '"' + rowStyle + (disabled ? ' disabled aria-disabled="true"' : '') + '>' +
          trackBadge(t, "fr-icon", 24) +
          '<div class="fr-body">' +
            '<h3>' + esc(t.name) + '</h3>' +
            (disabled ? '<div class="fr-anchors">Coming soon</div>' : '<div class="fr-anchors">' + esc(anchors || (mods.length + ' module' + (mods.length === 1 ? '' : 's') + ' · ' + contentCountLabel(mods, cardCount))) + '</div>') +
          '</div>' +
          (disabled ? '' :
            '<div class="fr-stats">' +
              '<div class="fr-progress"><div class="fr-pct">' + tpct + '% mastered</div><div class="bar"><i style="width:' + tpct + '%"></i></div></div>' +
              '<span class="fr-pill">' + s.due + ' due</span>' +
              '<span class="fr-cta">Study module &rarr;</span>' +
            '</div>'
          ) +
        '</button>'
      );
      if (!disabled) row.addEventListener("click", function () { goTrack(t.id); });
      list.appendChild(row);
    });
    sec2.appendChild(list);
    applyHomeFilter(grid, list);
    buildResearchFeed(root);
    initHomeScrollspy(list, filterBar);

    var viewMode = loadHomeViewMode();
    function applyHomeViewMode() {
      grid.hidden = viewMode !== "grid";
      list.hidden = viewMode !== "list";
      sectionHead.querySelectorAll(".hv-btn").forEach(function (b) {
        var active = b.getAttribute("data-view") === viewMode;
        b.classList.toggle("active", active);
        b.setAttribute("aria-pressed", active ? "true" : "false");
      });
    }
    sectionHead.querySelectorAll(".hv-btn").forEach(function (b) {
      b.addEventListener("click", function () {
        viewMode = b.getAttribute("data-view");
        saveHomeViewMode(viewMode);
        applyHomeViewMode();
        restaggerHomeGrid(grid, list);
      });
    });
    applyHomeViewMode();
    /* The filter/view-mode switches already restagger the grid on change
       (see restaggerHomeGrid() above); this makes the very first paint of
       Home use the same per-tile cascade instead of the whole grid fading
       in as one block. */
    restaggerHomeGrid(grid, list);
    buildHomeHub(root);
  }

  /* Progress tab: a board of tiles drawn only from this browser's own review history. */
  function buildProgressBoard(pane, week, chip) {
    var DAY = 86400000, start = new Date(); start.setHours(0, 0, 0, 0);
    var mods = window.JEFFENT.modules, all = aggregateStats(mods);
    var count = { fresh: 0, learning: 0, review: 0, mastered: 0 }, ahead = [0, 0, 0, 0, 0, 0, 0], weak = 0;
    mods.forEach(function (m) {
      weak += window.SRS.weakCards(m.id, m.cards || []).length;
      (m.cards || []).forEach(function (c) {
        var i = window.SRS.cardInfo(m.id, c.id);
        if (i.status === "suspended") return;
        if (i.status === "new") { count.fresh++; return; }
        count[i.box >= 5 ? "mastered" : i.status]++;
        var d = Math.max(0, Math.floor((i.due - start.getTime()) / DAY));
        if (d < 7) ahead[d]++;
      });
    });
    var month = window.SRS.dailyActivity(30), goal = parseInt(lsGet("jeffent.dailyGoal", 0), 10) || 0;
    var sum = function (a) { return a.reduce(function (x, y) { return x + y; }, 0); };
    var dateAt = function (offset) { var d = new Date(start.getTime() + offset * DAY + DAY / 2); return (d.getMonth() + 1) + "/" + d.getDate(); };

    function tile(cls, title, body) { return h('<section class="pt ' + cls + '"><h3>' + title + '</h3>' + body + '</section>'); }

    function line(vals) {
      var top = Math.max.apply(null, vals.concat(4, goal));
      var mark = goal ? (96 - goal / top * 90).toFixed(1) : null;
      var pts = vals.map(function (v, i) { return (i * 300 / (vals.length - 1)).toFixed(1) + "," + (96 - v / top * 90).toFixed(1); }).join(" ");
      return '<svg class="pt-line" viewBox="0 0 300 100" preserveAspectRatio="none" role="img" aria-label="' + sum(vals) + ' reviews in the last 30 days">' +
        '<polygon points="0,100 ' + pts + ' 300,100"/><polyline points="' + pts + '"/>' +
        (mark ? '<line class="pt-goal" x1="0" x2="300" y1="' + mark + '" y2="' + mark + '"/>' : "") + '</svg>' +
        '<div class="pt-axis"><span>' + dateAt(1 - vals.length) + '</span><span>' + dateAt(0) + '</span></div>';
    }
    function dots(vals, offset, unit) {
      var top = Math.max.apply(null, vals.concat(1));
      return '<div class="pt-dots">' + vals.map(function (v, i) {
        var n = v ? Math.max(1, Math.round(v / top * 6)) : 0, col = "";
        for (var k = 0; k < Math.max(1, n); k++) col += '<i' + (n ? '' : ' class="off"') + '></i>';
        return '<span data-tip="' + dateAt(i + offset) + ': ' + v + ' ' + unit + '">' + col + '</span>';
      }).join("") + '</div>';
    }

    var total = count.fresh + count.learning + count.review + count.mastered;
    var parts = [["Mastered", count.mastered, "var(--pt-mastered, var(--home-green))"], ["In review", count.review, "var(--accent)"], ["Learning", count.learning, "#e0a030"], ["New", count.fresh, "var(--line)"]];
    var at = 0;
    var stops = parts.map(function (x) {
      var from = at; at += total ? x[1] / total * 100 : 0;
      return x[2] + " " + from.toFixed(2) + "% " + at.toFixed(2) + "%";
    }).join(", ");

    var board = h('<div class="pboard"></div>');
    board.appendChild(tile("pt-trend", "Reviews, last 30 days", '<div class="pt-big">' + sum(month) + '</div>' + line(month)));

    var tracks = tile("pt-tracks", "Mastery", '<div class="pt-big">' + (all.total ? Math.round(all.mastered / all.total * 100) : 0) + '%</div><div class="pt-icons"></div>');
    var icons = tracks.querySelector(".pt-icons");
    TRACKS.forEach(function (t) {
      var st = aggregateStats(modulesFor(t.id));
      if (!st.total) return;
      var pc = Math.round(st.mastered / st.total * 100);
      var cell = h('<button type="button" class="pt-icon"' + (t.color ? ' style="--track-color:' + t.color + '"' : '') + ' aria-label="' + esc(t.name) + ', ' + pc + '% mastered" data-tip="' + esc(t.name) + '">' +
        trackBadge(t, "", 20) + '<em>' + pc + '%</em><i><b style="width:' + pc + '%"></b></i></button>');
      cell.addEventListener("click", function () { goTrack(t.id); });
      icons.appendChild(cell);
    });
    board.appendChild(tracks);

    board.appendChild(tile("pt-status", "Cards",
      '<div class="pt-wheelrow"><div class="pt-wheel" style="background:conic-gradient(' + stops + ')"><span><b>' + total + '</b>cards</span></div>' +
      '<ul>' + parts.map(function (x) { return '<li><i style="background:' + x[2] + '"></i>' + x[0] + '<b>' + x[1] + '</b></li>'; }).join("") + '</ul></div>'));

    var goalBox = week && week.querySelector(".bp-goal-wrap");
    if (goalBox) board.querySelector(".pt-trend").appendChild(goalBox);

    board.appendChild(tile("pt-two", "Due, next 7 days", '<div class="pt-big">' + sum(ahead) + '</div>' + dots(ahead, 0, "due")));

    var focus = h('<button type="button" class="pt pt-weak"><h3>Areas for improvement</h3><div class="pt-big">' + weak + '</div><span>Review &rarr;</span></button>');
    focus.addEventListener("click", goWeakSpots);
    board.appendChild(focus);

    if (chip) pane.appendChild(chip);
    pane.classList.add("hero-light");
    pane.appendChild(board);
  }

  /* Today's plan from existing data only: due cards first, then the next unread notes, then one case. */
  function buildPlanItems(focus) {
    var mods = focus === "all" ? window.JEFFENT.modules.filter(function (m) { var t = trackById(m.track); return t && (t.category === "core" || t.category === "subspecialty"); }) : modulesFor(focus);
    var items = [];
    var due = aggregateStats(mods).due;
    if (due > 0) {
      items.push({ id: "due:" + focus, label: "Review " + due + " due card" + (due === 1 ? "" : "s"), sub: focus === "all" ? "Across all modules" : esc((trackById(focus) || {}).name || ""), go: function () { if (focus === "all") goStudyAll(); else goTrack(focus); } });
    }
    var notes = 0;
    mods.forEach(function (m) {
      var list = (m.anatomy && m.anatomy.notes) || [];
      for (var i = 0; i < list.length && notes < 2; i++) {
        if (isLessonLearned(m.id, { kind: "note", index: i })) continue;
        (function (mod, idx, n) {
          items.push({ id: "note:" + mod.id + ":" + idx, label: "Read " + n.title, sub: esc(mod.title) + " &middot; ~" + noteMinutes(n.html) + " min read", go: function () { openNote(mod.id, idx); } });
        })(m, i, list[i]);
        notes++;
        break;
      }
    });
    var withCases = mods.filter(function (m) { return (m.cases || []).length; });
    if (withCases.length) {
      var day = Math.floor(Date.now() / 86400000);
      var cm = withCases[day % withCases.length];
      var ci = day % cm.cases.length;
      items.push({ id: "case:" + cm.id + ":" + ci, label: "Case " + (ci + 1) + ": " + (cm.cases[ci].preview || teaserOf(cm.cases[ci].stem, 70)), sub: esc(cm.title) + " &middot; " + (cm.cases[ci].prompts || []).length + " questions", go: function () { openCase(cm.id, ci); } });
    }
    return items;
  }
  function buildPlanPanel() {
    var panel = h('<section class="bento-panel bp-planpanel"><header><h3>Today\'s plan</h3></header><div class="plan-chips" role="group" aria-label="Focus area"></div><div class="plan-body"></div></section>');
    var chipsEl = panel.querySelector(".plan-chips"), body = panel.querySelector(".plan-body");
    var focus = lsGet(PLAN_FOCUS_KEY, null);
    var options = [{ id: "all", name: "All" }].concat(planFocusTracks().map(function (t) { return { id: t.id, name: t.name.split(",")[0].replace(" & Neurotology", "").replace(" & Sinus", "").replace(" Oncology", "").replace(" & Trauma", "").replace(" Surgery & OSA", "").replace(" & Red Flags", "") }; }));
    function paint() {
      chipsEl.innerHTML = "";
      options.forEach(function (o) {
        var b = h('<button type="button" class="plan-chip' + (focus === o.id ? ' on' : '') + '" aria-pressed="' + (focus === o.id) + '">' + esc(o.name) + '</button>');
        b.addEventListener("click", function () { focus = focus === o.id ? null : o.id; lsSet(PLAN_FOCUS_KEY, focus); paint(); });
        chipsEl.appendChild(b);
      });
      body.innerHTML = "";
      if (!focus) { body.appendChild(h('<p class="plan-prompt">Pick a focus area to build today\'s plan.</p>')); return; }
      var done = planDone();
      var items = buildPlanItems(focus);
      if (!items.length) { body.appendChild(h('<p class="plan-prompt">Nothing queued for this area.</p>')); return; }
      var left = items.filter(function (it) { return !done[it.id]; }).length;
      var list = h('<ul class="plan-list"></ul>');
      items.forEach(function (it) {
        var li = h('<li class="plan-item' + (done[it.id] ? ' done' : '') + '"><button type="button" class="plan-check" role="checkbox" aria-checked="' + !!done[it.id] + '" aria-label="Mark done"></button><button type="button" class="plan-go"><span class="plan-label">' + esc(it.label) + '</span><span class="plan-sub">' + it.sub + '</span></button></li>');
        li.querySelector(".plan-check").addEventListener("click", function () { planToggle(it.id); paint(); });
        li.querySelector(".plan-go").addEventListener("click", it.go);
        list.appendChild(li);
      });
      body.appendChild(list);
      if (!left) body.appendChild(h('<p class="plan-prompt">Plan complete for today.</p>'));
    }
    paint();
    return panel;
  }

  /* Dashboard main panel: today's rings, then the plan. */
  function buildTodayPanel() {
    var agg = aggregateStats(window.JEFFENT.modules), streak = getStreak();
    var doneToday = window.SRS.dailyActivity(1)[0] || 0, goal = doneToday + agg.due;
    var pct = agg.total ? Math.round((agg.mastered / agg.total) * 100) : 0;
    var vals = [
      { r: 96, v: goal ? doneToday / goal : 0, c: "#9fc1ff", label: "Done today", text: doneToday + " of " + goal },
      { r: 76, v: pct / 100, c: "#6fd08a", label: "Mastery", text: pct + "%" },
      { r: 56, v: Math.min(1, streak / 7), c: "#ffb020", label: "Streak", text: streak + " of 7 days" }
    ];
    var svg = '<svg class="bp-rings" viewBox="0 0 220 220" aria-hidden="true">' + vals.map(function (x) {
      var C = 2 * Math.PI * x.r, ring = '<circle cx="110" cy="110" r="' + x.r + '" fill="none" stroke-width="12"';
      return ring + ' stroke="rgba(255,255,255,.1)"/>' + ring + ' class="bp-ring" stroke="' + x.c + '" stroke-linecap="round" stroke-dasharray="' + C.toFixed(1) + '" stroke-dashoffset="' + (C * (1 - Math.max(0.02, x.v))).toFixed(1) + '" transform="rotate(-90 110 110)"/>';
    }).join("") + '<text x="110" y="112" text-anchor="middle" class="bp-ring-n">' + agg.due + '</text><text x="110" y="132" text-anchor="middle" class="bp-ring-l">due today</text></svg>';
    var panel = h('<section class="today hero-light"><h3>Today</h3><div class="today-rings">' + svg + '<ul class="bp-legend">' +
      vals.map(function (x) { return '<li><i style="background:' + x.c + '"></i><span>' + x.label + '</span><b>' + x.text + '</b></li>'; }).join("") + '</ul></div></section>');
    panel.appendChild(buildPlanPanel());
    return panel;
  }

  /* Home is one container with three tabs. The pieces are built by renderHome() and moved into place here. */
  var homeTab = "dashboard";
  function buildHomeHub(root) {
    var q = function (sel) { return root.querySelector(sel); };
    var tabs = [["dashboard", "Dashboard"], ["progress", "Progress"], ["subspecialty", "Subspecialties"]];
    var hub = h('<div class="hub"><div class="hub-tabs" role="tablist" aria-label="Home views"><i class="hub-pill" aria-hidden="true"></i>' +
      tabs.map(function (t) { return '<button type="button" role="tab" id="hubtab-' + t[0] + '" aria-controls="hub-' + t[0] + '" data-tab="' + t[0] + '">' + t[1] + '</button>'; }).join("") +
      '</div>' + tabs.map(function (t) { return '<div class="hub-pane" role="tabpanel" id="hub-' + t[0] + '" aria-labelledby="hubtab-' + t[0] + '"></div>'; }).join("") + '</div>');
    var dash = hub.querySelector("#hub-dashboard"), prog = hub.querySelector("#hub-progress"), subs = hub.querySelector("#hub-subspecialty");

    var top = q(".bento-hero-top"), start = q(".bento-start-btn"), peek = q(".home-peek"), jump = q(".jump-row");
    var metrics = q(".bento-hero-metrics"), week = q(".bp-activity"), sec2 = q(".home-sec-2"), feed = q(".research-sec");
    var chip = top && top.querySelector(".bento-streak-chip");

    var grid = h('<div class="hub-grid"><div class="hub-main"></div><div class="hub-side"></div></div>');
    if (top) dash.appendChild(top);
    grid.firstChild.appendChild(buildTodayPanel());
    if (peek) grid.lastChild.appendChild(peek);
    if (start) grid.firstChild.firstChild.appendChild(start);
    if (jump) grid.lastChild.appendChild(jump);
    dash.appendChild(grid);
    if (feed) dash.appendChild(feed);

    buildProgressBoard(prog, week, chip);
    if (sec2) subs.appendChild(sec2);

    [].forEach.call(root.querySelectorAll(":scope > .home-sec, :scope > .home-hero-sec"), function (n) { n.remove(); });
    root.insertBefore(hub, root.firstChild);

    var buttons = [].slice.call(hub.querySelectorAll('[role="tab"]'));
    var pill = hub.querySelector(".hub-pill");
    function placePill() {
      var on = hub.querySelector('[role="tab"][aria-selected="true"]');
      if (!on || !on.offsetWidth) return;
      pill.style.width = on.offsetWidth + "px";
      pill.style.transform = "translateX(" + on.offsetLeft + "px)";
    }
    function onResize() {
      if (!document.body.contains(hub)) { window.removeEventListener("resize", onResize); return; }
      placePill();
    }
    window.addEventListener("resize", onResize);
    if (window.ResizeObserver) new window.ResizeObserver(placePill).observe(hub.querySelector(".hub-tabs"));
    function show(id) {
      homeTab = id;
      buttons.forEach(function (b) {
        var on = b.getAttribute("data-tab") === id;
        b.setAttribute("aria-selected", on ? "true" : "false");
        b.tabIndex = on ? 0 : -1;
      });
      [].forEach.call(hub.querySelectorAll(".hub-pane"), function (p) { p.hidden = p.id !== "hub-" + id; });
      placePill();
      /* the filter pill and grid lines measure themselves, so they need a nudge once visible */
      window.dispatchEvent(new Event("resize"));
    }
    buttons.forEach(function (b, i) {
      b.addEventListener("click", function () { show(b.getAttribute("data-tab")); });
      b.addEventListener("keydown", function (e) {
        var d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
        if (!d) return;
        e.preventDefault();
        var n = buttons[(i + d + buttons.length) % buttons.length];
        show(n.getAttribute("data-tab")); n.focus();
      });
    });
    show(homeTab);
  }

  function sec1El(root) { return root.querySelector(".home-sec-1"); }

  /* Slight scroll moves the whole page to the next area: hero, then Jump back in + flashcard, then the module grid.
   * The module grid is taller than the screen, so inside it scrolling is normal. */
  function initHomePaging(areas) {
    areas = areas.filter(Boolean);
    var busy = false, reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    function topbarH() { var t = document.querySelector(".topbar"); return t ? t.getBoundingClientRect().height : 73; }
    function topOf(a) { return a.getBoundingClientRect().top + window.scrollY - topbarH(); }
    function current() {
      var y = window.scrollY, idx = 0;
      areas.forEach(function (a, i) { if (topOf(a) <= y + 10) idx = i; });
      return idx;
    }
    function go(i) {
      i = Math.max(0, Math.min(areas.length - 1, i));
      busy = true;
      window.scrollTo({ top: Math.max(0, topOf(areas[i])), behavior: reduce ? "auto" : "smooth" });
      setTimeout(function () { busy = false; }, reduce ? 0 : 750);
    }
    function onWheel(e) {
      if (!document.body.contains(areas[0]) || !document.body.classList.contains("on-home")) { window.removeEventListener("wheel", onWheel); return; }
      if (e.ctrlKey || Math.abs(e.deltaY) < 4 || document.body.classList.contains("flash-open") && e.target.closest && e.target.closest(".flashpanel")) return;
      if (e.target.closest && e.target.closest(".bento-hero-scroller, .sidenav, .flashpanel, .pimppanel, .search-results")) return;
      var i = current(), vh = window.innerHeight - topbarH();
      if (busy) { e.preventDefault(); return; }
      if (e.deltaY > 0 && i === 0) {
        var bottom = areas[0].getBoundingClientRect().bottom - topbarH();
        if (bottom <= vh + 220) { e.preventDefault(); go(1); }
      } else if (e.deltaY < 0 && i === 1 && window.scrollY - topOf(areas[1]) < 14) {
        e.preventDefault(); go(0);
      }
    }
    window.addEventListener("wheel", onWheel, { passive: false });
    return { next: function () { go(current() + 1); } };
  }

  var HOME_VIEW_KEY = "jeffent.homeView";
  function loadHomeViewMode() {
    try { var v = localStorage.getItem(HOME_VIEW_KEY); return v === "list" ? "list" : "grid"; } catch (e) { return "grid"; }
  }
  function saveHomeViewMode(mode) { try { localStorage.setItem(HOME_VIEW_KEY, mode); } catch (e) {} }

  /* First 3-4 anatomy note titles as a compact "high-yield anchors" line,
     e.g. "Three compartments, one organ - The clinically dangerous...".
     Never fabricated -- empty if the module has no anatomy notes yet. */
  function topicAnchors(mod) {
    if (!mod || !mod.anatomy || !mod.anatomy.notes) return "";
    return mod.anatomy.notes.slice(0, 4).map(function (n) { return n.title; }).filter(Boolean).join(" • ");
  }
  /* Scrollspy: as feature-rows cross a band near the top of the viewport,
     highlight the filter pill matching that row's category. Visual sync
     only -- it never changes the actual filter, just where the eye already
     is, so clicking a pill still explicitly filters as before. */
  var homeScrollspyIO = null;
  function initHomeScrollspy(list, filterBar) {
    if (homeScrollspyIO) { homeScrollspyIO.disconnect(); homeScrollspyIO = null; }
    if (!("IntersectionObserver" in window)) return;
    var rows = Array.prototype.slice.call(list.querySelectorAll(".feature-row:not(:disabled)"));
    if (!rows.length) return;
    homeScrollspyIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        var cat = entry.target.getAttribute("data-category");
        filterBar.querySelectorAll(".filter-pill").forEach(function (p) {
          p.classList.toggle("spy-active", p.getAttribute("data-filter") === cat);
        });
      });
    }, { rootMargin: "-35% 0px -55% 0px", threshold: 0 });
    rows.forEach(function (r) { homeScrollspyIO.observe(r); });
  }

  /* ---------- TRACK (module list, when a track has >1 module) ---------- */
  function renderTrack(trackId) {
    var track = TRACKS.filter(function (t) { return t.id === trackId; })[0];
    var mods = modulesFor(trackId);
    var root = el("screen-track");
    root.innerHTML = "";
    var crumb = h('<button class="crumb">&larr; All topics</button>');
    crumb.addEventListener("click", goHome);
    root.appendChild(crumb);
    var trackStyle = track && track.color ? ' style="--track-color:' + track.color + '"' : "";
    root.appendChild(h(
      '<div class="track-head"' + trackStyle + '>' +
        '<div class="eyebrow-row">' + trackBadge(track, "eyebrow-icon", 15) + '<span class="eyebrow">Subspecialty track</span></div>' +
        '<h1 class="h-lead">' + esc(track ? track.name : trackId) + '</h1>' +
      '</div>'
    ));

    var list = h('<div class="mod-list"' + trackStyle + '></div>');
    mods.forEach(function (m) {
      var s = window.SRS.stats(m.id, m.cards || []);
      var pct = s.total ? Math.round((s.mastered / s.total) * 100) : 0;
      var row = h(
        '<button class="mod-row" type="button">' +
          '<div class="row-top"><h3>' + esc(m.title) + '</h3></div>' +
          '<div class="bar"><i style="width:' + pct + '%"></i></div>' +
        '</button>'
      );
      row.addEventListener("click", function () { goModule(m.id); });
      list.appendChild(row);
    });
    root.appendChild(list);
  }

  /* ---------- ALL DUE CARDS (cross-module study, two options only) ---------- */
  function tagCard(c, m) {
    if (!c._owner) { c._owner = m.id; c._ownerTrack = m.trackAbbr; c._ownerTitle = m.title; }
    return c;
  }
  function allDueCardsTagged() {
    var out = [];
    window.JEFFENT.modules.forEach(function (m) {
      window.SRS.dueCards(m.id, m.cards || []).forEach(function (c) { out.push(tagCard(c, m)); });
    });
    return out;
  }
  function allCardsTagged() {
    var out = [];
    window.JEFFENT.modules.forEach(function (m) {
      (m.cards || []).forEach(function (c) { out.push(tagCard(c, m)); });
    });
    return out;
  }

  function renderStudyAllHeader(root) {
    var crumb = h('<button class="crumb">&larr; All topics</button>');
    crumb.addEventListener("click", goHome);
    root.appendChild(crumb);
    root.appendChild(h('<div class="eyebrow">Every subspecialty, one queue</div>'));
    root.appendChild(h('<h1 class="h-lead">All Due Cards</h1>'));
  }

  function renderStudyAllIntro() {
    var root = el("screen-study");
    root.innerHTML = "";
    renderStudyAllHeader(root);
    root.appendChild(h('<p class="sub">Every due card across all your topics, in one queue.</p>'));

    var allMods = window.JEFFENT.modules;
    var agg = aggregateStats(allMods);
    var cta = h(
      '<div class="study-cta" style="margin-top:22px">' +
        '<div><div class="n">' + agg.total + ' cards total · ' + agg.due + ' due today</div>' +
        '<div class="cta-sub">Cards pulled from every module.</div></div>' +
        '<div class="cta-actions"></div>' +
      '</div>'
    );
    var actions = cta.querySelector(".cta-actions");
    var b1 = h('<button class="btn">Study due (' + agg.due + ') &rarr;</button>');
    b1.addEventListener("click", function () { startAllSession("due"); });
    var b2 = h('<button class="btn ghost">Review all ' + agg.total + '</button>');
    b2.addEventListener("click", function () { startAllSession("all"); });
    actions.appendChild(b1); actions.appendChild(b2);
    root.appendChild(cta);

    root.appendChild(h('<div class="section-head" style="margin-top:34px"><h2>Or study one topic at a time</h2></div>'));
    var list = h('<div class="mod-list"></div>');
    allMods.forEach(function (m) {
      var s = window.SRS.stats(m.id, m.cards || []);
      if (s.total === 0) return;
      var mTrack = trackById(m.track);
      var mRowStyle = mTrack && mTrack.color ? ' style="--track-color:' + mTrack.color + '"' : "";
      var row = h(
        '<button class="mod-row" type="button"' + mRowStyle + '>' +
          '<div class="row-top"><h3>' + esc(m.title) + '</h3><span class="status-chip">' + s.due + ' due</span></div>' +
          '<p>' + esc(m.trackName || m.track) + ' · ' + s.total + ' cards</p>' +
        '</button>'
      );
      row.addEventListener("click", function () { startTopicSession(m); });
      list.appendChild(row);
    });
    root.appendChild(list);
  }

  function startTopicSession(mod) {
    var root = el("screen-study");
    root.innerHTML = "";
    renderStudyAllHeader(root);
    var body = h('<div class="study-all-body"></div>');
    root.appendChild(body);
    startSession(body, mod, "due");
  }

  /* The crumb/heading stay mounted outside the session body so "← All
   * topics" remains reachable throughout a long cross-module deck, not
   * just after the deck is finished. */
  function startAllSession(mode) {
    var cards = mode === "due" ? allDueCardsTagged() : allCardsTagged();
    var virtualMod = { id: "__all__", title: "All Due Cards", trackName: "All topics", cards: cards };
    var root = el("screen-study");
    root.innerHTML = "";
    renderStudyAllHeader(root);
    var body = h('<div class="study-all-body"></div>');
    root.appendChild(body);
    startSession(body, virtualMod, mode, cards);
  }

  /* ---------- MODULE (tabbed) ---------- */
  function availableTabs(mod) {
    var a = mod.anatomy || {}, out = [];
    if ((a.notes && a.notes.length) || (a.diagrams && a.diagrams.length) || (a.stacks && a.stacks.some(function (st) { return st.ready; }))) out.push("anatomy");
    if (((mod.clinical || {}).blocks || []).length) out.push("clinical");
    if ((mod.cases || []).length) out.push("cases");
    if ((mod.cards || []).length) out.push("cards");
    return out.length ? out : ["anatomy"];
  }

  function renderModule(moduleId) {
    var mod = window.JEFFENT.get(moduleId);
    var mods = modulesFor(mod.track);
    recordRecent(moduleId, state.tab, null, null);
    updateHash();
    var root = el("screen-module");
    root.innerHTML = "";

    var modTrack = trackById(mod.track);
    var modHeadStyle = modTrack && modTrack.color ? ' style="--track-color:' + modTrack.color + '"' : "";
    /* Set --track-color on the whole screen (not just .mod-head) so every
       descendant -- case cards, the anatomy hero/grid, roadmap-style rows --
       can pick up this module's track color via var(--track-color, ...)
       fallbacks without each needing its own inline style. */
    if (modTrack && modTrack.color) root.style.setProperty("--track-color", modTrack.color);
    else root.style.removeProperty("--track-color");
    /* Mirrored onto <html> too, purely so the global back-to-top button
       (outside #screen-module, see initBackToTop()) can tint itself to
       match whichever module the reader is currently in. */
    if (modTrack && modTrack.color) document.documentElement.style.setProperty("--current-track-color", modTrack.color);
    else document.documentElement.style.removeProperty("--current-track-color");

    /* One unified sticky header: breadcrumb + title + sub-tabs pinned
       together under the topbar as a single block, rather than a sticky
       breadcrumb strip, a plain title that scrolls away, and a second
       sticky tab strip re-appearing below it (which used to read as the
       title being awkwardly sandwiched between two translucent bars). */
    var pageHead = h('<div class="page-head" id="modPageHead"></div>');
    var crumb = h('<button class="crumb">&larr; All topics</button>');
    crumb.addEventListener("click", mods.length > 1 ? function () { goTrack(mod.track); } : goHome);
    if (mods.length > 1) crumb.textContent = "← " + (mod.trackName || mod.track);
    pageHead.appendChild(crumb);
    /* The h1 below already names the module, so the breadcrumb only adds the
       track when it is a different name, and the "current" crumb appears only
       once a section inside the module is open. */
    var trackLabel = mod.trackName || mod.track;
    if (mods.length === 1 && trackLabel !== mod.title) {
      pageHead.appendChild(h('<span class="crumb-sep">&rsaquo;</span>'));
      var phEyebrow = h('<button type="button" class="ph-eyebrow">' + trackBadge(modTrack, "eyebrow-icon", 11) + '<span class="eyebrow">' + esc(trackLabel) + '</span></button>');
      phEyebrow.addEventListener("click", function () { goTrack(mod.track); });
      pageHead.appendChild(phEyebrow);
    }
    var phSep = h('<span class="crumb-sep" id="phCurrentSep" hidden>&rsaquo;</span>');
    pageHead.appendChild(phSep);
    var phCurrent = h('<button type="button" class="ph-current" id="phCurrent" data-root="' + esc(mod.title) + '" hidden>' + esc(mod.title) + '</button>');
    phCurrent.addEventListener("click", function () {
      state.anatomyTopic = null;
      renderModule(mod.id);
    });
    pageHead.appendChild(phCurrent);
    /* Active Recall Mode is paused (feature complete, just not exposed in
     * the UI right now) -- re-enable by restoring this call, and the
     * initActiveRecall() call in boot() below. */
    if (ACTIVE_RECALL_ENABLED && mod.id === ACTIVE_RECALL_MODULE_ID) appendActiveRecallControls(pageHead, mod);

    /* The subspecialty name + icon already appear one line up in the
       breadcrumb (ph-eyebrow) -- repeating it here as its own eyebrow row
       read as a duplicated label directly above the H1. */
    var modHead = h(
      '<div class="mod-head"' + modHeadStyle + '>' +
        '<div>' +
          '<h1>' + esc(mod.title) + '</h1>' +
        '</div>' +
      '</div>'
    );

    var clinicalBuilder = mod.id === PROCEDURES_MODULE_ID ? buildProceduresPane : buildClinicalPane;
    var builders = { anatomy: buildAnatomyPane, clinical: clinicalBuilder, cases: buildCasesPane, cards: buildCardsPane };
    var avail = availableTabs(mod);
    if (avail.indexOf(state.tab) === -1) state.tab = avail[0];
    var tabbarWrap = h('<div class="tabs-sticky"></div>');
    var tabbar = h('<div class="tabs" role="tablist"><i class="tab-pill-indicator"></i></div>');
    avail.forEach(function (t) {
      var btn = h('<button class="tab" role="tab" id="tab-' + t + '" aria-controls="pane-' + t + '" aria-selected="' + (t === state.tab ? "true" : "false") + '" data-tab="' + t + '">' + TAB_LABELS[t] + '</button>');
      btn.addEventListener("click", function () {
        state.tab = t; saveLastTab(moduleId, t);
        renderTabState(root, mod);
      });
      tabbar.appendChild(btn);
    });
    tabbarWrap.appendChild(tabbar);

    /* Breadcrumb, title, and sub-tabs now live inside one sticky block so
       they read as a single clean header instead of three separately
       floating strips. */
    var stickyHead = h('<div class="mod-sticky-head"></div>');
    stickyHead.appendChild(pageHead);
    stickyHead.appendChild(modHead);
    stickyHead.appendChild(tabbarWrap);
    root.appendChild(stickyHead);

    /* stickyHead.offsetHeight reads 0 here (and on any resize while the
     * module screen is briefly [hidden] mid-render) since renderModule()
     * builds this DOM before showScreen() unhides it -- a synchronous
     * measurement would pin --head-h at "0px" (a *set* value, so the
     * var()'s fallback never kicks in), which would make anything below
     * the header (e.g. the clinical-pane side nav) stick too high, under
     * the header instead of below it. Deferring to the next frame (and
     * re-measuring on resize, since the header's own height changes at
     * the 640px breakpoint) keeps that offset accurate. */
    function syncHeadHeightVar() {
      document.documentElement.style.setProperty("--head-h", stickyHead.offsetHeight + "px");
    }
    requestAnimationFrame(syncHeadHeightVar);
    if (tabIndicatorResizeHandler) window.removeEventListener("resize", tabIndicatorResizeHandler);
    tabIndicatorResizeHandler = function () { syncHeadHeightVar(); moveTabIndicator(tabbar); };
    window.addEventListener("resize", tabIndicatorResizeHandler);
    /* --head-h only fed a window "resize" event before this, but the sticky
     * head's own height also changes with no resize at all -- e.g. the
     * breadcrumb text changing (and wrapping to a second line) when the
     * learner switches anatomy topics within the same module. When that
     * happened, --head-h went stale and undersized, so .split-pane-figure's
     * sticky offset (topbar-h + head-h) came out too small and it rode up
     * underneath .mod-sticky-head, burying whatever was at its top (e.g. the
     * "Reveal all labels" button). A ResizeObserver catches every case, not
     * just window resizes. */
    if (window.ResizeObserver) {
      var headResizeObserver = new ResizeObserver(syncHeadHeightVar);
      headResizeObserver.observe(stickyHead);
    }

    var panes = h('<div class="tab-panes"></div>');
    avail.forEach(function (t) { panes.appendChild(builders[t](mod)); });
    panes.querySelectorAll(".tabpane").forEach(function (p) {
      p.id = "pane-" + p.dataset.pane;
      p.setAttribute("role", "tabpanel");
      p.setAttribute("aria-labelledby", "tab-" + p.dataset.pane);
    });
    root.appendChild(panes);

    renderTabState(root, mod);
  }

  function renderTabState(root, mod) {
    /* The breadcrumb's current-section label (setStickyCurrent) gets set to
     * an anatomy topic's own title while browsing Anatomy, but nothing ever
     * reset it back on leaving that tab -- so it went stale, still showing
     * the last anatomy topic's title (e.g. "The ear in cross-section") while
     * the learner was actually on Clinical/Cases/Cards. Anatomy re-sets its
     * own label when it renders a topic, so only the other tabs need it
     * reset here to the plain module title. */
    if (state.tab !== "anatomy") setStickyCurrent(mod.title);
    root.querySelectorAll(".tab").forEach(function (b) {
      b.setAttribute("aria-selected", b.dataset.tab === state.tab ? "true" : "false");
    });
    root.querySelectorAll(".tabpane").forEach(function (p) {
      p.classList.toggle("active", p.dataset.pane === state.tab);
    });
    var tabbar = root.querySelector(".tabs");
    if (tabbar) {
      moveTabIndicator(tabbar);
      /* The very first render can happen while the module screen is still
         [hidden] (renderModule() runs before showScreen() unhides it), when
         every offset measurement reads 0 -- re-measure one frame later so
         the indicator still lands correctly instead of collapsing to 0x0. */
      requestAnimationFrame(function () { moveTabIndicator(tabbar); });
    }
  }

  /* Glides the sub-tab bar's pill indicator behind whichever tab is active
   * -- same measured left/top/width/height technique as the home filter
   * bar's moveFilterIndicator(), just keyed off aria-selected instead of a
   * .active class. */
  var tabIndicatorResizeHandler = null;
  function moveTabIndicator(tabbar) {
    var indicator = tabbar.querySelector(".tab-pill-indicator");
    var activeTab = tabbar.querySelector('.tab[aria-selected="true"]');
    if (!indicator || !activeTab) return;
    placeIndicator(indicator, activeTab.offsetLeft, 0, activeTab.offsetWidth, null);
  }

  function emptyNote(text) { return h('<p class="empty-note">' + esc(text) + '</p>'); }

  /* ---- Active Recall Mode (trial: Facial Plastics & Trauma only) ----
   * A floating toggle in the sticky page-head strip. When on, drug names
   * and diagnostic percentage cutoffs in the Anatomy/Clinical prose get
   * wrapped as blurred "spoiler" pills a learner has to actively recall
   * before revealing -- rather than letting the answer sit in view while
   * reading. Toggling re-renders the whole module screen (cheap here) so
   * on/off never needs separate mask/unmask bookkeeping. */
  function appendActiveRecallControls(pageHead, mod) {
    var btn = h(
      '<button type="button" class="recall-fab' + (state.activeRecall ? " active" : "") + '" aria-pressed="' + (state.activeRecall ? "true" : "false") + '">' +
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>' +
        '<span>Active Recall Mode</span>' +
      '</button>'
    );
    btn.addEventListener("click", function () {
      state.activeRecall = !state.activeRecall;
      saveActiveRecall(state.activeRecall);
      renderModule(mod.id);
    });
    pageHead.appendChild(btn);
    if (state.activeRecall) {
      var revealAll = h('<button type="button" class="recall-reveal-all" title="Shift+R">Reveal all</button>');
      revealAll.addEventListener("click", revealAllRecallMasks);
      pageHead.appendChild(revealAll);
    }
  }

  function revealAllRecallMasks() {
    document.querySelectorAll(".recall-mask").forEach(function (s) { s.classList.add("revealed"); });
  }

  var recallMaskRegex = null;
  function buildRecallRegex() {
    if (recallMaskRegex) return recallMaskRegex;
    var terms = ACTIVE_RECALL_DRUGS.map(function (t) { return t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); });
    var drugPattern = "\\b(?:" + terms.join("|") + ")\\b";
    var cutoffPattern = "[<>]\\s?\\d{1,3}%(?:\\s+(?:ENoG|on\\s+[A-Za-z]+))?";
    recallMaskRegex = new RegExp("(" + drugPattern + ")|(" + cutoffPattern + ")", "gi");
    return recallMaskRegex;
  }

  /* Walks every text node under container, wrapping regex matches in a
   * clickable/keyboard-focusable blurred pill. Skips text already inside a
   * mask (re-render safe) and script/style nodes. */
  function applyActiveRecallMask(container) {
    if (!container) return;
    var re = buildRecallRegex();
    var walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT, null, false);
    var targets = [];
    var node;
    while ((node = walker.nextNode())) {
      var p = node.parentNode;
      if (!p || p.nodeName === "SCRIPT" || p.nodeName === "STYLE") continue;
      if (p.classList && p.classList.contains("recall-mask")) continue;
      re.lastIndex = 0;
      if (re.test(node.nodeValue)) targets.push(node);
    }
    targets.forEach(function (tn) {
      var text = tn.nodeValue;
      re.lastIndex = 0;
      var frag = document.createDocumentFragment();
      var last = 0, m;
      while ((m = re.exec(text))) {
        if (m.index > last) frag.appendChild(document.createTextNode(text.slice(last, m.index)));
        var span = document.createElement("span");
        span.className = "recall-mask";
        span.tabIndex = 0;
        span.setAttribute("role", "button");
        span.setAttribute("aria-label", "Masked term, activate to reveal");
        span.textContent = m[0];
        frag.appendChild(span);
        last = re.lastIndex;
        if (m.index === re.lastIndex) re.lastIndex++;
      }
      if (last === 0) return;
      if (last < text.length) frag.appendChild(document.createTextNode(text.slice(last)));
      tn.parentNode.replaceChild(frag, tn);
    });
  }

  /* Click-to-reveal delegation + the Shift+R "reveal all" shortcut, wired
   * once at boot (works across every module re-render). */
  function initActiveRecall() {
    state.activeRecall = loadActiveRecall();
    document.addEventListener("click", function (e) {
      var m = e.target.closest && e.target.closest(".recall-mask");
      if (m) m.classList.toggle("revealed");
    });
    document.addEventListener("keydown", function (e) {
      if (document.activeElement && document.activeElement.classList &&
          document.activeElement.classList.contains("recall-mask") && (e.key === "Enter" || e.key === " ")) {
        e.preventDefault();
        document.activeElement.classList.toggle("revealed");
        return;
      }
      var tag = e.target && e.target.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      if (e.shiftKey && (e.key === "R" || e.key === "r") &&
          state.screen === "module" && state.moduleId === ACTIVE_RECALL_MODULE_ID && state.activeRecall) {
        revealAllRecallMasks();
      }
    });
  }

  /* ---- Anatomy tab ----
   * Landing view is a clickable topic list (one card per note, one per
   * diagram), each opens into its own full-width detail page instead of
   * being squeezed into a two-column layout. state.anatomyTopic tracks which
   * detail page (if any) is open; renderAnatomyPane re-renders the pane in
   * place so tab switches don't need a full module re-render. */
  function buildAnatomyPane(mod) {
    var pane = h('<div class="tabpane" data-pane="anatomy"></div>');
    renderAnatomyPane(pane, mod);
    return pane;
  }

  /* ---- topics: notes, cases, and cards can carry `topics: ["Ear", ...]`, which links them all three ways. ---- */
  function shareTopic(a, b) {
    var x = (a && a.topics) || [], y = (b && b.topics) || [], i;
    for (i = 0; i < x.length; i++) if (y.indexOf(x[i]) !== -1) return true;
    return false;
  }
  function noteMinutes(html) {
    var words = stripHtml(html || "").split(/\s+/).filter(Boolean).length;
    return Math.max(1, Math.round(words / 190));
  }
  function casesForNote(mod, note) {
    var out = [];
    (mod.cases || []).forEach(function (c, i) { if (shareTopic(note, c)) out.push({ c: c, i: i }); });
    return out;
  }
  function notesForCase(mod, c) {
    var out = [];
    ((mod.anatomy && mod.anatomy.notes) || []).forEach(function (n, i) { if (shareTopic(c, n)) out.push({ n: n, i: i }); });
    return out;
  }
  function cardsForNote(mod, note) {
    return (mod.cards || []).filter(function (c) { return shareTopic(note, c); });
  }
  function openInModule(modId, tab, setup) {
    var mod = window.JEFFENT.get(modId); if (!mod) return;
    pushNav();
    state.screen = "module"; state.moduleId = modId; state.session = null; state.anatomyTopic = null; state.caseSession = null;
    state.tab = tab; setup();
    saveLastTab(modId, tab);
    renderModule(modId); showScreen("module"); window.scrollTo(0, 0);
  }
  function openNote(modId, i) { openInModule(modId, "anatomy", function () { state.anatomyTopic = { kind: "note", index: i }; }); }
  function openCase(modId, i) { openInModule(modId, "cases", function () { state.caseSession = freshCaseSession(i); }); }
  function topicChips(list) {
    return (list && list.length) ? '<span class="topic-chips">' + list.map(function (t) { return '<span class="topic-chip">' + esc(t) + '</span>'; }).join("") + '</span>' : "";
  }

  function renderAnatomyPane(pane, mod) {
    pane.innerHTML = "";
    var a = mod.anatomy || {};
    var notes = a.notes || [], diagrams = a.diagrams || [], stacks = (a.stacks || []).filter(function (st) { return st.ready; });
    if (notes.length === 0 && diagrams.length === 0 && stacks.length === 0) {
      pane.appendChild(emptyNote("Anatomy content for this module is in progress."));
      return;
    }
    var topic = state.anatomyTopic;
    if (topic && topic.kind === "note" && notes[topic.index]) {
      var noteTitle = notes[topic.index].title;
      recordRecent(mod.id, "anatomy", { kind: "note", index: topic.index }, noteTitle);
      updateHash();
      var built = buildAnatomyDetail(mod, pane, notes, diagrams, topic, noteTitle, function () {
        return h('<div class="anatomy-detail-body" data-anchor="anatomy-note-' + topic.index + '">' + notes[topic.index].html + '</div>');
      }, false, notes[topic.index].tagline);
      enhanceLessonBody(built.main, notes[topic.index]);
      if (notes[topic.index].tool) appendToolBox(built.main, notes[topic.index].tool);
      appendRelatedCases(built.main, mod, notes[topic.index]);
      appendLessonActions(built.main, mod, topic, noteTitle, notes[topic.index]);
      appendNextLessonNav(built.main, mod, pane, notes, diagrams, topic);
      groupLessonFoot(built.main);
      linkGlossaryTerms(built.main);
      enhanceReferenceTables(built.main);
      if (mod.id === ACTIVE_RECALL_MODULE_ID && state.activeRecall) applyActiveRecallMask(built.main);
      pane.appendChild(built.shell);
      return;
    }
    if (topic && topic.kind === "diagram" && diagrams[topic.index]) {
      var dgTitle = diagrams[topic.index].title;
      recordRecent(mod.id, "anatomy", { kind: "diagram", index: topic.index }, dgTitle);
      updateHash();
      var built2 = buildAnatomyDetail(mod, pane, notes, diagrams, topic, dgTitle, function () {
        var dgPanel = buildDiagramPanel(diagrams[topic.index]);
        dgPanel.classList.add("anatomy-detail-body");
        return dgPanel;
      }, true, diagrams[topic.index].tagline);
      appendLessonActions(built2.main, mod, topic, dgTitle, diagrams[topic.index]);
      appendNextLessonNav(built2.main, mod, pane, notes, diagrams, topic);
      groupLessonFoot(built2.main);
      linkGlossaryTerms(built2.main);
      enhanceReferenceTables(built2.main);
      pane.appendChild(built2.shell);
      return;
    }
    pane.appendChild(buildAnatomyTopicList(mod, pane, notes, diagrams));
    stacks.forEach(function (st) { pane.appendChild(buildStackPanel(st)); });
  }

  /* Flat, ordered list of every anatomy "lesson" (notes then diagrams, same
   * order as the overview grid) -- backs both the lesson sidebar and the
   * next-lesson footer so they always agree on sequence. */
  function combinedAnatomyList(notes, diagrams) {
    var list = [];
    notes.forEach(function (n, i) { list.push({ kind: "note", index: i, title: n.title }); });
    diagrams.forEach(function (d, i) { list.push({ kind: "diagram", index: i, title: d.title }); });
    return list;
  }
  function anatomyListPos(list, topic) {
    for (var i = 0; i < list.length; i++) { if (list[i].kind === topic.kind && list[i].index === topic.index) return i; }
    return -1;
  }

  /* skipTitle: the diagram detail body already renders its own <h3> title via
   * buildDiagramPanel, so the lesson header should not duplicate it.
   * tagline: optional one-line "what this page covers" caption, shown at the
   * top-right of the lesson header, beside the note/diagram kicker.
   * Returns { shell, main } -- shell is what the caller appends to the pane
   * (includes the lesson sidebar, when there's more than one lesson to jump
   * between); main is the content column, so callers can keep appending
   * (related-cards CTA, figure sources, next-lesson nav) after the body. */
  function buildAnatomyDetail(mod, pane, notes, diagrams, topic, title, buildBody, skipTitle, tagline) {
    var list = combinedAnatomyList(notes, diagrams);
    var trackObj = trackById(mod.track);
    var trackStyle = trackObj && trackObj.color ? ' style="--track-color:' + trackObj.color + '"' : "";

    var shell = h('<div class="anatomy-detail"></div>');
    var back = h('<button type="button" class="crumb anatomy-back">← Back to anatomy overview</button>');
    back.addEventListener("click", function () {
      state.anatomyTopic = null;
      renderAnatomyPane(pane, mod);
      setStickyCurrent(mod.title);
    });
    shell.appendChild(back);

    /* The nav sidebar and the main content column are siblings in their own
     * grid, appended below the back-link, so their top edges align with
     * each other regardless of the crumb's height above them. */
    var grid = h('<div class="lesson-shell"></div>');
    shell.appendChild(grid);

    if (list.length > 1) {
      var nav = h('<nav class="lesson-nav" aria-label="Other anatomy lessons in this subspecialty"' + trackStyle + '></nav>');
      nav.appendChild(h('<div class="lesson-nav-label mono">' + esc(mod.trackName || mod.track) + ' &middot; Anatomy</div>'));
      var navList = h('<div class="lesson-nav-list"></div>');
      var lastKind = null;
      list.forEach(function (item) {
        if (item.kind !== lastKind) {
          var group = h('<button type="button" class="lesson-nav-group" aria-expanded="true">' + (item.kind === "note" ? "Notes" : "Diagrams") + '</button>');
          group.addEventListener("click", function () {
            var open = group.getAttribute("aria-expanded") !== "true";
            group.setAttribute("aria-expanded", open ? "true" : "false");
            for (var n = group.nextElementSibling; n && !n.classList.contains("lesson-nav-group"); n = n.nextElementSibling) n.hidden = !open;
          });
          navList.appendChild(group);
          lastKind = item.kind;
        }
        var isActive = item.kind === topic.kind && item.index === topic.index;
        var btn = h(
          '<button type="button" class="lesson-nav-item' + (isActive ? ' active' : '') + (isLessonLearned(mod.id, item) ? ' learned' : '') + '"' + (isActive ? ' aria-current="page"' : '') + '>' +
            '<span class="lesson-nav-dot"></span><span class="lesson-nav-item-title">' + esc(item.title) + '</span>' +
            (item.kind === "note" && notes[item.index] ? '<span class="lesson-nav-time">' + noteMinutes(notes[item.index].html) + ' min</span>' : '') +
          '</button>'
        );
        if (!isActive) {
          btn.addEventListener("click", function () {
            state.anatomyTopic = { kind: item.kind, index: item.index };
            renderAnatomyPane(pane, mod);
            window.scrollTo(0, 0);
          });
        }
        navList.appendChild(btn);
      });
      nav.insertBefore(h('<div class="lesson-nav-progress"><span></span><i><b></b></i></div>'), nav.firstChild.nextSibling);
      nav.appendChild(navList);
      paintLessonProgress(nav);
      grid.appendChild(nav);
    }

    var main = h('<div class="lesson-main"></div>');

    var hero = h('<div class="lesson-hero"' + trackStyle + '></div>');
    var heroTop = h('<div class="lesson-hero-top"></div>');
    heroTop.appendChild(h(
      '<span class="lesson-kicker mono">' + esc(topic.kind === "note" ? "Anatomy note" : "Anatomy diagram") + (topic.kind === "note" && notes[topic.index] ? ' \u00b7 ~' + noteMinutes(notes[topic.index].html) + ' min read' : '') + '</span>'
    ));

    /* Body is built up front (rather than after the hero, as before) so the
     * hero's action row can tell whether there's a figure to offer a split
     * view for, and so the audio brief has real text to read without a
     * second DOM pass. */
    var bodyEl = buildBody();
    var item = topic.kind === "note" ? notes[topic.index] : diagrams[topic.index];
    var briefText = item ? (item.html ? stripHtml(item.html) : (item.note || "")) : "";
    var hasFigure = !!bodyEl.querySelector(".note-fig");

    var heroActions = h('<div class="lesson-hero-actions"></div>');
    if (briefText) heroActions.appendChild(audioBriefButton(function () { return briefText; }, title));
    if (hasFigure) {
      var splitBtn = h('<button type="button" class="lesson-split-btn" data-tip="Split view" aria-pressed="false" aria-label="Toggle split view"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M12 4v16"/></svg></button>');
      var splitOn = loadSplitViewPref();
      if (splitOn) splitBtn.classList.add("active");
      splitBtn.setAttribute("aria-pressed", splitOn ? "true" : "false");
      splitBtn.addEventListener("click", function () {
        var on = !bodyEl.classList.contains("split-mode");
        applySplitView(bodyEl, on);
        splitBtn.classList.toggle("active", on);
        splitBtn.setAttribute("aria-pressed", on ? "true" : "false");
        saveSplitViewPref(on);
      });
      heroActions.appendChild(splitBtn);
      if (splitOn) applySplitView(bodyEl, true);
    }
    heroTop.appendChild(heroActions);

    var tagWrap = null;
    if (tagline) {
      /* tagline is authored as up to 3 short key structures/terms joined by
       * " · " (e.g. "Zygoma · Four-point articulation · ZMC fracture") --
       * rendered as compact keyword chips instead of the old full sentence
       * so the header reads as an at-a-glance topic tag, not a caption. */
      var kwWrap = h('<span class="lesson-tagline"></span>');
      tagline.split(/\s*·\s*/).slice(0, 3).forEach(function (kw) {
        if (kw) kwWrap.appendChild(h('<span class="lesson-tagline-kw">' + esc(kw) + '</span>'));
      });
      tagWrap = kwWrap;
    }
    hero.appendChild(heroTop);
    if (!skipTitle) hero.appendChild(h('<h2 class="anatomy-detail-title lesson-title">' + esc(title) + '</h2>'));
    if (tagWrap) hero.appendChild(tagWrap);
    /* Same "next lesson" jump as the footer nav, offered here too so a
     * learner working through a module in order doesn't have to scroll past
     * the whole note/diagram body just to advance. Appended last (after the
     * title) and pinned to the hero's bottom-right corner via CSS, so it
     * never crowds or displaces the title above it. */
    if (list.length > 1) {
      var topPos = anatomyListPos(list, topic);
      if (topPos !== -1) {
        var topNext = list[(topPos + 1) % list.length];
        var topNextBtn = h(
          '<button type="button" class="lesson-next-top">' +
            '<span class="lesson-next-top-title">' + esc(topNext.title) + '</span>' +
            '<span aria-hidden="true">&rarr;</span>' +
          '</button>'
        );
        topNextBtn.addEventListener("click", function () {
          state.anatomyTopic = { kind: topNext.kind, index: topNext.index };
          renderAnatomyPane(pane, mod);
          window.scrollTo(0, 0);
        });
        hero.appendChild(topNextBtn);
        hero.classList.add("has-next-top");
      }
    }
    main.appendChild(hero);

    main.appendChild(bodyEl);
    grid.appendChild(main);
    setStickyCurrent(title);
    return { shell: shell, main: main };
  }

  /* ---- lesson reading aids: section outline with scroll-spy, optional
   * authored keyPoints, section-heading styling, and a per-lesson
   * "Mark as learned" state (local only, same jeffent. prefix as the rest). */
  function lessonLearnedKey(modId, item) { return modId + "::" + item.kind + item.index; }
  function loadLearned() { try { return JSON.parse(localStorage.getItem("jeffent.learned") || "{}") || {}; } catch (e) { return {}; } }
  function isLessonLearned(modId, item) { return !!loadLearned()[lessonLearnedKey(modId, item)]; }
  function setLessonLearned(modId, item, on) {
    var m = loadLearned(), k = lessonLearnedKey(modId, item);
    if (on) m[k] = 1; else delete m[k];
    try { localStorage.setItem("jeffent.learned", JSON.stringify(m)); } catch (e) {}
  }

  var lessonSpy = null;
  // Turns the figure + bullets + table pattern into a two-column intro and titled sections.
  function structureLessonBody(body) {
    var kids = [].slice.call(body.children);
    var fig = kids[0], list = kids[1];
    if (fig && list && fig.classList.contains("fig-row") && list.tagName === "UL") {
      var intro = document.createElement("div");
      intro.className = "note-intro";
      body.insertBefore(intro, fig);
      list.classList.add("note-points");
      intro.appendChild(fig);
      intro.appendChild(list);
    } else if (fig && fig.classList.contains("fig-row") && list && list.tagName === "P" && kids[2] && kids[2].classList.contains("tbl-scroll")) {
      /* Figure beside a quick-jump list for each table row, so the table starts
         higher on the page. The lead sentence is dropped (it only restated the title). */
      var tbl = kids[2];
      var rows = [].slice.call(tbl.querySelectorAll("tbody tr"));
      body.removeChild(list);
      if (rows.length >= 3 && rows.length <= 12) {
        var intro2 = document.createElement("div");
        intro2.className = "note-intro";
        body.insertBefore(intro2, fig);
        var lead = document.createElement("div");
        lead.className = "note-lead";
        var chips = document.createElement("div");
        chips.className = "note-jump";
        rows.forEach(function (tr) {
          var label = (tr.cells[0] && tr.cells[0].textContent || "").replace(/\s+/g, " ").trim();
          if (!label) return;
          var b = document.createElement("button");
          b.type = "button"; b.className = "note-jump-chip"; b.textContent = label;
          b.addEventListener("click", function () {
            tr.scrollIntoView({ behavior: "smooth", block: "center" });
            tr.classList.add("row-flash");
            setTimeout(function () { tr.classList.remove("row-flash"); }, 1600);
          });
          chips.appendChild(b);
        });
        lead.appendChild(chips);
        intro2.appendChild(fig);
        intro2.appendChild(lead);
      }
    }
    titleTables(body);
  }

  // A short bold-only line right above a table becomes that table's section heading.
  function titleTables(container) {
    [].slice.call(container.children).forEach(function (c) {
      var next = c.nextElementSibling;
      if (c.tagName !== "P" || !next || !next.classList.contains("tbl-scroll")) return;
      var st = c.firstElementChild;
      if (!st || st.tagName !== "STRONG" || c.textContent.trim().length > 90) return;
      var hd = document.createElement("h3");
      hd.className = "note-sec-h";
      hd.textContent = st.textContent.replace(/[:.,]\s*$/, "");
      container.insertBefore(hd, c);
      container.removeChild(c);
    });
  }

  /* Tints any paragraph or list item that opens with a bold "Pearl" label. */
  function markPearls(root) {
    [].forEach.call(root.querySelectorAll("strong:first-child"), function (s) {
      var box = s.parentNode;
      if (/^\s*(clinical )?pearl/i.test(s.textContent) && !/^H[2-4]$/.test(box.tagName) && !box.classList.contains("note-h")) box.classList.add("pearl-note");
    });
  }

  function enhanceLessonBody(main, noteItem) {
    var body = main.querySelector(".anatomy-detail-body");
    if (!body) return;
    structureLessonBody(body);
    var heads = [];
    [].slice.call(body.children).forEach(function (c) {
      var isHead = /^H[2-4]$/.test(c.tagName) ||
        (c.tagName === "P" && c.children.length === 1 && c.firstElementChild.tagName === "STRONG" &&
         c.textContent.trim() === c.firstElementChild.textContent.trim() && c.textContent.trim().length < 80);
      if (!isHead) return;
      c.classList.add("note-h");
      c.id = "lh-" + heads.length;
      if (/clinical relevance|clinical pearl|pitfall|red flag/i.test(c.textContent)) c.classList.add("is-clinical");
      if (/clinical relevance|pearl/i.test(c.textContent)) c.classList.add("is-pearl");
      heads.push(c);
    });
    markPearls(body);
    var anchor = body;
    if (noteItem && noteItem.keyPoints && noteItem.keyPoints.length) {
      var kp = h('<aside class="lesson-keypoints" aria-label="Key points"><div class="lk-label mono">Key points</div><ul></ul></aside>');
      noteItem.keyPoints.forEach(function (t) { kp.querySelector("ul").appendChild(h("<li>" + t + "</li>")); });
      body.parentNode.insertBefore(kp, body);
    }
    if (heads.length < 3) return;
    var outline = h('<nav class="lesson-outline" aria-label="On this page"><div class="lo-label mono">On this page</div><ol></ol></nav>');
    var ol = outline.querySelector("ol"), links = [];
    heads.forEach(function (hd) {
      var a = h('<a href="#' + hd.id + '"></a>');
      a.textContent = hd.textContent.replace(/:\s*$/, "");
      a.addEventListener("click", function (e) {
        e.preventDefault();
        hd.scrollIntoView({ behavior: "smooth", block: "start" });
      });
      var li = document.createElement("li"); li.appendChild(a); ol.appendChild(li); links.push(a);
    });
    body.parentNode.insertBefore(outline, body);
    if (lessonSpy) { lessonSpy.disconnect(); lessonSpy = null; }
    if ("IntersectionObserver" in window) {
      lessonSpy = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (!en.isIntersecting) return;
          var i = heads.indexOf(en.target);
          links.forEach(function (a, j) { a.classList.toggle("on", j === i); });
        });
      }, { rootMargin: "-18% 0px -72% 0px" });
      heads.forEach(function (hd) { lessonSpy.observe(hd); });
    }
  }

  function paintLessonProgress(nav) {
    var box = nav.querySelector(".lesson-nav-progress");
    if (!box) return;
    var all = nav.querySelectorAll(".lesson-nav-item").length, done = nav.querySelectorAll(".lesson-nav-item.learned").length;
    box.querySelector("span").textContent = done + " of " + all + " learned";
    box.querySelector("b").style.width = (all ? done / all * 100 : 0) + "%";
  }

  /* One quiet row of actions under a lesson. */
  var ACTION_ICONS = {
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    cards: '<rect x="3" y="7" width="13" height="13" rx="2"/><path d="M8 4h11a2 2 0 0 1 2 2v11"/>',
    save: '<path d="M12 4v11m-5-5 5 5 5-5M5 20h14"/>',
    file: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/>'
  };
  function actionIcon(name) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ACTION_ICONS[name] + '</svg>';
  }
  function actionButton(icon, label) {
    return h('<button type="button" class="act-btn">' + actionIcon(icon) + '<span>' + esc(label) + '</span></button>');
  }
  function downloadCardsCsv(mod, cards, title) {
    function cell(html) { return '"' + stripHtml(html).replace(/\s+/g, " ").replace(/"/g, '""') + '"'; }
    var rows = cards.map(function (c) {
      var owner = cardOwnerId(c, mod.id);
      return cell(effectiveFront(owner, c)) + "," + cell(effectiveBack(owner, c));
    });
    var url = URL.createObjectURL(new Blob(["﻿" + rows.join("\r\n")], { type: "text/csv;charset=utf-8" }));
    var a = document.createElement("a");
    a.href = url;
    a.download = (String(title).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "lesson") + "-flashcards.csv";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }
  function appendLessonActions(main, mod, topic, title, data) {
    var item = { kind: topic.kind, index: topic.index };
    var cards = topic.kind === "note" && data && data.topics && data.topics.length ? cardsForNote(mod, data) : [];
    if (!cards.length) cards = relatedCardsForTopic(title);
    var bar = h('<div class="lesson-actions" role="group" aria-label="Lesson actions"></div>');

    var on = isLessonLearned(mod.id, item);
    var learned = actionButton("check", on ? "Learned" : "Mark learned");
    learned.setAttribute("aria-pressed", on ? "true" : "false");
    learned.addEventListener("click", function () {
      var now = learned.getAttribute("aria-pressed") !== "true";
      setLessonLearned(mod.id, item, now);
      learned.setAttribute("aria-pressed", now ? "true" : "false");
      learned.querySelector("span").textContent = now ? "Learned" : "Mark learned";
      [].forEach.call(document.querySelectorAll(".lesson-nav-item.active"), function (n) { n.classList.toggle("learned", now); });
      [].forEach.call(document.querySelectorAll(".lesson-nav"), paintLessonProgress);
    });
    bar.appendChild(learned);

    var mark = bookmarkButton({
      id: mod.id + "::anatomy::" + topic.kind + topic.index,
      title: title, moduleId: mod.id, moduleTitle: mod.title, tab: "anatomy",
      snippet: stripHtml((data && (data.html || data.note)) || "").slice(0, 220)
    });
    mark.classList.add("act-btn");
    mark.removeAttribute("data-tip");
    mark.appendChild(h('<span class="bm-off">Bookmark</span>'));
    mark.appendChild(h('<span class="bm-on">Bookmarked</span>'));
    mark.removeAttribute("aria-label");
    mark.addEventListener("click", function () { mark.removeAttribute("data-tip"); mark.removeAttribute("aria-label"); });
    bar.appendChild(mark);

    if (cards.length) {
      var study = actionButton("cards", cards.length + " flashcard" + (cards.length === 1 ? "" : "s"));
      study.addEventListener("click", function () { startAnatomyTopicSession(mod, cards, title, topic); });
      bar.appendChild(study);
    }

    var wrap = h('<div class="act-save"></div>');
    var save = actionButton("save", "Save as file");
    var menu = h('<div class="act-menu" hidden></div>');
    var pdf = actionButton("file", "PDF of this lesson");
    pdf.addEventListener("click", function () { menu.hidden = true; save.setAttribute("aria-expanded", "false"); window.print(); });
    menu.appendChild(pdf);
    if (cards.length) {
      var csv = actionButton("file", "CSV of flashcards");
      csv.addEventListener("click", function () { menu.hidden = true; save.setAttribute("aria-expanded", "false"); downloadCardsCsv(mod, cards, title); });
      menu.appendChild(csv);
    }
    save.setAttribute("aria-expanded", "false");
    save.addEventListener("click", function () {
      menu.hidden = !menu.hidden;
      save.setAttribute("aria-expanded", menu.hidden ? "false" : "true");
    });
    wrap.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && !menu.hidden) { e.stopPropagation(); menu.hidden = true; save.setAttribute("aria-expanded", "false"); save.focus(); }
    });
    wrap.addEventListener("focusout", function (e) {
      if (e.relatedTarget && !wrap.contains(e.relatedTarget)) { menu.hidden = true; save.setAttribute("aria-expanded", "false"); }
    });
    wrap.appendChild(save); wrap.appendChild(menu);
    bar.appendChild(wrap);
    main.appendChild(bar);
  }

  /* Footer nav: jump straight to the next lesson in this module's Notes+
   * Diagrams sequence, wrapping back to the first after the last. Omitted
   * entirely when there's nothing else to go to. */
  function appendNextLessonNav(main, mod, pane, notes, diagrams, topic) {
    var list = combinedAnatomyList(notes, diagrams);
    if (list.length < 2) return;
    var pos = anatomyListPos(list, topic);
    if (pos === -1) return;
    var next = list[(pos + 1) % list.length];
    var btn = h(
      '<button type="button" class="lesson-next">' +
        '<span class="lesson-next-copy"><span class="lesson-next-label">Next lesson</span>' +
        '<span class="lesson-next-title">' + esc(next.title) + '</span></span>' +
        '<span class="lesson-next-arrow" aria-hidden="true">&rarr;</span>' +
      '</button>'
    );
    btn.addEventListener("click", function () {
      state.anatomyTopic = { kind: next.kind, index: next.index };
      renderAnatomyPane(pane, mod);
      window.scrollTo(0, 0);
    });
    main.appendChild(btn);
  }

  /* One closing card for a lesson: actions, then next. On wide screens the
     actions and key points sit in a right column instead. */
  function groupLessonFoot(main) {
    if (window.matchMedia("(min-width: 1200px)").matches) {
      var extras = main.querySelectorAll(":scope > .lesson-actions, .lesson-keypoints");
      if (extras.length) {
        var side = h('<aside class="lesson-side" aria-label="Lesson actions and key points"></aside>');
        [].forEach.call(extras, function (n) { side.appendChild(n); });
        main.parentNode.appendChild(side);
      }
    }
    var parts = main.querySelectorAll(":scope > .lesson-actions, :scope > .lesson-next");
    if (!parts.length) return;
    var foot = h('<div class="lesson-foot"></div>');
    [].forEach.call(parts, function (n) { foot.appendChild(n); });
    main.appendChild(foot);
  }

  /* Updates the slim sticky strip's current-section label, when present. */
  function setStickyCurrent(text) {
    var node = el("phCurrent"), sep = el("phCurrentSep");
    if (!node) return;
    node.textContent = text;
    var hide = !text || text === node.getAttribute("data-root");
    node.hidden = hide;
    if (sep) sep.hidden = hide;
  }

  /* ---- "Test yourself" -- link an anatomy note/diagram to flashcards that
   * touch the same topic, anywhere in the app (not just this module), so a
   * learner can drill straight from the anatomy page instead of hunting
   * through the Cards tab. Matching is a lightweight keyword heuristic
   * (topic title -> significant words -> card tags/front text) rather than
   * hand-tagged links, so it works for every module with no content changes. */
  var TOPIC_STOPWORDS = ["the","and","a","an","of","in","on","at","for","with","its","vs","essentials","glance","why","matters","concept","layers"];
  function relatedCardsForTopic(title) {
    var words = String(title || "").toLowerCase()
      .replace(/[’'"()]/g, "")
      .split(/[\s\-,&/]+/)
      .filter(function (w) { return w.length > 2 && TOPIC_STOPWORDS.indexOf(w) === -1; });
    if (!words.length) return [];
    var res = [];
    allCardsTagged().forEach(function (c) {
      var hay = ((c.tags || []).join(" ") + " " + (c.front || "")).toLowerCase();
      var hit = words.some(function (w) {
        var re = new RegExp("\\b" + w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\b");
        return re.test(hay);
      });
      if (hit) res.push(c);
    });
    return res;
  }

  /* Cases that share this note's topic, so a note is never a dead end. */
  function appendRelatedCases(wrap, mod, note) {
    var rel = note ? casesForNote(mod, note) : [];
    if (!rel.length) return;
    var box = h('<div class="topic-related"><div class="topic-related-h">Practice cases on this topic</div><div class="topic-related-list"></div></div>');
    rel.forEach(function (r) {
      var b = h('<button type="button" class="topic-related-item"><span class="mono">Case ' + (r.i + 1) + '</span><span>' + esc(r.c.preview || teaserOf(r.c.stem, 90)) + '</span></button>');
      b.addEventListener("click", function () { openCase(mod.id, r.i); });
      box.querySelector(".topic-related-list").appendChild(b);
    });
    wrap.appendChild(box);
  }

  function startAnatomyTopicSession(mod, cards, title, topicRef) {
    state.screen = "study"; state.session = null;
    var root = el("screen-study");
    root.innerHTML = "";
    var crumb = h('<button class="crumb">&larr; Back to ' + esc(title) + '</button>');
    crumb.addEventListener("click", function () {
      state.screen = "module"; state.moduleId = mod.id; state.tab = "anatomy"; state.anatomyTopic = topicRef; state.session = null;
      renderModule(mod.id);
      showScreen("module");
    });
    root.appendChild(crumb);
    root.appendChild(h('<div class="eyebrow">Testing yourself on</div>'));
    root.appendChild(h('<h1 class="h-lead">' + esc(title) + '</h1>'));
    var body = h('<div class="study-all-body"></div>');
    root.appendChild(body);
    var virtualMod = { id: "__all__", title: title, trackName: mod.trackName || mod.track, cards: cards };
    startSession(body, virtualMod, "topic", cards);
    showScreen("study");
  }

  /* First real image src referenced inside a note's HTML, if any -- used
     as the card's media-slot thumbnail. Notes with no figure yet fall back
     to a tinted icon tile instead of a broken/missing image. */
  function firstImageSrc(html) {
    var m = /<img[^>]*\ssrc=['"]([^'"]+)['"]/.exec(html || "");
    return m ? m[1] : null;
  }
  function teaserOf(html, max) {
    var t = stripHtml(html);
    if (t.length > max) t = t.slice(0, max).replace(/\s+\S*$/, "") + "…";
    return t;
  }

  function buildAnatomyTopicList(mod, pane, notes, diagrams) {
    var wrap = h('<div class="anatomy-topics"></div>');
    var modTrack = trackById(mod.track);
    var trackStyle = modTrack && modTrack.color ? ' style="--track-color:' + modTrack.color + '"' : "";

    if (!notes.length && !diagrams.length) {
      wrap.appendChild(h('<div class="panel">' + emptyNote("Anatomy content for this module is in progress.").outerHTML + '</div>'));
      return wrap;
    }

    var filterBar = h(
      '<div class="tg-filter-bar">' +
        '<button type="button" class="tg-filter active" data-kind="all">All</button>' +
        (notes.length ? '<button type="button" class="tg-filter" data-kind="note">Notes</button>' : '') +
        (diagrams.length ? '<button type="button" class="tg-filter" data-kind="diagram">Diagrams</button>' : '') +
      '</div>'
    );
    if (notes.length) {
      var doneN = notes.filter(function (n, i) { return isLessonLearned(mod.id, { kind: "note", index: i }); }).length;
      var totalMin = notes.reduce(function (t, n) { return t + noteMinutes(n.html); }, 0);
      wrap.appendChild(h(
        '<div class="notes-progress"' + trackStyle + '><div class="np-top"><span><b>' + doneN + ' of ' + notes.length + '</b> notes learned</span><span class="np-min mono">~' + totalMin + ' min read</span></div>' +
        '<div class="np-bar" role="progressbar" aria-valuemin="0" aria-valuemax="' + notes.length + '" aria-valuenow="' + doneN + '"><i style="width:' + Math.round((doneN / notes.length) * 100) + '%"></i></div></div>'
      ));
    }
    wrap.appendChild(filterBar);

    /* Notes and diagrams render as two clearly separated sections (each with
       its own heading and grid) rather than one merged grid -- with uneven
       counts, mixing kinds meant a note card and a diagram card often ended
       up side by side in the same row, and with similarly-named topics
       (e.g. a "Facial nerve" note next to a "facial nerve's intratemporal
       course" diagram) that was easy to mistake for one card. */
    var sections = h('<div class="tg-sections"></div>');

    function buildGroup(kind, label, items, mapper) {
      var group = h(
        '<section class="tg-group" data-kind="' + kind + '">' +
          '<div class="tg-group-head"><span class="tg-group-dot ' + kind + '"></span>' +
          '<h3 class="tg-group-title">' + label + '</h3>' +
          '<span class="tg-group-rule" aria-hidden="true"></span>' +
          '<span class="tg-group-count mono">' + items.length + '</span></div>' +
          '<div class="tg-grid"></div>' +
        '</section>'
      );
      var grid = group.querySelector(".tg-grid");
      items.forEach(function (item, i) { grid.appendChild(mapper(item, i)); });
      sections.appendChild(group);
    }

    if (notes.length) {
      buildGroup("note", "Notes", notes, function (n, i) {
        var src = firstImageSrc(n.html);
        var media = src
          ? '<img src="' + esc(src) + '" alt="" loading="lazy">'
          : trackBadge(modTrack, "tg-placeholder-icon", 26);
        var card = h(
          '<button type="button" class="tg-card' + (src ? '' : ' no-img') + (isLessonLearned(mod.id, { kind: "note", index: i }) ? ' is-learned' : '') + '" data-kind="note"' + trackStyle + '>' +
            '<div class="tg-media">' + media + '</div>' +
            '<div class="tg-body"><h3>' + esc(n.title) + '</h3><p>' + esc(teaserOf(n.html, 110)) + '</p>' +
            '<span class="tg-chip">Note</span><span class="tg-min mono">~' + noteMinutes(n.html) + ' min read</span>' +
            '<span class="tg-check" aria-label="Learned"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg></span></div>' +
          '</button>'
        );
        card.addEventListener("click", function () {
          state.anatomyTopic = { kind: "note", index: i };
          renderAnatomyPane(pane, mod);
        });
        return card;
      });
    }

    if (diagrams.length) {
      buildGroup("diagram", "Diagrams", diagrams, function (dg, i) {
        var src = dg.kind === "image" ? dg.src : null;
        var media = src
          ? '<img src="' + esc(src) + '" alt="" loading="lazy">'
          : trackBadge(modTrack, "tg-placeholder-icon", 26);
        var teaser = dg.note ? teaserOf(dg.note, 110) : "";
        var card = h(
          '<button type="button" class="tg-card' + (src ? '' : ' no-img') + '" data-kind="diagram"' + trackStyle + '>' +
            '<div class="tg-media">' + media + '</div>' +
            '<div class="tg-body"><h3>' + esc(dg.title) + '</h3>' + (teaser ? '<p>' + esc(teaser) + '</p>' : '<p>&nbsp;</p>') +
            '<span class="tg-chip diagram">Diagram</span></div>' +
          '</button>'
        );
        card.addEventListener("click", function () {
          state.anatomyTopic = { kind: "diagram", index: i };
          renderAnatomyPane(pane, mod);
        });
        return card;
      });
    }

    wrap.appendChild(sections);

    /* filter pills: animated sliding underline + fade transition, now
       toggling whole Notes/Diagrams sections rather than individual cards */
    var indicator = h('<span class="tg-filter-indicator"></span>');
    filterBar.appendChild(indicator);
    function positionIndicator() {
      var active = filterBar.querySelector(".tg-filter.active");
      if (!active) return;
      placeIndicator(indicator, active.offsetLeft, 0, active.offsetWidth, null);
    }
    setTimeout(positionIndicator, 0);
    filterBar.querySelectorAll(".tg-filter").forEach(function (pill) {
      pill.addEventListener("click", function () {
        filterBar.querySelectorAll(".tg-filter").forEach(function (p) { p.classList.toggle("active", p === pill); });
        positionIndicator();
        var kind = pill.dataset.kind;
        sections.classList.add("tg-grid-fade");
        setTimeout(function () {
          sections.querySelectorAll(".tg-group").forEach(function (group) {
            group.style.display = (kind === "all" || group.dataset.kind === kind) ? "" : "none";
          });
          sections.classList.remove("tg-grid-fade");
        }, 140);
      });
    });

    return wrap;
  }

  /* A labeled diagram: kind "svg" (author-drawn, default) or "image" (a real
   * raster image with percent-coordinate labels + a required source line). */
  /* A structure present in both halves of a side-by-side comparison diagram
   * (e.g. pediatric vs adult airway) can appear as two entries in `labels`
   * that share one `id` -- grouping them here means they get one shared
   * display number, one shared sidebar row, and reveal/hide together as a
   * single click target, with their descriptions combined once revealed,
   * instead of the old one-row-per-array-entry behavior (which left the
   * second same-id entry's row permanently stuck showing "?"). */
  function groupDiagramLabels(labels) {
    var order = [], byId = {};
    labels.forEach(function (L) {
      if (!byId[L.id]) { byId[L.id] = []; order.push(L.id); }
      byId[L.id].push(L);
    });
    function numberOf(id) { return order.indexOf(id) + 1; }
    function textOf(id) {
      var seen = {}, out = [];
      byId[id].forEach(function (L) { if (!seen[L.text]) { seen[L.text] = true; out.push(L.text); } });
      return out.join(" ");
    }
    return { order: order, byId: byId, numberOf: numberOf, textOf: textOf };
  }

  function buildDiagramPanel(dg) {
    var revealed = {};
    var grouped = groupDiagramLabels(dg.labels);
    var panel = h('<div class="panel" data-anchor="anatomy-diagram-' + esc(dg.id || "") + '"></div>');
    panel.appendChild(h('<h3>' + esc(dg.title) + '</h3>'));
    if (dg.note) panel.appendChild(h('<p class="sub" style="margin:6px 0 14px;font-size:13.5px">' + esc(dg.note) + '</p>'));

    var list = h('<ul class="label-list"></ul>');
    function updateRow(id, isOn) {
      var row = list.querySelector('[data-row="' + id + '"]');
      row.classList.toggle("revealed", isOn);
      row.querySelector("span").textContent = isOn ? grouped.textOf(id) : ("Landmark " + grouped.numberOf(id));
      row.querySelector("button").textContent = isOn ? "✓" : "?";
    }

    var built = dg.kind === "image" ? buildImageDiagramStage(dg, grouped, revealed, updateRow) : buildSvgDiagramStage(dg, grouped, revealed, updateRow);
    var split = h('<div class="diagram-split"></div>');
    var side = h('<div class="diagram-legend"></div>');
    split.appendChild(built.stage);
    split.appendChild(side);
    panel.appendChild(split);

    var toggle = h('<button class="btn small">Reveal all labels</button>');
    side.appendChild(toggle);

    grouped.order.forEach(function (id) {
      var num = grouped.numberOf(id);
      var li = h('<li data-row="' + id + '"><button aria-label="Reveal landmark ' + num + '">?</button><span>Landmark ' + num + '</span></li>');
      li.querySelector("button").addEventListener("click", function () { built.toggleLabel(id); });
      function hl(on) { built.stage.querySelectorAll('[data-hot="' + id + '"]').forEach(function (n) { n.classList.toggle("hl", on); }); }
      li.addEventListener("mouseenter", function () { hl(true); });
      li.addEventListener("mouseleave", function () { hl(false); });
      li.addEventListener("focusin", function () { hl(true); });
      li.addEventListener("focusout", function () { hl(false); });
      list.appendChild(li);
    });
    side.appendChild(list);

    var allOn = false;
    toggle.addEventListener("click", function () {
      allOn = !allOn;
      grouped.order.forEach(function (id) { if (!!revealed[id] !== allOn) built.toggleLabel(id); });
      toggle.textContent = allOn ? "Hide all labels" : "Reveal all labels";
    });

    if (dg.kind === "image" && dg.source) panel.appendChild(h('<p class="media-source">Source: ' + esc(dg.source) + '</p>'));
    return panel;
  }

  /* kind:"svg", author-drawn shapes with point-anchored leader-line labels. */
  function buildSvgDiagramStage(dg, grouped, revealed, updateRow) {
    var hotspots = dg.labels.map(function (L) {
      var num = grouped.numberOf(L.id);
      return '<g class="hotspot" tabindex="0" role="button" aria-label="Reveal landmark ' + num + '" data-hot="' + L.id + '">' +
        '<circle cx="' + L.px + '" cy="' + L.py + '" r="9"/>' +
        '<text class="hot-num" x="' + L.px + '" y="' + (L.py + 3) + '" text-anchor="middle">' + num + '</text></g>';
    }).join("");

    var stage = h(
      '<div class="diagram-stage">' +
        '<svg viewBox="' + dg.viewBox + '" role="img" aria-label="' + esc(dg.title) + '">' +
          dg.base + hotspots +
        '</svg>' +
      '</div>'
    );

    function toggleLabel(id) {
      revealed[id] = !revealed[id];
      stage.querySelectorAll('[data-hot="' + id + '"]').forEach(function (g) { g.classList.toggle("revealed", revealed[id]); });
      updateRow(id, revealed[id]);
    }

    stage.querySelectorAll(".hotspot").forEach(function (g) {
      function act() { toggleLabel(g.dataset.hot); }
      g.addEventListener("click", act);
      g.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); act(); } });
    });

    return { stage: stage, toggleLabel: toggleLabel };
  }

  /* kind:"image", a real raster image; labels are percent-positioned dots
   * so they scale with the image at any size. */
  function buildImageDiagramStage(dg, grouped, revealed, updateRow) {
    var dots = dg.labels.map(function (L) {
      var num = grouped.numberOf(L.id);
      if (dg.occlude && L.box) {
        var b = L.box;
        var extra = (L.extra || []).map(function (e) {
          return '<button type="button" class="img-occ img-occ-extra" tabindex="-1" aria-hidden="true" style="left:' + e.x + '%;top:' + e.y + '%;width:' + e.w + '%;height:' + e.h + '%" data-hot="' + L.id + '"></button>';
        }).join("");
        return '<button type="button" class="img-occ" style="left:' + b.x + '%;top:' + b.y + '%;width:' + b.w + '%;height:' + b.h + '%" data-hot="' + L.id + '" aria-label="Reveal landmark ' + num + '"><span class="occ-num">' + num + '</span></button>' + extra;
      }
      return '<button type="button" class="img-dot" style="left:' + L.xPct + '%;top:' + L.yPct + '%" data-hot="' + L.id + '" aria-label="Reveal landmark ' + num + '">' +
        '<span class="dot">' + num + '</span>' +
      '</button>';
    }).join("");
    var stage = h(
      '<div class="diagram-stage image-stage">' +
        '<div class="img-frame">' +
          '<img class="zoomable" src="' + esc(dg.src) + '" alt="' + esc(dg.title) + '" loading="lazy" tabindex="0" role="button">' +
          dots +
        '</div>' +
      '</div>'
    );

    function toggleLabel(id) {
      revealed[id] = !revealed[id];
      stage.querySelectorAll('[data-hot="' + id + '"]').forEach(function (btn) { btn.classList.toggle("revealed", revealed[id]); });
      updateRow(id, revealed[id]);
    }

    stage.querySelectorAll(".img-dot, .img-occ").forEach(function (btn) {
      btn.addEventListener("click", function () { toggleLabel(btn.dataset.hot); });
    });

    return { stage: stage, toggleLabel: toggleLabel };
  }

  /* ---- CT stack viewer: a PACS-style scroller over an ordered slice stack ---- */
  function buildStackPanel(stack) {
    var idx = 0, showLabels = false;
    // Prefetch every slice up front so scrolling the stack is smooth.
    stack.slices.forEach(function (src) { var im = new Image(); im.src = src; });

    var panel = h('<div class="panel stack-panel"></div>');
    panel.appendChild(h('<h3>' + esc(stack.title) + '</h3>'));
    if (stack.note) panel.appendChild(h('<p class="sub" style="margin:6px 0 14px;font-size:13.5px">' + esc(stack.note) + '</p>'));

    var stage = h(
      '<div class="stack-stage" tabindex="0" role="group" aria-label="' + esc(stack.title) + ' slice viewer, use the slider or the up and down arrow keys to scroll">' +
        '<img class="stack-img" src="' + esc(stack.slices[0]) + '" alt="' + esc(stack.title) + ', slice 1 of ' + stack.slices.length + '">' +
        '<div class="stack-labels"></div>' +
      '</div>'
    );
    panel.appendChild(stage);
    var img = stage.querySelector(".stack-img");
    var labelsLayer = stage.querySelector(".stack-labels");

    var controls = h(
      '<div class="stack-controls">' +
        '<input type="range" class="stack-slider" min="0" max="' + (stack.slices.length - 1) + '" value="0" aria-label="' + esc(stack.title) + ' slice">' +
        '<div class="stack-meta">' +
          '<span class="stack-counter mono">Slice 1 / ' + stack.slices.length + '</span>' +
          '<button class="btn small stack-label-toggle" type="button" aria-pressed="false">Show labels</button>' +
        '</div>' +
      '</div>'
    );
    panel.appendChild(controls);
    panel.appendChild(h('<p class="media-source">Source: ' + esc(stack.source) + '</p>'));

    var slider = controls.querySelector(".stack-slider");
    var counter = controls.querySelector(".stack-counter");
    var labelBtn = controls.querySelector(".stack-label-toggle");

    function renderLabels() {
      labelsLayer.innerHTML = "";
      if (!showLabels) return;
      ((stack.labels && stack.labels[idx]) || []).forEach(function (L) {
        labelsLayer.appendChild(h(
          '<span class="stack-label" style="left:' + L.xPct + '%;top:' + L.yPct + '%">' +
            '<span class="dot"></span><span class="lbl-pill">' + esc(L.text) + '</span>' +
          '</span>'
        ));
      });
    }

    function goToSlice(n) {
      idx = Math.max(0, Math.min(stack.slices.length - 1, n));
      img.src = stack.slices[idx];
      img.alt = stack.title + ", slice " + (idx + 1) + " of " + stack.slices.length;
      slider.value = idx;
      counter.textContent = "Slice " + (idx + 1) + " / " + stack.slices.length;
      renderLabels();
    }

    slider.addEventListener("input", function () { goToSlice(parseInt(slider.value, 10)); });
    stage.addEventListener("wheel", function (e) {
      e.preventDefault();
      goToSlice(idx + (e.deltaY > 0 ? 1 : -1));
    }, { passive: false });
    stage.addEventListener("keydown", function (e) {
      if (e.key === "ArrowUp") { e.preventDefault(); goToSlice(idx + 1); }
      else if (e.key === "ArrowDown") { e.preventDefault(); goToSlice(idx - 1); }
    });
    labelBtn.addEventListener("click", function () {
      showLabels = !showLabels;
      labelBtn.setAttribute("aria-pressed", showLabels ? "true" : "false");
      labelBtn.textContent = showLabels ? "Hide labels" : "Show labels";
      renderLabels();
    });

    return panel;
  }

  /* ---- Clinical tab ----
   * When a subspecialty has more than a couple of clinical blocks, a jump
   * nav sits alongside them (same .lesson-nav look as the anatomy detail
   * sidebar) so a learner can skip straight to a topic instead of scrolling
   * past everything before it -- and a scrollspy keeps the active item in
   * sync with whatever block is actually in view. */
  function buildClinicalPane(mod) {
    var pane = h('<div class="tabpane" data-pane="clinical"></div>');
    var c = mod.clinical || {};
    var blocks = c.blocks || [];
    if (blocks.length === 0) {
      pane.appendChild(emptyNote("Clinical content for this module is in progress."));
      return pane;
    }

    var trackObj = trackById(mod.track);
    var trackStyle = trackObj && trackObj.color ? ' style="--track-color:' + trackObj.color + '"' : "";
    var showNav = blocks.length > 2;
    var shell = showNav ? h('<div class="clinical-shell lesson-shell"></div>') : null;
    var nav = null, navList = null, timeLabel = null;
    var wordCounts = [];

    if (showNav) {
      nav = h('<nav class="lesson-nav" aria-label="Jump to a topic in this section"' + trackStyle + '></nav>');
      nav.appendChild(h('<div class="lesson-nav-label mono">' + esc(mod.trackName || mod.track) + ' &middot; Clinical</div>'));
      timeLabel = h('<div class="lesson-nav-time mono"></div>');
      nav.appendChild(timeLabel);
      navList = h('<div class="lesson-nav-list"></div>');
      navList.appendChild(h('<div class="lesson-nav-track"><i class="lesson-nav-thumb"></i></div>'));
      nav.appendChild(navList);
      shell.appendChild(nav);
    }

    var main = showNav ? h('<div class="lesson-main"></div>') : pane;
    var isAbbr = mod.id === "abbreviations";
    function abbrTrack(title) {
      var map = [[/otology/i, "otology"], [/rhinology/i, "rhinology"], [/laryngology/i, "laryngology"], [/head & neck/i, "head-neck"], [/pediatric/i, "pediatric"], [/facial/i, "facial-plastics"], [/emergenc/i, "emergencies"]];
      for (var i = 0; i < map.length; i++) if (map[i][0].test(title)) return trackById(map[i][1]);
      return trackById("foundations");
    }
    var kindEntries = [], kindCounts = {}, kindOrder = [];
    blocks.forEach(function (b) {
      var kd = clinicalKind(b.title);
      if (!kindCounts[kd.k]) { kindCounts[kd.k] = 0; kindOrder.push(kd); }
      kindCounts[kd.k]++;
    });
    var filterBar = null;
    if (kindOrder.length > 1 && !isAbbr) {
      filterBar = h('<div class="cl-filter" role="group" aria-label="Filter blocks by type"></div>');
      filterBar.appendChild(h('<button type="button" class="cl-chip active" data-k="all">All<span>' + blocks.length + '</span></button>'));
      ["mgmt", "dx", "ddx", "cx", "core"].forEach(function (k) {
        var kd = kindOrder.filter(function (x) { return x.k === k; })[0];
        if (kd) filterBar.appendChild(h('<button type="button" class="cl-chip cl-' + k + '" data-k="' + k + '"><i></i>' + kd.label + '<span>' + kindCounts[k] + '</span></button>'));
      });
      pane.appendChild(filterBar);
    }
    blocks.forEach(function (b, i) {
      var anchor = "clinical-block-" + esc(b.id || "");
      var kind = isAbbr ? { k: "abbr", label: "" } : clinicalKind(b.title);
      var abTrk = isAbbr ? abbrTrack(b.title) : null;
      var p = h('<div class="panel' + (b.pearl ? ' pearl' : '') + ' cl-' + kind.k + '" data-anchor="' + anchor + '"' + (abTrk && abTrk.color ? ' style="--cl:' + abTrk.color + '"' : '') + '>' + (kind.label ? '<div class="cl-kind mono">' + kind.label + '</div>' : '') + '<h3>' + esc(b.title) + '</h3></div>');
      var blockText = stripHtml(b.html || "");
      var blockActions = h('<div class="panel-actions"></div>');
      blockActions.appendChild(bookmarkButton({
        id: mod.id + "::clinical::" + (b.id || i),
        title: b.title, moduleId: mod.id, moduleTitle: mod.title, tab: "clinical", anchor: anchor,
        snippet: blockText.slice(0, 220)
      }));
      if (blockText) blockActions.appendChild(audioBriefButton(function () { return blockText; }, b.title));
      p.appendChild(blockActions);
      if (b.key && b.key.length) p.appendChild(h('<ul class="cl-key" aria-label="Key points">' + b.key.map(function (k2) { return '<li>' + k2 + '</li>'; }).join("") + '</ul>'));
      if (b.html) p.appendChild(h('<div>' + b.html + '</div>'));
      if (b.table) {
        p.appendChild(h(
          '<div class="tbl-scroll"><table><thead><tr>' +
            b.table.head.map(function (x) { return '<th>' + x + '</th>'; }).join("") +
          '</tr></thead><tbody>' +
            b.table.rows.map(function (r) { return '<tr>' + r.map(function (c2) { return '<td>' + c2 + '</td>'; }).join("") + '</tr>'; }).join("") +
          '</tbody></table></div>'
        ));
      }
      if (b.tool) appendToolBox(p, b.tool);
      main.appendChild(p);
      var entry = { p: p, k: kind.k, btn: null };
      kindEntries.push(entry);

      var blockWords = countWords(b.title) + countWords(stripHtml(b.html)) +
        (b.table ? countWords(b.table.head.join(" ")) + countWords(b.table.rows.map(function (r) { return r.join(" "); }).join(" ")) : 0);
      wordCounts.push(blockWords);

      if (showNav) {
        var btn = h(
          '<button type="button" class="lesson-nav-item' + (i === 0 ? ' active' : '') + '"' + (i === 0 ? ' aria-current="page"' : '') + ' data-anchor-target="' + anchor + '" data-nav-index="' + i + '">' +
            '<span class="lesson-nav-dot"></span><span class="lesson-nav-item-title">' + esc(b.title) + '</span>' +
          '</button>'
        );
        btn.addEventListener("click", function () {
          if (p.scrollIntoView) p.scrollIntoView({ behavior: "smooth", block: "start" });
          setClinicalNavActive(nav, timeLabel, wordCounts, i);
        });
        navList.appendChild(btn);
        entry.btn = btn;
      }
    });

    if (filterBar) {
      filterBar.addEventListener("click", function (e) {
        var chip = e.target.closest && e.target.closest(".cl-chip");
        if (!chip) return;
        var k = chip.getAttribute("data-k");
        [].forEach.call(filterBar.children, function (c2) { c2.classList.toggle("active", c2 === chip); });
        kindEntries.forEach(function (en) {
          var show = k === "all" || en.k === k;
          en.p.hidden = !show;
          if (en.btn) en.btn.hidden = !show;
        });
      });
    }

    if (showNav) {
      shell.appendChild(main);
      pane.appendChild(shell);
      setClinicalNavActive(nav, timeLabel, wordCounts, 0);
    }

    linkGlossaryTerms(pane);
    enhanceReferenceTables(pane);
    if (mod.id === ACTIVE_RECALL_MODULE_ID && state.activeRecall) applyActiveRecallMask(main);
    if (showNav) initClinicalScrollspy(pane, nav, timeLabel, wordCounts);
    return pane;
  }

  /* Clinical block type, read from its title, drives the colored stripe and
   * kicker so a long scroll of blocks is easy to tell apart. */
  function clinicalKind(title) {
    var t = String(title || "");
    if (/complication/i.test(t)) return { k: "cx", label: "Complications" };
    if (/management|treatment|therap|ladder|surg|indicat|prescrib|laryngoscopy|dissection|reconstruction|tracheostomy|drainage|approach|when to/i.test(t)) return { k: "mgmt", label: "Management" };
    if (/work-?up|diagnos|testing|imaging|investigation|screen|grading|staging|criteria|scale|classification|scoring|endoscop|exam\b/i.test(t)) return { k: "dx", label: "Diagnosis" };
    if (/\bvs\b|versus|differential|contrast|compar|mimic/i.test(t)) return { k: "ddx", label: "Differential" };
    return { k: "core", label: "Core" };
  }

  function countWords(text) {
    if (!text) return 0;
    var m = text.trim().match(/\S+/g);
    return m ? m.length : 0;
  }

  /* Shared by the scrollspy IO callback and by a nav click (so the reading
   * time and trackline update immediately on click, without waiting for the
   * smooth-scroll to actually cross the intersection threshold). */
  function setClinicalNavActive(nav, timeLabel, wordCounts, index) {
    var items = nav.querySelectorAll(".lesson-nav-item");
    items.forEach(function (item) {
      var isActive = parseInt(item.getAttribute("data-nav-index"), 10) === index;
      item.classList.toggle("active", isActive);
      if (isActive) item.setAttribute("aria-current", "page"); else item.removeAttribute("aria-current");
    });
    if (timeLabel) {
      var remaining = wordCounts.slice(index).reduce(function (a, b) { return a + b; }, 0);
      var mins = Math.max(1, Math.round(remaining / 200));
      timeLabel.textContent = "~" + mins + " min left";
    }
    var thumb = nav.querySelector(".lesson-nav-thumb");
    if (thumb && items.length > 1) {
      var pct = index / (items.length - 1);
      thumb.style.top = (pct * 100) + "%";
    }
  }

  var clinicalScrollspyIO = null;
  function initClinicalScrollspy(pane, nav, timeLabel, wordCounts) {
    if (clinicalScrollspyIO) { clinicalScrollspyIO.disconnect(); clinicalScrollspyIO = null; }
    if (!("IntersectionObserver" in window)) return;
    var blocks = Array.prototype.slice.call(pane.querySelectorAll(".lesson-main > [data-anchor]"));
    if (!blocks.length) return;
    clinicalScrollspyIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        var index = blocks.indexOf(entry.target);
        if (index !== -1) setClinicalNavActive(nav, timeLabel, wordCounts, index);
      });
    }, { rootMargin: "-15% 0px -70% 0px", threshold: 0 });
    blocks.forEach(function (b) { clinicalScrollspyIO.observe(b); });
  }

  /* ---- 2-Minute Procedure Prep: bespoke Clinical-tab renderer ----
   * A dedicated layout for this one module instead of the generic
   * buildClinicalPane -- structured card-within-card briefs (scenario /
   * key-steps stepper / danger-structures / pearl), a subspecialty
   * accordion + filter chips in the sidebar, a "Pre-Scrub Check Mode"
   * click-to-reveal toggle, and a searchable quick-matcher table. Reads
   * procedures.js's structured block shape (subspecialty/scenario/
   * decisionPoints/keySteps/dangerStructures/pearl) rather than a single
   * html blob. */
  function loadPrescrubMode() {
    try { return localStorage.getItem("jeffent.prescrub") === "1"; } catch (e) { return false; }
  }
  function savePrescrubMode(on) {
    try { localStorage.setItem("jeffent.prescrub", on ? "1" : "0"); } catch (e) {}
  }

  function procReadTime(b) {
    var words = countWords(b.scenario) +
      (b.decisionPoints || []).reduce(function (a, t) { return a + countWords(t); }, 0) +
      (b.keySteps || []).reduce(function (a, t) { return a + countWords(t); }, 0) +
      countWords(b.dangerStructures) + countWords(b.pearl);
    var secs = Math.round(words / 200 * 60 / 15) * 15;
    return Math.max(30, secs);
  }

  /* Procedure briefs carry a short subspecialty label; map it to the track so
   * it wears the same color as that subspecialty on the home page. */
  var PROC_TRACK = { "Facial Plastics": "facial-plastics", "Head & Neck": "head-neck", "Laryngology": "laryngology", "Otology": "otology", "Pediatric": "pediatric", "Rhinology & Skull Base": "rhinology", "Sleep/Airway": "sleep", "Cross-Cutting": "foundations" };
  function procColor(sub) {
    var t = trackById(PROC_TRACK[sub] || "");
    return t && t.color ? t.color : "";
  }
  function procStyle(sub) { var c = procColor(sub); return c ? ' style="--track-color:' + c + '"' : ""; }

  function buildProceduresPane(mod) {
    var pane = h('<div class="tabpane proc-pane" data-pane="clinical"></div>');
    var c = mod.clinical || {};
    var blocks = c.blocks || [];
    if (blocks.length === 0) {
      pane.appendChild(emptyNote("Clinical content for this module is in progress."));
      return pane;
    }

    var groups = [];
    var byGroup = {};
    blocks.forEach(function (b) {
      var g = b.subspecialty || "Other";
      if (!byGroup[g]) { byGroup[g] = []; groups.push(g); }
      byGroup[g].push(b);
    });

    var shell = h('<div class="proc-shell lesson-shell"></div>');

    var nav = h('<nav class="lesson-nav proc-nav" aria-label="Browse procedures by subspecialty"></nav>');
    nav.appendChild(h('<div class="lesson-nav-label mono">2-Minute Procedure Prep</div>'));
    var chipRow = h('<div class="proc-chips"></div>');
    var chipAll = h('<button type="button" class="proc-chip active" data-filter="all">All</button>');
    chipRow.appendChild(chipAll);
    groups.forEach(function (g) {
      chipRow.appendChild(h('<button type="button" class="proc-chip" data-filter="' + esc(g) + '"' + procStyle(g) + '><i></i>' + esc(g) + '</button>'));
    });
    nav.appendChild(chipRow);

    var navList = h('<div class="proc-nav-list"></div>');
    groups.forEach(function (g) {
      var groupWrap = h('<div class="proc-nav-group open" data-group="' + esc(g) + '"' + procStyle(g) + '></div>');
      var head = h(
        '<button type="button" class="proc-nav-group-head">' +
          '<svg class="proc-nav-caret" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>' +
          '<span>' + esc(g) + '</span><span class="proc-nav-group-count">' + byGroup[g].length + '</span>' +
        '</button>'
      );
      head.addEventListener("click", function () { groupWrap.classList.toggle("open"); });
      groupWrap.appendChild(head);
      var sub = h('<div class="proc-nav-group-items"></div>');
      byGroup[g].forEach(function (b) {
        var anchor = "clinical-block-" + esc(b.id || "");
        var item = h(
          '<button type="button" class="lesson-nav-item" data-anchor-target="' + anchor + '">' +
            '<span class="lesson-nav-dot"></span><span class="lesson-nav-item-title">' + esc(b.title) + '</span>' +
          '</button>'
        );
        item.addEventListener("click", function () {
          var target = pane.querySelector('[data-anchor="' + anchor + '"]');
          if (target && target.scrollIntoView) target.scrollIntoView({ behavior: "smooth", block: "start" });
        });
        sub.appendChild(item);
      });
      groupWrap.appendChild(sub);
      navList.appendChild(groupWrap);
    });
    nav.appendChild(navList);
    shell.appendChild(nav);

    var main = h('<div class="lesson-main"></div>');

    /* Intro + searchable quick-matcher, replacing the old static table. */
    if (c.matcher) {
      var introCard = h('<div class="panel proc-intro"></div>');
      introCard.appendChild(h('<h3>How to use these briefs</h3>'));
      if (c.intro) introCard.appendChild(h("<p class='sub'>" + c.intro + "</p>"));
      var searchWrap = h(
        '<div class="proc-matcher-search">' +
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></svg>' +
          '<input type="text" class="proc-matcher-input" placeholder="Type a danger structure: RLN, carotid, chorda tympani…" aria-label="Filter procedures by danger structure">' +
        '</div>'
      );
      introCard.appendChild(searchWrap);
      var tbl = h(
        '<div class="tbl-scroll"><table class="proc-matcher-table"><thead><tr>' +
          c.matcher.head.map(function (x) { return "<th>" + esc(x) + "</th>"; }).join("") +
        "</tr></thead><tbody>" +
          c.matcher.rows.map(function (r) {
            return "<tr>" + r.map(function (cell) { return "<td>" + esc(cell) + "</td>"; }).join("") + "</tr>";
          }).join("") +
        "</tbody></table></div>"
      );
      introCard.appendChild(tbl);
      var matcherInput = searchWrap.querySelector(".proc-matcher-input");
      var matcherEmpty = h('<p class="empty-note proc-matcher-empty" hidden>No procedure has that danger structure listed.</p>');
      introCard.appendChild(matcherEmpty);
      matcherInput.addEventListener("input", function () {
        var q = matcherInput.value.trim().toLowerCase();
        var shown = 0;
        tbl.querySelectorAll("tbody tr").forEach(function (tr) {
          var hit = !q || tr.textContent.toLowerCase().indexOf(q) !== -1;
          tr.hidden = !hit;
          if (hit) shown++;
        });
        matcherEmpty.hidden = shown !== 0;
      });
      main.appendChild(introCard);
    }

    /* Pre-Scrub Check Mode: collapses danger-structures/pearl behind a
     * click-to-reveal overlay so the brief can double as a blind self-test
     * right before walking into the room. */
    var checkBar = h(
      '<div class="proc-checkbar">' +
        '<button type="button" class="proc-check-toggle' + (loadPrescrubMode() ? " active" : "") + '" aria-pressed="' + (loadPrescrubMode() ? "true" : "false") + '">' +
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>' +
          "<span>Pre-Scrub Check Mode</span>" +
        "</button>" +
      "</div>"
    );
    main.appendChild(checkBar);
    var checkToggle = checkBar.querySelector(".proc-check-toggle");
    checkToggle.addEventListener("click", function () {
      var on = !pane.classList.contains("prescrub-mode");
      pane.classList.toggle("prescrub-mode", on);
      checkToggle.classList.toggle("active", on);
      checkToggle.setAttribute("aria-pressed", on ? "true" : "false");
      savePrescrubMode(on);
      if (!on) pane.querySelectorAll(".proc-checkable").forEach(function (el2) { el2.classList.remove("revealed"); });
    });
    if (loadPrescrubMode()) pane.classList.add("prescrub-mode");

    blocks.forEach(function (b) {
      var anchor = "clinical-block-" + esc(b.id || "");
      var card = h('<div class="panel proc-card" data-anchor="' + anchor + '" data-group="' + esc(b.subspecialty || "") + '"' + procStyle(b.subspecialty) + '></div>');

      var secs = procReadTime(b);
      var mins = secs / 60;
      var readLabel = secs >= 60 ? (mins % 1 === 0 ? mins : mins.toFixed(1)) + " min" : secs + " sec";
      card.appendChild(h(
        '<div class="proc-topbar">' +
          "<h3>" + esc(b.title) + "</h3>" +
          '<div class="proc-badges">' +
            '<span class="proc-tag">' + esc(b.subspecialty || "") + "</span>" +
            '<span class="proc-readtime mono">~' + readLabel + " read</span>" +
            '<button type="button" class="proc-audio-btn" aria-label="Listen to 2-Min Brief" data-tip="Listen to 2-Min Brief">' +
              '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H2v6h4l5 4V5Z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/></svg>' +
            "</button>" +
          "</div>" +
        "</div>"
      ));
      var briefParts = [b.scenario, (b.decisionPoints || []).join(". "), (b.keySteps || []).join(". "), b.dangerStructures, b.pearl];
      var briefText = stripHtml(briefParts.filter(function (s) { return s; }).join(". "));
      var procAudioBtn = card.querySelector(".proc-audio-btn");
      procAudioBtn.addEventListener("click", function (e) {
        e.stopPropagation();
        if (audioBrief.activeBtn === procAudioBtn) { stopBrief(); return; }
        startBrief(briefText, b.title, procAudioBtn);
      });

      if (b.scenario) {
        card.appendChild(h(
          '<div class="proc-scenario"><span class="proc-badge-pill">Patient Vignette</span><p>' + b.scenario + "</p></div>"
        ));
      }

      if (b.decisionPoints && b.decisionPoints.length) {
        var dpSection = h('<div class="proc-section"><h4>Decision points</h4></div>');
        dpSection.appendChild(h("<ul>" + b.decisionPoints.map(function (t) { return "<li>" + t + "</li>"; }).join("") + "</ul>"));
        card.appendChild(dpSection);
      }

      if (b.keySteps && b.keySteps.length) {
        var stepSection = h('<div class="proc-section"><h4>Key steps</h4></div>');
        var stepList = h('<ol class="proc-steps"></ol>');
        b.keySteps.forEach(function (s) {
          stepList.appendChild(h('<li class="proc-step"><span class="proc-step-body">' + s + "</span></li>"));
        });
        stepSection.appendChild(stepList);
        card.appendChild(stepSection);
      }

      if (b.dangerStructures) {
        var dangerCard = h(
          '<div class="proc-callout proc-danger proc-checkable">' +
            '<div class="proc-callout-label">' +
              '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3 4 6.5v5c0 4.7 3.2 8.9 8 10 4.8-1.1 8-5.3 8-10v-5L12 3Z"/><path d="M12 8v5"/><path d="M12 16h.01"/></svg>' +
              "<span>Danger structures</span>" +
            "</div>" +
            '<div class="proc-callout-body">' + b.dangerStructures + "</div>" +
            '<button type="button" class="proc-check-overlay">Can you name the danger structures before looking? <span>Click to reveal</span></button>' +
          "</div>"
        );
        dangerCard.querySelector(".proc-check-overlay").addEventListener("click", function () { dangerCard.classList.add("revealed"); });
        card.appendChild(dangerCard);
      }

      if (b.pearl) {
        var pearlCard = h(
          '<div class="proc-callout proc-pearl proc-checkable">' +
            '<div class="proc-callout-label">' +
              '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18h6"/><path d="M10 22h4"/><path d="M12 2a7 7 0 0 0-4 12.7c.6.5 1 1.2 1 2.05V17h6v-.25c0-.85.4-1.55 1-2.05A7 7 0 0 0 12 2Z"/></svg>' +
              "<span>High-yield pearl</span>" +
            "</div>" +
            '<div class="proc-callout-body">' + b.pearl + "</div>" +
            '<button type="button" class="proc-check-overlay">Can you recall the pearl before looking? <span>Click to reveal</span></button>' +
          "</div>"
        );
        pearlCard.querySelector(".proc-check-overlay").addEventListener("click", function () { pearlCard.classList.add("revealed"); });
        var pearlBookmark = bookmarkButton({
          id: mod.id + "::pearl::" + (b.id || b.title),
          title: b.title, moduleId: mod.id, moduleTitle: mod.title, tab: "clinical",
          snippet: stripHtml(b.pearl).slice(0, 220)
        });
        pearlCard.querySelector(".proc-callout-label").appendChild(pearlBookmark);
        card.appendChild(pearlCard);
      }

      main.appendChild(card);
    });

    shell.appendChild(main);
    pane.appendChild(shell);
    linkGlossaryTerms(pane);
    enhanceReferenceTables(pane);

    function applyProcFilter(val) {
      pane.querySelectorAll(".proc-chip").forEach(function (chip) { chip.classList.toggle("active", chip.getAttribute("data-filter") === val); });
      pane.querySelectorAll(".proc-nav-group").forEach(function (g) { g.hidden = val !== "all" && g.getAttribute("data-group") !== val; });
      pane.querySelectorAll(".proc-card").forEach(function (p) { p.hidden = val !== "all" && p.getAttribute("data-group") !== val; });
    }
    chipRow.querySelectorAll(".proc-chip").forEach(function (chip) {
      chip.addEventListener("click", function () { applyProcFilter(chip.getAttribute("data-filter")); });
    });

    initProceduresScrollspy(pane, nav);
    return pane;
  }

  var proceduresScrollspyIO = null;
  function initProceduresScrollspy(pane, nav) {
    if (proceduresScrollspyIO) { proceduresScrollspyIO.disconnect(); proceduresScrollspyIO = null; }
    if (!("IntersectionObserver" in window)) return;
    var cards = Array.prototype.slice.call(pane.querySelectorAll(".proc-card[data-anchor]"));
    if (!cards.length) return;
    proceduresScrollspyIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        var anchor = entry.target.getAttribute("data-anchor");
        nav.querySelectorAll(".lesson-nav-item").forEach(function (item) {
          item.classList.toggle("active", item.getAttribute("data-anchor-target") === anchor);
        });
      });
    }, { rootMargin: "-15% 0px -70% 0px", threshold: 0 });
    cards.forEach(function (c2) { proceduresScrollspyIO.observe(c2); });
  }

  /* ---- Cases tab ----
   * An index of cases (short teaser + question count) opens into a
   * one-case-at-a-time stepper: one question visible at a time (reveal its
   * answer, then advance), and the teaching point stays hidden until the
   * learner has been through every question and asks for it -- instead of
   * dumping every question and the teaching point onto the screen at once,
   * which let you read the teaching point before even trying the case. */
  function buildCasesPane(mod) {
    var pane = h('<div class="tabpane" data-pane="cases"></div>');
    renderCasesPane(pane, mod);
    return pane;
  }

  function renderCasesPane(pane, mod) {
    pane.innerHTML = "";
    var cases = mod.cases || [];
    if (cases.length === 0) {
      pane.appendChild(emptyNote("No cases for this module yet."));
      return;
    }
    if (!state.caseSession) renderCaseIndex(pane, mod, cases);
    else renderCaseStepper(pane, mod, cases);
  }

  function freshCaseSession(index) {
    return { index: index, promptIdx: 0, revealed: false, teachRevealed: false };
  }

  var caseStackPos = {};
  function caseLabel(c) { return stripHtml(c.preview || teaserOf(c.stem, 70)).replace(/\s+/g, " "); }

  /* Index: a stack of cases you can skip through, with every case reachable
   * from the numbered strip underneath. */
  function renderCaseIndex(pane, mod, cases) {
    var pos = Math.min(caseStackPos[mod.id] || 0, cases.length - 1);
    var wrap = h('<section class="deck-stack-wrap case-stack" aria-label="Cases"></section>');
    wrap.appendChild(h('<div class="deck-stack"><div class="ds-card ds-back2"></div><div class="ds-card ds-back1"></div><div class="ds-card ds-top case-top" role="button" tabindex="0" aria-label="Open this case"></div></div>'));
    var controls = h('<div class="ds-controls case-stack-controls"><button type="button" class="btn ghost small cs-prev">Previous</button><button type="button" class="btn cs-open">Open case</button><button type="button" class="btn ghost small cs-skip">Skip</button></div>');
    wrap.appendChild(controls);
    var top = wrap.querySelector(".case-top");
    var strip = h('<div class="case-strip" role="group" aria-label="Switch case"></div>');
    cases.forEach(function (c, i) {
      var b = h('<button type="button" class="case-strip-dot mono" aria-label="Case ' + (i + 1) + '">' + (i + 1) + '</button>');
      b.addEventListener("click", function () { pos = i; paint(); });
      strip.appendChild(b);
    });
    wrap.appendChild(strip);
    function paint() {
      caseStackPos[mod.id] = pos;
      var c = cases[pos], n = (c.prompts || []).length;
      top.innerHTML = '<span class="ds-n mono">Case ' + (pos + 1) + ' of ' + cases.length + '</span>' +
        '<span class="ds-face">' + esc(c.preview || teaserOf(c.stem, 160)) + '</span>' +
        '<span class="ds-meta mono">' + n + ' question' + (n === 1 ? '' : 's') + '</span>' + topicChips(c.topics);
      [].forEach.call(strip.children, function (d, i) { d.classList.toggle("active", i === pos); });
    }
    function go(dir) {
      top.classList.add(dir > 0 ? "ds-out-l" : "ds-out-r");
      setTimeout(function () {
        pos = (pos + dir + cases.length) % cases.length; paint();
        top.classList.remove("ds-out-l", "ds-out-r"); top.classList.add("ds-in");
        setTimeout(function () { top.classList.remove("ds-in"); }, 220);
      }, 170);
    }
    function open() { state.caseSession = freshCaseSession(pos); renderCasesPane(pane, mod); }
    controls.querySelector(".cs-prev").addEventListener("click", function () { go(-1); });
    controls.querySelector(".cs-skip").addEventListener("click", function () { go(1); });
    controls.querySelector(".cs-open").addEventListener("click", open);
    top.addEventListener("click", open);
    top.addEventListener("keydown", function (e) { if (e.key === "Enter") open(); });
    paint();
    pane.appendChild(wrap);
  }

  /* Case view: the case unfolds down the page. Each question unlocks only
   * after the one above has been answered, a side rail tracks progress, and
   * the bar on top switches or skips cases at any time. */
  function renderCaseStepper(pane, mod, cases) {
    var cs = state.caseSession;
    var total = cases.length;
    var c = cases[cs.index];
    var prompts = c.prompts || [];
    cs.rev = cs.rev || [];

    function goToCase(i) {
      if (i !== null) caseStackPos[mod.id] = i;
      state.caseSession = i === null ? null : freshCaseSession(i);
      renderCasesPane(pane, mod);
      if (window.scrollTo) window.scrollTo(0, 0);
    }

    var bar = h(
      '<div class="case-nav case-bar">' +
        '<button type="button" class="case-back mono">&larr; All cases</button>' +
        '<span class="case-switch"></span>' +
        '<div class="case-arrows">' +
          '<button type="button" class="case-arrow" data-dir="-1" aria-label="Previous case"' + (cs.index === 0 ? " disabled" : "") + '>&lsaquo;</button>' +
          '<button type="button" class="case-skip mono">Skip case &rsaquo;</button>' +
        '</div>' +
      '</div>'
    );
    var sw = bar.querySelector(".case-switch");
    var swWrap = h('<div class="case-switch-wrap"><button type="button" class="case-switch-btn" aria-haspopup="listbox" aria-expanded="false"><span></span><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button><ul class="case-menu" role="listbox" hidden></ul></div>');
    sw.parentNode.replaceChild(swWrap, sw);
    var swBtn = swWrap.querySelector(".case-switch-btn"), swMenu = swWrap.querySelector(".case-menu");
    swBtn.firstChild.textContent = "Case " + (cs.index + 1) + ": " + caseLabel(c);
    cases.forEach(function (cc, i) {
      var li = h('<li role="option" aria-selected="' + (i === cs.index) + '"><button type="button" class="case-menu-item' + (i === cs.index ? ' active' : '') + '"><span class="mono">' + (i + 1) + '</span><span>' + esc(caseLabel(cc)) + '</span></button></li>');
      li.firstChild.addEventListener("click", function () { goToCase(i); });
      swMenu.appendChild(li);
    });
    function closeMenu() { swMenu.hidden = true; swBtn.setAttribute("aria-expanded", "false"); document.removeEventListener("click", outside, true); document.removeEventListener("keydown", esc2); }
    function outside(e) { if (!swWrap.contains(e.target)) closeMenu(); }
    function esc2(e) { if (e.key === "Escape") { closeMenu(); swBtn.focus(); } }
    swBtn.addEventListener("click", function () {
      if (!swMenu.hidden) { closeMenu(); return; }
      swMenu.hidden = false; swBtn.setAttribute("aria-expanded", "true");
      document.addEventListener("click", outside, true); document.addEventListener("keydown", esc2);
      var act = swMenu.querySelector(".active"); if (act && act.scrollIntoView) act.scrollIntoView({ block: "nearest" });
    });
    bar.querySelector(".case-back").addEventListener("click", function () { goToCase(null); });
    bar.querySelector(".case-arrow").addEventListener("click", function () { if (cs.index > 0) goToCase(cs.index - 1); });
    bar.querySelector(".case-skip").addEventListener("click", function () { goToCase((cs.index + 1) % total); });
    pane.appendChild(bar);

    var card = h('<div class="case case-unfold"></div>');
    if (c.topics && c.topics.length) {
      var tline = h('<div class="case-topics">' + topicChips(c.topics) + '</div>');
      notesForCase(mod, c).forEach(function (r) {
        var nb = h('<button type="button" class="case-note-link">Read: ' + esc(r.n.title) + ' &rarr;</button>');
        nb.addEventListener("click", function () { openNote(mod.id, r.i); });
        tline.appendChild(nb);
      });
      card.appendChild(tline);
    }

    var rail = h('<div class="cu-rail" aria-hidden="true"></div>');
    var flow = h('<div class="cu-flow"></div>');
    card.appendChild(h('<div class="cu-wrap"></div>'));
    var wrapEl = card.querySelector(".cu-wrap");
    wrapEl.appendChild(rail); wrapEl.appendChild(flow);

    var stages = [];
    function addStage(kind, node) {
      node.classList.add("cu-stage"); node.setAttribute("data-kind", kind);
      flow.appendChild(node);
      var dot = h('<i class="cu-dot"></i>'); rail.appendChild(dot);
      stages.push({ node: node, dot: dot });
    }
    addStage("stem", h('<section><div class="cu-label mono">Presentation</div><div class="stem">' + c.stem + '</div></section>'));

    prompts.forEach(function (p, qi) {
      var st = h(
        '<section><div class="cu-label mono">Question ' + (qi + 1) + ' of ' + prompts.length + '</div>' +
        '<div class="case-q-text">' + esc(p.q) + '</div>' +
        '<div class="cu-locked-note">Answer the question above to continue.</div>' +
        '<div class="cu-ans ans case-a" hidden>' + p.a + '</div>' +
        '<div class="case-controls"></div></section>'
      );
      addStage("q", st);
    });
    if (c.teaching) {
      var teachSec = h('<section><div class="cu-label mono">Teaching point</div><div class="cu-locked-note">Finish the questions above to unlock.</div><div class="teach cu-ans" hidden>' + c.teaching + '</div><div class="case-controls"></div></section>');
      markPearls(teachSec);
      addStage("teach", teachSec);
    }
    addStage("end", h('<section class="cu-end"><div class="case-controls"></div></section>'));

    function qDone(i) { return !!cs.rev[i]; }
    function firstOpenQ() { for (var i = 0; i < prompts.length; i++) if (!qDone(i)) return i; return prompts.length; }
    function refresh() {
      var fq = firstOpenQ();
      var allDone = fq >= prompts.length;
      stages.forEach(function (sg, idx) {
        var kind = sg.node.getAttribute("data-kind");
        var qi = idx - 1;
        var locked = false, done = false, reveal = false;
        if (kind === "q") { locked = qi > fq; done = qDone(qi); reveal = !locked && !done; }
        else if (kind === "teach") { locked = !allDone; done = !!cs.teachRevealed; reveal = !locked && !done; }
        else if (kind === "end") { locked = !allDone || (c.teaching && !cs.teachRevealed); done = false; }
        else { done = true; }
        sg.node.classList.toggle("locked", locked);
        sg.node.classList.toggle("done", done);
        sg.dot.classList.toggle("done", done || (kind === "end" && !locked));
        sg.dot.classList.toggle("now", reveal);
        var ans = sg.node.querySelector(".cu-ans");
        if (ans) ans.hidden = !done;
        var ctr = sg.node.querySelector(".case-controls");
        if (ctr) {
          ctr.innerHTML = "";
          if (kind === "q" && reveal) {
            var sb = h('<button type="button" class="btn ghost case-reveal">Show answer</button>');
            sb.addEventListener("click", function () { cs.rev[qi] = true; refresh(); settle(); });
            ctr.appendChild(sb);
          } else if (kind === "teach" && reveal) {
            var tb = h('<button type="button" class="btn ghost case-reveal">Show teaching point</button>');
            tb.addEventListener("click", function () { cs.teachRevealed = true; refresh(); settle(); });
            ctr.appendChild(tb);
          } else if (kind === "end" && !locked) {
            var nb2 = h('<button type="button" class="btn case-next">' + (cs.index < total - 1 ? "Next case &rarr;" : "Back to all cases") + '</button>');
            nb2.addEventListener("click", function () { if (cs.index < total - 1) goToCase(cs.index + 1); else goToCase(null); });
            ctr.appendChild(nb2);
            if (availableTabs(mod).indexOf("clinical") !== -1) {
              var rb = h('<button type="button" class="btn ghost case-related">Review the Clinical section for this topic &rarr;</button>');
              rb.addEventListener("click", function () { goModuleTab(mod.id, "clinical"); });
              ctr.appendChild(rb);
            }
          }
        }
      });
    }
    /* After an answer opens, glide the next stage into view. */
    function settle() {
      var nxt = flow.querySelector(".cu-stage:not(.locked):not(.done)") || flow.querySelector(".cu-end:not(.locked)");
      var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (nxt && nxt.scrollIntoView) setTimeout(function () { nxt.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "center" }); }, 160);
    }
    refresh();

    if ("IntersectionObserver" in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); } });
      }, { threshold: 0.15 });
      stages.forEach(function (sg) { io.observe(sg.node); });
    } else { stages.forEach(function (sg) { sg.node.classList.add("in"); }); }

    pane.appendChild(card);
    linkGlossaryTerms(card);
    enhanceReferenceTables(card);
  }

  /* ---- Cards tab (SRS study flow) ---- */
  function buildCardsPane(mod) {
    var pane = h('<div class="tabpane" data-pane="cards"></div>');
    var cards = mod.cards || [];
    if (cards.length === 0) {
      pane.appendChild(emptyNote("No recall cards for this module yet."));
      return pane;
    }
    renderCardsIntro(pane, mod);
    return pane;
  }

  function renderCardsIntro(pane, mod) {
    pane.innerHTML = "";
    var s = window.SRS.stats(mod.id, mod.cards);
    var masteredPct = s.total ? Math.round(((s.mastered || 0) / s.total) * 100) : 0;
    var hero = h(
      '<div class="deck-hero">' +
        '<div class="deck-hero-copy">' +
          '<h2 class="deck-hero-title">' + s.total + ' cards</h2>' +
          '<div class="deck-hero-stats"><span><b>' + s.due + '</b> due today</span><span><b>' + masteredPct + '%</b> mastered</span></div>' +
          '<div class="deck-hero-bar" aria-hidden="true"><i style="width:' + masteredPct + '%"></i></div>' +
        '</div>' +
        '<div class="deck-hero-actions"></div>' +
      '</div>'
    );
    var actions = hero.querySelector(".deck-hero-actions");
    var b1 = h('<button class="btn deck-primary">Study due (' + s.due + ') &rarr;</button>');
    b1.addEventListener("click", function () { startSession(pane, mod, "due"); });
    var b2 = h('<button class="btn ghost deck-ghost">Review all ' + s.total + '</button>');
    b2.addEventListener("click", function () { startSession(pane, mod, "all"); });
    var b3 = h('<button class="btn ghost deck-ghost" data-tip="Download a tab-separated deck for Anki\'s desktop import">Export to Anki</button>');
    b3.addEventListener("click", function () { exportModuleToAnki(mod); });
    actions.appendChild(b1); actions.appendChild(b2); actions.appendChild(b3);
    pane.appendChild(hero);

    /* Dynamic deck: the due queue as a stack. Rates through the same SRS as a
     * full study session, then redraws this tab so counts and progress update. */
    var queue = window.SRS.dueCards(mod.id, mod.cards || []).slice();
    var stack = h('<section class="deck-stack-wrap" aria-label="Due cards"></section>');
    if (queue.length) {
      var flipped = false, busy = false, hist = [];
      var hints = rateHintLabels();
      stack.appendChild(h('<div class="deck-stack"><div class="ds-card ds-back2"></div><div class="ds-card ds-back1"></div><button type="button" class="ds-card ds-top" aria-label="Flip card"><span class="ds-n mono"></span><span class="ds-face"></span><span class="ds-meta mono"></span></button></div>'));
      var rate = h('<div class="answer-controls ds-rate hidden"><button class="rate again" data-r="again">Again<small>' + esc(hints.again) + '</small></button><button class="rate good" data-r="good">Good<small>' + esc(hints.good) + '</small></button><button class="rate easy" data-r="easy">Easy<small>' + esc(hints.easy) + '</small></button></div>');
      var reveal = h('<button type="button" class="btn ds-reveal">Show answer</button>');
      var count = h('<div class="ds-count mono"></div>');
      stack.appendChild(count); stack.appendChild(reveal); stack.appendChild(rate);
      var top = stack.querySelector(".ds-top"), face = stack.querySelector(".ds-face"), dn = stack.querySelector(".ds-n"), meta = stack.querySelector(".ds-meta");
      var paintDeck = function () {
        var c = queue[0];
        face.innerHTML = flipped ? effectiveBack(mod.id, c) : effectiveFront(mod.id, c);
        top.classList.toggle("flipped", flipped);
        dn.textContent = flipped ? "Answer" : "Question";
        var info = window.SRS.cardInfo(mod.id, c.id);
        meta.textContent = info.status === "new" ? "New card" : (info.status === "learning" ? "Learning" : "Review") + " \u00b7 seen " + info.seen + "x";
        count.textContent = queue.length + " left in this queue";
        reveal.classList.toggle("hidden", flipped);
        rate.classList.toggle("hidden", !flipped);
      };
      var flip = function () { flipped = true; paintDeck(); };
      top.addEventListener("click", function () { flipped ? (flipped = false, paintDeck()) : flip(); });
      reveal.addEventListener("click", flip);
      rate.querySelectorAll(".rate").forEach(function (btn) {
        btn.addEventListener("click", function () {
          if (busy) return; busy = true;
          var c = queue[0], r = btn.dataset.r;
          window.SRS.rate(mod.id, c.id, r);
          top.classList.add(r === "again" ? "ds-out-r" : "ds-out-l");
          setTimeout(function () { pane.innerHTML = ""; renderCardsIntro(pane, mod); }, 190);
        });
      });
      paintDeck();
    } else {
      var next = null;
      (mod.cards || []).forEach(function (c) { var i = window.SRS.cardInfo(mod.id, c.id); if (i.due && (!next || i.due < next)) next = i.due; });
      var when = "";
      if (next) { var mins = Math.max(1, Math.round((next - Date.now()) / 60000)); when = mins < 60 ? mins + " min" : (mins < 2880 ? Math.round(mins / 60) + " hr" : Math.round(mins / 1440) + " days"); }
      stack.appendChild(h('<div class="deck-stack-empty"><b>All caught up.</b>' + (when ? ' Next card due in ' + when + '.' : '') + '</div>'));
    }
    pane.appendChild(stack);

    /* Browse the deck: topic filter, then one tile per card that opens it on its own. */
    var cards = mod.cards || [], topics = [], seen = {};
    cards.forEach(function (c) { (c.topics || []).forEach(function (t) { if (!seen[t]) { seen[t] = 1; topics.push(t); } }); });
    var browse = h('<section class="deck-browse"><div class="deck-browse-head"><h3>Browse the deck</h3></div></section>');
    var chips = null, active = "All";
    if (topics.length) {
      chips = h('<div class="deck-chips" role="group" aria-label="Filter cards by topic"></div>');
      ["All"].concat(topics).forEach(function (t) {
        var n = t === "All" ? cards.length : cards.filter(function (c) { return (c.topics || []).indexOf(t) !== -1; }).length;
        var b = h('<button type="button" class="deck-chip' + (t === "All" ? ' active' : '') + '" data-t="' + esc(t) + '">' + esc(t) + '<span>' + n + '</span></button>');
        b.addEventListener("click", function () {
          active = t;
          [].forEach.call(chips.children, function (x) { x.classList.toggle("active", x.getAttribute("data-t") === t); });
          paint();
        });
        chips.appendChild(b);
      });
      browse.appendChild(chips);
    }
    var grid = h('<div class="deck-grid"></div>');
    browse.appendChild(grid);
    function paint() {
      grid.innerHTML = "";
      cards.forEach(function (c, i) {
        if (active !== "All" && (c.topics || []).indexOf(active) === -1) return;
        var q = stripHtml(effectiveFront(mod.id, c)).replace(/\s+/g, " ");
        if (q.length > 120) q = q.slice(0, 117) + "...";
        var t = h('<button type="button" class="deck-tile"><span class="deck-n mono">' + (i + 1) + '</span><span class="deck-q">' + esc(q) + '</span>' + topicChips(c.topics) + '</button>');
        t.addEventListener("click", function () { startSession(pane, mod, "search", [c]); });
        grid.appendChild(t);
      });
    }
    paint();
    pane.appendChild(browse);
  }

  /* Anki's desktop "Import File" dialog reads plain tab-separated text (no
   * header row) as Front \t Back \t Tags -- multiple tags in one field are
   * space-separated, and Anki fields happily render basic HTML, so front/
   * back are kept as HTML (through effectiveFront/Back, so a learner's own
   * card-text overrides travel with the export too) rather than stripped
   * to plain text -- only literal tabs/newlines are collapsed, since those
   * are the row/field delimiters in this format. */
  function tsvSafe(s) { return String(s || "").replace(/\r?\n+/g, " ").replace(/\t/g, " ").trim(); }
  function exportModuleToAnki(mod) {
    var lines = (mod.cards || []).map(function (c) {
      var front = tsvSafe(effectiveFront(mod.id, c));
      var back = tsvSafe(effectiveBack(mod.id, c));
      var tags = (c.tags || []).join(" ");
      return front + "\t" + back + "\t" + tags;
    });
    downloadTextFile(mod.id + "-anki-export.txt", lines.join("\n"), "text/plain");
    showToast("Downloaded " + lines.length + " cards for Anki import");
  }

  /* startSession normally computes its own card list from mod.id (per-module
   * flow, unchanged). Pass precomputedCards to drive it from an already-built
   * list instead, used by the cross-module "All Due Cards" screen and by a
   * single-card jump from search. Each card is tagged with its owning
   * module id (_owner) so SRS.rate always writes to the correct module's
   * localStorage bucket, even in an aggregated session. */
  function startSession(pane, mod, mode, precomputedCards) {
    var cards = precomputedCards ? precomputedCards.slice()
      : (mode === "all" ? mod.cards.slice() : window.SRS.dueCards(mod.id, mod.cards));
    cards.forEach(function (c) { if (!c._owner) c._owner = mod.id; });
    /* pane and mod are stashed so the spacebar shortcut can re-render this exact
     * session without threading the references through a global. */
    state.session = { mode: mode, cards: cards, i: 0, revealed: false, done: cards.length === 0, pane: pane, mod: mod, history: [] };
    renderStudy(pane, mod);
  }

  /* Anki-style "learn ahead": a card rated Again gets a sub-day interval
   * (see srs.js), so it's back in seconds/minutes, not days. Rather than
   * either dropping it from this session (it just silently vanishes until
   * its real due time passes, hours or days from now the next time this
   * module is opened) or literally blocking the student for the full
   * interval, requeue a fresh copy onto the end of the CURRENT session's
   * card list -- it resurfaces for another pass before the session ends,
   * same intent as Anki's learn-ahead-limit pulling a near-due card
   * forward instead of leaving you stuck at a blank "congratulations"
   * screen. */
  function requeueIfAgain(cardsArray, card, rating) {
    if (rating === "again") cardsArray.push(card);
  }

  /* Rate the current card in a study session (main Cards tab, cross-module due
   * queue, or a search-jump session), recording a snapshot of its prior
   * scheduling state first so the Z-key shortcut can undo it. Shared by the
   * click handler, the Space shortcut (rates "easy"), and the 1/2/3 shortcuts. */
  function rateSessionCard(ses, rating) {
    var card = ses.cards[ses.i];
    var moduleId = card._owner || (ses.mod && ses.mod.id);
    var snapshot = window.SRS.snapshotBefore(moduleId, card.id);
    window.SRS.rate(moduleId, card.id, rating);
    (ses.history = ses.history || []).push({ moduleId: moduleId, cardId: card.id, snapshot: snapshot });
    requeueIfAgain(ses.cards, card, rating);
    ses.i++; ses.revealed = false;
    if (ses.i >= ses.cards.length) ses.done = true;
  }

  /* Undo the most recent rating in a study session: restore that card's prior
   * SRS state and step back to it, front-side-first (matching Anki's Ctrl+Z). */
  function undoSessionCard(ses) {
    var last = ses.history && ses.history.pop();
    if (!last) return false;
    window.SRS.undoRate(last.moduleId, last.cardId, last.snapshot);
    ses.i = Math.max(0, ses.i - 1);
    ses.revealed = false; ses.done = false;
    return true;
  }

  /* Real Y-axis flip for a flashcard reveal: rotates the current .flashcard
   * edge-on (invisible for a beat), swaps in the back-side content via the
   * caller's re-render, then rotates the freshly rendered card back to
   * face-on. Front/back can be any height since only one is ever painted at
   * a time -- there's no absolutely-positioned dual-face stack to keep in
   * sync. `container` is whatever ancestor still holds the pre-reveal
   * .flashcard at the moment this is called. Skipped under
   * prefers-reduced-motion (reveal happens immediately, no animation). */
  function flipCardThen(container, reveal) { reveal(); }


  /* Deck-metaphor grading: once a card is revealed, drag it (mouse, touch,
   * or pen -- Pointer Events unify all three) and fling it off in a
   * direction to grade it, same physical gesture as flicking a real
   * flashcard onto a pile. Left = Again, right = Easy, up = Good -- a
   * three-way spread rather than a plain left/right swipe since the app
   * has three ratings, not two. The rating buttons stay fully wired and
   * visible underneath: swipe is an additive shortcut, not a replacement,
   * so keyboard/switch/screen-reader users and anyone who'd rather tap
   * lose nothing (dragging-alternative). A drag that doesn't cross a
   * threshold just springs back -- nothing is graded by an accidental
   * nudge. Skipped under prefers-reduced-motion or when Pointer Events
   * aren't available; the buttons are the fallback in both cases. */
  var SWIPE_X_THRESHOLD = 110, SWIPE_UP_THRESHOLD = 90;
  function initCardSwipe(fc, onGrade) {
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (!window.PointerEvent || !fc) return;
    var startX = 0, startY = 0, dragging = false, pointerId = null, settled = false;
    var stampAgain = h('<div class="swipe-stamp swipe-stamp-again" aria-hidden="true">AGAIN</div>');
    var stampEasy = h('<div class="swipe-stamp swipe-stamp-easy" aria-hidden="true">EASY</div>');
    var stampGood = h('<div class="swipe-stamp swipe-stamp-good" aria-hidden="true">GOOD</div>');
    fc.appendChild(stampAgain); fc.appendChild(stampEasy); fc.appendChild(stampGood);
    fc.classList.add("swipeable");
    function setStamps(dx, dy) {
      stampAgain.style.opacity = dx < 0 ? Math.min(1, -dx / SWIPE_X_THRESHOLD) : 0;
      stampEasy.style.opacity = dx > 0 ? Math.min(1, dx / SWIPE_X_THRESHOLD) : 0;
      stampGood.style.opacity = (dy < 0 && Math.abs(dx) < SWIPE_X_THRESHOLD * 0.7) ? Math.min(1, -dy / SWIPE_UP_THRESHOLD) : 0;
    }
    function settle() {
      if (settled) return;
      settled = true;
      fc.style.transition = "transform .3s var(--ease-spring)";
      fc.style.transform = "";
      setStamps(0, 0);
    }
    function flingOut(rating, dx, dy) {
      settled = true;
      fc.classList.remove("swipeable");
      fc.style.transition = "transform .3s var(--ease-out), opacity .3s var(--ease-out)";
      var outX = dx < 0 ? -560 : dx > 0 ? 560 : 0;
      var outY = dy < 0 ? -640 : 0;
      fc.style.transform = "translate(" + outX + "px," + outY + "px) rotate(" + (outX / 14) + "deg)";
      fc.style.opacity = "0";
      setTimeout(function () { onGrade(rating); }, 260);
    }
    /* Pointer capture starts only once the pointer has actually dragged, so a plain
       click or tap still reaches the figure, term, or link underneath it. */
    var moved = false;
    fc.addEventListener("pointerdown", function (e) {
      if (e.button) return;
      dragging = true; moved = false; settled = false; pointerId = e.pointerId;
      startX = e.clientX; startY = e.clientY;
    });
    fc.addEventListener("pointermove", function (e) {
      if (!dragging || e.pointerId !== pointerId) return;
      var dx = e.clientX - startX, dy = e.clientY - startY;
      if (!moved) {
        if (Math.sqrt(dx * dx + dy * dy) < 8) return;
        moved = true;
        try { fc.setPointerCapture(pointerId); } catch (err) {}
        fc.style.transition = "none";
        fc.classList.add("swiping");
      }
      fc.style.transform = "translate(" + dx + "px," + (dy * 0.4) + "px) rotate(" + (dx / 22) + "deg)";
      setStamps(dx, dy);
    });
    function end(e) {
      if (!dragging || e.pointerId !== pointerId) return;
      dragging = false;
      if (!moved) return;
      fc.classList.remove("swiping");
      var dx = e.clientX - startX, dy = e.clientY - startY;
      if (dx <= -SWIPE_X_THRESHOLD) { flingOut("again", dx, 0); return; }
      if (dx >= SWIPE_X_THRESHOLD) { flingOut("easy", dx, 0); return; }
      if (dy <= -SWIPE_UP_THRESHOLD && Math.abs(dx) < SWIPE_X_THRESHOLD * 0.7) { flingOut("good", 0, dy); return; }
      settle();
    }
    fc.addEventListener("pointerup", end);
    fc.addEventListener("pointercancel", end);
  }

  function renderStudy(pane, mod) {
    pane.innerHTML = "";
    var ses = state.session;
    if (!ses || ses.done) {
      var panel = h(
        '<div class="study-shell"><div class="done-panel">' +
          '<svg class="done-check" viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r="23"/><path d="m15 27 8 8 15-17"/></svg>' +
          '<div class="big">Session complete</div>' +
          '<p class="sub" style="margin:12px auto 22px;">Spaced-repetition scheduling saved to this browser. Come back tomorrow for the next set.</p>' +
        '</div></div>'
      );
      var back = h('<div style="text-align:center"><button class="btn ghost">Back to overview</button></div>');
      back.querySelector("button").addEventListener("click", function () {
        state.session = null;
        if (state.screen === "study") { renderStudyAllIntro(); } else { renderCardsIntro(pane, mod); }
      });
      panel.querySelector(".done-panel").appendChild(back);
      if (ses && ses.history && ses.history.length) {
        var undoDone = h('<div style="text-align:center;margin-top:10px"><button type="button" class="undo-btn mono">&#8617; Undo last card (Z)</button></div>');
        undoDone.querySelector("button").addEventListener("click", function () {
          undoSessionCard(ses);
          renderStudy(pane, mod);
        });
        panel.querySelector(".done-panel").appendChild(undoDone);
      }
      pane.appendChild(panel);
      return;
    }
    var card = ses.cards[ses.i];
    var pct = Math.round((ses.i / ses.cards.length) * 100);
    var modeLabel = ses.mode === "all" ? "review all" : ses.mode === "search" ? "search result" : "due today";
    var shell = h('<div class="study-shell"></div>');
    shell.appendChild(h('<div class="progress"><i style="width:' + pct + '%"></i></div>'));
    var progressLine = h('<div class="mono study-progress-line" style="font-size:12px;color:var(--ink-faint);margin-bottom:12px">Card ' + (ses.i + 1) + ' of ' + ses.cards.length + ' · ' + modeLabel + '</div>');
    /* Live mastery ring for the module being studied: recomputed on every
     * render, and painted starting from whatever it read last time (see
     * masteryRing()'s fromPct), so a grade visibly nudges the ring instead
     * of it only ever updating silently back on Home. Skipped for the
     * cross-module due queue, where "this module's mastery" isn't a single
     * number. */
    if (mod && mod.cards && mod.id !== "__all__") {
      var mStats = window.SRS.stats(mod.id, mod.cards);
      var mPct = mStats.total ? Math.round((mStats.mastered / mStats.total) * 100) : 0;
      var mFromPct = ses.lastMasteryPct != null ? ses.lastMasteryPct : mPct;
      progressLine.appendChild(h(
        '<span class="study-mastery-ring" title="' + esc(mod.title) + ' mastery">' +
          masteryRing(mPct, "var(--track-color, var(--primary))", 26, false, "var(--line-soft)", "", mFromPct) +
          '<span class="mono">' + mPct + '% mastered</span>' +
        '</span>'
      ));
      ses.lastMasteryPct = mPct;
    }
    shell.appendChild(progressLine);

    /* Exactly two tags per card: subspecialty (track) + general topic
     * (Anatomy / Clinical / Pharm). All other descriptors, the cloze hint,
     * and milestone codes are intentionally not shown on the card face. */
    var _ownerMod = card._owner ? (window.JEFFENT.get(card._owner) || mod) : mod;
    var _trk = (_ownerMod && _ownerMod.track) ? trackById(_ownerMod.track) : null;
    var _ab = _trk ? (_trk.abbr || _trk.name) : "";
    var _abTitle = _trk ? _trk.name : (_ownerMod && _ownerMod.title || "");
    var _trkId = _ownerMod ? _ownerMod.track : "";
    var _tt = ((card.tags || []).join(" ")).toLowerCase();
    var _topic = (_trkId === "pharmacology" || /pharm|\bdrug|medication|antibiotic|ototoxic|steroid/.test(_tt)) ? "Pharm"
               : (_trkId === "anatomy-atlas" || /anatom|embryo|physiolog|histolog/.test(_tt)) ? "Anatomy"
               : "Clinical";
    var tags = "";
    if (_ab) { tags += '<span class="pill track" title="' + esc(_abTitle) + '">' + esc(_ab) + '</span>'; }
    tags += '<span class="pill' + (_topic === "Anatomy" ? " anatomy" : "") + '">' + esc(_topic) + '</span>';

    var _ownerId = cardOwnerId(card, _ownerMod.id);
    var _note = cardNote(_ownerId, card);
    var _left = ses.cards.length - ses.i - 1;
    var fc = h('<div class="flashcard' + (_left >= 2 ? ' fc-stack-2' : _left === 1 ? ' fc-stack-1' : '') + '"' + (_trk && _trk.color ? ' style="--track-color:' + _trk.color + '"' : '') + '></div>');
    fc.appendChild(h('<div class="card-tags">' + tags + (cardIsEdited(_ownerId, card) ? '<span class="pill edited">Edited</span>' : '') + '</div>'));
    var _faces = cardFaces(_ownerId, card, ses.revealed);
    fc.appendChild(h('<div class="card-front">' + _faces.front + '</div>'));
    var back = h('<div class="card-back hidden">' + _faces.back + '</div>');
    if (_faces.hasBack) fc.appendChild(back);
    if (_note) fc.appendChild(h('<div class="card-note"><strong>Your note:</strong> ' + esc(_note) + '</div>'));
    if (card.reviewer) fc.appendChild(h('<div class="card-source"><span class="rev">Reviewed: ' + esc(card.reviewer) + '</span></div>'));
    shell.appendChild(fc);
    linkGlossaryTerms(fc);
    enhanceReferenceTables(fc);

    if (!ses.revealed) {
      var rv = h('<div style="text-align:center"><button class="btn reveal-btn">Show answer</button></div>');
      rv.querySelector("button").addEventListener("click", function () {
        flipCardThen(pane, function () {
          ses.revealed = true; back.classList.remove("hidden"); renderStudy(pane, mod);
        });
      });
      shell.appendChild(rv);
    } else {
      back.classList.remove("hidden");
      var hints = rateHintLabels();
      var ctr = h(
        '<div class="answer-controls">' +
          '<button class="rate again" data-r="again">Again<small>' + esc(hints.again) + '</small></button>' +
          '<button class="rate good" data-r="good">Good<small>' + esc(hints.good) + '</small></button>' +
          '<button class="rate easy" data-r="easy">Easy<small>' + esc(hints.easy) + '</small></button>' +
        '</div>'
      );
      ctr.querySelectorAll(".rate").forEach(function (btn) {
        btn.addEventListener("click", function () {
          rateSessionCard(ses, btn.dataset.r);
          renderStudy(pane, mod);
        });
      });
      shell.appendChild(ctr);
      shell.appendChild(h('<div class="kbd-hint mono">Space = Easy &middot; 1/2/3 = Again/Good/Easy &middot; Z = Undo &middot; drag the card to grade</div>'));
      initCardSwipe(fc, function (rating) { rateSessionCard(ses, rating); renderStudy(pane, mod); });
    }
    if (ses.history && ses.history.length) {
      var undoRow = h('<div style="text-align:center;margin-top:10px"><button type="button" class="undo-btn mono">&#8617; Undo last card (Z)</button></div>');
      undoRow.querySelector("button").addEventListener("click", function () {
        undoSessionCard(ses);
        renderStudy(pane, mod);
      });
      shell.appendChild(undoRow);
    }
    pane.appendChild(shell);
    animateMasteryRing(shell);
  }

  /* Spacebar in a study session (per-module or the cross-module queue): reveal
   * the card, then rate it Easy (the rightmost option). Uses the pane/mod stashed
   * on the session so it re-renders the same view a click would. */
  function handleStudySpace() {
    var ses = state.session;
    if (!ses || ses.done || ses.i >= ses.cards.length) return false;
    if (!ses.revealed) {
      flipCardThen(ses.pane, function () { ses.revealed = true; renderStudy(ses.pane, ses.mod); });
      return true;
    }
    rateSessionCard(ses, "easy");
    renderStudy(ses.pane, ses.mod);
    return true;
  }

  /* 1/2/3 shortcuts in a study session: rate Again/Good/Easy directly once
   * the answer is revealed (Anki-style), and Z to undo the last rating --
   * from either the active card or the "session complete" screen. */
  function handleStudyNumberKey(n) {
    var ses = state.session;
    if (!ses || ses.done || ses.i >= ses.cards.length || !ses.revealed) return false;
    var rating = n === "1" ? "again" : n === "2" ? "good" : "easy";
    rateSessionCard(ses, rating);
    renderStudy(ses.pane, ses.mod);
    return true;
  }
  function handleStudyUndo() {
    var ses = state.session;
    if (!ses || !undoSessionCard(ses)) return false;
    renderStudy(ses.pane, ses.mod);
    return true;
  }

  /* ---------- SEARCH ---------- */
  /* Word-prefix matcher: returns true only if every query term is the START
   * of some word in `text` (words = runs of letters/digits). So "mi" matches
   * "minute" but not "similar", and a multi-term query like "mid ear" requires
   * each term to prefix some word. */
  function matchesWordPrefix(text, terms) {
    if (!text || !terms.length) return false;
    var words = String(text).toLowerCase().match(/[a-z0-9]+/g) || [];
    return terms.every(function (term) {
      return words.some(function (w) { return w.indexOf(term) === 0; });
    });
  }

  function buildSearchIndex() {
    var idx = [];
    window.JEFFENT.modules.forEach(function (m) {
      idx.push({ type: "module", modId: m.id, title: m.title, snippet: m.subtitle || "", tab: null, anchor: null });
      var a = m.anatomy || {};
      (a.notes || []).forEach(function (n, i) {
        idx.push({ type: "anatomy", modId: m.id, title: n.title, snippet: stripHtml(n.html).slice(0, 140), tab: "anatomy", anchor: "anatomy-note-" + i, noteIndex: i });
      });
      (a.diagrams || []).forEach(function (dg, i) {
        idx.push({ type: "diagram", modId: m.id, title: dg.title, snippet: dg.note || "", tab: "anatomy", anchor: "anatomy-diagram-" + dg.id, diagramIndex: i });
      });
      var c = m.clinical || {};
      (c.blocks || []).forEach(function (b) {
        idx.push({ type: "clinical", modId: m.id, title: b.title, snippet: stripHtml(b.html || b.scenario || "").slice(0, 140), tab: "clinical", anchor: "clinical-block-" + b.id });
      });
      (m.cases || []).forEach(function (cs) {
        idx.push({ type: "case", modId: m.id, title: stripHtml(cs.stem).slice(0, 90), snippet: cs.teaching || "", tab: "cases", anchor: "case-" + cs.id });
      });
      (m.cards || []).forEach(function (card) {
        idx.push({ type: "card", modId: m.id, title: stripHtml(effectiveFront(m.id, card)), snippet: stripHtml(effectiveBack(m.id, card)).slice(0, 140), tab: "cards", cardId: card.id });
      });
    });
    return idx;
  }

  /* Colloquial words a student might type that really mean "search inside
   * this specific module", not literal query text -- e.g. typing "quick
   * prep thyroidectomy" should scope to 2-Minute Procedure Prep and match
   * "thyroidectomy" within it, not fail to find a title containing the
   * literal word "quick". Matched as whole tokens only (never a prefix),
   * so it can't accidentally swallow an unrelated word that merely starts
   * the same way. */
  var SEARCH_MODULE_ALIASES = {
    "procedures-2min": ["quick", "prep", "preps", "procedure", "procedures", "brief", "briefs", "or", "2min", "2-min"],
    "abbreviations": ["abbreviation", "abbreviations", "abbrev", "acronym", "acronyms"],
    "pharm-pocket": ["pharm", "pharmacology", "rx", "drug", "drugs", "dose", "dosing"]
  };
  /* "@" filter prefixes for the command palette (e.g. "@cards", "@sleep",
   * "@anatomy") -- explicit versions of the same scoping SEARCH_MODULE_ALIASES
   * already does implicitly, so a student can jump straight to a content
   * type or a module without clicking through it. Matched as a whole token
   * after the "@" (case-insensitive), never a prefix. */
  var TYPE_FILTER_ALIASES = {
    card: ["card", "cards", "flashcard", "flashcards"],
    anatomy: ["anatomy", "anatomies"],
    diagram: ["diagram", "diagrams", "figure", "figures"],
    clinical: ["clinical", "note", "notes"],
    case: ["case", "cases"],
    module: ["module", "modules", "topic", "topics"],
    action: ["action", "actions", "go"]
  };
  /* Built lazily the first time a "@" module filter is typed, since it needs
   * window.JEFFENT.modules to already be registered. */
  var moduleAliasMap = null;
  function buildModuleAliasMap() {
    var map = {};
    window.JEFFENT.modules.forEach(function (m) {
      map[m.id.toLowerCase()] = m.id;
      map[m.id.toLowerCase().replace(/-/g, "")] = m.id;
      (m.title || "").toLowerCase().split(/[^a-z0-9]+/).forEach(function (w) {
        if (w.length > 2 && !map[w]) map[w] = m.id;
      });
    });
    for (var modId in SEARCH_MODULE_ALIASES) {
      if (!SEARCH_MODULE_ALIASES.hasOwnProperty(modId)) continue;
      SEARCH_MODULE_ALIASES[modId].forEach(function (a) { map[a] = modId; });
    }
    return map;
  }
  /* Splits a raw query into: "@"-prefixed type filters (card/anatomy/etc.),
   * "@"-prefixed module filters (matched module id), and the remaining plain
   * search terms. An unrecognized "@token" is treated as a literal search
   * term (with the "@" stripped) rather than silently dropped. */
  function parseAtFilters(q) {
    if (!moduleAliasMap) moduleAliasMap = buildModuleAliasMap();
    var typeFilters = [], modFilters = [], terms = [];
    q.split(/\s+/).filter(function (x) { return x; }).forEach(function (tok) {
      if (tok.charAt(0) === "@" && tok.length > 1) {
        var key = tok.slice(1).toLowerCase();
        var matchedType = null;
        for (var t in TYPE_FILTER_ALIASES) {
          if (TYPE_FILTER_ALIASES[t].indexOf(key) !== -1) { matchedType = t; break; }
        }
        if (matchedType) { typeFilters.push(matchedType); return; }
        if (moduleAliasMap[key]) { modFilters.push(moduleAliasMap[key]); return; }
        terms.push(key);
        return;
      }
      terms.push(tok);
    });
    return { typeFilters: typeFilters, modFilters: modFilters, terms: terms };
  }
  /* Command-palette entries: the same search box also jumps straight to an
   * action instead of a piece of content. Built lazily (not at parse time)
   * so it can freely reference other functions/DOM regardless of source
   * order in this file. */
  function buildActionIndex() {
    return [
      { type: "action", title: "Go home", snippet: "Your ENT Rotation dashboard", run: goHome },
      { type: "action", title: "Start due queue", snippet: "Study every card due today, across modules", run: goStudyAll },
      { type: "action", title: "Open flashcards", snippet: "Flashcard panel", run: toggleFlash },
      { type: "action", title: "Open procedure questions", snippet: "Procedure questions panel", run: togglePimpPanel },
      { type: "action", title: "Open OR Pocket Log", snippet: "Saved pearls and quick case log", run: togglePocketLog },
      { type: "action", title: "Areas for Improvement", snippet: "Your most-missed cards and questions", run: goWeakSpots },
      { type: "action", title: "Curriculum roadmap", snippet: "Full curriculum anchor coverage map", run: goRoadmap },
      { type: "action", title: "Card library", snippet: "Every flashcard across every module", run: goCardLibrary },
      { type: "action", title: "Tools", snippet: "Audiogram simulator, scores, and staging", run: goTools },
      { type: "action", title: "Study settings", snippet: "Again/Good/Easy intervals, new-card cap", run: function () { var b = el("settingsToggle"); if (b) b.click(); } },
      { type: "action", title: "Keyboard shortcuts", snippet: "View every shortcut", run: openShortcutsModal },
      { type: "action", title: "Toggle theme", snippet: "Switch light / dark", run: toggleTheme }
    ];
  }
  function initSearch() {
    var input = el("searchInput");
    var results = el("searchResults");
    if (!input || !results) return;
    var index = buildSearchIndex().concat(buildActionIndex());

    function closeResults() { results.hidden = true; results.innerHTML = ""; }

    function renderResults(query) {
      var qRaw = query.trim();
      var q = qRaw.toLowerCase();
      if (q.length < 2) { closeResults(); return; }
      /* "@"-prefixed tokens (explicit "@cards", "@sleep", "@anatomy" filters)
       * are parsed out first; whatever's left is handled the same way as
       * before, including the implicit module-alias scoping below. */
      var atParsed = parseAtFilters(q);
      var scopeModIds = atParsed.modFilters.slice();
      var scopeTypes = atParsed.typeFilters;
      var terms = [];
      atParsed.terms.forEach(function (term) {
        var matchedMod = null;
        for (var modId in SEARCH_MODULE_ALIASES) {
          if (SEARCH_MODULE_ALIASES.hasOwnProperty(modId) && SEARCH_MODULE_ALIASES[modId].indexOf(term) !== -1) { matchedMod = modId; break; }
        }
        if (matchedMod) { if (scopeModIds.indexOf(matchedMod) === -1) scopeModIds.push(matchedMod); }
        else terms.push(term);
      });
      var pool = index;
      if (scopeTypes.length) pool = pool.filter(function (e) { return scopeTypes.indexOf(e.type) !== -1; });
      if (scopeModIds.length) pool = pool.filter(function (e) { return scopeModIds.indexOf(e.modId) !== -1; });
      var hasScope = scopeTypes.length || scopeModIds.length;
      var matches = !terms.length
        ? (hasScope ? pool.slice() : [])
        : pool.filter(function (e) {
            return matchesWordPrefix(e.title, terms) || matchesWordPrefix(e.snippet, terms);
          });
      results.innerHTML = "";
      if (matches.length === 0) {
        results.appendChild(h('<div class="search-empty">No matches for "' + esc(query.trim()) + '".</div>'));
        results.hidden = false;
        return;
      }
      var order = ["action", "module", "anatomy", "diagram", "clinical", "case", "card"];
      var groupLabels = { action: "Actions", module: "Topics", anatomy: "Anatomy notes", diagram: "Diagrams", clinical: "Clinical", case: "Cases", card: "Cards" };
      var groups = {};
      matches.forEach(function (e) { (groups[e.type] = groups[e.type] || []).push(e); });
      order.forEach(function (type) {
        if (!groups[type] || !groups[type].length) return;
        results.appendChild(h('<div class="search-group-label">' + groupLabels[type] + '</div>'));
        groups[type].slice(0, 8).forEach(function (e) {
          var mod = e.type === "action" ? null : window.JEFFENT.get(e.modId);
          var badge = e.type === "action" ? "GO" : (mod ? esc(mod.trackAbbr || "") : "");
          var item = h(
            '<button type="button" class="search-item' + (e.type === "action" ? " search-item-action" : "") + '">' +
              '<span class="si-type">' + badge + '</span>' +
              '<span class="si-body"><span class="si-title">' + highlightText(e.title, q) + '</span>' +
              (e.snippet ? '<span class="si-snippet">' + highlightText(e.snippet, q) + '</span>' : '') + '</span>' +
            '</button>'
          );
          item.addEventListener("click", function () {
            if (e.type === "action") { e.run(); } else { openSearchResult(e); }
            input.value = ""; closeResults(); input.blur();
            document.body.classList.remove("mobile-search-open");
            var toggleBtn = el("mobileSearchToggle");
            if (toggleBtn) toggleBtn.setAttribute("aria-expanded", "false");
          });
          results.appendChild(item);
        });
      });
      results.hidden = false;
    }

    function openSearchResult(entry) {
      var mod = window.JEFFENT.get(entry.modId);
      if (!mod) return;
      goModule(entry.modId);
      var root = el("screen-module");
      if (entry.tab) {
        state.tab = entry.tab;
        saveLastTab(entry.modId, entry.tab);
        renderTabState(root, mod);
      }
      if (entry.type === "card" && entry.cardId) {
        var card = (mod.cards || []).filter(function (c) { return c.id === entry.cardId; })[0];
        var cardsPane = el("pane-cards");
        if (card && cardsPane) startSession(cardsPane, mod, "search", [card]);
        return;
      }
      /* Anatomy notes/diagrams now live behind their own detail page rather
       * than always being on-screen, open the right one before scrolling. */
      if (entry.type === "anatomy" && typeof entry.noteIndex === "number") {
        state.anatomyTopic = { kind: "note", index: entry.noteIndex };
        var anatomyPane1 = el("pane-anatomy");
        if (anatomyPane1) renderAnatomyPane(anatomyPane1, mod);
      } else if (entry.type === "diagram" && typeof entry.diagramIndex === "number") {
        state.anatomyTopic = { kind: "diagram", index: entry.diagramIndex };
        var anatomyPane2 = el("pane-anatomy");
        if (anatomyPane2) renderAnatomyPane(anatomyPane2, mod);
      }
      if (entry.anchor) {
        var target = root.querySelector('[data-anchor="' + entry.anchor + '"]');
        if (target) {
          if (target.scrollIntoView) target.scrollIntoView({ behavior: "smooth", block: "center" });
          target.classList.add("search-target-hit");
          setTimeout(function () { target.classList.remove("search-target-hit"); }, 1600);
        }
      }
    }

    input.addEventListener("input", function () { renderResults(input.value); });
    input.addEventListener("focus", function () { if (input.value.trim().length >= 2) renderResults(input.value); });
    input.addEventListener("keydown", function (e) {
      if (e.key === "Escape") { input.blur(); closeResults(); }
      else if (e.key === "Enter") {
        var first = results.querySelector(".search-item");
        if (first) first.click();
      }
    });
    document.addEventListener("click", function (e) {
      if (e.target !== input && !results.contains(e.target)) closeResults();
    });

    /* Phones hide the topbar search box entirely (no room in one row), so
     * this toggle expands it onto its own row instead of leaving mobile
     * users with no way to search at all. */
    var mobileToggle = el("mobileSearchToggle");
    if (mobileToggle) {
      function closeMobileSearch() {
        document.body.classList.remove("mobile-search-open");
        mobileToggle.setAttribute("aria-expanded", "false");
        input.blur(); closeResults();
      }
      mobileToggle.addEventListener("click", function (e) {
        e.stopPropagation();
        var opening = !document.body.classList.contains("mobile-search-open");
        document.body.classList.toggle("mobile-search-open", opening);
        mobileToggle.setAttribute("aria-expanded", opening ? "true" : "false");
        if (opening) input.focus(); else closeMobileSearch();
      });
      document.addEventListener("click", function (e) {
        if (document.body.classList.contains("mobile-search-open") &&
            e.target !== mobileToggle && !mobileToggle.contains(e.target) &&
            e.target !== input && !results.contains(e.target)) closeMobileSearch();
      });
      document.addEventListener("keydown", function (e) {
        if (e.key === "Escape" && document.body.classList.contains("mobile-search-open")) closeMobileSearch();
      });
    }
  }

  /* ---------- study settings (again/good/easy intervals, new-card cap, resets) ---------- */
  function refreshHomeIfNeeded() {
    if (state.session && !state.session.done) return;
    if (state.screen === "home") renderHome();
    else if (state.screen === "track" && state.trackId) renderTrack(state.trackId);
    else if (state.screen === "module" && state.moduleId) renderModule(state.moduleId);
    else if (state.screen === "study") renderStudyAllIntro();
  }

  /* ---------- cross-device sync (username, no password; see js/sync.js) ---------- */
  function renderSyncSection() {
    var mount = el("settingsSync");
    if (!mount) return;
    var sync = window.JEFFENT_SYNC;
    if (!sync || !sync.isConfigured() || !sync.isReady()) {
      mount.innerHTML = '<p class="settings-sync-note">Cross-device sync isn’t set up for this site yet. Your progress still saves normally, just to this browser only.</p>';
      return;
    }
    var username = sync.getUsername();
    function status(msg) { var s = el("syncStatus"); if (s) { s.hidden = false; s.textContent = msg; } }
    function known(excluding) { return sync.getKnown().filter(function (n) { return n !== excluding; }); }

    /* Link a username on a device that is not currently signed in. */
    function linkUsername(name, remembered) {
      if (name.length < 3) { status("Username needs at least 3 characters (letters, numbers, - or _)."); return; }
      status("Checking…");
      sync.lookup(name, function (err, remote) {
        if (err) { status("Couldn’t reach sync right now. Try again in a moment."); return; }
        if (remote) {
          if (!remembered && !window.confirm('"' + name + '" already has synced progress. Link this device to it? This REPLACES everything currently on this device with that synced progress.')) {
            status("Not linked.");
            return;
          }
          sync.setUsername(name);
          sync.addKnown(name);
          sync.pullAndApply(name, function (err2) {
            if (err2) { status("Linked, but couldn’t pull progress yet. Try Sync now in a moment."); renderSyncSection(); return; }
            location.reload();
          });
        } else {
          sync.setUsername(name);
          sync.addKnown(name);
          sync.startAutoSync();
          sync.pushNow(function () { renderSyncSection(); });
        }
      });
    }

    if (!username) {
      var recent = sync.getKnown();
      mount.innerHTML =
        (recent.length ? '<div class="sync-known"><div class="sync-sub">Used on this device</div>' +
          recent.map(function (n) { return '<button type="button" class="sync-chip" data-name="' + esc(n) + '">' + esc(n) + '</button>'; }).join("") + '</div>' : '') +
        '<p class="settings-sync-note">' + (recent.length ? 'Or pick' : 'Pick') + ' a username to carry your progress to another device. There’s no password, so don’t use anything you’d reuse as a real one.</p>' +
        '<div class="settings-sync-row">' +
          '<input type="text" id="syncUsernameInput" placeholder="e.g. otter-quiz-8452" maxlength="40" autocomplete="off" spellcheck="false">' +
          '<button type="button" class="btn" id="syncLinkBtn">Link this device</button>' +
        '</div>' +
        '<div class="settings-sync-status mono" id="syncStatus" hidden></div>';
      [].slice.call(mount.querySelectorAll(".sync-chip")).forEach(function (b) {
        on(b, "click", function () { linkUsername(b.getAttribute("data-name"), true); });
      });
      on(el("syncLinkBtn"), "click", function () { linkUsername(sync.normalizeUsername(el("syncUsernameInput").value), false); });
      on(el("syncUsernameInput"), "keydown", function (e) { if (e.key === "Enter") linkUsername(sync.normalizeUsername(el("syncUsernameInput").value), false); });
      return;
    }

    sync.addKnown(username);
    mount.innerHTML =
      '<p class="settings-sync-note">Signed in as <strong>' + esc(username) + '</strong>. This device remembers you and saves your progress automatically.</p>' +
      '<div class="settings-sync-row">' +
        '<button type="button" class="btn ghost" id="syncNowBtn">Sync now</button>' +
        '<button type="button" class="btn ghost" id="syncSwitchBtn">Switch user</button>' +
        '<button type="button" class="settings-danger" id="syncSignOutBtn">Sign out</button>' +
      '</div>' +
      '<div class="sync-switch" id="syncSwitch" hidden></div>' +
      '<div class="settings-sync-status mono" id="syncStatus" hidden></div>';
    on(el("syncNowBtn"), "click", function () {
      status("Syncing…");
      sync.pushNow(function (err) { status(err ? "Couldn’t sync right now." : "Synced just now."); });
    });
    on(el("syncSignOutBtn"), "click", function () {
      if (!window.confirm('Sign out of "' + username + '"? Your progress is saved under that username first, then this device is cleared so the next person starts fresh. Sign back in with the same username to get it back.')) return;
      status("Saving your progress…");
      sync.signOut(function (err) {
        if (err) { status("Couldn’t save right now, so you’re still signed in. Try again in a moment."); return; }
        location.reload();
      });
    });
    on(el("syncSwitchBtn"), "click", function () {
      var box = el("syncSwitch");
      if (!box.hidden) { box.hidden = true; return; }
      var others = known(username);
      box.innerHTML =
        (others.length ? '<div class="sync-sub">Switch to</div>' + others.map(function (n) {
          return '<button type="button" class="sync-chip" data-name="' + esc(n) + '">' + esc(n) + '</button>';
        }).join("") : '') +
        '<div class="sync-sub">' + (others.length ? 'Or another username' : 'Username to switch to') + '</div>' +
        '<div class="settings-sync-row"><input type="text" id="syncSwitchInput" placeholder="username" maxlength="40" autocomplete="off" spellcheck="false">' +
        '<button type="button" class="btn" id="syncSwitchGo">Switch</button></div>';
      box.hidden = false;
      function go(name) {
        if (name.length < 3) { status("Username needs at least 3 characters (letters, numbers, - or _)."); return; }
        if (name === username) { status("You’re already signed in as that user."); return; }
        status("Saving " + username + "’s progress, then loading " + name + "…");
        sync.switchTo(name, function (err) {
          if (err) { status("Couldn’t switch right now, so nothing changed on this device. Try again in a moment."); return; }
          location.reload();
        });
      }
      [].slice.call(box.querySelectorAll(".sync-chip")).forEach(function (b) { on(b, "click", function () { go(b.getAttribute("data-name")); }); });
      on(el("syncSwitchGo"), "click", function () { go(sync.normalizeUsername(el("syncSwitchInput").value)); });
      on(el("syncSwitchInput"), "keydown", function (e) { if (e.key === "Enter") go(sync.normalizeUsername(el("syncSwitchInput").value)); });
    });
  }

  function initSettings() {
    var toggle = el("settingsToggle");
    var panel = el("settingsPanel");

    function moduleOptions() {
      return window.JEFFENT.modules.slice().sort(function (a, b) {
        return (a.title || "").localeCompare(b.title || "");
      }).map(function (m) { return { value: m.id, label: m.title }; });
    }

    function renderPanel() {
      var s = window.SRS.getSettings();
      var newCapOptions = [0, 5, 10, 15, 20, 30];
      var lastModuleId = state.moduleId || (window.JEFFENT.modules[0] && window.JEFFENT.modules[0].id) || "";
      panel.innerHTML =
        '<section class="settings-section">' +
          '<div class="settings-title">Color theme</div>' +
          '<div id="paletteMount"></div>' +
        '</section>' +
        '<section class="settings-section">' +
          '<div class="settings-title">Sync across devices</div>' +
          '<div class="settings-sync" id="settingsSync"></div>' +
        '</section>' +
        '<section class="settings-section">' +
          '<div class="settings-title">Study settings</div>' +
          '<div class="settings-intervals">' +
            '<div class="settings-field">' +
              '<label for="againInput">Again</label>' +
              '<input type="number" id="againInput" min="1" max="1440" step="1" value="' + s.againMinutes + '">' +
              '<span class="settings-unit">minutes</span>' +
            '</div>' +
            '<div class="settings-field">' +
              '<label for="goodInput">Good</label>' +
              '<input type="number" id="goodInput" min="1" max="365" step="1" value="' + s.goodDays + '">' +
              '<span class="settings-unit">days</span>' +
            '</div>' +
            '<div class="settings-field">' +
              '<label for="easyInput">Easy</label>' +
              '<input type="number" id="easyInput" min="1" max="365" step="1" value="' + s.easyDays + '">' +
              '<span class="settings-unit">days</span>' +
            '</div>' +
          '</div>' +
          '<div class="settings-row">' +
            '<span class="settings-label" id="newCardsLabel">New cards per day</span>' +
            '<div id="newCardsSelectMount"></div>' +
          '</div>' +
          '<button type="button" class="settings-reset" id="settingsReset">Reset intervals to defaults</button>' +
        '</section>' +
        '<section class="settings-section settings-zone">' +
          '<div class="settings-title">Reset progress</div>' +
          '<div class="settings-row">' +
            '<span class="settings-label" id="resetModuleLabel">Module</span>' +
            '<div id="resetModuleSelectMount"></div>' +
          '</div>' +
          '<div class="settings-danger-row">' +
            '<button type="button" class="settings-danger" id="resetModuleBtn">Reset this module</button>' +
            '<button type="button" class="settings-danger" id="resetAllBtn">Reset everything</button>' +
          '</div>' +
        '</section>' +
        '<div class="settings-note" id="settingsNote" hidden></div>';

      var newCardsSel = buildCustomSelect({
        value: s.newCardsPerDay,
        options: newCapOptions.map(function (n) { return { value: n, label: n === 0 ? "Unlimited" : String(n) }; }),
        ariaLabel: "New cards per day",
        onChange: function (v) {
          window.SRS.setSettings({ newCardsPerDay: Number(v) });
          refreshHomeIfNeeded();
        }
      });
      el("newCardsSelectMount").appendChild(newCardsSel);
      el("paletteMount").appendChild(buildPaletteGrid());

      var resetModuleSel = buildCustomSelect({
        value: lastModuleId,
        options: moduleOptions(),
        ariaLabel: "Module to reset",
        onChange: function () {}
      });
      el("resetModuleSelectMount").appendChild(resetModuleSel);
      renderSyncSection();

      function flash(msg) {
        var note = el("settingsNote");
        note.textContent = msg;
        note.hidden = false;
      }

      function commitIntervals() {
        window.SRS.setSettings({
          againMinutes: Number(el("againInput").value),
          goodDays: Number(el("goodInput").value),
          easyDays: Number(el("easyInput").value)
        });
        refreshHomeIfNeeded();
      }

      on(el("againInput"), "change", commitIntervals);
      on(el("goodInput"), "change", commitIntervals);
      on(el("easyInput"), "change", commitIntervals);

      on(el("settingsReset"), "click", function () {
        window.SRS.setSettings(window.SRS.defaultSettings());
        renderPanel();
        refreshHomeIfNeeded();
      });

      on(el("resetModuleBtn"), "click", function () {
        var moduleId = resetModuleSel.getValue();
        var mod = window.JEFFENT.get(moduleId);
        var label = mod ? mod.title : moduleId;
        if (!window.confirm('Reset all progress for "' + label + '"? This clears every card you\'ve rated in that module.')) return;
        window.SRS.reset(moduleId);
        refreshHomeIfNeeded();
        flash('Reset "' + label + '".');
      });

      on(el("resetAllBtn"), "click", function () {
        if (!window.confirm("Reset ALL progress across every module? This can\'t be undone.")) return;
        window.SRS.resetAll();
        refreshHomeIfNeeded();
        flash("All progress reset.");
      });
    }

    function openPanel() {
      renderPanel();
      panel.hidden = false;
      toggle.setAttribute("aria-expanded", "true");
    }
    function closePanel() {
      panel.hidden = true;
      toggle.setAttribute("aria-expanded", "false");
    }

    on(toggle, "click", function (e) {
      e.stopPropagation();
      if (panel.hidden) openPanel(); else closePanel();
    });
    on(panel, "click", function (e) { e.stopPropagation(); });
    document.addEventListener("click", function (e) {
      if (!panel.hidden && e.target !== toggle && !panel.contains(e.target)) closePanel();
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && !panel.hidden) closePanel();
    });
  }

  function initLightbox() {
    var box=null, imgEl=null, capEl=null, stage=null;
    var scale=1, tx=0, ty=0, drag=null;
    function apply(){ imgEl.style.transform="translate("+tx+"px,"+ty+"px) scale("+scale+")"; imgEl.style.cursor = scale>1 ? "grab" : "zoom-in"; }
    function resetZoom(){ scale=1; tx=0; ty=0; if(imgEl) apply(); }
    function ensure(){
      if(box) return;
      box=h('<div class="lightbox" hidden role="dialog" aria-modal="true">'+
        '<button class="lightbox-close" aria-label="Close figure" title="Close">×</button>'+
        '<div class="lightbox-tools"><button type="button" data-z="out" aria-label="Zoom out">−</button>'+
        '<button type="button" data-z="reset">Reset</button>'+
        '<button type="button" data-z="in" aria-label="Zoom in">+</button>'+
        '<button type="button" data-z="pop" aria-label="Pop out as a floating window">Pop out</button></div>'+
        '<div class="lightbox-stage"><img alt=""></div>'+
        '<div class="lightbox-cap"></div></div>');
      stage=box.querySelector(".lightbox-stage");
      imgEl=box.querySelector("img"); capEl=box.querySelector(".lightbox-cap");
      box.querySelector(".lightbox-close").addEventListener("click", function(e){ e.stopPropagation(); close(); });
      box.querySelector(".lightbox-tools").addEventListener("click", function(e){
        var z=e.target.getAttribute("data-z"); if(!z) return; e.stopPropagation();
        if(z==="pop"){ var s0=imgEl.getAttribute("src"), c0=capEl.textContent; close(); floatFig(s0,c0); return; }
        if(z==="in") scale=Math.min(scale*1.25,6);
        else if(z==="out") scale=Math.max(scale/1.25,1);
        else scale=1;
        if(scale===1){ tx=0; ty=0; } apply();
      });
      box.addEventListener("click", function(e){ if(e.target===box || e.target===stage) close(); });
      stage.addEventListener("wheel", function(e){ e.preventDefault(); var f=e.deltaY<0?1.12:1/1.12; scale=Math.min(Math.max(scale*f,1),6); if(scale===1){tx=0;ty=0;} apply(); }, {passive:false});
      imgEl.addEventListener("dblclick", function(e){ e.preventDefault(); if(scale>1) resetZoom(); else { scale=2; apply(); } });
      imgEl.addEventListener("mousedown", function(e){ if(scale<=1) return; e.preventDefault(); drag={x:e.clientX,y:e.clientY,tx:tx,ty:ty}; imgEl.style.cursor="grabbing"; });
      window.addEventListener("mousemove", function(e){ if(!drag) return; tx=drag.tx+(e.clientX-drag.x); ty=drag.ty+(e.clientY-drag.y); apply(); });
      window.addEventListener("mouseup", function(){ if(drag){ drag=null; if(imgEl) imgEl.style.cursor=scale>1?"grab":"zoom-in"; } });
      document.body.appendChild(box);
    }
    function open(src,cap){ ensure(); resetZoom(); imgEl.src=src; imgEl.alt=cap||""; capEl.textContent=cap||""; box.hidden=false; }
    function close(){ if(box){ box.hidden=true; resetZoom(); } }
    var clickTimer=null;
    function figInfo(t){
      var fig=t.closest?t.closest("figure"):null;
      var fc=fig&&fig.querySelector("figcaption");
      var cap=fig?(fig.getAttribute("data-credit")||(fc?fc.textContent:"")||t.getAttribute("alt")||""):(t.getAttribute("alt")||"");
      return { src:t.getAttribute("src"), cap:cap };
    }
    /* single click = lightbox (after a beat, so a double-click can claim it);
       double-click = small floating window that stays put while you read */
    document.addEventListener("click", function(e){
      var t=e.target;
      if(t && t.tagName==="IMG" && t.classList.contains("zoomable")){
        var info=figInfo(t);
        clearTimeout(clickTimer);
        clickTimer=setTimeout(function(){ open(info.src,info.cap); },260);
      }
    });
    document.addEventListener("dblclick", function(e){
      var t=e.target;
      if(t && t.tagName==="IMG" && t.classList.contains("zoomable")){
        e.preventDefault(); clearTimeout(clickTimer);
        var info=figInfo(t); floatFig(info.src,info.cap);
      }
    });
    var winZ=150, wins=[];
    function floatFig(src,cap){
      for(var k=0;k<wins.length;k++){ if(wins[k].src===src){ wins[k].el.style.zIndex=++winZ; wins[k].el.querySelector(".figwin-close").focus(); return; } }
      var n=wins.length%5, title=String(cap||"Figure").replace(/\s+/g," ").trim();
      var w=h('<div class="figwin" role="dialog" aria-label="Figure window">'+
        '<div class="figwin-bar"><span class="figwin-title"></span>'+
        '<button type="button" class="figwin-close" aria-label="Close figure window" title="Close">\u00d7</button></div>'+
        '<div class="figwin-body"><img alt=""></div></div>');
      w.querySelector(".figwin-title").textContent=title;
      var im=w.querySelector("img"); im.src=src; im.alt=title;
      var width=Math.min(380, window.innerWidth*0.92);
      w.style.left=Math.max(8, window.innerWidth-width-24-n*28)+"px"; w.style.top=(96+n*28)+"px"; w.style.zIndex=++winZ;
      var rec={src:src, el:w}; wins.push(rec);
      function closeWin(){ w.remove(); wins.splice(wins.indexOf(rec),1); }
      w.querySelector(".figwin-close").addEventListener("click", closeWin);
      w.addEventListener("keydown", function(e){ if(e.key==="Escape"){ e.stopPropagation(); closeWin(); } });
      w.addEventListener("pointerdown", function(){ w.style.zIndex=++winZ; });
      var bar=w.querySelector(".figwin-bar"), d=null;
      bar.addEventListener("pointerdown", function(e){
        if(e.target.closest(".figwin-close")) return;
        var r=w.getBoundingClientRect(); d={dx:e.clientX-r.left, dy:e.clientY-r.top};
        bar.setPointerCapture(e.pointerId); w.classList.add("dragging");
      });
      bar.addEventListener("pointermove", function(e){
        if(!d) return;
        var x=Math.min(Math.max(e.clientX-d.dx,-w.offsetWidth+80), window.innerWidth-80);
        var y=Math.min(Math.max(e.clientY-d.dy,0), window.innerHeight-40);
        w.style.left=x+"px"; w.style.top=y+"px";
      });
      function endDrag(){ d=null; w.classList.remove("dragging"); }
      bar.addEventListener("pointerup", endDrag); bar.addEventListener("pointercancel", endDrag);
      document.body.appendChild(w);
    }
    document.addEventListener("keydown", function(e){ if(e.key==="Escape") close(); });
  }

  /* Sets --topbar-h so the sticky .page-head strip (and every other sticky
     element anchored below the topbar -- the scroll progress bar, the side
     nav, the flashcard/FAQ panels) can pin itself exactly below the (also
     sticky) topbar, on any screen width. The topbar is display:none on the
     welcome splash, so a measurement taken while still there reads 0 --
     measureTopbarHeightVar() is re-run from showScreen() on every screen
     change (not just resize) so leaving welcome corrects it immediately. */
  function measureTopbarHeightVar() {
    var tb = document.querySelector(".topbar");
    if (tb && tb.offsetHeight) document.documentElement.style.setProperty("--topbar-h", tb.offsetHeight + "px");
    var sh = document.querySelector(".mod-sticky-head");
    if (tb && sh) document.documentElement.style.setProperty("--sticky-head-h", (tb.offsetHeight + sh.offsetHeight) + "px");
  }
  function initTopbarHeightVar() {
    measureTopbarHeightVar();
    window.addEventListener("resize", measureTopbarHeightVar);
    window.addEventListener("scroll", measureTopbarHeightVar, { passive: true });
  }

  /* Click any table (wrapped in .tbl-scroll) to read it enlarged. A second,
     simpler lightbox alongside the figure one -- no pan/zoom needed, just
     bigger type and roomier cells. Escape/backdrop/× all close it. */
  function initTableLightbox() {
    var box = null, panel = null;
    function ensure() {
      if (box) return;
      box = h('<div class="table-lightbox" hidden role="dialog" aria-modal="true">' +
        '<button class="tl-close" aria-label="Close table">×</button>' +
        '<div class="tl-panel"></div></div>');
      panel = box.querySelector(".tl-panel");
      box.querySelector(".tl-close").addEventListener("click", function (e) { e.stopPropagation(); close(); });
      box.addEventListener("click", function (e) { if (e.target === box) close(); });
      document.body.appendChild(box);
    }
    function open(tableEl) {
      ensure();
      panel.innerHTML = "";
      panel.appendChild(tableEl.cloneNode(true));
      box.hidden = false;
    }
    function close() { if (box) box.hidden = true; }
    document.addEventListener("click", function (e) {
      var wrap = e.target.closest && e.target.closest(".tbl-scroll");
      if (!wrap) return;
      /* The zoom affordance is only the ⤢ icon in the top-right corner
         (drawn as ::after, so it isn't a real click target) -- gate on
         pointer position instead of opening for any click on the table. */
      var r = wrap.getBoundingClientRect();
      var zone = 34;
      var inZone = e.clientX >= r.right - zone && e.clientX <= r.right &&
        e.clientY >= r.top && e.clientY <= r.top + zone;
      if (!inZone) return;
      var table = wrap.querySelector("table");
      if (table) open(table);
    });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") close(); });
  }

  /* ---------- SIDE NAVIGATION ---------- */
  function initSideNav() {
    var main = el("main");
    var nav = document.createElement("nav");
    nav.id = "sidenav"; nav.className = "sidenav"; nav.setAttribute("aria-label", "Subspecialties");
    document.body.insertBefore(nav, main);
    var bd = document.createElement("div"); bd.id = "navBackdrop"; bd.className = "nav-backdrop";
    document.body.appendChild(bd);
    bd.addEventListener("click", closeNav);
    buildSideNav();
    var t = el("navToggle"); if (t) t.addEventListener("click", toggleNav);
    syncNavAria();
  }
  function buildSideNav() {
    var nav = el("sidenav"); if (!nav) return;
    nav.innerHTML = "";
    var home = h('<button type="button" class="sn-item sn-home" data-nav="home"><span class="sn-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z"/></svg></span><span>Home</span></button>');
    home.addEventListener("click", function () { goHome(); closeNav(); });
    nav.appendChild(home);
    var roadmapNav = h('<button type="button" class="sn-item sn-roadmap" data-nav="roadmap"><span class="sn-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2z"/><path d="M9 4v14M15 6v14"/></svg></span><span>Curriculum roadmap</span></button>');
    roadmapNav.addEventListener("click", function () { goRoadmap(); closeNav(); });
    nav.appendChild(roadmapNav);
    var libraryNav = h('<button type="button" class="sn-item sn-library" data-nav="library"><span class="sn-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="5" rx="1"/><path d="M5 9v9a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9"/><path d="M10 13h4"/></svg></span><span>Card Library</span></button>');
    libraryNav.addEventListener("click", function () { goCardLibrary(); closeNav(); });
    nav.appendChild(libraryNav);
    if (pimpBank() && (pimpBank().sets || []).length) {
      var pimpNav = h('<button type="button" class="sn-item sn-pimp" data-nav="pimp"><span class="sn-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1 .9-1 1.7"/><path d="M12 17h.01"/></svg></span><span>Procedure questions</span></button>');
      pimpNav.addEventListener("click", function () { goPimp(); closeNav(); });
      nav.appendChild(pimpNav);
      var toolsNav = h('<button type="button" class="sn-item sn-tools" data-nav="tools"><span class="sn-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 7h8M8 12h2M12 12h2M16 12h0M8 16h2M12 16h2M16 16h0"/></svg></span><span>Tools</span></button>');
      toolsNav.addEventListener("click", function () { goTools(); closeNav(); });
      nav.appendChild(toolsNav);
    }
    nav.appendChild(h('<div class="sn-label">Subspecialties</div>'));
    TRACKS.forEach(function (t) {
      var mods = modulesFor(t.id);
      if (mods.length === 0) return;
      var modId = mods[0].id;
      var groupStyle = t.color ? ' style="--track-color:' + t.color + '"' : "";
      var group = h('<div class="sn-group" data-track="' + t.id + '"' + groupStyle + '></div>');
      var row = h('<button type="button" class="sn-item sn-trackrow" data-track="' + t.id + '"><span class="sn-ic">' + trackBadge(t, "sn-badge", 16) + '</span><span class="sn-name">' + esc(t.name) + '</span><span class="sn-caret" aria-hidden="true">\u25B8</span></button>');
      row.addEventListener("click", function () { group.classList.toggle("open"); });
      var sub = h('<div class="sn-sub"></div>');
      availableTabs(mods[0]).forEach(function (tab) {
        var si = h('<button type="button" class="sn-subitem" data-track="' + t.id + '" data-tab="' + tab + '">' + TAB_LABELS[tab] + '</button>');
        si.addEventListener("click", function (e) { e.stopPropagation(); goModuleTab(modId, tab); closeNav(); });
        sub.appendChild(si);
      });
      group.appendChild(row); group.appendChild(sub);
      nav.appendChild(group);
    });
    refreshSideNav();
  }
  function goModuleTab(moduleId, tab) {
    var mod = window.JEFFENT.get(moduleId); if (!mod) return;
    pushNav();
    state.screen = "module"; state.moduleId = moduleId; state.session = null; state.anatomyTopic = null; state.caseSession = null;
    var av = availableTabs(mod);
    state.tab = (av.indexOf(tab) === -1 ? av[0] : tab);
    saveLastTab(moduleId, state.tab);
    renderModule(moduleId); showScreen("module");
  }
  function refreshSideNav() {
    var nav = el("sidenav"); if (!nav) return;
    var curTrack = (state.screen === "module" && state.moduleId) ? (window.JEFFENT.get(state.moduleId) || {}).track : null;
    var curTab = state.tab;
    var homeBtn = nav.querySelector('.sn-home');
    if (homeBtn) homeBtn.classList.toggle("active", state.screen === "home");
    var pimpBtn = nav.querySelector('.sn-pimp');
    if (pimpBtn) pimpBtn.classList.toggle("active", state.screen === "pimp");
    var toolsBtn = nav.querySelector(".sn-tools");
    if (toolsBtn) toolsBtn.classList.toggle("active", state.screen === "tools");
    var roadmapBtn = nav.querySelector('.sn-roadmap');
    if (roadmapBtn) roadmapBtn.classList.toggle("active", state.screen === "roadmap");
    var libraryBtn = nav.querySelector('.sn-library');
    if (libraryBtn) libraryBtn.classList.toggle("active", state.screen === "library");
    nav.querySelectorAll(".sn-group").forEach(function (g) {
      var on = g.dataset.track === curTrack;
      if (on) g.classList.add("open");
      var row = g.querySelector(".sn-trackrow");
      if (row) row.classList.toggle("active", on);
      g.querySelectorAll(".sn-subitem").forEach(function (si) {
        si.classList.toggle("active", on && si.dataset.tab === curTab);
      });
    });
  }
  var SIDEBAR_BP = 760; /* matches the CSS breakpoint where the drawer becomes a rail */
  /* At >=760px the toggle collapses/expands the persistent rail (state
     remembered in localStorage). Below that it's the original mobile
     overlay drawer -- two different mechanisms sharing one button. */
  function toggleNav() {
    if (window.innerWidth >= SIDEBAR_BP) {
      var collapsed = !document.body.classList.contains("sidebar-collapsed");
      document.body.classList.toggle("sidebar-collapsed", collapsed);
      try { localStorage.setItem("jeffent.sidebarCollapsed", collapsed ? "1" : "0"); } catch (e) {}
    } else {
      document.body.classList.toggle("nav-open");
    }
    syncNavAria();
  }
  function closeNav() {
    if (window.innerWidth < SIDEBAR_BP) document.body.classList.remove("nav-open");
    syncNavAria();
  }
  function closeNavIfNarrow() { if (window.innerWidth < 1024) closeNav(); }
  function syncNavAria() {
    var t = el("navToggle"); if (!t) return;
    var collapsed = window.innerWidth >= SIDEBAR_BP
      ? document.body.classList.contains("sidebar-collapsed")
      : !document.body.classList.contains("nav-open");
    t.setAttribute("aria-expanded", collapsed ? "false" : "true");
  }
  function initSidebarCollapsedState() {
    var saved;
    try { saved = localStorage.getItem("jeffent.sidebarCollapsed"); } catch (e) {}
    if (saved === "1") document.body.classList.add("sidebar-collapsed");
  }

  /* ---------- PIMP QUESTIONS (self-graded oral-recall quiz by specialty/procedure) ----------
   * Reads the data-only bank on window.JEFFENT.pimp (content/pimp-questions.js).
   * A quiz session lives in `pq`; it is self-contained and never touches SRS or
   * state.session -- these are oral-exam prompts, self-graded Got it / Missed,
   * not spaced-repetition cards. */
  var pq = null;

  function pimpBank() { return window.JEFFENT.pimp || null; }

  function pimpShuffleOn() {
    try { return localStorage.getItem("jeffent.pqShuffle") === "1"; } catch (e) { return false; }
  }
  function setPimpShuffle(on) {
    try { localStorage.setItem("jeffent.pqShuffle", on ? "1" : "0"); } catch (e) {}
  }
  function shuffled(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = a[i]; a[i] = a[j]; a[j] = tmp;
    }
    return a;
  }

  /* Flatten a set's questions, tagging each with its set/group/track (so the quiz
   * card can show where it came from) and a stable qid = "<setId>:<index>" used
   * for the most-missed tally. Set ids and question order are stable, so the qid
   * survives page reloads. */
  function pimpQuestionsForSet(set) {
    return (set.questions || []).map(function (q, i) {
      return { qid: set.id + ":" + i, q: q.q, a: q.a, setTitle: set.title, group: set.group, track: set.track };
    });
  }

  /* Most-missed tally, kept per-browser in localStorage as { qid: missCount }.
   * A "Missed" bumps the count; a "Got it" walks it back down, so a question you
   * have since learned drops off the review list once you stop missing it. */
  function pqMissLoad() {
    try { var r = localStorage.getItem("jeffent.pqmiss"); return r ? JSON.parse(r) : {}; }
    catch (e) { return {}; }
  }
  function pqMissSave(m) { try { localStorage.setItem("jeffent.pqmiss", JSON.stringify(m)); } catch (e) {} }
  function pqMissAdjust(item, delta) {
    if (!item || !item.qid) return;
    var m = pqMissLoad();
    var c = (m[item.qid] || 0) + delta;
    if (c <= 0) { delete m[item.qid]; } else { m[item.qid] = c; }
    pqMissSave(m);
  }
  function pqMissCount() {
    var m = pqMissLoad(), n = 0;
    for (var k in m) { if (m.hasOwnProperty(k) && m[k] > 0) n++; }
    return n;
  }
  function pqMissedQuestions() {
    var m = pqMissLoad();
    var out = pimpAllQuestions().filter(function (it) { return m[it.qid] > 0; });
    out.sort(function (a, b) { return (m[b.qid] || 0) - (m[a.qid] || 0); });
    return out;
  }
  function pqMissReset() { pqMissSave({}); }
  function pimpQuestionsForGroup(group) {
    var out = [];
    (pimpBank().sets || []).forEach(function (s) { if (s.group === group) out = out.concat(pimpQuestionsForSet(s)); });
    return out;
  }
  function pimpAllQuestions() {
    var out = [];
    (pimpBank().sets || []).forEach(function (s) { out = out.concat(pimpQuestionsForSet(s)); });
    return out;
  }

  function pimpHeader(root, crumbLabel, crumbFn) {
    var crumb = h('<button class="crumb">&larr; ' + esc(crumbLabel) + '</button>');
    crumb.addEventListener("click", crumbFn);
    root.appendChild(crumb);
    root.appendChild(h('<h1 class="h-lead">Procedure questions</h1>'));
  }

  function renderPimpIntro() {
    var root = el("screen-pimp");
    root.innerHTML = "";
    pimpHeader(root, "Home", goHome);

    var bank = pimpBank();
    if (!bank || !(bank.sets || []).length) {
      root.appendChild(h('<p class="sub">No questions are loaded yet.</p>'));
      return;
    }

    var total = pimpAllQuestions().length;

    /* Top CTA: quiz everything, plus a shuffle toggle that applies to every quiz. */
    var cta = h(
      '<div class="study-cta" style="margin-top:20px">' +
        '<div><div class="n">' + total + ' questions across ' + (bank.sets || []).length + ' procedure sets</div>' +
        '<div class="cta-sub">Answer out loud, reveal the key, and mark whether you got it.</div></div>' +
        '<div class="cta-actions"></div>' +
      '</div>'
    );
    var actions = cta.querySelector(".cta-actions");
    var all = h('<button class="btn">Quiz all (' + total + ') &rarr;</button>');
    all.addEventListener("click", function () { startPimpQuiz(pimpAllQuestions(), "All questions"); });
    actions.appendChild(all);
    root.appendChild(cta);

    /* Most-missed review, shown only once you have missed something. */
    var missN = pqMissCount();
    if (missN) {
      var missCta = h(
        '<div class="study-cta pq-misscta" style="margin-top:12px">' +
          '<div><div class="n">Review your most-missed questions</div>' +
          '<div class="cta-sub">' + missN + ' question' + (missN === 1 ? '' : 's') + ' you have missed, hardest first.</div></div>' +
          '<div class="cta-actions"></div>' +
        '</div>'
      );
      var mact = missCta.querySelector(".cta-actions");
      var mbtn = h('<button class="btn">Review missed (' + missN + ') &rarr;</button>');
      mbtn.addEventListener("click", function () { startPimpQuiz(pqMissedQuestions(), "Most missed"); });
      mact.appendChild(mbtn);
      var mreset = h('<button class="btn ghost">Reset</button>');
      mreset.addEventListener("click", function () { pqMissReset(); renderPimpIntro(); });
      mact.appendChild(mreset);
      root.appendChild(missCta);
    }

    var shuffleWrap = h('<label class="pq-shuffle mono"><input type="checkbox" id="pqShuffle"> Shuffle question order</label>');
    root.appendChild(shuffleWrap);
    var chk = el("pqShuffle"); if (chk) { chk.checked = pimpShuffleOn(); chk.addEventListener("change", function () { setPimpShuffle(chk.checked); }); }

    /* One block per subspecialty group, in the order the data file lists them. */
    var groups = [];
    (bank.sets || []).forEach(function (s) { if (groups.indexOf(s.group) === -1) groups.push(s.group); });
    groups.forEach(function (group) {
      var setsIn = (bank.sets || []).filter(function (s) { return s.group === group; });
      var gTrack = setsIn[0] ? trackById(setsIn[0].track) : null;
      var gCount = setsIn.reduce(function (n, s) { return n + (s.questions || []).length; }, 0);
      var headStyle = gTrack && gTrack.color ? ' style="--track-color:' + gTrack.color + '"' : "";
      root.appendChild(h(
        '<div class="section-head pq-grouphead"' + headStyle + ' style="margin-top:28px">' +
          '<h2>' + (gTrack ? trackBadge(gTrack, "pq-groupbadge", 16) : "") + esc(group) + '</h2>' +
        '</div>'
      ));
      var list = h('<div class="mod-list"' + headStyle + '></div>');
      /* "whole subspecialty" row first */
      var allRow = h(
        '<button class="mod-row pq-allrow" type="button">' +
          '<div class="row-top"><h3>All of ' + esc(group) + '</h3><span class="status-chip">' + gCount + ' Qs</span></div>' +
          '<p>Every set in this subspecialty.</p>' +
        '</button>'
      );
      allRow.addEventListener("click", function () { startPimpQuiz(pimpQuestionsForGroup(group), group); });
      list.appendChild(allRow);
      setsIn.forEach(function (s) {
        var row = h(
          '<button class="mod-row" type="button">' +
            '<div class="row-top"><h3>' + esc(s.title) + '</h3><span class="status-chip">' + (s.questions || []).length + ' Qs</span></div>' +
            '<p>' + esc(group) + '</p>' +
          '</button>'
        );
        row.addEventListener("click", function () { startPimpQuiz(pimpQuestionsForSet(s), s.title); });
        list.appendChild(row);
      });
      root.appendChild(list);
    });
  }

  function startPimpQuiz(questions, label) {
    var qs = pimpShuffleOn() ? shuffled(questions) : questions.slice();
    pq = { qs: qs, i: 0, revealed: false, label: label || "Questions", got: 0, missed: 0, missedQs: [], history: [] };
    renderPimpQuiz();
  }

  /* Grading, shared by the buttons and the spacebar shortcut. "Got it" walks the
   * most-missed count down; "Missed" bumps it and remembers the item for a
   * same-session redo. Each answer is also pushed onto `history` (rating +
   * the item) so the Z-key shortcut can undo it and so the progress bar can
   * render a green/red segment per answered question, not just a percentage. */
  function pimpAdvance() { pq.i++; pq.revealed = false; renderPimpQuiz(); }
  /* Draws a checkmark (got it) or shakes an X (missed) over the question
   * card before advancing, so grading reads as a distinct moment instead
   * of the next question just popping in. Skips the pause entirely under
   * prefers-reduced-motion. */
  function pimpShowGradeFeedback(rating, next) {
    var card = document.querySelector("#screen-pimp .pq-card");
    var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!card || reduced) { next(); return; }
    var ctr = document.querySelector("#screen-pimp .pq-controls");
    if (ctr) ctr.querySelectorAll("button").forEach(function (b) { b.disabled = true; });
    var badge = rating === "got"
      ? h('<div class="pq-grade-badge pq-grade-got"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path class="pq-grade-check" d="M4 12.5l5 5L20 6.5"/></svg></div>')
      : h('<div class="pq-grade-badge pq-grade-missed"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></div>');
    card.appendChild(badge);
    card.classList.add(rating === "got" ? "pq-card-got" : "pq-card-missed");
    setTimeout(next, 480);
  }
  function pimpMarkGot(item) {
    pq.history.push({ item: item, rating: "got" }); pq.got++; pqMissAdjust(item, -1);
    pimpShowGradeFeedback("got", pimpAdvance);
  }
  function pimpMarkMissed(item) {
    pq.history.push({ item: item, rating: "missed" }); pq.missed++; pq.missedQs.push(item); pqMissAdjust(item, 1);
    pimpShowGradeFeedback("missed", pimpAdvance);
  }

  /* Undo the most recent grading: reverses the got/missed tallies and the
   * most-missed adjustment, drops the item from missedQs if it was just
   * added there, and steps back to that question (front-side-first, same
   * convention as the flashcard session's Z-key undo). */
  function undoPimpQuiz(q) {
    if (!q || !q.history || !q.history.length) return false;
    var last = q.history.pop();
    if (last.rating === "got") { q.got = Math.max(0, q.got - 1); pqMissAdjust(last.item, 1); }
    else {
      q.missed = Math.max(0, q.missed - 1); pqMissAdjust(last.item, -1);
      for (var i = q.missedQs.length - 1; i >= 0; i--) { if (q.missedQs[i] === last.item) { q.missedQs.splice(i, 1); break; } }
    }
    q.i = Math.max(0, q.i - 1);
    q.revealed = false;
    return true;
  }
  function handlePimpUndo() {
    if (!pq || !undoPimpQuiz(pq)) return false;
    renderPimpQuiz();
    return true;
  }

  /* A row of one segment per answered question (green = got, red = missed),
   * with the remaining unanswered length left as bare track -- same total
   * width as the old single percentage bar, but the outcome of each answer
   * stays visible instead of collapsing into one number. */
  function pqProgressBar(history, total) {
    var bar = h('<div class="pq-progress" role="img" aria-label="' + history.length + ' of ' + total + ' answered"></div>');
    var segPct = 100 / total;
    history.forEach(function (entry) {
      bar.appendChild(h('<i class="pq-seg ' + (entry.rating === "got" ? "seg-got" : "seg-missed") + '" style="width:' + segPct + '%"></i>'));
    });
    return bar;
  }

  /* Pause before the answer appears: a brief "thinking" beat on the card
   * (a slow pulse, see .pq-thinking) instead of the answer just popping in
   * the instant you click -- part of the FAQ quiz's "theater mode" (see
   * also the .pq-theater vignette toggled in renderPimpQuiz). Skipped
   * under prefers-reduced-motion. */
  function pqRevealWithPause(cardEl, next) {
    var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced || !cardEl) { next(); return; }
    cardEl.classList.add("pq-thinking");
    setTimeout(next, 420);
  }

  function renderPimpQuiz() {
    var root = el("screen-pimp");
    root.innerHTML = "";
    pimpHeader(root, "All question sets", renderPimpIntro);
    if (!pq) { root.classList.remove("pq-theater"); renderPimpIntro(); return; }

    var total = pq.qs.length;

    /* ---- summary ---- */
    if (pq.i >= total) {
      root.classList.remove("pq-theater");
      var answered = pq.got + pq.missed;
      var pct = answered ? Math.round(pq.got / answered * 100) : 0;
      var summary = h('<div class="pq-summary"></div>');
      summary.appendChild(h('<div class="pq-scorebig">' + pct + '%</div>'));
      summary.appendChild(h('<div class="pq-scoreline mono">' + pq.got + ' of ' + answered + ' marked correct &middot; ' + esc(pq.label) + '</div>'));
      var acts = h('<div class="pq-summary-actions"></div>');
      if (pq.missedQs.length) {
        var redo = h('<button class="btn">Redo missed (' + pq.missedQs.length + ') &rarr;</button>');
        var missedList = pq.missedQs.slice();
        redo.addEventListener("click", function () { startPimpQuiz(missedList, pq.label + " · missed"); });
        acts.appendChild(redo);
      }
      var restart = h('<button class="btn ghost">Restart set</button>');
      var full = pq.qs.slice();
      restart.addEventListener("click", function () { startPimpQuiz(full, pq.label); });
      acts.appendChild(restart);
      var back = h('<button class="btn ghost">Back to sets</button>');
      back.addEventListener("click", renderPimpIntro);
      acts.appendChild(back);
      summary.appendChild(acts);
      if (pq.history.length) {
        var undoDone = h('<div style="text-align:center;margin-top:10px"><button type="button" class="undo-btn mono">&#8617; Undo last answer (Z)</button></div>');
        undoDone.querySelector("button").addEventListener("click", handlePimpUndo);
        summary.appendChild(undoDone);
      }
      root.appendChild(summary);
      return;
    }

    /* ---- one question ---- */
    root.classList.add("pq-theater");
    var item = pq.qs[pq.i];
    var shell = h('<div class="study-shell"></div>');
    shell.appendChild(pqProgressBar(pq.history, total));
    shell.appendChild(h('<div class="mono" style="font-size:12px;color:var(--ink-faint);margin-bottom:12px">Question ' + (pq.i + 1) + ' of ' + total + ' &middot; ' + esc(pq.label) + '</div>'));

    var card = h('<div class="flashcard pq-card"></div>');
    var srcTrack = trackById(item.track);
    var srcTags = '<div class="card-tags">' +
      (srcTrack ? '<span class="pill track" title="' + esc(item.group || "") + '">' + esc(srcTrack.abbr || srcTrack.name) + '</span>' : "") +
      '<span class="pill">' + esc(item.setTitle || "") + '</span>' +
      '</div>';
    card.appendChild(h(srcTags));
    var qEl = document.createElement("div"); qEl.className = "pq-q"; qEl.textContent = item.q;
    card.appendChild(qEl);
    if (pq.revealed) {
      var aEl = document.createElement("div"); aEl.className = "pq-a"; aEl.textContent = item.a;
      card.appendChild(aEl);
    }
    shell.appendChild(card);
    linkGlossaryTerms(card);
    enhanceReferenceTables(card);

    if (!pq.revealed) {
      var rv = h('<div style="text-align:center"><button class="btn reveal-btn">Show answer</button></div>');
      rv.querySelector("button").addEventListener("click", function () {
        pqRevealWithPause(card, function () { pq.revealed = true; renderPimpQuiz(); });
      });
      shell.appendChild(rv);
      if (pq.history.length) shell.appendChild(h('<div class="kbd-hint mono">Z = Undo last answer</div>'));
    } else {
      var ctr = h('<div class="answer-controls pq-controls"></div>');
      var missBtn = h('<button class="rate again">Missed</button>');
      missBtn.addEventListener("click", function () { pimpMarkMissed(item); });
      var gotBtn = h('<button class="rate pq-got">Got it</button>');
      gotBtn.addEventListener("click", function () { pimpMarkGot(item); });
      ctr.appendChild(missBtn); ctr.appendChild(gotBtn);
      shell.appendChild(ctr);
      shell.appendChild(h('<div class="kbd-hint mono">Space = Got it &middot; Z = Undo</div>'));
    }
    /* Z is a keyboard-only shortcut, so phones (and anyone else without a
     * keyboard) need an actual tappable undo control too, same as the
     * regular flashcard session already provides. */
    if (pq.history.length) {
      var pqUndoRow = h('<div style="text-align:center;margin-top:10px"><button type="button" class="undo-btn mono">&#8617; Undo last answer</button></div>');
      pqUndoRow.querySelector("button").addEventListener("click", handlePimpUndo);
      shell.appendChild(pqUndoRow);
    }
    root.appendChild(shell);
  }

  /* Spacebar in the FAQ quiz: reveal the answer, then mark it correct. */
  function handlePimpSpace() {
    if (!pq || pq.i >= pq.qs.length) return false;
    if (!pq.revealed) {
      pqRevealWithPause(document.querySelector("#screen-pimp .pq-card"), function () { pq.revealed = true; renderPimpQuiz(); });
      return true;
    }
    pimpMarkGot(pq.qs[pq.i]);
    return true;
  }

  /* ---------- TOAST (tiny transient confirmation, e.g. "Pearl saved") ---------- */
  var toastTimer = null;
  function showToast(msg, variant) {
    var t = el("appToast");
    if (!t) {
      t = document.createElement("div");
      t.id = "appToast"; t.setAttribute("role", "status"); t.setAttribute("aria-live", "polite");
      document.body.appendChild(t);
    }
    t.textContent = msg;
    t.className = "app-toast" + (variant ? " app-toast-" + variant : "");
    void t.offsetWidth; t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove("show"); }, 2600);
  }

  /* ---------- DOWNLOAD HELPER (client-side export, no server) ---------- */
  function downloadTextFile(filename, content, mime) {
    var blob = new Blob([content], { type: (mime || "text/plain") + ";charset=utf-8" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url; a.download = filename; a.style.display = "none";
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }
  function csvField(v) {
    v = String(v == null ? "" : v);
    return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
  }

  /* ---------- OR POCKET LOG: Saved Pearls + Quick Log (local-only, no PII) ----------
   * Two independent localStorage lists a learner builds up themselves --
   * pearls bookmarked from clinical/procedure content (togglePearl, called
   * from bookmarkButton()) and free-text case notes they type themselves
   * (addLogEntry). Both are per-browser only, exportable as Markdown/CSV,
   * and never sent anywhere -- same "no accounts, no PII" posture as the
   * rest of the app. See CLAUDE.md "Not this project's job". */
  var PEARLS_KEY = "jeffent.pearls";
  var CASELOG_KEY = "jeffent.caselog";
  function loadPearls() { try { return JSON.parse(localStorage.getItem(PEARLS_KEY) || "[]"); } catch (e) { return []; } }
  function savePearls(list) { try { localStorage.setItem(PEARLS_KEY, JSON.stringify(list)); } catch (e) {} }
  function isPearlSaved(id) {
    var list = loadPearls();
    for (var i = 0; i < list.length; i++) { if (list[i].id === id) return true; }
    return false;
  }
  /* Returns the new saved state (true = just saved, false = just removed). */
  function togglePearl(meta) {
    var list = loadPearls();
    var idx = -1;
    for (var i = 0; i < list.length; i++) { if (list[i].id === meta.id) { idx = i; break; } }
    if (idx !== -1) {
      list.splice(idx, 1);
      savePearls(list);
      showToast("Pearl removed");
      renderPocketLogIfOpen();
      return false;
    }
    meta.ts = Date.now();
    list.unshift(meta);
    savePearls(list);
    showToast("Saved to your Pocket Log");
    renderPocketLogIfOpen();
    return true;
  }
  function deletePearl(id) {
    var list = loadPearls().filter(function (p) { return p.id !== id; });
    savePearls(list);
    renderPocketLogIfOpen();
  }
  function loadCaseLog() { try { return JSON.parse(localStorage.getItem(CASELOG_KEY) || "[]"); } catch (e) { return []; } }
  function saveCaseLog(list) { try { localStorage.setItem(CASELOG_KEY, JSON.stringify(list)); } catch (e) {} }
  function addLogEntry(text) {
    text = (text || "").trim();
    if (!text) return;
    var list = loadCaseLog();
    list.unshift({ id: "log-" + Date.now() + "-" + Math.random().toString(36).slice(2, 7), ts: Date.now(), text: text });
    saveCaseLog(list);
    renderPocketLogIfOpen();
  }
  function deleteLogEntry(id) {
    var list = loadCaseLog().filter(function (e) { return e.id !== id; });
    saveCaseLog(list);
    renderPocketLogIfOpen();
  }
  function fmtLogDate(ts) {
    var d = new Date(ts);
    return d.toLocaleDateString(undefined, { month: "short", day: "numeric" }) + " · " + d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  }

  /* A small star/bookmark button, reused next to every pearl / clinical
   * block / anatomy lesson. `meta` is the pearl record it saves: { id
   * (stable + unique), title, snippet (plain text), moduleId, moduleTitle,
   * tab, anchor (for jump-back-to-source) }. */
  function bookmarkButton(meta) {
    var saved = isPearlSaved(meta.id);
    var btn = h(
      '<button type="button" class="pearl-bookmark-btn' + (saved ? " saved" : "") + '" aria-pressed="' + (saved ? "true" : "false") + '" data-tip="' + (saved ? "Saved" : "Save as pearl") + '" aria-label="' + (saved ? "Remove from Pocket Log" : "Save as pearl") + '">' +
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 3h12a1 1 0 0 1 1 1v17l-7-4-7 4V4a1 1 0 0 1 1-1Z"/></svg>' +
      '</button>'
    );
    btn.addEventListener("click", function (e) {
      e.stopPropagation();
      var nowSaved = togglePearl(meta);
      btn.classList.toggle("saved", nowSaved);
      btn.setAttribute("aria-pressed", nowSaved ? "true" : "false");
      btn.setAttribute("aria-label", nowSaved ? "Remove from Pocket Log" : "Save as pearl");
      btn.setAttribute("data-tip", nowSaved ? "Saved" : "Save as pearl");
    });
    return btn;
  }
  /* Bookmarks the pearl/lesson currently open, for the "B" keyboard
   * shortcut -- mirrors whatever bookmarkButton() would have built for the
   * page's primary content, since there's no single focused button to
   * click. Returns true if it found something bookmarkable. */
  function bookmarkCurrentContext() {
    if (state.screen !== "module" || !state.moduleId) return false;
    var mod = window.JEFFENT.get(state.moduleId);
    if (!mod) return false;
    if (state.tab === "anatomy" && state.anatomyTopic) {
      var a = mod.anatomy || {}, topic = state.anatomyTopic;
      var item = topic.kind === "note" ? (a.notes || [])[topic.index] : (a.diagrams || [])[topic.index];
      if (!item) return false;
      var nowSaved = togglePearl({
        id: mod.id + "::anatomy::" + topic.kind + topic.index,
        title: item.title, moduleId: mod.id, moduleTitle: mod.title, tab: "anatomy",
        snippet: stripHtml(item.html || item.note || "").slice(0, 220)
      });
      /* Keep the on-page bookmark button's visual state in sync -- it was
       * built (and its "saved" look decided) before this shortcut ran. */
      var onPageBtn = document.querySelector(".lesson-actions .pearl-bookmark-btn");
      if (onPageBtn) {
        onPageBtn.classList.toggle("saved", nowSaved);
        onPageBtn.setAttribute("aria-pressed", nowSaved ? "true" : "false");
        onPageBtn.setAttribute("data-tip", nowSaved ? "Saved" : "Save as pearl");
      }
      return true;
    }
    return false;
  }

  var pocketLog = { tab: "pearls" };
  function initPocketLog() {
    var tabBtn = el("pocketLogTab");
    if (tabBtn) tabBtn.addEventListener("click", togglePocketLog);

    var aside = document.createElement("aside");
    aside.id = "pocketLogPanel"; aside.className = "pocketlog-panel"; aside.setAttribute("aria-label", "OR Pocket Log");
    aside.innerHTML =
      '<div class="pl-head"><div class="pl-title"><span class="mark" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h12a1 1 0 0 1 1 1v17l-7-4-7 4V4a1 1 0 0 1 1-1Z"/></svg></span>OR Pocket Log</div><button type="button" class="pl-close icon-btn" aria-label="Close">✕</button></div>' +
      '<div class="pl-tabs" role="tablist"><button type="button" class="pl-tabbtn" data-pltab="pearls" role="tab">Saved Pearls</button><button type="button" class="pl-tabbtn" data-pltab="log" role="tab">Quick Log</button></div>' +
      '<div class="pl-body"></div>';
    document.body.appendChild(aside);
    aside.querySelector(".pl-close").addEventListener("click", closePocketLog);
    aside.querySelectorAll(".pl-tabbtn").forEach(function (b) {
      b.addEventListener("click", function () { pocketLog.tab = b.dataset.pltab; renderPocketLog(); });
    });
    /* A browser back/forward navigation can restore this page from bfcache
     * instead of re-running boot() -- that replays the DOM exactly as it
     * was at the moment the tab was frozen, so if the drawer happened to be
     * open then, it comes back open too, "reopening" a drawer the student
     * had already closed before navigating away. */
    window.addEventListener("pageshow", function (e) { if (e.persisted) closePocketLog(); });
  }
  function openPocketLog() {
    document.body.classList.add("pocketlog-open");
    var t = el("pocketLogTab"); if (t) t.setAttribute("aria-expanded", "true");
    renderPocketLog();
  }
  function closePocketLog() {
    document.body.classList.remove("pocketlog-open");
    var t = el("pocketLogTab"); if (t) t.setAttribute("aria-expanded", "false");
  }
  function togglePocketLog() { if (document.body.classList.contains("pocketlog-open")) closePocketLog(); else openPocketLog(); }
  function renderPocketLogIfOpen() { if (document.body.classList.contains("pocketlog-open")) renderPocketLog(); }

  function renderPocketLog() {
    var aside = el("pocketLogPanel");
    if (!aside) return;
    aside.querySelectorAll(".pl-tabbtn").forEach(function (b) {
      var active = b.dataset.pltab === pocketLog.tab;
      b.classList.toggle("active", active);
      b.setAttribute("aria-selected", active ? "true" : "false");
    });
    var body = aside.querySelector(".pl-body");
    body.innerHTML = "";
    if (pocketLog.tab === "pearls") renderPearlsTab(body); else renderQuickLogTab(body);
  }
  function renderPearlsTab(body) {
    var pearls = loadPearls();
    var actions = h('<div class="pl-actions"></div>');
    var exportBtn = h('<button type="button" class="btn ghost small" ' + (pearls.length ? "" : "disabled") + '>Export as Markdown</button>');
    exportBtn.addEventListener("click", function () { exportPearlsMarkdown(pearls); });
    actions.appendChild(exportBtn);
    body.appendChild(actions);
    if (!pearls.length) {
      body.appendChild(h('<p class="empty-note">No pearls saved yet. Click the bookmark icon next to a clinical pearl, procedure block, or anatomy lesson to pin it here.</p>'));
      return;
    }
    pearls.forEach(function (p) {
      var row = h(
        '<div class="pl-pearl">' +
          '<div class="pl-pearl-head"><span class="pl-pearl-mod mono">' + esc(p.moduleTitle || "") + '</span><button type="button" class="pl-pearl-del icon-btn" aria-label="Remove pearl">✕</button></div>' +
          '<div class="pl-pearl-title">' + esc(p.title || "") + '</div>' +
          (p.snippet ? '<div class="pl-pearl-snippet">' + esc(p.snippet) + '</div>' : '') +
        '</div>'
      );
      row.querySelector(".pl-pearl-del").addEventListener("click", function () { deletePearl(p.id); });
      row.addEventListener("click", function (e) {
        if (e.target.closest(".pl-pearl-del")) return;
        if (!p.moduleId) return;
        closePocketLog();
        goModuleTab(p.moduleId, p.tab || "clinical");
      });
      body.appendChild(row);
    });
  }
  function exportPearlsMarkdown(pearls) {
    var lines = ["# Saved Pearls (JeffENT Companion)", ""];
    pearls.forEach(function (p) {
      lines.push("## " + (p.title || "Untitled"));
      lines.push("_" + (p.moduleTitle || "") + "_");
      lines.push("");
      if (p.snippet) { lines.push(p.snippet); lines.push(""); }
    });
    downloadTextFile("pocket-log-pearls.md", lines.join("\n"), "text/markdown");
  }
  function renderQuickLogTab(body) {
    var entries = loadCaseLog();
    var form = h(
      '<div class="pl-logform">' +
        '<textarea class="pl-log-input" rows="3" placeholder="e.g. Neck dissection with Dr. X, level II-IV, spinal accessory nerve preserved" aria-label="New case log entry"></textarea>' +
        '<button type="button" class="btn small">Add entry</button>' +
      '</div>'
    );
    var input = form.querySelector(".pl-log-input");
    form.querySelector("button").addEventListener("click", function () { addLogEntry(input.value); input.value = ""; });
    input.addEventListener("keydown", function (e) { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { addLogEntry(input.value); input.value = ""; } });
    body.appendChild(form);
    var actions = h('<div class="pl-actions"></div>');
    var mdBtn = h('<button type="button" class="btn ghost small" ' + (entries.length ? "" : "disabled") + '>Export .md</button>');
    var csvBtn = h('<button type="button" class="btn ghost small" ' + (entries.length ? "" : "disabled") + '>Export .csv</button>');
    mdBtn.addEventListener("click", function () { exportLogMarkdown(entries); });
    csvBtn.addEventListener("click", function () { exportLogCsv(entries); });
    actions.appendChild(mdBtn); actions.appendChild(csvBtn);
    body.appendChild(actions);
    if (!entries.length) {
      body.appendChild(h('<p class="empty-note">Nothing logged yet. Jot down a case you saw today.</p>'));
      return;
    }
    entries.forEach(function (e) {
      var row = h(
        '<div class="pl-logentry">' +
          '<div class="pl-logentry-head"><span class="pl-logentry-date mono">' + esc(fmtLogDate(e.ts)) + '</span><button type="button" class="pl-logentry-del icon-btn" aria-label="Delete entry">✕</button></div>' +
          '<div class="pl-logentry-text"></div>' +
        '</div>'
      );
      row.querySelector(".pl-logentry-text").textContent = e.text;
      row.querySelector(".pl-logentry-del").addEventListener("click", function () { deleteLogEntry(e.id); });
      body.appendChild(row);
    });
  }
  function exportLogMarkdown(entries) {
    var lines = ["# Quick Log (JeffENT Companion)", ""];
    entries.forEach(function (e) { lines.push("- **" + fmtLogDate(e.ts) + "**: " + e.text); });
    downloadTextFile("pocket-log-cases.md", lines.join("\n"), "text/markdown");
  }
  function exportLogCsv(entries) {
    var lines = ["date,entry"];
    entries.forEach(function (e) { lines.push(csvField(fmtLogDate(e.ts)) + "," + csvField(e.text)); });
    downloadTextFile("pocket-log-cases.csv", lines.join("\n"), "text/csv");
  }

  /* ---------- AUDIO BRIEF (Web Speech API) ----------
   * A floating mini-player that reads a lesson/procedure/clinical block
   * aloud. speechSynthesis has no seek/currentTime, so "±15s" is
   * approximated by skipping whole sentences (roughly 2 sentences at a
   * natural reading pace) rather than a literal time seek. */
  var audioBrief = { sentences: [], idx: 0, rate: 1, playing: false, label: "", activeBtn: null };
  function splitIntoSentences(text) {
    var cleaned = String(text || "").replace(/\s+/g, " ").trim();
    if (!cleaned) return [];
    var matches = cleaned.match(/[^.!?]+[.!?]+(?:\s+|$)/g);
    return matches ? matches.map(function (s) { return s.trim(); }).filter(function (s) { return s; }) : [cleaned];
  }
  function ensureBriefPlayer() {
    var bar = el("audioBriefBar");
    if (bar) return bar;
    bar = document.createElement("div");
    bar.id = "audioBriefBar"; bar.className = "audio-brief-bar"; bar.hidden = true; bar.setAttribute("role", "region"); bar.setAttribute("aria-label", "Audio brief player");
    bar.innerHTML =
      '<button type="button" class="ab-btn ab-skip" data-dir="-1" aria-label="Back 15 seconds">' +
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 17 6 12l5-5"/><path d="M18 17l-5-5 5-5"/></svg></button>' +
      '<button type="button" class="ab-btn ab-playpause" aria-label="Play"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7Z"/></svg></button>' +
      '<button type="button" class="ab-btn ab-skip" data-dir="1" aria-label="Forward 15 seconds">' +
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m13 17 5-5-5-5"/><path d="M6 17l5-5-5-5"/></svg></button>' +
      '<div class="ab-info"><div class="ab-label mono"></div><div class="ab-progress"><i></i></div></div>' +
      '<button type="button" class="ab-btn ab-rate mono" aria-label="Playback speed">1x</button>' +
      '<button type="button" class="ab-btn ab-close" aria-label="Stop listening">✕</button>';
    document.body.appendChild(bar);
    bar.querySelector(".ab-playpause").addEventListener("click", toggleBriefPlayback);
    bar.querySelectorAll(".ab-skip").forEach(function (b) {
      b.addEventListener("click", function () { skipBrief(parseInt(b.getAttribute("data-dir"), 10) * 2); });
    });
    bar.querySelector(".ab-rate").addEventListener("click", cycleBriefRate);
    bar.querySelector(".ab-close").addEventListener("click", stopBrief);
    return bar;
  }
  function renderBriefPlayer() {
    var bar = ensureBriefPlayer();
    bar.hidden = audioBrief.sentences.length === 0;
    bar.querySelector(".ab-label").textContent = audioBrief.label;
    bar.querySelector(".ab-rate").textContent = audioBrief.rate === 1 ? "1x" : audioBrief.rate + "x";
    var pct = audioBrief.sentences.length ? Math.round((audioBrief.idx / audioBrief.sentences.length) * 100) : 0;
    bar.querySelector(".ab-progress i").style.width = pct + "%";
    var pp = bar.querySelector(".ab-playpause");
    pp.setAttribute("aria-label", audioBrief.playing ? "Pause" : "Play");
    pp.innerHTML = audioBrief.playing
      ? '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14"/><rect x="14" y="5" width="4" height="14"/></svg>'
      : '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7Z"/></svg>';
  }
  function playBriefFrom(idx) {
    if (!window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    if (idx < 0) idx = 0;
    if (idx >= audioBrief.sentences.length) { stopBrief(); return; }
    audioBrief.idx = idx;
    var u = new SpeechSynthesisUtterance(audioBrief.sentences[idx]);
    u.rate = audioBrief.rate;
    u.onend = function () { if (audioBrief.playing) playBriefFrom(audioBrief.idx + 1); };
    window.speechSynthesis.speak(u);
    audioBrief.playing = true;
    renderBriefPlayer();
  }
  function startBrief(text, label, triggerBtn) {
    if (!window.speechSynthesis) { showToast("Read-aloud isn't supported in this browser"); return; }
    var sentences = splitIntoSentences(text);
    if (!sentences.length) return;
    if (audioBrief.activeBtn && audioBrief.activeBtn !== triggerBtn) audioBrief.activeBtn.classList.remove("playing");
    audioBrief.sentences = sentences;
    audioBrief.label = label;
    audioBrief.rate = audioBrief.rate || 1;
    audioBrief.activeBtn = triggerBtn || null;
    if (triggerBtn) triggerBtn.classList.add("playing");
    playBriefFrom(0);
  }
  function toggleBriefPlayback() {
    if (!audioBrief.sentences.length || !window.speechSynthesis) return;
    if (audioBrief.playing) { window.speechSynthesis.pause(); audioBrief.playing = false; renderBriefPlayer(); }
    else if (window.speechSynthesis.paused) { window.speechSynthesis.resume(); audioBrief.playing = true; renderBriefPlayer(); }
    else { playBriefFrom(audioBrief.idx); }
  }
  function skipBrief(deltaSentences) {
    if (!audioBrief.sentences.length) return;
    playBriefFrom(audioBrief.idx + deltaSentences);
  }
  function cycleBriefRate() {
    var rates = [1, 1.25, 1.5];
    var i = rates.indexOf(audioBrief.rate);
    audioBrief.rate = rates[(i + 1) % rates.length];
    if (audioBrief.playing) playBriefFrom(audioBrief.idx); else renderBriefPlayer();
  }
  function stopBrief() {
    if (window.speechSynthesis) window.speechSynthesis.cancel();
    if (audioBrief.activeBtn) audioBrief.activeBtn.classList.remove("playing");
    audioBrief = { sentences: [], idx: 0, rate: audioBrief.rate, playing: false, label: "", activeBtn: null };
    renderBriefPlayer();
  }
  /* Generic "Listen" icon button for anatomy lessons / clinical blocks.
   * getTextFn is called lazily (only once clicked) so building the button
   * never has to strip HTML up front for content that's never played. */
  function audioBriefButton(getTextFn, label) {
    var btn = h(
      '<button type="button" class="audio-brief-btn" aria-label="Listen to ' + esc(label) + '" data-tip="Listen">' +
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H2v6h4l5 4V5Z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/></svg>' +
      '</button>'
    );
    btn.addEventListener("click", function (e) {
      e.stopPropagation();
      if (audioBrief.activeBtn === btn) { stopBrief(); return; }
      startBrief(getTextFn(), label, btn);
    });
    return btn;
  }

  /* ---------- KEYBOARD SHORTCUTS CHEATSHEET (the "?" modal) ---------- */
  var SHORTCUT_GROUPS = [
    { title: "Flashcards & quizzes", items: [["Space", "Flip / reveal"], ["1 · 2 · 3", "Rate Again · Good · Easy"], ["Z", "Undo last rating"]] },
    { title: "Reading a lesson", items: [["[ or J", "Previous lesson"], ["] or K", "Next lesson"], ["B", "Save/remove this lesson as a pearl"]] },
    { title: "Anywhere", items: [["Ctrl/⌘ K", "Search"], ["Ctrl/⌘ ⇧ F", "Toggle flashcards"], ["?", "Show this cheatsheet"], ["Esc", "Close the open panel"]] }
  ];
  function initShortcutsModal() {
    var box = h('<div class="shortcuts-modal" hidden role="dialog" aria-modal="true" aria-label="Keyboard shortcuts"></div>');
    var groupsHtml = SHORTCUT_GROUPS.map(function (g) {
      return '<div class="sk-group"><h4>' + esc(g.title) + '</h4><dl>' +
        g.items.map(function (it) { return '<div class="sk-row"><dt><kbd>' + esc(it[0]) + '</kbd></dt><dd>' + esc(it[1]) + '</dd></div>'; }).join("") +
        '</dl></div>';
    }).join("");
    box.innerHTML =
      '<div class="sk-panel"><div class="sk-head"><h3>Keyboard shortcuts</h3><button type="button" class="sk-close icon-btn" aria-label="Close">✕</button></div>' +
      '<div class="sk-body">' + groupsHtml + '</div></div>';
    document.body.appendChild(box);
    box.querySelector(".sk-close").addEventListener("click", closeShortcutsModal);
    box.addEventListener("click", function (e) { if (e.target === box) closeShortcutsModal(); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeShortcutsModal(); });
    var t = el("shortcutsToggle"); if (t) t.addEventListener("click", toggleShortcutsModal);
  }
  function openShortcutsModal() { var box = el2q(".shortcuts-modal"); if (box) box.hidden = false; }
  function closeShortcutsModal() { var box = el2q(".shortcuts-modal"); if (box) box.hidden = true; }
  function toggleShortcutsModal() { var box = el2q(".shortcuts-modal"); if (box) { if (box.hidden) openShortcutsModal(); else closeShortcutsModal(); } }
  function el2q(sel) { return document.querySelector(sel); }

  /* ---------- first-run tour ----------
   * A short spotlight walkthrough shown once, the very first time the app
   * is opened in a browser, pointing at the handful of features that are
   * easy to miss otherwise (search, the two study panels, the streak).
   * Marked seen as soon as it starts, not only on completion, so a reload
   * mid-tour doesn't repeat it on every visit. */
  var TOUR_STEPS = [
    { sels: ["#searchInput", "#mobileSearchToggle"], title: "Search everything",
      body: 'Find any topic, card, or reference tool. Try typing something like "quick prep thyroidectomy" to jump straight into 2-Minute Procedure Prep.' },
    { sels: ["#flashToggle"], title: "Flashcards, anywhere",
      body: "Study due cards from a side panel without ever leaving the page you're on." },
    { sels: ["#pimpToggle"], title: "Procedure questions",
      body: "Commonly asked questions from rounds and procedures, with an automatic most-missed list. Press Z any time to undo your last answer." },
    { sels: [".bento-streak-chip"], title: "Your streak",
      body: "Counts consecutive days you've studied. Hover or tap it any time to see a day-by-day activity heatmap." }
  ];
  function pickVisibleTarget(sels) {
    for (var i = 0; i < sels.length; i++) {
      var node = document.querySelector(sels[i]);
      if (node) {
        var r = node.getBoundingClientRect();
        if (r.width > 0 && r.height > 0) return node;
      }
    }
    return null;
  }
  function initFirstRunTour() {
    var seen;
    try { seen = localStorage.getItem("jeffent.tourSeen"); } catch (e) { seen = "1"; }
    if (seen) return;
    try { localStorage.setItem("jeffent.tourSeen", "1"); } catch (e) {}

    var i = 0;
    var overlay = h('<div class="tour-overlay" role="dialog" aria-modal="true" aria-label="Quick tour"></div>');
    var ring = h('<div class="tour-ring"></div>');
    var card = h('<div class="tour-card"></div>');
    overlay.appendChild(ring); overlay.appendChild(card);

    function render() {
      var step = TOUR_STEPS[i];
      var target = pickVisibleTarget(step.sels);
      if (!target) { advance(); return; }
      var r = target.getBoundingClientRect();
      var pad = 8;
      ring.style.top = (r.top - pad) + "px";
      ring.style.left = (r.left - pad) + "px";
      ring.style.width = (r.width + pad * 2) + "px";
      ring.style.height = (r.height + pad * 2) + "px";
      card.innerHTML =
        '<div class="tour-step mono">Step ' + (i + 1) + ' of ' + TOUR_STEPS.length + '</div>' +
        '<div class="tour-title">' + esc(step.title) + '</div>' +
        '<div class="tour-body">' + esc(step.body) + '</div>' +
        '<div class="tour-actions">' +
          '<button type="button" class="btn ghost tour-skip">Skip tour</button>' +
          '<button type="button" class="btn tour-next">' + (i === TOUR_STEPS.length - 1 ? "Done" : "Next") + '</button>' +
        '</div>';
      var cardW = Math.min(300, window.innerWidth - 24);
      var cardTop = r.bottom + pad * 2;
      if (cardTop + 170 > window.innerHeight) cardTop = Math.max(12, r.top - pad * 2 - 170);
      card.style.top = cardTop + "px";
      card.style.left = Math.min(Math.max(12, r.left), window.innerWidth - cardW - 12) + "px";
      card.querySelector(".tour-skip").addEventListener("click", end);
      card.querySelector(".tour-next").addEventListener("click", advance);
    }
    function advance() {
      i++;
      if (i >= TOUR_STEPS.length) { end(); return; }
      render();
    }
    function end() {
      overlay.remove();
      document.removeEventListener("keydown", onKey);
    }
    function onKey(e) { if (e.key === "Escape") end(); }
    document.addEventListener("keydown", onKey);
    document.body.appendChild(overlay);
    render();
  }

  /* Moves to the previous/next anatomy lesson from the currently open note
   * or diagram (wrapping at the ends) -- shared by the "[ ] / J K" shortcut
   * and could back a future prev/next button too. */
  function stepAnatomyLesson(delta) {
    if (state.screen !== "module" || state.tab !== "anatomy" || !state.anatomyTopic || !state.moduleId) return false;
    var mod = window.JEFFENT.get(state.moduleId);
    if (!mod) return false;
    var a = mod.anatomy || {};
    var list = combinedAnatomyList(a.notes || [], a.diagrams || []);
    if (list.length < 2) return false;
    var pos = anatomyListPos(list, state.anatomyTopic);
    if (pos === -1) return false;
    var next = list[(pos + delta + list.length) % list.length];
    state.anatomyTopic = { kind: next.kind, index: next.index };
    var pane = document.querySelector('.tabpane[data-pane="anatomy"]');
    if (pane) { renderAnatomyPane(pane, mod); window.scrollTo(0, 0); }
    return true;
  }

  /* ---------- SPLIT-PANE ANATOMY WORKSPACE (opt-in toggle) ----------
   * Anchors a lesson's first figure in a sticky left rail while the prose
   * scrolls on the right, so a visual landmark stays in view while reading.
   * Real DOM nodes are moved (not cloned), so any listeners already bound
   * to the figure (e.g. the lightbox's zoomable <img>) keep working; the
   * original innerHTML is cached on the element so turning split view back
   * off is a plain, lossless restore. */
  var SPLIT_VIEW_KEY = "jeffent.splitView";
  function loadSplitViewPref() { try { return localStorage.getItem(SPLIT_VIEW_KEY) === "1"; } catch (e) { return false; } }
  function saveSplitViewPref(on) { try { localStorage.setItem(SPLIT_VIEW_KEY, on ? "1" : "0"); } catch (e) {} }
  function applySplitView(bodyEl, on) {
    if (!bodyEl) return;
    var isSplit = bodyEl.classList.contains("split-mode");
    if (on === isSplit) return;
    if (!on) {
      if (bodyEl._splitOriginalHtml != null) bodyEl.innerHTML = bodyEl._splitOriginalHtml;
      bodyEl._splitOriginalHtml = null;
      bodyEl.classList.remove("split-mode");
      return;
    }
    var fig = bodyEl.querySelector(".note-fig");
    if (!fig) return;
    bodyEl._splitOriginalHtml = bodyEl.innerHTML;
    var rest = document.createDocumentFragment();
    Array.prototype.slice.call(bodyEl.childNodes).forEach(function (n) { if (n !== fig) rest.appendChild(n); });
    bodyEl.innerHTML = "";
    var wrap = h('<div class="split-pane-wrap"><div class="split-pane-figure"></div><div class="split-pane-text"></div></div>');
    wrap.querySelector(".split-pane-figure").appendChild(fig);
    wrap.querySelector(".split-pane-text").appendChild(rest);
    bodyEl.appendChild(wrap);
    bodyEl.classList.add("split-mode");
  }

  /* ---------- FLASHCARDS SIDE PANEL (self-contained, independent of state.session) ----------
   * The panel now carries a SCOPE (All modules, or one subspecialty track) and a
   * MODE (Due today / All cards), both chosen from controls at the top of the
   * panel and remembered per-browser in localStorage. Everything else (SRS
   * scheduling, per-card _owner routing) is unchanged. */
  var fp = { cards: [], i: 0, revealed: false, ctx: "", mode: "due", scope: "all" };
  function initFlashPanel() {
    var aside = document.createElement("aside");
    aside.id = "flashpanel"; aside.className = "flashpanel"; aside.setAttribute("aria-label", "Flashcards");
    aside.innerHTML =
      '<div class="fp-resize" data-tip="Drag to resize"></div>' +
      '<div class="fp-head">' +
        '<button type="button" class="fp-back icon-btn" data-tip="Back" aria-label="Back">' +
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6"></path></svg>' +
        '</button>' +
        '<div class="fp-title"><span class="mark" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="5" width="13" height="16" rx="2"></rect><path d="M8 2.5v4M13 2.5v4"></path><path d="M7 20.5h9a2 2 0 0 0 2-2V9"></path></svg></span>Flashcards</div>' +
        /* Anki-style mobile top bar: full-screen study mode replaces the site
         * topbar entirely, so this is the only way back to Home while it's open. */
        '<div class="fp-brandhome" role="button" tabindex="0" aria-label="Go to home">' +
          '<span class="mark" aria-hidden="true"><svg viewBox="0 0 32 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a6 6 0 0 0-6 6c0 2 1 3 1 5a3 3 0 0 0 3 3"></path><path d="M12 3a6 6 0 0 1 6 6c0 3-2 4-2 7a3 3 0 0 1-3 3 3 3 0 0 1-3-3v-1"></path><path d="M19.5 8.5a5 5 0 0 1 0 7"></path><path d="M22.5 6.5a8.5 8.5 0 0 1 0 11"></path></svg></span>' +
          '<span class="fp-brandhome-name">ENT Companion</span>' +
        '</div>' +
        '<button type="button" class="fp-full icon-btn" data-tip="Full screen (Esc to exit)" aria-label="Open flashcards full screen" aria-pressed="false"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"></path></svg></button>' +
        '<button type="button" class="fp-close icon-btn" data-tip="Close" aria-label="Close flashcards">✕</button>' +
      '</div>' +
      '<div class="fp-body"></div>';
    document.body.appendChild(aside);
    aside.querySelector(".fp-close").addEventListener("click", closeFlash);
    aside.querySelector(".fp-full").addEventListener("click", function () { setFlashFull(!document.body.classList.contains("flash-full")); });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && document.body.classList.contains("flash-full")) { e.preventDefault(); setFlashFull(false); }
    });
    aside.querySelector(".fp-back").addEventListener("click", closeFlash);
    var brandhome = aside.querySelector(".fp-brandhome");
    brandhome.addEventListener("click", function () { closeFlash(); goHome(); });
    brandhome.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); closeFlash(); goHome(); }
    });
    var t = el("flashToggle"); if (t) t.addEventListener("click", toggleFlash);
    var rez = aside.querySelector(".fp-resize"), dragging = false;
    function applyWidth(w) { aside.style.width = w + "px"; document.documentElement.style.setProperty("--flashpanel-w", w + "px"); }
    function clampWidth(w) { return Math.max(320, Math.min(w, Math.floor(window.innerWidth * 0.4))); }
    rez.addEventListener("mousedown", function (e) { e.preventDefault(); dragging = true; document.body.style.userSelect = "none"; document.body.classList.add("panel-dragging"); });
    window.addEventListener("mousemove", function (e) { if (!dragging) return; var w = clampWidth(window.innerWidth - e.clientX); applyWidth(w); try { localStorage.setItem("fpWidth", String(w)); } catch (_) {} });
    window.addEventListener("mouseup", function () { if (dragging) { dragging = false; document.body.style.userSelect = ""; document.body.classList.remove("panel-dragging"); } });
    try { var sw = parseInt(localStorage.getItem("fpWidth"), 10); if (sw) applyWidth(clampWidth(sw)); } catch (_) {}
  }
  /* Build the flashcard queue for a given scope ("all" or a track id) and mode
   * ("due" | "all"), tagging each card with its owning module so SRS.rate writes
   * to the right localStorage bucket even in an aggregated queue. */
  function buildFlashQueue(scope, mode) {
    var cards = [];
    window.JEFFENT.modules.forEach(function (m) {
      if (scope !== "all" && m.track !== scope) return;
      var list = (mode === "all") ? (m.cards || []).slice() : window.SRS.dueCards(m.id, m.cards || []);
      list.forEach(function (c) { if (!c._owner) c._owner = m.id; cards.push(c); });
    });
    var ctx;
    if (scope === "all") { ctx = "All modules"; }
    else { var t = trackById(scope); ctx = t ? t.name : scope; }
    return { cards: cards, ctx: ctx };
  }
  function setFlashQueue(scope, mode) {
    if (mode !== "all" && mode !== "due") mode = "due";
    if (scope !== "all" && !modulesFor(scope).length) scope = "all";
    var q = buildFlashQueue(scope, mode);
    fp = { cards: q.cards, i: 0, revealed: false, ctx: q.ctx, mode: mode, scope: scope, history: [] };
    try { localStorage.setItem("jeffent.fpScope", scope); localStorage.setItem("jeffent.fpMode", mode); } catch (_) {}
  }
  function openFlash() {
    closePimpPanel();
    var scope = "", mode = "";
    try { scope = localStorage.getItem("jeffent.fpScope") || ""; mode = localStorage.getItem("jeffent.fpMode") || ""; } catch (_) {}
    /* First open with no saved scope: default to the subspecialty you're viewing
     * (if any), otherwise all modules. */
    if (!scope) {
      if (state.screen === "module" && state.moduleId) {
        var m = window.JEFFENT.get(state.moduleId); scope = m ? m.track : "all";
      } else { scope = "all"; }
    }
    setFlashQueue(scope, mode || "due");
    document.body.classList.add("flash-open");
    var t = el("flashToggle"); if (t) t.setAttribute("aria-expanded", "true");
    renderFlash();
  }
  function setFlashFull(on) {
    document.body.classList.toggle("flash-full", !!on);
    var b = document.querySelector("#flashpanel .fp-full");
    if (b) { b.setAttribute("aria-pressed", on ? "true" : "false"); b.setAttribute("aria-label", on ? "Exit full screen" : "Open flashcards full screen"); b.setAttribute("data-tip", on ? "Exit full screen (Esc)" : "Full screen (Esc to exit)"); }
  }
  function closeFlash() { setFlashFull(false); document.body.classList.remove("flash-open"); var t = el("flashToggle"); if (t) t.setAttribute("aria-expanded", "false"); }
  function toggleFlash() { if (document.body.classList.contains("flash-open")) closeFlash(); else openFlash(); }

  /* The scope dropdown + Due/All toggle. Always rendered at the top of the panel
   * so the learner can re-scope at any point without leaving. */
  function buildFlashControls() {
    var wrap = h('<div class="fp-controlbar"></div>');
    var scopeOptions = [{ value: "all", label: "All modules" }];
    TRACKS.forEach(function (t) {
      if (!modulesFor(t.id).length) return;
      scopeOptions.push({ value: t.id, label: t.name });
    });
    var sel = buildCustomSelect({
      value: fp.scope || "all",
      options: scopeOptions,
      className: "fp-scope",
      ariaLabel: "Flashcard scope",
      onChange: function (v) { setFlashQueue(v, fp.mode); renderFlash(); }
    });
    wrap.appendChild(sel);
    var seg = h('<div class="fp-mode" role="group" aria-label="Card set"></div>');
    [["due", "Due"], ["all", "All"]].forEach(function (pair) {
      var b = document.createElement("button");
      b.type = "button"; b.className = "fp-mode-btn" + (fp.mode === pair[0] ? " active" : "");
      b.textContent = pair[1]; b.setAttribute("aria-pressed", fp.mode === pair[0] ? "true" : "false");
      b.addEventListener("click", function () { if (fp.mode !== pair[0]) { setFlashQueue(fp.scope, pair[0]); renderFlash(); } });
      seg.appendChild(b);
    });
    wrap.appendChild(seg);
    return wrap;
  }
  function renderFlash() {
    var body = document.querySelector("#flashpanel .fp-body"); if (!body) return;
    body.innerHTML = "";
    body.appendChild(buildFlashControls());
    var stage = h('<div class="fp-stage"></div>');
    body.appendChild(stage);
    renderFlashStage(stage);
  }
  function renderFlashStage(stage) {
    stage.appendChild(h('<div class="fp-ctx mono">' + esc(fp.ctx || "Flashcards") + ' · ' + (fp.mode === "all" ? "all cards" : "due today") + '</div>'));
    if (!fp.cards.length) {
      stage.appendChild(h('<p class="empty-note">' + (fp.mode === "due" ? "Nothing due right now in this scope." : "No cards in this scope yet.") + '</p>'));
      if (fp.mode === "due") {
        var b = h('<button class="btn ghost" style="width:100%">Review all cards in this scope</button>');
        b.addEventListener("click", function () { setFlashQueue(fp.scope, "all"); renderFlash(); });
        stage.appendChild(b);
      }
      return;
    }
    if (fp.i >= fp.cards.length) {
      stage.appendChild(h('<div class="fp-done"><div class="big">✓ Done</div><p class="sub" style="margin-top:8px">Scheduling saved to this browser.</p></div>'));
      var again = h('<button class="btn ghost" style="width:100%">Restart</button>');
      again.addEventListener("click", function () { setFlashQueue(fp.scope, fp.mode); renderFlash(); });
      stage.appendChild(again);
      if (fp.history && fp.history.length) {
        var undoDone = h('<button type="button" class="undo-btn mono" style="width:100%;margin-top:8px">&#8617; Undo last card (Z)</button>');
        undoDone.addEventListener("click", function () { undoFlashCard(); renderFlash(); });
        stage.appendChild(undoDone);
      }
      return;
    }
    var card = fp.cards[fp.i];
    var cardOwnerModId = cardOwnerId(card, card._owner);
    var fpNote = cardNote(cardOwnerModId, card);
    stage.appendChild(h('<div class="fp-prog"><i style="width:' + Math.round(fp.i / fp.cards.length * 100) + '%"></i></div>'));
    stage.appendChild(h('<div class="fp-count mono">Card ' + (fp.i + 1) + ' of ' + fp.cards.length + '</div>'));
    var _fpMod = card._owner ? window.JEFFENT.get(card._owner) : null;
    var _fpTrk = (_fpMod && _fpMod.track) ? trackById(_fpMod.track) : null;
    var fc = h('<div class="flashcard fp-card"' + (_fpTrk && _fpTrk.color ? ' style="--track-color:' + _fpTrk.color + '"' : '') + '></div>');
    var _faces = cardFaces(cardOwnerModId, card, fp.revealed);
    fc.appendChild(h('<div class="card-front">' + _faces.front + '</div>'));
    var back = h('<div class="card-back' + (fp.revealed ? '' : ' hidden') + '">' + _faces.back + '</div>');
    if (_faces.hasBack) fc.appendChild(back);
    if (fpNote) fc.appendChild(h('<div class="card-note"><strong>Your note:</strong> ' + esc(fpNote) + '</div>'));
    stage.appendChild(fc);
    linkGlossaryTerms(fc);
    enhanceReferenceTables(fc);
    if (!fp.revealed) {
      var rv = h('<button class="btn reveal-btn" style="width:100%">Show answer</button>');
      rv.addEventListener("click", function () {
        flipCardThen(stage, function () { fp.revealed = true; renderFlash(); });
      });
      stage.appendChild(rv);
    } else {
      var fpHints = rateHintLabels();
      var ctr = h(
        '<div class="answer-controls fp-controls">' +
          '<button class="rate again" data-r="again">Again<small>' + esc(fpHints.again) + '</small></button>' +
          '<button class="rate good" data-r="good">Good<small>' + esc(fpHints.good) + '</small></button>' +
          '<button class="rate easy" data-r="easy">Easy<small>' + esc(fpHints.easy) + '</small></button>' +
        '</div>'
      );
      ctr.querySelectorAll(".rate").forEach(function (btn) {
        btn.addEventListener("click", function () {
          rateFlashCard(btn.dataset.r);
          renderFlash();
        });
      });
      stage.appendChild(ctr);
      stage.appendChild(h('<div class="kbd-hint mono">Space = Easy &middot; 1/2/3 = Again/Good/Easy &middot; Z = Undo</div>'));
      initCardSwipe(fc, function (rating) { rateFlashCard(rating); renderFlash(); });
      if (fp.history && fp.history.length) {
        var undoRow = h('<button type="button" class="undo-btn mono" style="width:100%;margin-top:8px">&#8617; Undo last card (Z)</button>');
        undoRow.addEventListener("click", function () { undoFlashCard(); renderFlash(); });
        stage.appendChild(undoRow);
      }
    }
  }

  /* Rate/undo helpers for the floating flashcard panel, mirroring
   * rateSessionCard/undoSessionCard for the main study screen. */
  function rateFlashCard(rating) {
    var card = fp.cards[fp.i];
    var moduleId = card._owner || state.moduleId;
    var snapshot = window.SRS.snapshotBefore(moduleId, card.id);
    window.SRS.rate(moduleId, card.id, rating);
    (fp.history = fp.history || []).push({ moduleId: moduleId, cardId: card.id, snapshot: snapshot });
    requeueIfAgain(fp.cards, card, rating);
    fp.i++; fp.revealed = false;
  }
  function undoFlashCard() {
    var last = fp.history && fp.history.pop();
    if (!last) return false;
    window.SRS.undoRate(last.moduleId, last.cardId, last.snapshot);
    fp.i = Math.max(0, fp.i - 1);
    fp.revealed = false;
    return true;
  }

  /* Spacebar in the flashcard panel: reveal, then rate Easy (the rightmost
   * option), matching the main study screen. */
  function handleFlashSpace() {
    if (!fp.cards.length || fp.i >= fp.cards.length) return false;
    if (!fp.revealed) {
      flipCardThen(document.querySelector("#flashpanel .fp-body"), function () { fp.revealed = true; renderFlash(); });
      return true;
    }
    rateFlashCard("easy");
    renderFlash();
    return true;
  }

  /* 1/2/3 shortcuts in the flashcard panel: rate Again/Good/Easy directly
   * once the answer is revealed (Anki-style), and Z to undo the last rating. */
  function handleFlashNumberKey(n) {
    if (!fp.cards.length || fp.i >= fp.cards.length || !fp.revealed) return false;
    var rating = n === "1" ? "again" : n === "2" ? "good" : "easy";
    rateFlashCard(rating);
    renderFlash();
    return true;
  }
  function handleFlashUndo() {
    if (!undoFlashCard()) return false;
    renderFlash();
    return true;
  }

  /* ---------- FAQ (PIMP QUESTIONS) SIDE PANEL ----------
   * Same shell/behavior as the flashcards panel above (self-contained,
   * independent of state.session), but for the oral-recall question bank.
   * Its own session var `ppq` is separate from `pq` (the full-page "Frequently
   * Asked Questions" screen reached via the sidebar), so opening the panel
   * never disturbs a quiz already in progress on that screen, and vice versa.
   * Only one right-hand panel may be open at a time -- open{Flash,PimpPanel}
   * each close the other before opening themselves. */
  var ppq = null;
  function initPimpPanel() {
    var aside = document.createElement("aside");
    aside.id = "pimppanel"; aside.className = "pimppanel"; aside.setAttribute("aria-label", "Procedure questions");
    aside.innerHTML = '<div class="pp-resize" data-tip="Drag to resize"></div><div class="pp-head"><div class="pp-title"><span class="mark" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"></circle><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.9.4-1.5 1-1.5 2"></path><path d="M12 16.2v.01"></path></svg></span>Procedure questions</div><button type="button" class="pp-close icon-btn" data-tip="Close" aria-label="Close frequently asked questions">✕</button></div><div class="pp-body"></div>';
    document.body.appendChild(aside);
    aside.querySelector(".pp-close").addEventListener("click", closePimpPanel);
    var t = el("pimpToggle"); if (t) t.addEventListener("click", togglePimpPanel);
    var rez = aside.querySelector(".pp-resize"), dragging = false;
    function applyWidth(w) { aside.style.width = w + "px"; document.documentElement.style.setProperty("--pimppanel-w", w + "px"); }
    function clampWidth(w) { return Math.max(320, Math.min(w, Math.floor(window.innerWidth * 0.4))); }
    rez.addEventListener("mousedown", function (e) { e.preventDefault(); dragging = true; document.body.style.userSelect = "none"; document.body.classList.add("panel-dragging"); });
    window.addEventListener("mousemove", function (e) { if (!dragging) return; var w = clampWidth(window.innerWidth - e.clientX); applyWidth(w); try { localStorage.setItem("ppWidth", String(w)); } catch (_) {} });
    window.addEventListener("mouseup", function () { if (dragging) { dragging = false; document.body.style.userSelect = ""; document.body.classList.remove("panel-dragging"); } });
    try { var sw = parseInt(localStorage.getItem("ppWidth"), 10); if (sw) applyWidth(clampWidth(sw)); } catch (_) {}
  }
  function openPimpPanel() {
    closeFlash();
    ppq = null;
    document.body.classList.add("pimp-open");
    var t = el("pimpToggle"); if (t) t.setAttribute("aria-expanded", "true");
    renderPimpPanel();
  }
  function closePimpPanel() { document.body.classList.remove("pimp-open"); var t = el("pimpToggle"); if (t) t.setAttribute("aria-expanded", "false"); }
  function togglePimpPanel() { if (document.body.classList.contains("pimp-open")) closePimpPanel(); else openPimpPanel(); }

  function renderPimpPanel() {
    var body = document.querySelector("#pimppanel .pp-body"); if (!body) return;
    body.innerHTML = "";
    if (ppq) renderPimpPanelQuiz(body); else renderPimpPanelIntro(body);
  }

  function renderPimpPanelIntro(body) {
    var bank = pimpBank();
    if (!bank || !(bank.sets || []).length) {
      body.appendChild(h('<p class="empty-note">No questions are loaded yet.</p>'));
      return;
    }
    var total = pimpAllQuestions().length;
    body.appendChild(h('<div class="fp-ctx mono">' + bank.sets.length + ' sets &middot; ' + total + ' questions</div>'));
    var allBtn = h('<button class="btn" style="width:100%;margin-bottom:8px">Quiz all (' + total + ') &rarr;</button>');
    allBtn.addEventListener("click", function () { startPimpPanelQuiz(pimpAllQuestions(), "All questions"); });
    body.appendChild(allBtn);
    var missN = pqMissCount();
    if (missN) {
      var mbtn = h('<button class="btn ghost" style="width:100%;margin-bottom:8px">Review missed (' + missN + ') &rarr;</button>');
      mbtn.addEventListener("click", function () { startPimpPanelQuiz(pqMissedQuestions(), "Most missed"); });
      body.appendChild(mbtn);
    }
    var shuffleWrap = h('<label class="pq-shuffle mono" style="margin:10px 0 4px"><input type="checkbox" id="ppShuffle"> Shuffle question order</label>');
    body.appendChild(shuffleWrap);
    var chk = shuffleWrap.querySelector("input");
    chk.checked = pimpShuffleOn();
    chk.addEventListener("change", function () { setPimpShuffle(chk.checked); });

    var groups = [];
    (bank.sets || []).forEach(function (s) { if (groups.indexOf(s.group) === -1) groups.push(s.group); });
    var list = h('<div class="mod-list" style="margin-top:10px"></div>');
    groups.forEach(function (group) {
      var setsIn = (bank.sets || []).filter(function (s) { return s.group === group; });
      var gTrack = setsIn[0] ? trackById(setsIn[0].track) : null;
      var gCount = setsIn.reduce(function (n, s) { return n + (s.questions || []).length; }, 0);
      var headStyle = gTrack && gTrack.color ? ' style="--track-color:' + gTrack.color + '"' : "";
      var row = h(
        '<button class="mod-row pq-allrow" type="button"' + headStyle + '>' +
          '<div class="row-top"><h3>' + (gTrack ? trackBadge(gTrack, "pq-groupbadge", 14) : "") + esc(group) + '</h3><span class="status-chip">' + gCount + ' Qs</span></div>' +
        '</button>'
      );
      row.addEventListener("click", function () { startPimpPanelQuiz(pimpQuestionsForGroup(group), group); });
      list.appendChild(row);
    });
    body.appendChild(list);
  }

  function startPimpPanelQuiz(questions, label) {
    var qs = pimpShuffleOn() ? shuffled(questions) : questions.slice();
    ppq = { qs: qs, i: 0, revealed: false, label: label || "Questions", got: 0, missed: 0, missedQs: [], history: [] };
    renderPimpPanel();
  }
  function pimpPanelAdvance() { ppq.i++; ppq.revealed = false; renderPimpPanel(); }
  function pimpPanelMarkGot(item) { ppq.history.push({ item: item, rating: "got" }); ppq.got++; pqMissAdjust(item, -1); pimpPanelAdvance(); }
  function pimpPanelMarkMissed(item) { ppq.history.push({ item: item, rating: "missed" }); ppq.missed++; ppq.missedQs.push(item); pqMissAdjust(item, 1); pimpPanelAdvance(); }
  function handlePimpPanelUndo() {
    if (!ppq || !undoPimpQuiz(ppq)) return false;
    renderPimpPanel();
    return true;
  }

  function renderPimpPanelQuiz(body) {
    var total = ppq.qs.length;
    var crumb = h('<button class="crumb">&larr; All sets</button>');
    crumb.addEventListener("click", function () { ppq = null; renderPimpPanel(); });
    body.appendChild(crumb);

    if (ppq.i >= total) {
      var answered = ppq.got + ppq.missed;
      var pct = answered ? Math.round(ppq.got / answered * 100) : 0;
      var summary = h('<div class="pq-summary"></div>');
      summary.appendChild(h('<div class="pq-scorebig">' + pct + '%</div>'));
      summary.appendChild(h('<div class="pq-scoreline mono">' + ppq.got + ' of ' + answered + ' marked correct &middot; ' + esc(ppq.label) + '</div>'));
      var acts = h('<div class="pq-summary-actions"></div>');
      if (ppq.missedQs.length) {
        var redo = h('<button class="btn" style="width:100%">Redo missed (' + ppq.missedQs.length + ') &rarr;</button>');
        var missedList = ppq.missedQs.slice();
        redo.addEventListener("click", function () { startPimpPanelQuiz(missedList, ppq.label + " · missed"); });
        acts.appendChild(redo);
      }
      var restart = h('<button class="btn ghost" style="width:100%">Restart set</button>');
      var full = ppq.qs.slice();
      restart.addEventListener("click", function () { startPimpPanelQuiz(full, ppq.label); });
      acts.appendChild(restart);
      var back = h('<button class="btn ghost" style="width:100%">Back to sets</button>');
      back.addEventListener("click", function () { ppq = null; renderPimpPanel(); });
      acts.appendChild(back);
      summary.appendChild(acts);
      if (ppq.history.length) {
        var undoDone = h('<div style="text-align:center;margin-top:10px"><button type="button" class="undo-btn mono">&#8617; Undo last answer (Z)</button></div>');
        undoDone.querySelector("button").addEventListener("click", handlePimpPanelUndo);
        summary.appendChild(undoDone);
      }
      body.appendChild(summary);
      return;
    }

    var item = ppq.qs[ppq.i];
    body.appendChild(pqProgressBar(ppq.history, total));
    body.appendChild(h('<div class="fp-count mono">Question ' + (ppq.i + 1) + ' of ' + total + ' &middot; ' + esc(ppq.label) + '</div>'));

    var card = h('<div class="flashcard pq-card"></div>');
    var srcTrack = trackById(item.track);
    var srcTags = '<div class="card-tags">' +
      (srcTrack ? '<span class="pill track" title="' + esc(item.group || "") + '">' + esc(srcTrack.abbr || srcTrack.name) + '</span>' : "") +
      '<span class="pill">' + esc(item.setTitle || "") + '</span>' +
      '</div>';
    card.appendChild(h(srcTags));
    var qEl = document.createElement("div"); qEl.className = "pq-q"; qEl.textContent = item.q;
    card.appendChild(qEl);
    if (ppq.revealed) {
      var aEl = document.createElement("div"); aEl.className = "pq-a"; aEl.textContent = item.a;
      card.appendChild(aEl);
    }
    body.appendChild(card);
    linkGlossaryTerms(card);
    enhanceReferenceTables(card);

    if (!ppq.revealed) {
      var rv = h('<button class="btn reveal-btn" style="width:100%">Show answer</button>');
      rv.addEventListener("click", function () { ppq.revealed = true; renderPimpPanel(); });
      body.appendChild(rv);
      if (ppq.history.length) body.appendChild(h('<div class="kbd-hint mono">Z = Undo last answer</div>'));
    } else {
      var ctr = h('<div class="answer-controls pq-controls"></div>');
      var missBtn = h('<button class="rate again">Missed</button>');
      missBtn.addEventListener("click", function () { pimpPanelMarkMissed(item); });
      var gotBtn = h('<button class="rate pq-got">Got it</button>');
      gotBtn.addEventListener("click", function () { pimpPanelMarkGot(item); });
      ctr.appendChild(missBtn); ctr.appendChild(gotBtn);
      body.appendChild(ctr);
      body.appendChild(h('<div class="kbd-hint mono">Space = Got it &middot; Z = Undo</div>'));
    }
    if (ppq.history.length) {
      var ppqUndoRow = h('<div style="text-align:center;margin-top:10px"><button type="button" class="undo-btn mono">&#8617; Undo last answer</button></div>');
      ppqUndoRow.querySelector("button").addEventListener("click", handlePimpPanelUndo);
      body.appendChild(ppqUndoRow);
    }
  }

  /* Spacebar in the FAQ panel: reveal the answer, then mark it correct. */
  function handlePimpPanelSpace() {
    if (!ppq || ppq.i >= ppq.qs.length) return false;
    if (!ppq.revealed) { ppq.revealed = true; renderPimpPanel(); return true; }
    pimpPanelMarkGot(ppq.qs[ppq.i]);
    return true;
  }

  /* Spacebar in a case stepper: at any moment the stepper renders exactly one
   * primary forward-action button -- Show answer / Show teaching point (class
   * .case-reveal) or Next question / Next case / Back to all cases (class
   * .case-next) -- so driving it is just clicking whichever one is present,
   * the same step the click handlers already implement. */
  function handleCaseSpace() {
    if (state.screen !== "module" || state.tab !== "cases" || !state.caseSession) return false;
    var pane = el("pane-cases");
    if (!pane) return false;
    var btn = pane.querySelector(".case-reveal") || pane.querySelector(".case-next");
    if (!btn) return false;
    btn.click();
    return true;
  }

  /* One global keydown wires the spacebar into whichever card view is active:
   * the flashcard panel if it is open, then the FAQ panel if it is open,
   * otherwise a running study session, otherwise the full-page FAQ quiz.
   * A focused button, or a form field, is left alone so native behavior and
   * typing still work. */
  function initQuizKeys() {
    document.addEventListener("keydown", function (e) {
      var t = e.target, tag = t && t.tagName;
      /* Leave typing and native control widgets alone. Buttons are NOT excluded:
       * these shortcuts should drive the card even when a control still holds
       * focus, and the preventDefault below stops the focused button from
       * also firing. */
      if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA" || (t && t.isContentEditable)) return;
      var isSpace = e.code === "Space" || e.key === " " || e.keyCode === 32;
      var isUndo = e.key === "z" || e.key === "Z";
      var isNumber = e.key === "1" || e.key === "2" || e.key === "3";
      if (!isSpace && !isUndo && !isNumber) return;
      var handled = false;
      if (document.body.classList.contains("flash-open")) {
        if (isSpace) handled = handleFlashSpace();
        else if (isNumber) handled = handleFlashNumberKey(e.key);
        else if (isUndo) handled = handleFlashUndo();
      } else if (document.body.classList.contains("pimp-open")) {
        if (isSpace) handled = handlePimpPanelSpace();
        else if (isUndo) handled = handlePimpPanelUndo();
      } else if ((state.screen === "module" || state.screen === "study") && state.session) {
        if (isSpace && !state.session.done) handled = handleStudySpace();
        else if (isNumber && !state.session.done) handled = handleStudyNumberKey(e.key);
        else if (isUndo) handled = handleStudyUndo();
      } else if (state.screen === "module" && state.tab === "cases" && state.caseSession) {
        if (isSpace) handled = handleCaseSpace();
      } else if (state.screen === "pimp") {
        if (isSpace) handled = handlePimpSpace();
        else if (isUndo) handled = handlePimpUndo();
      }
      if (handled) e.preventDefault();
    });
  }

  /* Second global keydown, separate from initQuizKeys() above: lesson
   * navigation ([ ] or J K), bookmarking (B), and the shortcuts cheatsheet
   * (?) -- none of these overlap with the Space/1-2-3/Z dispatch table, so
   * they're kept in their own listener rather than threading more cases
   * into that one. */
  function initLessonNavKeys() {
    document.addEventListener("keydown", function (e) {
      var t = e.target, tag = t && t.tagName;
      if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA" || (t && t.isContentEditable)) return;
      if (e.key === "?") { e.preventDefault(); toggleShortcutsModal(); return; }
      if (e.key === "[" || e.key === "j" || e.key === "J") { if (stepAnatomyLesson(-1)) e.preventDefault(); return; }
      if (e.key === "]" || e.key === "k" || e.key === "K") { if (stepAnatomyLesson(1)) e.preventDefault(); return; }
      if (e.key === "b" || e.key === "B") { if (bookmarkCurrentContext()) e.preventDefault(); return; }
    });
  }

  /* ---------- REFERENCE TABLE CELL LISTIFY ----------
   * Content authors hand-write plain <table> markup for dense multi-column
   * reference tables (region/structures/pathologies, cranial nerve exits,
   * grading scales, ...), and a real <table> is the right shape for that --
   * an earlier pass here replaced the whole table with a card-per-row
   * layout, but the plain table reads better once the actual problem is
   * fixed: a cell holding a long semicolon- or comma-separated list reads
   * as a hard-to-scan wall of prose. This walks the *rendered* DOM after
   * any note/clinical/card HTML is injected and turns just that kind of
   * cell into a vertical bulleted list, keeping the table itself intact.
   * Content keeps authoring plain <table> HTML per the content model --
   * this is a pure rendering enhancement, so every existing and future
   * table benefits with no content changes. */
  /* Complications read as warnings: tag the heading, and the table or list
   * right under it, so CSS can give them a subtle red treatment everywhere. */
  function markComplications(root) {
    var re = /^\s*(clinical\s+)?complications?\b/i;
    [].forEach.call(root.querySelectorAll("h4, p > strong:only-child"), function (el) {
      var head = el.tagName === "STRONG" ? el.parentNode : el;
      if (!re.test(el.textContent) || head.classList.contains("cx-head")) return;
      head.classList.add("cx-head");
      var nxt = head.nextElementSibling;
      if (nxt && (nxt.matches("ul, ol, table") || nxt.querySelector("table"))) nxt.classList.add("cx-body");
    });
    [].forEach.call(root.querySelectorAll(".panel > h3"), function (h3) {
      if (/complication/i.test(h3.textContent)) h3.parentNode.classList.add("cx-panel");
    });
  }

  function enhanceReferenceTables(root) {
    if (!root) return;
    markComplications(root);
    [].slice.call(root.querySelectorAll(".panel > div")).forEach(titleTables);
    root.querySelectorAll("table").forEach(function (table) {
      /* The 2-Minute Procedure Prep quick-matcher is a live, JS-filtered
         table (search input toggles row.hidden by reference) -- rewriting
         its cells would risk the search handler matching against
         restructured markup. It's the only interactive table in the app;
         everything else is static reference content. */
      if (table.classList.contains("proc-matcher-table")) return;
      if (table.dataset.listified) return; // don't reprocess on a second render pass
      table.dataset.listified = "1";
      table.querySelectorAll("tbody td").forEach(listifyTableCell);
    });
  }

  /* Splits one <td>'s content into list items at the DOM level (not by
   * slicing markup strings), so embedded elements like <a class="xref"> or
   * <strong> survive intact inside whichever item they land in. Prefers
   * splitting on "; " (the separator content authors use *between* distinct
   * structures/concepts); falls back to ", " only when the cell has no
   * semicolons, so a parenthetical sub-list like "ossicles (malleus,
   * incus, stapes)" stays one item while a flat list like "AOM,
   * cholesteatoma, otosclerosis" still breaks into separate ones. A cell
   * that doesn't actually contain a list (no separator, or only one item
   * after splitting) is left exactly as authored. */
  function listifyTableCell(cell) {
    if (cell.closest && cell.closest("table.tbl-wrap")) return;
    if (cell.parentNode && cell.parentNode.firstElementChild === cell) return; // row labels stay plain
    var text = cell.textContent || "";
    var sep = /;\s+/.test(text) ? /;\s+/ : (/,\s+/.test(text) ? /,\s+/ : null);
    if (!sep) return;
    var items = [];
    var current = document.createDocumentFragment();
    var currentHasText = false;
    function commit() {
      if (currentHasText) items.push(current);
      current = document.createDocumentFragment();
      currentHasText = false;
    }
    Array.prototype.forEach.call(cell.childNodes, function (node) {
      if (node.nodeType === 3) {
        node.textContent.split(sep).forEach(function (part, idx) {
          if (idx > 0) commit();
          if (part) { current.appendChild(document.createTextNode(part)); if (part.trim()) currentHasText = true; }
        });
      } else {
        current.appendChild(node.cloneNode(true));
        currentHasText = true;
      }
    });
    commit();
    if (items.length < 2) return; // not actually a list -- leave the cell alone
    var ul = document.createElement("ul");
    ul.className = "tbl-list";
    items.forEach(function (item) {
      var li = document.createElement("li");
      li.appendChild(item);
      ul.appendChild(li);
    });
    cell.innerHTML = "";
    cell.appendChild(ul);
  }

  /* ---------- UNIVERSAL INLINE GLOSSARY ----------
   * window.JEFFENT.glossary (content/glossary.js) is one shared term bank
   * used everywhere in the app -- the same definition for "Eustachian tube"
   * shows up whether it's mentioned in Otology, Pediatric ENT, or a
   * flashcard, because nothing is hand-wrapped per file. Instead,
   * linkGlossaryTerms() walks a freshly-rendered subtree's text nodes after
   * the fact and wraps any matching phrase in a `.term` span carrying just
   * a `data-gkey` back-reference to the shared entry -- content authors
   * never touch glossary markup at all. */
  var GLOSSARY_INDEX = null;
  function buildGlossaryIndex() {
    if (GLOSSARY_INDEX) return GLOSSARY_INDEX;
    var list = window.JEFFENT.glossary || [];
    var byKey = {}, allKeys = [];
    list.forEach(function (entry) {
      (entry.keys || []).forEach(function (k) {
        var lk = k.toLowerCase();
        if (!byKey[lk]) { byKey[lk] = entry; allKeys.push(k); }
      });
    });
    if (!allKeys.length) { GLOSSARY_INDEX = { regex: null, byKey: byKey }; return GLOSSARY_INDEX; }
    /* longest key first, so a greedy alternation prefers e.g. "Vestibular
       schwannoma" whole over a shorter key that happens to be a substring. */
    allKeys.sort(function (a, b) { return b.length - a.length; });
    var escaped = allKeys.map(function (k) { return k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); });
    GLOSSARY_INDEX = { regex: new RegExp("\\b(" + escaped.join("|") + ")\\b", "gi"), byKey: byKey };
    return GLOSSARY_INDEX;
  }

  var GLOSSARY_SKIP_TAGS = { A: 1, BUTTON: 1, SCRIPT: 1, STYLE: 1, INPUT: 1, TEXTAREA: 1, SELECT: 1, H1: 1, H2: 1, H3: 1 };
  function linkGlossaryTerms(root) {
    if (!root) return;
    var idx = buildGlossaryIndex();
    if (!idx.regex) return;
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: function (node) {
        if (!node.nodeValue || !node.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
        var p = node.parentNode;
        while (p && p !== root) {
          if (GLOSSARY_SKIP_TAGS[p.tagName]) return NodeFilter.FILTER_REJECT;
          if (p.classList && (p.classList.contains("term") || p.classList.contains("xref"))) return NodeFilter.FILTER_REJECT;
          p = p.parentNode;
        }
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    var nodes = [], n;
    while ((n = walker.nextNode())) nodes.push(n);
    nodes.forEach(function (textNode) {
      var text = textNode.nodeValue;
      idx.regex.lastIndex = 0;
      if (!idx.regex.test(text)) return;
      idx.regex.lastIndex = 0;
      var frag = document.createDocumentFragment();
      var lastIndex = 0, m, matched = false;
      while ((m = idx.regex.exec(text))) {
        var entry = idx.byKey[m[0].toLowerCase()];
        if (!entry) continue;
        if (m.index > lastIndex) frag.appendChild(document.createTextNode(text.slice(lastIndex, m.index)));
        var span = document.createElement("span");
        span.className = "term";
        span.setAttribute("data-gkey", m[0].toLowerCase());
        span.textContent = m[0];
        frag.appendChild(span);
        lastIndex = idx.regex.lastIndex;
        matched = true;
      }
      if (!matched) return;
      if (lastIndex < text.length) frag.appendChild(document.createTextNode(text.slice(lastIndex)));
      textNode.parentNode.replaceChild(frag, textNode);
    });
  }

  /* ---------- CROSS-REFERENCE LINKS + GLOSSARY POPOVERS ----------
   * .xref (data-mod, data-tab): jumps to another module/tab on click; the
   * lightweight hover card shows that module's own title/subtitle.
   * .term (data-gkey, set by linkGlossaryTerms): definition-only, no
   * navigation. Hovering shows the same lightweight card with just the
   * short definition; clicking opens a richer popover that can also reveal
   * the term's added clinical detail (mechanism/pitfall/number/decision)
   * behind a "Read more" toggle, for entries where that's worth a click. */
  function initXrefs() {
    var prev = null, pop = null, popOwner = null;
    /* aria-hidden: this hover card is a mouse-only echo of text a screen
     * reader already gets from the term/xref span itself (and, for a term,
     * again from the click-opened .glossary-popover) -- without this it sat
     * in the accessibility tree as an unlabeled floating duplicate, so
     * assistive tech announced the same definition twice. */
    var prevOwner = null, prevTimer = null;
    function ensurePrev() {
      if (prev) return;
      prev = h('<div class="xref-preview" hidden></div>'); document.body.appendChild(prev);
      /* The preview stays open while the pointer is over it, so it can be read and its link clicked. */
      prev.addEventListener("mouseenter", function () { clearTimeout(prevTimer); });
      prev.addEventListener("mouseleave", function () { schedulePrevHide(); });
      prev.addEventListener("click", function (e) {
        if (!prevOwner) return;
        e.stopPropagation();
        var o = prevOwner; hidePrev();
        if (o.classList.contains("xref")) goModuleTab(o.getAttribute("data-mod"), o.getAttribute("data-tab") || "anatomy");
        else openPop(o);
      });
    }
    function schedulePrevHide() { clearTimeout(prevTimer); prevTimer = setTimeout(hidePrev, 280); }
    function position(el, box) {
      var r = el.getBoundingClientRect();
      box.hidden = false;
      var w = box.offsetWidth || 300;
      var top = window.scrollY + r.bottom + 6, left = window.scrollX + r.left;
      box.style.top = top + "px";
      box.style.left = Math.min(left, window.scrollX + window.innerWidth - w - 12) + "px";
    }
    function glossaryEntry(a) {
      var key = a.getAttribute("data-gkey"); if (!key) return null;
      return buildGlossaryIndex().byKey[key] || null;
    }
    function showHoverXref(a) {
      var mod = window.JEFFENT.get(a.getAttribute("data-mod")); if (!mod) return;
      ensurePrev();
      var tab = a.getAttribute("data-tab") || "";
      prev.innerHTML = '<div class="xp-title">' + esc(mod.title) + (tab ? ' · ' + esc(TAB_LABELS[tab] || tab) : "") + '</div>' +
        '<div class="xp-sub">' + esc(mod.subtitle || "") + '</div><div class="xp-go">Open →</div>';
      prevOwner = a;
      position(a, prev);
    }
    function showHoverTerm(a) {
      var entry = glossaryEntry(a); if (!entry) return;
      ensurePrev();
      prev.innerHTML = '<div class="xp-title">' + esc(entry.term) + '</div><div class="xp-sub">' + esc(entry.def) + '</div>' +
        (entry.more ? '<div class="xp-go">Click for more →</div>' : '');
      prevOwner = a;
      position(a, prev);
    }
    function hidePrev() { clearTimeout(prevTimer); if (prev) prev.hidden = true; prevOwner = null; }

    function ensurePop() {
      if (pop) return;
      pop = h(
        '<div class="glossary-popover" hidden role="dialog" aria-label="Glossary">' +
          '<div class="gp-head"><div class="gp-title"></div><button type="button" class="gp-close" aria-label="Close">✕</button></div>' +
          '<div class="gp-def"></div>' +
          '<button type="button" class="gp-toggle" hidden><span class="gp-chev" aria-hidden="true">▾</span><span class="gp-toggle-label">Read more</span></button>' +
          '<div class="gp-more" hidden></div>' +
        '</div>'
      );
      document.body.appendChild(pop);
      pop.querySelector(".gp-close").addEventListener("click", function (e) { e.stopPropagation(); hidePop(); });
      pop.querySelector(".gp-toggle").addEventListener("click", function (e) {
        e.stopPropagation();
        var moreEl = pop.querySelector(".gp-more"), btn = pop.querySelector(".gp-toggle");
        var willOpen = moreEl.hidden;
        moreEl.hidden = !willOpen;
        btn.classList.toggle("open", willOpen);
        btn.querySelector(".gp-toggle-label").textContent = willOpen ? "Show less" : "Read more";
      });
    }
    function openPop(a) {
      var entry = glossaryEntry(a); if (!entry) return;
      ensurePop();
      hidePrev();
      pop.querySelector(".gp-title").textContent = entry.term;
      pop.querySelector(".gp-def").textContent = entry.def;
      var toggle = pop.querySelector(".gp-toggle"), moreEl = pop.querySelector(".gp-more");
      moreEl.textContent = entry.more || ""; moreEl.hidden = true;
      toggle.hidden = !entry.more; toggle.classList.remove("open");
      toggle.querySelector(".gp-toggle-label").textContent = "Read more";
      position(a, pop);
      popOwner = a;
    }
    function hidePop() { if (pop) pop.hidden = true; popOwner = null; }

    document.addEventListener("mouseover", function (e) {
      var a = e.target.closest && e.target.closest(".xref, .term"); if (!a) return;
      clearTimeout(prevTimer);
      if (pop && !pop.hidden) return;
      if (a.classList.contains("xref")) showHoverXref(a); else showHoverTerm(a);
    });
    document.addEventListener("mouseout", function (e) { var a = e.target.closest && e.target.closest(".xref, .term"); if (a) schedulePrevHide(); });
    document.addEventListener("click", function (e) {
      var xa = e.target.closest && e.target.closest(".xref");
      if (xa) { e.preventDefault(); hidePrev(); goModuleTab(xa.getAttribute("data-mod"), xa.getAttribute("data-tab") || "anatomy"); return; }
      var ta = e.target.closest && e.target.closest(".term");
      if (ta) {
        e.preventDefault();
        if (popOwner === ta && pop && !pop.hidden) { hidePop(); return; }
        openPop(ta);
        return;
      }
      if (e.target.closest && e.target.closest(".glossary-popover")) return;
      hidePrev(); hidePop();
    });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") { hidePrev(); hidePop(); } });
  }

  /* Figures fade in once decoded; until then they show a quiet placeholder (see .img-pending in styles.css). */
  function initImageLoading() {
    function done(img) { img.classList.remove("img-pending"); img.classList.add("img-loaded"); }
    function watch(img) {
      if (!img || img.tagName !== "IMG" || img._watched) return;
      if (!/note-fig|tg-media|diagram|dg-|lesson|zoomable/.test((img.className || "") + " " + (img.parentNode && img.parentNode.className || ""))) return;
      img._watched = true;
      if (img.complete && img.naturalWidth) { img.classList.add("img-loaded"); return; }
      img.classList.add("img-pending");
      img.addEventListener("load", function () { done(img); });
      img.addEventListener("error", function () { img.classList.remove("img-pending"); });
    }
    function scan(root) { [].forEach.call((root || document).querySelectorAll("img"), watch); }
    if (window.MutationObserver) {
      new MutationObserver(function (muts) {
        muts.forEach(function (m) { [].forEach.call(m.addedNodes, function (n) { if (n.nodeType === 1) { if (n.tagName === "IMG") watch(n); else scan(n); } }); });
      }).observe(document.body, { childList: true, subtree: true });
    }
    scan(document);
  }

  /* ---------- boot ---------- */
  function boot() {
    var totalModules = window.JEFFENT.modules.length;
    var activeTracks = TRACKS.filter(function (t) { return modulesFor(t.id).length > 0; }).length;
    initSidebarCollapsedState();
    initImageLoading();
    initTheme();
    initSettings();
    initSearch();
    initLightbox();
    initTableLightbox();
    initTopbarHeightVar();
    initSideNav();
    initFlashPanel();
    initPimpPanel();
    initPocketLog();
    initShortcutsModal();
    initQuizKeys();
    initLessonNavKeys();
    initXrefs();
    initSearchShortcut();
    initFlashShortcut();
    initScrollTint();
    initConnectivityBadge();
    if (ACTIVE_RECALL_ENABLED) initActiveRecall();
    (function () { var rate = window.SRS.rate; window.SRS.rate = function () { var out = rate.apply(this, arguments); bumpStreak(); return out; }; })();
    var brand = el("brandHome");
    /* In full-screen flashcards the panel would otherwise stay up over the home page, so leave it first. */
    function brandGoHome() { if (document.body.classList.contains("flash-full")) closeFlash(); goHome(); }
    on(brand, "click", brandGoHome);
    on(brand, "keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); brandGoHome(); } });
    var initialHash = location.hash || "";
    routing = true;
    goHome();
    routing = false;
    navStack = [];
    updateBackButton();
    if (initialHash && initialHash !== "#" && initialHash !== "#/") { routeFromHash(initialHash); navStack = []; updateBackButton(); }
    else updateHash();
    var navBackBtn = el("navBack");
    on(navBackBtn, "click", goBack);
    /* If this device is already linked, quietly pull whatever's newest in
     * the cloud before the student starts studying this session -- only
     * reloads if that actually changed anything on this device. */
    if (window.JEFFENT_SYNC && window.JEFFENT_SYNC.isConfigured() && window.JEFFENT_SYNC.getUsername()) {
      window.JEFFENT_SYNC.startAutoSync();
      var reloaded = false;
      try { reloaded = sessionStorage.getItem("ent.syncReloaded") === "1"; } catch (e) {}
      if (!reloaded) {
        window.JEFFENT_SYNC.pullIfNewer(window.JEFFENT_SYNC.getUsername(), function (err, changed) {
          if (!err && changed) {
            try { sessionStorage.setItem("ent.syncReloaded", "1"); } catch (e) {}
            location.reload();
          }
        });
      }
    }
  }
  document.addEventListener("DOMContentLoaded", boot);
})();


/* ===== Scroll-reveal: gently fades content in as it enters the viewport.
 * Self-contained, reduced-motion aware, and fail-safe (every element is
 * forced visible within 1.6s even if the observer misses it). ===== */
(function () {
  try {
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (!("IntersectionObserver" in window)) return;
    document.body.classList.add("js-motion");
    var SEL = ".note-fig, .callout, .case, .tbl-scroll, .tg-card, .study-cta, .bento-tile, .rm-row, .mod-row, .panel, .feature-row, .home-marquee, .home-peek, .section-head, .jump-row, .lesson-hero, .lesson-keypoints, .lesson-outline, .lesson-learned";
    var io = new IntersectionObserver(function (entries) {
      /* Elements that enter together are staggered, so a group settles in sequence. */
      var k = 0;
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        var t = e.target;
        t.style.transitionDelay = Math.min(k * 70, 350) + "ms";
        k++;
        t.classList.add("in");
        io.unobserve(t);
        setTimeout(function () { t.style.transitionDelay = ""; }, 1400);
      });
    }, { rootMargin: "0px 0px -6% 0px", threshold: 0.04 });
    function mark(el) {
      if (el.classList.contains("reveal-init")) return;
      el.classList.add("reveal-init");
      io.observe(el);
      setTimeout(function () { el.classList.add("in"); }, 1600); /* fail-safe */
    }
    function scan(root) {
      var r = (root && root.querySelectorAll) ? root : document;
      r.querySelectorAll(SEL).forEach(mark);
      if (root && root.nodeType === 1 && root.matches && root.matches(SEL)) mark(root);
    }
    function boot() {
      scan(document);
      var app = document.getElementById("app") || document.getElementById("main") || document.body;
      new MutationObserver(function (muts) {
        muts.forEach(function (m) {
          if (!m.addedNodes) return;
          m.addedNodes.forEach(function (n) { if (n.nodeType === 1) scan(n); });
        });
      }).observe(app, { childList: true, subtree: true });
    }
    if (document.readyState !== "loading") boot();
    else document.addEventListener("DOMContentLoaded", boot);
  } catch (e) { /* motion is non-essential; never block the app */ }
})();


/* ===== Headline line reveal: page titles slide up line by line from behind a
 * mask. The title is split into measured lines only for the animation and
 * restored to plain text afterwards, so it reflows normally. Skipped for
 * reduced motion and for titles that contain markup. ===== */
(function () {
  try {
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    var SEL = ".h-lead, .mod-sticky-head h1, .lesson-title, .bento-hero-title";
    function split(el) {
      if (el.getAttribute("data-lr")) return;
      el.setAttribute("data-lr", "1");
      if (el.children.length) return;
      var text = el.textContent;
      if (!text.trim()) return;
      var words = text.trim().split(/\s+/), spans = [];
      el.textContent = "";
      words.forEach(function (w, i) {
        var s = document.createElement("span");
        s.textContent = w; s.style.display = "inline-block";
        el.appendChild(s); spans.push(s);
        if (i < words.length - 1) el.appendChild(document.createTextNode(" "));
      });
      var lines = [], top = null;
      spans.forEach(function (s) {
        var t = s.offsetTop;
        if (top === null || Math.abs(t - top) > 4) { lines.push([]); top = t; }
        lines[lines.length - 1].push(s.textContent);
      });
      el.textContent = "";
      el.classList.add("lr");
      lines.forEach(function (ws, i) {
        var ln = document.createElement("span"), inner = document.createElement("span");
        ln.className = "lr-ln"; inner.textContent = ws.join(" ");
        inner.style.transitionDelay = (i * 110) + "ms";
        ln.appendChild(inner); el.appendChild(ln);
      });
      el.setAttribute("aria-label", text.trim());
      requestAnimationFrame(function () { requestAnimationFrame(function () { el.classList.add("lr-in"); }); });
      setTimeout(function () {
        el.classList.remove("lr", "lr-in");
        el.textContent = text.trim();
        el.removeAttribute("aria-label");
      }, 1400 + lines.length * 110);
    }
    function scan(root) {
      var r = (root && root.querySelectorAll) ? root : document;
      r.querySelectorAll(SEL).forEach(split);
      if (root && root.nodeType === 1 && root.matches && root.matches(SEL)) split(root);
    }
    function boot() {
      scan(document);
      var app = document.getElementById("app") || document.getElementById("main") || document.body;
      new MutationObserver(function (muts) {
        muts.forEach(function (m) {
          if (!m.addedNodes) return;
          m.addedNodes.forEach(function (n) { if (n.nodeType === 1) scan(n); });
        });
      }).observe(app, { childList: true, subtree: true });
    }
    if (document.readyState !== "loading") boot();
    else document.addEventListener("DOMContentLoaded", boot);
  } catch (e) { /* motion is non-essential; never block the app */ }
})();


/* ===== Self-drawing dividers: thin rules between sections draw across from
 * the left as they scroll into view. Only active when body.js-motion is set
 * (so reduced-motion and no-JS keep the plain static rule). ===== */
(function () {
  try {
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (!("IntersectionObserver" in window)) return;
    var SEL = ".section-head.feed-head, .lesson-main > .panel:not(:first-child):not(.pearl), .note-h";
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("rule-in"); io.unobserve(e.target); } });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.01 });
    function mark(el) {
      if (el.getAttribute("data-rule")) return;
      el.setAttribute("data-rule", "1");
      io.observe(el);
      setTimeout(function () { el.classList.add("rule-in"); }, 2500); /* fail-safe */
    }
    function scan(root) {
      var r = (root && root.querySelectorAll) ? root : document;
      r.querySelectorAll(SEL).forEach(mark);
      if (root && root.nodeType === 1 && root.matches && root.matches(SEL)) mark(root);
    }
    function boot() {
      scan(document);
      var app = document.getElementById("app") || document.getElementById("main") || document.body;
      new MutationObserver(function (muts) {
        muts.forEach(function (m) {
          if (!m.addedNodes) return;
          m.addedNodes.forEach(function (n) { if (n.nodeType === 1) scan(n); });
        });
      }).observe(app, { childList: true, subtree: true });
    }
    if (document.readyState !== "loading") boot();
    else document.addEventListener("DOMContentLoaded", boot);
  } catch (e) { /* motion is non-essential; never block the app */ }
})();
