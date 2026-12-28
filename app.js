// LehrerApp v0.2 – Klassen, OneNote-Anbindung, KI-Zuordnung zum Lehrplan
"use strict";

const APP_VERSION = "0.2.0";
const DATEI_ONEDRIVE = "lehrerapp-daten.json";
const SCOPES = "openid profile offline_access User.Read Notes.ReadWrite Files.ReadWrite.AppFolder Calendars.Read";
const GRAPH = "https://graph.microsoft.com/v1.0";

// ---------- Hilfsfunktionen ----------
const $ = (sel, el = document) => el.querySelector(sel);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
function toast(text, ms = 3000) {
  const t = $("#toast"); t.textContent = text; t.hidden = false;
  clearTimeout(toast._t); toast._t = setTimeout(() => (t.hidden = true), ms);
}
function lsGet(key, fallback) { try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch { return fallback; } }
function lsSet(key, val) { try { localStorage.setItem(key, JSON.stringify(val)); } catch {} }
function datum(iso) { return iso ? new Date(iso).toLocaleDateString("de-DE") : ""; }

// ---------- Einstellungen (nur auf diesem Gerät) ----------
const settings = Object.assign(
  { clientId: "", tenant: "consumers", apiKey: "", model: "claude-sonnet-5-5" },
  lsGet("lehrerapp.settings", {})
);
function saveSettings() { lsSet("lehrerapp.settings", settings); }

// ---------- Daten (OneDrive + lokaler Zwischenspeicher) ----------
let daten = lsGet("lehrerapp.daten", null) || { version: 1, klassen: [], zuordnungen: {}, geaendert: null };
let speicherTimer = null;
function speichern() {
  daten.geaendert = new Date().toISOString();
  lsSet("lehrerapp.daten", daten);
  clearTimeout(speicherTimer);
  speicherTimer = setTimeout(inOneDriveSpeichern, 1500);
}
async function inOneDriveSpeichern() {
  if (!(await getToken())) return;
  try {
    await graph(`/me/drive/special/approot:/${DATEI_ONEDRIVE}:/content`, {
      method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(daten)
    }, "raw");
    zeigeSync("gespeichert");
  } catch (e) { zeigeSync("nur lokal"); console.warn(e); }
}
async function ausOneDriveLaden() {
  try {
    const res = await graph(`/me/drive/special/approot:/${DATEI_ONEDRIVE}:/content`, {}, "raw");
    const remote = await res.json();
    if (!daten.geaendert || (remote.geaendert && remote.geaendert > daten.geaendert)) {
      daten = remote; lsSet("lehrerapp.daten", daten);
    } else if (remote.geaendert !== daten.geaendert) {
      await inOneDriveSpeichern();
    }
    zeigeSync("synchron");
  } catch (e) {
    if (e.status === 404) { await inOneDriveSpeichern(); } else { zeigeSync("nur lokal"); console.warn(e); }
  }
}
let syncStatus = "";
function zeigeSync(s) { syncStatus = s; renderAccount(); }

// ---------- Microsoft-Anmeldung (OAuth 2.0 mit PKCE, ohne Zusatzbibliothek) ----------
const authority = () => `https://login.microsoftonline.com/${settings.tenant || "consumers"}/oauth2/v2.0`;
const redirectUri = () => location.origin + location.pathname;
let tokens = lsGet("lehrerapp.tokens", null);
let benutzer = lsGet("lehrerapp.user", null);

function b64url(buf) {
  return btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function zufall(n = 48) { const a = new Uint8Array(n); crypto.getRandomValues(a); return b64url(a); }

async function login() {
  if (!settings.clientId) { toast("Bitte zuerst die App-ID in den Einstellungen eintragen."); zeigeTab("einstellungen"); return; }
  const verifier = zufall(48);
  const challenge = b64url(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier)));
  const state = zufall(16);
  sessionStorage.setItem("pkce", JSON.stringify({ verifier, state }));
  const p = new URLSearchParams({
    client_id: settings.clientId, response_type: "code", redirect_uri: redirectUri(),
    response_mode: "query", scope: SCOPES, code_challenge: challenge, code_challenge_method: "S256",
    state, prompt: "select_account"
  });
  location.href = `${authority()}/authorize?${p}`;
}
async function tokenAnfrage(body) {
  const res = await fetch(`${authority()}/token`, {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: settings.clientId, scope: SCOPES, ...body })
  });
  const j = await res.json();
  if (!res.ok) throw new Error(j.error_description || j.error || "Anmeldung fehlgeschlagen");
  tokens = { access: j.access_token, refresh: j.refresh_token, exp: Date.now() + (j.expires_in - 120) * 1000 };
  lsSet("lehrerapp.tokens", tokens);
  return tokens.access;
}
async function redirectVerarbeiten() {
  const q = new URLSearchParams(location.search);
  if (!q.has("code") && !q.has("error")) return;
  history.replaceState(null, "", redirectUri());
  if (q.has("error")) { toast("Anmeldung abgebrochen: " + (q.get("error_description") || q.get("error")), 6000); return; }
  const pk = JSON.parse(sessionStorage.getItem("pkce") || "{}");
  sessionStorage.removeItem("pkce");
  if (pk.state !== q.get("state")) { toast("Anmeldung ungültig (state). Bitte erneut versuchen."); return; }
  try {
    await tokenAnfrage({ grant_type: "authorization_code", code: q.get("code"), redirect_uri: redirectUri(), code_verifier: pk.verifier });
    const me = await graph("/me?$select=displayName,userPrincipalName");
    benutzer = { name: me.displayName, mail: me.userPrincipalName }; lsSet("lehrerapp.user", benutzer);
    toast("Angemeldet als " + benutzer.name);
  } catch (e) { toast("Anmeldung fehlgeschlagen: " + e.message, 6000); }
}
async function getToken() {
  if (!tokens) return null;
  if (tokens.access && Date.now() < tokens.exp) return tokens.access;
  if (tokens.refresh) {
    try { return await tokenAnfrage({ grant_type: "refresh_token", refresh_token: tokens.refresh }); }
    catch (e) { console.warn(e); tokens = null; localStorage.removeItem("lehrerapp.tokens"); renderAccount(); }
  }
  return null;
}
function logout() {
  tokens = null; benutzer = null; onenoteCache = null;
  localStorage.removeItem("lehrerapp.tokens"); localStorage.removeItem("lehrerapp.user");
  render();
}

// ---------- Microsoft Graph ----------
async function graph(pfad, opts = {}, art = "json") {
  const t = await getToken();
  if (!t) { const e = new Error("Nicht angemeldet"); e.status = 401; throw e; }
  const res = await fetch(pfad.startsWith("http") ? pfad : GRAPH + pfad, {
    ...opts, headers: { Authorization: "Bearer " + t, ...(opts.headers || {}) }
  });
  if (!res.ok) {
    let msg = res.statusText; try { msg = (await res.json()).error?.message || msg; } catch {}
    const e = new Error(msg); e.status = res.status; throw e;
  }
  if (art === "raw") return res;
  if (art === "text") return res.text();
  return res.json();
}
async function alleSeiten(pfad) {
  let out = [], url = pfad;
  while (url) { const j = await graph(url); out = out.concat(j.value || []); url = j["@odata.nextLink"] || null; }
  return out;
}

// OneNote
let onenoteCache = null; // { abschnitte: [...] }
async function ladeAbschnitte(neu = false) {
  if (onenoteCache && !neu) return onenoteCache.abschnitte;
  const abschnitte = await alleSeiten("/me/onenote/sections?$select=id,displayName&$expand=parentNotebook($select=id,displayName)&$top=100");
  abschnitte.sort((a, b) => (a.parentNotebook?.displayName + a.displayName).localeCompare(b.parentNotebook?.displayName + b.displayName, "de"));
  onenoteCache = { abschnitte };
  return abschnitte;
}
async function ladeSeiten(abschnittId) {
  const seiten = await alleSeiten(`/me/onenote/sections/${abschnittId}/pages?$select=id,title,createdDateTime,lastModifiedDateTime&$top=100`);
  seiten.sort((a, b) => a.createdDateTime.localeCompare(b.createdDateTime));
  return seiten;
}
async function seitenText(seitenId) {
  const html = await graph(`/me/onenote/pages/${seitenId}/content`, {}, "text");
  const doc = new DOMParser().parseFromString(html, "text/html");
  doc.querySelectorAll("script,style").forEach((n) => n.remove());
  doc.querySelectorAll("p,div,li,br,h1,h2,h3,h4,tr").forEach((n) => n.append("\n"));
  return (doc.body?.textContent || "").replace(/[ \t]+/g, " ").replace(/\n\s*\n+/g, "\n").trim();
}

// ---------- KI (Claude-API) ----------
function katalogText(sps) {
  return sps.map((s) =>
    `## ${s.id}: ${s.titel}\nLeitziel: ${s.leitsatz || "-"}\nKompetenzen:\n` +
    s.kompetenzen.map((k) => `- ${k.id} [${k.bereich}] ${k.text}`).join("\n") +
    `\nGrundlegende Wissensbestände:\n` + s.wissen.map((w) => `- ${w.id} ${w.text}`).join("\n")
  ).join("\n\n");
}
async function kiZuordnen(klasse, titel, text) {
  if (!settings.apiKey) throw new Error("Kein KI-Schlüssel eingetragen (Einstellungen).");
  const lp = LEHRPLAENE[klasse.zweig];
  const band = lp.bandFuer(Number(klasse.jahrgang));
  const sps = lp.baender[band];
  const system =
    "Du bist ein erfahrener Fachdidaktiker für Ethikunterricht in Sachsen-Anhalt. " +
    "Du gleichst Stundenentwürfe genau mit dem Fachlehrplan ab: Kompetenzschwerpunkte, einzelne Kompetenzen und grundlegende Wissensbestände. " +
    "Du ordnest nur zu, was die Stunde tatsächlich leistet (Schülertätigkeit bzw. ausdrücklich behandelte Inhalte), nicht was nur thematisch verwandt ist. " +
    "Antworte ausschließlich mit gültigem JSON, ohne weiteren Text.";
  const user =
    `Lehrplan: ${lp.name} (Stand ${lp.stand}), Schuljahrgang(e) ${band}, Klasse ${klasse.name}.\n\n` +
    `Kompetenzbereiche: ${lp.kompetenzbereiche.join(", ")}\n\n` +
    `KATALOG\n${katalogText(sps)}\n\n` +
    `STUNDENENTWURF "${titel}":\n"""\n${text.slice(0, 15000)}\n"""\n\n` +
    `Gib zurück:\n{\n` +
    ` "thema": "kurzes Stundenthema",\n` +
    ` "schwerpunkte": [{"id": "<Schwerpunkt-ID>", "status": "behandelt" | "angerissen", "anteil": <Prozent der Stundenzeit, Summe 100>, "begruendung": "ein Satz"}],\n` +
    ` "kompetenzen": ["<Kompetenz-ID>", ...],\n` +
    ` "wissen": ["<Wissens-ID>", ...],\n` +
    ` "kompetenzbereiche": ["<Name aus der Liste>", ...],\n` +
    ` "hinweis": "optional: Auffälligkeit, z. B. Stunde passt zu keinem Schwerpunkt oder lehrt etwas aus einem anderen Schuljahrgang"\n}\n` +
    `Regeln: "behandelt" = zentraler Gegenstand, "angerissen" = nur am Rand. Eine Kompetenz zählt nur, wenn die Schülerinnen und Schüler sie in der Stunde selbst ausüben. ` +
    `Ein Wissensbestand zählt nur, wenn er inhaltlich erarbeitet wird. Nutze ausschließlich IDs aus dem Katalog.`;
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json", "x-api-key": settings.apiKey,
      "anthropic-version": "2023-06-01", "anthropic-dangerous-direct-browser-access": "true"
    },
    body: JSON.stringify({ model: settings.model, max_tokens: 2500, system, messages: [{ role: "user", content: user }] })
  });
  const j = await res.json();
  if (!res.ok) throw new Error(j.error?.message || "KI-Anfrage fehlgeschlagen");
  const txt = (j.content || []).filter((c) => c.type === "text").map((c) => c.text).join("");
  const json = JSON.parse(txt.slice(txt.indexOf("{"), txt.lastIndexOf("}") + 1));
  return bereinigeVorschlag(json, sps, lp);
}
// prüft IDs gegen den Katalog und normalisiert die Zeitanteile
function bereinigeVorschlag(v, sps, lp) {
  const spIds = new Set(sps.map((s) => s.id));
  const kIds = new Set(sps.flatMap((s) => s.kompetenzen.map((k) => k.id)));
  const wIds = new Set(sps.flatMap((s) => s.wissen.map((w) => w.id)));
  v.schwerpunkte = (v.schwerpunkte || []).filter((s) => spIds.has(s.id))
    .map((s) => ({ ...s, status: s.status === "angerissen" ? "angerissen" : "behandelt", anteil: Math.max(0, Number(s.anteil) || 0) }));
  v.kompetenzen = [...new Set((v.kompetenzen || []).filter((id) => kIds.has(id)))];
  v.wissen = [...new Set((v.wissen || []).filter((id) => wIds.has(id)))];
  // Schwerpunkte ergänzen, deren Kompetenzen/Wissen genannt, die selbst aber fehlen
  [...v.kompetenzen, ...v.wissen].forEach((id) => {
    const sp = lp.index[id]?.sp;
    if (sp && !v.schwerpunkte.some((s) => s.id === sp.id)) v.schwerpunkte.push({ id: sp.id, status: "angerissen", anteil: 0, begruendung: "" });
  });
  v.schwerpunkte = normalisiereAnteile(v.schwerpunkte);
  v.kompetenzbereiche = (v.kompetenzbereiche || []).filter((b) => lp.kompetenzbereiche.includes(b));
  return v;
}
function normalisiereAnteile(liste) {
  if (!liste.length) return liste;
  const summe = liste.reduce((a, s) => a + (Number(s.anteil) || 0), 0);
  if (summe <= 0) return liste.map((s) => ({ ...s, anteil: Math.round(100 / liste.length) }));
  return liste.map((s) => ({ ...s, anteil: Math.round(((Number(s.anteil) || 0) / summe) * 100) }));
}

// ---------- Auswertung ----------
function abdeckung(klasse) {
  const lp = LEHRPLAENE[klasse.zweig];
  const band = lp.bandFuer(Number(klasse.jahrgang));
  const sps = lp.baender[band].map((s) => ({ sp: s, id: s.id, titel: s.titel, fokus: s.fokus, status: "offen", stunden: [], zeit: 0, kTreffer: {}, wTreffer: {} }));
  const map = Object.fromEntries(sps.map((s) => [s.id, s]));
  const bereiche = Object.fromEntries(lp.kompetenzbereiche.map((b) => [b, 0]));
  let stundenGesamt = 0, anzahl = 0;
  Object.entries(daten.zuordnungen).forEach(([sid, z]) => {
    if (z.klasseId !== klasse.id || !z.bestaetigt) return;
    if (z.quelle === "kalender" && new Date(z.datum) > new Date()) return;   // Geplantes zählt erst, wenn der Tag da ist
    anzahl++;
    const dauer = Number(z.dauer) || 1;
    stundenGesamt += dauer;
    const anteile = normalisiereAnteile((z.schwerpunkte || []).filter((s) => map[s.id]));
    anteile.forEach((s) => {
      const t = map[s.id];
      t.stunden.push({ sid, titel: z.titel, datum: z.datum, status: s.status });
      t.zeit += dauer * (s.anteil / 100);
      if (s.status === "behandelt") t.status = "behandelt";
      else if (t.status === "offen") t.status = "angerissen";
    });
    const genutzteBereiche = new Set();
    (z.kompetenzen || []).forEach((id) => {
      const e = lp.index[id]; if (!e || !map[e.sp.id]) return;
      map[e.sp.id].kTreffer[id] = (map[e.sp.id].kTreffer[id] || 0) + 1;
      genutzteBereiche.add(e.obj.bereich);
    });
    if (!genutzteBereiche.size) (z.kompetenzbereiche || []).forEach((b) => genutzteBereiche.add(b));
    genutzteBereiche.forEach((b) => { if (b in bereiche) bereiche[b]++; });
    (z.wissen || []).forEach((id) => {
      const e = lp.index[id]; if (!e || !map[e.sp.id]) return;
      map[e.sp.id].wTreffer[id] = (map[e.sp.id].wTreffer[id] || 0) + 1;
    });
  });
  const n = sps.length;
  const b = sps.filter((s) => s.status === "behandelt").length;
  const a = sps.filter((s) => s.status === "angerissen").length;
  const kGes = sps.reduce((x, s) => x + s.sp.kompetenzen.length, 0);
  const kHat = sps.reduce((x, s) => x + Object.keys(s.kTreffer).length, 0);
  const wGes = sps.reduce((x, s) => x + s.sp.wissen.length, 0);
  const wHat = sps.reduce((x, s) => x + Object.keys(s.wTreffer).length, 0);
  return { lp, band, sps, n, b, a, kGes, kHat, wGes, wHat, bereiche, stundenGesamt, anzahl };
}
const fmtStd = (x) => (Math.round(x * 10) / 10).toLocaleString("de-DE");

// ---------- Oberfläche ----------
let aktTab = "klassen";
let aktKlasse = null;
let ansicht = {}; // temporäre UI-Zustände

function zeigeTab(tab) {
  aktTab = tab; aktKlasse = tab === "klassen" ? aktKlasse : null;
  document.querySelectorAll("#tabs button").forEach((b) => b.classList.toggle("active", b.dataset.tab === tab));
  render();
}
function renderAccount() {
  const el = $("#account");
  if (benutzer && tokens) {
    el.innerHTML = `<span title="${esc(benutzer.mail)}">${esc(benutzer.name)}${syncStatus ? " · " + esc(syncStatus) : ""}</span>
      <button class="klein" id="btnLogout">Abmelden</button>`;
    $("#btnLogout").onclick = logout;
  } else {
    el.innerHTML = `<button class="klein" id="btnLogin">Mit Microsoft anmelden</button>`;
    $("#btnLogin").onclick = login;
  }
}
function render() {
  renderAccount();
  const v = $("#view");
  if (aktTab === "einstellungen") return renderEinstellungen(v);
  if (aktTab === "lehrplan") return renderLehrplan(v);
  if (aktKlasse) return renderKlasse(v, daten.klassen.find((k) => k.id === aktKlasse));
  renderKlassen(v);
}

// --- Klassenliste ---
// Klassen immer von groß nach klein: erst Jahrgang, dann Name (12, 11, 10G3, 6G3, 5G3)
function klassenSortiert() {
  return [...daten.klassen].sort((a, b) => (Number(b.jahrgang) || 0) - (Number(a.jahrgang) || 0)
    || String(b.name).localeCompare(String(a.name), "de", { numeric: true }));
}
// Jede Klasse ist eine Kachel in ihrer Klassenfarbe; Antippen öffnet die Klasse
function renderKlassen(v) {
  // Je Fach eine Spalte: links Ethik, rechts Sport, jeweils von groß nach klein
  const spalte = ([id, f]) => `<section class="klspalte" aria-label="${f.name}"><h2>${f.name}</h2>${klassenSortiert().filter((k) => fachVon(k) === id).map((k) =>
    `<button class="klkachel ${klassenFarbKlasse(k)}" data-oeffnen="${esc(k.id)}"><span class="klkname">${esc(k.name)}</span></button>`).join("") || `<div class="hinweis">Noch keine Klasse</div>`}</section>`;
  v.innerHTML = `
    <div class="klkacheln">${Object.entries(FAECHER).map(spalte).join("")}
      <button class="klkachel neu" id="btnNeu"><span class="klkplus" aria-hidden="true">+</span><span class="klkinfo">Neue Klasse</span></button>
    </div>
    <div id="neuForm"></div>`;
  v.querySelectorAll("[data-oeffnen]").forEach((b) => (b.onclick = () => { aktKlasse = b.dataset.oeffnen; render(); scrollTo(0, 0); }));
  $("#btnNeu").onclick = () => { klassenFormular($("#neuForm")); $("#neuForm").scrollIntoView({ block: "start" }); };
}
function aktuellesSchuljahr() {
  const d = new Date(); const y = d.getMonth() >= 7 ? d.getFullYear() : d.getFullYear() - 1;
  return `${y}/${String(y + 1).slice(2)}`;
}
async function klassenFormular(el, klasse = null) {
  const k = klasse || { name: "", zweig: "sek", jahrgang: 5, schuljahr: aktuellesSchuljahr(), onenoteSection: null };
  el.innerHTML = `<div class="karte">
    <h3>${klasse ? "Klasse bearbeiten" : "Neue Klasse"}</h3>
    <label>Name</label><input id="fName" placeholder="z. B. 6b" value="${esc(k.name)}">
    <label for="fFach">Fach</label>
    <select id="fFach">${Object.entries(FAECHER).map(([id, f]) => `<option value="${id}" ${id === fachVon(k) ? "selected" : ""}>${f.name}</option>`).join("")}</select>
    <label>Zweig</label>
    <select id="fZweig"><option value="sek">Sekundarschulzweig</option><option value="gym">Gymnasialzweig</option></select>
    <label>Schuljahrgang</label>
    <select id="fJg">${[5, 6, 7, 8, 9, 10, 11, 12].map((j) => `<option ${j == k.jahrgang ? "selected" : ""}>${j}</option>`).join("")}</select>
    <label>Schuljahr</label><input id="fSj" value="${esc(k.schuljahr)}">
    <div id="fFarbBox">${farbwahlHtml(k)}</div>
    <label>OneNote-Abschnitt (Stundenentwürfe dieser Klasse)</label>
    <select id="fOn"><option value="">– später verknüpfen –</option></select>
    <div class="hinweis" id="fOnHinweis"></div>
    <div class="zeile" style="margin-top:16px">
      <button class="primary" id="fSpeichern">Speichern</button>
      <button id="fAbbrechen">Abbrechen</button>
      ${klasse ? `<button class="gefahr" id="fLoeschen">Klasse löschen</button>` : ""}
    </div></div>`;
  $("#fZweig", el).value = k.zweig;
  $("#fFach", el).onchange = (e) => ($("#fFarbBox", el).innerHTML = farbwahlHtml(k, e.target.value));
  const sel = $("#fOn", el);
  if (k.onenoteSection) sel.innerHTML += `<option value="${esc(k.onenoteSection.id)}" selected>${esc(k.onenoteSection.label)}</option>`;
  $("#fAbbrechen", el).onclick = () => (el.innerHTML = klasse ? "" : "", render());
  $("#fSpeichern", el).onclick = () => {
    const name = $("#fName", el).value.trim();
    if (!name) return toast("Bitte einen Namen eingeben.");
    const opt = sel.selectedOptions[0];
    const neu = {
      ...k, id: k.id || uid(), name, fach: $("#fFach", el).value, zweig: $("#fZweig", el).value, jahrgang: Number($("#fJg", el).value), farbe: $("[name=fFarbe]:checked", el)?.value || k.farbe,
      schuljahr: $("#fSj", el).value.trim(), onenoteSection: sel.value ? { id: sel.value, label: opt.textContent } : null
    };
    const i = daten.klassen.findIndex((x) => x.id === neu.id);
    if (i >= 0) daten.klassen[i] = neu; else daten.klassen.push(neu);
    speichern(); toast("Gespeichert"); render();
  };
  if (klasse) $("#fLoeschen", el).onclick = () => {
    if (!confirm(`Klasse ${klasse.name} mit allen Zuordnungen löschen? Deine OneNote-Seiten bleiben unverändert.`)) return;
    daten.klassen = daten.klassen.filter((x) => x.id !== klasse.id);
    Object.keys(daten.zuordnungen).forEach((s) => daten.zuordnungen[s].klasseId === klasse.id && delete daten.zuordnungen[s]);
    aktKlasse = null; speichern(); render();
  };
  if (!(await getToken())) { $("#fOnHinweis", el).textContent = "Melde dich mit Microsoft an, um einen OneNote-Abschnitt auszuwählen."; return; }
  $("#fOnHinweis", el).innerHTML = `<span class="spinner"></span> Lade OneNote-Abschnitte …`;
  try {
    const abs = await ladeAbschnitte();
    abs.forEach((a) => {
      if (k.onenoteSection?.id === a.id) return;
      const label = `${a.parentNotebook?.displayName || "?"} › ${a.displayName}`;
      sel.insertAdjacentHTML("beforeend", `<option value="${esc(a.id)}">${esc(label)}</option>`);
    });
    // Vorschlag: Abschnitt, dessen Name mit dem Klassennamen beginnt
    const name = $("#fName", el).value.trim().toLowerCase();
    if (!k.onenoteSection && name) { const t = abs.find((a) => a.displayName.toLowerCase().startsWith(name)); if (t) sel.value = t.id; }
    $("#fOnHinweis", el).textContent = `${abs.length} Abschnitte gefunden.`;
  } catch (e) { $("#fOnHinweis", el).textContent = "OneNote konnte nicht geladen werden: " + e.message; }
}

// --- Klassenansicht ---
function balken(wert, max, klasse = "g") {
  const p = max > 0 ? Math.round((wert / max) * 100) : 0;
  return `<div class="fortschritt"><div class="${klasse}" style="width:${p}%"></div></div>`;
}
async function renderKlasse(v, k) {
  if (!k) { aktKlasse = null; return render(); }
  const a = abdeckung(k);
  const jg9 = k.zweig === "sek" && Number(k.jahrgang) === 9;
  const maxBereich = Math.max(1, ...Object.values(a.bereiche));
  const maxZeit = Math.max(0.1, ...a.sps.map((s) => s.zeit));
  v.innerHTML = `
    <div class="zeile zwischen">
      <button class="klein" id="btnZurueck">← Klassen</button>
      <button class="klein" id="btnBearb">Bearbeiten</button>
    </div>
    <h2>${esc(k.name)} <span class="badge ${k.zweig}">${k.zweig === "sek" ? "Sek" : "Gym"}</span></h2>
    <div id="bearbForm"></div>
    <div class="karte">
      <h3 style="margin-top:0">Lehrplan-Abdeckung (Jg. ${esc(a.band)})</h3>
      <div class="fortschritt"><div class="g" style="width:${(a.b / a.n) * 100}%"></div><div class="y" style="width:${(a.a / a.n) * 100}%"></div></div>
      <div class="hinweis">Schwerpunkte: ${a.b} behandelt · ${a.a} angerissen · ${a.n - a.b - a.a} offen</div>
      <div class="kennzahlen">
        <div><b>${a.kHat}/${a.kGes}</b><span>Kompetenzen</span></div>
        <div><b>${a.wHat}/${a.wGes}</b><span>Wissensbestände</span></div>
        <div><b>${fmtStd(a.stundenGesamt)}</b><span>Std. erfasst</span></div>
      </div>
      <div style="margin-top:8px">${a.sps.map((s) => spDetails(s, jg9)).join("")}</div>
    </div>
    <div class="karte">
      <h3 style="margin-top:0">Kompetenzbereiche</h3>
      <div class="hinweis">In wie vielen bestätigten Stunden der Bereich trainiert wurde.</div>
      ${Object.entries(a.bereiche).map(([b, n]) => `<div class="balkenzeile"><span>${esc(b)}</span><b>${n}</b></div>${balken(n, maxBereich)}`).join("")}
    </div>
    <div class="karte">
      <h3 style="margin-top:0">Zeitanteil je Schwerpunkt</h3>
      <div class="hinweis">Unterrichtsstunden, anteilig nach Zuordnung.</div>
      ${a.sps.map((s) => `<div class="balkenzeile"><span>${esc(kurzTitel(s.titel))}</span><b>${fmtStd(s.zeit)} Std.</b></div>${balken(s.zeit, maxZeit, "b")}`).join("")}
    </div>
    <div class="karte">
      <div class="zeile zwischen"><h3 style="margin:0">Stundenentwürfe</h3>
        <div class="zeile"><button class="klein" id="btnText">Text einfügen</button>
        ${k.onenoteSection ? `<button class="klein" id="btnReload">↻</button>` : ""}</div></div>
      <div class="hinweis">${k.onenoteSection ? "OneNote: " + esc(k.onenoteSection.label) : "Kein OneNote-Abschnitt verknüpft."}</div>
      <div id="textForm"></div>
      <ul class="liste" id="seiten"><li class="leer"><span class="spinner"></span></li></ul>
    </div>`;
  $("#btnZurueck").onclick = () => { aktKlasse = null; render(); };
  $("#btnBearb").onclick = () => klassenFormular($("#bearbForm"), k);
  $("#btnText").onclick = () => textFormular(k);
  if ($("#btnReload")) $("#btnReload").onclick = () => { ansicht.seiten = null; renderKlasse(v, k); };
  await renderSeiten(k);
}
function kurzTitel(t) { return t.length > 60 ? t.slice(0, 57) + "…" : t; }
function spDetails(s, jg9) {
  const sp = s.sp;
  const kHat = Object.keys(s.kTreffer).length, wHat = Object.keys(s.wTreffer).length;
  const gruppen = {};
  sp.kompetenzen.forEach((k) => (gruppen[k.bereich] = gruppen[k.bereich] || []).push(k));
  const pflicht = (x) => (jg9 && x.jg9 ? ` <span class="badge">Pflicht Jg. 9</span>` : "");
  const haken = (n) => (n ? `<span class="haken">✓${n > 1 ? n : ""}</span>` : `<span class="haken nein">○</span>`);
  return `<details class="spd"><summary><span class="status ${s.status}"></span><span class="titel">${esc(s.titel)}</span>
      <span class="stunden">K ${kHat}/${sp.kompetenzen.length} · W ${wHat}/${sp.wissen.length} · ${fmtStd(s.zeit)} Std.</span></summary>
    <div class="spinhalt">
      ${sp.leitsatz ? `<div class="hinweis"><i>${esc(sp.leitsatz)}</i></div>` : ""}
      ${Object.entries(gruppen).map(([b, ks]) => `<div class="bereich">${esc(b)}</div>` +
        ks.map((k) => `<div class="punkt">${haken(s.kTreffer[k.id])}<span>${esc(k.text)}${pflicht(k)}</span></div>`).join("")).join("")}
      <div class="bereich">Grundlegende Wissensbestände</div>
      ${sp.wissen.map((w) => `<div class="punkt">${haken(s.wTreffer[w.id])}<span>${esc(w.text)}${pflicht(w)}</span></div>`).join("")}
      <div class="bereich">Stunden</div>
      <div class="hinweis">${s.stunden.length ? s.stunden.map((x) => `${esc(datum(x.datum))} ${esc(x.titel)}${x.status === "angerissen" ? " (am Rand)" : ""}`).join(" · ") : "noch keine"}</div>
    </div></details>`;
}
function textFormular(k) {
  const el = $("#textForm");
  el.innerHTML = `<div class="vorschlag">
    <label>Titel / Thema</label><input id="tTitel" placeholder="z. B. Was ist Glück?">
    <label>Datum</label><input id="tDatum" type="date" value="${new Date().toISOString().slice(0, 10)}">
    <label>Stundenentwurf (Text)</label><textarea id="tText" placeholder="Stundenverlauf, Ziele, Material …"></textarea>
    <div class="zeile" style="margin-top:8px"><button class="primary" id="tOk">Hinzufügen</button><button id="tAbbr">Abbrechen</button></div></div>`;
  $("#tAbbr").onclick = () => (el.innerHTML = "");
  $("#tOk").onclick = () => {
    const titel = $("#tTitel").value.trim(), text = $("#tText").value.trim();
    if (!titel || !text) return toast("Bitte Titel und Text eingeben.");
    const sid = "manuell-" + uid();
    daten.zuordnungen[sid] = { klasseId: k.id, titel, datum: new Date($("#tDatum").value).toISOString(), quelle: "manuell", text, schwerpunkte: [], bestaetigt: false };
    speichern(); el.innerHTML = ""; renderSeiten(k);
  };
}
async function renderSeiten(k) {
  const ul = $("#seiten"); if (!ul) return;
  let eintraege = [];
  // manuelle Einträge
  Object.entries(daten.zuordnungen).forEach(([sid, z]) => {
    if (z.klasseId === k.id && z.quelle === "manuell") eintraege.push({ id: sid, title: z.titel, createdDateTime: z.datum, manuell: true });
  });
  if (k.onenoteSection) {
    if (!(await getToken())) {
      ul.insertAdjacentHTML("beforebegin", `<div class="hinweis" id="hAnm">Zum Laden der OneNote-Seiten bitte oben mit Microsoft anmelden.</div>`);
    } else {
      try {
        if (!ansicht.seiten || ansicht.seitenKlasse !== k.id) { ansicht.seiten = await ladeSeiten(k.onenoteSection.id); ansicht.seitenKlasse = k.id; }
        eintraege = eintraege.concat(ansicht.seiten);
      } catch (e) { ul.insertAdjacentHTML("beforebegin", `<div class="hinweis">OneNote-Fehler: ${esc(e.message)}</div>`); }
    }
  }
  eintraege.sort((a, b) => (a.createdDateTime || "").localeCompare(b.createdDateTime || ""));
  if (!eintraege.length) { ul.innerHTML = `<li class="leer">Noch keine Stundenentwürfe.</li>`; return; }
  const lp = LEHRPLAENE[k.zweig];
  const spTitel = (id) => lp.index[id]?.obj.titel || id;
  ul.innerHTML = eintraege.map((s) => {
    const z = daten.zuordnungen[s.id];
    let info = `<span class="badge offen">nicht zugeordnet</span>`;
    if (z?.bestaetigt) info = (z.schwerpunkte || []).length
      ? z.schwerpunkte.map((x) => `<div class="hinweis"><span class="status ${x.status}"></span>${esc(kurzTitel(spTitel(x.id)))}${x.anteil != null ? ` · ${x.anteil} %` : ""}</div>`).join("") +
        `<div class="hinweis">${(z.kompetenzen || []).length} Kompetenzen · ${(z.wissen || []).length} Wissensbestände · ${fmtStd(Number(z.dauer) || 1)} Std.</div>`
      : `<span class="badge">ohne Lehrplanbezug</span>`;
    else if (z?.vorschlag) info = `<span class="badge offen">Vorschlag wartet auf Bestätigung</span>`;
    return `<li data-sid="${esc(s.id)}">
      <div class="zeile zwischen"><div><strong>${esc(s.title || "(ohne Titel)")}</strong>
        <span class="hinweis">${esc(datum(s.createdDateTime))}${s.manuell ? " · eingefügt" : ""}</span></div>
        <div class="zeile">${z?.bestaetigt ? `<button class="klein" data-bearb="${esc(s.id)}">Bearbeiten</button>` : ""}
        <button class="klein" data-ki="${esc(s.id)}">${z?.bestaetigt ? "Neu prüfen" : "KI-Zuordnung"}</button></div></div>
      <div class="info">${info}</div>
      <div class="vs"></div>
    </li>`;
  }).join("");
  ul.querySelectorAll("[data-ki]").forEach((b) => (b.onclick = () => {
    const s = eintraege.find((x) => x.id === b.dataset.ki);
    zuordnen(k, s, b.closest("li"));
  }));
  ul.querySelectorAll("[data-bearb]").forEach((b) => (b.onclick = () => {
    const s = eintraege.find((x) => x.id === b.dataset.bearb);
    const z = daten.zuordnungen[s.id];
    z.vorschlag = { thema: z.thema, schwerpunkte: z.schwerpunkte || [], kompetenzen: z.kompetenzen || [], wissen: z.wissen || [], kompetenzbereiche: z.kompetenzbereiche || [], dauer: z.dauer, manuell: true };
    zeigeVorschlag(k, s, b.closest("li"));
  }));
  // offene Vorschläge anzeigen
  eintraege.forEach((s) => { const z = daten.zuordnungen[s.id]; if (z?.vorschlag && !z.bestaetigt) zeigeVorschlag(k, s, ul.querySelector(`li[data-sid="${CSS.escape(s.id)}"]`)); });
}
async function zuordnen(k, s, li) {
  const btn = $("[data-ki]", li); btn.disabled = true; btn.innerHTML = `<span class="spinner"></span> prüfe …`;
  try {
    const text = s.manuell ? daten.zuordnungen[s.id].text : await seitenText(s.id);
    if (!text || text.length < 20) throw new Error("Die Seite enthält kaum Text.");
    const v = await kiZuordnen(k, s.title, text);
    const alt = daten.zuordnungen[s.id] || {};
    v.dauer = alt.dauer || 1;
    daten.zuordnungen[s.id] = { ...alt, klasseId: k.id, titel: s.title, datum: s.createdDateTime, quelle: s.manuell ? "manuell" : "onenote", vorschlag: v };
    speichern();
    zeigeVorschlag(k, s, li);
  } catch (e) { toast("Fehler: " + e.message, 6000); }
  btn.disabled = false; btn.textContent = "KI-Zuordnung";
}
function zeigeVorschlag(k, s, li) {
  if (!li) return;
  const z = daten.zuordnungen[s.id]; const v = z.vorschlag;
  const lp = LEHRPLAENE[k.zweig]; const band = lp.bandFuer(Number(k.jahrgang));
  const sps = lp.baender[band];
  const gewaehlt = Object.fromEntries((v.schwerpunkte || []).map((x) => [x.id, x]));
  const kSet = new Set(v.kompetenzen || []), wSet = new Set(v.wissen || []);
  const dauer = Number(v.dauer) || 1;
  $(".vs", li).innerHTML = `<div class="vorschlag">
    <div><strong>${v.manuell ? "Zuordnung bearbeiten" : "KI-Vorschlag"}:</strong> ${esc(v.thema || "")}</div>
    ${v.hinweis ? `<div class="hinweis">${esc(v.hinweis)}</div>` : ""}
    <div class="zeile" style="margin-top:8px"><span class="hinweis">Dauer:</span>
      <select data-dauer style="width:auto;padding:4px">${[1, 2, 3].map((d) => `<option value="${d}" ${d === dauer ? "selected" : ""}>${d === 1 ? "1 Stunde" : d + " Stunden"}</option>`).join("")}</select></div>
    <div style="margin-top:8px">${sps.map((sp) => {
      const g = gewaehlt[sp.id];
      const nK = sp.kompetenzen.filter((x) => kSet.has(x.id)).length, nW = sp.wissen.filter((x) => wSet.has(x.id)).length;
      return `<div class="spv" data-spblock="${sp.id}">
        <div class="zeile">
          <select data-sp="${sp.id}" style="width:auto;padding:4px">
            <option value="">–</option>
            <option value="behandelt" ${g?.status === "behandelt" ? "selected" : ""}>behandelt</option>
            <option value="angerissen" ${g?.status === "angerissen" ? "selected" : ""}>angerissen</option></select>
          <input data-anteil="${sp.id}" type="number" min="0" max="100" step="5" value="${g ? g.anteil : 0}" style="width:70px;padding:4px"> %
        </div>
        <div class="titel" style="margin-top:4px">${esc(sp.titel)}</div>
        ${g?.begruendung ? `<div class="stunden">${esc(g.begruendung)}</div>` : ""}
        <details ${g ? "open" : ""}><summary class="hinweis">Kompetenzen (${nK}/${sp.kompetenzen.length}) · Wissen (${nW}/${sp.wissen.length})</summary>
          ${sp.kompetenzen.map((x) => `<label class="chk"><input type="checkbox" data-k="${x.id}" ${kSet.has(x.id) ? "checked" : ""}><span><span class="mini">${esc(x.bereich)}</span> ${esc(x.text)}</span></label>`).join("")}
          <div class="bereich">Wissensbestände</div>
          ${sp.wissen.map((x) => `<label class="chk"><input type="checkbox" data-w="${x.id}" ${wSet.has(x.id) ? "checked" : ""}><span>${esc(x.text)}</span></label>`).join("")}
        </details>
      </div>`;
    }).join("")}</div>
    <div class="zeile" style="margin-top:8px"><button class="primary klein" data-ok>Bestätigen</button><button class="klein" data-verwerfen>Verwerfen</button></div>
  </div>`;
  $("[data-ok]", li).onclick = () => {
    const kIds = [...li.querySelectorAll("[data-k]:checked")].map((x) => x.dataset.k);
    const wIds = [...li.querySelectorAll("[data-w]:checked")].map((x) => x.dataset.w);
    let liste = [...li.querySelectorAll("[data-sp]")].map((x) => ({ id: x.dataset.sp, status: x.value, anteil: Number(li.querySelector(`[data-anteil="${x.dataset.sp}"]`).value) || 0 }));
    // angehakte Kompetenzen/Wissen machen den Schwerpunkt mindestens "angerissen"
    [...kIds, ...wIds].forEach((id) => { const sp = lp.index[id]?.sp; const e = liste.find((x) => x.id === sp?.id); if (e && !e.status) e.status = "angerissen"; });
    liste = normalisiereAnteile(liste.filter((x) => x.status));
    z.schwerpunkte = liste; z.kompetenzen = kIds; z.wissen = wIds;
    z.kompetenzbereiche = [...new Set(kIds.map((id) => lp.index[id]?.obj.bereich).filter(Boolean))];
    if (!z.kompetenzbereiche.length) z.kompetenzbereiche = v.kompetenzbereiche || [];
    z.dauer = Number($("[data-dauer]", li).value) || 1;
    z.thema = v.thema; z.bestaetigt = true; delete z.vorschlag;
    speichern(); toast("Zuordnung gespeichert"); render();
  };
  $("[data-verwerfen]", li).onclick = () => { delete z.vorschlag; speichern(); $(".vs", li).innerHTML = ""; };
}

// --- Lehrplan ---
function renderLehrplan(v) {
  const zweig = ansicht.lpZweig || "sek";
  const lp = LEHRPLAENE[zweig];
  v.innerHTML = `
    <h2>Lehrplan Ethik</h2>
    <div class="zeile"><button class="${zweig === "sek" ? "primary" : ""}" data-z="sek">Sekundarschule</button>
    <button class="${zweig === "gym" ? "primary" : ""}" data-z="gym">Gymnasium</button></div>
    <p class="hinweis">${esc(lp.name)}, Stand ${esc(lp.stand)}. Quelle: ${esc(lp.quelle)}.</p>
    <div class="karte"><strong>Kompetenzbereiche</strong><div class="hinweis">${lp.kompetenzbereiche.map(esc).join(" · ")}</div></div>
    ${Object.entries(lp.baender).map(([band, sps]) => `<div class="karte"><h3 style="margin-top:0">Schuljahrgang ${esc(band)}</h3>
      ${sps.map((sp) => `<details class="spd"><summary><span class="titel">${esc(sp.titel)}</span>
          <span class="stunden">${sp.kompetenzen.length} Kompetenzen · ${sp.wissen.length} Wissensbestände</span></summary>
        <div class="spinhalt">
          ${sp.leitsatz ? `<div class="hinweis"><i>${esc(sp.leitsatz)}</i></div>` : ""}
          ${sp.kompetenzen.map((k) => `<div class="punkt"><span class="mini">${esc(k.bereich)}</span><span>${esc(k.text)}${k.jg9 ? ' <span class="badge">Pflicht Jg. 9</span>' : ""}</span></div>`).join("")}
          <div class="bereich">Grundlegende Wissensbestände</div>
          ${sp.wissen.map((w) => `<div class="punkt"><span>• ${esc(w.text)}${w.jg9 ? ' <span class="badge">Pflicht Jg. 9</span>' : ""}</span></div>`).join("")}
        </div></details>`).join("")}</div>`).join("")}`;
  v.querySelectorAll("[data-z]").forEach((b) => (b.onclick = () => { ansicht.lpZweig = b.dataset.z; render(); }));
}
// --- Einstellungen ---
function renderEinstellungen(v) {
  v.innerHTML = `
    <h2>Einstellungen</h2>
    <div class="karte">
      <h3 style="margin-top:0">Microsoft (OneNote &amp; OneDrive)</h3>
      <label>Anwendungs-ID (Client-ID) aus der App-Registrierung</label>
      <input id="sClient" value="${esc(settings.clientId)}" placeholder="z. B. 1a2b3c4d-…">
      <label>Kontotyp</label>
      <select id="sTenant"><option value="consumers">Privates Microsoft-Konto</option><option value="common">Privat oder Schule/Arbeit</option></select>
      <div class="hinweis" style="margin-top:8px">Umleitungs-URI für die Registrierung (Typ „Single-Page-Anwendung“):<br><code>${esc(redirectUri())}</code></div>
    </div>
    <div class="karte">
      <h3 style="margin-top:0">KI (Claude)</h3>
      <label>API-Schlüssel</label>
      <input id="sKey" type="password" value="${esc(settings.apiKey)}" placeholder="sk-ant-…" autocomplete="off">
      <label>Modell</label><input id="sModel" value="${esc(settings.model)}">
      <div class="hinweis" style="margin-top:8px">Schlüssel und Einstellungen bleiben nur auf diesem Gerät. Stundenentwürfe werden zur Zuordnung an die KI geschickt – bitte keine Schülernamen in die Entwürfe schreiben.</div>
    </div>
    <div class="zeile"><button class="primary" id="sSave">Speichern</button></div>
    <div class="karte" style="margin-top:16px">
      <h3 style="margin-top:0">Daten</h3>
      <div class="hinweis">Deine Klassen und Zuordnungen liegen in deinem OneDrive (Ordner „Apps“) und als Kopie auf diesem Gerät.</div>
      <div class="zeile" style="margin-top:8px"><button class="klein" id="sExport">Sicherung herunterladen</button>
      <label class="btn klein" style="margin:0;color:inherit">Sicherung einlesen<input type="file" id="sImport" accept=".json" hidden></label></div>
      <div class="hinweis" style="margin-top:8px">Version ${APP_VERSION}</div>
    </div>`;
  $("#sTenant").value = settings.tenant;
  $("#sSave").onclick = () => {
    settings.clientId = $("#sClient").value.trim(); settings.tenant = $("#sTenant").value;
    settings.apiKey = $("#sKey").value.trim(); settings.model = $("#sModel").value.trim() || "claude-sonnet-5-5";
    saveSettings(); toast("Einstellungen gespeichert");
  };
  $("#sExport").onclick = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(daten, null, 2)], { type: "application/json" }));
    a.download = `lehrerapp-sicherung-${new Date().toISOString().slice(0, 10)}.json`; a.click();
  };
  $("#sImport").onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    try { const d = JSON.parse(await f.text()); if (!Array.isArray(d.klassen)) throw 0;
      if (!confirm("Aktuelle Daten durch die Sicherung ersetzen?")) return;
      daten = d; speichern(); toast("Sicherung eingelesen");
    } catch { toast("Die Datei ist keine gültige Sicherung."); }
  };
}

// ---------- Start ----------
document.querySelectorAll("#tabs button").forEach((b) => (b.onclick = () => zeigeTab(b.dataset.tab)));
if ("serviceWorker" in navigator && location.protocol !== "file:") navigator.serviceWorker.register("sw.js").catch(() => {});
(async () => {
  // Erst zeichnen, wenn alle Programmteile geladen sind; sonst fehlen Seitenleiste und neuere Bereiche
  if (document.readyState === "loading") await new Promise((ok) => document.addEventListener("DOMContentLoaded", ok, { once: true }));
  await redirectVerarbeiten();
  try { await ladeLehrplaene(); }
  catch (e) { $("#view").innerHTML = `<div class="karte leer">${esc(e.message)}</div>`; return; }
  render();
  if (await getToken()) { await ausOneDriveLaden(); render(); }
})();
