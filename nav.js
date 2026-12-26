// LehrerApp v0.9.1 – Zurück: sichtbarer Knopf oben links und Zurück-Geste des Handys
"use strict";

const NAV = { stapel: [], aus: false };
const NAV_FELDER = ["klasseTab", "schuelerId", "kalSeite", "kalRueck", "kalRueckTab", "seqId", "seqEdit", "planRueck", "todoEdit", "todoKlasse", "lpSp", "lpZweig"];

function navZustand() {
  const z = { aktTab, aktKlasse: aktKlasse || null };
  NAV_FELDER.forEach((f) => (z[f] = ansicht[f] === undefined ? null : JSON.parse(JSON.stringify(ansicht[f]))));
  return z;
}
// Nur das, was eine eigene „Seite“ ausmacht, zählt für den Verlauf
function navSchluessel(z) {
  return JSON.stringify([z.aktTab, z.aktTab === "klassen" ? z.aktKlasse : null, z.aktTab === "klassen" && z.aktKlasse ? z.klasseTab : null,
    z.aktTab === "klassen" && z.aktKlasse ? [z.schuelerId, z.seqId, z.seqEdit] : null, z.aktTab === "kalender" ? z.kalSeite : null, z.aktTab === "todo" ? z.todoEdit : null, z.aktTab === "lehrplan" ? z.lpSp : null]);
}
function navPruefen() {
  if (NAV.aus) return;
  const z = navZustand(), oben = NAV.stapel[NAV.stapel.length - 1];
  if (oben && navSchluessel(oben) === navSchluessel(z)) { NAV.stapel[NAV.stapel.length - 1] = z; return; }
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
  document.querySelectorAll("#tabs button").forEach((b) => b.classList.toggle("active", b.dataset.tab === aktTab));
  Promise.resolve(render()).finally(() => { NAV.aus = false; });
  scrollTo(0, 0);
  return true;
}
function navZurueck() {
  if (NAV.stapel.length <= 1) return;
  // Über den Browser-Verlauf gehen, damit Zurück-Geste und Knopf gleich zählen
  try { history.back(); } catch { navZurueckIntern(); }
}
addEventListener("popstate", () => { if (!navZurueckIntern()) { /* am Anfang: Handy darf die App verlassen */ } });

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
