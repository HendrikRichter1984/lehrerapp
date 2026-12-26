// LehrerApp v0.5 – schlichteres Design: Startseite mit Kacheln, Lehrplan einklappbar
"use strict";

const APP_VERSION_V5 = "0.5.4";

// Schlichte Linien-Symbole (24er Raster)
const SYMBOL = {
  kalender: '<rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  klassen: '<circle cx="9" cy="8.5" r="3"/><path d="M3.5 19c0-3 2.5-5 5.5-5s5.5 2 5.5 5"/><circle cx="17" cy="9.5" r="2.3"/><path d="M15.5 14.4c.5-.2 1-.3 1.5-.3 2.3 0 4 1.7 4 4.4"/>',
  lehrplan: '<path d="M4 5.5c2.5-1 5.5-1 8 .8 2.5-1.8 5.5-1.8 8-.8V19c-2.5-1-5.5-1-8 .8-2.5-1.8-5.5-1.8-8-.8z"/><path d="M12 6.3v13.5"/>',
  einstellungen: '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
  start: '<path d="M4 11l8-6.5 8 6.5"/><path d="M6.5 9.5V19h11V9.5"/>',
  todo: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 12.2l2.6 2.6L16 9.4"/>',
  unterricht: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1M8.5 9.5h7M8.5 13h7M8.5 16.5h4"/>'
};
const symbol = (n, k = "") => `<svg class="sym ${k}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${SYMBOL[n]}</svg>`;

const TITEL = { todo: "To Do", unterricht: "Unterricht", kalender: "Kalender", klassen: "Klassen", lehrplan: "Lehrplan", einstellungen: "Einstellungen" };

// ---------- Kopfzeile ----------
function kopfzeile() {
  const brand = document.querySelector(".topbar .brand");
  if (!brand) return;
  if (aktTab === "start") {
    brand.innerHTML = `<span class="brandname">LehrerApp</span>`;
  } else {
    const titel = aktTab === "klassen" && aktKlasse ? (daten.klassen.find((k) => k.id === aktKlasse)?.name || "Klasse") : TITEL[aktTab] || "";
    brand.innerHTML = `<button class="heim" id="btnHeim" aria-label="Startseite">${symbol("start")}</button><span class="brandname">${esc(titel)}</span>`;
    $("#btnHeim").onclick = () => zeigeTab("start");
  }
}

// ---------- Startseite ----------
function naechsteStunde() {
  if (!daten.kalender || typeof stundenAm !== "function") return null;
  const jetzt = new Date(), hhmm = `${pad2(jetzt.getHours())}:${pad2(jetzt.getMinutes())}`;
  for (let i = 0; i < 21; i++) {
    const d = plusTage(jetzt, i);
    const s = stundenAm(d).filter((x) => !x.info.ausfall && (i > 0 || (x.bis || x.von) >= hhmm));
    if (s.length) return { s: s[0], d, heute: i === 0 };
  }
  return null;
}
function renderStart(v) {
  const heute = new Date();
  const frei = typeof freiGrund === "function" ? freiGrund(dISO(heute)) : null;
  const kalInfo = frei || "";
  const farbe = { unterricht: "voll", kalender: "kf-blau", oberstufe: "kf-orange", klassen: "kf-gruen", todo: "kf-rosa", lehrplan: "kf-violett" };
  const kachel = (tab, titel, info, extra = "") => `<button class="kachel ${extra} ${farbe[tab] || ""}" data-ziel="${tab}">${symbol(tab)}<span class="ktname">${titel}</span>${extra === "zweizeilig" ? "" : `<span class="ktinfo">${info ? esc(info) : "&nbsp;"}</span>`}</button>`;
  v.innerHTML = `
    <div class="kacheln">
      ${kachel("unterricht", "Aktueller Unterricht", "", "zweizeilig")}
      ${kachel("kalender", "Kalender", kalInfo)}
      ${kachel("oberstufe", "Oberstufen&shy;koordination", "", "zweizeilig")}
      ${kachel("klassen", "Klassen", daten.klassen.length ? `${daten.klassen.length} Klasse${daten.klassen.length === 1 ? "" : "n"}` : "")}
      ${kachel("todo", "To Do", todos().some((t) => !t.erledigt && t.faellig && t.faellig < dISO(new Date())) ? `${todos().filter((t) => !t.erledigt && t.faellig && t.faellig < dISO(new Date())).length} überfällig` : offeneTodos() ? `${offeneTodos()} offen` : "")}
      ${kachel("lehrplan", "Lehrplan", "")}
    </div>`;
  v.querySelectorAll("[data-ziel]").forEach((b) => (b.onclick = () => zeigeTab(b.dataset.ziel)));
  v.querySelectorAll("[data-klasse]").forEach((b) => (b.onclick = () => { aktKlasse = b.dataset.klasse; aktTab = "klassen"; render(); scrollTo(0, 0); }));
}

// ---------- To Do (einfache Liste; genaue Einbindung folgt) ----------
const todos = () => (daten.todos = daten.todos || []);
const offeneTodos = () => todos().filter((t) => !t.erledigt).length;
function renderTodo(v) {
  const liste = todos();
  const offen = liste.filter((t) => !t.erledigt), erledigt = liste.filter((t) => t.erledigt);
  const zeile = (t) => `<li class="todozeile ${t.erledigt ? "erledigt" : ""}">
      <label class="todohaken"><input type="checkbox" data-haken="${t.id}" ${t.erledigt ? "checked" : ""}><span>${esc(t.text)}</span></label>
      <button class="todoweg" data-weg="${t.id}" aria-label="löschen">✕</button></li>`;
  v.innerHTML = `
    <form class="todoneu" id="tdForm"><input id="tdText" placeholder="Neue Aufgabe …" autocomplete="off"><button class="primary" type="submit">+</button></form>
    ${offen.length ? `<ul class="todoliste">${offen.map(zeile).join("")}</ul>` : `<div class="karte leer">Keine offenen Aufgaben.</div>`}
    ${erledigt.length ? `<details class="ksmehr"><summary>Erledigt (${erledigt.length})</summary><ul class="todoliste">${erledigt.map(zeile).join("")}</ul>
      <div class="zeile rechts"><button class="klein" id="tdAufr">Erledigte löschen</button></div></details>` : ""}`;
  $("#tdForm").onsubmit = (e) => {
    e.preventDefault();
    const text = $("#tdText").value.trim(); if (!text) return;
    liste.unshift({ id: uid(), text, erledigt: false, angelegt: new Date().toISOString() });
    speichern(); renderTodo(v); $("#tdText").focus();
  };
  v.querySelectorAll("[data-haken]").forEach((c) => (c.onchange = () => {
    const t = liste.find((x) => x.id === c.dataset.haken); t.erledigt = c.checked; t.erledigtAm = c.checked ? new Date().toISOString() : undefined;
    speichern(); setTimeout(() => renderTodo(v), 250);
  }));
  v.querySelectorAll("[data-weg]").forEach((b) => (b.onclick = () => { daten.todos = liste.filter((x) => x.id !== b.dataset.weg); speichern(); renderTodo(v); }));
  if ($("#tdAufr")) $("#tdAufr").onclick = () => { daten.todos = liste.filter((x) => !x.erledigt); speichern(); renderTodo(v); };
}

// ---------- Aktueller Unterricht: Mo–Fr der laufenden Woche ----------
// Zugeklappte Tage merkt sich das Gerät (nur Datumsangaben, ältere als vier Wochen fallen weg)
const U_ZU = "lehrerapp.unterrichtZu";
function tagZuklappen(iso, zu) {
  const grenze = dISO(plusTage(new Date(), -28));
  lsSet(U_ZU, [...lsGet(U_ZU, []).filter((x) => x !== iso && x >= grenze), ...(zu ? [iso] : [])]);
}
function renderUnterricht(v) {
  const heute = new Date();
  // Am Wochenende zeigt die Ansicht die kommende Woche
  const basis = ansicht.uWoche ? ausISO(ansicht.uWoche) : (wochentag(heute) > 5 ? plusTage(montagVon(heute), 7) : montagVon(heute));
  ansicht.uWoche = dISO(basis);
  const heuteIso = dISO(heute);
  const wb = typeof brauchtAB === "function" && brauchtAB() ? wochenBuchstabe(basis) : null;
  const tage = [0, 1, 2, 3, 4].map((i) => plusTage(basis, i));
  const zu = lsGet(U_ZU, []);
  const tagHtml = (d) => {
    const iso = dISO(d), fi = freiInfo(iso);
    const st = daten.kalender ? stundenAm(d) : [];
    const td = typeof todosAm === "function" ? todosAm(iso).length : 0, std = st.reduce((n, s) => n + (s.info.ausfall ? 0 : stundenGewicht(s)), 0);
    // Zugeklappt steht in der Kopfzeile, was der Tag enthält
    const kurz = [st.length ? std + " Std." : fi ? "" : "kein Unterricht", td ? td + (td === 1 ? " Aufgabe" : " Aufgaben") : ""].filter(Boolean).join(" · ");
    const kopf = `<b>${TAGE_LANG[wochentag(d) - 1]}</b><span class="hinweis">${kurzDatum(d)}</span>${fi ? `<span class="kfrei">${esc(fi.name)}</span>` : ""}`;
    const klasse = `utag ${iso === heuteIso ? "heute" : ""} ${fi ? "frei f-" + fi.typ : ""}`;
    if (fi && !st.length && !td) return `<div class="${klasse}"><div class="utagkopf">${kopf}</div></div>`;
    return `<details class="${klasse}" data-utag="${iso}" ${zu.includes(iso) ? "" : "open"}>
      <summary class="utagkopf">${kopf}<span class="hinweis ukurz">${kurz}</span><span class="upfeil" aria-hidden="true">›</span></summary>
      ${st.length ? `<ul class="uliste">${st.map((s) => `<li><button class="uzeile ${s.info.ausfall ? "ausfall" : ""}" data-stunde="${esc(s.key)}" data-datum="${esc(s.datum)}">
          <span class="unr">${esc(String(s.nr || s.von))}.</span>
          <span class="uklasse">${stundenChip(s)}</span>
          <span class="uthema">${s.info.ausfall ? "Ausfall" : esc(stundenThema(s)) || "–"}</span>
          ${s.info.ha ? `<span class="ksha">HA</span>` : ""}
        </button></li>`).join("")}</ul>` : fi ? "" : `<div class="hinweis uleer">kein Unterricht</div>`}
      ${typeof todosAm === "function" && todosAm(iso).length ? `<ul class="uliste">${todosAm(iso).map((t) => `<li>${todoKalHtml(t, "uzeile")}</li>`).join("")}</ul>` : ""}
    </details>`;
  };
  v.innerHTML = `
    <div class="kalkopf">
      <button class="kpfeil" id="uZur" aria-label="vorige Woche">‹</button>
      <button class="kaltitel" id="uHeute" title="Zur aktuellen Woche">KW ${kalenderwoche(basis)} · ${kurzDatum(basis)}–${kurzDatum(plusTage(basis, 4))}${wb ? ` <span class="badge abw">${wb}</span>` : ""}</button>
      <button class="kpfeil" id="uVor" aria-label="nächste Woche">›</button>
    </div>
    ${daten.kalender && kal().plan.length ? "" : `<div class="karte leer">Noch kein Stundenplan angelegt.<br><button class="klein" id="uPlan" style="margin-top:8px">Stundenplan anlegen</button></div>`}
    <div id="uInhalt">${tage.map(tagHtml).join("")}</div>`;
  const woche = (r) => { ansicht.uWoche = dISO(plusTage(basis, 7 * r)); renderUnterricht(v); };
  $("#uZur").onclick = () => woche(-1);
  $("#uVor").onclick = () => woche(1);
  $("#uHeute").onclick = () => { ansicht.uWoche = null; renderUnterricht(v); };
  v.querySelectorAll("[data-utag]").forEach((t) => (t.querySelector("summary").onclick = () => tagZuklappen(t.dataset.utag, t.open)));   // open = Zustand vor dem Tippen
  if ($("#uPlan")) $("#uPlan").onclick = () => { ansicht.kalSeite = "plan"; ansicht.planRueck = null; aktTab = "kalender"; render(); };
  if (typeof wischenEinrichten === "function") wischenEinrichten($("#uInhalt"), woche);
  v.querySelectorAll("[data-todo]").forEach((b) => (b.onclick = () => todoOeffnen(b.dataset.todo)));
  v.querySelectorAll("[data-stunde]").forEach((b) => (b.onclick = () => {
    ansicht.kalSeite = { stunde: b.dataset.stunde, datum: b.dataset.datum }; ansicht.kalRueck = "__unterricht";
    aktTab = "kalender"; aktKlasse = null; render(); scrollTo(0, 0);
  }));
}

// ---------- Lehrplan: Jahrgänge einklappbar ----------
function lpTitelTeilen(t) {
  const i = t.indexOf(":");
  return i > 0 ? [t.slice(0, i).trim(), t.slice(i + 1).trim()] : [t, ""];
}
renderLehrplan = function (v) {
  const zweig = ansicht.lpZweig || "sek";
  const lp = LEHRPLAENE[zweig];
  const farbe = () => "var(--aktiv-text)";   // Bereiche stehen immer mit Namen da; bunte Farben gehören den Klassen

  // Einzelner Schwerpunkt als eigene, ruhige Seite
  if (ansicht.lpSp) {
    const eintrag = lp.index[ansicht.lpSp];
    const sp = eintrag && eintrag.obj && eintrag.obj.kompetenzen ? eintrag.obj : Object.values(lp.baender).flat().find((x) => x.id === ansicht.lpSp);
    if (sp) {
      const band = Object.entries(lp.baender).find(([, l]) => l.includes(sp))?.[0] || sp.band;
      const [thema, untertitel] = lpTitelTeilen(sp.titel);
      const gruppen = {};
      sp.kompetenzen.forEach((k) => (gruppen[k.bereich] = gruppen[k.bereich] || []).push(k));
      v.innerHTML = `
        <div class="lpdkopf"><span class="hinweis">${zweig === "sek" ? "Sekundarschule" : "Gymnasium"} · Schuljahrgang ${esc(band)}</span>
          <h2>${esc(thema)}</h2>${untertitel ? `<div class="lpduntertitel">${esc(untertitel)}</div>` : ""}</div>
        ${sp.leitsatz ? `<blockquote class="lpleitsatz">${esc(sp.leitsatz)}</blockquote>` : ""}
        <section class="lpdteil"><h3>Kompetenzen <span>${sp.kompetenzen.length}</span></h3>
          ${Object.entries(gruppen).map(([ber, ks]) => `<div class="lpkgruppe" style="--lpf:${farbe(ber)}">
            <div class="lpkber"><i></i>${esc(ber)}</div>
            <ul>${ks.map((k) => `<li>${esc(k.text)}${k.jg9 ? ' <span class="lppflicht">Pflicht Jg. 9</span>' : ""}</li>`).join("")}</ul></div>`).join("")}
        </section>
        <section class="lpdteil"><h3>Grundlegende Wissensbestände <span>${sp.wissen.length}</span></h3>
          <ul class="lpwissen">${sp.wissen.map((w) => `<li>${esc(w.text)}${w.jg9 ? ' <span class="lppflicht">Pflicht Jg. 9</span>' : ""}</li>`).join("")}</ul>
        </section>`;
      return;
    }
    ansicht.lpSp = null;
  }

  const offen = (ansicht.lpOffen = ansicht.lpOffen || {});
  v.innerHTML = `
    <div class="segment breit">${[["sek", "Sekundarschule"], ["gym", "Gymnasium"]].map(([z, t]) => `<button data-z="${z}" class="${z === zweig ? "aktiv" : ""}">${t}</button>`).join("")}</div>
    ${Object.entries(lp.baender).map(([band, sps]) => {
      const id = zweig + band;
      return `<details class="lpband" data-band="${esc(id)}" ${offen[id] ? "open" : ""}>
        <summary><span class="lpbtitel">Schuljahrgang ${esc(band)}</span><span class="hinweis">${sps.length} Themen</span></summary>
        <ul class="lpthemen">${sps.map((sp) => {
          const [thema, untertitel] = lpTitelTeilen(sp.titel);
          const bereiche = [...new Set(sp.kompetenzen.map((k) => k.bereich))];
          return `<li><button class="lpthema" data-sp="${esc(sp.id)}">
            <span class="lpttext"><b>${esc(thema)}</b>${untertitel ? `<span>${esc(untertitel)}</span>` : ""}</span>
            <span class="lptpfeil">›</span></button></li>`;
        }).join("")}</ul></details>`;
    }).join("")}
    <details class="lpband">
      <summary><span class="lpbtitel">Kompetenzbereiche</span><span class="hinweis">${lp.kompetenzbereiche.length}</span></summary>
      <ul class="lpbereiche">${lp.kompetenzbereiche.map((b) => `<li><i style="background:${farbe(b)}"></i>${esc(b)}</li>`).join("")}</ul>
    </details>
    <p class="hinweis klein">${esc(lp.name)}, Stand ${esc(lp.stand)}.</p>`;
  v.querySelectorAll("[data-z]").forEach((b) => (b.onclick = () => { ansicht.lpZweig = b.dataset.z; render(); }));
  v.querySelectorAll("details[data-band]").forEach((d) => d.addEventListener("toggle", () => { offen[d.dataset.band] = d.open; }));
  v.querySelectorAll("[data-sp]").forEach((b) => (b.onclick = () => { ansicht.lpSp = b.dataset.sp; render(); scrollTo(0, 0); }));
};

// ---------- Einbindung ----------
const _renderV4 = render;
render = function () {
  if (aktTab === "todo") {
    if (typeof endlosAufraeumen === "function") { endlosAufraeumen(); $("#view").classList.remove("endlos"); }
    renderAccount(); kopfzeile();
    return renderTodo($("#view"));
  }
  if (aktTab === "unterricht") {
    if (typeof endlosAufraeumen === "function") { endlosAufraeumen(); $("#view").classList.remove("endlos"); }
    renderAccount(); kopfzeile();
    return renderUnterricht($("#view"));
  }
  if (aktTab === "start") {
    if (typeof endlosAufraeumen === "function") { endlosAufraeumen(); $("#view").classList.remove("endlos"); }
    renderAccount(); kopfzeile();
    // Einstellungen als kleines Zahnrad oben rechts statt eigener Kachel
    $("#account").insertAdjacentHTML("afterbegin", `<button class="heim zahnrad" id="btnEinst" aria-label="Einstellungen" title="Einstellungen">${symbol("einstellungen")}</button>`);
    $("#btnEinst").onclick = () => zeigeTab("einstellungen");
    return renderStart($("#view"));
  }
  const r = _renderV4();
  kopfzeile();
  return r;
};
const _zeigeTabV4 = zeigeTab;
zeigeTab = function (tab) {
  if (tab === "klassen") aktKlasse = null;   // „Klassen“ führt immer zur Übersicht
  ansicht.planRueck = null;
  if (tab === "unterricht") ansicht.uWoche = null;
  if (tab === "lehrplan") ansicht.lpSp = null;
  const r = _zeigeTabV4(tab);
  scrollTo(0, 0);
  return r;
};
const _renderEinstellungenV4 = renderEinstellungen;
renderEinstellungen = function (v) {
  _renderEinstellungenV4(v);
  v.querySelectorAll(".hinweis").forEach((h) => { if (/^Version /.test(h.textContent)) h.textContent = "Version " + APP_VERSION_V5; });
};
aktTab = "start";
