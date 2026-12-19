// LehrerApp v0.1 – Klassen, OneNote-Anbindung, KI-Zuordnung zum Lehrplan
"use strict";

const APP_VERSION = "0.1.0";
const DATEI_ONEDRIVE = "lehrerapp-daten.json";
const SCOPES = "openid profile offline_access User.Read Notes.ReadWrite Files.ReadWrite.AppFolder";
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
async function kiZuordnen(klasse, titel, text) {
  if (!settings.apiKey) throw new Error("Kein KI-Schlüssel eingetragen (Einstellungen).");
  const lp = LEHRPLAENE[klasse.zweig];
  const band = lp.bandFuer(Number(klasse.jahrgang));
  const sps = lp.baender[band];
  const system =
    "Du bist ein erfahrener Fachdidaktiker für Ethikunterricht in Sachsen-Anhalt. " +
    "Du ordnest Stundenentwürfe den Kompetenzschwerpunkten des Fachlehrplans zu. " +
    "Antworte ausschließlich mit gültigem JSON, ohne weiteren Text.";
  const user =
    `Lehrplan: ${lp.name} (Stand ${lp.stand}), Schuljahrgang(e) ${band}, Klasse ${klasse.name}.\n\n` +
    `Kompetenzschwerpunkte:\n${sps.map((s) => `- ${s.id}: ${s.titel} (${s.fokus})`).join("\n")}\n\n` +
    `Kompetenzbereiche:\n${lp.kompetenzbereiche.map((k) => "- " + k).join("\n")}\n\n` +
    `Stundenentwurf "${titel}":\n"""\n${text.slice(0, 15000)}\n"""\n\n` +
    `Gib zurück:\n{"thema": "kurzes Stundenthema", "schwerpunkte": [{"id": "<id aus der Liste>", "status": "behandelt" | "angerissen", "begruendung": "ein Satz"}], ` +
    `"kompetenzbereiche": ["<Name aus der Liste>"], "hinweis": "optional: Auffälligkeit, z. B. Thema passt zu keinem Schwerpunkt"}\n` +
    `Nimm nur Schwerpunkte auf, die die Stunde tatsächlich bearbeitet. "behandelt" = zentraler Gegenstand, "angerissen" = nur am Rand.`;
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json", "x-api-key": settings.apiKey,
      "anthropic-version": "2023-06-01", "anthropic-dangerous-direct-browser-access": "true"
    },
    body: JSON.stringify({ model: settings.model, max_tokens: 1500, system, messages: [{ role: "user", content: user }] })
  });
  const j = await res.json();
  if (!res.ok) throw new Error(j.error?.message || "KI-Anfrage fehlgeschlagen");
  const txt = (j.content || []).filter((c) => c.type === "text").map((c) => c.text).join("");
  const json = JSON.parse(txt.slice(txt.indexOf("{"), txt.lastIndexOf("}") + 1));
  const gueltig = new Set(sps.map((s) => s.id));
  json.schwerpunkte = (json.schwerpunkte || []).filter((s) => gueltig.has(s.id));
  return json;
}

// ---------- Auswertung ----------
function abdeckung(klasse) {
  const lp = LEHRPLAENE[klasse.zweig];
  const band = lp.bandFuer(Number(klasse.jahrgang));
  const sps = lp.baender[band].map((s) => ({ ...s, status: "offen", stunden: [] }));
  const map = Object.fromEntries(sps.map((s) => [s.id, s]));
  Object.entries(daten.zuordnungen).forEach(([sid, z]) => {
    if (z.klasseId !== klasse.id || !z.bestaetigt) return;
    (z.schwerpunkte || []).forEach((s) => {
      const t = map[s.id]; if (!t) return;
      t.stunden.push({ sid, titel: z.titel, datum: z.datum, status: s.status });
      if (s.status === "behandelt") t.status = "behandelt";
      else if (t.status === "offen") t.status = "angerissen";
    });
  });
  const n = sps.length;
  const b = sps.filter((s) => s.status === "behandelt").length;
  const a = sps.filter((s) => s.status === "angerissen").length;
  return { lp, band, sps, n, b, a };
}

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
function renderKlassen(v) {
  const karten = daten.klassen.map((k) => {
    const a = abdeckung(k);
    return `<div class="karte">
      <div class="zeile zwischen">
        <div><strong>${esc(k.name)}</strong> <span class="badge ${k.zweig}">${k.zweig === "sek" ? "Sek" : "Gym"}</span>
        <span class="hinweis">Jg. ${esc(k.jahrgang)} · ${esc(k.schuljahr || "")}</span></div>
        <button class="klein" data-oeffnen="${k.id}">Öffnen</button>
      </div>
      <div class="fortschritt"><div class="g" style="width:${(a.b / a.n) * 100}%"></div><div class="y" style="width:${(a.a / a.n) * 100}%"></div></div>
      <div class="hinweis">${a.b} von ${a.n} Kompetenzschwerpunkten behandelt${a.a ? `, ${a.a} angerissen` : ""} (Lehrplan ${a.band})</div>
    </div>`;
  }).join("");
  v.innerHTML = `
    <div class="zeile zwischen"><h2>Meine Klassen</h2><button class="primary" id="btnNeu">+ Klasse</button></div>
    ${karten || `<div class="karte leer">Noch keine Klassen. Lege deine erste Klasse an.</div>`}
    <div id="neuForm"></div>`;
  v.querySelectorAll("[data-oeffnen]").forEach((b) => (b.onclick = () => { aktKlasse = b.dataset.oeffnen; render(); }));
  $("#btnNeu").onclick = () => klassenFormular($("#neuForm"));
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
    <label>Zweig</label>
    <select id="fZweig"><option value="sek">Sekundarschulzweig</option><option value="gym">Gymnasialzweig</option></select>
    <label>Schuljahrgang</label>
    <select id="fJg">${[5, 6, 7, 8, 9, 10, 11, 12].map((j) => `<option ${j == k.jahrgang ? "selected" : ""}>${j}</option>`).join("")}</select>
    <label>Schuljahr</label><input id="fSj" value="${esc(k.schuljahr)}">
    <label>OneNote-Abschnitt (Stundenentwürfe dieser Klasse)</label>
    <select id="fOn"><option value="">– später verknüpfen –</option></select>
    <div class="hinweis" id="fOnHinweis"></div>
    <div class="zeile" style="margin-top:14px">
      <button class="primary" id="fSpeichern">Speichern</button>
      <button id="fAbbrechen">Abbrechen</button>
      ${klasse ? `<button class="gefahr" id="fLoeschen">Klasse löschen</button>` : ""}
    </div></div>`;
  $("#fZweig", el).value = k.zweig;
  const sel = $("#fOn", el);
  if (k.onenoteSection) sel.innerHTML += `<option value="${esc(k.onenoteSection.id)}" selected>${esc(k.onenoteSection.label)}</option>`;
  $("#fAbbrechen", el).onclick = () => (el.innerHTML = klasse ? "" : "", render());
  $("#fSpeichern", el).onclick = () => {
    const name = $("#fName", el).value.trim();
    if (!name) return toast("Bitte einen Namen eingeben.");
    const opt = sel.selectedOptions[0];
    const neu = {
      ...k, id: k.id || uid(), name, zweig: $("#fZweig", el).value, jahrgang: Number($("#fJg", el).value),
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
async function renderKlasse(v, k) {
  if (!k) { aktKlasse = null; return render(); }
  const a = abdeckung(k);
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
      <div class="hinweis">${a.b} behandelt · ${a.a} angerissen · ${a.n - a.b - a.a} offen</div>
      <div style="margin-top:8px">${a.sps.map((s) => `
        <div class="sp"><span class="status ${s.status}"></span><div>
          <div class="titel">${esc(s.titel)}</div>
          <div class="stunden">${s.stunden.length ? s.stunden.map((x) => `${esc(datum(x.datum))} ${esc(x.titel)}${x.status === "angerissen" ? " (am Rand)" : ""}`).join(" · ") : esc(s.fokus)}</div>
        </div></div>`).join("")}</div>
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
function textFormular(k) {
  const el = $("#textForm");
  el.innerHTML = `<div class="vorschlag">
    <label>Titel / Thema</label><input id="tTitel" placeholder="z. B. Was ist Glück?">
    <label>Datum</label><input id="tDatum" type="date" value="${new Date().toISOString().slice(0, 10)}">
    <label>Stundenentwurf (Text)</label><textarea id="tText" placeholder="Stundenverlauf, Ziele, Material …"></textarea>
    <div class="zeile" style="margin-top:10px"><button class="primary" id="tOk">Hinzufügen</button><button id="tAbbr">Abbrechen</button></div></div>`;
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
  const alleSp = Object.values(lp.baender).flat();
  const spTitel = (id) => alleSp.find((s) => s.id === id)?.titel || id;
  ul.innerHTML = eintraege.map((s) => {
    const z = daten.zuordnungen[s.id];
    let info = `<span class="badge">nicht zugeordnet</span>`;
    if (z?.bestaetigt) info = z.schwerpunkte.length
      ? z.schwerpunkte.map((x) => `<div class="hinweis"><span class="status ${x.status}"></span>${esc(spTitel(x.id))}</div>`).join("")
      : `<span class="badge">ohne Lehrplanbezug</span>`;
    else if (z?.vorschlag) info = `<span class="badge">Vorschlag wartet auf Bestätigung</span>`;
    return `<li data-sid="${esc(s.id)}">
      <div class="zeile zwischen"><div><strong>${esc(s.title || "(ohne Titel)")}</strong>
        <span class="hinweis">${esc(datum(s.createdDateTime))}${s.manuell ? " · eingefügt" : ""}</span></div>
        <button class="klein" data-ki="${esc(s.id)}">${z?.bestaetigt ? "Neu prüfen" : "KI-Zuordnung"}</button></div>
      <div class="info">${info}</div>
      <div class="vs"></div>
    </li>`;
  }).join("");
  ul.querySelectorAll("[data-ki]").forEach((b) => (b.onclick = () => {
    const s = eintraege.find((x) => x.id === b.dataset.ki);
    zuordnen(k, s, b.closest("li"));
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
    daten.zuordnungen[s.id] = { ...alt, klasseId: k.id, titel: s.title, datum: s.createdDateTime, quelle: s.manuell ? "manuell" : "onenote", vorschlag: v, bestaetigt: false, schwerpunkte: alt.schwerpunkte || [] };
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
  $(".vs", li).innerHTML = `<div class="vorschlag">
    <div><strong>KI-Vorschlag:</strong> ${esc(v.thema || "")}</div>
    ${v.hinweis ? `<div class="hinweis">${esc(v.hinweis)}</div>` : ""}
    ${(v.kompetenzbereiche || []).length ? `<div class="hinweis">Kompetenzbereiche: ${esc(v.kompetenzbereiche.join(", "))}</div>` : ""}
    <div style="margin-top:6px">${sps.map((sp) => {
      const g = gewaehlt[sp.id];
      return `<div class="sp"><select data-sp="${sp.id}" style="width:auto;padding:4px">
          <option value="">–</option>
          <option value="behandelt" ${g?.status === "behandelt" ? "selected" : ""}>behandelt</option>
          <option value="angerissen" ${g?.status === "angerissen" ? "selected" : ""}>angerissen</option></select>
        <div><div class="titel">${esc(sp.titel)}</div>${g ? `<div class="stunden">${esc(g.begruendung || "")}</div>` : ""}</div></div>`;
    }).join("")}</div>
    <div class="zeile" style="margin-top:8px"><button class="primary klein" data-ok>Bestätigen</button><button class="klein" data-verwerfen>Verwerfen</button></div>
  </div>`;
  $("[data-ok]", li).onclick = () => {
    z.schwerpunkte = [...li.querySelectorAll("[data-sp]")].filter((x) => x.value).map((x) => ({ id: x.dataset.sp, status: x.value }));
    z.kompetenzbereiche = v.kompetenzbereiche || [];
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
    <p class="hinweis">${esc(lp.name)}, Stand ${esc(lp.stand)}. Quelle: ${esc(lp.quelle)}. Die Kurzbeschreibungen sind Zusammenfassungen, nicht der Lehrplantext.</p>
    <div class="karte"><strong>Kompetenzbereiche</strong><div class="hinweis">${lp.kompetenzbereiche.map(esc).join(" · ")}</div></div>
    ${Object.entries(lp.baender).map(([band, sps]) => `<div class="karte"><h3 style="margin-top:0">Schuljahrgang ${esc(band)}</h3>
      ${sps.map((s) => `<div class="sp"><div><div class="titel">${esc(s.titel)}</div><div class="stunden">${esc(s.fokus)}</div></div></div>`).join("")}</div>`).join("")}`;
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
  await redirectVerarbeiten();
  render();
  if (await getToken()) { await ausOneDriveLaden(); render(); }
})();
