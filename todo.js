// LehrerApp v0.9 – To Do mit Fälligkeit, Klasse und Anlegen aus einer Stunde
"use strict";

const APP_VERSION_V9 = "0.9.3";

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
  return TAGE[wochentag(d) - 1] + " " + kurzDatum(d);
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
  return `<button class="${klasse} todoeintrag" data-todo="${esc(t.id)}"><span class="tdkasten">☐</span><span class="tdtext">${esc(t.text)}</span>${kl ? klassenChip(kl) : ""}</button>`;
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
      ${mitKlasse ? `<select class="tfKlasse" aria-label="Klasse"><option value="">ohne Klasse</option>${klassenSortiert().map((k) => `<option value="${esc(k.id)}" ${k.id === t.klasseId ? "selected" : ""}>${esc(k.name)}</option>`).join("")}</select>` : ""}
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
// Farben der Kategorien (gedeckt, elegant)
const KAT_FARBEN = FARBNAMEN.map(([id]) => id);
// Früher gespeicherte Farbwerte auf die heutigen Farben abbilden
const KAT_FARBEN_ALT = { "#5b7fa6": "blau", "#6b9080": "gruen", "#c8775a": "orange", "#8e6c8a": "violett", "#b8952a": "orange", "#4a8f99": "blau" };
const katFarbId = (f) => KAT_FARBEN_ALT[f] || (KAT_FARBEN.includes(f) ? f : KAT_FARBEN[0]);
function katFarbe(id) {
  const k = kategorien().find((x) => x.id === id);
  if (!k) return "var(--rand)";
  if (!k.farbe) k.farbe = KAT_FARBEN[kategorien().indexOf(k) % KAT_FARBEN.length];
  return `var(--kat-${katFarbId(k.farbe)})`;
}

renderTodo = function (v) {
  const liste = todos();
  const offen = liste.filter((t) => !t.erledigt).sort((a, b) => (a.faellig || "9999").localeCompare(b.faellig || "9999") || (b.angelegt || "").localeCompare(a.angelegt || ""));
  const erledigt = liste.filter((t) => t.erledigt).sort((a, b) => (b.erledigtAm || "").localeCompare(a.erledigtAm || ""));
  const filterKlasse = ansicht.todoKlasse || "", filterKat = ansicht.todoKat || "";
  const passt = (t) => (!filterKlasse || t.klasseId === filterKlasse) && (!filterKat || (filterKat === "__ohne" ? !t.kategorie : t.kategorie === filterKat));
  const sichtbar = offen.filter(passt);
  const gruppe = (t) => !t.faellig ? "Ohne Datum" : ueberfaellig(t) ? "Überfällig" : t.faellig === heuteIso() ? "Heute" : t.faellig <= dISO(plusTage(new Date(), 7)) ? "Diese Woche" : "Später";
  const reihenfolge = ["Überfällig", "Heute", "Diese Woche", "Später", "Ohne Datum"];
  const klName = (id) => daten.klassen.find((k) => k.id === id)?.name || "";

  const karte = (t) => {
    const farbe = t.kategorie ? katFarbe(t.kategorie) : "var(--rand)";
    if (ansicht.todoEdit === t.id) return `<li class="tdk bearbeiten" style="--kf:${farbe}">${todoFormularHtml(t)}
      <div class="tdaktion"><button class="klein gefahr" data-weg="${t.id}">Löschen</button><span></span><button class="klein" data-tdabbr>Abbrechen</button><button class="klein primary" data-tdok="${t.id}">Speichern</button></div></li>`;
    const datum = t.faellig ? `<span class="tdpill ${ueberfaellig(t) ? "rot" : t.faellig === heuteIso() ? "blau" : ""}">${esc(faelligText(t))}</span>` : "";
    const kat = !filterKat && t.kategorie && kategorieName(t.kategorie) ? `<span class="tdkatname">${esc(kategorieName(t.kategorie))}</span>` : "";
    const kl = t.klasseId ? `<span class="tdklasse">${klassenChip(daten.klassen.find((k) => k.id === t.klasseId))}</span>` : "";
    return `<li class="tdk ${t.erledigt ? "erledigt" : ""}" style="--kf:${farbe}">
      <button class="tdrund" data-haken="${t.id}" aria-label="${t.erledigt ? "wieder öffnen" : "erledigt"}">${t.erledigt ? "✓" : ""}</button>
      <button class="tdkern" data-edit="${t.id}"><span class="tdtitel">${esc(t.text)}</span>
        ${datum || kat || kl ? `<span class="tdzeile2">${datum}${kat}${kl}</span>` : ""}</button></li>`;
  };

  let gruppen = "";
  reihenfolge.forEach((g) => {
    const teil = sichtbar.filter((t) => gruppe(t) === g);
    if (teil.length) gruppen += `<section class="tdgruppe ${g === "Überfällig" ? "rot" : ""}"><h3>${g}<span>${teil.length}</span></h3><ul>${teil.map(karte).join("")}</ul></section>`;
  });

  const anzahl = (id) => offen.filter((t) => (id === "__ohne" ? !t.kategorie : t.kategorie === id)).length;
  const reiter = [["", "Alle", null], ...kategorien().map((k) => [k.id, k.name, katFarbe(k.id)])];
  if (offen.some((t) => !t.kategorie) && kategorien().length) reiter.push(["__ohne", "Ohne Kategorie", "var(--rand)"]);
  const neuOffen = !!ansicht.todoNeuOffen;

  v.innerHTML = `
    <div class="tdkopf"><nav class="tdreiter">${reiter.map(([id, name, f]) => `<button class="${id === filterKat ? "aktiv" : ""}" data-kat="${esc(id)}">${f ? `<i style="background:${f}"></i>` : ""}${esc(name)}<span>${id === "" ? offen.length : anzahl(id) || ""}</span></button>`).join("")}
</nav>
      <button class="tdkatset ${ansicht.todoKatEdit ? "aktiv" : ""}" id="tdKatSet" aria-label="Kategorien bearbeiten" title="Kategorien bearbeiten"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/></svg></button></div>
    ${ansicht.todoKatEdit ? `<div class="tdpanel">
      <h3>Kategorien</h3>
      ${kategorien().map((k) => `<div class="tdkatz"><span class="tdfarbwahl">${KAT_FARBEN.map((f) => `<button style="background:var(--kat-${f})" class="${katFarbe(k.id) === `var(--kat-${f})` ? "aktiv" : ""}" data-katfarbe="${esc(k.id)}" data-f="${f}" title="${farbName(f)}" aria-label="Farbe ${farbName(f)}"></button>`).join("")}</span>
        <input value="${esc(k.name)}" data-katname="${esc(k.id)}"><button class="tdx" data-katweg="${esc(k.id)}" aria-label="löschen">✕</button></div>`).join("")}
      <div class="tdkatz neu"><input id="tdKatNeu" placeholder="Neue Kategorie"><button class="klein primary" id="tdKatPlus">Anlegen</button></div>
      <div class="tdaktion"><span></span><button class="klein" id="tdKatFertig">Fertig</button></div>
    </div>` : ""}
    ${filterKlasse ? `<div class="tdfilterpill">Klasse ${esc(klName(filterKlasse))} <button id="tdKlWeg" aria-label="Filter entfernen">✕</button></div>` : ""}
    ${gruppen || `<div class="tdleer">${offen.length ? "Hier ist nichts offen." : "Alles erledigt."}</div>`}
    ${erledigt.length ? `<details class="tderledigt"><summary>Erledigt <span>${erledigt.length}</span></summary><ul>${erledigt.map(karte).join("")}</ul>
      <div class="tdaktion"><span></span><button class="klein gefahr" id="tdAufr">Erledigte löschen</button></div></details>` : ""}
    ${neuOffen ? `<section class="plusblatt" id="tdNeu" aria-label="Neue Aufgabe"><h3>Neue Aufgabe</h3>
      ${todoFormularHtml({ klasseId: filterKlasse || undefined, kategorie: filterKat && filterKat !== "__ohne" ? filterKat : undefined })}
      <div class="tdaktion"><span></span><button class="klein" id="tdNeuZu">Abbrechen</button><button class="klein primary" id="tdPlus">Hinzufügen</button></div></section>`
    : plusKnopfHtml("tdNeuAuf", "Neue Aufgabe")}`;

  if ($("#tdNeuAuf")) $("#tdNeuAuf").onclick = () => { ansicht.todoNeuOffen = true; renderTodo(v); $(".tfText", $("#tdNeu")).focus(); };
  const neuZu = () => { ansicht.todoNeuOffen = false; renderTodo(v); $("#tdNeuAuf").focus(); navPruefen(); };
  if (neuOffen) { $("#tdNeuZu").onclick = neuZu; blattEsc($("#tdNeu"), neuZu); }
  const hinzufuegen = () => {
    const w = todoFormularLesen($("#tdNeu")); if (!w.text) return toast("Bitte eine Aufgabe eingeben.");
    liste.unshift({ id: uid(), ...w, erledigt: false, angelegt: new Date().toISOString() });
    speichern(); toast("Aufgabe hinzugefügt"); neuZu();
  };
  if ($("#tdPlus")) { $("#tdPlus").onclick = hinzufuegen; $(".tfText", $("#tdNeu")).onkeydown = (e) => { if (e.key === "Enter") { e.preventDefault(); hinzufuegen(); } }; }
  if ($("#tdKlWeg")) $("#tdKlWeg").onclick = () => { ansicht.todoKlasse = ""; renderTodo(v); };
  v.querySelectorAll("[data-kat]").forEach((b) => (b.onclick = () => { ansicht.todoKat = b.dataset.kat; renderTodo(v); }));
  $("#tdKatSet").onclick = () => { ansicht.todoKatEdit = !ansicht.todoKatEdit; renderTodo(v); };
  if (ansicht.todoKatEdit) {
    v.querySelectorAll("[data-katname]").forEach((i) => (i.onchange = () => {
      const k = kategorien().find((x) => x.id === i.dataset.katname); const n = i.value.trim();
      if (n) { k.name = n; speichern(); renderTodo(v); } else i.value = k.name;
    }));
    v.querySelectorAll("[data-katfarbe]").forEach((b) => (b.onclick = () => {
      kategorien().find((x) => x.id === b.dataset.katfarbe).farbe = b.dataset.f; speichern(); renderTodo(v);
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
  v.querySelectorAll("[data-haken]").forEach((c) => (c.onclick = () => {
    const t = liste.find((x) => x.id === c.dataset.haken); t.erledigt = !t.erledigt; t.erledigtAm = t.erledigt ? new Date().toISOString() : undefined;
    c.closest(".tdk").classList.add("weg"); speichern(); setTimeout(() => renderTodo(v), 280);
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
  const offenEl = v.querySelector(".tdk.bearbeiten");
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
      <div class="zeile" style="margin-top:8px"><button class="klein primary" id="dTodoOk" type="button">Aufgabe anlegen</button><button class="klein" id="dTodoAbbr" type="button">Abbrechen</button></div></div>`;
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
    $("#ktdNeu", v).onclick = () => { ansicht.todoKlasse = k.id; ansicht.todoEdit = null; ansicht.todoNeuOffen = true; aktTab = "todo"; aktKlasse = null; render(); scrollTo(0, 0); };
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
  if (tab === "todo") { ansicht.todoEdit = null; ansicht.todoKlasse = ""; ansicht.todoKat = ""; ansicht.todoKatEdit = false; ansicht.todoNeuOffen = false; }
  return _zeigeTabV8(tab);
};
