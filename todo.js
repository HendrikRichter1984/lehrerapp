// LehrerApp v0.9 – To Do mit Fälligkeit, Klasse und Anlegen aus einer Stunde
"use strict";

const APP_VERSION_V9 = "0.9.2";

// ---------- Daten und Hilfen ----------
// Aufgabe: { id, text, erledigt, faellig?: "YYYY-MM-DD", klasseId?, stunde?: {key, datum}, angelegt, erledigtAm? }
// Kategorien, frei erweiterbar
const STANDARD_KATEGORIEN = [{ id: "mittelfristig", name: "Mittelfristig" }, { id: "kollegen", name: "Für Kollegen" }];
function kategorien() {
  if (!daten.todoKategorien) daten.todoKategorien = STANDARD_KATEGORIEN.map((k) => ({ ...k }));
  return daten.todoKategorien;
}
const kategorieName = (id) => kategorien().find((k) => k.id === id)?.name || "";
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
    <div class="tfzeile">
      <label class="tfdatum"><span>fällig</span><input type="date" class="tfDatum" value="${esc(t.faellig || "")}"></label>
      <select class="tfKat" aria-label="Kategorie"><option value="">ohne Kategorie</option>${kategorien().map((k) => `<option value="${esc(k.id)}" ${k.id === t.kategorie ? "selected" : ""}>${esc(k.name)}</option>`).join("")}</select>
      ${mitKlasse ? `<select class="tfKlasse" aria-label="Klasse"><option value="">ohne Klasse</option>${daten.klassen.map((k) => `<option value="${esc(k.id)}" ${k.id === t.klasseId ? "selected" : ""}>${esc(k.name)}</option>`).join("")}</select>` : ""}
    </div>
  </div>`;
}
function todoFormularLesen(el) {
  return {
    text: $(".tfText", el).value.trim(),
    faellig: $(".tfDatum", el).value || undefined,
    klasseId: $(".tfKlasse", el) ? ($(".tfKlasse", el).value || undefined) : undefined,
    kategorie: $(".tfKat", el) ? ($(".tfKat", el).value || undefined) : undefined
  };
}

// ---------- To-Do-Ansicht ----------
renderTodo = function (v) {
  const liste = todos();
  const offen = liste.filter((t) => !t.erledigt).sort((a, b) => (a.faellig || "9999").localeCompare(b.faellig || "9999") || (b.angelegt || "").localeCompare(a.angelegt || ""));
  const erledigt = liste.filter((t) => t.erledigt).sort((a, b) => (b.erledigtAm || "").localeCompare(a.erledigtAm || ""));
  const filterKlasse = ansicht.todoKlasse || "";
  const filterKat = ansicht.todoKat || "";
  const sichtbar = offen.filter((t) => (!filterKlasse || t.klasseId === filterKlasse) && (!filterKat || (filterKat === "__ohne" ? !t.kategorie : t.kategorie === filterKat)));
  const gruppe = (t) => !t.faellig ? "Ohne Datum" : ueberfaellig(t) ? "Überfällig" : t.faellig === heuteIso() ? "Heute" : t.faellig <= dISO(plusTage(new Date(), 7)) ? "Nächste 7 Tage" : "Später";
  const reihenfolge = ["Überfällig", "Heute", "Nächste 7 Tage", "Später", "Ohne Datum"];
  const zeile = (t) => {
    if (ansicht.todoEdit === t.id) return `<li class="todozeile bearbeiten" data-id="${t.id}">${todoFormularHtml(t)}
      <div class="zeile" style="margin-top:6px"><button class="klein primary" data-tdok="${t.id}">Speichern</button><button class="klein" data-tdabbr>Abbrechen</button><button class="klein gefahr" data-weg="${t.id}" style="margin-left:auto">Löschen</button></div></li>`;
    const kl = t.klasseId ? daten.klassen.find((k) => k.id === t.klasseId) : null;
    const meta = [t.faellig ? `<span class="${ueberfaellig(t) ? "tdrot" : ""}">${esc(faelligText(t))}</span>` : "", !filterKat && t.kategorie && kategorieName(t.kategorie) ? `<span class="tdkat">${esc(kategorieName(t.kategorie))}</span>` : "", kl ? esc(kl.name) : "", t.stunde ? "aus Stunde" : ""].filter(Boolean).join(" · ");
    return `<li class="todozeile ${t.erledigt ? "erledigt" : ""}">
      <input type="checkbox" class="tdcheck" data-haken="${t.id}" ${t.erledigt ? "checked" : ""} aria-label="erledigt">
      <button class="tdinhalt" data-edit="${t.id}"><span class="tdtext">${esc(t.text)}</span>${meta ? `<span class="hinweis tdmeta">${meta}</span>` : ""}</button></li>`;
  };
  let gruppen = "";
  reihenfolge.forEach((g) => {
    const teil = sichtbar.filter((t) => gruppe(t) === g);
    if (teil.length) gruppen += `<div class="ksueber ${g === "Überfällig" ? "tdrot" : ""}">${g}</div><ul class="todoliste">${teil.map(zeile).join("")}</ul>`;
  });
  const anzahl = (id) => offen.filter((t) => (id === "__ohne" ? !t.kategorie : t.kategorie === id)).length;
  const chips = [["", "Alle", offen.length], ...kategorien().map((k) => [k.id, k.name, anzahl(k.id)])];
  if (offen.some((t) => !t.kategorie) && kategorien().length) chips.push(["__ohne", "Ohne", anzahl("__ohne")]);
  v.innerHTML = `
    <div class="tdchips"><button class="tdchip tdkatset ${ansicht.todoKatEdit ? "aktiv" : ""}" id="tdKatSet" aria-label="Kategorien bearbeiten">⚙</button>
      ${chips.map(([id, name, n]) => `<button class="tdchip ${id === filterKat ? "aktiv" : ""}" data-kat="${esc(id)}">${esc(name)}${n ? ` <span>${n}</span>` : ""}</button>`).join("")}</div>
    ${ansicht.todoKatEdit ? `<div class="karte tdkatbox">
      <div class="ksueber">Kategorien</div>
      ${kategorien().map((k) => `<div class="zeile tdkatzeile"><input value="${esc(k.name)}" data-katname="${esc(k.id)}"><button class="klein gefahr" data-katweg="${esc(k.id)}" aria-label="löschen">✕</button></div>`).join("")}
      <div class="zeile tdkatzeile"><input id="tdKatNeu" placeholder="Neue Kategorie …"><button class="klein primary" id="tdKatPlus">+</button></div>
      <div class="zeile rechts"><button class="klein" id="tdKatFertig">Fertig</button></div>
    </div>` : ""}
    <div class="todoneu karte" id="tdNeu">${todoFormularHtml({ klasseId: filterKlasse || undefined, kategorie: filterKat && filterKat !== "__ohne" ? filterKat : undefined })}
      <div class="zeile rechts" style="margin-top:6px"><button class="primary klein" id="tdPlus">Hinzufügen</button></div></div>
    ${daten.klassen.length ? `<div class="zeile tdfilter"><select id="tdFilter" aria-label="Filter"><option value="">Alle Klassen</option>${daten.klassen.map((k) => `<option value="${esc(k.id)}" ${k.id === filterKlasse ? "selected" : ""}>${esc(k.name)}</option>`).join("")}</select></div>` : ""}
    ${gruppen || `<div class="karte leer">Keine offenen Aufgaben.</div>`}
    ${erledigt.length ? `<details class="ksmehr"><summary>Erledigt (${erledigt.length})</summary><ul class="todoliste">${erledigt.map(zeile).join("")}</ul>
      <div class="zeile rechts"><button class="klein" id="tdAufr">Erledigte löschen</button></div></details>` : ""}`;

  const neu = $("#tdNeu");
  const hinzufuegen = () => {
    const w = todoFormularLesen(neu); if (!w.text) return toast("Bitte eine Aufgabe eingeben.");
    liste.unshift({ id: uid(), ...w, erledigt: false, angelegt: new Date().toISOString() });
    speichern(); renderTodo(v); $(".tfText", $("#tdNeu")).focus();
  };
  $("#tdPlus").onclick = hinzufuegen;
  $(".tfText", neu).onkeydown = (e) => { if (e.key === "Enter") { e.preventDefault(); hinzufuegen(); } };
  v.querySelectorAll("[data-kat]").forEach((b) => (b.onclick = () => { ansicht.todoKat = b.dataset.kat; renderTodo(v); }));
  $("#tdKatSet").onclick = () => { ansicht.todoKatEdit = !ansicht.todoKatEdit; renderTodo(v); };
  if (ansicht.todoKatEdit) {
    v.querySelectorAll("[data-katname]").forEach((i) => (i.onchange = () => {
      const k = kategorien().find((x) => x.id === i.dataset.katname); const n = i.value.trim();
      if (n) { k.name = n; speichern(); } else i.value = k.name;
    }));
    v.querySelectorAll("[data-katweg]").forEach((b) => (b.onclick = () => {
      const k = kategorien().find((x) => x.id === b.dataset.katweg), n = todos().filter((t) => t.kategorie === k.id).length;
      if (!confirm(`Kategorie „${k.name}“ löschen?${n ? ` ${n} Aufgabe${n === 1 ? "" : "n"} bleiben erhalten, nur ohne Kategorie.` : ""}`)) return;
      daten.todoKategorien = kategorien().filter((x) => x !== k);
      todos().forEach((t) => { if (t.kategorie === k.id) delete t.kategorie; });
      if (ansicht.todoKat === k.id) ansicht.todoKat = "";
      speichern(); renderTodo(v);
    }));
    const neuKat = () => {
      const n = $("#tdKatNeu").value.trim(); if (!n) return;
      if (kategorien().some((k) => k.name.toLowerCase() === n.toLowerCase())) return toast("Diese Kategorie gibt es schon.");
      kategorien().push({ id: uid(), name: n }); speichern(); renderTodo(v); $("#tdKatNeu").focus();
    };
    $("#tdKatPlus").onclick = neuKat;
    $("#tdKatNeu").onkeydown = (e) => { if (e.key === "Enter") { e.preventDefault(); neuKat(); } };
    $("#tdKatFertig").onclick = () => { ansicht.todoKatEdit = false; renderTodo(v); };
  }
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
      todos().unshift({ id: uid(), text: w.text, faellig: w.faellig, klasseId: s?.klasseId || undefined, stunde: s ? { key: s.key, datum: s.datum } : undefined, erledigt: false, angelegt: new Date().toISOString() });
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
  if (tab === "todo") { ansicht.todoEdit = null; ansicht.todoKlasse = ""; ansicht.todoKat = ""; ansicht.todoKatEdit = false; }
  return _zeigeTabV8(tab);
};
