// LehrerApp v1.0 – Kachel „Oberstufenkoordination“: Wochenplanung nach dem Vorbild der OneNote-Arbeitsplanung
// Wochenraster: Mo–Fr immer nebeneinander. Am Handy kompakt, der gewählte Tag steht ausführlich darunter.
// Je Tag (Mo–Fr): Termine · Unterricht (aus dem Stundenplan) + Sitzungen · Aufgaben Oberstufe (mit To Do verbunden) · Privat
"use strict";

const APP_VERSION_V10 = "1.5.3";
// Outlook-Termine der angezeigten Woche (werden nachgeladen)
const OS_OUTLOOK = { woche: null, ev: null, status: "" };
SYMBOL.oberstufe = '<path d="M2.5 9.5L12 5l9.5 4.5L12 14z"/><path d="M6.5 11.5v4.2c1.5 1.4 3.5 2.1 5.5 2.1s4-.7 5.5-2.1v-4.2"/><path d="M21.5 9.5v5"/>';
TITEL.oberstufe = "Oberstufe";

function os() {
  if (!daten.oberstufe) daten.oberstufe = { termine: {}, sitzungen: {}, privat: {} };
  ["termine", "sitzungen", "privat"].forEach((x) => (daten.oberstufe[x] = daten.oberstufe[x] || {}));
  return daten.oberstufe;
}
// Kategorie „Oberstufe“ in To Do sicherstellen
function osKategorie() {
  let k = kategorien().find((x) => x.id === "oberstufe");
  if (!k) { k = { id: "oberstufe", name: "Oberstufe", farbe: "orange" }; kategorien().unshift(k); }
  return k.id;
}
const osTodosAm = (iso) => todos().filter((t) => t.kategorie === "oberstufe" && t.faellig === iso).sort((a, b) => (a.angelegt || "").localeCompare(b.angelegt || ""));

const OS_BEREICHE = {
  termine: { titel: "Termine", platzhalter: "Eigener Eintrag, z. B. Aufsicht Deutsch-Test" },
  unterricht: { titel: "Unterricht & Sitzungen", platzhalter: "z. B. 5./6. Leitungssitzung" },
  aufgaben: { titel: "Aufgaben", platzhalter: "z. B. Klausurplan Klasse 10 veröffentlichen" },
  privat: { titel: "Privat", platzhalter: "z. B. Lampe im Flur aufhängen" }
};

const OS_SYMBOL = { termine: "kalender", unterricht: "klassen", aufgaben: "todo", privat: "start" };

// Schmal = Handy hochkant: Raster nur zum Überblicken, bearbeitet wird im Tag darunter
const OS_SCHMAL = matchMedia("(max-width: 759px)");
OS_SCHMAL.addEventListener("change", () => { if (aktTab === "oberstufe") renderOberstufe($("#view")); });

function renderOberstufe(v) {
  const schmal = OS_SCHMAL.matches;
  const heute = new Date(), heuteIso = dISO(heute);
  const basis = ansicht.osWoche ? ausISO(ansicht.osWoche) : (wochentag(heute) > 5 ? plusTage(montagVon(heute), 7) : montagVon(heute));
  ansicht.osWoche = dISO(basis);
  const o = os();
  const tage = [0, 1, 2, 3, 4].map((i) => plusTage(basis, i));
  const edit = ansicht.osEdit || null, neu = ansicht.osNeu || null;
  const offenFrueher = todos().filter((t) => t.kategorie === "oberstufe" && !t.erledigt && t.faellig && t.faellig < dISO(basis));

  const eingabe = (typ, iso, wert = "", id = "") => `<div class="oseingabe"><input data-oseing="${typ}" data-iso="${iso}" data-id="${id}" value="${esc(wert)}" placeholder="${esc(OS_BEREICHE[typ].platzhalter)}" autocomplete="off">
    <div class="tdaktion">${id ? `<button class="klein gefahr" data-osweg="${typ}" data-iso="${iso}" data-id="${id}">Löschen</button>` : ""}<span></span><button class="klein" data-osabbr>Abbrechen</button><button class="klein primary" data-osok="${typ}" data-iso="${iso}" data-id="${id}">${id ? "Speichern" : "Hinzufügen"}</button></div></div>`;
  const istEdit = (typ, iso, id) => edit && edit.typ === typ && edit.iso === iso && edit.id === id;
  const istNeu = (typ, iso) => neu && neu.typ === typ && neu.iso === iso;

  const textZeile = (typ, iso, e) => istEdit(typ, iso, e.id) ? `<li>${eingabe(typ, iso, e.text, e.id)}</li>`
    : `<li><button class="ostext" data-osedit="${typ}" data-iso="${iso}" data-id="${e.id}">${esc(e.text)}</button></li>`;
  const hakenZeile = (typ, iso, e) => istEdit(typ, iso, e.id) ? `<li>${eingabe(typ, iso, e.text, e.id)}</li>`
    : `<li class="oshaken ${e.erledigt ? "erledigt" : ""}"><button class="osrund" data-oshaken="${typ}" data-iso="${iso}" data-id="${e.id}" aria-label="erledigt">${e.erledigt ? "✓" : ""}</button>
        <button class="ostext" data-osedit="${typ}" data-iso="${iso}" data-id="${e.id}">${esc(e.text)}</button></li>`;
  // Raster: alle vier Bereiche immer da, damit die Zeilen über die Woche auf einer Höhe liegen.
  // Handy-Tagesansicht: leere Bereiche weglassen, sie lassen sich unten über kleine Knöpfe anlegen
  const bereich = (typ, iso, inhalt) => schmal && !inhalt && !istNeu(typ, iso) ? "" : `<div class="osber os-${typ}">
      <div class="osberkopf"><span>${symbol(OS_SYMBOL[typ])}${OS_BEREICHE[typ].titel}</span><button class="osplus" data-osneu="${typ}" data-iso="${iso}" aria-label="${OS_BEREICHE[typ].titel} hinzufügen">+</button></div>
      <ul>${inhalt}${istNeu(typ, iso) ? `<li>${eingabe(typ, iso)}</li>` : ""}</ul>
    </div>`;
  // Symbol je Bereich, damit er auch ohne Farbe erkennbar ist
  const KURZ_OS = { termine: "Termin", unterricht: "Sitzung", aufgaben: "Aufgabe", privat: "Privat" };
  const neuLeiste = (iso) => `<div class="osneuleiste">${Object.keys(KURZ_OS).map((typ) => `<button class="os-${typ}" data-osneu="${typ}" data-iso="${iso}">${symbol(OS_SYMBOL[typ])}${KURZ_OS[typ]}</button>`).join("")}</div>`;

  const tagHtml = (d) => {
    const iso = dISO(d), fi = freiInfo(iso);
    const st = daten.kalender ? stundenAm(d) : [];
    const unterricht = st.map((s) => `<li class="osstunde ${s.info.ausfall ? "ausfall" : ""}"><span>${esc(String(s.nr || s.von))}.</span> ${stundenChip(s)}${stundenThema(s) ? ` <i>${esc(stundenThema(s))}</i>` : ""}</li>`).join("")
      + (o.sitzungen[iso] || []).map((e) => textZeile("unterricht", iso, e)).join("");
    const ev = OS_OUTLOOK.woche === dISO(basis) && OS_OUTLOOK.ev ? termineAm(OS_OUTLOOK.ev, d) : [];
    return `<article class="ostag ${iso === heuteIso ? "heute" : ""} ${fi ? "frei f-" + fi.typ : ""}">
      <header class="ostagkopf"><span class="ostagname"><b>${TAGE_LANG[wochentag(d) - 1]}</b><span>${kurzDatum(d)}</span></span>
        ${fi ? `<span class="kfrei">${esc(fi.name)}</span>` : ""}</header>
      <div class="osinhalt">
      ${bereich("termine", iso, ev.map((e) =>
        `<li class="osoutlook"><span class="oszeit">${e.ganztag ? "ganztägig" : esc(e.von) + "–" + esc(e.bis)}</span><span>${esc(e.titel)}${e.ort ? ` <i>${esc(e.ort)}</i>` : ""}</span></li>`).join("")
        + (o.termine[iso] || []).map((e) => textZeile("termine", iso, e)).join(""))}
      ${bereich("unterricht", iso, unterricht)}
      ${bereich("aufgaben", iso, osTodosAm(iso).map((t) => hakenZeile("aufgaben", iso, t)).join(""))}
      ${bereich("privat", iso, (o.privat[iso] || []).map((e) => hakenZeile("privat", iso, e)).join(""))}
      </div>
      ${schmal ? neuLeiste(iso) : ""}
    </article>`;
  };

  // Handy: schmale Spalte zum Überblicken, Antippen wählt den Tag
  const wochenTage = tage.map(dISO);
  if (!wochenTage.includes(ansicht.osTag)) ansicht.osTag = wochenTage.includes(heuteIso) ? heuteIso : wochenTage[0];
  const spalteHtml = (d) => {
    const iso = dISO(d), fi = freiInfo(iso);
    const ev = OS_OUTLOOK.woche === dISO(basis) && OS_OUTLOOK.ev ? termineAm(OS_OUTLOOK.ev, d) : [];
    const chip = (typ, text, vor = "", kl = "") => `<span class="oschip os-${typ} ${kl}">${vor ? `<small>${esc(vor)}</small>` : ""}${esc(text)}</span>`;
    const zellen = {
      termine: ev.map((e) => chip("termine", e.titel, e.ganztag ? "" : e.von)).join("") + (o.termine[iso] || []).map((e) => chip("termine", e.text)).join(""),
      unterricht: (daten.kalender ? stundenAm(d) : []).map((s) => chip("unterricht", stundenName(s), String(s.nr || s.von) + ".", (s.info.ausfall ? "weg " : "") + klassenFarbKlasse(klasseVon(s.klasseId)))).join("")
        + (o.sitzungen[iso] || []).map((e) => chip("unterricht", e.text)).join(""),
      aufgaben: osTodosAm(iso).map((t) => chip("aufgaben", t.text, "", t.erledigt ? "weg" : "")).join(""),
      privat: (o.privat[iso] || []).map((e) => chip("privat", e.text, "", e.erledigt ? "weg" : "")).join("")
    };
    return `<div role="button" tabindex="0" class="osspalte ${iso === heuteIso ? "heute" : ""} ${iso === ansicht.osTag ? "gewaehlt" : ""} ${fi ? "f-" + fi.typ : ""}" data-ostag="${iso}" aria-pressed="${iso === ansicht.osTag}">
      <span class="osspkopf"><b>${TAGE_LANG[wochentag(d) - 1].slice(0, 2)}</b><span>${d.getDate()}.${d.getMonth() + 1}.</span>${fi ? `<span class="osspfrei">${esc(fi.name)}</span>` : ""}</span>
      ${Object.keys(zellen).map((typ) => `<span class="oszelle os-${typ} ${zellen[typ] ? "" : "leer"}">${zellen[typ] ? symbol(OS_SYMBOL[typ]) : ""}${zellen[typ]}</span>`).join("")}</div>`;
  };

  v.innerHTML = `
    <div class="kalkopf">
      <button class="kpfeil" id="osZur" aria-label="vorige Woche">‹</button>
      <button class="kaltitel" id="osHeute" title="Zur aktuellen Woche">KW ${kalenderwoche(basis)} · ${kurzDatum(basis)}–${kurzDatum(plusTage(basis, 4))}</button>
      <button class="kpfeil" id="osVor" aria-label="nächste Woche">›</button>
    </div>
    ${OS_OUTLOOK.woche === dISO(basis) && OS_OUTLOOK.status ? `<div class="hinweis osstatus">${esc(OS_OUTLOOK.status)}</div>` : ""}
    ${offenFrueher.length ? `<button class="osoffen" id="osOffen">${offenFrueher.length} offene Aufgabe${offenFrueher.length === 1 ? "" : "n"} aus früheren Wochen ›</button>` : ""}
    <div id="osInhalt" class="oswoche ${schmal ? "schmal" : "breit"}">${tage.map(schmal ? spalteHtml : tagHtml).join("")}</div>
    ${schmal ? `<div class="osdetail">${tagHtml(ausISO(ansicht.osTag))}</div>` : ""}`;

  const neuZeichnen = () => renderOberstufe(v);
  const woche = (r) => { ansicht.osWoche = dISO(plusTage(basis, 7 * r)); ansicht.osEdit = ansicht.osNeu = null; neuZeichnen(); };
  $("#osZur").onclick = () => woche(-1);
  $("#osVor").onclick = () => woche(1);
  $("#osHeute").onclick = () => { ansicht.osWoche = ansicht.osTag = null; ansicht.osEdit = ansicht.osNeu = null; neuZeichnen(); };
  if ($("#osOffen")) $("#osOffen").onclick = () => { ansicht.todoKat = "oberstufe"; ansicht.todoKlasse = ""; ansicht.todoEdit = null; aktTab = "todo"; render(); scrollTo(0, 0); };
  if (typeof wischenEinrichten === "function" && !edit && !neu) wischenEinrichten($("#osInhalt"), woche);

  const liste = (typ, iso) => typ === "termine" ? (o.termine[iso] = o.termine[iso] || []) : typ === "unterricht" ? (o.sitzungen[iso] = o.sitzungen[iso] || []) : (o.privat[iso] = o.privat[iso] || []);
  const finden = (typ, iso, id) => typ === "aufgaben" ? todos().find((t) => t.id === id) : liste(typ, iso).find((e) => e.id === id);
  v.querySelectorAll("[data-ostag]").forEach((b) => (b.onclick = () => { ansicht.osTag = b.dataset.ostag; ansicht.osEdit = ansicht.osNeu = null; neuZeichnen(); }));
  v.querySelectorAll("[data-ostag]").forEach((b) => (b.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); b.click(); } }));
  v.querySelectorAll("[data-osneu]").forEach((b) => (b.onclick = () => { ansicht.osNeu = { typ: b.dataset.osneu, iso: b.dataset.iso }; ansicht.osEdit = null; neuZeichnen(); }));
  v.querySelectorAll("[data-osedit]").forEach((b) => (b.onclick = () => { ansicht.osEdit = { typ: b.dataset.osedit, iso: b.dataset.iso, id: b.dataset.id }; ansicht.osNeu = null; neuZeichnen(); }));
  v.querySelectorAll("[data-osabbr]").forEach((b) => (b.onclick = () => { ansicht.osEdit = ansicht.osNeu = null; neuZeichnen(); }));
  const speichernEintrag = (typ, iso, id, text) => {
    if (!text) return toast("Bitte einen Text eingeben.");
    if (id) { finden(typ, iso, id).text = text; ansicht.osEdit = null; }
    else if (typ === "aufgaben") todos().unshift({ id: uid(), text, faellig: iso, kategorie: osKategorie(), erledigt: false, angelegt: new Date().toISOString() });
    else liste(typ, iso).push({ id: uid(), text, erledigt: false });
    speichern(); neuZeichnen();
    if (!id) { const n = v.querySelector(`[data-oseing="${typ}"][data-iso="${iso}"]`); if (n) n.focus(); }
  };
  v.querySelectorAll("[data-osok]").forEach((b) => (b.onclick = () => {
    const inp = b.closest(".oseingabe").querySelector("input");
    speichernEintrag(b.dataset.osok, b.dataset.iso, b.dataset.id, inp.value.trim());
  }));
  v.querySelectorAll("[data-oseing]").forEach((inp) => (inp.onkeydown = (e) => {
    if (e.key === "Enter") { e.preventDefault(); speichernEintrag(inp.dataset.oseing, inp.dataset.iso, inp.dataset.id, inp.value.trim()); }
    if (e.key === "Escape") { ansicht.osEdit = ansicht.osNeu = null; neuZeichnen(); }
  }));
  v.querySelectorAll("[data-osweg]").forEach((b) => (b.onclick = () => {
    const { osweg: typ, iso, id } = b.dataset;
    if (typ === "aufgaben") daten.todos = todos().filter((t) => t.id !== id);
    else { const l = liste(typ, iso); l.splice(l.findIndex((e) => e.id === id), 1); }
    ansicht.osEdit = null; speichern(); neuZeichnen();
  }));
  v.querySelectorAll("[data-oshaken]").forEach((b) => (b.onclick = () => {
    const e = finden(b.dataset.oshaken, b.dataset.iso, b.dataset.id);
    e.erledigt = !e.erledigt;
    if (b.dataset.oshaken === "aufgaben") e.erledigtAm = e.erledigt ? new Date().toISOString() : undefined;
    speichern(); neuZeichnen();
  }));
  const f = v.querySelector(".oseingabe input");
  if (f) { f.focus(); f.closest(".ostag").scrollIntoView({ block: "nearest" }); }

  // Termine aus dem Outlook-Kalender einfügen
  const wocheIso = dISO(basis);
  if (OS_OUTLOOK.woche !== wocheIso) {
    OS_OUTLOOK.woche = wocheIso; OS_OUTLOOK.ev = null; OS_OUTLOOK.status = "";
    outlookTermine(basis, plusTage(basis, 5), true).then((ev) => {
      if (OS_OUTLOOK.woche !== wocheIso) return;
      if (ev === null) {
        OS_OUTLOOK.status = outlookFehler === "anmelden" ? "Outlook-Termine erscheinen, sobald du oben mit Microsoft angemeldet bist."
          : outlookFehler === "berechtigung" ? "Kein Zugriff auf den Outlook-Kalender. Bitte einmal abmelden und neu anmelden." : "Outlook-Termine konnten nicht geladen werden.";
      } else OS_OUTLOOK.ev = ev;
      if (aktTab === "oberstufe" && ansicht.osWoche === wocheIso && !ansicht.osEdit && !ansicht.osNeu) renderOberstufe(v);
    });
  }
}

// ---------- Einbindung ----------
const _renderV9 = render;
render = function () {
  if (aktTab === "oberstufe") {
    if (typeof endlosAufraeumen === "function") { endlosAufraeumen(); $("#view").classList.remove("endlos"); }
    renderAccount(); kopfzeile();
    document.body.classList.add("osbreit");
    return renderOberstufe($("#view"));
  }
  document.body.classList.remove("osbreit");
  return _renderV9();
};
const _zeigeTabV9 = zeigeTab;
zeigeTab = function (tab) {
  if (tab === "oberstufe") { ansicht.osWoche = ansicht.osTag = null; ansicht.osEdit = ansicht.osNeu = null; OS_OUTLOOK.woche = null; }
  return _zeigeTabV9(tab);
};
const _renderEinstellungenV9 = renderEinstellungen;
renderEinstellungen = function (v) {
  _renderEinstellungenV9(v);
  v.querySelectorAll(".hinweis").forEach((h) => { if (/^Version /.test(h.textContent)) h.textContent = "Version " + APP_VERSION_V10; });
};
