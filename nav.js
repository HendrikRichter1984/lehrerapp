// LehrerApp v0.9.1 – Zurück: sichtbarer Knopf oben links und Zurück-Geste des Handys
"use strict";

const NAV = { stapel: [], aus: false, still: 0 };
// Die App setzt die Scrollposition selbst, der Browser soll sie bei Zurück nicht überschreiben
try { history.scrollRestoration = "manual"; } catch {}
const NAV_FELDER = ["klasseTab", "schuelerId", "kalSeite", "kalRueck", "kalRueckTab", "seqId", "seqEdit", "planRueck", "todoEdit", "todoKlasse", "lpSp", "lpZweig", "gespSeite", "gespRueck", "todoNeuOffen", "ideeNeuOffen"];

function navZustand() {
  const z = { aktTab, aktKlasse: aktKlasse || null, kalModus: ansicht.kalModus || null, kalDatum: ansicht.kalDatum || null };
  NAV_FELDER.forEach((f) => (z[f] = ansicht[f] === undefined ? null : JSON.parse(JSON.stringify(ansicht[f]))));
  return z;
}
// Nur das, was eine eigene „Seite“ ausmacht, zählt für den Verlauf
function navSchluessel(z) {
  return JSON.stringify([z.aktTab, z.aktTab === "klassen" ? z.aktKlasse : null, z.aktTab === "klassen" && z.aktKlasse ? z.klasseTab : null,
    z.aktTab === "klassen" && z.aktKlasse ? [z.schuelerId, z.seqId, z.seqEdit] : null, z.aktTab === "kalender" ? [z.kalSeite, z.kalSeite ? null : z.kalModus || "monat"] : null, z.aktTab === "todo" ? z.todoEdit : null, z.aktTab === "lehrplan" ? z.lpSp : null, z.aktTab === "gespraeche" && z.gespSeite ? z.gespSeite.id || "neu" : null,
    z.aktTab === "todo" ? !!z.todoNeuOffen : z.aktTab === "ideen" ? !!z.ideeNeuOffen : false]);
}
function navPruefen() {
  if (NAV.aus) return;
  const z = navZustand(), oben = NAV.stapel[NAV.stapel.length - 1];
  if (oben && navSchluessel(oben) === navSchluessel(z)) { NAV.stapel[NAV.stapel.length - 1] = z; return; }
  // Führt ein Knopf in der App zur vorigen Seite, zählt das als Zurück und nicht als neue Seite
  const davor = NAV.stapel[NAV.stapel.length - 2];
  if (davor && navSchluessel(davor) === navSchluessel(z)) {
    NAV.stapel.pop(); NAV.stapel[NAV.stapel.length - 1] = z;
    NAV.still++;
    try { history.back(); } catch { NAV.still--; }
    kopfzeile();
    return;
  }
  // Ein geschlossenes Eingabeblatt soll beim Zurückgehen nicht wieder aufgehen
  if (oben && navSchluessel({ ...oben, todoNeuOffen: false, ideeNeuOffen: false }) === navSchluessel(z)) { NAV.stapel[NAV.stapel.length - 1] = z; return; }
  NAV.stapel.push(z);
  try { history.pushState({ lehrerapp: NAV.stapel.length }, ""); } catch {}
  kopfzeile();
}
function navZurueckIntern() {
  if (NAV.stapel.length <= 1) return false;
  NAV.stapel.pop();
  const z = NAV.stapel[NAV.stapel.length - 1];
  NAV.aus = true;
  aktTab = z.aktTab; aktKlasse = z.aktKlasse;
  NAV_FELDER.forEach((f) => (ansicht[f] = z[f] === null ? null : JSON.parse(JSON.stringify(z[f]))));
  const monat = aktTab === "kalender" && !ansicht.kalSeite && (z.kalModus || "monat") === "monat";
  if (aktTab === "kalender") { if (z.kalModus) ansicht.kalModus = z.kalModus; if (z.kalDatum) ansicht.kalDatum = z.kalDatum; }
  document.querySelectorAll("#tabs button").forEach((b) => b.classList.toggle("active", b.dataset.tab === aktTab));
  Promise.resolve(render()).finally(() => { NAV.aus = false; });
  if (!monat) scrollTo(0, 0);   // der Monat springt selbst zur gemerkten Woche
  return true;
}
function navZurueck() {
  if (NAV.stapel.length <= 1) return;
  // Über den Browser-Verlauf gehen, damit Zurück-Geste und Knopf gleich zählen
  try { history.back(); } catch { navZurueckIntern(); }
}
addEventListener("popstate", () => { if (NAV.still) { NAV.still--; return; } if (!navZurueckIntern()) { /* am Anfang: Handy darf die App verlassen */ } });

// Vor jeder Bedienung den Stand der offenen Seite auffrischen (z. B. bis wohin im Monat gescrollt wurde)
document.addEventListener("click", () => {
  const n = NAV.stapel.length - 1, z = navZustand();
  if (!NAV.aus && n >= 0 && navSchluessel(NAV.stapel[n]) === navSchluessel(z)) NAV.stapel[n] = z;
}, true);
// Jede Bedienung prüfen, ob sich die Seite geändert hat
document.addEventListener("click", () => setTimeout(navPruefen, 0));
document.addEventListener("change", () => setTimeout(navPruefen, 0));

// Kopfzeile: ‹ vor dem Haus-Symbol, sobald es ein Zurück gibt
const _kopfzeileV9 = kopfzeile;
kopfzeile = function () {
  _kopfzeileV9();
  const brand = document.querySelector(".topbar .brand");
  if (!brand || NAV.stapel.length <= 1) return;
  brand.insertAdjacentHTML("afterbegin", `<button class="heim zurueck" id="btnNavZurueck" aria-label="Zurück">‹</button>`);
  $("#btnNavZurueck").onclick = (e) => { e.stopPropagation(); navZurueck(); };
};

// Startzustand festhalten, sobald die App gezeichnet ist
setTimeout(() => {
  NAV.stapel = [navZustand()];
  try { history.replaceState({ lehrerapp: 1 }, ""); } catch {}
  kopfzeile();
}, 0);
