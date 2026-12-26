// LehrerApp v1.2 – Klassenfarben: Jede Klasse hat überall dieselbe Farbe.
// Die Farbwerte selbst stehen ganz oben in styles.css.
"use strict";

const FARBNAMEN = [["blau", "Blau"], ["gruen", "Grün"], ["orange", "Orange"], ["violett", "Violett"], ["rosa", "Rosa"]];
const farbName = (id) => (FARBNAMEN.find(([f]) => f === id) || ["", ""])[1];

// Am seltensten benutzte Farbe, bei Gleichstand in der Reihenfolge oben
function freieFarbe() {
  const anzahl = (id) => daten.klassen.filter((k) => k.farbe === id).length;
  return FARBNAMEN.map(([id]) => id).reduce((a, b) => (anzahl(b) < anzahl(a) ? b : a));
}
// Klassen ohne Farbe bekommen eine feste Farbe. Gespeichert wird sie mit der nächsten Änderung:
// Ein eigenes Speichern beim Start könnte neuere Daten aus OneDrive überschreiben.
function klassenFarbe(k) {
  if (!k) return "";
  if (!farbName(k.farbe)) daten.klassen.forEach((x) => { if (!farbName(x.farbe)) x.farbe = freieFarbe(); });
  return farbName(k.farbe) ? k.farbe : freieFarbe();
}
const klassenFarbKlasse = (k) => (k ? "kf-" + klassenFarbe(k) : "");
const klassenChip = (k) => (k ? `<span class="klchip ${klassenFarbKlasse(k)}">${esc(k.name)}</span>` : "");
// Stunde mit Klasse als farbiges Schild, sonst (z. B. AG) als einfacher Text
function stundenChip(s) { const k = klasseVon(s.klasseId); return k ? klassenChip(k) : esc(stundenName(s)); }

function farbwahlHtml(k) {
  const aktiv = klassenFarbe(k);
  return `<label>Farbe der Klasse</label>
    <div class="farbwahl" role="radiogroup" aria-label="Farbe der Klasse">${FARBNAMEN.map(([id, name]) =>
      `<label class="kf-${id}"><input type="radio" name="fFarbe" value="${id}" ${id === aktiv ? "checked" : ""}>${name}</label>`).join("")}</div>`;
}

// PDF-Export: Farben aus den Variablen lesen (jsPDF braucht Zahlen)
const FARBE_PDF = {
  _rgb(name) { const h = getComputedStyle(document.documentElement).getPropertyValue(name).trim().slice(1); return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)); },
  get haupt() { return this._rgb("--f-haupt"); },
  get grund() { return this._rgb("--f-grund"); }
};
