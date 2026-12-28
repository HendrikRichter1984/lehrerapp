// LehrerApp v1.8 – Gespräche kurz protokollieren, mit oder ohne Outlook-Termin; sie erscheinen auch im Kalender
// daten.gespraeche = [{ id, datum: "YYYY-MM-DD", von, bis, mit, anlass, ergebnis, klasseId?, termin?, angelegt }]
// termin verweist auf den Outlook-Termin (Beginn|Titel). In Outlook wird nichts geändert.
"use strict";

SYMBOL.gespraeche = '<path d="M4 5.5h16v10.5H11l-4.5 3.8V16H4z"/><path d="M8 9.3h8M8 12.3h5"/>';
TITEL.gespraeche = "Gespräche";

const gespraeche = () => (daten.gespraeche = daten.gespraeche || []);
const terminSchluessel = (e) => e.start + "|" + e.titel;
const gespTitel = (g) => [g.mit, g.anlass].filter(Boolean).join(" · ");
const gespZeit = (e) => (e.von || "") + (e.bis ? "–" + e.bis : "");

// ---------- Kalender ----------
// Outlook-Termine und Gespräche eines Tages; ein protokollierter Termin steht nur einmal da
function kalTermineAm(ev, d) {
  const iso = dISO(d), benutzt = new Set();
  const termine = termineAm(ev, d).map((e) => {
    const g = gespraeche().find((x) => x.termin === terminSchluessel(e));
    if (g) benutzt.add(g.id);
    return { ...e, tag: iso, gespraech: g || null };
  });
  const eigene = gespraeche().filter((g) => g.datum === iso && !benutzt.has(g.id))
    .map((g) => ({ titel: gespTitel(g), ort: "", ganztag: false, von: g.von || "", bis: g.bis || "", tag: iso, gespraech: g, eigen: true }));
  return [...termine, ...eigene].sort((x, y) => (x.ganztag ? "" : x.von).localeCompare(y.ganztag ? "" : y.von));
}
// Öffnet beim Anklicken das Protokoll oder, bei Terminen bis heute, ein vorausgefülltes neues
function gespAttribut(e) {
  if (e.gespraech) return `data-gesp="${esc(e.gespraech.id)}"`;
  if (e.ganztag || !e.tag || e.tag > dISO(new Date())) return "";
  return `data-termin="${esc(JSON.stringify({ datum: e.tag, von: e.von, bis: e.bis === "24:00" ? "" : e.bis, anlass: e.titel, termin: terminSchluessel(e) }))}"`;
}
function gespBinden(el) {
  el.querySelectorAll("[data-gesp]").forEach((b) => (b.onclick = () => gespOeffnen({ id: b.dataset.gesp })));
  el.querySelectorAll("[data-termin]").forEach((b) => (b.onclick = () => gespOeffnen({ vorgabe: JSON.parse(b.dataset.termin) })));
}

// ---------- Öffnen und schließen ----------
// seite = { id } für ein vorhandenes, { vorgabe } für ein neues Gespräch; entwurf hält Eingaben beim Neuzeichnen fest
function gespOeffnen(seite) {
  ansicht.gespRueck = aktTab === "gespraeche" ? null : aktTab;
  ansicht.gespSeite = seite; ansicht.kalSeite = null;
  aktTab = "gespraeche"; aktKlasse = null; render(); scrollTo(0, 0);
}
function gespSchliessen() {
  if (ansicht.gespRueck) aktTab = ansicht.gespRueck;
  ansicht.gespSeite = ansicht.gespRueck = null;
  render(); scrollTo(0, 0);
}
// Ohne Termin: Vorschlag „eben geführt“, also die letzten rund zehn Minuten
function gespVorschlag(datumIso) {
  const j = new Date(), heute = dISO(j);
  if (datumIso && datumIso !== heute) return { datum: datumIso };
  const min = Math.floor((j.getHours() * 60 + j.getMinutes()) / 5) * 5, von = Math.max(0, min - 10);
  const uhr = (m) => `${pad2(Math.floor(m / 60))}:${pad2(m % 60)}`;
  return { datum: heute, von: uhr(von), bis: uhr(min) };
}

// ---------- Protokoll ----------
function renderGespraech(v) {
  const seite = ansicht.gespSeite, alt = seite.id ? gespraeche().find((g) => g.id === seite.id) : null;
  if (seite.id && !alt) { toast("Das Gespräch gibt es nicht mehr."); return gespSchliessen(); }
  const g = seite.entwurf || alt || seite.vorgabe || {};
  const personen = [...new Set(gespraeche().map((x) => x.mit).filter(Boolean))];
  v.innerHTML = `
    <h2>${alt ? "Gespräch" : "Gespräch protokollieren"}</h2>
    <form id="gForm">
      <div class="karte">
        <label for="gMit">Mit wem?</label><input id="gMit" list="gPersonen" value="${esc(g.mit || "")}" placeholder="z. B. Frau Beispiel (Mutter)" autocomplete="off">
        <datalist id="gPersonen">${personen.map((p) => `<option value="${esc(p)}"></option>`).join("")}</datalist>
        <label for="gAnlass">Worum ging es?</label><input id="gAnlass" value="${esc(g.anlass || "")}" autocomplete="off">
        <label for="gErgebnis">Ergebnis / Absprache</label><textarea id="gErgebnis" class="gergebnis">${esc(g.ergebnis || "")}</textarea>
      </div>
      <div class="karte gwann">
        <div><label for="gDatum">Datum</label><input type="date" id="gDatum" value="${esc(g.datum || "")}"></div>
        <div><label for="gVon">Von</label><input type="time" id="gVon" value="${esc(g.von || "")}"></div>
        <div><label for="gBis">Bis</label><input type="time" id="gBis" value="${esc(g.bis || "")}"></div>
        <div><label for="gKlasse">Klasse</label><select id="gKlasse"><option value="">ohne Klasse</option>${klassenSortiert().map((k) => `<option value="${esc(k.id)}" ${k.id === g.klasseId ? "selected" : ""}>${esc(k.name)}</option>`).join("")}</select></div>
      </div>
      <div class="tdaktion"><button class="primary" type="submit">Speichern</button><button type="button" id="gAbbr">Abbrechen</button><span></span>${alt ? `<button type="button" class="klein gefahr" id="gWeg">Löschen</button>` : ""}</div>
    </form>`;
  const lesen = () => ({ mit: $("#gMit").value.trim(), anlass: $("#gAnlass").value.trim(), ergebnis: $("#gErgebnis").value.trim(),
    datum: $("#gDatum").value, von: $("#gVon").value, bis: $("#gBis").value, klasseId: $("#gKlasse").value });
  $("#gForm").oninput = () => (seite.entwurf = lesen());
  $("#gForm").onsubmit = (e) => {
    e.preventDefault();
    const w = lesen();
    if (!w.mit && !w.anlass) return toast("Bitte eintragen, mit wem oder worüber du gesprochen hast.");
    if (!w.datum) return toast("Bitte ein Datum wählen.");
    if (w.von && w.bis && w.bis < w.von) return toast("Das Ende liegt vor dem Beginn.");
    // Nach einem Abgleich mit OneDrive kann der Eintrag ein neues Objekt sein, deshalb hier frisch suchen
    const ziel = seite.id ? gespraeche().find((x) => x.id === seite.id) : null;
    if (ziel) Object.assign(ziel, w);
    else gespraeche().push({ id: uid(), ...w, ...(seite.vorgabe?.termin ? { termin: seite.vorgabe.termin } : {}), angelegt: new Date().toISOString() });
    speichern(); toast("Gespräch gespeichert"); gespSchliessen();
  };
  $("#gAbbr").onclick = gespSchliessen;
  if (alt) $("#gWeg").onclick = () => {
    if (!confirm("Dieses Gesprächsprotokoll wirklich löschen?")) return;
    daten.gespraeche = gespraeche().filter((x) => x.id !== alt.id);
    speichern(); toast("Gespräch gelöscht"); gespSchliessen();
  };
  if (!alt && !seite.entwurf) $("#gMit").focus();
}

// ---------- Liste ----------
function renderGespraeche(v) {
  if (ansicht.gespSeite) return renderGespraech(v);
  v.innerHTML = `
    <div class="gkopf"><button class="primary" id="gNeu">+ Gespräch</button>
      ${gespraeche().length ? `<input type="search" id="gSuche" placeholder="Suchen …" aria-label="Gespräche durchsuchen" value="${esc(ansicht.gespSuche || "")}">` : ""}</div>
    <div id="gListe"></div>`;
  const zeichnen = () => {
    const worte = (ansicht.gespSuche || "").toLowerCase().split(/\s+/).filter(Boolean);
    const passt = (g) => { const t = [g.mit, g.anlass, g.ergebnis, klasseVon(g.klasseId)?.name].join(" ").toLowerCase(); return worte.every((w) => t.includes(w)); };
    const liste = gespraeche().filter(passt).sort((a, b) => (b.datum + (b.von || "")).localeCompare(a.datum + (a.von || "")));
    const gruppen = {};
    liste.forEach((g) => { const d = ausISO(g.datum), m = `${MONATE[d.getMonth()]} ${d.getFullYear()}`; (gruppen[m] = gruppen[m] || []).push(g); });
    $("#gListe", v).innerHTML = Object.entries(gruppen).map(([m, l]) => `<section class="tdgruppe"><h3>${m}<span>${l.length}</span></h3><ul>${l.map((g) => {
      const d = ausISO(g.datum), kl = klasseVon(g.klasseId);
      return `<li class="tdk gkarte"><button class="tdkern" data-gesp="${esc(g.id)}"><span class="tdtitel">${esc(gespTitel(g))}</span>
        ${g.ergebnis ? `<span class="gtext">${esc(g.ergebnis)}</span>` : ""}
        <span class="tdzeile2">${TAGE[wochentag(d) - 1]} ${kurzDatum(d)}${gespZeit(g) ? " · " + esc(gespZeit(g)) : ""}${kl ? " " + klassenChip(kl) : ""}</span></button></li>`;
    }).join("")}</ul></section>`).join("") || `<div class="tdleer">${gespraeche().length ? "Nichts gefunden." : "Noch keine Gespräche protokolliert."}</div>`;
    gespBinden($("#gListe", v));
  };
  $("#gNeu", v).onclick = () => gespOeffnen({ vorgabe: gespVorschlag() });
  if ($("#gSuche", v)) $("#gSuche", v).oninput = (e) => { ansicht.gespSuche = e.target.value; zeichnen(); };
  zeichnen();
}

// ---------- Einbindung ----------
const _renderV18 = render;
render = function () {
  if (aktTab !== "gespraeche") return _renderV18();
  endlosAufraeumen(); $("#view").classList.remove("endlos"); document.body.classList.remove("osbreit");
  renderAccount(); kopfzeile();
  return renderGespraeche($("#view"));
};
const _zeigeTabV18 = zeigeTab;
zeigeTab = function (tab) {
  ansicht.gespSeite = ansicht.gespRueck = null;
  if (tab === "gespraeche") ansicht.gespSuche = "";
  return _zeigeTabV18(tab);
};
// Handy-Startseite: eigene Kachel
const _renderStartV18 = renderStart;
renderStart = function (v) {
  _renderStartV18(v);
  $(".kacheln", v).insertAdjacentHTML("beforeend", `<button class="kachel kf-b5" id="gKachel">${symbol("gespraeche")}<span class="ktname">Gespräche</span><span class="ktinfo">&nbsp;</span></button>`);
  $("#gKachel", v).onclick = () => zeigeTab("gespraeche");
};
