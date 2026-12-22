// Lehrplandaten Ethikunterricht Sachsen-Anhalt
// Die Inhalte stehen in lehrplan-daten.json (ausgelesen aus den Fachlehrplänen):
// - Sekundarschule, Stand 01.08.2019
// - Gymnasium, Stand 01.08.2022
// Quelle: Ministerium für Bildung Sachsen-Anhalt / LISA, Lizenz CC BY-SA 3.0

let LEHRPLAENE = null;

const BAND_FUER = {
  sek: (jg) => (jg <= 6 ? "5/6" : jg <= 8 ? "7/8" : "9/10"),
  gym: (jg) => (jg <= 6 ? "5/6" : jg <= 8 ? "7/8" : jg === 9 ? "9" : jg === 10 ? "10" : "11/12")
};

async function ladeLehrplaene() {
  if (LEHRPLAENE) return LEHRPLAENE;
  const res = await fetch("lehrplan-daten.json");
  if (!res.ok) throw new Error("Lehrplandaten konnten nicht geladen werden (" + res.status + ")");
  const daten = await res.json();
  for (const [art, lp] of Object.entries(daten)) {
    lp.baender = {};
    lp.index = {}; // id -> {typ, obj, sp}
    for (const sp of lp.schwerpunkte) {
      sp.fokus = sp.leitsatz || "";
      (lp.baender[sp.band] = lp.baender[sp.band] || []).push(sp);
      lp.index[sp.id] = { typ: "sp", obj: sp, sp };
      sp.kompetenzen.forEach((k) => (lp.index[k.id] = { typ: "k", obj: k, sp }));
      sp.wissen.forEach((w) => (lp.index[w.id] = { typ: "w", obj: w, sp }));
    }
    lp.bandFuer = BAND_FUER[art];
  }
  LEHRPLAENE = daten;
  return daten;
}
