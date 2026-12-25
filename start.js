// LehrerApp v0.5 – schlichteres Design: Startseite mit Kacheln, Lehrplan einklappbar
"use strict";

const APP_VERSION_V5 = "0.5.4";

// Schlichte Linien-Symbole (24er Raster)
const SYMBOL = {
  kalender: '<rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  klassen: '<circle cx="9" cy="8.5" r="3"/><path d="M3.5 19c0-3 2.5-5 5.5-5s5.5 2 5.5 5"/><circle cx="17" cy="9.5" r="2.3"/><path d="M15.5 14.4c.5-.2 1-.3 1.5-.3 2.3 0 4 1.7 4 4.4"/>',
  lehrplan: '<path d="M4 5.5c2.5-1 5.5-1 8 .8 2.5-1.8 5.5-1.8 8-.8V19c-2.5-1-5.5-1-8 .8-2.5-1.8-5.5-1.8-8-.8z"/><path d="M12 6.3v13.5"/>',
  einstellungen: '<circle cx="12" cy="12" r="3"/><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7"/>',
  start: '<path d="M4 11l8-6.5 8 6.5"/><path d="M6.5 9.5V19h11V9.5"/>'
};
const symbol = (n, k = "") => `<svg class="sym ${k}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${SYMBOL[n]}</svg>`;

const TITEL = { kalender: "Kalender", klassen: "Klassen", lehrplan: "Lehrplan", einstellungen: "Einstellungen" };

// ---------- Kopfzeile ----------
function kopfzeile() {
  const brand = document.querySelector(".topbar .brand");
  if (!brand) return;
  if (aktTab === "start") {
    brand.innerHTML = `<span class="brandname">LehrerApp</span>`;
  } else {
    const titel = aktTab === "klassen" && aktKlasse ? (daten.klassen.find((k) => k.id === aktKlasse)?.name || "Klasse") : TITEL[aktTab] || "";
    brand.innerHTML = `<button class="heim" id="btnHeim" aria-label="Startseite">${symbol("start")}</button><span class="brandname">${esc(titel)}</span>`;
    $("#btnHeim").onclick = () => zeigeTab("start");
  }
}

// ---------- Startseite ----------
function naechsteStunde() {
  if (!daten.kalender || typeof stundenAm !== "function") return null;
  const jetzt = new Date(), hhmm = `${pad2(jetzt.getHours())}:${pad2(jetzt.getMinutes())}`;
  for (let i = 0; i < 21; i++) {
    const d = plusTage(jetzt, i);
    const s = stundenAm(d).filter((x) => !x.info.ausfall && (i > 0 || (x.bis || x.von) >= hhmm));
    if (s.length) return { s: s[0], d, heute: i === 0 };
  }
  return null;
}
function renderStart(v) {
  const heute = new Date();
  const heuteStunden = daten.kalender && typeof stundenAm === "function" ? stundenAm(heute).filter((s) => !s.info.ausfall).reduce((n, s) => n + stundenGewicht(s), 0) : 0;
  const frei = typeof freiGrund === "function" ? freiGrund(dISO(heute)) : null;
  const n = naechsteStunde();
  const kalInfo = frei ? frei : heuteStunden ? `Heute ${heuteStunden} Std.` : "Heute frei";
  const kachel = (tab, titel, info) => `<button class="kachel" data-ziel="${tab}">${symbol(tab)}<span class="ktname">${titel}</span><span class="ktinfo">${info ? esc(info) : "&nbsp;"}</span></button>`;
  v.innerHTML = `
    ${n ? `<button class="naechste" id="stNaechste">
      <span class="ktinfo">${n.heute ? "Nächste Stunde" : TAGE_LANG[wochentag(n.d) - 1]}</span>
      <span class="nzeile"><b>${esc(stundenName(n.s))}</b><span>${n.s.nr ? n.s.nr + ". Std. · " : ""}${esc(n.s.von)}</span></span>
      <span class="ktinfo">${n.s.info.thema ? esc(n.s.info.thema) : "noch kein Inhalt"}</span>
    </button>` : ""}
    <div class="kacheln">
      ${kachel("kalender", "Kalender", kalInfo)}
      ${kachel("klassen", "Klassen", daten.klassen.length ? `${daten.klassen.length} Klasse${daten.klassen.length === 1 ? "" : "n"}` : "")}
      ${kachel("lehrplan", "Lehrplan", "")}
      ${kachel("einstellungen", "Einstellungen", "")}
    </div>
    ${daten.klassen.length ? `<div class="kleinkacheln">${daten.klassen.map((k) =>
      `<button class="kkachel ${k.zweig}" data-klasse="${esc(k.id)}"><b>${esc(k.name)}</b><span>${k.zweig === "sek" ? "Sek" : "Gym"}</span></button>`).join("")}</div>` : ""}`;
  v.querySelectorAll("[data-ziel]").forEach((b) => (b.onclick = () => zeigeTab(b.dataset.ziel)));
  v.querySelectorAll("[data-klasse]").forEach((b) => (b.onclick = () => { aktKlasse = b.dataset.klasse; aktTab = "klassen"; render(); scrollTo(0, 0); }));
  if (n) $("#stNaechste").onclick = () => {
    ansicht.kalSeite = { stunde: n.s.key, datum: n.s.datum }; ansicht.kalRueck = null;
    aktTab = "kalender"; aktKlasse = null; render(); scrollTo(0, 0);
  };
}

// ---------- Lehrplan: Jahrgänge einklappbar ----------
renderLehrplan = function (v) {
  const zweig = ansicht.lpZweig || "sek";
  const lp = LEHRPLAENE[zweig];
  const offen = (ansicht.lpOffen = ansicht.lpOffen || {});
  v.innerHTML = `
    <div class="segment breit">${[["sek", "Sekundarschule"], ["gym", "Gymnasium"]].map(([z, t]) => `<button data-z="${z}" class="${z === zweig ? "aktiv" : ""}">${t}</button>`).join("")}</div>
    ${Object.entries(lp.baender).map(([band, sps]) => {
      const id = zweig + band;
      return `<details class="lpband" data-band="${esc(id)}" ${offen[id] ? "open" : ""}>
        <summary><span class="lpbtitel">Schuljahrgang ${esc(band)}</span><span class="hinweis">${sps.length} Schwerpunkte</span></summary>
        <div class="lpbinhalt">
        ${sps.map((sp) => `<details class="spd"><summary><span class="titel">${esc(sp.titel)}</span>
            <span class="stunden">${sp.kompetenzen.length} K · ${sp.wissen.length} W</span></summary>
          <div class="spinhalt">
            ${sp.leitsatz ? `<div class="hinweis"><i>${esc(sp.leitsatz)}</i></div>` : ""}
            ${sp.kompetenzen.map((k) => `<div class="punkt"><span class="mini">${esc(k.bereich)}</span><span>${esc(k.text)}${k.jg9 ? ' <span class="badge">Pflicht Jg. 9</span>' : ""}</span></div>`).join("")}
            <div class="bereich">Grundlegende Wissensbestände</div>
            ${sp.wissen.map((w) => `<div class="punkt"><span>• ${esc(w.text)}${w.jg9 ? ' <span class="badge">Pflicht Jg. 9</span>' : ""}</span></div>`).join("")}
          </div></details>`).join("")}
        </div></details>`;
    }).join("")}
    <details class="lpband">
      <summary><span class="lpbtitel">Kompetenzbereiche</span><span class="hinweis">${lp.kompetenzbereiche.length}</span></summary>
      <div class="lpbinhalt">${lp.kompetenzbereiche.map((b) => `<div class="punkt">${esc(b)}</div>`).join("")}</div>
    </details>
    <p class="hinweis klein">${esc(lp.name)}, Stand ${esc(lp.stand)}.</p>`;
  v.querySelectorAll("[data-z]").forEach((b) => (b.onclick = () => { ansicht.lpZweig = b.dataset.z; render(); }));
  v.querySelectorAll("details[data-band]").forEach((d) => d.addEventListener("toggle", () => { offen[d.dataset.band] = d.open; }));
};

// ---------- Einbindung ----------
const _renderV4 = render;
render = function () {
  if (aktTab === "start") {
    if (typeof endlosAufraeumen === "function") { endlosAufraeumen(); $("#view").classList.remove("endlos"); }
    renderAccount(); kopfzeile();
    return renderStart($("#view"));
  }
  const r = _renderV4();
  kopfzeile();
  return r;
};
const _zeigeTabV4 = zeigeTab;
zeigeTab = function (tab) {
  if (tab === "klassen") aktKlasse = null;   // „Klassen“ führt immer zur Übersicht
  ansicht.planRueck = null;
  const r = _zeigeTabV4(tab);
  scrollTo(0, 0);
  return r;
};
const _renderEinstellungenV4 = renderEinstellungen;
renderEinstellungen = function (v) {
  _renderEinstellungenV4(v);
  v.querySelectorAll(".hinweis").forEach((h) => { if (/^Version /.test(h.textContent)) h.textContent = "Version " + APP_VERSION_V5; });
};
aktTab = "start";
