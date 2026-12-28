// LehrerApp v1.7 – PC-Ansicht (ab 1000 px Breite): Seitenleiste, Übersicht als Startseite, Klasse zweispaltig.
// Am Handy bleibt alles wie bisher. In den Einstellungen lässt sich die klassische Ansicht zurückholen.
"use strict";

const APP_VERSION_V17 = "1.10.0";
const PC_BREITE = matchMedia("(min-width: 1000px)");
const PC_SCHLUESSEL = "lehrerapp.pcansicht";
function pcAnsichtWahl() { try { return localStorage.getItem(PC_SCHLUESSEL) || "neu"; } catch { return "neu"; } }
function pcAnsichtSetzen(w) { try { if (w === "neu") localStorage.removeItem(PC_SCHLUESSEL); else localStorage.setItem(PC_SCHLUESSEL, w); } catch {} }
const istPC = () => PC_BREITE.matches && pcAnsichtWahl() !== "klassisch";

// ---------- Seitenleiste ----------
const PC_NAV = [["start", "Übersicht"], ["unterricht", "Unterricht"], ["kalender", "Kalender"], ["klassen", "Klassen"], ["todo", "To Do"], ["gespraeche", "Gespräche"], ["ideen", "Ideenspeicher"], ["oberstufe", "Oberstufe"], ["lehrplan", "Lehrplan"]];
// Eigene Reihenfolge der Bereiche (daten.navReihe, gilt auf allen PCs); neue Bereiche kommen ans Ende
function pcNavReihe() {
  const alle = PC_NAV.map(([id]) => id), eigene = (daten.navReihe || []).filter((id) => alle.includes(id));
  return [...new Set([...eigene, ...alle])];
}
const pcNavStand = () => [...document.querySelectorAll(".pcliste [data-pcziel]")].map((b) => b.dataset.pcziel);
function pcNavOrdnen() {
  const liste = $(".pcliste"), soll = pcNavReihe();
  if (!liste || $(".zieht", liste) || pcNavStand().join() === soll.join()) return;
  soll.forEach((id) => liste.appendChild($(`[data-pcziel="${id}"]`, liste)));
}
function pcNavMerken() {
  const neu = pcNavStand();
  if (neu.join() === pcNavReihe().join()) return;
  if (neu.join() === PC_NAV.map(([id]) => id).join()) delete daten.navReihe; else daten.navReihe = neu;
  speichern();
}
// Ziehen mit Maus, Stift oder Finger; mit der Tastatur Alt + Pfeil hoch/runter
function pcNavZiehen(b) {
  let startY = 0, griff = 0, zeiger = null, zieht = false, gezogen = false;
  const ende = (behalten) => {
    if (zeiger === null) return;
    zeiger = null;
    if (!zieht) return;
    zieht = false; b.classList.remove("zieht"); b.style.transform = "";
    if (behalten) pcNavMerken(); else pcNavOrdnen();
    gezogen = true; setTimeout(() => (gezogen = false), 0);   // der Klick direkt nach dem Loslassen öffnet nichts
  };
  b.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || !e.isPrimary) return;
    zeiger = e.pointerId; startY = e.clientY; griff = e.clientY - b.getBoundingClientRect().top;
    b.setPointerCapture(zeiger);   // gleich beim Drücken, sonst geht eine schnelle Bewegung verloren
  });
  b.addEventListener("pointermove", (e) => {
    if (e.pointerId !== zeiger) return;
    if (!zieht) {
      if (Math.abs(e.clientY - startY) < 6) return;
      zieht = true; b.classList.add("zieht");
    }
    // Verschoben werden die Nachbarn, das gezogene Symbol bleibt im Baum an seiner Stelle
    b.style.transform = "";
    const oben = e.clientY - griff, mitte = oben + b.offsetHeight / 2;
    for (let v = b.previousElementSibling; v && mitte < v.getBoundingClientRect().bottom - v.offsetHeight / 2; v = b.previousElementSibling) b.after(v);
    for (let n = b.nextElementSibling; n && mitte > n.getBoundingClientRect().top + n.offsetHeight / 2; n = b.nextElementSibling) b.before(n);
    const liste = b.parentElement.getBoundingClientRect();
    const y = Math.min(Math.max(oben, liste.top), liste.bottom - b.offsetHeight);
    b.style.transform = `translateY(${y - b.getBoundingClientRect().top}px)`;
  });
  b.addEventListener("pointerup", () => ende(true));
  b.addEventListener("pointercancel", () => ende(false));
  b.addEventListener("click", (e) => { if (gezogen) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);
  b.addEventListener("keydown", (e) => {
    if (!e.altKey || (e.key !== "ArrowUp" && e.key !== "ArrowDown")) return;
    e.preventDefault();
    const hoch = e.key === "ArrowUp", nachbar = hoch ? b.previousElementSibling : b.nextElementSibling;
    if (!nachbar) return;
    if (hoch) b.after(nachbar); else b.before(nachbar);
    pcNavMerken();
  });
}
// Zugeklappt bleiben nur die Symbole stehen; die Wahl merkt sich das Gerät
const PC_LEISTE = "lehrerapp.seitenleisteZu";
const pcLeisteZu = () => lsGet(PC_LEISTE, false) === true;
const PC_LEISTE_SYMBOL = '<svg class="sym" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="5" width="17" height="14" rx="2"/><path d="M9.5 5v14"/></svg>';
const PC_KONTO_SYMBOL = '<svg class="sym" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8.5" r="3.5"/><path d="M5 19.5c0-3.5 3-6 7-6s7 2.5 7 6"/></svg>';
function pcLeisteStand() {
  const nav = $("#pcnav"), zu = istPC() && pcLeisteZu();
  document.documentElement.classList.toggle("pcschmal", zu);
  if (!nav) return;
  const k = $("#pcKlappen", nav), text = zu ? "Seitenleiste aufklappen" : "Seitenleiste zuklappen";
  k.title = text; k.setAttribute("aria-label", text); k.setAttribute("aria-expanded", String(!zu));
  // Zugeklappt nennt der Mauszeiger-Hinweis den Bereich
  nav.querySelectorAll("[data-pcziel]").forEach((b) => (b.title = zu ? b.querySelector("span").textContent : b.closest(".pcliste") ? "Zum Verschieben ziehen" : ""));
}
function pcLeisteKlappen(zu) { lsSet(PC_LEISTE, zu); pcLeisteStand(); }
function pcRahmen() {
  const an = istPC();
  document.documentElement.classList.toggle("pc", an);
  let nav = $("#pcnav");
  if (an && !nav) {
    document.body.insertAdjacentHTML("afterbegin", `<aside class="pcnav" id="pcnav">
      <div class="pcmarke"><span class="pclogo" aria-hidden="true">LA</span><span class="pcname">LehrerApp</span><button class="pcklappen" id="pcKlappen" aria-controls="pcnav">${PC_LEISTE_SYMBOL}</button></div>
      <nav class="pcliste" aria-label="Hauptnavigation">${PC_NAV.map(([id, t]) => `<button data-pcziel="${id}">${symbol(id)}<span>${t}</span><b class="pczahl" hidden></b></button>`).join("")}</nav>
      <div class="pcunten"><button data-pcziel="einstellungen">${symbol("einstellungen")}<span>Einstellungen</span></button><button class="pcklappen pckontosym" id="pcKontoAuf" title="Konto anzeigen" aria-label="Konto anzeigen">${PC_KONTO_SYMBOL}</button><div id="pcKonto"></div></div>
    </aside>`);
    nav = $("#pcnav");
    nav.querySelectorAll("[data-pcziel]").forEach((b) => (b.onclick = () => zeigeTab(b.dataset.pcziel)));
    nav.querySelectorAll(".pcliste [data-pcziel]").forEach(pcNavZiehen);
    $("#pcKlappen", nav).onclick = () => pcLeisteKlappen(!pcLeisteZu());
    $("#pcKontoAuf", nav).onclick = () => { pcLeisteKlappen(false); $("#pcKonto button")?.focus(); };
  }
  pcLeisteStand(); pcNavOrdnen();
  // Anmeldung und Abgleich-Status wandern in die Seitenleiste
  const konto = $("#account");
  if (an && konto.parentElement.id !== "pcKonto") $("#pcKonto").appendChild(konto);
  if (!an && konto.parentElement.id === "pcKonto") $(".topbar").appendChild(konto);
  if (!nav) return;
  nav.hidden = !an;
  nav.querySelectorAll("[data-pcziel]").forEach((b) => b.classList.toggle("aktiv", b.dataset.pcziel === aktTab));
  const ueber = todos().filter(ueberfaellig).length, z = nav.querySelector('[data-pcziel="todo"] .pczahl');
  z.hidden = !ueber; z.textContent = ueber;
}
PC_BREITE.addEventListener("change", () => render());

// ---------- Übersicht (Startseite am PC) ----------
function pcStundeOeffnen(key, datumIso) {
  ansicht.kalSeite = { stunde: key, datum: datumIso }; ansicht.kalRueck = null; ansicht.kalRueckTab = null;
  aktTab = "kalender"; aktKlasse = null; render(); scrollTo(0, 0);
}
function pcTagOeffnen(datumIso) {
  ansicht.kalSeite = null; ansicht.kalDatum = datumIso; ansicht.kalModus = "tag"; aktTab = "kalender"; aktKlasse = null; render(); scrollTo(0, 0);
}
// Kleiner Monatskalender: Wochen laufen fortlaufend, sechs sind sichtbar; Titel und Hervorhebung folgen dem Scrollen
const PCM_BLOCK = 52; // so viele Wochen kommen am Rand jeweils dazu
function pcmWocheHtml(mon, heuteIso) {
  let h = `<div class="pcmraster pcmwoche"><span class="pcmkw">${kalenderwoche(mon)}</span>`;
  for (let i = 0; i < 7; i++) {
    const d = plusTage(mon, i), iso = dISO(d), fi = freiInfo(iso);
    const name = `${TAGE_LANG[i]}, ${d.getDate()}. ${MONATE[d.getMonth()]} ${d.getFullYear()}${fi ? ` · ${fi.name}` : ""}`;
    h += `<button class="pcmtag anders ${fi ? "frei" : i > 4 ? "we" : ""} ${iso === heuteIso ? "heute" : ""}" tabindex="-1"
      data-pcmtag="${iso}" title="${esc(name)}" aria-label="${esc(name)}" ${iso === heuteIso ? 'aria-current="date"' : ""}>${d.getDate()}</button>`;
  }
  return h + "</div>";
}
function pcMonatZeichnen(v) {
  const box = $("#pcmWochen", v), titel = $("#pcmTitel", v), heute = new Date(), heuteIso = dISO(heute);
  const wochen = (von, n) => Array.from({ length: n }, (_, i) => pcmWocheHtml(plusTage(von, 7 * i), heuteIso)).join("");
  const abstand = (a, b) => Math.round((b - a) / (7 * 86400000));
  const monatsStart = (d, r = 0) => new Date(d.getFullYear(), d.getMonth() + r, 1);
  // Beim Neuzeichnen der Übersicht bleibt die Stelle erhalten
  const oben = ansicht.pcMonat ? ausISO(ansicht.pcMonat) : montagVon(monatsStart(heute));
  let start = plusTage(oben, -7 * PCM_BLOCK), ende = plusTage(oben, 7 * PCM_BLOCK);
  box.innerHTML = wochen(start, 2 * PCM_BLOCK);
  const hoehe = box.firstElementChild.offsetHeight;

  let gezeigt = "", monat = null, ziel = null, zielZeit = 0;
  // Als aktueller Monat gilt der Monat, der die Mitte des Fensters füllt
  const stand = () => {
    const mon = plusTage(start, 7 * Math.round(box.scrollTop / hoehe));
    ansicht.pcMonat = dISO(mon);
    monat = monatsStart(plusTage(mon, 17));
    const kennung = dISO(monat).slice(0, 7);
    if (kennung === gezeigt) return;
    box.querySelectorAll(".pcmtag:not(.anders)").forEach((b) => { b.classList.add("anders"); b.tabIndex = -1; });
    box.querySelectorAll(`[data-pcmtag^="${kennung}"]`).forEach((b) => { b.classList.remove("anders"); b.tabIndex = 0; });
    titel.textContent = `${MONATE[monat.getMonth()]} ${monat.getFullYear()}`;
    gezeigt = kennung;
  };
  const erweitern = (mon) => {
    while (abstand(start, mon) < 8) {
      const pos = box.scrollTop;
      start = plusTage(start, -7 * PCM_BLOCK);
      box.insertAdjacentHTML("afterbegin", wochen(start, PCM_BLOCK));
      box.scrollTop = pos + PCM_BLOCK * hoehe;
      gezeigt = "";
    }
    while (abstand(mon, ende) < 16) {
      box.insertAdjacentHTML("beforeend", wochen(ende, PCM_BLOCK));
      ende = plusTage(ende, 7 * PCM_BLOCK);
      gezeigt = "";
    }
  };
  const zuMonat = (m) => {
    ziel = m; zielZeit = Date.now();
    const mon = montagVon(m);
    erweitern(mon);
    box.scrollTo({ top: abstand(start, mon) * hoehe, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };
  // Schnelle Klicks zählen ab dem angesteuerten Monat, auch wenn die Bewegung noch läuft
  const blaettern = (r) => zuMonat(monatsStart(ziel && Date.now() - zielZeit < 800 ? ziel : monat, r));

  box.scrollTop = PCM_BLOCK * hoehe;
  stand();
  box.addEventListener("scroll", () => { erweitern(plusTage(start, 7 * Math.round(box.scrollTop / hoehe))); stand(); }, { passive: true });
  box.onclick = (e) => { const b = e.target.closest("[data-pcmtag]"); if (b) pcTagOeffnen(b.dataset.pcmtag); };
  $("#pcmZur", v).onclick = () => blaettern(-1);
  $("#pcmVor", v).onclick = () => blaettern(1);
  titel.onclick = () => zuMonat(monatsStart(heute));
}
function pcHeuteHtml(stunden, termine, jetzt) {
  const hhmm = `${pad2(jetzt.getHours())}:${pad2(jetzt.getMinutes())}`;
  let naechsteGefunden = false;
  const zeilen = [
    ...stunden.map((s) => ({ art: "stunde", zeit: s.von || "99", s })),
    ...termine.map((e) => ({ art: "termin", zeit: e.ganztag ? "" : e.von, e }))
  ].sort((a, b) => a.zeit.localeCompare(b.zeit));
  if (!zeilen.length) return `<div class="hinweis">Heute stehen keine Stunden und Termine an.</div>`;
  return zeilen.map((z) => {
    if (z.art === "termin") {
      const e = z.e;
      const attr = gespAttribut(e), tag = attr ? "button" : "div", g = e.gespraech;
      return `<${tag} class="pczeile" ${attr}><div class="pczeit"><b>${e.ganztag ? "ganztags" : esc(e.von)}</b>${e.ganztag || !e.bis ? "" : `<span>bis ${esc(e.bis)}</span>`}</div>
        <span class="pcmarke-termin ${e.eigen ? "g" : ""}">${e.eigen ? "Gespräch" : "Termin"}</span>
        <div class="pctext"><b>${esc(e.titel)}</b><span>${g ? esc(g.ergebnis) || "protokolliert" : "Outlook" + (e.ort ? " · " + esc(e.ort) : "")}</span></div>${attr && !g ? `<span class="gplus">+ Protokoll</span>` : ""}</${tag}>`;
    }
    const s = z.s, vorbei = (s.bis || s.von) < hhmm, thema = stundenThema(s), q = sequenzVon(s.info.seq);
    let status = "";
    if (s.info.ausfall) status = `<span class="pcstatus">fällt aus</span>`;
    else if (vorbei) status = `<span class="pcstatus">gehalten ✓</span>`;
    else if (!naechsteGefunden) { naechsteGefunden = true; status = `<span class="pcbald">als Nächstes</span>`; }
    const unter = [q && !s.info.thema ? "" : q ? `Sequenz „${esc(q.titel)}“` : "", s.raum ? esc(s.raum) : "", s.info.onenote ? "OneNote verknüpft" : ""].filter(Boolean).join(" · ");
    return `<button class="pczeile ${vorbei || s.info.ausfall ? "vorbei" : ""} ${status.includes("pcbald") ? "bald" : ""}" data-pcstunde="${esc(s.key)}" data-datum="${esc(s.datum)}">
      <div class="pczeit"><b>${esc(String(s.nr))}.</b><span>${esc(s.von)}–${esc(s.bis)}</span></div>
      ${stundenChip(s)}
      <div class="pctext"><b class="${thema ? "" : "ohne"}">${thema ? esc(thema) : "noch kein Inhalt"}</b>${unter ? `<span>${unter}</span>` : ""}</div>
      ${status}</button>`;
  }).join("");
}
function renderPcStart(v) {
  const jetzt = new Date(), iso = dISO(jetzt);
  const frei = freiGrund(iso);
  const wbMon = wochentag(jetzt) > 5 ? plusTage(montagVon(jetzt), 7) : montagVon(jetzt);
  const wb = brauchtAB() ? wochenBuchstabe(wbMon) : null;
  const kopf = [`KW ${kalenderwoche(jetzt)}`, wb ? `${wb}-Woche` : "", frei || ""].filter(Boolean).join(" · ");
  const stunden = stundenAm(jetzt);
  const naechste = naechsteStunde();

  // Aufgaben: Überfälliges zuerst, dann nach Fälligkeit, ohne Datum zuletzt
  const offen = todos().filter((t) => !t.erledigt).sort((a, b) => (a.faellig || "9999").localeCompare(b.faellig || "9999"));
  const aufgaben = offen.slice(0, 6).map((t) => {
    const kl = t.klasseId ? klasseVon(t.klasseId) : null, f = faelligText(t);
    return `<li class="pcaufgabe"><input type="checkbox" id="pcT${esc(t.id)}" data-pchaken="${esc(t.id)}">
      <label for="pcT${esc(t.id)}">${esc(t.text)}<span>${f ? (ueberfaellig(t) ? `<b class="pcfrist">${esc(f)}</b>` : esc(f)) : ""}${kl ? " " + klassenChip(kl) : ""}</span></label></li>`;
  }).join("");

  // Diese Woche: Mo–Fr (am Wochenende die nächste Woche)
  const tage = [0, 1, 2, 3, 4].map((i) => {
    const d = plusTage(wbMon, i), di = dISO(d), fr = freiGrund(di);
    const st = stundenAm(d).filter((s) => !s.info.ausfall);
    return `<button class="pctag ${di === iso ? "heute" : ""} ${fr ? "frei" : ""}" data-pctag="${di}">
      <b>${TAGE[i]} ${d.getDate()}.${di === iso ? " · heute" : ""}</b>
      ${fr ? `<span class="hinweis">${esc(fr)}</span>` : st.map((s) => `<span class="pcchip ${klassenFarbKlasse(klasseVon(s.klasseId))}">${esc(String(s.nr))} · ${esc(stundenName(s))}</span>`).join("")}
    </button>`;
  }).join("");

  v.innerHTML = `
    <div class="pckopfzeile">
      <div><div class="hinweis">${esc(kopf)}</div><h1>${esc(jetzt.toLocaleDateString("de-DE", { weekday: "long", day: "numeric", month: "long" }))}</h1></div>
      <div class="zeile"><button id="pcNeuGesp">+ Gespräch</button><button id="pcNeuTodo">+ Aufgabe</button>${naechste ? `<button class="primary" id="pcNaechste">Nächste Stunde öffnen</button>` : ""}</div>
    </div>
    <div class="pcraster">
      <section class="karte pcbreit"><div class="pckarte-kopf"><h2>Heute im Unterricht</h2><button class="link" id="pcWoche">Woche ansehen</button></div>
        <div id="pcHeute">${pcHeuteHtml(stunden, kalTermineAm([], jetzt), jetzt)}</div><div class="hinweis" id="pcOutlook"></div></section>
      <section class="karte"><div class="pckarte-kopf"><h2>Aufgaben</h2><button class="link" id="pcAlleTodo">Alle ${offen.length}</button></div>
        ${aufgaben ? `<ul class="pcaufgaben">${aufgaben}</ul>` : `<div class="hinweis">Nichts offen.</div>`}</section>
      <section class="karte pcbreit"><div class="pckarte-kopf"><h2>${wbMon > jetzt ? "Nächste Woche" : "Diese Woche"}</h2></div><div class="pcwoche">${tage}</div></section>
      <section class="karte pcmonat" aria-label="Monatskalender">
        <div class="pcmkopf"><button class="kpfeil" id="pcmZur" aria-label="voriger Monat">‹</button>
          <h2 aria-live="polite"><button id="pcmTitel" title="Zum aktuellen Monat"></button></h2>
          <button class="kpfeil" id="pcmVor" aria-label="nächster Monat">›</button></div>
        <div class="pcmraster"><span class="pcmkw">KW</span>${TAGE.map((t) => `<span class="pcmwt">${t}</span>`).join("")}</div>
        <div class="pcmwochen" id="pcmWochen"></div></section>
      <section class="karte pcbreit pcideen" id="pcIdeen">${ideenKastenHtml()}</section>
    </div>`;
  pcMonatZeichnen(v);
  ideenKastenBinden($("#pcIdeen", v));

  const binden = () => { gespBinden(v); v.querySelectorAll("[data-pcstunde]").forEach((b) => (b.onclick = () => pcStundeOeffnen(b.dataset.pcstunde, b.dataset.datum))); };
  $("#pcNeuGesp", v).onclick = () => gespOeffnen({ vorgabe: gespVorschlag() });
  binden();
  $("#pcNeuTodo", v).onclick = () => { zeigeTab("todo"); ansicht.todoNeuOffen = true; render(); };
  $("#pcAlleTodo", v).onclick = () => zeigeTab("todo");
  $("#pcWoche", v).onclick = () => zeigeTab("unterricht");
  if (naechste) $("#pcNaechste", v).onclick = () => pcStundeOeffnen(naechste.s.key, naechste.s.datum);
  v.querySelectorAll("[data-pchaken]").forEach((c) => (c.onchange = () => {
    const t = todos().find((x) => x.id === c.dataset.pchaken); if (!t) return;
    t.erledigt = true; t.erledigtAm = new Date().toISOString(); speichern(); toast("Erledigt"); render();
  }));
  v.querySelectorAll("[data-pctag]").forEach((b) => (b.onclick = () => pcTagOeffnen(b.dataset.pctag)));

  // Outlook-Termine von heute nachladen (nur lesen)
  const von = new Date(jetzt.getFullYear(), jetzt.getMonth(), jetzt.getDate());
  outlookTermine(von, plusTage(von, 1)).then((ev) => {
    if (aktTab !== "start" || !$("#pcHeute")) return;
    if (ev === null) { $("#pcOutlook").textContent = outlookFehler === "anmelden" ? "Outlook-Termine erscheinen, sobald du dich mit Microsoft anmeldest." : ""; return; }
    $("#pcHeute").innerHTML = pcHeuteHtml(stunden, kalTermineAm(ev, jetzt), new Date());
    binden();
  });
}

// ---------- Klasse zweispaltig: links die Stunden, rechts Planung, Schüler oder Lehrplan ----------
const _renderKlasseV17 = renderKlasse;
renderKlasse = async function (v, k) {
  if (!k || !istPC()) return _renderKlasseV17(v, k);
  if (_letzteKlasse !== k.id) { ansicht.klasseTab = "schueler"; ansicht.schuelerId = null; ansicht.seqId = ansicht.seqEdit = null; _letzteKlasse = k.id; }
  if (!ansicht.klasseTab || ansicht.klasseTab === "stunden") ansicht.klasseTab = "schueler";
  const r = await _renderKlasseV17(v, k);
  if (aktKlasse !== k.id || $(".pczwei", v)) return r;

  const rechts = document.createElement("div");
  rechts.className = "pcrechts";
  while (v.firstChild) rechts.appendChild(v.firstChild);
  const reiter = $(".ktabs", rechts);
  if (reiter) { $('[data-ktab="stunden"]', reiter)?.remove(); reiter.classList.remove("vier"); }

  v.innerHTML = `<div class="pczwei"><section class="karte pclinks">
      <div class="pckarte-kopf"><h2>Stunden</h2><div class="zeile"><button class="klein" id="pcPlan">Stundenplan</button><button class="klein" id="pcKlBearb">Klasse bearbeiten</button></div></div>
      <div id="pcBearbForm"></div><div id="pcStunden" class="pcstd"></div></section></div>`;
  $(".pczwei", v).appendChild(rechts);
  renderKlassenStunden($("#pcStunden", v), k);
  $("#pcPlan", v).onclick = zumStundenplan;
  $("#pcKlBearb", v).onclick = () => klassenFormular($("#pcBearbForm", v), k);

  // Gehaltene Stunden ohne Inhalt zu einer Zeile zusammenfassen
  const gehalten = $$("#pcStunden .ksblock", v)[1];
  if (gehalten) {
    const ohne = [...gehalten.querySelectorAll("li")].filter((li) => li.querySelector(".ksthema.ohne") && !li.querySelector(".kszeile.ausfall"));
    ohne.forEach((li) => li.classList.add("pcohne"));
    if (ohne.length === gehalten.querySelectorAll("li").length) gehalten.classList.add("nurohne");
    if (ohne.length) {
      gehalten.insertAdjacentHTML("beforeend", `<button class="pcnachtragen" id="pcOhne">${ohne.length} Stunde${ohne.length === 1 ? "" : "n"} ohne Inhalt – anzeigen und nachtragen</button>`);
      $("#pcOhne", v).onclick = (e) => { $("#pcStunden", v).classList.add("alle"); e.target.remove(); };
    }
  }
  return r;
};
const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];

// ---------- Einbindung ----------
const _renderV17 = render;
render = function () {
  pcRahmen();
  const start = istPC() && aktTab === "start";
  document.body.classList.toggle("pcstart", start);
  if (!start) ansicht.pcMonat = null;   // die Übersicht beginnt wieder beim aktuellen Monat
  if (start) {
    if (typeof endlosAufraeumen === "function") { endlosAufraeumen(); $("#view").classList.remove("endlos"); }
    renderAccount(); kopfzeile();
    return renderPcStart($("#view"));
  }
  return _renderV17();
};

const _renderEinstellungenV17 = renderEinstellungen;
renderEinstellungen = function (v) {
  _renderEinstellungenV17(v);
  v.querySelectorAll(".hinweis").forEach((h) => { if (/^Version /.test(h.textContent)) h.textContent = "Version " + APP_VERSION_V17; });
  const akt = pcAnsichtWahl() === "klassisch" ? "klassisch" : "neu";
  const karte = `<div class="karte">
    <strong>Ansicht am PC</strong>
    <div class="segment breit pcwahl">${[["neu", "Neu mit Seitenleiste"], ["klassisch", "Klassisch"]].map(([w, t]) =>
      `<button data-pcansicht="${w}" class="${w === akt ? "aktiv" : ""}">${t}</button>`).join("")}</div>
    <div class="hinweis">Gilt nur für breite Bildschirme (ab 1000 px) auf diesem Gerät. „Klassisch“ zeigt die App wie bis Version 1.6.</div>
    <div class="hinweis" style="margin-top:8px">Die Symbole der Seitenleiste kannst du mit gedrückter Maustaste verschieben.</div>
    ${daten.navReihe ? `<button class="klein" id="pcReiheWeg" style="margin-top:8px">Ursprüngliche Reihenfolge</button>` : ""}
  </div>`;
  const erste = v.querySelector(":scope > .karte");
  if (erste) erste.insertAdjacentHTML("afterend", karte); else v.insertAdjacentHTML("afterbegin", karte);
  if ($("#pcReiheWeg", v)) $("#pcReiheWeg", v).onclick = () => { delete daten.navReihe; speichern(); toast("Reihenfolge zurückgesetzt"); render(); };
  v.querySelectorAll("button[data-pcansicht]").forEach((b) => (b.onclick = () => {
    pcAnsichtSetzen(b.dataset.pcansicht);
    toast(b.dataset.pcansicht === "klassisch" ? "Klassische Ansicht" : "Neue PC-Ansicht");
    render();
  }));
};
