// LehrerApp v1.4 – Sequenzplanung (Reiter „Planung“ in der Klasse) und Verschieben von Stunden
// Die Inhalte stehen weiterhin nur in den Stunden (daten.kalender.stunden). Eine Sequenz ist
// daten.sequenzen = [{ id, klasseId, titel, sp, onenote }], die Stunden verweisen mit „seq“ darauf.
"use strict";

const sequenzen = () => (daten.sequenzen = daten.sequenzen || []);
const sequenzenDerKlasse = (id) => sequenzen().filter((q) => q.klasseId === id);
const sequenzVon = (id) => sequenzen().find((q) => q.id === id) || null;

// ---------- Termine einer Klasse ----------
const planEnde = (abIso) => (kal().ende && kal().ende >= abIso ? ausISO(kal().ende) : plusTage(ausISO(abIso), 200));
// Vertretungen gehören nicht zur eigenen Planung
const termineAb = (k, abIso) => stundenDerKlasse(k, ausISO(abIso), planEnde(abIso)).filter((s) => s.art !== "vertretung");
const PLAN_MERKMALE = ["ausfall", "fest"];   // gehören zum Termin, nicht zum Inhalt
const belegt = (s) => Object.keys(s.info).some((x) => !PLAN_MERKMALE.includes(x));
const nutzbar = (s) => !s.info.ausfall && !s.info.fest;
function inhaltVon(info) { const i = { ...info }; PLAN_MERKMALE.forEach((x) => delete i[x]); return i; }
function inhaltSetzen(s, inhalt) {
  const st = kal().stunden, neu = { ...(inhalt || {}) };
  PLAN_MERKMALE.forEach((x) => { if (s.info[x]) neu[x] = true; });
  (s.keys || [s.key]).forEach((x) => delete st[x]);
  if (Object.keys(neu).length) st[s.key] = neu;
  s.info = neu;
  lehrplanAbgleichen(s);
}

// ---------- Anzeige in Stunden, Wochenansicht und Kalender ----------
// Platz in der Sequenz („2 von 5“); ausgefallene Stunden zählen nicht mit
const _platz = { stand: null, je: {} };
function sequenzPlatz(s) {
  const k = klasseVon(s.klasseId), id = s.info.seq;
  if (!k || !id || s.info.ausfall) return "";
  if (_platz.stand !== daten.geaendert) { _platz.stand = daten.geaendert; _platz.je = {}; }
  const je = (_platz.je[k.id] = _platz.je[k.id] || sequenzStunden(k));
  const liste = (je[id] || []).filter((x) => !x.info.ausfall), n = terminFinden(liste, s.key);
  return n < 0 ? "" : `${n + 1} von ${liste.length}`;
}
// Eigenes Thema der Stunde, sonst die Sequenz, zu der sie gehört
function stundenThema(s) {
  if (s.info.thema) return s.info.thema;
  const q = sequenzVon(s.info.seq); if (!q) return "";
  const platz = sequenzPlatz(s);
  return q.titel + (platz ? ` (${platz})` : "");
}

// ---------- OneNote-Abschnitt der Sequenz ----------
// q.onenote = { id, title, label, url, app }
const oneNoteAdresse = (o) => (o ? oneNoteAppUrl(o.app) || (/^https:/i.test(o.url || "") ? o.url : "") : "");
const oneNoteZiel = (o) => `href="${esc(oneNoteAdresse(o))}"${oneNoteAppUrl(o.app) ? "" : ` target="_blank" rel="noopener"`}`;
const abschnittFeld = (o) => `<label for="qOn">OneNote-Abschnitt</label>
  <select id="qOn"><option value="">– keiner –</option>${o ? `<option value="${esc(o.id)}" selected>${esc(o.label)}</option>` : ""}</select>
  <div class="hinweis" id="qOnHinweis"></div>`;
// Liste nachladen, nach Notizbuch gruppiert; die aktuelle Auswahl bleibt erhalten
async function abschnitteLaden(el) {
  const sel = $("#qOn", el), h = $("#qOnHinweis", el);
  try {
    if (!(await getToken())) { h.textContent = "Melde dich oben mit Microsoft an, um einen Abschnitt auszuwählen."; return; }
    h.innerHTML = `<span class="spinner"></span> Lade OneNote-Abschnitte …`;
    const abs = await ladeAbschnitte(), gruppen = {}, wahl = sel.value;
    abs.forEach((a) => { const n = a.parentNotebook?.displayName || "Notizbuch"; (gruppen[n] = gruppen[n] || []).push(a); });
    const fehlt = wahl && !abs.some((a) => a.id === wahl) ? sel.selectedOptions[0].outerHTML : "";
    sel.innerHTML = `<option value="">– keiner –</option>${fehlt}` + Object.entries(gruppen).map(([n, l]) =>
      `<optgroup label="${esc(n)}">${l.map((a) => `<option value="${esc(a.id)}" data-label="${esc(n + " › " + a.displayName)}">${esc(a.displayName)}</option>`).join("")}</optgroup>`).join("");
    sel.value = wahl;
    h.textContent = abs.length ? "" : "In deinem OneNote wurden keine Abschnitte gefunden.";
  } catch (e) { h.textContent = "OneNote konnte nicht geladen werden: " + e.message; }
}
function abschnittGewaehlt(el) {
  const sel = $("#qOn", el), o = sel.selectedOptions[0];
  return sel.value ? { id: sel.value, title: o.textContent, label: o.dataset.label || o.textContent } : null;
}
// Öffnen-Links von Microsoft holen und zur Sequenz speichern
async function abschnittLinks(id) {
  const o = sequenzVon(id)?.onenote; if (!o || o.app) return false;
  const neu = { ...o };
  await ladeOneNoteLinks(neu, "sections");
  const q = sequenzVon(id);
  if (q?.onenote?.id !== neu.id || (neu.app === o.app && neu.url === o.url)) return false;
  q.onenote = neu; speichern(); return true;
}
function abschnittHtml(o) {
  if (!o) return "";
  const web = /^https:/i.test(o.url || "") ? o.url : "", adresse = oneNoteAdresse(o);
  const inhalt = `<span aria-hidden="true">📓</span><span class="sqontext"><b>${esc(o.title)}</b><span>${adresse ? "In OneNote öffnen" : "Zum Öffnen bitte einmal mit Microsoft anmelden"}</span></span>`;
  return (adresse ? `<a class="sqon" ${oneNoteZiel(o)}>${inhalt}<span class="spfeil" aria-hidden="true">›</span></a>` : `<div class="sqon">${inhalt}</div>`)
    + (web && oneNoteAppUrl(o.app) ? `<a class="sqonweb" href="${esc(web)}" target="_blank" rel="noopener">Stattdessen im Browser öffnen</a>` : "");
}

// ---------- Verschieben ----------
// umzuege = [[von, nach], …]: Inhalte und zugehörige Aufgaben wandern gemeinsam
function umziehen(umzuege) {
  const inhalte = umzuege.map(([von]) => inhaltVon(von.info));
  const aufgaben = umzuege.map(([von]) => todos().filter((t) => t.stunde && !t.erledigt && (von.keys || [von.key]).includes(t.stunde.key)));
  umzuege.forEach(([von]) => inhaltSetzen(von, null));
  umzuege.forEach(([von, nach], n) => {
    inhaltSetzen(nach, inhalte[n]);
    aufgaben[n].forEach((t) => {
      if (t.faellig && t.faellig === vorherigerSchultag(von.datum)) t.faellig = vorherigerSchultag(nach.datum);
      t.stunde = { key: nach.key, datum: nach.datum };
    });
  });
}
const terminFinden = (liste, key) => liste.findIndex((s) => s.key === key || (s.keys || []).includes(key));
// Ab dieser Stunde alles einen Termin später; die nächste leere Stunde fängt die Verschiebung auf.
// Ergebnis: Anzahl verschobener Stunden oder null, wenn bis Schuljahresende kein Termin mehr frei ist.
function spaeter(k, key, datumIso) {
  const alle = termineAb(k, datumIso), i = terminFinden(alle, key);
  if (i < 0 || !belegt(alle[i])) return 0;
  const kette = [alle[i]];
  let frei = false;
  for (let j = i + 1; j < alle.length && !frei; j++) if (nutzbar(alle[j])) { kette.push(alle[j]); frei = !belegt(alle[j]); }
  if (!frei) return null;
  // Eine als „fest“ markierte Stunde, die ausdrücklich verschoben wird, ist danach nicht mehr fest
  delete alle[i].info.fest;
  umziehen(kette.slice(0, -1).map((s, n) => [s, kette[n + 1]]));
  return kette.length - 1;
}
// Umgekehrt: eine leere Stunde davor wird aufgefüllt
function frueherKette(k, key, datumIso) {
  const ab = dISO(plusTage(ausISO(datumIso), -100)), heute = dISO(new Date());
  const alle = termineAb(k, kal().start && kal().start > ab ? kal().start : ab), i = terminFinden(alle, key);
  if (i < 0 || !belegt(alle[i]) || !nutzbar(alle[i])) return null;
  let v = i - 1; while (v >= 0 && !nutzbar(alle[v])) v--;
  if (v < 0 || belegt(alle[v]) || (alle[v].datum < heute && alle[i].datum >= heute)) return null;
  const kette = [alle[v]];
  for (let j = i; j < alle.length; j++) if (nutzbar(alle[j])) { if (!belegt(alle[j])) break; kette.push(alle[j]); }
  return kette;
}
function frueher(k, key, datumIso) {
  const kette = frueherKette(k, key, datumIso); if (!kette) return 0;
  umziehen(kette.slice(1).map((s, n) => [s, kette[n]]));
  return kette.length - 1;
}

// Rückgängig: Stand von Stunden, Lehrplan-Einträgen, Aufgaben und Sequenzen merken
function planStand() { return JSON.stringify([kal().stunden, daten.zuordnungen, todos(), sequenzen()]); }
function toastRueck(text, stand) {
  toast(text, 9000);
  const b = document.createElement("button");
  b.className = "toastknopf"; b.textContent = "Rückgängig";
  const geaendert = daten.geaendert;
  b.onclick = () => {
    if (daten.geaendert !== geaendert) return toast("Inzwischen wurde weitergearbeitet, Rückgängig geht nicht mehr.");
    const [st, zu, td, sq] = JSON.parse(stand);
    kal().stunden = st; daten.zuordnungen = zu; daten.todos = td; daten.sequenzen = sq;
    speichern(); $("#toast").hidden = true; render(); toast("Rückgängig gemacht");
  };
  $("#toast").appendChild(b);
}
const stundenWort = (n) => `${n} ${n === 1 ? "Stunde" : "Stunden"}`;
const KEIN_TERMIN = "Bis zum Schuljahresende ist kein Termin mehr frei. Es wurde nichts verschoben.";

// ---------- Stunden ohne Termin (freier Tag eingetragen, Stundenplan geändert) ----------
function ohneTermin(k) {
  const ids = new Set(sequenzenDerKlasse(k.id).map((q) => q.id));
  return Object.entries(kal().stunden).filter(([key, i]) => i.seq && ids.has(i.seq) && !key.startsWith("x_"))
    .filter(([key]) => stundeFinden(key, key.slice(0, 10))?.klasseId !== k.id)
    .map(([key, info]) => ({ key, datum: key.slice(0, 10), info })).sort((a, b) => a.datum.localeCompare(b.datum));
}
function einordnen(k) {
  let n = 0;
  // Von hinten nach vorn, damit die Reihenfolge erhalten bleibt
  for (const o of ohneTermin(k).reverse()) {
    const ziel = termineAb(k, o.datum).find(nutzbar);
    if (!ziel || (belegt(ziel) && spaeter(k, ziel.key, ziel.datum) === null)) return { n, voll: true };
    delete kal().stunden[o.key]; delete daten.zuordnungen["kal-" + o.key];
    const frisch = stundeFinden(ziel.key, ziel.datum);
    inhaltSetzen(frisch, inhaltVon(o.info));
    todos().forEach((t) => { if (t.stunde?.key === o.key && !t.erledigt) t.stunde = { key: frisch.key, datum: frisch.datum }; });
    n++;
  }
  return { n, voll: false };
}

// ---------- Reiter „Planung“ ----------
function sequenzStunden(k) {
  const start = kal().start || dISO(plusTage(new Date(), -200)), je = {};
  stundenDerKlasse(k, ausISO(start), planEnde(dISO(new Date()))).forEach((s) => { if (s.info.seq) (je[s.info.seq] = je[s.info.seq] || []).push(s); });
  return je;
}
const istGehalten = (s) => !s.info.ausfall && s.datum <= dISO(new Date());
const terminText = (s) => `${TAGE[wochentag(ausISO(s.datum)) - 1]} ${kurzDatum(ausISO(s.datum))}`;
function spAuswahl(k, gewaehlt) {
  const lp = LEHRPLAENE[k.zweig];
  return `<option value="">– keiner –</option>` + lp.baender[lp.bandFuer(Number(k.jahrgang))].map((sp) => `<option value="${esc(sp.id)}" ${sp.id === gewaehlt ? "selected" : ""}>${esc(sp.titel)}</option>`).join("");
}
const spThema = (k, id) => { const e = LEHRPLAENE[k.zweig].index[id]; return e ? lpTitelTeilen(e.obj.titel)[0] : ""; };

function renderPlanung(el, k) {
  const kk = kal();
  if (!kk.plan.some((p) => p.klasseId === k.id) && !kk.extra.some((e) => e.klasseId === k.id)) {
    el.innerHTML = `<div class="karte leer">Diese Klasse steht noch nicht im Stundenplan. Die Planung braucht die Unterrichtstermine.<br><button class="klein" id="sqPlan" style="margin-top:8px">Stundenplan bearbeiten</button></div>`;
    $("#sqPlan", el).onclick = zumStundenplan;
    return;
  }
  if (ansicht.seqId === "neu") return renderSequenzNeu(el, k);
  const q = sequenzVon(ansicht.seqId);
  if (q && q.klasseId === k.id) return ansicht.seqEdit ? renderSequenzBearbeiten(el, k, q) : renderSequenz(el, k, q);
  ansicht.seqId = null; ansicht.seqEdit = null;

  const je = sequenzStunden(k), lose = ohneTermin(k);
  const liste = sequenzenDerKlasse(k.id).map((x) => ({ q: x, st: je[x.id] || [] }))
    .sort((a, b) => (a.st[0]?.datum || "9").localeCompare(b.st[0]?.datum || "9"));
  el.innerHTML = `
    ${lose.length ? `<div class="karte"><strong><span class="badge offen">Offen</span> ${stundenWort(lose.length)} ohne Termin</strong>
      <div class="hinweis" style="margin:8px 0">Dort ist jetzt frei oder der Stundenplan wurde geändert: ${lose.map((o) => esc(o.info.thema || "ohne Thema")).join(", ")}</div>
      <button class="primary klein" id="sqEin">Auf die nächsten Termine legen</button></div>` : ""}
    ${liste.length ? `<ul class="sliste">${liste.map(({ q: x, st }) => {
      const n = st.filter(istGehalten).length;
      const zeit = st.length ? `${kurzDatum(ausISO(st[0].datum))}–${kurzDatum(ausISO(st[st.length - 1].datum))} · ${n} von ${st.length} gehalten` : "keine Termine";
      return `<li><button class="szeile" data-seq="${esc(x.id)}"><span class="sname">${esc(x.titel)}</span><span class="hinweis">${zeit}</span><span class="spfeil">›</span></button></li>`;
    }).join("")}</ul>` : `<div class="karte leer">Noch keine Sequenz geplant.</div>`}
    <div class="klfuss"><button class="primary" id="sqNeu">+ Neue Sequenz</button></div>`;
  el.querySelectorAll("[data-seq]").forEach((b) => (b.onclick = () => { ansicht.seqId = b.dataset.seq; neuZeichnen(k); scrollTo(0, 0); }));
  $("#sqNeu", el).onclick = () => { ansicht.seqId = "neu"; neuZeichnen(k); scrollTo(0, 0); };
  if ($("#sqEin", el)) $("#sqEin", el).onclick = () => {
    const stand = planStand(), r = einordnen(k);
    speichern(); neuZeichnen(k);
    toastRueck(r.voll ? `${stundenWort(r.n)} eingeordnet. Für den Rest ist bis Schuljahresende kein Termin frei.` : `${stundenWort(r.n)} eingeordnet.`, stand);
  };
}

// --- Neue Sequenz ---
function renderSequenzNeu(el, k) {
  const frei = termineAb(k, dISO(new Date())).filter((s) => nutzbar(s) && !belegt(s));
  if (!frei.length) { el.innerHTML = `<div class="karte leer">Bis zum Schuljahresende ist kein freier Termin mehr da.</div>`; return; }
  const themen = [];
  el.innerHTML = `<div class="karte">
      <h3 style="margin-top:0">Neue Sequenz</h3>
      <label for="qTitel">Titel</label><input id="qTitel" placeholder="z. B. Was ist Glück?">
      <label for="qSp">Lehrplan-Schwerpunkt</label><select id="qSp">${spAuswahl(k, "")}</select>
      ${abschnittFeld(null)}
      <div class="qzwei"><div><label for="qAb">Beginn</label><select id="qAb">${frei.map((s, i) => `<option value="${i}">${terminText(s)}</option>`).join("")}</select></div>
      <div><label for="qAnz">Anzahl Termine</label><input id="qAnz" type="number" inputmode="numeric" min="1" value="${Math.min(6, frei.length)}"></div></div>
      <div class="hinweis" id="qInfo" style="margin-top:8px"></div>
    </div>
    <div class="ksueber">Themen <span>kannst du auch später eintragen</span></div>
    <ul class="ksliste" id="qListe"></ul>
    <div class="klfuss"><button class="primary" id="qOk">Sequenz anlegen</button></div>`;
  const auswahl = () => { const ab = Number($("#qAb", el).value); return frei.slice(ab, ab + Math.max(0, Math.floor(Number($("#qAnz", el).value)) || 0)); };
  const zeichnen = () => {
    const w = auswahl(), wunsch = Math.floor(Number($("#qAnz", el).value)) || 0;
    $("#qListe", el).innerHTML = w.map((s, i) => `<li class="qzeile"><span class="ksdatum">${terminText(s)}${s.doppel ? "<small>Doppelstunde</small>" : ""}</span>
      <input data-n="${i}" aria-label="Thema am ${terminText(s)}" placeholder="${i + 1}. Thema" value="${esc(themen[i] || "")}"></li>`).join("");
    const std = w.reduce((n, s) => n + stundenGewicht(s), 0);
    $("#qInfo", el).textContent = !w.length ? "Bitte mindestens einen Termin angeben."
      : (wunsch > w.length ? `Bis Schuljahresende sind nur ${w.length} freie Termine da. ` : "") +
        `Zusammen ${std} Unterrichtsstunde${std === 1 ? "" : "n"}, letzter Termin: ${terminText(w[w.length - 1])} Ferien, Feiertage und schon geplante Stunden sind ausgelassen.`;
    el.querySelectorAll("[data-n]").forEach((f) => {
      f.oninput = () => (themen[f.dataset.n] = f.value);
      // Mehrere Zeilen einfügen: je Zeile ein Thema
      f.onpaste = (e) => {
        const zeilen = (e.clipboardData?.getData("text") || "").split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
        if (zeilen.length < 2) return;
        e.preventDefault();
        zeilen.forEach((z, i) => (themen[Number(f.dataset.n) + i] = z));
        const noetig = Number(f.dataset.n) + zeilen.length;
        if (noetig > auswahl().length) $("#qAnz", el).value = noetig;
        zeichnen();
      };
    });
  };
  zeichnen(); abschnitteLaden(el);
  $("#qAb", el).onchange = zeichnen; $("#qAnz", el).oninput = zeichnen;
  $("#qOk", el).onclick = () => {
    const w = auswahl(), sp = $("#qSp", el).value, titel = $("#qTitel", el).value.trim() || (sp ? spThema(k, sp) : "");
    if (!titel) return toast("Bitte einen Titel eingeben oder einen Schwerpunkt wählen.");
    if (!w.length) return toast("Bitte mindestens einen Termin angeben.");
    const q = { id: uid(), klasseId: k.id, titel, sp }, ab = abschnittGewaehlt(el);
    if (ab) q.onenote = ab;
    sequenzen().push(q);
    w.forEach((s, i) => inhaltSetzen(s, sequenzInhalt(q, (themen[i] || "").trim())));
    speichern();
    ansicht.seqId = q.id; ansicht.seqEdit = null;
    NAV.stapel[NAV.stapel.length - 1] = navZustand();   // Zurück führt zur Übersicht, nicht ins leere Formular
    neuZeichnen(k); scrollTo(0, 0); toast("Sequenz angelegt");
  };
}
function sequenzInhalt(q, thema) {
  const i = { seq: q.id };
  if (thema) i.thema = thema;
  if (q.sp) { i.sp = q.sp; i.spStatus = "behandelt"; }
  return i;
}

// --- Eine Sequenz ansehen: Stunde antippen zum Bearbeiten ---
function renderSequenz(el, k, q) {
  const st = sequenzStunden(k)[q.id] || [], thema = q.sp ? spThema(k, q.sp) : "";
  const naechste = st.find((s) => !s.info.ausfall && s.datum >= dISO(new Date()));
  el.innerHTML = `
    <h2 class="sqtitel">${esc(q.titel)}</h2>
    <div class="hinweis" style="margin-bottom:16px">${thema ? "Lehrplan: " + esc(thema) + " · " : ""}${st.filter(istGehalten).length} von ${st.length} gehalten</div>
    <div id="sqOn">${abschnittHtml(q.onenote)}</div>
    <ul class="ksliste">${st.map((s) => `<li><button class="kszeile ${s.info.ausfall ? "ausfall" : ""}" data-stunde="${esc(s.key)}" data-datum="${esc(s.datum)}">
      <span class="ksdatum">${terminText(s)}</span>
      <span class="ksthema ${s.info.thema ? "" : "ohne"}">${esc(s.info.thema || "ohne Thema")}</span>
      ${s.info.ausfall ? `<span class="ksha">Ausfall</span>` : s === naechste ? `<span class="ksha">als Nächstes</span>` : istGehalten(s) ? `<span class="ksha" aria-label="gehalten">✓</span>` : s.info.fest ? `<span class="ksha">fest</span>` : ""}
    </button></li>`).join("") || `<li class="hinweis ksleer">Keine Termine.</li>`}</ul>
    <div class="klfuss"><button class="klein" id="sqEdit">Sequenz bearbeiten</button></div>`;
  abschnittLinks(q.id).then(() => { const f = $("#sqOn", el); if (f && ansicht.seqId === q.id) f.innerHTML = abschnittHtml(sequenzVon(q.id)?.onenote); });
  $("#sqEdit", el).onclick = () => { ansicht.seqEdit = true; neuZeichnen(k); scrollTo(0, 0); };
  el.querySelectorAll("[data-stunde]").forEach((b) => (b.onclick = () => {
    ansicht.kalSeite = { stunde: b.dataset.stunde, datum: b.dataset.datum }; ansicht.kalRueck = k.id; ansicht.kalRueckTab = "planung";
    aktTab = "kalender"; aktKlasse = null; render(); scrollTo(0, 0);
  }));
}

// --- Sequenz bearbeiten: jede Eingabe wird sofort gespeichert ---
function renderSequenzBearbeiten(el, k, q) {
  const st = sequenzStunden(k)[q.id] || [], heute = dISO(new Date());
  el.innerHTML = `<div class="karte">
      <label for="qTitel" style="margin-top:0">Titel</label><input id="qTitel" value="${esc(q.titel)}">
      <label for="qSp">Lehrplan-Schwerpunkt</label><select id="qSp">${spAuswahl(k, q.sp)}</select>
      ${abschnittFeld(q.onenote)}
    </div>
    <div class="ksueber">Themen</div>
    <ul class="ksliste">${st.map((s, i) => `<li class="qzeile"><span class="ksdatum">${terminText(s)}${s.info.ausfall ? "<small>Ausfall</small>" : ""}</span>
      <input data-n="${i}" aria-label="Thema am ${terminText(s)}" placeholder="Thema" value="${esc(s.info.thema || "")}">
      ${s.datum >= heute ? `<button class="qweg" data-weg="${i}" aria-label="Stunde am ${terminText(s)} entfernen">✕</button>` : ""}</li>`).join("")}</ul>
    <div class="klfuss"><button class="klein" id="qPlus">+ Stunde anhängen</button><button class="primary klein" id="qFertig">Fertig</button></div>
    <div class="klfuss"><button class="klein gefahr" id="qLoeschen">Sequenz löschen</button></div>`;
  $("#qTitel", el).onchange = (e) => { const t = e.target.value.trim(); if (!t) { e.target.value = q.titel; return; } q.titel = t; speichern(); };
  $("#qSp", el).onchange = (e) => {
    const alt = q.sp; q.sp = e.target.value;
    // Noch nicht gehaltene Stunden übernehmen den neuen Schwerpunkt, außer er wurde einzeln anders gesetzt
    st.filter((s) => !istGehalten(s) && (s.info.sp || "") === (alt || "")).forEach((s) => {
      const i = inhaltVon(s.info);
      if (q.sp) { i.sp = q.sp; i.spStatus = i.spStatus || "behandelt"; } else { delete i.sp; delete i.spStatus; }
      inhaltSetzen(s, i);
    });
    speichern();
  };
  abschnitteLaden(el);
  $("#qOn", el).onchange = () => {
    const ab = abschnittGewaehlt(el);
    if (ab) q.onenote = ab; else delete q.onenote;
    speichern(); abschnittLinks(q.id);
  };
  el.querySelectorAll("[data-n]").forEach((f) => (f.onchange = () => {
    const s = st[f.dataset.n], i = inhaltVon(s.info), t = f.value.trim();
    if (t) i.thema = t; else delete i.thema;
    inhaltSetzen(s, i); speichern();
  }));
  el.querySelectorAll("[data-weg]").forEach((b) => (b.onclick = () => {
    const s = st[b.dataset.weg], stand = planStand();
    const alle = termineAb(k, s.datum), folge = alle.slice(terminFinden(alle, s.key) + 1).find(nutzbar);
    inhaltSetzen(s, null);
    if (nutzbar(s) && folge && belegt(folge)) frueher(k, folge.key, folge.datum);
    speichern(); neuZeichnen(k); toastRueck("Stunde entfernt, die folgenden Themen rücken vor.", stand);
  }));
  $("#qPlus", el).onclick = () => {
    const letzte = st[st.length - 1], stand = planStand();
    let liste = termineAb(k, letzte && letzte.datum >= heute ? letzte.datum : heute);
    if (letzte) liste = liste.slice(terminFinden(liste, letzte.key) + 1);
    const ziel = liste.find(nutzbar);
    const n = ziel && belegt(ziel) ? spaeter(k, ziel.key, ziel.datum) : 0;
    if (!ziel || n === null) return toast(KEIN_TERMIN);
    inhaltSetzen(stundeFinden(ziel.key, ziel.datum), sequenzInhalt(q, ""));
    speichern(); neuZeichnen(k);
    if (n) toastRueck(`Stunde am ${terminText(ziel)} angehängt, ${stundenWort(n)} danach verschoben.`, stand); else toast(`Stunde am ${terminText(ziel)} angehängt.`);
  };
  $("#qFertig", el).onclick = navZurueck;
  $("#qLoeschen", el).onclick = () => {
    if (!confirm(`Sequenz „${q.titel}“ löschen? Die geplanten Themen ab heute werden entfernt, frühere Stunden behalten ihren Inhalt.`)) return;
    const stand = planStand();
    st.forEach((s) => {
      if (s.datum >= heute) return inhaltSetzen(s, null);
      const i = inhaltVon(s.info); delete i.seq; inhaltSetzen(s, i);
    });
    ohneTermin(k).filter((o) => o.info.seq === q.id).forEach((o) => { delete kal().stunden[o.key]; });
    daten.sequenzen = sequenzen().filter((x) => x.id !== q.id);
    ansicht.seqId = null; ansicht.seqEdit = null;
    speichern(); neuZeichnen(k); scrollTo(0, 0); toastRueck("Sequenz gelöscht.", stand);
  };
}

// ---------- Einbindung ----------
const _renderKlasseV13 = renderKlasse;
renderKlasse = async function (v, k) {
  const r = await _renderKlasseV13(v, k);
  if (k && ansicht.klasseTab === "planung" && $("#kInhalt", v)) renderPlanung($("#kInhalt", v), k);
  return r;
};
// Ein Tipp auf einen Reiter führt immer zu dessen Anfang
const _bindeReiterV13 = bindeReiter;
bindeReiter = function (v, k) {
  _bindeReiterV13(v, k);
  v.querySelectorAll("[data-ktab]").forEach((b) => { const alt = b.onclick; b.onclick = () => { ansicht.seqId = null; ansicht.seqEdit = null; alt(); }; });
};
const _renderV13 = render;
render = function () {
  if (daten.sequenzen?.some((q) => !klasseVon(q.klasseId))) { daten.sequenzen = daten.sequenzen.filter((q) => klasseVon(q.klasseId)); speichern(); }
  return _renderV13();
};
