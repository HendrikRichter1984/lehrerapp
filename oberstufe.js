// LehrerApp v1.0 – Kachel „Oberstufenkoordination“: Wochenplanung nach dem Vorbild der OneNote-Arbeitsplanung
// Wochenraster: Mo–Fr nebeneinander, je Bereich eine farbige Zeile. Am Handy kompakt, der gewählte Tag steht ausführlich darunter.
// Je Tag (Mo–Fr): Termine · Unterricht (aus dem Stundenplan) + Sitzungen · Aufgaben Oberstufe (mit To Do verbunden) · Privat
"use strict";

const APP_VERSION_V10 = "1.6.2";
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
// Alle Aufgaben aus To Do, die an diesem Tag fällig sind; offene zuerst
const osTodosAm = (iso) => todos().filter((t) => t.faellig === iso).sort((a, b) => !!a.erledigt - !!b.erledigt || (a.angelegt || "").localeCompare(b.angelegt || ""));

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
  const offenFrueher = todos().filter((t) => !t.erledigt && t.faellig && t.faellig < dISO(basis));
  const ohneDatum = todos().filter((t) => !t.erledigt && !t.faellig);

  const eingabe = (typ, iso, wert = "", id = "") => `<div class="oseingabe"><input data-oseing="${typ}" data-iso="${iso}" data-id="${id}" value="${esc(wert)}" placeholder="${esc(OS_BEREICHE[typ].platzhalter)}" autocomplete="off">
    <div class="tdaktion">${id ? `<button class="klein gefahr" data-osweg="${typ}" data-iso="${iso}" data-id="${id}">Löschen</button>` : ""}<span></span><button class="klein" data-osabbr>Abbrechen</button><button class="klein primary" data-osok="${typ}" data-iso="${iso}" data-id="${id}">${id ? "Speichern" : "Hinzufügen"}</button></div></div>`;
  const istEdit = (typ, iso, id) => edit && edit.typ === typ && edit.iso === iso && edit.id === id;
  const istNeu = (typ, iso) => neu && neu.typ === typ && neu.iso === iso;

  // Klasse und Kategorie der Aufgabe; „Oberstufe“ versteht sich hier von selbst
  const aufgabenHerkunft = (t) => {
    const kl = klasseVon(t.klasseId), kat = t.kategorie && t.kategorie !== "oberstufe" ? kategorieName(t.kategorie) : "";
    return kl || kat ? `<span class="osherkunft">${kl ? klassenChip(kl) : ""}${esc(kat)}</span>` : "";
  };
  const textZeile = (typ, iso, e) => istEdit(typ, iso, e.id) ? `<li>${eingabe(typ, iso, e.text, e.id)}</li>`
    : `<li><button class="ostext" data-osedit="${typ}" data-iso="${iso}" data-id="${e.id}">${esc(e.text)}</button></li>`;
  const hakenZeile = (typ, iso, e) => istEdit(typ, iso, e.id) ? `<li>${eingabe(typ, iso, e.text, e.id)}</li>`
    : `<li class="oshaken ${e.erledigt ? "erledigt" : ""}"><button class="osrund" data-oshaken="${typ}" data-iso="${iso}" data-id="${e.id}" aria-label="erledigt">${e.erledigt ? "✓" : ""}</button>
        <button class="ostext" data-osedit="${typ}" data-iso="${iso}" data-id="${e.id}">${esc(e.text)}${typ === "aufgaben" ? aufgabenHerkunft(e) : ""}</button></li>`;
  const typen = Object.keys(OS_BEREICHE);
  const outlookAm = (d) => OS_OUTLOOK.woche === dISO(basis) && OS_OUTLOOK.ev ? kalTermineAm(OS_OUTLOOK.ev, d) : kalTermineAm([], d);
  const unterrichtAm = (d) => daten.kalender ? stundenAm(d) : [];
  const zeilenTitel = (typ) => `<div class="oszeile os-${typ}">${symbol(OS_SYMBOL[typ])}<span>${OS_BEREICHE[typ].titel}</span></div>`;

  // Einträge eines Feldes; Unterrichtsstunden öffnen die echte Stunde
  const eintraege = {
    termine: (d, iso) => outlookAm(d).map((e) => {
      const attr = gespAttribut(e), tag = attr ? "button" : "div";
      return `<li><${tag} class="osoutlook" ${attr} ${attr ? `title="${e.gespraech ? "Protokoll öffnen" : "Gespräch protokollieren"}"` : ""}><span class="oszeit">${e.ganztag ? "ganztägig" : esc(gespZeit(e))}</span><span>${e.gespraech ? "💬 " : ""}${esc(e.titel)}${e.ort ? ` <i>${esc(e.ort)}</i>` : ""}</span></${tag}></li>`;
    }).join("")
      + (o.termine[iso] || []).map((e) => textZeile("termine", iso, e)).join(""),
    unterricht: (d, iso) => unterrichtAm(d).map((s) =>
      `<li><button class="osstunde ${s.info.ausfall ? "ausfall" : ""}" data-osstunde="${esc(s.key)}" data-iso="${iso}" title="Stunde öffnen"><span class="osnr">${esc(String(s.nr || s.von))}.</span> ${stundenChip(s)}${stundenThema(s) ? ` <i>${esc(stundenThema(s))}</i>` : ""}</button></li>`).join("")
      + (o.sitzungen[iso] || []).map((e) => textZeile("unterricht", iso, e)).join(""),
    aufgaben: (d, iso) => osTodosAm(iso).map((t) => hakenZeile("aufgaben", iso, t)).join(""),
    privat: (d, iso) => (o.privat[iso] || []).map((e) => hakenZeile("privat", iso, e)).join("")
  };
  // Ein Klick auf eine freie Stelle des Feldes legt dort etwas Neues an
  const feld = (typ, d) => {
    const iso = dISO(d), inhalt = eintraege[typ](d, iso);
    return `<div class="osfeld os-${typ} ${iso === heuteIso ? "heute" : ""}" data-osfeld="${typ}" data-iso="${iso}" tabindex="0" role="group"
      aria-label="${OS_BEREICHE[typ].titel}, ${TAGE_LANG[wochentag(d) - 1]}: Eingabetaste legt einen Eintrag an">${inhalt || istNeu(typ, iso)
      ? `<ul>${inhalt}${istNeu(typ, iso) ? `<li>${eingabe(typ, iso)}</li>` : ""}</ul>` : ""}${istNeu(typ, iso) ? "" : `<span class="osleer">Eintragen …</span>`}</div>`;
  };

  // Handy: Raster nur zum Überblicken, Antippen wählt den Tag
  const wochenTage = tage.map(dISO);
  if (!wochenTage.includes(ansicht.osTag)) ansicht.osTag = wochenTage.includes(heuteIso) ? heuteIso : wochenTage[0];
  const chip = (text, vor = "", kl = "") => `<span class="oschip ${kl}">${vor ? `<small>${esc(vor)}</small>` : ""}${esc(text)}</span>`;
  const kurz = {
    termine: (d, iso) => outlookAm(d).map((e) => chip(e.titel, e.ganztag ? "" : e.von)).join("") + (o.termine[iso] || []).map((e) => chip(e.text)).join(""),
    unterricht: (d, iso) => unterrichtAm(d).map((s) => chip(stundenName(s), String(s.nr || s.von) + ".", "stunde " + (s.info.ausfall ? "weg " : "") + klassenFarbKlasse(klasseVon(s.klasseId)))).join("")
      + (o.sitzungen[iso] || []).map((e) => chip(e.text)).join(""),
    aufgaben: (d, iso) => osTodosAm(iso).map((t) => chip(t.text, "", t.erledigt ? "weg" : "")).join(""),
    privat: (d, iso) => (o.privat[iso] || []).map((e) => chip(e.text, "", e.erledigt ? "weg" : "")).join("")
  };
  const kurzFeld = (typ, d) => {
    const iso = dISO(d);
    return `<div class="osfeld kurz os-${typ} ${iso === ansicht.osTag ? "gewaehlt" : ""}" data-ostag="${iso}">${kurz[typ](d, iso)}</div>`;
  };
  const tagKopf = (d) => {
    const iso = dISO(d), fi = freiInfo(iso), name = TAGE_LANG[wochentag(d) - 1];
    const innen = `<b>${name.slice(0, 2)}${schmal ? "" : `<i class="oslang">${name.slice(2)}</i>`}</b><span>${schmal ? `${d.getDate()}.` : kurzDatum(d)}</span>${fi && !schmal ? `<span class="osfrei">${esc(kurzName(fi.name))}</span>` : ""}`, tipp = fi ? `title="${esc(fi.name)}"` : "";
    const klasse = `oskopf ${iso === heuteIso ? "heute" : ""} ${fi ? "frei" : ""}`;
    return schmal ? `<button class="${klasse} ${iso === ansicht.osTag ? "gewaehlt" : ""}" data-ostag="${iso}" aria-pressed="${iso === ansicht.osTag}" ${tipp}>${innen}</button>` : `<div class="${klasse}" ${tipp}>${innen}</div>`;
  };
  const wahl = ausISO(ansicht.osTag);

  v.innerHTML = `
    <div class="kalkopf">
      <button class="kpfeil" id="osZur" aria-label="vorige Woche">‹</button>
      <button class="kaltitel" id="osHeute" title="Zur aktuellen Woche">KW ${kalenderwoche(basis)} · ${kurzDatum(basis)}–${kurzDatum(plusTage(basis, 4))}</button>
      <button class="kpfeil" id="osVor" aria-label="nächste Woche">›</button>
    </div>
    ${OS_OUTLOOK.woche === dISO(basis) && OS_OUTLOOK.status ? `<div class="hinweis osstatus">${esc(OS_OUTLOOK.status)}</div>` : ""}
    ${offenFrueher.length || ohneDatum.length ? `<button class="osoffen ${offenFrueher.length ? "" : "ruhig"}" id="osOffen">Offen in To Do: ${[offenFrueher.length ? `${offenFrueher.length} aus früheren Wochen` : "", ohneDatum.length ? `${ohneDatum.length} ohne Datum` : ""].filter(Boolean).join(" · ")} ›</button>` : ""}
    <div id="osInhalt" class="osraster ${schmal ? "schmal" : ""}">${schmal ? "" : "<div></div>"}${tage.map(tagKopf).join("")}
      ${typen.map((typ) => zeilenTitel(typ) + tage.map((d) => (schmal ? kurzFeld : feld)(typ, d)).join("")).join("")}</div>
    ${schmal ? `<section class="osdetail"><h2>${TAGE_LANG[wochentag(wahl) - 1]}, ${kurzDatum(wahl)}${freiInfo(ansicht.osTag) ? ` · ${esc(freiInfo(ansicht.osTag).name)}` : ""}</h2>
      ${typen.map((typ) => zeilenTitel(typ) + feld(typ, wahl)).join("")}</section>` : ""}`;
  const neuZeichnen = () => renderOberstufe(v);
  const woche = (r) => { ansicht.osWoche = dISO(plusTage(basis, 7 * r)); ansicht.osEdit = ansicht.osNeu = null; neuZeichnen(); };
  $("#osZur").onclick = () => woche(-1);
  $("#osVor").onclick = () => woche(1);
  $("#osHeute").onclick = () => { ansicht.osWoche = ansicht.osTag = null; ansicht.osEdit = ansicht.osNeu = null; neuZeichnen(); };
  if ($("#osOffen")) $("#osOffen").onclick = () => { ansicht.todoKat = ""; ansicht.todoKlasse = ""; ansicht.todoEdit = null; aktTab = "todo"; render(); scrollTo(0, 0); };
  if (typeof wischenEinrichten === "function" && !edit && !neu) wischenEinrichten($("#osInhalt"), woche);

  const liste = (typ, iso) => typ === "termine" ? (o.termine[iso] = o.termine[iso] || []) : typ === "unterricht" ? (o.sitzungen[iso] = o.sitzungen[iso] || []) : (o.privat[iso] = o.privat[iso] || []);
  const finden = (typ, iso, id) => typ === "aufgaben" ? todos().find((t) => t.id === id) : liste(typ, iso).find((e) => e.id === id);
  v.querySelectorAll("[data-ostag]").forEach((b) => (b.onclick = () => { ansicht.osTag = b.dataset.ostag; offenesSichern(); ansicht.osEdit = ansicht.osNeu = null; neuZeichnen(); }));
  const ablegen = (typ, iso, id, text) => {
    if (id) finden(typ, iso, id).text = text;
    else if (typ === "aufgaben") todos().unshift({ id: uid(), text, faellig: iso, kategorie: osKategorie(), erledigt: false, angelegt: new Date().toISOString() });
    else liste(typ, iso).push({ id: uid(), text, erledigt: false });
    speichern();
  };
  // Wer mitten im Schreiben woanders hinklickt, verliert den Text nicht
  const offenesSichern = () => {
    const i = v.querySelector(".oseingabe input"), text = i ? i.value.trim() : "";
    if (text && i.value !== i.defaultValue) ablegen(i.dataset.oseing, i.dataset.iso, i.dataset.id, text);
  };
  v.querySelectorAll("[data-osfeld]").forEach((f) => {
    const anlegen = () => {
      if (istNeu(f.dataset.osfeld, f.dataset.iso)) return $(".oseingabe input", f).focus();
      offenesSichern();
      ansicht.osNeu = { typ: f.dataset.osfeld, iso: f.dataset.iso }; ansicht.osEdit = null; neuZeichnen();
    };
    f.onclick = (e) => { if (!e.target.closest("button, a, .oseingabe")) anlegen(); };
    f.onkeydown = (e) => { if (e.target === f && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); anlegen(); } };
  });
  // Gespräche und Termine öffnen das Protokoll
  gespBinden(v);
  v.querySelectorAll("[data-gesp], [data-termin]").forEach((b) => { const auf = b.onclick; b.onclick = () => { offenesSichern(); ansicht.osEdit = ansicht.osNeu = null; auf(); }; });
  v.querySelectorAll("[data-osstunde]").forEach((b) => (b.onclick = () => {
    offenesSichern(); ansicht.osEdit = ansicht.osNeu = null;
    ansicht.kalSeite = { stunde: b.dataset.osstunde, datum: b.dataset.iso }; ansicht.kalRueck = "__oberstufe";
    aktTab = "kalender"; aktKlasse = null; render(); scrollTo(0, 0);
  }));
  v.querySelectorAll("[data-osedit]").forEach((b) => (b.onclick = () => { offenesSichern(); ansicht.osEdit = { typ: b.dataset.osedit, iso: b.dataset.iso, id: b.dataset.id }; ansicht.osNeu = null; neuZeichnen(); }));
  v.querySelectorAll("[data-osabbr]").forEach((b) => (b.onclick = () => { ansicht.osEdit = ansicht.osNeu = null; neuZeichnen(); }));
  const speichernEintrag = (typ, iso, id, text) => {
    if (!text) return toast("Bitte einen Text eingeben.");
    ablegen(typ, iso, id, text);
    if (id) ansicht.osEdit = null;
    neuZeichnen();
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
    offenesSichern(); ansicht.osEdit = ansicht.osNeu = null;
    const e = finden(b.dataset.oshaken, b.dataset.iso, b.dataset.id);
    e.erledigt = !e.erledigt;
    if (b.dataset.oshaken === "aufgaben") e.erledigtAm = e.erledigt ? new Date().toISOString() : undefined;
    speichern(); neuZeichnen();
  }));
  const f = v.querySelector(".oseingabe input");
  if (f) { f.focus(); f.closest(".osfeld").scrollIntoView({ block: "nearest" }); }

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
