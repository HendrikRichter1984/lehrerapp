// LehrerApp v0.4 – Kalender: Outlook-Standardkalender (nur lesen) + Unterrichtskalender mit Stundenplan (A/B-Woche)
// Der Unterrichtskalender liegt nur in der App (Gerät + eigenes OneDrive).
"use strict";

const APP_VERSION_V4 = "0.4.1";

// ---------- Ferien Sachsen-Anhalt (Quelle: Ferienregelung des Bildungsministeriums Sachsen-Anhalt) ----------
// Jeweils erster und letzter Ferientag (einschließlich).
const FERIEN_ST = [
  ["2025-10-13", "2025-10-25", "Herbstferien"],
  ["2025-12-22", "2026-01-05", "Weihnachtsferien"],
  ["2026-01-31", "2026-02-06", "Winterferien"],
  ["2026-03-30", "2026-04-04", "Osterferien"],
  ["2026-05-26", "2026-05-29", "Pfingstferien"],
  ["2026-07-04", "2026-08-14", "Sommerferien"],
  ["2026-10-19", "2026-10-30", "Herbstferien"],
  ["2026-12-21", "2027-01-02", "Weihnachtsferien"],
  ["2027-02-01", "2027-02-06", "Winterferien"],
  ["2027-03-22", "2027-03-27", "Osterferien"],
  ["2027-05-15", "2027-05-22", "Pfingstferien"],
  ["2027-07-10", "2027-08-20", "Sommerferien"],
  ["2027-10-18", "2027-10-23", "Herbstferien"],
  ["2027-12-20", "2027-12-31", "Weihnachtsferien"],
  ["2028-02-07", "2028-02-12", "Winterferien"],
  ["2028-04-10", "2028-04-22", "Osterferien"],
  ["2028-06-03", "2028-06-10", "Pfingstferien"],
  ["2028-07-22", "2028-09-01", "Sommerferien"],
  ["2028-10-02", "2028-10-02", "Herbstferien"],
  ["2028-10-30", "2028-11-03", "Herbstferien"],
  ["2028-12-21", "2029-01-02", "Weihnachtsferien"],
  ["2029-02-05", "2029-02-10", "Winterferien"],
  ["2029-03-26", "2029-03-31", "Osterferien"],
  ["2029-04-30", "2029-04-30", "Ferientag"],
  ["2029-05-11", "2029-05-25", "Pfingstferien"],
  ["2029-07-21", "2029-08-31", "Sommerferien"],
  ["2029-10-29", "2029-11-02", "Herbstferien"],
  ["2029-12-21", "2030-01-05", "Weihnachtsferien"],
  ["2030-02-04", "2030-02-08", "Winterferien"],
  ["2030-04-08", "2030-04-20", "Osterferien"],
  ["2030-05-31", "2030-05-31", "Ferientag"],
  ["2030-06-03", "2030-06-08", "Pfingstferien"],
  ["2030-07-13", "2030-08-23", "Sommerferien"]
];
// Erster und letzter Unterrichtstag je Schuljahr (Vorschlag beim Einrichten)
const SCHULJAHRE_ST = {
  "2025/26": ["2025-08-11", "2026-07-03"],
  "2026/27": ["2026-08-17", "2027-07-09"],
  "2027/28": ["2027-08-23", "2028-07-21"],
  "2028/29": ["2028-09-04", "2029-07-20"],
  "2029/30": ["2029-09-03", "2030-07-12"]
};
const STANDARD_ZEITEN = [
  { nr: 1, von: "07:30", bis: "08:15" }, { nr: 2, von: "08:20", bis: "09:05" },
  { nr: 3, von: "09:25", bis: "10:10" }, { nr: 4, von: "10:15", bis: "11:00" },
  { nr: 5, von: "11:20", bis: "12:05" }, { nr: 6, von: "12:10", bis: "12:55" },
  { nr: 7, von: "13:30", bis: "14:15" }, { nr: 8, von: "14:20", bis: "15:05" },
  { nr: 9, von: "15:10", bis: "15:55" }
];
const TAGE = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];
const TAGE_LANG = ["Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag", "Sonntag"];
const MONATE = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];

// ---------- Datumshilfen (alles in lokaler Zeit) ----------
const pad2 = (n) => String(n).padStart(2, "0");
const dISO = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
const ausISO = (s) => { const [y, m, t] = s.split("-").map(Number); return new Date(y, m - 1, t); };
const plusTage = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const montagVon = (d) => plusTage(d, -((d.getDay() + 6) % 7));
const wochentag = (d) => ((d.getDay() + 6) % 7) + 1; // 1 = Montag … 7 = Sonntag
const kurzDatum = (d) => `${pad2(d.getDate())}.${pad2(d.getMonth() + 1)}.`;
const langDatum = (d) => `${d.getDate()}.${d.getMonth() + 1}.${d.getFullYear()}`;
function kalenderwoche(d) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const tag = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - tag);
  const j = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  return Math.ceil(((t - j) / 86400000 + 1) / 7);
}
function ostersonntag(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const monat = Math.floor((h + l - 7 * m + 114) / 31), tag = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(y, monat - 1, tag);
}
const _feiertagCache = {};
function feiertageST(y) {
  if (_feiertagCache[y]) return _feiertagCache[y];
  const o = ostersonntag(y), f = {};
  const add = (d, n) => (f[dISO(d)] = n);
  add(new Date(y, 0, 1), "Neujahr"); add(new Date(y, 0, 6), "Heilige Drei Könige");
  add(plusTage(o, -2), "Karfreitag"); add(plusTage(o, 1), "Ostermontag");
  add(new Date(y, 4, 1), "Tag der Arbeit"); add(plusTage(o, 39), "Christi Himmelfahrt");
  add(plusTage(o, 50), "Pfingstmontag"); add(new Date(y, 9, 3), "Tag der Deutschen Einheit");
  add(new Date(y, 9, 31), "Reformationstag"); add(new Date(y, 11, 25), "1. Weihnachtstag");
  add(new Date(y, 11, 26), "2. Weihnachtstag");
  return (_feiertagCache[y] = f);
}
// Grund, warum ein Tag unterrichtsfrei ist (Feiertag, Ferien, eigener freier Tag) – sonst null
function freiInfo(iso) {
  const ft = feiertageST(Number(iso.slice(0, 4)))[iso];
  if (ft) return { typ: "feiertag", name: ft };
  const eigen = (kal().frei || []).find((x) => x.datum === iso);
  if (eigen) return { typ: "schulfrei", name: eigen.titel || "Schulfrei" };
  const fe = FERIEN_ST.find(([a, b]) => iso >= a && iso <= b);
  if (fe) return { typ: "ferien", name: fe[2] };
  return null;
}
// Im Kalender steht der Ferienname nur am ersten (sichtbaren) Ferientag; Feiertage und eigene freie Tage immer
function nameZeigen(iso, fi) {
  if (!fi) return false;
  const wochentagsNur = !kal().anzeigen.wochenende;
  if (fi.typ !== "ferien") return true;
  const fe = FERIEN_ST.find(([a, b]) => iso >= a && iso <= b);
  for (let d = ausISO(fe[0]); dISO(d) <= fe[1]; d = plusTage(d, 1)) {
    if (wochentagsNur && wochentag(d) > 5) continue;
    if (freiInfo(dISO(d)).typ === "ferien") return dISO(d) === iso;
  }
  return false;
}
const KURZ = { Weihnachtsferien: "Weihn.", Herbstferien: "Herbst", Winterferien: "Winter", Osterferien: "Ostern",
  Pfingstferien: "Pfingsten", Sommerferien: "Sommer", "1. Weihnachtstag": "1. Weihn.", "2. Weihnachtstag": "2. Weihn.",
  "Tag der Deutschen Einheit": "Einheit", "Heilige Drei Könige": "Hl. 3 Kön.", "Christi Himmelfahrt": "Himmelf.",
  "Reformationstag": "Reform.", "Tag der Arbeit": "1. Mai" };
const kurzName = (n) => KURZ[n] || n;
function freiGrund(iso) { const f = freiInfo(iso); return f ? f.name : null; }

// ---------- Datenmodell ----------
// daten.kalender = { zeiten, plan[], start, ende, startWoche, abFerienZaehlen, wochenWechsel{}, frei[], stunden{}, extra[], outlookKalender[], anzeigen{} }
function aktuellesSchuljahrST() {
  const heute = dISO(new Date());
  const eintraege = Object.entries(SCHULJAHRE_ST);
  const laufend = eintraege.find(([, [a, b]]) => heute >= a && heute <= b);
  if (laufend) return laufend;
  return eintraege.find(([, [a]]) => a > heute) || eintraege[eintraege.length - 1];
}
function kal() {
  if (!daten.kalender) {
    const [, [start, ende]] = aktuellesSchuljahrST();
    daten.kalender = {
      zeiten: STANDARD_ZEITEN.map((z) => ({ ...z })), plan: [], start, ende, startWoche: "A",
      abFerienZaehlen: false, wochenWechsel: {}, frei: [], stunden: {}, extra: [],
      outlookKalender: [], anzeigen: { outlook: true, unterricht: true, aufgaben: false }
    };
  }
  const k = daten.kalender;
  k.wochenWechsel = k.wochenWechsel || {}; k.frei = k.frei || []; k.stunden = k.stunden || {};
  k.extra = k.extra || []; k.plan = k.plan || []; k.anzeigen = k.anzeigen || { outlook: true, unterricht: true };
  k.outlookKalender = k.outlookKalender || [];
  return k;
}
const klasseVon = (id) => daten.klassen.find((k) => k.id === id) || null;
const zeitVon = (nr) => kal().zeiten.find((z) => Number(z.nr) === Number(nr)) || null;

function istSchulwoche(mon) {
  for (let i = 0; i < 5; i++) if (!freiGrund(dISO(plusTage(mon, i)))) return true;
  return false;
}
const brauchtAB = () => kal().plan.some((p) => p.woche === "A" || p.woche === "B");
// A- oder B-Woche für die Woche, die mit dem Montag „mon“ beginnt
function wochenBuchstabe(mon) {
  const k = kal();
  if (!k.start) return null;
  let m = montagVon(ausISO(k.start));
  const ziel = dISO(mon);
  if (ziel < dISO(m)) return null;
  let b = k.startWoche || "A";
  for (let i = 0; i < 160; i++) {
    const iso = dISO(m);
    if (k.wochenWechsel[iso]) b = k.wochenWechsel[iso];
    if (iso === ziel) return b;
    if (k.abFerienZaehlen || istSchulwoche(m)) b = b === "A" ? "B" : "A";
    m = plusTage(m, 7);
  }
  return null;
}

// Alle Unterrichtsstunden an einem Tag (aus Stundenplan erzeugt + von Hand ergänzt)
function stundenAm(d) {
  const k = kal(), iso = dISO(d), wt = wochentag(d), out = [];
  const imSchuljahr = k.start && iso >= k.start && (!k.ende || iso <= k.ende);
  if (imSchuljahr && wt <= 5 && !freiGrund(iso)) {
    const wb = wochenBuchstabe(montagVon(d));
    k.plan.forEach((p) => {
      if (Number(p.tag) !== wt) return;
      if (p.woche !== "AB" && p.woche !== wb) return;
      const z = zeitVon(p.nr), key = `${iso}_${p.id}`;
      out.push({ key, datum: iso, nr: p.nr, von: z?.von || "", bis: z?.bis || "", klasseId: p.klasseId || null,
        bezeichnung: p.bezeichnung || "", raum: p.raum || "", art: "plan", info: k.stunden[key] || {} });
    });
  }
  k.extra.filter((e) => e.datum === iso).forEach((e) => {
    const key = "x_" + e.id;
    out.push({ key, datum: iso, nr: e.nr || "", von: e.von || "", bis: e.bis || "", klasseId: e.klasseId || null,
      bezeichnung: e.bezeichnung || "", raum: e.raum || "", art: e.art || "zusatz", extraId: e.id, info: k.stunden[key] || {} });
  });
  out.sort((a, b) => (a.von || "99").localeCompare(b.von || "99") || String(a.nr).localeCompare(String(b.nr)));
  return k.doppelstunden === false ? out : doppelstundenBilden(out);
}
// Zwei direkt aufeinanderfolgende Stunden derselben Klasse werden zu einer Doppelstunde
function doppelstundenBilden(liste) {
  const k = kal(), erg = [];
  for (const s of liste) {
    const v = erg[erg.length - 1];
    const gleich = v && v.art === "plan" && s.art === "plan" && v.klasseId === s.klasseId &&
      (v.klasseId || v.bezeichnung === s.bezeichnung) && Number(s.nr) === Number(v.nrBis ?? v.nr) + 1;
    if (gleich) {
      v.keys.push(s.key);
      v.nrBis = Number(s.nr);
      v.bis = s.bis || v.bis;
      v.doppel = true;
      if (!Object.keys(v.info).length && Object.keys(s.info).length) v.info = s.info;
      if (!v.raum && s.raum) v.raum = s.raum;
    } else erg.push({ ...s, keys: [s.key] });
  }
  erg.forEach((s) => { if (s.doppel) s.nr = `${s.nr}–${s.nrBis}`; });
  return erg;
}
const stundenGewicht = (s) => (s.keys ? s.keys.length : 1);
function stundeFinden(key, datumIso) {
  return stundenAm(ausISO(datumIso)).find((s) => s.key === key || (s.keys && s.keys.includes(key))) || null;
}
function stundenName(s) {
  const kl = klasseVon(s.klasseId);
  return kl ? kl.name : (s.bezeichnung || "Unterricht");
}

// Stunde mit Lehrplan-Schwerpunkt fließt in die Lehrplan-Auswertung der Klasse ein
function lehrplanAbgleichen(s) {
  const st = kal().stunden, zid = "kal-" + s.key;
  const info = (s.keys || [s.key]).map((x) => st[x]).find((x) => x && Object.keys(x).length) || {};
  (s.keys || []).slice(1).forEach((x) => delete daten.zuordnungen["kal-" + x]);
  const onenoteZaehlt = info.onenote && daten.zuordnungen[info.onenote.id]?.bestaetigt;
  if (!s.klasseId || !info.sp || info.ausfall || onenoteZaehlt) { delete daten.zuordnungen[zid]; return; }
  daten.zuordnungen[zid] = {
    klasseId: s.klasseId, titel: info.thema || sequenzVon(info.seq)?.titel || "Unterrichtsstunde", datum: ausISO(s.datum).toISOString(),
    quelle: "kalender", schwerpunkte: [{ id: info.sp, status: info.spStatus || "behandelt", anteil: 100 }],
    kompetenzen: [], wissen: [], kompetenzbereiche: [], dauer: stundenGewicht(s), bestaetigt: true
  };
}

// ---------- Outlook (nur lesen) ----------
const _outlookCache = {};
let outlookFehler = "";
function outlookEreignis(e) {
  const s = e.start?.dateTime || "", en = e.end?.dateTime || "";
  return { titel: e.subject || "(ohne Titel)", ort: e.location?.displayName || "", ganztag: !!e.isAllDay,
    start: s.slice(0, 16), ende: en.slice(0, 16), abgesagt: !!e.isCancelled };
}
async function outlookTermine(von, bis, immer = false) {
  const k = kal();
  if (!k.anzeigen.outlook && !immer) return [];
  if (!(await getToken())) { outlookFehler = "anmelden"; return null; }
  const schl = dISO(von) + "|" + dISO(bis) + "|" + k.outlookKalender.join(",");
  const c = _outlookCache[schl];
  if (c && Date.now() - c.t < 5 * 60 * 1000) return c.ev;
  const opts = { headers: { Prefer: 'outlook.timezone="Europe/Berlin"' } };
  const ids = k.outlookKalender.length ? k.outlookKalender : [null];
  let ev = [];
  try {
    for (const id of ids) {
      const basis = id ? `/me/calendars/${encodeURIComponent(id)}/calendarView` : "/me/calendarView";
      let url = `${basis}?startDateTime=${von.toISOString()}&endDateTime=${bis.toISOString()}` +
        `&$select=subject,start,end,isAllDay,location,isCancelled&$orderby=start/dateTime&$top=250`;
      while (url) {
        const j = await graph(url, opts);
        ev = ev.concat((j.value || []).map(outlookEreignis));
        url = j["@odata.nextLink"] || null;
      }
    }
    outlookFehler = "";
    _outlookCache[schl] = { t: Date.now(), ev };
    return ev;
  } catch (e) {
    console.warn(e);
    outlookFehler = e.status === 401 || e.status === 403 ? "berechtigung" : e.message;
    return null;
  }
}
// Termine eines Tages (mehrtägige Termine erscheinen an jedem Tag)
function termineAm(ev, d) {
  if (!ev) return [];
  const iso = dISO(d);
  return ev.filter((e) => {
    if (e.abgesagt) return false;
    const a = e.start.slice(0, 10), b = e.ende.slice(0, 10);
    if (e.ganztag) return iso >= a && iso < b;
    if (a === b) return iso === a;
    return iso >= a && (iso < b || (iso === b && e.ende.slice(11) > "00:00"));
  }).map((e) => {
    const a = e.start.slice(0, 10), b = e.ende.slice(0, 10);
    const von = e.ganztag ? "" : (iso === a ? e.start.slice(11, 16) : "00:00");
    const bis = e.ganztag ? "" : (iso === b ? e.ende.slice(11, 16) : "24:00");
    return { ...e, von, bis, ganztag: e.ganztag || (von === "00:00" && bis === "24:00") };
  }).sort((x, y) => (x.ganztag ? "" : x.von).localeCompare(y.ganztag ? "" : y.von));
}

// ---------- Oberfläche ----------
function kalZustand() {
  if (!ansicht.kalDatum) ansicht.kalDatum = dISO(new Date());
  if (!ansicht.kalModus) ansicht.kalModus = "monat";
  return ansicht;
}
function bereichFuer(modus, d) {
  if (modus === "tag") return [d, plusTage(d, 1)];
  if (modus === "woche") { const m = montagVon(d); return [m, plusTage(m, 7)]; }
  const erster = new Date(d.getFullYear(), d.getMonth(), 1);
  const a = montagVon(erster), letzter = new Date(d.getFullYear(), d.getMonth() + 1, 0);
  return [a, plusTage(montagVon(letzter), 7)];
}
let _kalRenderNr = 0;
async function renderKalender(v) {
  const z = kalZustand(), k = kal();
  const seite = z.kalSeite;
  endlosAufraeumen(); v.classList.remove("endlos");
  if (seite === "plan") return renderStundenplan(v);
  if (seite && seite.stunde) return renderStundeDetail(v, seite.stunde, seite.datum);
  if (seite === "neu") return renderExtraFormular(v);

  const d = ausISO(z.kalDatum), modus = z.kalModus;
  const [von, bis] = bereichFuer(modus, d);
  let titel;
  if (modus === "tag") titel = `${TAGE_LANG[wochentag(d) - 1]}, ${langDatum(d)}`;
  else if (modus === "woche") titel = `KW ${kalenderwoche(von)} · ${kurzDatum(von)}–${kurzDatum(plusTage(von, 6))}${von.getFullYear()}`;
  else titel = `${MONATE[d.getMonth()].length > 4 ? MONATE[d.getMonth()].slice(0, 3) + "." : MONATE[d.getMonth()]} ${d.getFullYear()}`;
  const wb = modus !== "monat" && brauchtAB() ? wochenBuchstabe(montagVon(d)) : null;
  if (modus === "woche") titel = `KW ${kalenderwoche(von)}`;
  if (modus === "tag") titel = `${TAGE[wochentag(d) - 1]} ${langDatum(d)}`;
  const menuOffen = !!z.kalMenu;

  v.innerHTML = `
    <div class="kalkopf">
      <button class="kpfeil" id="kZurueck" aria-label="zurück">‹</button>
      <button class="kaltitel" id="kHeute" title="Zu heute springen">${esc(titel)}${wb ? ` <span class="badge abw">${wb}</span>` : ""}</button>
      <button class="kpfeil" id="kVor" aria-label="vor">›</button>
      <select id="kModus" class="kmodus" aria-label="Ansicht">${[["tag", "Tag"], ["woche", "Woche"], ["monat", "Monat"]].map(([m, t]) => `<option value="${m}" ${m === modus ? "selected" : ""}>${t}</option>`).join("")}</select>
      <button class="kpfeil kmenuknopf ${menuOffen ? "aktiv" : ""}" id="kMenu" aria-label="Optionen">⋯</button>

          ${menuOffen ? `<div class="kmenu">
      <div class="kmenuzeile">
        <button class="klein" id="kNeu">+ Stunde eintragen</button>
        <button class="klein" id="kGesp">+ Gespräch</button>
        <button class="klein" id="kPlan">Stundenplan</button>
        <button class="klein" id="kHeute2">Heute</button>
      </div>
      <div class="kmenuzeile">
        <label class="chk"><input type="checkbox" id="fOutlook" ${k.anzeigen.outlook ? "checked" : ""}> <span class="farbe o"></span>Outlook</label>
        <label class="chk"><input type="checkbox" id="fUnterricht" ${k.anzeigen.unterricht ? "checked" : ""}> <span class="farbe u"></span>Unterricht</label>
        <label class="chk"><input type="checkbox" id="fAufgaben" ${k.anzeigen.aufgaben ? "checked" : ""}> Aufgaben</label>
        <label class="chk"><input type="checkbox" id="fWe" ${k.anzeigen.wochenende ? "checked" : ""}> Wochenende</label>
      </div>
      <div class="kmenuzeile legende"><span><i class="lg f-ferien"></i>Ferien</span><span><i class="lg f-feiertag"></i>Feiertag</span><span><i class="lg f-schulfrei"></i>schulfrei</span></div>
    </div>` : ""}
    </div>
    <div class="hinweis" id="kStatus"></div>
    <div id="kInhaltKal"></div>`;

  const nr = ++_kalRenderNr;
  const schritt = (r) => {
    z.kalSlide = r;
    const x = ausISO(z.kalDatum);
    z.kalDatum = dISO(modus === "tag" ? plusTage(x, r) : modus === "woche" ? plusTage(x, 7 * r) : new Date(x.getFullYear(), x.getMonth() + r, 1));
    renderKalender(v);
  };
  const heute = () => { z.kalDatum = dISO(new Date()); renderKalender(v); };
  $("#kZurueck").onclick = () => schritt(-1);
  $("#kVor").onclick = () => schritt(1);
  $("#kHeute").onclick = heute;
  $("#kModus").onchange = (e) => { z.kalModus = e.target.value; renderKalender(v); };
  $("#kMenu").onclick = () => { z.kalMenu = !z.kalMenu; renderKalender(v); };
  if (menuOffen) {
    $("#kHeute2").onclick = heute;
    $("#kPlan").onclick = () => { z.kalSeite = "plan"; z.kalMenu = false; ansicht.planRueck = null; renderKalender(v); };
    $("#kGesp").onclick = () => { z.kalMenu = false; gespOeffnen({ vorgabe: gespVorschlag(modus === "tag" ? z.kalDatum : null) }); };
    $("#kNeu").onclick = () => { z.kalSeite = "neu"; z.kalMenu = false; renderKalender(v); };
    $("#fOutlook").onchange = (e) => { k.anzeigen.outlook = e.target.checked; speichern(); renderKalender(v); };
    $("#fUnterricht").onchange = (e) => { k.anzeigen.unterricht = e.target.checked; speichern(); renderKalender(v); };
    $("#fAufgaben").onchange = (e) => { k.anzeigen.aufgaben = e.target.checked; speichern(); renderKalender(v); };
    $("#fWe").onchange = (e) => { k.anzeigen.wochenende = e.target.checked; speichern(); renderKalender(v); };
  }

  const inhalt = $("#kInhaltKal");
  if (menuOffen) inhalt.addEventListener("click", (e) => { e.stopPropagation(); e.preventDefault(); z.kalMenu = false; $(".kmenu")?.remove(); $("#kMenu")?.classList.remove("aktiv"); }, { capture: true, once: true });
  if (modus === "monat") {
    $("#kZurueck").onclick = () => endlosMonatSpringen(-1);
    $("#kVor").onclick = () => endlosMonatSpringen(1);
    $("#kHeute").onclick = () => { z.kalDatum = dISO(new Date()); if (!zuWocheScrollen(montagVon(new Date()), true)) renderKalender(v); };
    v.classList.add("endlos");
    return renderEndlos(v, inhalt, d, nr);
  }
  endlosAufraeumen(); v.classList.remove("endlos");
  // Einblenden nach dem Wischen
  if (z.kalSlide) { inhalt.classList.add(z.kalSlide > 0 ? "rein-rechts" : "rein-links"); z.kalSlide = 0; }
  wischenEinrichten(inhalt, schritt);
  const zeichne = (ev) => {
    if (nr !== _kalRenderNr) return;
    if (modus === "monat") inhalt.innerHTML = monatHtml(d, von, bis, ev);
    else inhalt.innerHTML = tageHtml(von, modus === "tag" ? 1 : 7, ev, modus === "tag");
    bindeKalInhalt(v, inhalt);
  };
  zeichne(k.anzeigen.outlook ? undefined : []);
  if (k.anzeigen.outlook) {
    const ev = await outlookTermine(von, bis);
    if (nr !== _kalRenderNr) return;
    const st = $("#kStatus");
    if (ev === null) {
      st.innerHTML = outlookFehler === "anmelden"
        ? "Outlook: nicht angemeldet"
        : outlookFehler === "berechtigung"
          ? `Kein Zugriff auf den Kalender. Bitte einmal abmelden und neu anmelden, damit Microsoft die Kalender-Berechtigung abfragt.`
          : "Outlook-Fehler: " + esc(outlookFehler);
      zeichne([]);
    } else { st.textContent = ""; zeichne(ev); }
  }
}

// Wischen nach links/rechts blättert Tag, Woche oder Monat weiter
function wischenEinrichten(el, blaettern) {
  let x0 = 0, y0 = 0, dx = 0, richtung = null, aktiv = false;
  el.addEventListener("touchstart", (e) => {
    if (e.touches.length !== 1) return;
    x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; dx = 0; richtung = null; aktiv = true;
    el.style.transition = "none";
  }, { passive: true });
  el.addEventListener("touchmove", (e) => {
    if (!aktiv) return;
    const mx = e.touches[0].clientX - x0, my = e.touches[0].clientY - y0;
    if (!richtung && (Math.abs(mx) > 10 || Math.abs(my) > 10)) richtung = Math.abs(mx) > Math.abs(my) * 1.2 ? "h" : "v";
    if (richtung !== "h") return;
    if (e.cancelable) e.preventDefault();
    dx = mx;
    el.style.transform = `translateX(${dx * 0.9}px)`;
    el.style.opacity = String(Math.max(0.35, 1 - Math.abs(dx) / 500));
  }, { passive: false });
  const ende = () => {
    if (!aktiv) return;
    aktiv = false;
    const breite = el.offsetWidth || innerWidth;
    if (richtung === "h" && Math.abs(dx) > Math.min(90, breite * 0.22)) {
      const r = dx < 0 ? 1 : -1;
      el.style.transition = "transform .16s ease-out, opacity .16s ease-out";
      el.style.transform = `translateX(${r > 0 ? -breite : breite}px)`;
      el.style.opacity = "0";
      setTimeout(() => blaettern(r), 150);
    } else {
      el.style.transition = "transform .2s ease-out, opacity .2s ease-out";
      el.style.transform = ""; el.style.opacity = "";
    }
  };
  el.addEventListener("touchend", ende);
  el.addEventListener("touchcancel", ende);
}

// --- OneNote-Links: App-Link (onenote:…) und Web-Link ---
function oneNoteAppUrl(url) {
  if (!/^onenote:/i.test(url || "")) return "";
  // OneNote für Android erwartet die Kennungen in geschweiften Klammern (Vorgabe von Microsoft)
  return /Android/i.test(navigator.userAgent)
    ? url.replace(/=([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})(?=&|$)/gi, "={$1}") : url;
}
function oneNoteLinks(o) {
  const app = oneNoteAppUrl(o.app), web = /^https:/i.test(o.url || "") ? o.url : "";
  return `<div>📓 ${esc(o.title)}</div>
    <div class="zeile" style="margin-top:8px">
      ${app ? `<a class="btn klein primary" href="${esc(app)}">In OneNote öffnen</a>` : ""}
      ${web ? `<a class="btn klein" href="${esc(web)}" target="_blank" rel="noopener">Im Browser öffnen</a>` : ""}
    </div>
    ${app ? "" : `<div class="hinweis" style="margin-top:8px">Für den Link zur OneNote-App bitte mit Microsoft anmelden und die Stunde neu öffnen.</div>`}`;
}
// Holt beide Links von Microsoft; true, wenn ein App-Link dazugekommen ist
async function ladeOneNoteLinks(o, art = "pages") {
  try {
    if (!(await getToken())) return false;
    const l = (await graph(`/me/onenote/${art}/${o.id}?$select=id,links`)).links || {};
    if (l.oneNoteWebUrl?.href) o.url = l.oneNoteWebUrl.href;
    if (!/^onenote:/i.test(l.oneNoteClientUrl?.href || "")) return false;
    o.app = l.oneNoteClientUrl.href;
    return true;
  } catch (e) { console.warn(e); return false; }
}

function stundeHtml(s) {
  const i = s.info, kl = klasseVon(s.klasseId);
  const symbole = [i.ha ? "📝" : "", i.onenote ? "📓" : "", i.sp ? "🎯" : ""].join("");
  const art = s.art === "vertretung" ? ` <span class="badge">Vertretung</span>` : s.art === "zusatz" ? ` <span class="badge">Zusatz</span>` : "";
  return `<button class="kev u ${klassenFarbKlasse(kl)} ${i.ausfall ? "ausfall" : ""}" data-stunde="${esc(s.key)}" data-datum="${esc(s.datum)}">
    <span class="kzeit">${s.nr ? esc(s.nr) + ". · " : ""}${esc(s.von)}${s.bis ? "–" + esc(s.bis) : ""}</span>
    <span class="ktitel">${esc(stundenName(s))}${kl ? ` <span class="badge ${kl.zweig}">${kl.zweig === "sek" ? "Sek" : "Gym"}</span>` : ""}${s.raum ? ` <span class="hinweis">${esc(s.raum)}</span>` : ""}${art}${i.ausfall ? ` <span class="badge rot">Ausfall</span>` : ""}</span>
    <span class="kthema">${esc(stundenThema(s)) || `<i>noch kein Inhalt</i>`} ${symbole}</span>
  </button>`;
}
function terminHtml(e) {
  const attr = gespAttribut(e), tag = attr ? "button" : "div", g = e.gespraech;
  return `<${tag} class="kev ${e.eigen ? "g" : "o"}" ${attr}><span class="kzeit">${e.ganztag ? "ganztägig" : esc(gespZeit(e))}</span>
    <span class="ktitel">${g ? "💬 " : ""}${esc(e.titel)}</span>${e.ort ? `<span class="hinweis">${esc(e.ort)}</span>` : ""}${g
      ? (g.ergebnis ? `<span class="kthema">${esc(g.ergebnis)}</span>` : "") : attr ? `<span class="gplus">+ Protokoll</span>` : ""}</${tag}>`;
}
function tageHtml(von, anzahl, ev, gross) {
  const k = kal(), heute = dISO(new Date());
  let tage = [];
  for (let i = 0; i < anzahl; i++) tage.push(plusTage(von, i));
  if (anzahl === 7 && !k.anzeigen.wochenende) tage = tage.filter((d) => wochentag(d) <= 5 || kalTermineAm(ev, d).length || (k.anzeigen.unterricht && stundenAm(d).length));
  const spalten = tage.map((d) => {
    const iso = dISO(d), fi = freiInfo(iso), frei = fi && fi.name;
    const we = wochentag(d) > 5;
    const st = k.anzeigen.unterricht ? stundenAm(d) : [];
    const te = kalTermineAm(ev, d);
    const eintraege = [
      ...te.filter((e) => e.ganztag).map((e) => ({ s: "", h: terminHtml(e) })),
      ...te.filter((e) => !e.ganztag).map((e) => ({ s: e.von, h: terminHtml(e) })),
      ...st.map((s) => ({ s: s.von || "99", h: stundeHtml(s) })),
      ...(k.anzeigen.aufgaben && typeof todosAm === "function" ? todosAm(iso).map((t) => ({ s: "~", h: todoKalHtml(t) })) : [])
    ].sort((a, b) => a.s.localeCompare(b.s)).map((x) => x.h).join("");
    return `<div class="ktag ${iso === heute ? "heute" : ""} ${fi ? "frei f-" + fi.typ : we ? "wochenende" : ""}">
      <div class="ktagkopf"><b>${TAGE[wochentag(d) - 1]} ${kurzDatum(d)}</b>${nameZeigen(iso, fi) ? `<span class="kfrei">${esc(frei)}</span>` : ""}</div>
      ${eintraege || `<div class="hinweis kleer">${ev === undefined ? "" : fi ? "unterrichtsfrei" : "–"}</div>`}
    </div>`;
  }).join("");
  return `<div class="kwoche ${gross ? "eins" : ""}">${spalten}</div>`;
}
const MONAT_MAX = 3; // so viele Termine stehen in der Monatsansicht mit Titel im Tagesfeld
function wochenKopfHtml(mitWe) {
  const kopf = mitWe ? TAGE : TAGE.slice(0, 5);
  return kopf.map((t, i) => i === kopf.length - 1
    ? `<div class="kmkopf letzter">${t}<button class="wetoggle" data-we="${mitWe ? 0 : 1}" title="${mitWe ? "Wochenende ausblenden" : "Wochenende anzeigen"}">${mitWe ? "‹" : "›"}</button></div>`
    : `<div class="kmkopf">${t}</div>`).join("");
}
// Ein Tag im Monatsraster; monat = null heißt: fortlaufende Ansicht (Monate abwechselnd getönt)
function monatsZelle(x, ev, monat) {
  const k = kal(), heute = dISO(new Date());
  const iso = dISO(x), fi = freiInfo(iso), frei = fi && fi.name;
  const st = k.anzeigen.unterricht ? stundenAm(x).filter((s) => !s.info.ausfall) : [];
  const te = kalTermineAm(ev, x);
  const offen = st.filter((s) => !stundenThema(s)).length;
  const monatKlasse = monat == null ? (x.getMonth() % 2 ? "mung" : "") : (x.getMonth() !== monat ? "anders" : "");
  const td = k.anzeigen.aufgaben && typeof todosAm === "function" ? todosAm(iso).length : 0; // Aufgaben nur auf Wunsch (Menü ⋯)
  const name = nameZeigen(iso, fi) && (fi.typ === "ferien" || wochentag(x) <= 5);
  const nummer = monat == null && x.getDate() === 1 ? `<span class="kmnr manfang">1. ${MONATE[x.getMonth()].slice(0, 3)}</span>` : `<span class="kmnr">${x.getDate()}</span>`;
  return `<button class="kmtag ${monatKlasse} ${iso === heute ? "heute" : ""} ${fi ? "frei f-" + fi.typ : wochentag(x) > 5 ? "wochenende" : ""}" data-tag="${iso}" title="${esc(frei || "")}">
      <span class="kmoben">${nummer}${te.length > MONAT_MAX ? `<span class="kmehr">+${te.length - MONAT_MAX}<span> weitere</span></span>` : ""}</span>
      <span class="kminfo ${td && st.length ? "beides" : ""}">${td ? `<span class="kmp td">☐ ${td}</span>` : ""}${st.length ? `<span class="kmp u" title="${offen ? offen + " ohne Inhalt" : ""}">${st.reduce((n, y) => n + stundenGewicht(y), 0)}<span class="kmstd"> Std.</span></span>` : ""}${name ? `<span class="kmp f" title="${esc(frei)}">${esc(kurzName(frei))}</span>` : ""}</span>
      ${te.slice(0, MONAT_MAX).map((e) => `<span class="kmt" title="${esc((e.ganztag ? "ganztägig" : gespZeit(e)) + " · " + e.titel)}">${e.gespraech ? "💬 " : ""}${e.ganztag ? "" : `<i>${esc(e.von)}</i> `}${esc(e.titel)}</span>`).join("")}
    </button>`;
}
function monatHtml(d, von, bis, ev) {
  const mitWe = !!kal().anzeigen.wochenende;
  let zellen = wochenKopfHtml(mitWe);
  for (let x = von; x < bis; x = plusTage(x, 1)) {
    if (!mitWe && wochentag(x) > 5) continue;
    zellen += monatsZelle(x, ev, d.getMonth());
  }
  return `<div class="kmonat ${mitWe ? "" : "ohnewe"}">${zellen}</div>`;
}

// ---------- Fortlaufender Monat: Wochen scrollen nach oben und unten, über Monatsgrenzen hinweg ----------
const ENDLOS = { nr: 0, start: null, ende: null, ev: [], beobachter: null, scroll: null };
function wochenZeileHtml(mon, ev) {
  const mitWe = !!kal().anzeigen.wochenende;
  let z = "";
  for (let i = 0; i < (mitWe ? 7 : 5); i++) z += monatsZelle(plusTage(mon, i), ev, null);
  return `<div class="kmwoche kmonat ${mitWe ? "" : "ohnewe"}" data-woche="${dISO(mon)}">${z}</div>`;
}
function wochenHtml(start, anzahl, ev) {
  let h = "";
  for (let w = 0; w < anzahl; w++) h += wochenZeileHtml(plusTage(start, 7 * w), ev);
  return h;
}
function obenVersatz() {
  const t = document.querySelector(".topbar"), kk = document.querySelector(".kalkopf"), kopf = document.querySelector(".kmonat.kopf");
  return (t ? t.offsetHeight : 0) + (kk ? kk.offsetHeight : 0) + (kopf ? kopf.offsetHeight : 0) + 6;
}
function zuWocheScrollen(mon, sanft) {
  const el = document.querySelector(`.kmwoche[data-woche="${dISO(mon)}"]`);
  if (!el) return false;
  scrollTo({ top: el.getBoundingClientRect().top + scrollY - obenVersatz(), behavior: sanft ? "smooth" : "auto" });
  return true;
}
function endlosAufraeumen() {
  if (ENDLOS.beobachter) ENDLOS.beobachter.disconnect();
  if (ENDLOS.scroll) removeEventListener("scroll", ENDLOS.scroll);
  ENDLOS.beobachter = ENDLOS.scroll = null;
}
async function renderEndlos(v, inhalt, anker, nr) {
  endlosAufraeumen();
  const k = kal(), mitWe = !!k.anzeigen.wochenende, z = ansicht;
  ENDLOS.nr = nr; ENDLOS.ev = [];
  ENDLOS.start = plusTage(montagVon(anker), -7 * 8);
  ENDLOS.ende = plusTage(ENDLOS.start, 7 * 30);
  const oben = document.querySelector(".topbar")?.offsetHeight || 0;
  document.documentElement.style.setProperty("--oben", oben + "px");
  document.documentElement.style.setProperty("--oben2", (oben + (document.querySelector(".kalkopf")?.offsetHeight || 0)) + "px");
  inhalt.innerHTML = `<div class="kmonat kopf ${mitWe ? "" : "ohnewe"}">${wochenKopfHtml(mitWe)}</div>
    <div class="kmsent" id="kmOben"></div><div id="kmWochen">${wochenHtml(ENDLOS.start, 30, undefined)}</div><div class="kmsent" id="kmUnten"></div>`;
  const box = $("#kmWochen");
  bindeKalInhalt(v, inhalt);
  // Enthält die Startwoche heute, steht die Vorwoche zur Orientierung darüber
  const startWoche = dISO(montagVon(anker)) === dISO(montagVon(new Date())) ? plusTage(montagVon(anker), -7) : montagVon(anker);
  zuWocheScrollen(startWoche, false);
  setTimeout(() => { if (ENDLOS.nr === nr) { zuWocheScrollen(startWoche, false); ENDLOS.scroll && ENDLOS.scroll(); } }, 60);

  // Titel und Datum beim Scrollen mitführen
  const titelEl = $("#kHeute");
  let rahmen = 0;
  ENDLOS.scroll = () => {
    if (rahmen) return;
    rahmen = requestAnimationFrame(() => {
      rahmen = 0;
      if (ENDLOS.nr !== nr) return;
      if (!box.isConnected || aktTab !== "kalender") return endlosAufraeumen();
      const grenze = obenVersatz();
      const zeile = [...box.children].find((r) => r.getBoundingClientRect().bottom > grenze + 4);
      if (!zeile) return;
      const mon = ausISO(zeile.dataset.woche), mitte = plusTage(mon, 3);
      const m = MONATE[mitte.getMonth()];
      titelEl.textContent = `${m.length > 4 ? m.slice(0, 3) + "." : m} ${mitte.getFullYear()}`;
      z.kalDatum = dISO(mon);
    });
  };
  addEventListener("scroll", ENDLOS.scroll, { passive: true });
  ENDLOS.scroll();

  // Outlook-Termine für einen Bereich nachladen und die betroffenen Wochen neu zeichnen
  const fuelle = async (von, bis) => {
    if (!k.anzeigen.outlook) return;
    const ev = await outlookTermine(von, bis);
    if (ENDLOS.nr !== nr) return;
    if (ev === null) {
      $("#kStatus").innerHTML = outlookFehler === "anmelden" ? "Outlook: nicht angemeldet"
        : outlookFehler === "berechtigung" ? "Kein Zugriff auf den Kalender. Bitte einmal abmelden und neu anmelden." : "Outlook-Fehler: " + esc(outlookFehler);
      return;
    }
    ENDLOS.ev = ENDLOS.ev.concat(ev);
    for (let m = von; m < bis; m = plusTage(m, 7)) {
      const alt = box.querySelector(`.kmwoche[data-woche="${dISO(m)}"]`);
      if (!alt) continue;
      const t = document.createElement("template"); t.innerHTML = wochenZeileHtml(m, ENDLOS.ev);
      const neu = t.content.firstElementChild; bindeKalInhalt(v, neu); alt.replaceWith(neu);
    }
  };
  fuelle(ENDLOS.start, ENDLOS.ende);

  // Am Rand weitere Wochen anhängen
  const NACH = 8;
  ENDLOS.beobachter = new IntersectionObserver((eintraege) => {
    if (ENDLOS.nr !== nr) return endlosAufraeumen();
    eintraege.forEach((e) => {
      if (!e.isIntersecting) return;
      const t = document.createElement("template");
      if (e.target.id === "kmUnten") {
        const von = ENDLOS.ende; ENDLOS.ende = plusTage(von, 7 * NACH);
        t.innerHTML = wochenHtml(von, NACH, k.anzeigen.outlook ? ENDLOS.ev : []);
        bindeKalInhalt(v, t.content); box.appendChild(t.content);
        fuelle(von, ENDLOS.ende);
      } else {
        const bis = ENDLOS.start; ENDLOS.start = plusTage(bis, -7 * NACH);
        t.innerHTML = wochenHtml(ENDLOS.start, NACH, k.anzeigen.outlook ? ENDLOS.ev : []);
        bindeKalInhalt(v, t.content);
        const h0 = document.documentElement.scrollHeight;
        box.insertBefore(t.content, box.firstChild);
        scrollBy(0, document.documentElement.scrollHeight - h0);
        fuelle(ENDLOS.start, bis);
      }
    });
  }, { rootMargin: "600px 0px" });
  setTimeout(() => { if (ENDLOS.nr === nr && ENDLOS.beobachter) { ENDLOS.beobachter.observe($("#kmOben")); ENDLOS.beobachter.observe($("#kmUnten")); } }, 400);
}
// Pfeile in der fortlaufenden Ansicht: zum Anfang des vorigen/nächsten Monats
function endlosMonatSpringen(r) {
  const d = ausISO(ansicht.kalDatum), mitte = plusTage(d, 3);
  const ziel = new Date(mitte.getFullYear(), mitte.getMonth() + r, 1);
  ansicht.kalDatum = dISO(ziel);
  const mon = montagVon(ziel);
  if (!zuWocheScrollen(mon, true)) renderKalender($("#view"));
}

function bindeKalInhalt(v, el) {
  gespBinden(el);
  el.querySelectorAll("[data-todo]").forEach((b) => (b.onclick = (e) => { e.stopPropagation(); todoOeffnen(b.dataset.todo); }));
  el.querySelectorAll("[data-stunde]").forEach((b) => (b.onclick = () => {
    ansicht.kalSeite = { stunde: b.dataset.stunde, datum: b.dataset.datum }; renderKalender(v); scrollTo(0, 0);
  }));
  el.querySelectorAll("[data-we]").forEach((b) => (b.onclick = (e) => {
    e.stopPropagation(); kal().anzeigen.wochenende = b.dataset.we === "1"; speichern(); renderKalender(v);
  }));
  el.querySelectorAll("[data-tag]").forEach((b) => (b.onclick = () => {
    ansicht.kalDatum = b.dataset.tag; ansicht.kalModus = "tag"; renderKalender(v);
  }));
}
function zurueckZumKalender(v) {
  const r = ansicht.kalRueck; ansicht.kalSeite = null; ansicht.kalRueck = null;
  if (r === "__oberstufe") { aktTab = "oberstufe"; aktKlasse = null; return render(); }
  if (r === "__unterricht") { aktTab = "unterricht"; aktKlasse = null; return render(); }
  if (r) { aktTab = "klassen"; aktKlasse = r; ansicht.klasseTab = ansicht.kalRueckTab || "stunden"; ansicht.kalRueckTab = null; document.querySelectorAll("#tabs button").forEach((b) => b.classList.toggle("active", b.dataset.tab === "klassen")); return render(); }
  renderKalender(v);
}

// --- Einzelne Stunde bearbeiten ---
async function renderStundeDetail(v, key, datumIso) {
  const s = stundeFinden(key, datumIso), k = kal();
  if (!s) { toast("Die Stunde gibt es nicht mehr (Stundenplan geändert?)."); ansicht.kalSeite = null; return renderKalender(v); }
  const i = s.info, kl = klasseVon(s.klasseId), d = ausISO(s.datum);
  let spOptionen = "";
  if (kl) {
    const lp = LEHRPLAENE[kl.zweig], band = lp.bandFuer(Number(kl.jahrgang));
    spOptionen = lp.baender[band].map((sp) => `<option value="${esc(sp.id)}" ${i.sp === sp.id ? "selected" : ""}>${esc(sp.titel)}</option>`).join("");
  }
  // Liegen danach schon gehaltene Stunden mit Inhalt, ist Nachrücken nicht vorausgewählt
  const zwischenGehalten = kl && stundenDerKlasse(kl, plusTage(d, 1), new Date()).some((x) => belegt(x) && !x.info.ausfall);
  v.innerHTML = `
    <div class="zeile zwischen"><button class="klein" id="dZurueck">← ${ansicht.kalRueck === "__unterricht" ? "Aktueller Unterricht" : ansicht.kalRueck === "__oberstufe" ? "Oberstufe" : ansicht.kalRueck ? "Klasse" : "Kalender"}</button></div>
    <h2>${kl ? klassenChip(kl) : esc(stundenName(s))}${kl ? ` <span class="badge ${kl.zweig}">${kl.zweig === "sek" ? "Sek" : "Gym"}</span>` : ""}</h2>
    <div class="hinweis">${TAGE_LANG[wochentag(d) - 1]}, ${langDatum(d)} · ${s.nr ? esc(s.nr) + ". Stunde · " : ""}${esc(s.von)}${s.bis ? "–" + esc(s.bis) : ""}${s.raum ? " · Raum " + esc(s.raum) : ""}</div>
    ${sequenzVon(i.seq) ? `<div class="dseq"><span>Sequenz</span><b>${esc(sequenzVon(i.seq).titel)}</b><span>${esc(sequenzPlatz(s))}</span>${oneNoteAdresse(sequenzVon(i.seq).onenote) ? `<a ${oneNoteZiel(sequenzVon(i.seq).onenote)}>📓 In OneNote öffnen</a>` : ""}</div>` : ""}
    <div class="karte" style="margin-top:16px">
      <label>Thema der Stunde</label><input id="dThema" value="${esc(i.thema || "")}" placeholder="z. B. Was ist Glück?">
      <label>Notizen / Ablauf</label><textarea id="dNotiz" style="min-height:110px">${esc(i.notizen || "")}</textarea>
      <label>Hausaufgaben</label><input id="dHa" value="${esc(i.ha || "")}">
      <label>Material</label><input id="dMat" value="${esc(i.material || "")}" placeholder="z. B. AB Glücksbegriffe, Beamer">
    </div>
    ${kl ? `<div class="karte">
      <h3 style="margin-top:0">OneNote-Entwurf</h3>
      <div id="dOneNote">${i.onenote ? oneNoteLinks(i.onenote) : `<div class="hinweis">Kein Entwurf verknüpft.</div>`}</div>
      <div class="zeile" style="margin-top:8px"><button class="klein" id="dOnLaden">${i.onenote ? "Anderen Entwurf wählen" : "Entwurf auswählen"}</button>${i.onenote ? `<button class="klein gefahr" id="dOnWeg">Verknüpfung lösen</button>` : ""}</div>
      <div id="dOnAuswahl"></div>
    </div>
    <div class="karte">
      <h3 style="margin-top:0">Lehrplan</h3>
      <label>Kompetenzschwerpunkt</label>
      <select id="dSp"><option value="">– keiner –</option>${spOptionen}</select>
      <label>Stand</label>
      <select id="dSpSt"><option value="behandelt" ${i.spStatus !== "angerissen" ? "selected" : ""}>behandelt</option><option value="angerissen" ${i.spStatus === "angerissen" ? "selected" : ""}>angerissen</option></select>
      <div class="hinweis" style="margin-top:8px" id="dSpHinweis">Die Stunde zählt ab ihrem Datum in der Lehrplan-Auswertung der Klasse mit.</div>
      ${sequenzenDerKlasse(kl.id).length ? `<label for="dSeq">Sequenz</label><select id="dSeq"><option value="">– keine –</option>${sequenzenDerKlasse(kl.id).map((q) => `<option value="${esc(q.id)}" ${q.id === i.seq ? "selected" : ""}>${esc(q.titel)}</option>`).join("")}</select>` : ""}
    </div>` : ""}
    <div class="karte">
      ${s.art === "plan"
        ? `<label class="chk"><input type="checkbox" id="dAusfall" ${i.ausfall ? "checked" : ""}> Stunde fällt aus</label>`
        : `<div class="zeile zwischen"><span class="hinweis">Von Hand eingetragene Stunde</span><button class="klein gefahr" id="dLoeschen">Stunde löschen</button></div>`}
      ${kl && s.art !== "vertretung" ? `<label class="chk" id="dNachBox" hidden><input type="checkbox" id="dNach" ${zwischenGehalten ? "" : "checked"}> Thema und alle folgenden nachrücken lassen</label>
      <label class="chk"><input type="checkbox" id="dFest" ${i.fest ? "checked" : ""}> Termin ist fest (z. B. Klassenarbeit) und wird nie mitverschoben</label>
      <div class="zeile" id="dSchieben" style="margin-top:8px"><button class="klein" id="dSpaeter">Ab hier einen Termin später</button>${frueherKette(kl, s.key, s.datum) ? `<button class="klein" id="dFrueher">Ab hier einen Termin früher</button>` : ""}</div>` : ""}
    </div>
    <div class="zeile"><button class="primary" id="dSpeichern">Speichern</button><button id="dAbbr">Abbrechen</button></div>`;

  let onenote = i.onenote || null;
  const spHinweis = () => {
    const h = $("#dSpHinweis"); if (!h) return;
    h.textContent = onenote && daten.zuordnungen[onenote.id]?.bestaetigt
      ? "Der verknüpfte OneNote-Entwurf ist schon dem Lehrplan zugeordnet – die Stunde zählt über ihn."
      : "Die Stunde zählt ab ihrem Datum in der Lehrplan-Auswertung der Klasse mit.";
  };
  spHinweis();
  // Ältere Verknüpfungen kennen nur den Web-Link: App-Link still nachladen
  if (kl && onenote && !onenote.app) {
    const o = onenote, feld = $("#dOneNote");
    ladeOneNoteLinks(o).then((neu) => {
      if (!neu) return;
      speichern();
      if (onenote === o && document.contains(feld)) feld.innerHTML = oneNoteLinks(o);
    });
  }
  $("#dZurueck").onclick = $("#dAbbr").onclick = () => zurueckZumKalender(v);
  if ($("#dOnWeg")) $("#dOnWeg").onclick = () => { onenote = null; $("#dOneNote").innerHTML = `<div class="hinweis">Verknüpfung wird beim Speichern gelöst.</div>`; spHinweis(); };
  if ($("#dOnLaden")) $("#dOnLaden").onclick = async () => {
    const box = $("#dOnAuswahl");
    // Zuerst der Abschnitt der Sequenz, danach der Abschnitt der Klasse
    const seqAb = sequenzVon($("#dSeq")?.value)?.onenote, quellen = [];
    if (seqAb) quellen.push({ id: seqAb.id, label: seqAb.label });
    if (kl.onenoteSection && kl.onenoteSection.id !== seqAb?.id) quellen.push(kl.onenoteSection);
    if (!quellen.length) { box.innerHTML = `<div class="hinweis">Für diese Klasse ist noch kein OneNote-Abschnitt verknüpft. Du kannst ihn bei der Klasse oder bei der Sequenz auswählen.</div>`; return; }
    if (!(await getToken())) { box.innerHTML = `<div class="hinweis">Bitte oben mit Microsoft anmelden.</div>`; return; }
    box.innerHTML = `<span class="spinner"></span>`;
    try {
      // Ist ein Abschnitt nicht mehr erreichbar, die übrigen trotzdem anbieten
      const erg = await Promise.allSettled(quellen.map((q) => ladeSeiten(q.id)));
      if (erg.every((x) => x.status === "rejected")) throw erg[0].reason;
      const gruppen = quellen.map((q, n) => ({ label: q.label || "OneNote", seiten: erg[n].status === "fulfilled" ? erg[n].value.slice().reverse() : [] }));
      const seiten = gruppen.flatMap((g) => g.seiten);
      box.innerHTML = `<label for="dOnSel">Entwurf</label>
        <select id="dOnSel"><option value="">– auswählen –</option>${gruppen.map((g) => `<optgroup label="${esc(g.label)}">${g.seiten.map((p) => `<option value="${esc(p.id)}">${esc(p.title || "(ohne Titel)")} · ${esc(datum(p.createdDateTime))}</option>`).join("")}</optgroup>`).join("")}</select>`;
      $("#dOnSel").onchange = async (e) => {
        const p = seiten.find((x) => x.id === e.target.value); if (!p) return;
        onenote = { id: p.id, title: p.title || "(ohne Titel)" };
        const gewaehlt = onenote;
        await ladeOneNoteLinks(gewaehlt);
        if (onenote !== gewaehlt || !document.contains(box)) return; // inzwischen anders gewählt oder Seite verlassen
        $("#dOneNote").innerHTML = oneNoteLinks(onenote);
        if (!$("#dThema").value.trim()) $("#dThema").value = onenote.title;
        spHinweis();
      };
    } catch (e) { box.innerHTML = `<div class="hinweis">OneNote-Fehler: ${esc(e.message)}</div>`; }
  };
  if ($("#dLoeschen")) $("#dLoeschen").onclick = () => {
    if (!confirm("Diese Stunde wirklich löschen?")) return;
    k.extra = k.extra.filter((e) => e.id !== s.extraId);
    delete k.stunden[s.key]; delete daten.zuordnungen["kal-" + s.key];
    speichern(); toast("Stunde gelöscht"); zurueckZumKalender(v);
  };
  // Eingaben in die Stunde übernehmen (noch ohne Speichern)
  const uebernehmen = () => {
    const neu = {
      thema: $("#dThema").value.trim(), notizen: $("#dNotiz").value.trim(), ha: $("#dHa").value.trim(),
      material: $("#dMat").value.trim(), onenote: kl ? onenote : null,
      sp: kl ? $("#dSp").value : "", spStatus: kl ? $("#dSpSt").value : "", ausfall: !!$("#dAusfall")?.checked,
      seq: $("#dSeq") ? $("#dSeq").value : "", fest: !!$("#dFest")?.checked
    };
    Object.keys(neu).forEach((x) => { if (neu[x] === "" || neu[x] === null || neu[x] === false) delete neu[x]; });
    if (!neu.sp) delete neu.spStatus;
    (s.keys || []).forEach((x) => { if (x !== s.key) delete k.stunden[x]; });
    if (Object.keys(neu).length) k.stunden[s.key] = neu; else delete k.stunden[s.key];
    lehrplanAbgleichen(s);
    return neu;
  };
  const fertig = (text, stand) => { speichern(); zurueckZumKalender(v); if (stand) toastRueck(text, stand); else toast(text); };
  const hatInhalt = () => ["#dThema", "#dNotiz", "#dHa", "#dMat"].some((x) => $(x).value.trim()) || !!onenote || !!$("#dSp")?.value || !!$("#dSeq")?.value;
  if ($("#dNachBox")) {
    // Nachrücken nur anbieten, wenn der Ausfall neu ist und es etwas zu verschieben gibt
    const zeigen = () => {
      const aus = !!$("#dAusfall")?.checked, voll = hatInhalt();
      $("#dNachBox").hidden = !(aus && voll); $("#dSchieben").hidden = aus || !voll;
    };
    zeigen();
    ["#dThema", "#dNotiz", "#dHa", "#dMat"].forEach((x) => $(x).addEventListener("input", zeigen));
    ["#dAusfall", "#dSp", "#dSeq"].forEach((x) => $(x)?.addEventListener("change", zeigen));
    $("#dSpaeter").onclick = () => {
      const stand = planStand(); uebernehmen();
      const n = spaeter(kl, s.key, s.datum);
      if (n === null) return fertig(KEIN_TERMIN);
      fertig(`${stundenWort(n)} verschoben.`, stand);
    };
    if ($("#dFrueher")) $("#dFrueher").onclick = () => {
      const stand = planStand(); uebernehmen();
      const n = frueher(kl, s.key, s.datum);
      fertig(n ? `${stundenWort(n)} vorgezogen.` : "Davor ist kein freier Termin. Es wurde nichts verschoben.", n ? stand : null);
    };
  }
  $("#dSpeichern").onclick = () => {
    const stand = planStand(), nachruecken = !!$("#dNach")?.checked && !$("#dNachBox").hidden;
    uebernehmen();
    if (!nachruecken) return fertig("Gespeichert");
    const n = spaeter(kl, s.key, s.datum);
    if (n === null) return fertig("Ausfall gespeichert. " + KEIN_TERMIN);
    fertig(`Ausfall gespeichert, ${stundenWort(n)} nachgerückt.`, stand);
  };
}

// --- Zusätzliche Stunde (Vertretung, Zusatz) ---
function klassenOptionen(gewaehlt) {
  return klassenSortiert().map((kl) => `<option value="${esc(kl.id)}" ${kl.id === gewaehlt ? "selected" : ""}>${esc(kl.name)}</option>`).join("") +
    `<option value="" ${!gewaehlt ? "selected" : ""}>Sonstiges (Freitext)</option>`;
}
function renderExtraFormular(v) {
  const k = kal();
  v.innerHTML = `
    <div class="zeile zwischen"><button class="klein" id="eZurueck">← Kalender</button></div>
    <h2>Stunde eintragen</h2>
    <div class="karte">
      <label>Datum</label><input type="date" id="eDatum" value="${esc(ansicht.kalDatum)}">
      <label>Stunde</label>
      <select id="eNr">${k.zeiten.map((z) => `<option value="${z.nr}">${z.nr}. Stunde (${esc(z.von)}–${esc(z.bis)})</option>`).join("")}<option value="">eigene Uhrzeit</option></select>
      <div id="eZeiten" class="zeile" hidden><input type="time" id="eVon" style="width:auto"> bis <input type="time" id="eBis" style="width:auto"></div>
      <label>Klasse</label><select id="eKlasse">${klassenOptionen(klassenSortiert()[0]?.id || "")}</select>
      <div id="eBezBox" hidden><label>Bezeichnung</label><input id="eBez" placeholder="z. B. Vertretung 7b Deutsch"></div>
      <label>Raum</label><input id="eRaum">
      <label>Art</label><select id="eArt"><option value="vertretung">Vertretung</option><option value="zusatz">Zusatzstunde</option></select>
    </div>
    <div class="zeile"><button class="primary" id="eSpeichern">Eintragen</button><button id="eAbbr">Abbrechen</button></div>`;
  const bez = () => ($("#eBezBox").hidden = !!$("#eKlasse").value);
  bez(); $("#eKlasse").onchange = bez;
  $("#eNr").onchange = () => ($("#eZeiten").hidden = !!$("#eNr").value);
  $("#eZurueck").onclick = $("#eAbbr").onclick = () => { ansicht.kalSeite = null; renderKalender(v); };
  $("#eSpeichern").onclick = () => {
    const datumIso = $("#eDatum").value; if (!datumIso) return toast("Bitte ein Datum wählen.");
    const nr = $("#eNr").value, z = nr ? zeitVon(nr) : null;
    const von = z ? z.von : $("#eVon").value, bis = z ? z.bis : $("#eBis").value;
    if (!von) return toast("Bitte eine Uhrzeit angeben.");
    const klasseId = $("#eKlasse").value || null, bezeichnung = $("#eBez").value.trim();
    if (!klasseId && !bezeichnung) return toast("Bitte eine Klasse wählen oder eine Bezeichnung eingeben.");
    k.extra.push({ id: uid(), datum: datumIso, nr: nr || "", von, bis, klasseId, bezeichnung: klasseId ? "" : bezeichnung, raum: $("#eRaum").value.trim(), art: $("#eArt").value });
    speichern(); toast("Stunde eingetragen");
    ansicht.kalDatum = datumIso; ansicht.kalSeite = null; renderKalender(v);
  };
}

// --- Stundenplan einrichten ---
function renderStundenplan(v) {
  const k = kal();
  const w = ansicht.planWoche || "A";
  const ab = ansicht.planAB ?? brauchtAB();
  const zellen = (tag, nr) => k.plan.filter((p) => Number(p.tag) === tag && Number(p.nr) === Number(nr) && (!ab || p.woche === "AB" || p.woche === w));
  const zeilen = k.zeiten.map((z) => `<tr><th><b>${z.nr}.</b><span class="hinweis">${esc(z.von)}</span></th>${[1, 2, 3, 4, 5].map((t) => {
    const e = zellen(t, z.nr);
    return `<td><button class="pzelle ${e.length ? "voll" : ""} ${e.length === 1 ? klassenFarbKlasse(klasseVon(e[0].klasseId)) : ""}" data-tag="${t}" data-nr="${z.nr}">${e.length ? e.map((p) => `<span class="${e.length > 1 ? "klchip " + klassenFarbKlasse(klasseVon(p.klasseId)) : ""}">${esc(klasseVon(p.klasseId)?.name || p.bezeichnung || "?")}${ab && p.woche === "AB" ? " <i>A+B</i>" : ""}${p.raum ? `<small>${esc(p.raum)}</small>` : ""}</span>`).join("") : "+"}</button></td>`;
  }).join("")}</tr>`).join("");
  const sj = Object.keys(SCHULJAHRE_ST).map((x) => `<option value="${x}">${x}</option>`).join("");
  v.innerHTML = `
    <div class="zeile zwischen"><button class="klein" id="pZurueck">← ${ansicht.planRueck ? (ansicht.planRueck.klasse ? "Klasse" : "Klassen") : "Kalender"}</button></div>
    <h2>Stundenplan</h2>
    <div class="karte">
      <h3 style="margin-top:0">Schuljahr</h3>
      <div class="zeile"><select id="pSj" style="width:auto"><option value="">Vorlage wählen …</option>${sj}</select><span class="hinweis">setzt ersten und letzten Unterrichtstag</span></div>
      <div class="zweispaltig">
        <div><label>Erster Unterrichtstag</label><input type="date" id="pStart" value="${esc(k.start || "")}"></div>
        <div><label>Letzter Unterrichtstag</label><input type="date" id="pEnde" value="${esc(k.ende || "")}"></div>
      </div>
      <label class="chk" style="margin-top:8px"><input type="checkbox" id="pDoppel" ${k.doppelstunden !== false ? "checked" : ""}> Zwei Stunden hintereinander als Doppelstunde zusammenfassen</label>
      <label class="chk" style="margin-top:8px"><input type="checkbox" id="pAB" ${ab ? "checked" : ""}> Mein Plan hat A- und B-Wochen</label>
      <div id="pABBox" ${ab ? "" : "hidden"}>
        <div class="zweispaltig">
          <div><label>Die erste Schulwoche ist eine</label><select id="pStartW"><option value="A">A-Woche</option><option value="B">B-Woche</option></select></div>
          <div><label>Ferienwochen beim Wechsel</label><select id="pFerienZ"><option value="0">nicht mitzählen</option><option value="1">mitzählen</option></select></div>
        </div>
        <div class="hinweis" style="margin-top:8px">Stimmt der Wechsel einmal nicht, kannst du ihn unten ab einer bestimmten Woche korrigieren.</div>
      </div>
    </div>

    <div class="karte">
      <div class="zeile zwischen"><h3 style="margin:0">Wochenplan</h3>
        ${ab ? `<div class="segment"><button data-pw="A" class="${w === "A" ? "aktiv" : ""}">A-Woche</button><button data-pw="B" class="${w === "B" ? "aktiv" : ""}">B-Woche</button></div>` : ""}</div>
      <div class="hinweis" style="margin:4px 0 8px">Tippe auf ein Feld, um eine Stunde einzutragen oder zu ändern.</div>
      <div class="tabellenrahmen"><table class="plantab"><thead><tr><th></th>${TAGE.slice(0, 5).map((t) => `<th>${t}</th>`).join("")}</tr></thead><tbody>${zeilen}</tbody></table></div>
      <div id="pZelle"></div>
    </div>

    <div class="karte">
      <details><summary><b>Stundenzeiten</b> <span class="hinweis">(${k.zeiten.length} Stunden)</span></summary>
        <div id="pZeiten" style="margin-top:8px">${k.zeiten.map((z, i) => `<div class="zeile pzeit"><b>${z.nr}.</b><input type="time" data-zv="${i}" value="${esc(z.von)}"> – <input type="time" data-zb="${i}" value="${esc(z.bis)}"></div>`).join("")}</div>
        <div class="zeile" style="margin-top:8px"><button class="klein" id="pZPlus">+ Stunde</button><button class="klein" id="pZMinus" ${k.zeiten.length <= 1 ? "disabled" : ""}>– letzte</button></div>
      </details>
    </div>

    <div class="karte">
      <details><summary><b>Schulfreie Tage</b> <span class="hinweis">(bewegliche Ferientage, Projekttage …)</span></summary>
        <div class="hinweis" style="margin-top:8px">Ferien und Feiertage in Sachsen-Anhalt sind schon hinterlegt.</div>
        <ul class="liste">${k.frei.slice().sort((a, b) => a.datum.localeCompare(b.datum)).map((f) => `<li class="zeile zwischen"><span>${langDatum(ausISO(f.datum))} · ${esc(f.titel)}</span><button class="klein gefahr" data-freiweg="${esc(f.datum)}">✕</button></li>`).join("") || `<li class="hinweis">Keine eigenen freien Tage.</li>`}</ul>
        <div class="zeile"><input type="date" id="pFreiD" style="width:auto"><input id="pFreiT" placeholder="Bezeichnung" style="flex:1;min-width:120px"><button class="klein" id="pFreiPlus">Hinzufügen</button></div>
      </details>
    </div>

    ${ab ? `<div class="karte">
      <details><summary><b>A/B-Wechsel korrigieren</b></summary>
        <div class="hinweis" style="margin-top:8px">Ab der Woche mit diesem Montag gilt:</div>
        <ul class="liste">${Object.entries(k.wochenWechsel).sort().map(([m, b]) => `<li class="zeile zwischen"><span>ab ${langDatum(ausISO(m))}: ${b}-Woche</span><button class="klein gefahr" data-wwweg="${m}">✕</button></li>`).join("") || `<li class="hinweis">Keine Korrekturen.</li>`}</ul>
        <div class="zeile"><input type="date" id="pWwD" style="width:auto"><select id="pWwB" style="width:auto"><option>A</option><option>B</option></select><button class="klein" id="pWwPlus">Festlegen</button></div>
      </details>
    </div>` : ""}

    <div class="karte">
      <details id="pOutlookBox"><summary><b>Outlook-Kalender</b> <span class="hinweis">(${k.outlookKalender.length ? k.outlookKalender.length + " ausgewählt" : "Standardkalender"})</span></summary>
        <div class="hinweis" style="margin-top:8px">Die App liest die Termine nur, sie ändert in Outlook nichts.</div>
        <div id="pOutlook" style="margin-top:8px"><button class="klein" id="pOutlookLaden">Kalender laden</button></div>
      </details>
    </div>`;

  $("#pStartW").value = k.startWoche || "A";
  $("#pFerienZ").value = k.abFerienZaehlen ? "1" : "0";
  const neu = () => renderStundenplan(v);
  $("#pZurueck").onclick = () => {
    ansicht.kalSeite = null; ansicht.planAB = undefined;
    const r = ansicht.planRueck; ansicht.planRueck = null;
    if (r) { aktTab = "klassen"; aktKlasse = r.klasse || null; return render(); }
    renderKalender(v);
  };
  $("#pSj").onchange = (e) => { const s = SCHULJAHRE_ST[e.target.value]; if (!s) return; k.start = s[0]; k.ende = s[1]; speichern(); neu(); };
  $("#pStart").onchange = (e) => { k.start = e.target.value || null; speichern(); };
  $("#pEnde").onchange = (e) => { k.ende = e.target.value || null; speichern(); };
  $("#pAB").onchange = (e) => {
    if (!e.target.checked && brauchtAB()) {
      if (!confirm("Alle Stunden gelten dann in jeder Woche. Einträge der B-Woche, die es in der A-Woche nicht gibt, werden gelöscht. Fortfahren?")) { e.target.checked = true; return; }
      k.plan = k.plan.filter((p) => p.woche !== "B").map((p) => ({ ...p, woche: "AB" })); speichern();
    }
    ansicht.planAB = e.target.checked; ansicht.planWoche = "A"; neu();
  };
  $("#pStartW").onchange = (e) => { k.startWoche = e.target.value; speichern(); };
  $("#pDoppel").onchange = (e) => { k.doppelstunden = e.target.checked; speichern(); };
  $("#pFerienZ").onchange = (e) => { k.abFerienZaehlen = e.target.value === "1"; speichern(); };
  v.querySelectorAll("[data-pw]").forEach((b) => (b.onclick = () => { ansicht.planWoche = b.dataset.pw; neu(); }));
  v.querySelectorAll(".pzelle").forEach((b) => (b.onclick = () => planZelle(v, Number(b.dataset.tag), Number(b.dataset.nr), ab, w)));
  v.querySelectorAll("[data-zv]").forEach((x) => (x.onchange = () => { k.zeiten[x.dataset.zv].von = x.value; speichern(); }));
  v.querySelectorAll("[data-zb]").forEach((x) => (x.onchange = () => { k.zeiten[x.dataset.zb].bis = x.value; speichern(); }));
  $("#pZPlus").onclick = () => {
    const l = k.zeiten[k.zeiten.length - 1];
    k.zeiten.push({ nr: (Number(l?.nr) || 0) + 1, von: l?.bis || "08:00", bis: l?.bis || "08:45" }); speichern(); neu();
  };
  $("#pZMinus").onclick = () => {
    const l = k.zeiten[k.zeiten.length - 1];
    if (k.plan.some((p) => Number(p.nr) === Number(l.nr)) && !confirm(`In der ${l.nr}. Stunde sind Einträge. Trotzdem entfernen?`)) return;
    k.plan = k.plan.filter((p) => Number(p.nr) !== Number(l.nr)); k.zeiten.pop(); speichern(); neu();
  };
  $("#pFreiPlus").onclick = () => {
    const d = $("#pFreiD").value; if (!d) return toast("Bitte ein Datum wählen.");
    k.frei = k.frei.filter((f) => f.datum !== d); k.frei.push({ datum: d, titel: $("#pFreiT").value.trim() || "Schulfrei" }); speichern(); neu();
  };
  v.querySelectorAll("[data-freiweg]").forEach((b) => (b.onclick = () => { k.frei = k.frei.filter((f) => f.datum !== b.dataset.freiweg); speichern(); neu(); }));
  if ($("#pWwPlus")) $("#pWwPlus").onclick = () => {
    const d = $("#pWwD").value; if (!d) return toast("Bitte ein Datum wählen.");
    k.wochenWechsel[dISO(montagVon(ausISO(d)))] = $("#pWwB").value; speichern(); neu();
  };
  v.querySelectorAll("[data-wwweg]").forEach((b) => (b.onclick = () => { delete k.wochenWechsel[b.dataset.wwweg]; speichern(); neu(); }));
  $("#pOutlookLaden").onclick = async () => {
    const box = $("#pOutlook");
    if (!(await getToken())) { box.innerHTML = `<div class="hinweis">Bitte oben mit Microsoft anmelden.</div>`; return; }
    box.innerHTML = `<span class="spinner"></span>`;
    try {
      const j = await graph("/me/calendars?$select=id,name,isDefaultCalendar&$top=50");
      const liste = j.value || [];
      box.innerHTML = liste.map((c) => `<label class="chk"><input type="checkbox" data-okal="${esc(c.id)}" ${k.outlookKalender.includes(c.id) || (!k.outlookKalender.length && c.isDefaultCalendar) ? "checked" : ""}> ${esc(c.name)}${c.isDefaultCalendar ? ` <span class="hinweis">(Standard)</span>` : ""}</label>`).join("") || `<div class="hinweis">Keine Kalender gefunden.</div>`;
      box.querySelectorAll("[data-okal]").forEach((c) => (c.onchange = () => {
        k.outlookKalender = [...box.querySelectorAll("[data-okal]:checked")].map((x) => x.dataset.okal);
        Object.keys(_outlookCache).forEach((x) => delete _outlookCache[x]); speichern();
      }));
    } catch (e) {
      box.innerHTML = `<div class="hinweis">${e.status === 401 || e.status === 403 ? "Kein Zugriff auf den Kalender. Bitte einmal abmelden und neu anmelden." : "Fehler: " + esc(e.message)}</div>`;
    }
  };
}
function planZelle(v, tag, nr, ab, woche) {
  const k = kal(), box = $("#pZelle");
  const vorhanden = k.plan.filter((p) => Number(p.tag) === tag && Number(p.nr) === Number(nr) && (!ab || p.woche === "AB" || p.woche === woche));
  const p = vorhanden[0] || null;
  const z = zeitVon(nr);
  box.innerHTML = `<div class="vorschlag" style="margin-top:16px">
    <b>${TAGE_LANG[tag - 1]}, ${nr}. Stunde</b> <span class="hinweis">${esc(z?.von || "")}–${esc(z?.bis || "")}</span>
    <label>Klasse</label><select id="zKl">${klassenOptionen(p ? p.klasseId : (klassenSortiert()[0]?.id || ""))}</select>
    <div id="zBezBox"><label>Bezeichnung</label><input id="zBez" value="${esc(p?.bezeichnung || "")}" placeholder="z. B. AG, Förderunterricht"></div>
    <label>Raum</label><input id="zRaum" value="${esc(p?.raum || "")}">
    ${ab ? `<label>Gilt in</label><select id="zW"><option value="${woche}">nur ${woche}-Woche</option><option value="AB">jeder Woche (A und B)</option></select>` : ""}
    <div class="zeile" style="margin-top:8px"><button class="primary klein" id="zOk">Übernehmen</button>${p ? `<button class="klein gefahr" id="zWeg">Entfernen</button>` : ""}<button class="klein" id="zAbbr">Abbrechen</button></div>
  </div>`;
  if (ab) $("#zW").value = p ? (p.woche === "AB" ? "AB" : woche) : woche;
  const bez = () => ($("#zBezBox").hidden = !!$("#zKl").value);
  bez(); $("#zKl").onchange = bez;
  box.scrollIntoView({ behavior: "smooth", block: "nearest" });
  $("#zAbbr").onclick = () => (box.innerHTML = "");
  if ($("#zWeg")) $("#zWeg").onclick = () => {
    if (p.woche === "AB" && ab) {
      // nur aus dieser Woche entfernen: Eintrag gilt dann nur noch in der anderen Woche
      if (confirm(`Nur aus der ${woche}-Woche entfernen? (Abbrechen = aus beiden Wochen)`)) p.woche = woche === "A" ? "B" : "A";
      else k.plan = k.plan.filter((x) => x !== p);
    } else k.plan = k.plan.filter((x) => x !== p);
    speichern(); renderStundenplan(v);
  };
  $("#zOk").onclick = () => {
    const klasseId = $("#zKl").value || null, bezeichnung = $("#zBez").value.trim();
    if (!klasseId && !bezeichnung) return toast("Bitte eine Klasse wählen oder eine Bezeichnung eingeben.");
    const neuW = ab ? $("#zW").value : "AB";
    const eintrag = { klasseId, bezeichnung: klasseId ? "" : bezeichnung, raum: $("#zRaum").value.trim(), woche: neuW };
    if (p) {
      if (ab && p.woche === "AB" && neuW !== "AB") {
        // bisher in beiden Wochen: für diese Woche ändern, andere Woche behält den alten Eintrag
        p.woche = woche === "A" ? "B" : "A";
        k.plan.push({ id: uid(), tag, nr, ...eintrag });
      } else Object.assign(p, eintrag);
    } else k.plan.push({ id: uid(), tag, nr, ...eintrag });
    // In derselben Zelle darf je Woche nur ein Eintrag stehen
    if (neuW === "AB") {
      const behalten = p || k.plan[k.plan.length - 1];
      k.plan = k.plan.filter((x) => x === behalten || !(Number(x.tag) === tag && Number(x.nr) === Number(nr)));
    }
    speichern(); renderStundenplan(v);
  };
}

// ---------- Klassen-Reiter „Stunden“ ----------
function stundenDerKlasse(k, vonD, bisD) {
  const out = [];
  for (let d = vonD; d <= bisD; d = plusTage(d, 1)) stundenAm(d).forEach((s) => { if (s.klasseId === k.id) out.push(s); });
  return out;
}
function renderKlassenStunden(el, k) {
  const kk = kal(), heute = new Date(), heuteIso = dISO(heute);
  if (!kk.plan.some((p) => p.klasseId === k.id) && !kk.extra.some((e) => e.klasseId === k.id)) {
    el.innerHTML = `<div class="karte leer">Diese Klasse steht noch nicht im Stundenplan.<br><button class="klein" id="ksPlan" style="margin-top:8px">Stundenplan öffnen</button></div>`;
    $("#ksPlan").onclick = () => { ansicht.kalSeite = "plan"; zeigeTab("kalender"); };
    return;
  }
  const start = kk.start ? ausISO(kk.start) : plusTage(heute, -120);
  const alle = stundenDerKlasse(k, start, plusTage(heute, 28));
  const vergangen = alle.filter((s) => s.datum <= heuteIso).reverse();
  const kommend = alle.filter((s) => s.datum > heuteIso).slice(0, 5);
  const gehalten = vergangen.filter((s) => !s.info.ausfall);
  const ohne = gehalten.filter((s) => !stundenThema(s)).reduce((n, x) => n + stundenGewicht(x), 0);
  const zeile = (s) => {
    const d = ausISO(s.datum), i = s.info;
    return `<li><button class="kszeile ${i.ausfall ? "ausfall" : ""}" data-stunde="${esc(s.key)}" data-datum="${esc(s.datum)}">
      <span class="ksdatum">${TAGE[wochentag(d) - 1]} ${kurzDatum(d)}</span>
      <span class="ksthema ${i.thema ? "" : "ohne"}">${i.ausfall ? "Ausfall" : esc(stundenThema(s)) || "–"}</span>
      ${i.ha ? `<span class="ksha" title="${esc(i.ha)}">HA</span>` : ""}
    </button></li>`;
  };
  const SICHTBAR = 8;
  el.innerHTML = `
    <div class="ksblock">
      <div class="ksueber">Als Nächstes</div>
      <ul class="ksliste">${kommend.slice(0, 3).map(zeile).join("") || `<li class="hinweis ksleer">Keine Stunden in den nächsten vier Wochen.</li>`}</ul>
    </div>
    <div class="ksblock">
      <div class="ksueber">Gehalten <span>${gehalten.reduce((n, x) => n + stundenGewicht(x), 0)} Std.${ohne ? ` · ${ohne} ohne Inhalt` : ""}</span></div>
      <ul class="ksliste">${vergangen.slice(0, SICHTBAR).map(zeile).join("") || `<li class="hinweis ksleer">Noch keine Stunden.</li>`}</ul>
      ${vergangen.length > SICHTBAR ? `<details class="ksmehr"><summary>Alle ${vergangen.length} anzeigen</summary><ul class="ksliste">${vergangen.slice(SICHTBAR).map(zeile).join("")}</ul></details>` : ""}
    </div>`;
  el.querySelectorAll("[data-stunde]").forEach((b) => (b.onclick = () => {
    ansicht.kalSeite = { stunde: b.dataset.stunde, datum: b.dataset.datum }; ansicht.kalRueck = k.id; ansicht.kalRueckTab = null;
    aktTab = "kalender"; aktKlasse = null;
    document.querySelectorAll("#tabs button").forEach((x) => x.classList.toggle("active", x.dataset.tab === "kalender"));
    render(); scrollTo(0, 0);
  }));
}

// ---------- Einbindung in die bestehende App ----------
klassenReiter = function (aktiv) {
  const r = [["lehrplan", "Lehrplan"], ["stunden", "Stunden"], ["schueler", "Schüler"], ["noten", "Noten"], ["mitarbeit", "Mitarbeit"]];
  return `<div class="ktabs">${r.map(([id, t]) => `<button data-ktab="${id}" class="${id === aktiv ? "aktiv" : ""}">${t}</button>`).join("")}</div>`;
};
const _renderKlasseV3 = renderKlasse;
renderKlasse = async function (v, k) {
  const r = await _renderKlasseV3(v, k);
  if (k && ansicht.klasseTab === "stunden" && $("#kInhalt")) renderKlassenStunden($("#kInhalt"), k);
  return r;
};
// Lehrplan-Einträge aus dem Kalender aktuell halten (Stundenplan geändert, OneNote-Entwurf inzwischen zugeordnet …)
let _abgleichStand = null;
function kalenderLehrplanAufraeumen() {
  if (!daten.kalender || _abgleichStand === daten.geaendert) return;
  let geaendert = false;
  Object.keys(daten.zuordnungen).filter((z) => z.startsWith("kal-")).forEach((zid) => {
    const key = zid.slice(4), datumIso = key.startsWith("x_") ? (kal().extra.find((e) => "x_" + e.id === key)?.datum) : key.slice(0, 10);
    const s = datumIso ? stundeFinden(key, datumIso) : null;
    const vorher = JSON.stringify(daten.zuordnungen[zid]);
    if (!s) delete daten.zuordnungen[zid];
    else { if (s.key !== key) delete daten.zuordnungen[zid]; lehrplanAbgleichen(s); }
    if (JSON.stringify(daten.zuordnungen[zid]) !== vorher) geaendert = true;
  });
  if (geaendert) speichern();
  _abgleichStand = daten.geaendert;
}
const _renderV3 = render;
render = function () {
  kalenderLehrplanAufraeumen();
  if (aktTab !== "kalender") { endlosAufraeumen(); $("#view").classList.remove("endlos"); }
  if (aktTab === "kalender") {
    renderAccount();
    // Kalenderdaten gelöschter Klassen aufräumen
    const k = kal(), ids = new Set(daten.klassen.map((x) => x.id));
    const vorher = k.plan.length + k.extra.length;
    k.plan = k.plan.filter((p) => !p.klasseId || ids.has(p.klasseId));
    k.extra = k.extra.filter((e) => !e.klasseId || ids.has(e.klasseId));
    if (k.plan.length + k.extra.length !== vorher) speichern();
    return renderKalender($("#view"));
  }
  return _renderV3();
};
const _zeigeTabV3 = zeigeTab;
zeigeTab = function (tab) {
  if (tab === "kalender" && aktTab !== "kalender" && !ansicht.kalSeite) ansicht.kalDatum = dISO(new Date());
  if (tab !== "kalender") { ansicht.kalSeite = null; ansicht.kalRueck = null; }
  return _zeigeTabV3(tab);
};
const _renderEinstellungenV3 = renderEinstellungen;
renderEinstellungen = function (v) {
  _renderEinstellungenV3(v);
  v.querySelectorAll(".hinweis").forEach((h) => { if (/^Version /.test(h.textContent)) h.textContent = "Version " + APP_VERSION_V4; });
  v.insertAdjacentHTML("beforeend", `<div class="karte"><strong>Kalender</strong><div class="hinweis">Deine Outlook-Termine werden nur gelesen und nicht gespeichert. Der Unterrichtskalender liegt auf deinen Geräten und in deinem OneDrive. Ferien und Feiertage: Sachsen-Anhalt, Schuljahre 2025/26 bis 2029/30.</div></div>`);
};
document.querySelectorAll("#tabs button").forEach((b) => (b.onclick = () => zeigeTab(b.dataset.tab)));
