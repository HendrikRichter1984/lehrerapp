// LehrerApp v0.9 – To Do mit Fälligkeit, Klasse und Anlegen aus einer Stunde
"use strict";

const APP_VERSION_V9 = "0.9.2";

// ---------- Daten und Hilfen ----------
// Kategorien; Aufgaben ohne (bekannte) Kategorie stehen unter „Ohne Kategorie“
const TODO_KATEGORIEN = [["korrektur", "Korrektur"], ["ueberwachen", "Überwachen"], ["lehrer", "Für Lehrer"], ["mittelfristig", "Mittelfristig"]];
// Aufgabe: { id, text, erledigt, kat?, faellig?: "YYYY-MM-DD", klasseId?, stunde?: {key, datum}, angelegt, erledigtAm? }
function todosAm(iso) { return todos().filter((t) => !t.erledigt && t.faellig === iso); }
function todosDerKlasse(id) { return todos().filter((t) => !t.erledigt && t.klasseId === id); }
const heuteIso = () => dISO(new Date());
function faelligText(t) {
  if (!t.faellig) return "";
  const h = new Date(), d = ausISO(t.faellig), tage = Math.round((d - new Date(h.getFullYear(), h.getMonth(), h.getDate())) / 86400000);
  if (tage < 0) return tage === -1 ? "seit gestern" : `seit ${kurzDatum(d)}`;
  if (tage === 0) return "heute";
  if (tage === 1) return "morgen";
  if (tage < 7) return TAGE[wochentag(d) - 1] + " " + kurzDatum(d);
  return kurzDatum(d) + d.getFullYear();
}
const ueberfaellig = (t) => !t.erledigt && t.faellig && t.faellig < heuteIso();
// Letzter Schultag vor einem Datum (für „+ To Do“ aus einer Stunde)
function vorherigerSchultag(iso) {
  let d = plusTage(ausISO(iso), -1);
  for (let i = 0; i < 30 && (wochentag(d) > 5 || freiGrund(dISO(d))); i++) d = plusTage(d, -1);
  return dISO(d);
}
// Darstellung im Kalender und bei „Aktueller Unterricht“
function todoKalHtml(t, klasse = "kev td") {
  const kl = t.klasseId ? daten.klassen.find((k) => k.id === t.klasseId) : null;
  return `<button class="${klasse} todoeintrag" data-todo="${esc(t.id)}"><span class="tdkasten">☐</span><span class="tdtext">${esc(t.text)}</span>${kl ? `<span class="hinweis">${esc(kl.name)}</span>` : ""}</button>`;
}
function todoOeffnen(id) {
  ansicht.todoEdit = id; aktTab = "todo"; aktKlasse = null; ansicht.kalSeite = null;
  render(); scrollTo(0, 0);
}

// ---------- Eingabeformular (neu und bearbeiten) ----------
function todoFormularHtml(t = {}, mitKlasse = true) {
  return `<div class="todoform">
    <input class="tfText" placeholder="Aufgabe …" value="${esc(t.text || "")}" autocomplete="off">
    <div class="tfkats" role="group" aria-label="Kategorie">${TODO_KATEGORIEN.map(([id, n]) => `<button type="button" data-tfkat="${id}" aria-pressed="${id === t.kat}">${n}</button>`).join("")}</div>
    <div class="tfzeile">
      <label class="tfdatum"><span>fällig</span><input type="date" class="tfDatum" value="${esc(t.faellig || "")}"></label>
      ${mitKlasse ? `<select class="tfKlasse" aria-label="Klasse"><option value="">ohne Klasse</option>${daten.klassen.map((k) => `<option value="${esc(k.id)}" ${k.id === t.klasseId ? "selected" : ""}>${esc(k.name)}</option>`).join("")}</select>` : ""}
    </div>
  </div>`;
}
function todoFormularLesen(el) {
  return {
    text: $(".tfText", el).value.trim(),
    kat: $('[data-tfkat][aria-pressed="true"]', el)?.dataset.tfkat,
    faellig: $(".tfDatum", el).value || undefined,
    klasseId: $(".tfKlasse", el) ? ($(".tfKlasse", el).value || undefined) : undefined
  };
}

// Kategorie wählen; erneutes Tippen hebt die Wahl auf (gilt für alle Aufgabenformulare)
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-tfkat]"); if (!b) return;
  const an = b.getAttribute("aria-pressed") !== "true";
  b.parentElement.querySelectorAll("[data-tfkat]").forEach((x) => x.setAttribute("aria-pressed", an && x === b));
});

// ---------- To-Do-Ansicht ----------
renderTodo = function (v) {
  const liste = todos();
  const offen = liste.filter((t) => !t.erledigt).sort((a, b) => (a.faellig || "9999").localeCompare(b.faellig || "9999") || (b.angelegt || "").localeCompare(a.angelegt || ""));
  const erledigt = liste.filter((t) => t.erledigt).sort((a, b) => (b.erledigtAm || "").localeCompare(a.erledigtAm || ""));
  const filterKlasse = ansicht.todoKlasse || "";
  const sichtbar = filterKlasse ? offen.filter((t) => t.klasseId === filterKlasse) : offen;
  // Nach Kategorie gruppiert, darin nach Fälligkeit sortiert
  const gruppe = (t) => TODO_KATEGORIEN.find(([id]) => id === t.kat)?.[1] || "Ohne Kategorie";
  const reihenfolge = [...TODO_KATEGORIEN.map(([, n]) => n), "Ohne Kategorie"];
  const zeile = (t) => {
    if (ansicht.todoEdit === t.id) return `<li class="todozeile bearbeiten" data-id="${t.id}">${todoFormularHtml(t)}
      <div class="zeile" style="margin-top:6px"><button class="klein primary" data-tdok="${t.id}">Speichern</button><button class="klein" data-tdabbr>Abbrechen</button><button class="klein gefahr" data-weg="${t.id}" style="margin-left:auto">Löschen</button></div></li>`;
    const kl = t.klasseId ? daten.klassen.find((k) => k.id === t.klasseId) : null;
    const meta = [t.faellig ? `<span class="${ueberfaellig(t) ? "tdrot" : ""}">${esc(faelligText(t))}</span>` : "", kl ? esc(kl.name) : "", t.stunde ? "aus Stunde" : ""].filter(Boolean).join(" · ");
    return `<li class="todozeile ${t.erledigt ? "erledigt" : ""}">
      <input type="checkbox" class="tdcheck" data-haken="${t.id}" ${t.erledigt ? "checked" : ""} aria-label="erledigt">
      <button class="tdinhalt" data-edit="${t.id}"><span class="tdtext">${esc(t.text)}</span>${meta ? `<span class="hinweis tdmeta">${meta}</span>` : ""}</button></li>`;
  };
  let gruppen = "";
  reihenfolge.forEach((g) => {
    const teil = sichtbar.filter((t) => gruppe(t) === g);
    if (teil.length) gruppen += `<div class="ksueber">${g}<span>${teil.length}</span></div><ul class="todoliste">${teil.map(zeile).join("")}</ul>`;
  });
  v.innerHTML = `
    <div class="todoneu karte" id="tdNeu">${todoFormularHtml({ klasseId: filterKlasse || undefined, kat: ansicht.todoKat })}
      <div class="zeile rechts" style="margin-top:6px"><button class="primary klein" id="tdPlus">Hinzufügen</button></div></div>
    ${daten.klassen.length ? `<div class="zeile tdfilter"><select id="tdFilter" aria-label="Filter"><option value="">Alle Klassen</option>${daten.klassen.map((k) => `<option value="${esc(k.id)}" ${k.id === filterKlasse ? "selected" : ""}>${esc(k.name)}</option>`).join("")}</select></div>` : ""}
    ${gruppen || `<div class="karte leer">Keine offenen Aufgaben.</div>`}
    ${erledigt.length ? `<details class="ksmehr"><summary>Erledigt (${erledigt.length})</summary><ul class="todoliste">${erledigt.map(zeile).join("")}</ul>
      <div class="zeile rechts"><button class="klein" id="tdAufr">Erledigte löschen</button></div></details>` : ""}`;

  const neu = $("#tdNeu");
  const hinzufuegen = () => {
    const w = todoFormularLesen(neu); if (!w.text) return toast("Bitte eine Aufgabe eingeben.");
    liste.unshift({ id: uid(), ...w, erledigt: false, angelegt: new Date().toISOString() });
    ansicht.todoKat = w.kat;
    speichern(); renderTodo(v); $(".tfText", $("#tdNeu")).focus();
  };
  $("#tdPlus").onclick = hinzufuegen;
  $(".tfText", neu).onkeydown = (e) => { if (e.key === "Enter") { e.preventDefault(); hinzufuegen(); } };
  if ($("#tdFilter")) $("#tdFilter").onchange = (e) => { ansicht.todoKlasse = e.target.value; renderTodo(v); };
  v.querySelectorAll("[data-haken]").forEach((c) => (c.onchange = () => {
    const t = liste.find((x) => x.id === c.dataset.haken); t.erledigt = c.checked; t.erledigtAm = c.checked ? new Date().toISOString() : undefined;
    speichern(); setTimeout(() => renderTodo(v), 250);
  }));
  v.querySelectorAll("[data-edit]").forEach((b) => (b.onclick = () => { ansicht.todoEdit = b.dataset.edit; renderTodo(v); }));
  v.querySelectorAll("[data-tdabbr]").forEach((b) => (b.onclick = () => { ansicht.todoEdit = null; renderTodo(v); }));
  v.querySelectorAll("[data-tdok]").forEach((b) => (b.onclick = () => {
    const t = liste.find((x) => x.id === b.dataset.tdok), w = todoFormularLesen(b.closest("li"));
    if (!w.text) return toast("Bitte eine Aufgabe eingeben.");
    Object.assign(t, w); ansicht.todoEdit = null; speichern(); renderTodo(v);
  }));
  v.querySelectorAll("[data-weg]").forEach((b) => (b.onclick = () => { daten.todos = liste.filter((x) => x.id !== b.dataset.weg); ansicht.todoEdit = null; speichern(); renderTodo(v); }));
  if ($("#tdAufr")) $("#tdAufr").onclick = () => { daten.todos = liste.filter((x) => !x.erledigt); speichern(); renderTodo(v); };
  const offenEl = v.querySelector(".todozeile.bearbeiten");
  if (offenEl) { offenEl.scrollIntoView({ block: "center" }); $(".tfText", offenEl).focus(); }
};

// ---------- Aus einer Stunde heraus anlegen ----------
const _renderStundeDetailV8 = renderStundeDetail;
renderStundeDetail = async function (v, key, datumIso) {
  const r = await _renderStundeDetailV8(v, key, datumIso);
  const mat = $("#dMat", v);
  if (!mat) return r;
  const s = stundeFinden(key, datumIso);
  const vorhanden = todos().filter((t) => t.stunde && (t.stunde.key === s?.key) && !t.erledigt);
  mat.insertAdjacentHTML("afterend", `<div class="tdstunde">
    ${vorhanden.map((t) => `<div class="hinweis">☐ ${esc(t.text)}${t.faellig ? " · " + esc(faelligText(t)) : ""}</div>`).join("")}
    <button class="klein" id="dTodo" type="button">+ To Do</button><div id="dTodoBox"></div></div>`);
  $("#dTodo", v).onclick = () => {
    const box = $("#dTodoBox", v);
    if (box.innerHTML) { box.innerHTML = ""; return; }
    const vorschlag = $("#dMat", v).value.trim() ? "Material vorbereiten: " + $("#dMat", v).value.trim() : ($("#dThema", v).value.trim() ? "Vorbereiten: " + $("#dThema", v).value.trim() : "");
    box.innerHTML = `<div class="vorschlag">${todoFormularHtml({ text: vorschlag, faellig: vorherigerSchultag(datumIso) }, false)}
      <div class="zeile" style="margin-top:6px"><button class="klein primary" id="dTodoOk" type="button">Aufgabe anlegen</button><button class="klein" id="dTodoAbbr" type="button">Abbrechen</button></div></div>`;
    $(".tfText", box).focus();
    $("#dTodoAbbr", v).onclick = () => (box.innerHTML = "");
    $("#dTodoOk", v).onclick = () => {
      const w = todoFormularLesen(box); if (!w.text) return toast("Bitte eine Aufgabe eingeben.");
      todos().unshift({ id: uid(), text: w.text, kat: w.kat, faellig: w.faellig, klasseId: s?.klasseId || undefined, stunde: s ? { key: s.key, datum: s.datum } : undefined, erledigt: false, angelegt: new Date().toISOString() });
      speichern(); toast("Aufgabe angelegt");
      box.innerHTML = "";
      $("#dTodo", v).insertAdjacentHTML("beforebegin", `<div class="hinweis">☐ ${esc(w.text)}${w.faellig ? " · " + esc(faelligText({ faellig: w.faellig })) : ""}</div>`);
    };
  };
  return r;
};

// ---------- In der Klasse: offene Aufgaben über den Stunden ----------
const _renderKlasseV8 = renderKlasse;
renderKlasse = async function (v, k) {
  const r = await _renderKlasseV8(v, k);
  if (k && ansicht.klasseTab === "stunden" && $("#kInhalt", v)) {
    const offen = todosDerKlasse(k.id).sort((a, b) => (a.faellig || "9999").localeCompare(b.faellig || "9999"));
    const html = `<div class="ksblock"><div class="ksueber">Aufgaben <span><button class="linkknopf" id="ktdNeu">+ neu</button></span></div>
      ${offen.length ? `<ul class="ksliste">${offen.map((t) => `<li><button class="kszeile" data-todo="${esc(t.id)}"><span class="ksdatum ${ueberfaellig(t) ? "tdrot" : ""}">${esc(faelligText(t) || "–")}</span><span class="ksthema">☐ ${esc(t.text)}</span></button></li>`).join("")}</ul>` : ""}</div>`;
    $("#kInhalt", v).insertAdjacentHTML("afterbegin", html);
    v.querySelectorAll("#kInhalt [data-todo]").forEach((b) => (b.onclick = () => todoOeffnen(b.dataset.todo)));
    $("#ktdNeu", v).onclick = () => { ansicht.todoKlasse = k.id; ansicht.todoEdit = null; aktTab = "todo"; aktKlasse = null; render(); scrollTo(0, 0); };
  }
  return r;
};

// Version anzeigen
const _renderEinstellungenV8 = renderEinstellungen;
renderEinstellungen = function (v) {
  _renderEinstellungenV8(v);
  v.querySelectorAll(".hinweis").forEach((h) => { if (/^Version /.test(h.textContent)) h.textContent = "Version " + APP_VERSION_V9; });
};
// Beim Öffnen über die Kachel ohne Filter und ohne offene Bearbeitung starten
const _zeigeTabV8 = zeigeTab;
zeigeTab = function (tab) {
  if (tab === "todo") { ansicht.todoEdit = null; ansicht.todoKlasse = ""; }
  return _zeigeTabV8(tab);
};
