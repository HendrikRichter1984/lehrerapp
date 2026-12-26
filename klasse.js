// LehrerApp v0.6 – aufgeräumte Klassenansicht: Reiter Stunden · Schüler · Lehrplan
// Noten und Mitarbeit liegen im Reiter „Schüler“.
"use strict";

const APP_VERSION_V6 = "0.6.3";
const SCHUELER_BEREICHE = ["schueler", "noten", "mitarbeit"];

klassenReiter = function (aktiv) {
  const haupt = SCHUELER_BEREICHE.includes(aktiv) ? "schueler" : aktiv;
  const r = [["stunden", "Stunden"], ["planung", "Planung"], ["schueler", "Schüler"], ["lehrplan", "Lehrplan"]];
  return `<div class="ktabs drei vier">${r.map(([id, t]) => `<button data-ktab="${id}" class="${id === haupt ? "aktiv" : ""}">${t}</button>`).join("")}</div>`;
};

function schuelerUnterreiter(aktiv) {
  const r = [["schueler", "Liste"], ["noten", "Noten"], ["mitarbeit", "Mitarbeit"]];
  return `<div class="segment breit unter">${r.map(([id, t]) => `<button data-sub="${id}" class="${id === aktiv ? "aktiv" : ""}">${t}</button>`).join("")}</div>`;
}

// Schülerliste: ein Tipp auf den Namen öffnet den Schüler, nur vorhandene Werte anzeigen
renderSchuelerListe = function (el, k) {
  const kdat = kd(k), liste = sortiert(kdat.schueler);
  el.innerHTML = `
    <div class="zeile zwischen listenkopf"><span class="hinweis">${liste.length} Schüler</span>
      <button class="kpfeil" id="sPlus" aria-label="Schüler hinzufügen">+</button></div>
    <div id="sForm"></div>
    ${liste.length ? `<ul class="sliste">${liste.map((s) => {
      const sn = schnitte(kdat, s.id), mi = mitarbeitInfo(kdat, s.id);
      const teile = [];
      if (sn.ges != null) teile.push("Ø " + komma(sn.ges));
      const ma = [mi.plus ? "+" + mi.plus : "", mi.minus ? "–" + mi.minus : ""].filter(Boolean).join(" ");
      if (ma) teile.push(ma);
      if (mi.ha) teile.push("HA " + mi.ha + "×");
      if (mi.notizen.length) teile.push("✎ " + mi.notizen.length);
      return `<li><button class="szeile" data-bogen="${s.id}"><span class="sname">${esc(nameVoll(s))}</span><span class="hinweis">${teile.join(" · ")}</span><span class="spfeil">›</span></button></li>`;
    }).join("")}</ul>` : `<div class="karte leer">Noch keine Schüler.<br>Tippe auf + und lies eine Namensliste ein.</div>`}`;
  el.querySelectorAll("[data-bogen]").forEach((b) => (b.onclick = () => { ansicht.schuelerId = b.dataset.bogen; neuZeichnen(k); scrollTo(0, 0); }));
  $("#sPlus").onclick = () => {
    const f = $("#sForm");
    if (f.innerHTML) { f.innerHTML = ""; return; }
    f.innerHTML = `<div class="vorschlag"><div class="zeile">
      <button class="klein primary" id="sListe">Liste einlesen</button><button class="klein" id="sEinzeln">Einzeln anlegen</button>
      <button class="klein" id="sZu" style="margin-left:auto">✕</button></div></div>`;
    $("#sZu").onclick = () => (f.innerHTML = "");
    $("#sListe").onclick = () => importDialog(f, k);
    $("#sEinzeln").onclick = () => {
      f.innerHTML = `<div class="vorschlag"><label>Vorname</label><input id="nVor"><label>Nachname</label><input id="nNach">
        <div class="zeile" style="margin-top:8px"><button class="primary klein" id="nOk">Hinzufügen</button><button class="klein" id="nAbbr">Abbrechen</button></div></div>`;
      $("#nAbbr").onclick = () => (f.innerHTML = "");
      $("#nOk").onclick = () => {
        const vor = $("#nVor").value.trim(), nach = $("#nNach").value.trim();
        if (!nach && !vor) return toast("Bitte einen Namen eingeben.");
        kdat.schueler.push({ id: uid(), vorname: vor, nachname: nach || vor });
        speichern(); neuZeichnen(k);
      };
    };
  };
};

let _letzteKlasse = null;
const _renderKlasseV5 = renderKlasse;
renderKlasse = async function (v, k) {
  if (!k) return _renderKlasseV5(v, k);
  if (_letzteKlasse !== k.id) { ansicht.klasseTab = "stunden"; ansicht.schuelerId = null; ansicht.seqId = ansicht.seqEdit = null; _letzteKlasse = k.id; }
  if (!ansicht.klasseTab) ansicht.klasseTab = "stunden";
  const tab = ansicht.klasseTab;
  const r = await _renderKlasseV5(v, k);

  // doppelte Navigation entfernen: „← Klassen“ und die zweite Überschrift
  const zur = $("#btnZurueck", v);
  if (zur) { const zeile = zur.parentElement; zur.remove(); if (zeile && !zeile.children.length) zeile.remove(); }
  const h2 = v.querySelector(":scope > h2");
  if (h2) h2.remove();
  const bearb = $("#btnBearb", v);
  if (bearb) { const zeile = bearb.parentElement; bearb.remove(); if (!zeile.children.length) zeile.remove(); }

  // Reiter gleich breit, Unterreiter im Bereich „Schüler“
  if (SCHUELER_BEREICHE.includes(tab) && !ansicht.schuelerId) {
    $("#kInhalt", v)?.insertAdjacentHTML("afterbegin", schuelerUnterreiter(tab));
    v.querySelectorAll("[data-sub]").forEach((b) => (b.onclick = () => { ansicht.klasseTab = b.dataset.sub; neuZeichnen(k); }));
  }
  if (tab === "noten") { aufraeumenNoten(v); bewertungEinklappen(v); }
  // Verwaltung steht gesammelt unter den Stunden, damit die Reiter immer an derselben Stelle bleiben
  if (tab === "stunden" && $("#kInhalt", v) && !$("#btnKlBearb", v)) {
    $("#kInhalt", v).insertAdjacentHTML("afterend", `<div class="klfuss">${$("#ksPlan", v) ? "" : `<button class="klein" id="ksPlanLink">Stundenplan bearbeiten</button>`}
      <button class="klein" id="btnKlBearb">Klasse bearbeiten</button></div><div id="bearbForm"></div>`);
    if ($("#ksPlanLink", v)) $("#ksPlanLink", v).onclick = zumStundenplan;
    $("#btnKlBearb", v).onclick = () => { klassenFormular($("#bearbForm", v), k); $("#bearbForm", v).scrollIntoView({ block: "start" }); };
  }
  if ($("#ksPlan", v)) $("#ksPlan", v).onclick = zumStundenplan;
  if (tab === "mitarbeit") v.querySelectorAll("#kInhalt .karte .hinweis").forEach((h) => { if (/^Tippe \+/.test(h.textContent)) h.remove(); });
  return r;
};
// Exportknöpfe der Notenansicht in ein einklappbares „Export“ legen
function aufraeumenNoten(v) {
  const knoepfe = ["#nXls", "#nPdf", "#nBoegen"].map((s) => $(s, v)).filter(Boolean);
  if (!knoepfe.length) return;
  const zeile = knoepfe[0].parentElement;
  const box = document.createElement("details");
  box.className = "exportbox";
  box.innerHTML = `<summary>Export</summary><div class="zeile"></div>`;
  knoepfe.forEach((b) => box.lastElementChild.appendChild(b));
  zeile.appendChild(box);
}
// Notensystem und Gewichtung als einklappbare Zeile
function bewertungEinklappen(v) {
  const sys = $("#nSys", v); if (!sys) return;
  const zeile = sys.parentElement;
  const ant = $("#nAnt", v)?.value || "50";
  const box = document.createElement("details");
  box.className = "bewertungbox";
  box.innerHTML = `<summary>${sys.value === "punkte" ? "Punkte 0–15" : "Noten 1–6"} · schriftlich ${esc(ant)} % · mündlich ${100 - Number(ant)} %</summary>`;
  zeile.parentNode.insertBefore(box, zeile);
  box.appendChild(zeile);
  zeile.style.marginTop = "8px";
  const tipp = [...v.querySelectorAll("#kInhalt > .hinweis, #kInhalt .hinweis")].find((h) => /^Eingabe:/.test(h.textContent));
  if (tipp) tipp.classList.add("klein");
}
// Reiterklick: Unterbereiche merken nicht den Schülerbogen
const _bindeReiterV5 = bindeReiter;
bindeReiter = function (v, k) {
  _bindeReiterV5(v, k);
  v.querySelectorAll("[data-ktab]").forEach((b) => {
    const alt = b.onclick;
    b.onclick = () => { if (b.dataset.ktab === "schueler" && SCHUELER_BEREICHE.includes(ansicht.klasseTab)) { ansicht.schuelerId = null; ansicht.klasseTab = "schueler"; return neuZeichnen(k); } alt(); };
  });
};

// Kopfzeile: Klassenname mit Sek/Gym
const _kopfzeileV5 = kopfzeile;
kopfzeile = function () {
  _kopfzeileV5();
  if (aktTab === "klassen" && aktKlasse) {
    const k = daten.klassen.find((x) => x.id === aktKlasse), n = document.querySelector(".topbar .brandname");
    if (k && n) n.innerHTML = klassenChip(k) + ` <span class="badge kopfbadge">${k.zweig === "sek" ? "Sek" : "Gym"}</span>`;
  }
};

// Stundenplan von den Klassen aus erreichbar
function zumStundenplan() { ansicht.planRueck = { klasse: aktKlasse }; ansicht.kalSeite = "plan"; ansicht.kalMenu = false; aktKlasse = null; aktTab = "kalender"; render(); scrollTo(0, 0); }
const _renderKlassenV5 = renderKlassen;
renderKlassen = function (v) {
  _renderKlassenV5(v);
  $(".klkacheln", v).insertAdjacentHTML("afterend", `<div class="klfuss"><button class="klein" id="btnPlan">Stundenplan bearbeiten</button></div>`);
  $("#btnPlan", v).onclick = zumStundenplan;
};
const _renderEinstellungenV5 = renderEinstellungen;
renderEinstellungen = function (v) {
  _renderEinstellungenV5(v);
  v.querySelectorAll(".hinweis").forEach((h) => { if (/^Version /.test(h.textContent)) h.textContent = "Version " + APP_VERSION_V6; });
};
