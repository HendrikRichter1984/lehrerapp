// LehrerApp v1.9 – Ideenspeicher: kurze Texte, Screenshots, Handyfotos und Sprachnotizen
// daten.ideen = [{ id, text, bilder: [{ id, b, h }], toene: [{ id, s }], angelegt }]   (s = Dauer in Sekunden)
// Bilder und Aufnahmen selbst liegen nicht in daten (zu groß), sondern auf dem Gerät (IndexedDB) und im App-Ordner des eigenen OneDrive.
"use strict";

SYMBOL.ideen = '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.6 10.8c.7.6 1.1 1.3 1.1 2.2h5c0-.9.4-1.6 1.1-2.2A6 6 0 0 0 12 3z"/>';
SYMBOL.kamera = '<path d="M4 8h3.5L9 5.5h6L16.500 8H20v11H4z"/><circle cx="12" cy="13" r="3.500"/>';
SYMBOL.bild = '<rect x="4" y="5" width="16" height="14" rx="2"/><circle cx="9" cy="10" r="1.500"/><path d="M4.500 17l5-4 3.500 3 2.500-2 4 3.500"/>';
SYMBOL.mikrofon = '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.500 11.500a6.500 6.500 0 0 0 13 0M12 18v3M9 21h6"/>';
SYMBOL.abspielen = '<path d="M8 5.500v13l10.500-6.500z"/>';
SYMBOL.pause = '<path d="M9 6v12M15 6v12"/>';
TITEL.ideen = "Ideenspeicher";

const ideen = () => (daten.ideen = daten.ideen || []);
const IDEE_KANTE = 2000;                       // längste Bildkante in Pixeln, Text auf Screenshots bleibt lesbar
const IDEE_WEG = "lehrerapp.ideenbilderWeg";   // noch in OneDrive zu löschende Bilder
const IDEE_NEU = { text: "", bilder: [], toene: [] };   // begonnene Idee, übersteht das Neuzeichnen
const IDEE_HANDY = matchMedia("(pointer: coarse)");

// ---------- Bilder auf dem Gerät ----------
let _bilderDb = null;
function bilderDb() {
  return (_bilderDb = _bilderDb || new Promise((ok, fehler) => {
    const r = indexedDB.open("lehrerapp-bilder", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("bilder", { keyPath: "id" });
    r.onsuccess = () => ok(r.result);
    r.onerror = () => { _bilderDb = null; fehler(r.error); };
  }));
}
async function bilderAktion(art, tun) {
  const db = await bilderDb();
  return new Promise((ok, fehler) => {
    const t = db.transaction("bilder", art), r = tun(t.objectStore("bilder"));
    t.oncomplete = () => ok(r.result);
    t.onerror = t.onabort = () => fehler(t.error);
  });
}
const bildLesen = (id) => bilderAktion("readonly", (s) => s.get(id));
const bildMerken = (eintrag) => bilderAktion("readwrite", (s) => s.put(eintrag));
const bildVergessen = (id) => bilderAktion("readwrite", (s) => s.delete(id));
// Aufnahmen tragen ihre Endung schon in der Kennung (z. B. abc.webm), Bilder sind immer JPEG
const bildPfad = (id) => `/me/drive/special/approot:/ideen/${encodeURIComponent(id.includes(".") ? id : id + ".jpg")}:`;

async function bildVerkleinern(datei) {
  const q = await createImageBitmap(datei, { imageOrientation: "from-image" });
  const f = Math.min(1, IDEE_KANTE / Math.max(q.width, q.height));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(q.width * f)); c.height = Math.max(1, Math.round(q.height * f));
  const x = c.getContext("2d");
  x.fillStyle = "white"; x.fillRect(0, 0, c.width, c.height); x.drawImage(q, 0, 0, c.width, c.height); q.close();
  const blob = await new Promise((ok) => c.toBlob(ok, "image/jpeg", 0.85));
  if (!blob) throw new Error("Bild konnte nicht umgewandelt werden");
  return { id: uid(), b: c.width, h: c.height, blob };
}
// Adresse zum Anzeigen: erst vom Gerät, sonst aus OneDrive (z. B. am PC für ein Handyfoto)
const _bildUrls = new Map(), _bildLaeuft = new Map();
function bildUrl(id) {
  if (_bildUrls.has(id)) return Promise.resolve(_bildUrls.get(id));
  if (!_bildLaeuft.has(id)) _bildLaeuft.set(id, (async () => {
    try {
      let blob = (await bildLesen(id).catch(() => null))?.blob;
      if (!blob) {
        blob = await (await graph(bildPfad(id) + "/content", {}, "raw")).blob();
        await bildMerken({ id, blob, oben: true }).catch(() => {});
      }
      _bildUrls.set(id, URL.createObjectURL(blob));
      return _bildUrls.get(id);
    } catch (e) { console.warn(e); return null; }
    finally { _bildLaeuft.delete(id); }
  })());
  return _bildLaeuft.get(id);
}

// ---------- Abgleich mit OneDrive ----------
let _ideenAbgleich = null, _ideenNochmal = false;
function ideenAbgleichen() {
  if (_ideenAbgleich) { _ideenNochmal = true; return _ideenAbgleich; }
  return (_ideenAbgleich = (async () => {
    try {
      do {
        _ideenNochmal = false;
        if (!(await getToken())) return;
        for (const e of await bilderAktion("readonly", (s) => s.getAll())) {
          if (e.oben) continue;
          await graph(bildPfad(e.id) + "/content", { method: "PUT", headers: { "Content-Type": (e.blob.type || "image/jpeg").split(";")[0] }, body: e.blob }, "raw");
          if (await bildLesen(e.id)) await bildMerken({ ...e, oben: true });   // inzwischen gelöschte nicht wiederbeleben
        }
        for (const id of lsGet(IDEE_WEG, [])) {
          try { await graph(bildPfad(id).slice(0, -1), { method: "DELETE" }, "raw"); } catch (e) { if (e.status !== 404) throw e; }
          lsSet(IDEE_WEG, lsGet(IDEE_WEG, []).filter((x) => x !== id));
        }
      } while (_ideenNochmal);
    } catch (e) { console.warn(e); }   // offen Gebliebenes kommt beim nächsten Mal dran
    finally { _ideenAbgleich = null; }
  })());
}
addEventListener("online", ideenAbgleichen);
document.addEventListener("visibilitychange", () => { if (!document.hidden) ideenAbgleichen(); });
setTimeout(ideenAbgleichen, 4000);

// ---------- Anlegen, ändern, löschen ----------
let _ideeBildArbeit = Promise.resolve(), _ideeSpeichert = false;
async function ideeAnlegen() {
  if (_ideeSpeichert) return null;
  _ideeSpeichert = true;
  // Ein gerade eingefügtes Bild erst fertig werden lassen
  try { await _ideeBildArbeit; return await ideeAblegen(); } finally { _ideeSpeichert = false; }
}
async function ideeAblegen() {
  const text = IDEE_NEU.text.trim(), { bilder, toene } = IDEE_NEU, neu = [...bilder, ...toene];
  if (!text && !neu.length) { toast("Bitte einen Text eingeben oder ein Bild einfügen."); return null; }
  try { for (const b of neu) await bildMerken({ id: b.id, blob: b.blob, oben: false }); }
  catch (e) { console.warn(e); toast("Bild oder Aufnahme konnte nicht gespeichert werden. Ist der Speicher voll?", 6000); return null; }
  const idee = { id: uid(), text, bilder: bilder.map(({ id, b, h }) => ({ id, b, h })), ...(toene.length ? { toene: toene.map(({ id, s }) => ({ id, s })) } : {}), angelegt: new Date().toISOString() };
  ideen().unshift(idee);
  IDEE_NEU.text = ""; IDEE_NEU.bilder = []; IDEE_NEU.toene = [];
  speichern();
  if (neu.length) { navigator.storage?.persist?.().catch(() => {}); ideenAbgleichen(); }
  return idee;
}
function ideeLoeschen(id) {
  const i = ideen().find((x) => x.id === id); if (!i) return;
  daten.ideen = ideen().filter((x) => x !== i);
  const anhang = [...(i.bilder || []), ...(i.toene || [])];
  if (i.toene?.some((t) => t.id === IDEE_TON.id)) tonHalt();
  anhang.forEach((b) => { bildVergessen(b.id).catch(() => {}); URL.revokeObjectURL(_bildUrls.get(b.id)); _bildUrls.delete(b.id); });
  if (anhang.length) lsSet(IDEE_WEG, [...lsGet(IDEE_WEG, []), ...anhang.map((b) => b.id)]);
  speichern(); ideenAbgleichen();
}
// Bilder zur begonnenen Idee nehmen
function ideeBilderDazu(dateien) {
  const liste = [...dateien], arbeit = _ideeBildArbeit.then(() => ideeBilderAufnehmen(liste));
  _ideeBildArbeit = arbeit.catch(() => {});
  return arbeit;
}
async function ideeBilderAufnehmen(dateien) {
  const bilder = [...dateien].filter((f) => f.type.startsWith("image/"));
  if (!bilder.length) { toast("Das ist kein Bild."); return false; }
  toast("Bild wird vorbereitet …", 1200);
  for (const f of bilder) {
    try { const b = await bildVerkleinern(f); _bildUrls.set(b.id, URL.createObjectURL(b.blob)); IDEE_NEU.bilder.push(b); }
    catch (e) { console.warn(e); toast("Dieses Bildformat kann der Browser nicht öffnen.", 5000); return false; }
  }
  return true;
}

// Handyfoto: sofort gespeichert, ein paar Worte dazu sind freiwillig.
// Das Feld liegt außerhalb der Seite: Wird diese neu gezeichnet, während die Kamera offen ist, geht das Foto nicht verloren.
const IDEE_KAMERA = document.createElement("input");
IDEE_KAMERA.type = "file"; IDEE_KAMERA.accept = "image/*"; IDEE_KAMERA.hidden = true; IDEE_KAMERA.id = "ideeKamera";
IDEE_KAMERA.setAttribute("capture", "environment");
document.body.appendChild(IDEE_KAMERA);
function ideeFotoAufnehmen() { IDEE_KAMERA.value = ""; IDEE_KAMERA.click(); }
IDEE_KAMERA.onchange = async () => {
  if (!IDEE_KAMERA.files.length || !(await ideeBilderDazu(IDEE_KAMERA.files))) return;
  const i = await ideeAnlegen();
  zeigeTab("ideen");
  if (!i) return;
  toast("Foto gespeichert"); ansicht.ideeEdit = i.id; render();
};

// ---------- Sprachnotiz ----------
// Der Aufnahmedialog liegt wie das Kamerafeld außerhalb der Seite. Beendet wird immer mit Speichern, außer bei „Verwerfen“.
const IDEE_MAX_S = 300;
const minSek = (s) => `${Math.floor(s / 60)}:${pad2(Math.floor(s % 60))}`;
let _tonLaeuft = false;
async function ideeAufnehmen() {
  if (_tonLaeuft) return;
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") return toast("Dieser Browser kann nicht aufnehmen.", 5000);
  _tonLaeuft = true; tonHalt();
  let strom;
  try { strom = await navigator.mediaDevices.getUserMedia({ audio: true }); }
  catch (e) {
    _tonLaeuft = false;
    return toast(e.name === "NotAllowedError" ? "Das Mikrofon ist gesperrt. Bitte in den Browser-Einstellungen für diese Seite erlauben." : "Kein Mikrofon gefunden.", 7000);
  }
  let wach = null, takt = 0, verwerfen = false;
  const aufraeumen = () => { clearInterval(takt); strom.getTracks().forEach((t) => t.stop()); wach?.release().catch(() => {}); _tonLaeuft = false; };
  try {
    const art = ["audio/webm;codecs=opus", "audio/mp4"].find((m) => MediaRecorder.isTypeSupported(m));
    const rek = new MediaRecorder(strom, { ...(art ? { mimeType: art } : {}), audioBitsPerSecond: 48000 });
    const teile = [], d = document.createElement("dialog"), start = Date.now(), sek = () => (Date.now() - start) / 1000;
    d.className = "ideeaufnahme";
    d.innerHTML = `<div class="ideelampe" aria-hidden="true">${symbol("mikrofon")}</div><b>Aufnahme läuft</b><span class="ideezeit">0:00</span>
      <button class="primary" data-tonfertig>Fertig</button><button data-tonweg>Verwerfen</button>`;
    const stopp = () => { if (rek.state !== "inactive") rek.stop(); };
    rek.ondataavailable = (e) => { if (e.data.size) teile.push(e.data); };
    rek.onstop = async () => {
      const s = Math.max(1, Math.round(sek()));
      aufraeumen(); if (d.open) d.close(); d.remove();
      if (verwerfen) return;
      const typ = (rek.mimeType || art || "audio/webm").split(";")[0], blob = new Blob(teile, { type: typ });
      if (!blob.size) return toast("Es wurde nichts aufgenommen.");
      const ton = { id: `${uid()}.${typ.includes("mp4") ? "m4a" : "webm"}`, s, blob };
      IDEE_NEU.toene.push(ton);
      const i = await ideeAnlegen();
      if (!i) { IDEE_NEU.toene = IDEE_NEU.toene.filter((x) => x !== ton); return; }
      zeigeTab("ideen"); toast("Sprachnotiz gespeichert"); ansicht.ideeEdit = i.id; render();
    };
    strom.getAudioTracks()[0].onended = stopp;   // z. B. Anruf oder Mikrofon abgezogen
    $("[data-tonfertig]", d).onclick = stopp;
    $("[data-tonweg]", d).onclick = () => { verwerfen = true; stopp(); };
    d.onclose = stopp;                           // Zurück-Geste und Esc: behalten, nicht verlieren
    document.body.appendChild(d); d.showModal();
    rek.start(1000);
    takt = setInterval(() => { $(".ideezeit", d).textContent = minSek(sek()); if (sek() >= IDEE_MAX_S) stopp(); }, 250);
    navigator.wakeLock?.request("screen").then((w) => { if (_tonLaeuft) wach = w; else w.release(); }).catch(() => {});
  } catch (e) { console.warn(e); aufraeumen(); $(".ideeaufnahme")?.remove(); toast("Die Aufnahme konnte nicht gestartet werden.", 5000); }
}
// ---------- Diktat: Gesprochenes direkt als Text ----------
// Nutzt die Spracherkennung des Browsers (Chrome: Google, Edge: Microsoft). Fehlt sie oder fällt sie aus, wird stattdessen der Ton aufgenommen.
function ideeSprechen() {
  if (_tonLaeuft) return;
  const Erkennung = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Erkennung) { toast("Dieser Browser wandelt Sprache nicht in Text um. Der Ton wird aufgenommen.", 5000); return ideeAufnehmen(); }
  _tonLaeuft = true; tonHalt();
  const teile = [], d = document.createElement("dialog"), start = Date.now();
  let satz = "", modus = "an", fehler = "", rek = null, seit = 0, kurze = 0, wach = null, zu = false;
  const text = () => [...teile, satz].join(" ").replace(/\s+/g, " ").trim();
  d.className = "ideeaufnahme";
  d.innerHTML = `<div class="ideelampe" aria-hidden="true">${symbol("mikrofon")}</div><b>Ich höre zu …</b><span class="ideezeit klein">0:00</span>
    <div class="ideediktat" aria-live="polite"></div>
    <button class="primary" data-tonfertig>Fertig</button><button data-alston>Lieber als Ton aufnehmen</button><button data-tonweg>Verwerfen</button>
    <div class="hinweis">Zur Erkennung wird deine Stimme an den Anbieter des Browsers übertragen. Bitte keine Schülernamen nennen.</div>`;
  const zeigen = () => { const f = $(".ideediktat", d); f.textContent = text(); f.scrollTop = f.scrollHeight; };

  const abschluss = async () => {
    if (zu) return;
    zu = true;
    clearInterval(takt); wach?.release().catch(() => {}); _tonLaeuft = false;
    const t = text();
    if (d.open) d.close(); d.remove();
    if (modus === "verwerfen") return;
    if (t) IDEE_NEU.text = [IDEE_NEU.text.trim(), t[0].toUpperCase() + t.slice(1)].filter(Boolean).join("\n");
    if (modus === "ton") {
      if (fehler) toast("Die Texterkennung ist gerade nicht erreichbar. Der Ton wird aufgenommen.", 5000);
      return ideeAufnehmen();
    }
    if (!t) return toast(modus === "gesperrt" ? "Das Mikrofon ist gesperrt. Bitte in den Browser-Einstellungen für diese Seite erlauben." : "Es wurde nichts verstanden.", 6000);
    const i = await ideeAnlegen(); if (!i) return;
    zeigeTab("ideen"); toast("Idee als Text gespeichert"); ansicht.ideeEdit = i.id; render();
  };
  const beenden = (m) => {
    if (modus !== "an") return;
    modus = m;
    try { if (m === "speichern") rek.stop(); else rek.abort(); } catch {}
    setTimeout(abschluss, 2500);   // falls der Browser das Ende nicht meldet
  };
  const lauschen = () => {
    rek = new Erkennung(); seit = Date.now();
    rek.lang = "de-DE"; rek.interimResults = true;
    // Android liefert bei durchgehender Erkennung Sätze doppelt; dort Satz für Satz neu starten
    rek.continuous = !/Android/i.test(navigator.userAgent);
    rek.onresult = (e) => { satz = Array.from(e.results, (x) => x[0].transcript).join(" "); if (!zu) zeigen(); };
    rek.onerror = (e) => { if (e.error !== "no-speech" && e.error !== "aborted") fehler = e.error; };
    rek.onend = () => {
      if (zu) return;
      if (satz.trim()) teile.push(satz.trim());
      satz = "";
      if (modus !== "an") return abschluss();
      kurze = Date.now() - seit < 400 ? kurze + 1 : 0;
      if (kurze > 5) fehler = "bricht ab";
      if (fehler) { modus = fehler === "not-allowed" ? "gesperrt" : "ton"; return abschluss(); }
      lauschen();                  // nach einer Sprechpause weiter zuhören
    };
    try { rek.start(); } catch (e) { console.warn(e); fehler = "start"; modus = "ton"; abschluss(); }
  };
  $("[data-tonfertig]", d).onclick = () => beenden("speichern");
  $("[data-alston]", d).onclick = () => beenden("ton");
  $("[data-tonweg]", d).onclick = () => beenden("verwerfen");
  d.onclose = () => beenden("speichern");   // Zurück-Geste und Esc: behalten, nicht verlieren
  document.body.appendChild(d); d.showModal();
  const takt = setInterval(() => { const s = (Date.now() - start) / 1000; $(".ideezeit", d).textContent = minSek(s); if (s >= IDEE_MAX_S) beenden("speichern"); }, 250);
  lauschen();
  navigator.wakeLock?.request("screen").then((w) => { if (!zu) wach = w; else w.release(); }).catch(() => {});
}
// Wiedergabe: immer nur eine Aufnahme gleichzeitig
const IDEE_TON = { audio: new Audio(), id: null };
const tonHtml = (t) => `<button class="ideeton" data-ideeton="${esc(t.id)}" data-s="${Number(t.s) || 0}"></button>`;
function tonZeigen() {
  document.querySelectorAll("[data-ideeton]").forEach((b) => {
    const an = b.dataset.ideeton === IDEE_TON.id, s = minSek(Number(b.dataset.s));
    b.innerHTML = `${symbol(an ? "pause" : "abspielen")}<span>${an ? `${minSek(IDEE_TON.audio.currentTime)} / ${s}` : s}</span>`;
    b.setAttribute("aria-label", an ? "Sprachnotiz anhalten" : `Sprachnotiz abspielen, ${s}`);
    b.classList.toggle("laeuft", an);
  });
}
function tonHalt() { IDEE_TON.audio.pause(); IDEE_TON.id = null; tonZeigen(); }
IDEE_TON.audio.ontimeupdate = tonZeigen;
IDEE_TON.audio.onended = tonHalt;
async function tonSpielen(id) {
  if (IDEE_TON.id === id) return tonHalt();
  tonHalt();
  const u = await bildUrl(id);
  if (!u) return toast(tokens ? "Die Aufnahme ist noch nicht übertragen." : "Zum Anhören bitte bei Microsoft anmelden.", 5000);
  IDEE_TON.id = id; IDEE_TON.audio.src = u;
  try { await IDEE_TON.audio.play(); tonZeigen(); } catch (e) { if (e.name !== "AbortError") { console.warn(e); tonHalt(); toast("Diese Aufnahme kann der Browser nicht abspielen.", 5000); } }
}

// ---------- Darstellung ----------
const ideeText = (t) => esc(t).replace(/https?:\/\/[^\s<]+[^\s<.,;:!?)]/g, (u) => `<a href="${u}" target="_blank" rel="noopener noreferrer">${u.replace(/^https?:\/\/(www\.)?/, "")}</a>`);
const ideeBildHtml = (b) => `<button class="ideebild" data-ideebild="${esc(b.id)}" style="aspect-ratio:${Number(b.b) || 4} / ${Number(b.h) || 3}" aria-label="Bild groß anzeigen"></button>`;
function ideeEingabeHtml() {
  return `<div class="ideeneu" id="ideeNeu">
    <textarea id="ideeText" rows="1" placeholder="Idee festhalten …" aria-label="Neue Idee">${esc(IDEE_NEU.text)}</textarea>
    ${IDEE_NEU.bilder.length ? `<div class="ideevorschau">${IDEE_NEU.bilder.map((b) => `<span>${ideeBildHtml(b)}<button class="ideex" data-ideeneuweg="${esc(b.id)}" aria-label="Bild entfernen">✕</button></span>`).join("")}</div>` : ""}
    <div class="ideeknoepfe">
      ${IDEE_HANDY.matches ? `<button class="btn klein" id="ideeFoto">${symbol("kamera")}Foto</button>` : ""}
      <label class="btn klein" tabindex="0">${symbol("bild")}Bild<input type="file" id="ideeDatei" accept="image/*" multiple hidden></label>
      <button class="btn klein" id="ideeTon">${symbol("mikrofon")}Sprechen</button>
      <span class="hinweis">${IDEE_HANDY.matches ? "" : "Screenshot mit Strg+V einfügen"}</span>
      <button class="klein primary" id="ideeOk">Speichern</button></div>
  </div>`;
}
function ideenBilderZeigen(el) {
  el.querySelectorAll("[data-ideeton]").forEach((b) => (b.onclick = () => tonSpielen(b.dataset.ideeton)));
  tonZeigen();
  el.querySelectorAll("[data-ideebild]").forEach(async (b) => {
    b.onclick = () => ideeGross(b.dataset.ideebild);
    const u = await bildUrl(b.dataset.ideebild);
    if (u) b.innerHTML = `<img src="${u}" alt="">`; else b.innerHTML = `<span class="hinweis">${tokens ? "Bild noch nicht übertragen" : "Bild nach Anmeldung"}</span>`;
  });
}
async function ideeGross(id) {
  const u = await bildUrl(id); if (!u) return;
  const d = document.createElement("dialog");
  d.className = "ideegross"; d.innerHTML = `<button class="ideex" aria-label="Schließen">✕</button><img src="${u}" alt="">`;
  d.onclick = () => d.close(); d.onclose = () => d.remove();
  document.body.appendChild(d); d.showModal();
}
function ideeEingabeBinden(el, danach, fertig = danach) {
  const feld = $("#ideeText", el), neu = $("#ideeNeu", el);
  const hoehe = () => { feld.style.height = "auto"; feld.style.height = feld.scrollHeight + 2 + "px"; };
  hoehe();
  feld.oninput = () => { IDEE_NEU.text = feld.value; hoehe(); };
  const speichernUndWeiter = async () => { if (await ideeAnlegen()) { toast("Idee gespeichert"); fertig(); if (!IDEE_HANDY.matches) $("#ideeText")?.focus(); } };
  // Am PC speichert die Eingabetaste, mit Umschalt gibt es eine neue Zeile
  feld.onkeydown = (e) => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing && !IDEE_HANDY.matches) { e.preventDefault(); speichernUndWeiter(); } };
  $("#ideeOk", el).onclick = speichernUndWeiter;
  const dazu = async (dateien) => { if (await ideeBilderDazu(dateien)) { danach(); if (!IDEE_HANDY.matches) $("#ideeText")?.focus(); } };
  $("#ideeDatei", el).onchange = (e) => dazu(e.target.files);
  if ($("#ideeFoto", el)) $("#ideeFoto", el).onclick = ideeFotoAufnehmen;
  $("#ideeTon", el).onclick = ideeSprechen;
  el.querySelectorAll("label.btn").forEach((l) => (l.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); l.click(); } }));
  el.querySelectorAll("[data-ideeneuweg]").forEach((b) => (b.onclick = () => { IDEE_NEU.bilder = IDEE_NEU.bilder.filter((x) => x.id !== b.dataset.ideeneuweg); danach(); }));
  neu.ondragover = (e) => { e.preventDefault(); neu.classList.add("ziel"); };
  neu.ondragleave = () => neu.classList.remove("ziel");
  neu.ondrop = (e) => { e.preventDefault(); neu.classList.remove("ziel"); if (e.dataTransfer.files.length) dazu(e.dataTransfer.files); };
  neu._dazu = dazu;
}
// Strg+V nimmt einen Screenshot an, egal wo der Zeiger auf der Seite steht
document.addEventListener("paste", (e) => {
  let neu = $("#ideeNeu");
  const dateien = [...(e.clipboardData?.files || [])].filter((f) => f.type.startsWith("image/"));
  if (!dateien.length || (!neu && aktTab !== "ideen") || (e.target.closest?.("input, textarea") && e.target.id !== "ideeText")) return;
  e.preventDefault();
  if (!neu) { ansicht.ideeNeuOffen = true; renderIdeen($("#view")); navPruefen(); neu = $("#ideeNeu"); }
  neu._dazu(dateien);
});

// ---------- Seite ----------
function renderIdeen(v) {
  const edit = ansicht.ideeEdit, neuOffen = !!ansicht.ideeNeuOffen;
  v.innerHTML = `${tokens ? "" : `<div class="hinweis ideeinfo">Ohne Microsoft-Anmeldung bleiben Bilder und Aufnahmen nur auf diesem Gerät.</div>`}
    ${ideen().length > 5 ? `<input type="search" class="ideesuche" id="ideeSuche" placeholder="Suchen …" aria-label="Ideen durchsuchen" value="${esc(ansicht.ideeSuche || "")}">` : ""}
    <div class="ideenliste" id="ideenListe"></div>
    ${neuOffen ? `<section class="plusblatt" id="ideeBlatt" aria-label="Neue Idee"><div class="blattkopf"><h3>Neue Idee</h3><button class="klein" id="ideeZu">Schließen</button></div>${ideeEingabeHtml()}</section>`
    : plusKnopfHtml("ideeAuf", "Neue Idee")}`;
  if (neuOffen) {
    // Schließen behält Angefangenes bis zum nächsten Öffnen
    const zu = () => { if (aktTab !== "ideen") return; ansicht.ideeNeuOffen = false; renderIdeen(v); $("#ideeAuf").focus(); navPruefen(); };
    ideeEingabeBinden(v, () => { if (aktTab === "ideen") renderIdeen(v); }, zu);   // Bilder brauchen kurz, inzwischen kann eine andere Seite offen sein
    $("#ideeZu", v).onclick = zu; blattEsc($("#ideeBlatt", v), zu);
  } else $("#ideeAuf", v).onclick = () => { ansicht.ideeNeuOffen = true; renderIdeen(v); $("#ideeText", v).focus(); };
  const liste = $("#ideenListe", v);
  const zeichnen = () => {
    const worte = ideen().length > 5 ? (ansicht.ideeSuche || "").toLowerCase().split(/\s+/).filter(Boolean) : [];
    const sichtbar = ideen().filter((i) => i.id === edit || worte.every((w) => (i.text || "").toLowerCase().includes(w)));
    liste.innerHTML = sichtbar.map((i) => `<article class="idee" data-idee="${esc(i.id)}">
      ${(i.bilder || []).map(ideeBildHtml).join("")}${(i.toene || []).map(tonHtml).join("")}
      ${i.id === edit ? `<textarea class="ideeedit" rows="3" placeholder="Ein paar Worte dazu …" aria-label="Text der Idee">${esc(ansicht.ideeEditText ?? i.text)}</textarea>
        <div class="ideeknoepfe"><button class="klein primary" data-ideeok>Speichern</button><button class="klein" data-ideeabbr>Abbrechen</button><span></span><button class="klein gefahr" data-ideeweg>Löschen</button></div>`
      : `<div class="ideetext" role="button" tabindex="0" title="Bearbeiten">${i.text ? ideeText(i.text) : `<span class="hinweis">Text ergänzen …</span>`}</div>
        <div class="hinweis">${esc(datum(i.angelegt))}</div>`}</article>`).join("")
      || `<div class="tdleer">${ideen().length ? "Nichts gefunden." : "Noch keine Ideen gespeichert."}</div>`;
    ideenBilderZeigen(v);
    liste.querySelectorAll(".ideetext").forEach((t) => {
      const auf = () => { ansicht.ideeEdit = t.closest("[data-idee]").dataset.idee; ansicht.ideeEditText = null; renderIdeen(v); };
      t.onclick = (e) => { if (!e.target.closest("a")) auf(); };
      t.onkeydown = (e) => { if (e.target === t && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); auf(); } };
    });
    const f = $(".ideeedit", liste);
    if (!f) return;
    const zu = () => { ansicht.ideeEdit = ansicht.ideeEditText = null; renderIdeen(v); };
    f.oninput = () => (ansicht.ideeEditText = f.value);
    f.focus(); f.closest(".idee").scrollIntoView({ block: "nearest" });
    $("[data-ideeabbr]", liste).onclick = zu;
    $("[data-ideeok]", liste).onclick = () => {
      const i = ideen().find((x) => x.id === edit), text = f.value.trim();
      if (i && !text && !i.bilder?.length && !i.toene?.length) return toast("Bitte einen Text eingeben.");
      if (i) { i.text = text; speichern(); }
      zu();
    };
    $("[data-ideeweg]", liste).onclick = () => { if (confirm("Diese Idee wirklich löschen?")) { ideeLoeschen(edit); toast("Idee gelöscht"); zu(); } };
  };
  if ($("#ideeSuche", v)) $("#ideeSuche", v).oninput = (e) => { ansicht.ideeSuche = e.target.value; zeichnen(); };
  zeichnen();
}

// ---------- Kästchen auf der PC-Startseite ----------
function ideenKastenHtml() {
  return `<div class="pckarte-kopf"><h2>Ideenspeicher</h2><button class="link" id="ideenAlle">Alle ${ideen().length}</button></div>
    ${ideeEingabeHtml()}
    ${ideen().length ? `<div class="ideenkurz">${ideen().slice(0, 4).map((i) => `<div class="ideekurz">${i.bilder?.length ? ideeBildHtml(i.bilder[0]) : ""}${i.toene?.length ? tonHtml(i.toene[0]) : ""}
      <button data-ideeauf="${esc(i.id)}"><span>${esc(i.text) || (i.toene?.length ? "Sprachnotiz" : "Bild ohne Text")}</span></button></div>`).join("")}</div>` : ""}`;
}
function ideenKastenBinden(el) {
  const neu = () => { el.innerHTML = ideenKastenHtml(); ideenKastenBinden(el); };
  ideeEingabeBinden(el, neu); ideenBilderZeigen(el);
  $("#ideenAlle", el).onclick = () => zeigeTab("ideen");
  el.querySelectorAll("[data-ideeauf]").forEach((b) => (b.onclick = () => { zeigeTab("ideen"); ansicht.ideeEdit = b.dataset.ideeauf; render(); }));
}

// ---------- Einbindung ----------
const _renderV19 = render;
render = function () {
  if (aktTab !== "ideen") return _renderV19();
  endlosAufraeumen(); $("#view").classList.remove("endlos"); document.body.classList.remove("osbreit");
  renderAccount(); kopfzeile();
  return renderIdeen($("#view"));
};
const _zeigeTabV19 = zeigeTab;
zeigeTab = function (tab) {
  ansicht.ideeEdit = ansicht.ideeEditText = null; ansicht.ideeSuche = ""; ansicht.ideeNeuOffen = false;
  return _zeigeTabV19(tab);
};
const _renderStartV19 = renderStart;
renderStart = function (v) {
  _renderStartV19(v);
  $(".kacheln", v).insertAdjacentHTML("beforeend", `<div class="ideekachel"><button class="kachel kf-ideen" id="iKachel">${symbol("ideen")}<span class="ktname">Ideenspeicher</span><span class="ktinfo">&nbsp;</span></button>
    <span class="ideeschnell">${IDEE_HANDY.matches ? `<button id="iKamera" aria-label="Foto für den Ideenspeicher aufnehmen">${symbol("kamera")}</button>` : ""}<button id="iTon" aria-label="Idee für den Ideenspeicher einsprechen">${symbol("mikrofon")}</button></span></div>`);
  $("#iKachel", v).onclick = () => zeigeTab("ideen");
  if ($("#iKamera", v)) $("#iKamera", v).onclick = ideeFotoAufnehmen;
  $("#iTon", v).onclick = ideeSprechen;
};
