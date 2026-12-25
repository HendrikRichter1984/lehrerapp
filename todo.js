// LehrerApp v0.9 – To Do: einfache Aufgabenliste (Text, optional Fälligkeit, abhaken)
// Gespeichert in daten.todos, dadurch in OneDrive-Abgleich und Sicherung enthalten.
"use strict";

const todoListe = () => daten.todos || [];
const todoOffen = () => todoListe().filter((t) => !t.erledigt);
function todoInfo() {
  const n = todoOffen().length;
  if (!n) return "";
  const heute = dISO(new Date()), dringend = todoOffen().filter((t) => t.faellig && t.faellig <= heute).length;
  return dringend ? `${n} offen · ${dringend} fällig` : `${n} offen`;
}

function renderTodo(v) {
  const heute = dISO(new Date());
  // Fällige zuerst, ohne Datum danach in Reihenfolge der Eingabe
  const offen = todoOffen().sort((a, b) => (a.faellig || "9999").localeCompare(b.faellig || "9999"));
  const fertig = todoListe().filter((t) => t.erledigt).sort((a, b) => b.erledigt.localeCompare(a.erledigt));
  const zeile = (t) => `<li class="todo ${t.erledigt ? "fertig" : ""}">
      <label class="todotext"><input type="checkbox" data-haken="${esc(t.id)}" ${t.erledigt ? "checked" : ""}><span>${esc(t.text)}</span></label>
      ${t.faellig ? `<span class="tododatum ${!t.erledigt && t.faellig <= heute ? "faellig" : ""}">${t.faellig === heute ? "heute" : kurzDatum(ausISO(t.faellig))}</span>` : ""}
      <button class="todoweg" data-weg="${esc(t.id)}" aria-label="Aufgabe löschen">×</button>
    </li>`;
  v.innerHTML = `
    <form class="karte" id="todoForm">
      <input id="todoText" placeholder="Neue Aufgabe" aria-label="Neue Aufgabe" autocomplete="off">
      <div class="todoneu"><label for="todoDatum">Fällig am</label><input id="todoDatum" type="date"><button class="primary">Hinzufügen</button></div>
    </form>
    ${offen.length ? `<ul class="todoliste">${offen.map(zeile).join("")}</ul>` : `<div class="karte leer">Keine offenen Aufgaben.</div>`}
    ${fertig.length ? `<details class="lpband" id="todoFertig" ${ansicht.todoFertig ? "open" : ""}>
      <summary><span class="lpbtitel">Erledigt</span><span class="hinweis">${fertig.length}</span></summary>
      <ul class="todoliste">${fertig.map(zeile).join("")}</ul></details>` : ""}`;
  $("#todoForm").onsubmit = (e) => {
    e.preventDefault();
    const text = $("#todoText").value.trim();
    if (!text) return toast("Bitte eine Aufgabe eingeben.");
    daten.todos = [...todoListe(), { id: uid(), text, faellig: $("#todoDatum").value || null, erledigt: null }];
    speichern(); renderTodo(v); $("#todoText").focus();
  };
  v.querySelectorAll("[data-haken]").forEach((b) => (b.onchange = () => {
    const t = todoListe().find((x) => x.id === b.dataset.haken);
    t.erledigt = b.checked ? new Date().toISOString() : null;
    speichern(); renderTodo(v);
  }));
  v.querySelectorAll("[data-weg]").forEach((b) => (b.onclick = () => {
    const t = todoListe().find((x) => x.id === b.dataset.weg);
    if (!t.erledigt && !confirm(`„${t.text}“ löschen?`)) return;
    daten.todos = todoListe().filter((x) => x !== t);
    speichern(); renderTodo(v);
  }));
  if ($("#todoFertig")) $("#todoFertig").ontoggle = (e) => { ansicht.todoFertig = e.target.open; };
}
