// LehrerApp v0.7 – Darstellung: Automatisch (wie das Gerät), Hell oder Dunkel
"use strict";

const APP_VERSION_V7 = "0.8.1";
function designHolen() { try { return localStorage.getItem("lehrerapp.design") || "auto"; } catch { return "auto"; } }
function designSetzen(wert) {
  try { if (wert === "auto") localStorage.removeItem("lehrerapp.design"); else localStorage.setItem("lehrerapp.design", wert); } catch {}
  if (wert === "auto") delete document.documentElement.dataset.design;
  else document.documentElement.dataset.design = wert;
}
designSetzen(designHolen());

const _renderEinstellungenV6 = renderEinstellungen;
renderEinstellungen = function (v) {
  _renderEinstellungenV6(v);
  v.querySelectorAll(".hinweis").forEach((h) => { if (/^Version /.test(h.textContent)) h.textContent = "Version " + APP_VERSION_V7; });
  v.querySelectorAll(":scope > h2").forEach((h) => { if (h.textContent.trim() === "Einstellungen") h.remove(); });
  const akt = designHolen();
  v.insertAdjacentHTML("afterbegin", `<div class="karte">
    <strong>Darstellung</strong>
    <div class="segment breit designwahl">${[["auto", "Automatisch"], ["hell", "Hell"], ["dunkel", "Dunkel"]].map(([w, t]) =>
      `<button data-design="${w}" class="${w === akt ? "aktiv" : ""}">${t}</button>`).join("")}</div>
    <div class="hinweis">„Automatisch“ folgt der Einstellung deines Handys bzw. Computers. Die Wahl gilt für dieses Gerät.</div>
  </div>`);
  v.querySelectorAll("button[data-design]").forEach((b) => (b.onclick = () => {
    designSetzen(b.dataset.design);
    v.querySelectorAll("button[data-design]").forEach((x) => x.classList.toggle("aktiv", x === b));
  }));
};
