// LehrerApp v1.2 – Klassenfarben: Jede Klasse hat überall dieselbe Farbe.
// Die Farbwerte selbst stehen ganz oben in styles.css.
"use strict";

const FARBNAMEN = [["blau", "Blau"], ["gruen", "Grün"], ["orange", "Orange"], ["violett", "Violett"], ["rosa", "Rosa"]];
// Klassen tragen die Farbfamilie ihres Fachs: Ethik blau, Sport rot (FARBNAMEN gilt für Kategorien und Startseite)
const FAECHER = {
  ethik: { name: "Ethik", farben: [["b1", "Hellblau"], ["b2", "Himmelblau"], ["b3", "Kornblau"], ["b4", "Meerblau"], ["b5", "Stahlblau"]] },
  sport: { name: "Sport", farben: [["r1", "Hellrot"], ["r2", "Lachsrot"], ["r3", "Rosenrot"], ["r4", "Korallenrot"], ["r5", "Altrot"]] }
};
// Klassen aus früheren Versionen haben noch kein Fach: Sport nur, wenn es im Namen oder OneNote-Abschnitt steht
function fachVon(k) {
  if (FAECHER[k?.fach]) return k.fach;
  return /sport|(^|[^a-zäöü])sp($|[^a-zäöü])/i.test(`${k?.name || ""} ${k?.onenoteSection?.label || ""}`) ? "sport" : "ethik";
}
const farbePasst = (fach, id) => FAECHER[fach].farben.some(([f]) => f === id);

// Am seltensten benutzter Ton des Fachs, bei Gleichstand in der Reihenfolge oben
function freieFarbe(fach) {
  const anzahl = (id) => daten.klassen.filter((k) => k.farbe === id).length;
  return FAECHER[fach].farben.map(([id]) => id).reduce((a, b) => (anzahl(b) < anzahl(a) ? b : a));
}
// Klassen ohne passende Farbe bekommen einen festen Ton. Gespeichert wird er mit der nächsten Änderung:
// Ein eigenes Speichern beim Start könnte neuere Daten aus OneDrive überschreiben.
function klassenFarbe(k) {
  if (!k) return "";
  if (!farbePasst(fachVon(k), k.farbe)) daten.klassen.forEach((x) => { if (!farbePasst(fachVon(x), x.farbe)) x.farbe = freieFarbe(fachVon(x)); });
  return farbePasst(fachVon(k), k.farbe) ? k.farbe : freieFarbe(fachVon(k));
}
const klassenFarbKlasse = (k) => (k ? "kf-" + klassenFarbe(k) : "");
const klassenChip = (k) => (k ? `<span class="klchip ${klassenFarbKlasse(k)}">${esc(k.name)}</span>` : "");
// Stunde mit Klasse als farbiges Schild, sonst (z. B. AG) als einfacher Text
function stundenChip(s) { const k = klasseVon(s.klasseId); return k ? klassenChip(k) : esc(stundenName(s)); }

function farbwahlHtml(k, fach = fachVon(k)) {
  const aktiv = klassenFarbe({ ...k, fach });
  return `<label>Farbe der Klasse</label>
    <div class="farbwahl" role="radiogroup" aria-label="Farbe der Klasse">${FAECHER[fach].farben.map(([id, name]) =>
      `<label class="kf-${id}"><input type="radio" name="fFarbe" value="${id}" ${id === aktiv ? "checked" : ""}>${name}</label>`).join("")}</div>`;
}

// PDF-Export: Farben aus den Variablen lesen (jsPDF braucht Zahlen)
const FARBE_PDF = {
  _rgb(name) { const h = getComputedStyle(document.documentElement).getPropertyValue(name).trim().slice(1); return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)); },
  get haupt() { return this._rgb("--f-haupt"); },
  get grund() { return this._rgb("--f-grund"); }
};
