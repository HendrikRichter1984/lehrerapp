// LehrerApp v0.3 – Schüler, Noten, Mitarbeit/Notizen, Import und Export
// Schülerdaten bleiben auf dem Gerät und im eigenen OneDrive. Sie werden NIE an die KI geschickt.
"use strict";

const APP_VERSION_ANZEIGE = "0.3.0";

// ---------- Bibliotheken (werden erst bei Bedarf geladen) ----------
const BIBLIOTHEKEN = {
  xlsx: "https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js",
  jspdf: "https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js",
  autotable: "https://cdn.jsdelivr.net/npm/jspdf-autotable@3.8.2/dist/jspdf.plugin.autotable.min.js",
  tesseract: "https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js"
};
const _geladen = {};
function bibliothek(name) {
  if (!_geladen[name]) {
    _geladen[name] = new Promise((ok, fehler) => {
      const s = document.createElement("script");
      s.src = BIBLIOTHEKEN[name];
      s.onload = ok;
      s.onerror = () => { delete _geladen[name]; fehler(new Error("Zusatzprogramm konnte nicht geladen werden – besteht eine Internetverbindung?")); };
      document.head.appendChild(s);
    });
  }
  return _geladen[name];
}
async function pdfBibliothek() { await bibliothek("jspdf"); await bibliothek("autotable"); return window.jspdf.jsPDF; }

// ---------- Datenmodell ----------
// daten.klassenDaten[klasseId] = { schueler, bewertung, leistungen, noten, eintraege }
function kd(k) {
  daten.klassenDaten = daten.klassenDaten || {};
  if (!daten.klassenDaten[k.id]) {
    daten.klassenDaten[k.id] = {
      schueler: [],
      bewertung: { system: k.zweig === "gym" && Number(k.jahrgang) >= 11 ? "punkte" : "noten", anteilSchriftlich: 50 },
      leistungen: [], noten: {}, eintraege: []
    };
  }
  return daten.klassenDaten[k.id];
}
const sortiert = (liste) => [...liste].sort((a, b) => (a.nachname + " " + a.vorname).localeCompare(b.nachname + " " + b.vorname, "de"));
const nameVoll = (s) => `${s.nachname}${s.vorname ? ", " + s.vorname : ""}`;
const heuteISO = () => new Date().toISOString().slice(0, 10);
const datumKurz = (d) => (d ? new Date(d + (d.length === 10 ? "T12:00:00" : "")).toLocaleDateString("de-DE") : "");
const komma = (x, n = 2) => (x == null || isNaN(x) ? "" : x.toFixed(n).replace(".", ","));
const dateiname = (s) => s.replace(/[^A-Za-z0-9ÄÖÜäöüß _.-]/g, "").replace(/\s+/g, "_");

// Note als Zahl: "2+" = 1,7 · "3-" = 3,3 · Punkte 0–15
function notenWert(eingabe, system) {
  if (eingabe == null) return null;
  const t = String(eingabe).trim().replace(",", ".");
  if (!t) return null;
  if (system === "punkte") {
    if (!/^\d{1,2}$/.test(t)) return NaN;
    const n = Number(t);
    return n >= 0 && n <= 15 ? n : NaN;
  }
  const m = t.match(/^([1-6])([+-]?)$/);
  if (m) {
    let v = Number(m[1]);
    if (m[2] === "+") v -= 0.3;
    if (m[2] === "-") v += 0.3;
    return v >= 0.7 && v <= 6 ? v : NaN;
  }
  if (/^[1-6](\.\d+)?$/.test(t) && Number(t) <= 6) return Number(t);
  return NaN;
}
function schnitte(kdat, sid) {
  const sys = kdat.bewertung.system;
  const sum = { schriftlich: [0, 0], muendlich: [0, 0] };
  kdat.leistungen.forEach((l) => {
    const v = notenWert(kdat.noten[l.id]?.[sid], sys);
    if (v == null || isNaN(v)) return;
    const g = Number(l.gewicht) || 1;
    sum[l.typ][0] += v * g; sum[l.typ][1] += g;
  });
  const s = sum.schriftlich[1] ? sum.schriftlich[0] / sum.schriftlich[1] : null;
  const m = sum.muendlich[1] ? sum.muendlich[0] / sum.muendlich[1] : null;
  const roh = Number(kdat.bewertung.anteilSchriftlich);
  const a = (isNaN(roh) ? 50 : roh) / 100;
  const ges = s != null && m != null ? a * s + (1 - a) * m : s ?? m;
  return { s, m, ges };
}
function gerundet(x, sys) {
  if (x == null) return "";
  return sys === "punkte" ? String(Math.min(15, Math.floor(x + 0.5))) : String(Math.min(6, Math.max(1, Math.floor(x + 0.5))));
}
function mitarbeitInfo(kdat, sid) {
  const e = kdat.eintraege.filter((x) => x.sid === sid);
  const z = (art, wert) => e.filter((x) => x.art === art && (wert == null || x.wert === wert)).length;
  const plus = z("mitarbeit", "+"), null_ = z("mitarbeit", "o"), minus = z("mitarbeit", "-");
  const n = plus + null_ + minus;
  let vorschlag = null;
  if (n) {
    const score = (plus - minus) / n; // -1 … +1
    vorschlag = kdat.bewertung.system === "punkte"
      ? String(Math.max(0, Math.min(15, Math.round(8 + 7 * score))))
      : String(Math.max(1, Math.min(5, Math.round(3 - 2 * score))));
  }
  return { plus, null: null_, minus, n, ha: z("ha"), notizen: e.filter((x) => x.art === "notiz").sort((a, b) => b.datum.localeCompare(a.datum)), alle: e, vorschlag };
}

// ---------- Klassen-Reiter ----------
const _renderKlasseLehrplan = renderKlasse;
renderKlasse = async function (v, k) {
  if (!k) return _renderKlasseLehrplan(v, k);
  const tab = ansicht.klasseTab || "lehrplan";
  if (tab === "lehrplan") {
    const p = _renderKlasseLehrplan(v, k);
    $("h2", v)?.insertAdjacentHTML("afterend", klassenReiter(tab));
    bindeReiter(v, k);
    return p;
  }
  v.innerHTML = `
    <div class="zeile zwischen"><button class="klein" id="btnZurueck">← Klassen</button></div>
    <h2>${esc(k.name)} <span class="badge ${k.zweig}">${k.zweig === "sek" ? "Sek" : "Gym"}</span></h2>
    ${klassenReiter(tab)}<div id="kInhalt"></div>`;
  $("#btnZurueck").onclick = () => { aktKlasse = null; ansicht.schuelerId = null; render(); };
  bindeReiter(v, k);
  const el = $("#kInhalt");
  if (tab === "schueler") return ansicht.schuelerId ? renderSchuelerBogen(el, k, ansicht.schuelerId) : renderSchuelerListe(el, k);
  if (tab === "noten") return renderNoten(el, k);
  if (tab === "mitarbeit") return renderMitarbeit(el, k);
};
function klassenReiter(aktiv) {
  const r = [["lehrplan", "Lehrplan"], ["schueler", "Schüler"], ["noten", "Noten"], ["mitarbeit", "Mitarbeit"]];
  return `<div class="ktabs">${r.map(([id, t]) => `<button data-ktab="${id}" class="${id === aktiv ? "aktiv" : ""}">${t}</button>`).join("")}</div>`;
}
function bindeReiter(v, k) {
  v.querySelectorAll("[data-ktab]").forEach((b) => (b.onclick = () => { ansicht.klasseTab = b.dataset.ktab; ansicht.schuelerId = null; renderKlasse(v, k); }));
}
const neuZeichnen = (k) => renderKlasse($("#view"), k);

// ---------- Schülerliste ----------
function renderSchuelerListe(el, k) {
  const kdat = kd(k);
  const liste = sortiert(kdat.schueler);
  el.innerHTML = `
    <div class="karte">
      <div class="zeile zwischen"><h3 style="margin:0">Schüler (${liste.length})</h3>
        <div class="zeile"><button class="klein" id="sNeu">+ Schüler</button><button class="klein primary" id="sImport">Liste einlesen</button></div></div>
      <div id="sForm"></div>
      <ul class="liste" style="margin-top:8px">${liste.map((s) => {
        const sn = schnitte(kdat, s.id), mi = mitarbeitInfo(kdat, s.id);
        return `<li class="zeile zwischen"><div><strong>${esc(nameVoll(s))}</strong>
          <div class="hinweis">Ø ${sn.ges != null ? komma(sn.ges) : "–"} · Mitarbeit +${mi.plus} o${mi.null} –${mi.minus}${mi.ha ? ` · HA ${mi.ha}×` : ""}${mi.notizen.length ? ` · ${mi.notizen.length} Notiz(en)` : ""}</div></div>
          <button class="klein" data-bogen="${s.id}">Öffnen</button></li>`;
      }).join("") || `<li class="leer">Noch keine Schüler. Lies eine Liste ein oder lege sie einzeln an.</li>`}</ul>
    </div>`;
  el.querySelectorAll("[data-bogen]").forEach((b) => (b.onclick = () => { ansicht.schuelerId = b.dataset.bogen; neuZeichnen(k); }));
  $("#sNeu").onclick = () => {
    $("#sForm").innerHTML = `<div class="vorschlag"><label>Vorname</label><input id="nVor"><label>Nachname</label><input id="nNach">
      <div class="zeile" style="margin-top:8px"><button class="primary klein" id="nOk">Hinzufügen</button><button class="klein" id="nAbbr">Abbrechen</button></div></div>`;
    $("#nAbbr").onclick = () => ($("#sForm").innerHTML = "");
    $("#nOk").onclick = () => {
      const vor = $("#nVor").value.trim(), nach = $("#nNach").value.trim();
      if (!nach && !vor) return toast("Bitte einen Namen eingeben.");
      kdat.schueler.push({ id: uid(), vorname: vor, nachname: nach || vor });
      speichern(); neuZeichnen(k);
    };
  };
  $("#sImport").onclick = () => importDialog($("#sForm"), k);
}

// ---------- Import ----------
function importDialog(el, k) {
  el.innerHTML = `<div class="vorschlag">
    <div class="zeile"><button class="klein" data-im="text">Einfügen</button><button class="klein" data-im="datei">Excel/CSV</button><button class="klein" data-im="foto">Foto</button>
      <button class="klein" id="imZu" style="margin-left:auto">Schließen</button></div>
    <div id="imBereich" style="margin-top:8px"></div><div id="imVorschau"></div></div>`;
  $("#imZu", el).onclick = () => (el.innerHTML = "");
  el.querySelectorAll("[data-im]").forEach((b) => (b.onclick = () => importModus(b.dataset.im, k)));
  importModus("text", k);
}
function importModus(modus, k) {
  const b = $("#imBereich");
  $("#imVorschau").innerHTML = "";
  document.querySelectorAll("[data-im]").forEach((x) => x.classList.toggle("primary", x.dataset.im === modus));
  if (modus === "text") {
    b.innerHTML = `<label>Namen, einer pro Zeile (z. B. aus Word oder einer E-Mail kopiert)</label>
      <textarea id="imText" placeholder="Müller, Anna&#10;Schmidt, Ben"></textarea>
      <label>Reihenfolge, wenn kein Komma steht</label>
      <select id="imFolge"><option value="vn">Vorname Nachname</option><option value="nv">Nachname Vorname</option></select>
      <div class="zeile" style="margin-top:8px"><button class="primary klein" id="imPruef">Vorschau</button></div>`;
    $("#imPruef").onclick = () => zeigeImportVorschau(k, namenAusText($("#imText").value, $("#imFolge").value));
  } else if (modus === "datei") {
    b.innerHTML = `<label>Excel- oder CSV-Datei wählen</label><input type="file" id="imDatei" accept=".xlsx,.xls,.csv,.ods,text/csv">
      <div id="imSpalten"></div>`;
    $("#imDatei").onchange = async (e) => {
      const f = e.target.files[0]; if (!f) return;
      $("#imSpalten").innerHTML = `<div class="hinweis"><span class="spinner"></span> lese Datei …</div>`;
      try {
        await bibliothek("xlsx");
        const wb = XLSX.read(await f.arrayBuffer(), { type: "array" });
        const zeilen = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: "" })
          .filter((z) => z.some((c) => String(c).trim()));
        spaltenWahl(k, zeilen);
      } catch (err) { $("#imSpalten").innerHTML = `<div class="hinweis">Fehler: ${esc(err.message)}</div>`; }
    };
  } else {
    b.innerHTML = `<label>Foto oder Scan einer gedruckten Namensliste</label><input type="file" id="imFoto" accept="image/*" capture="environment">
      <div class="hinweis">Die Texterkennung läuft auf deinem Gerät, das Bild wird nicht hochgeladen. Beim ersten Mal werden die Erkennungsdaten (ca. 10 MB) geladen.</div>
      <div id="imOcr"></div>`;
    $("#imFoto").onchange = async (e) => {
      const f = e.target.files[0]; if (!f) return;
      $("#imOcr").innerHTML = `<div class="hinweis"><span class="spinner"></span> erkenne Text … <span id="imProz"></span></div>`;
      try {
        await bibliothek("tesseract");
        const erg = await Tesseract.recognize(f, "deu", { logger: (m) => { const p = $("#imProz"); if (p && m.progress) p.textContent = Math.round(m.progress * 100) + " %"; } });
        importModus("text", k);
        $("#imText").value = erg.data.text.split("\n").map((z) => z.trim()).filter((z) => z.length > 2).join("\n");
        toast("Bitte die erkannten Namen prüfen und korrigieren.", 5000);
      } catch (err) { $("#imOcr").innerHTML = `<div class="hinweis">Fehler: ${esc(err.message)}</div>`; }
    };
  }
}
function namenAusText(text, folge) {
  return text.split(/\r?\n/).map((z) => z.replace(/^\s*\d+[.)]?\s*/, "").replace(/\s+/g, " ").trim()).filter((z) => z && /[A-Za-zÄÖÜäöüß]/.test(z))
    .map((z) => {
      if (z.includes(",")) { const [n, ...v] = z.split(","); return { nachname: n.trim(), vorname: v.join(",").trim() }; }
      const t = z.split(" ");
      if (t.length === 1) return { nachname: t[0], vorname: "" };
      return folge === "nv" ? { nachname: t[0], vorname: t.slice(1).join(" ") } : { nachname: t[t.length - 1], vorname: t.slice(0, -1).join(" ") };
    });
}
function spaltenWahl(k, zeilen) {
  if (!zeilen.length) { $("#imSpalten").innerHTML = `<div class="hinweis">Die Datei ist leer.</div>`; return; }
  const breite = Math.max(...zeilen.map((z) => z.length));
  const kopf = zeilen[0].map((c) => String(c).toLowerCase());
  const finde = (re) => kopf.findIndex((c) => re.test(c));
  let iN = finde(/nach|familien|surname|last/), iV = finde(/vor|ruf|first|given/);
  if (iN < 0 && iV < 0) iN = finde(/name|schüler|schueler/);
  const opt = (sel) => `<option value="-1">–</option>` + Array.from({ length: breite }, (_, i) =>
    `<option value="${i}" ${i === sel ? "selected" : ""}>Spalte ${i + 1}: ${esc(String(zeilen[0][i] ?? "").slice(0, 25))}</option>`).join("");
  $("#imSpalten").innerHTML = `
    <label>Spalte Nachname (oder ganzer Name)</label><select id="spN">${opt(iN < 0 ? 0 : iN)}</select>
    <label>Spalte Vorname (falls getrennt)</label><select id="spV">${opt(iV)}</select>
    <label class="chk"><input type="checkbox" id="spKopf" ${iN >= 0 || iV >= 0 ? "checked" : ""}><span>Erste Zeile ist eine Überschrift</span></label>
    <div class="zeile" style="margin-top:8px"><button class="primary klein" id="spOk">Vorschau</button></div>`;
  $("#spOk").onclick = () => {
    const n = Number($("#spN").value), vSp = Number($("#spV").value);
    const daten_ = ($("#spKopf").checked ? zeilen.slice(1) : zeilen);
    let namen;
    if (vSp >= 0) namen = daten_.map((z) => ({ nachname: String(z[n] ?? "").trim(), vorname: String(z[vSp] ?? "").trim() }));
    else namen = namenAusText(daten_.map((z) => String(z[n] ?? "")).join("\n"), "vn");
    zeigeImportVorschau(k, namen.filter((x) => x.nachname || x.vorname));
  };
}
function zeigeImportVorschau(k, namen) {
  const kdat = kd(k);
  const vorhanden = new Set(kdat.schueler.map((s) => (s.nachname + "|" + s.vorname).toLowerCase()));
  const el = $("#imVorschau");
  if (!namen.length) { el.innerHTML = `<div class="hinweis">Keine Namen erkannt.</div>`; return; }
  el.innerHTML = `<div class="bereich">Vorschau (${namen.length})</div>
    ${namen.map((x, i) => { const doppelt = vorhanden.has((x.nachname + "|" + x.vorname).toLowerCase());
      return `<label class="chk"><input type="checkbox" data-imi="${i}" ${doppelt ? "" : "checked"}><span>${esc(nameVoll(x))}${doppelt ? ' <span class="badge">schon vorhanden</span>' : ""}</span></label>`; }).join("")}
    <div class="zeile" style="margin-top:8px"><button class="primary klein" id="imUebern">Ausgewählte übernehmen</button></div>`;
  $("#imUebern").onclick = () => {
    const wahl = [...el.querySelectorAll("[data-imi]:checked")].map((c) => namen[Number(c.dataset.imi)]);
    wahl.forEach((x) => kdat.schueler.push({ id: uid(), vorname: x.vorname, nachname: x.nachname || x.vorname }));
    speichern(); toast(`${wahl.length} Schüler übernommen`); neuZeichnen(k);
  };
}

// ---------- Schülerbogen ----------
function renderSchuelerBogen(el, k, sid) {
  const kdat = kd(k); const s = kdat.schueler.find((x) => x.id === sid);
  if (!s) { ansicht.schuelerId = null; return renderSchuelerListe(el, k); }
  const sys = kdat.bewertung.system, sn = schnitte(kdat, sid), mi = mitarbeitInfo(kdat, sid);
  el.innerHTML = `
    <div class="zeile zwischen"><button class="klein" id="bZur">← Schülerliste</button>
      <div class="zeile"><button class="klein" id="bPdf">PDF-Bogen</button><button class="klein" id="bUm">Umbenennen</button><button class="klein gefahr" id="bDel">Löschen</button></div></div>
    <h3>${esc(nameVoll(s))}</h3>
    <div class="karte"><strong>Noten</strong>
      ${kdat.leistungen.length ? `<table class="mini-tab">${kdat.leistungen.map((l) => `<tr><td>${esc(datumKurz(l.datum))}</td><td>${esc(l.titel)} <span class="hinweis">${l.typ === "schriftlich" ? "schriftl." : "mündl."}${Number(l.gewicht) !== 1 ? " ×" + l.gewicht : ""}</span></td><td><b>${esc(kdat.noten[l.id]?.[sid] || "–")}</b></td></tr>`).join("")}</table>` : `<div class="hinweis">Noch keine Leistungen angelegt (Reiter „Noten“).</div>`}
      <div class="kennzahlen"><div><b>${sn.s != null ? komma(sn.s) : "–"}</b><span>Ø schriftlich</span></div><div><b>${sn.m != null ? komma(sn.m) : "–"}</b><span>Ø mündlich</span></div><div><b>${sn.ges != null ? komma(sn.ges) : "–"}</b><span>Gesamt (${sn.ges != null ? gerundet(sn.ges, sys) : "–"})</span></div></div>
    </div>
    <div class="karte"><strong>Mitarbeit</strong>
      <div class="hinweis">+ ${mi.plus} · o ${mi.null} · – ${mi.minus} · Hausaufgaben/Material vergessen: ${mi.ha}×</div>
      ${mi.vorschlag ? `<div class="hinweis">Vorschlag mündliche Note aus der Mitarbeit: <b>${mi.vorschlag}</b> (du entscheidest)</div>` : ""}
      <details><summary class="hinweis">Alle Einträge (${mi.alle.length})</summary>
        ${[...mi.alle].sort((a, b) => b.datum.localeCompare(a.datum)).map((e) => `<div class="punkt"><span class="hinweis">${esc(datumKurz(e.datum))}</span><span>${e.art === "mitarbeit" ? "Mitarbeit " + esc(e.wert) : e.art === "ha" ? "HA/Material vergessen" : "Notiz: " + esc(e.text)}</span><button class="klein" data-edel="${e.id}">✕</button></div>`).join("")}
      </details></div>
    <div class="karte"><strong>Beobachtungen</strong>
      <div class="zeile" style="margin-top:8px"><input type="date" id="bDat" value="${heuteISO()}" style="width:auto"></div>
      <textarea id="bText" placeholder="z. B. bringt sich in Diskussionen deutlich mehr ein" style="min-height:70px;margin-top:8px"></textarea>
      <div class="zeile" style="margin-top:8px"><button class="primary klein" id="bAdd">Notiz speichern</button></div>
      ${mi.notizen.map((n) => `<div class="punkt"><span class="hinweis">${esc(datumKurz(n.datum))}</span><span>${esc(n.text)}</span><button class="klein" data-edel="${n.id}">✕</button></div>`).join("")}
    </div>`;
  $("#bZur").onclick = () => { ansicht.schuelerId = null; neuZeichnen(k); };
  $("#bPdf").onclick = () => pdfBoegen(k, [s]).catch((e) => toast(e.message, 6000));
  $("#bUm").onclick = () => {
    const vor = prompt("Vorname", s.vorname); if (vor === null) return;
    const nach = prompt("Nachname", s.nachname); if (nach === null) return;
    s.vorname = vor.trim(); s.nachname = nach.trim() || s.nachname; speichern(); neuZeichnen(k);
  };
  $("#bDel").onclick = () => {
    if (!confirm(`${nameVoll(s)} mit allen Noten und Notizen löschen?`)) return;
    kdat.schueler = kdat.schueler.filter((x) => x.id !== sid);
    kdat.eintraege = kdat.eintraege.filter((x) => x.sid !== sid);
    Object.values(kdat.noten).forEach((n) => delete n[sid]);
    ansicht.schuelerId = null; speichern(); neuZeichnen(k);
  };
  $("#bAdd").onclick = () => {
    const t = $("#bText").value.trim(); if (!t) return toast("Bitte Text eingeben.");
    kdat.eintraege.push({ id: uid(), sid, datum: $("#bDat").value || heuteISO(), art: "notiz", text: t });
    speichern(); neuZeichnen(k);
  };
  el.querySelectorAll("[data-edel]").forEach((b) => (b.onclick = () => {
    if (!confirm("Eintrag löschen?")) return;
    kdat.eintraege = kdat.eintraege.filter((x) => x.id !== b.dataset.edel); speichern(); neuZeichnen(k);
  }));
}

// ---------- Noten ----------
function renderNoten(el, k) {
  const kdat = kd(k); const sys = kdat.bewertung.system;
  const ls = [...kdat.leistungen].sort((a, b) => (a.datum || "").localeCompare(b.datum || ""));
  const schueler = sortiert(kdat.schueler);
  el.innerHTML = `
    <div class="karte">
      <div class="zeile">
        <select id="nSys" style="width:auto"><option value="noten">Noten 1–6</option><option value="punkte">Punkte 0–15</option></select>
        <span class="hinweis">schriftlich</span><input id="nAnt" type="number" min="0" max="100" step="5" value="${kdat.bewertung.anteilSchriftlich}" style="width:70px"><span class="hinweis">% · mündlich ${100 - kdat.bewertung.anteilSchriftlich} %</span>
      </div>
      <div class="zeile" style="margin-top:8px">
        <button class="klein primary" id="nNeu">+ Leistung</button>
        <button class="klein" id="nXls">Excel</button><button class="klein" id="nPdf">PDF Übersicht</button><button class="klein" id="nBoegen">PDF Schülerbögen</button>
      </div>
      <div id="nForm"></div>
    </div>
    ${!schueler.length ? `<div class="karte leer">Lege zuerst im Reiter „Schüler“ die Klasse an.</div>` : `
    <div class="tabellenrahmen"><table class="notentab">
      <thead><tr><th class="name">Name</th>${ls.map((l) => `<th data-ledit="${l.id}" title="Zum Bearbeiten tippen">${esc(l.titel)}<br><span>${esc(datumKurz(l.datum))} · ${l.typ === "schriftlich" ? "S" : "M"}${Number(l.gewicht) !== 1 ? " ×" + l.gewicht : ""}</span></th>`).join("")}
        <th>Ø S</th><th>Ø M</th><th>Gesamt</th></tr></thead>
      <tbody>${schueler.map((s) => { const sn = schnitte(kdat, s.id);
        return `<tr data-srow="${s.id}"><td class="name">${esc(nameVoll(s))}</td>${ls.map((l) => {
          const w = kdat.noten[l.id]?.[s.id] ?? "";
          return `<td><input class="ni" data-l="${l.id}" data-s="${s.id}" value="${esc(w)}" inputmode="${sys === "punkte" ? "numeric" : "text"}"></td>`;
        }).join("")}<td class="sv">${komma(sn.s)}</td><td class="mv">${komma(sn.m)}</td><td class="gv"><b>${komma(sn.ges)}</b>${sn.ges != null ? ` (${gerundet(sn.ges, sys)})` : ""}</td></tr>`;
      }).join("")}</tbody></table></div>
    <div class="hinweis">Eingabe: ${sys === "punkte" ? "Punkte 0–15" : "1–6, Tendenzen mit + oder – (z. B. 2+, 3-)"}. Gesamtnote in Klammern ist ein gerundeter Vorschlag.</div>`}`;
  $("#nSys").value = sys;
  $("#nSys").onchange = (e) => {
    if (kdat.leistungen.length && !confirm("Bewertungssystem wechseln? Bereits eingetragene Werte bleiben stehen und müssen ggf. angepasst werden.")) { e.target.value = sys; return; }
    kdat.bewertung.system = e.target.value; speichern(); neuZeichnen(k);
  };
  $("#nAnt").onchange = (e) => { kdat.bewertung.anteilSchriftlich = Math.max(0, Math.min(100, Number(e.target.value) || 0)); speichern(); neuZeichnen(k); };
  $("#nNeu").onclick = () => leistungFormular(k, null);
  el.querySelectorAll("[data-ledit]").forEach((th) => (th.onclick = () => leistungFormular(k, kdat.leistungen.find((l) => l.id === th.dataset.ledit))));
  $("#nXls").onclick = () => exportExcel(k).catch((e) => toast(e.message, 6000));
  $("#nPdf").onclick = () => pdfUebersicht(k).catch((e) => toast(e.message, 6000));
  $("#nBoegen").onclick = () => pdfBoegen(k, sortiert(kdat.schueler)).catch((e) => toast(e.message, 6000));
  el.querySelectorAll("input.ni").forEach((inp) => (inp.onchange = () => {
    const t = inp.value.trim(); const v = notenWert(t, kdat.bewertung.system);
    if (t && isNaN(v)) { inp.classList.add("fehler"); toast("Ungültiger Wert: " + t); return; }
    inp.classList.remove("fehler");
    (kdat.noten[inp.dataset.l] = kdat.noten[inp.dataset.l] || {});
    if (t) kdat.noten[inp.dataset.l][inp.dataset.s] = t; else delete kdat.noten[inp.dataset.l][inp.dataset.s];
    speichern();
    const tr = inp.closest("tr"); const sn = schnitte(kdat, inp.dataset.s);
    $(".sv", tr).textContent = komma(sn.s); $(".mv", tr).textContent = komma(sn.m);
    $(".gv", tr).innerHTML = `<b>${komma(sn.ges)}</b>${sn.ges != null ? ` (${gerundet(sn.ges, kdat.bewertung.system)})` : ""}`;
  }));
}
function leistungFormular(k, l) {
  const kdat = kd(k); const neu = !l;
  l = l || { titel: "", datum: heuteISO(), typ: "schriftlich", gewicht: 1 };
  $("#nForm").innerHTML = `<div class="vorschlag">
    <label>Bezeichnung</label><input id="lT" value="${esc(l.titel)}" placeholder="z. B. Klassenarbeit 1, Test, Referat, mündlich 1. Hj.">
    <div class="zeile"><div style="flex:1"><label>Datum</label><input id="lD" type="date" value="${esc(l.datum)}"></div>
      <div style="flex:1"><label>Art</label><select id="lA"><option value="schriftlich">schriftlich</option><option value="muendlich">mündlich</option></select></div>
      <div style="flex:1"><label>Gewicht</label><input id="lG" type="number" min="0.5" max="5" step="0.5" value="${l.gewicht}"></div></div>
    <div class="zeile" style="margin-top:8px"><button class="primary klein" id="lOk">${neu ? "Anlegen" : "Speichern"}</button><button class="klein" id="lAbbr">Abbrechen</button>
      ${neu ? "" : `<button class="klein gefahr" id="lDel">Leistung löschen</button>`}</div></div>`;
  $("#lA").value = l.typ;
  $("#lAbbr").onclick = () => ($("#nForm").innerHTML = "");
  $("#lOk").onclick = () => {
    const titel = $("#lT").value.trim(); if (!titel) return toast("Bitte eine Bezeichnung eingeben.");
    Object.assign(l, { titel, datum: $("#lD").value, typ: $("#lA").value, gewicht: Number($("#lG").value) || 1 });
    if (neu) { l.id = uid(); kdat.leistungen.push(l); }
    speichern(); neuZeichnen(k);
  };
  if (!neu) $("#lDel").onclick = () => {
    if (!confirm(`„${l.titel}“ mit allen eingetragenen Noten löschen?`)) return;
    kdat.leistungen = kdat.leistungen.filter((x) => x.id !== l.id); delete kdat.noten[l.id]; speichern(); neuZeichnen(k);
  };
}

// ---------- Mitarbeit ----------
function renderMitarbeit(el, k) {
  const kdat = kd(k);
  const tag = ansicht.mDatum || heuteISO();
  const schueler = sortiert(kdat.schueler);
  el.innerHTML = `
    <div class="karte"><div class="zeile zwischen">
      <div class="zeile"><span class="hinweis">Stunde vom</span><input type="date" id="mDat" value="${tag}" style="width:auto"></div>
      <button class="klein" id="mUndo">↶ Rückgängig</button></div>
      <div class="hinweis" style="margin-top:4px">Tippe + / o / – für die Mitarbeit, „HA“ für vergessene Hausaufgaben oder Material, ✎ für eine Notiz.</div></div>
    ${!schueler.length ? `<div class="karte leer">Lege zuerst im Reiter „Schüler“ die Klasse an.</div>` :
    `<div class="karte">${schueler.map((s) => {
      const heute = kdat.eintraege.filter((e) => e.sid === s.id && e.datum === tag);
      const marken = heute.map((e) => e.art === "mitarbeit" ? e.wert : e.art === "ha" ? "HA" : "✎").join(" ");
      return `<div class="mzeile"><div class="mname">${esc(nameVoll(s))}<div class="hinweis">${esc(marken) || "&nbsp;"}</div></div>
        <div class="mknoepfe"><button data-m="+" data-s="${s.id}" class="mp">+</button><button data-m="o" data-s="${s.id}">o</button><button data-m="-" data-s="${s.id}" class="mm">–</button>
        <button data-m="ha" data-s="${s.id}">HA</button><button data-m="notiz" data-s="${s.id}">✎</button></div></div>`;
    }).join("")}</div>`}`;
  $("#mDat").onchange = (e) => { ansicht.mDatum = e.target.value; neuZeichnen(k); };
  $("#mUndo").onclick = () => {
    const letzte = ansicht.mLetzte?.pop(); if (!letzte) return toast("Nichts zum Rückgängigmachen.");
    kdat.eintraege = kdat.eintraege.filter((x) => x.id !== letzte); speichern(); neuZeichnen(k);
  };
  el.querySelectorAll("[data-m]").forEach((b) => (b.onclick = () => {
    const art = b.dataset.m; const e = { id: uid(), sid: b.dataset.s, datum: tag };
    if (art === "notiz") { const t = prompt("Notiz"); if (!t || !t.trim()) return; Object.assign(e, { art: "notiz", text: t.trim() }); }
    else if (art === "ha") e.art = "ha";
    else Object.assign(e, { art: "mitarbeit", wert: art });
    kdat.eintraege.push(e); (ansicht.mLetzte = ansicht.mLetzte || []).push(e.id);
    speichern();
    const y = window.scrollY; neuZeichnen(k); window.scrollTo(0, y);
  }));
}

// ---------- Export ----------
function tabellenDaten(k) {
  const kdat = kd(k); const sys = kdat.bewertung.system;
  const ls = [...kdat.leistungen].sort((a, b) => (a.datum || "").localeCompare(b.datum || ""));
  const kopf = ["Nachname", "Vorname", ...ls.map((l) => `${l.titel} (${datumKurz(l.datum)}, ${l.typ === "schriftlich" ? "S" : "M"}${Number(l.gewicht) !== 1 ? ", ×" + l.gewicht : ""})`),
    "Ø schriftlich", "Ø mündlich", "Gesamt", "Vorschlag", "Mitarbeit +", "Mitarbeit o", "Mitarbeit –", "HA vergessen"];
  const zeilen = sortiert(kdat.schueler).map((s) => {
    const sn = schnitte(kdat, s.id), mi = mitarbeitInfo(kdat, s.id);
    const r2 = (x) => (x == null ? "" : Math.round(x * 100) / 100);
    return [s.nachname, s.vorname, ...ls.map((l) => kdat.noten[l.id]?.[s.id] ?? ""), r2(sn.s), r2(sn.m), r2(sn.ges), sn.ges != null ? gerundet(sn.ges, sys) : "", mi.plus, mi.null, mi.minus, mi.ha];
  });
  return { kdat, sys, ls, kopf, zeilen };
}
async function exportExcel(k) {
  await bibliothek("xlsx");
  const { kdat, sys, kopf, zeilen } = tabellenDaten(k);
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet([kopf, ...zeilen]);
  ws["!cols"] = kopf.map((h, i) => ({ wch: i < 2 ? 16 : Math.min(28, Math.max(9, String(h).length * 0.8)) }));
  XLSX.utils.book_append_sheet(wb, ws, "Noten");
  const name = Object.fromEntries(kdat.schueler.map((s) => [s.id, s]));
  const eintr = [...kdat.eintraege].sort((a, b) => a.datum.localeCompare(b.datum))
    .map((e) => [e.datum, name[e.sid]?.nachname || "", name[e.sid]?.vorname || "", e.art === "mitarbeit" ? "Mitarbeit" : e.art === "ha" ? "HA/Material vergessen" : "Notiz", e.art === "mitarbeit" ? e.wert : e.text || ""]);
  const ws2 = XLSX.utils.aoa_to_sheet([["Datum", "Nachname", "Vorname", "Art", "Wert / Notiz"], ...eintr]);
  ws2["!cols"] = [{ wch: 11 }, { wch: 16 }, { wch: 14 }, { wch: 20 }, { wch: 60 }];
  XLSX.utils.book_append_sheet(wb, ws2, "Mitarbeit & Notizen");
  const ws3 = XLSX.utils.aoa_to_sheet([["Klasse", k.name], ["Schuljahr", k.schuljahr || ""], ["Bewertung", sys === "punkte" ? "Punkte 0–15" : "Noten 1–6 (+/– = 0,3)"],
    ["Anteil schriftlich", kdat.bewertung.anteilSchriftlich + " %"], ["Anteil mündlich", 100 - kdat.bewertung.anteilSchriftlich + " %"], ["Exportiert am", new Date().toLocaleString("de-DE")]]);
  XLSX.utils.book_append_sheet(wb, ws3, "Info");
  XLSX.writeFile(wb, `Noten_${dateiname(k.name)}_${heuteISO()}.xlsx`);
}
async function pdfUebersicht(k) {
  const jsPDF = await pdfBibliothek();
  const { kdat, sys, kopf, zeilen } = tabellenDaten(k);
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  doc.setFontSize(14); doc.text(`Notenübersicht Ethik – Klasse ${k.name}`, 14, 15);
  doc.setFontSize(9);
  doc.text(`${k.schuljahr || ""} · ${sys === "punkte" ? "Punkte 0–15" : "Noten 1–6"} · schriftlich ${kdat.bewertung.anteilSchriftlich} % / mündlich ${100 - kdat.bewertung.anteilSchriftlich} % · Stand ${new Date().toLocaleDateString("de-DE")}`, 14, 21);
  doc.autoTable({ startY: 26, head: [kopf], body: zeilen.map((z) => z.map((c) => (typeof c === "number" ? String(c).replace(".", ",") : c))),
    styles: { fontSize: 7.5, cellPadding: 1.5 }, headStyles: { fillColor: FARBE_PDF.haupt, fontSize: 7 }, alternateRowStyles: { fillColor: FARBE_PDF.grund } });
  doc.save(`Notenuebersicht_${dateiname(k.name)}_${heuteISO()}.pdf`);
}
async function pdfBoegen(k, schuelerListe) {
  if (!schuelerListe.length) throw new Error("Keine Schüler vorhanden.");
  const jsPDF = await pdfBibliothek();
  const kdat = kd(k); const sys = kdat.bewertung.system;
  const ls = [...kdat.leistungen].sort((a, b) => (a.datum || "").localeCompare(b.datum || ""));
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  schuelerListe.forEach((s, i) => {
    if (i) doc.addPage();
    const sn = schnitte(kdat, s.id), mi = mitarbeitInfo(kdat, s.id);
    doc.setFontSize(15); doc.text(nameVoll(s), 14, 16);
    doc.setFontSize(9); doc.text(`Ethik · Klasse ${k.name} · ${k.schuljahr || ""} · Stand ${new Date().toLocaleDateString("de-DE")}`, 14, 22);
    doc.autoTable({ startY: 28, head: [["Datum", "Leistung", "Art", "Gewicht", "Note"]],
      body: ls.map((l) => [datumKurz(l.datum), l.titel, l.typ === "schriftlich" ? "schriftlich" : "mündlich", String(l.gewicht).replace(".", ","), kdat.noten[l.id]?.[s.id] || "–"]),
      styles: { fontSize: 9 }, headStyles: { fillColor: FARBE_PDF.haupt } });
    let y = doc.lastAutoTable.finalY + 8;
    doc.setFontSize(10);
    doc.text(`Ø schriftlich: ${sn.s != null ? komma(sn.s) : "–"}    Ø mündlich: ${sn.m != null ? komma(sn.m) : "–"}    Gesamt: ${sn.ges != null ? komma(sn.ges) + " (" + gerundet(sn.ges, sys) + ")" : "–"}`, 14, y);
    y += 6;
    doc.text(`Mitarbeit: + ${mi.plus} · o ${mi.null} · – ${mi.minus}    Hausaufgaben/Material vergessen: ${mi.ha}×${mi.vorschlag ? "    Vorschlag mündl.: " + mi.vorschlag : ""}`, 14, y);
    doc.autoTable({ startY: y + 6, head: [["Datum", "Beobachtung / Notiz"]],
      body: mi.notizen.length ? [...mi.notizen].reverse().map((n) => [datumKurz(n.datum), n.text]) : [["", "keine Notizen"]],
      styles: { fontSize: 9 }, columnStyles: { 0: { cellWidth: 24 } }, headStyles: { fillColor: FARBE_PDF.haupt } });
  });
  const name = schuelerListe.length === 1 ? `Bogen_${dateiname(nameVoll(schuelerListe[0]))}` : `Schuelerboegen_${dateiname(k.name)}`;
  doc.save(`${name}_${heuteISO()}.pdf`);
}

// ---------- Einbindung in die bestehende App ----------
const _renderBasis = render;
render = function () {
  // Schülerdaten gelöschter Klassen mitlöschen
  if (daten.klassenDaten) {
    const ids = new Set(daten.klassen.map((k) => k.id));
    let geaendert = false;
    Object.keys(daten.klassenDaten).forEach((id) => { if (!ids.has(id)) { delete daten.klassenDaten[id]; geaendert = true; } });
    if (geaendert) speichern();
  }
  return _renderBasis();
};
const _renderEinstellungenBasis = renderEinstellungen;
renderEinstellungen = function (v) {
  _renderEinstellungenBasis(v);
  v.querySelectorAll(".hinweis").forEach((h) => { if (/^Version /.test(h.textContent)) h.textContent = "Version " + APP_VERSION_ANZEIGE; });
  v.insertAdjacentHTML("beforeend", `<div class="karte"><strong>Schülerdaten</strong><div class="hinweis">Namen, Noten und Notizen bleiben auf deinen Geräten und in deinem OneDrive. Sie werden nicht an die KI gesendet. Bitte kläre mit deiner Schule, ob die Speicherung auf privaten Geräten erlaubt ist.</div></div>`);
};
