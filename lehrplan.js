// Lehrplandaten Ethikunterricht Sachsen-Anhalt
// Quelle: Landesinstitut für Schulqualität und Lehrerbildung Sachsen-Anhalt (LISA),
// Fachlehrpläne Ethikunterricht Sekundarschule und Gymnasium, Lizenz CC BY-SA.
// Die "fokus"-Texte sind Kurzbeschreibungen, keine wörtlichen Lehrplanzitate.
// HINWEIS: Gymnasium-Daten beruhen auf der Fassung 2016; bitte mit der angepassten
// Fassung vom 01.08.2022 abgleichen (in der App unter "Lehrplan" bearbeitbar ab v0.2).

const LEHRPLAENE = {
  sek: {
    name: "Ethikunterricht Sekundarschule",
    stand: "01.08.2019",
    quelle: "Fachlehrplan Ethikunterricht Sekundarschule Sachsen-Anhalt (LISA), CC BY-SA 3.0",
    kompetenzbereiche: [
      "Differenzierendes Wahrnehmen",
      "Verstehen und Deuten",
      "Untersuchen und Zergliedern",
      "Denken in Gegensätzen",
      "Kreatives Denken"
    ],
    baender: {
      "5/6": [
        { id: "sek56-glueck", titel: "Glück", fokus: "Vielfalt und Individualität von Glücksvorstellungen" },
        { id: "sek56-freiheit", titel: "Freiheit", fokus: "Freiheit und Vernunft" },
        { id: "sek56-verantwortung", titel: "Verantwortung", fokus: "Formen und Motive der Verantwortungsübernahme" },
        { id: "sek56-gerechtigkeit", titel: "Gerechtigkeit", fokus: "Maßstäbe gerechter Verteilung" },
        { id: "sek56-glaube", titel: "Glaube", fokus: "Bedeutung von Religiosität im Leben von Menschen" },
        { id: "sek56-lebensgestaltung", titel: "Lebensgestaltung", fokus: "Wert sozialer Beziehungen" },
        { id: "sek56-nmt", titel: "Natur – Mensch – Technik", fokus: "Verhältnis von Mensch und Natur" }
      ],
      "7/8": [
        { id: "sek78-glueck", titel: "Glück", fokus: "Glücksversprechen kritisch prüfen" },
        { id: "sek78-freiheit", titel: "Freiheit", fokus: "Eigene Freiheit und Freiheit der anderen" },
        { id: "sek78-verantwortung", titel: "Verantwortung", fokus: "Eigenverantwortung in sozialen Zusammenhängen" },
        { id: "sek78-gerechtigkeit", titel: "Gerechtigkeit", fokus: "Unterschiedliche Gerechtigkeitsvorstellungen" },
        { id: "sek78-glaube", titel: "Glaube", fokus: "Religionen und ihre Deutungen menschlicher Existenz" },
        { id: "sek78-lebensgestaltung", titel: "Lebensgestaltung", fokus: "Liebe und Sexualität" },
        { id: "sek78-nmt", titel: "Natur – Mensch – Technik", fokus: "Chancen und Grenzen von Medien" }
      ],
      "9/10": [
        { id: "sek910-glueck", titel: "Glück", fokus: "Zusammenhang von Glück und Moral" },
        { id: "sek910-freiheit", titel: "Freiheit", fokus: "Individuelle Freiheit als Grundlage und Anspruch der Menschenwürde" },
        { id: "sek910-verantwortung", titel: "Verantwortung", fokus: "Individuelle Verantwortung in gesellschaftlichen Zusammenhängen" },
        { id: "sek910-gerechtigkeit", titel: "Gerechtigkeit", fokus: "Soziale Probleme unter dem Aspekt der Gerechtigkeit" },
        { id: "sek910-glaube", titel: "Glaube", fokus: "Sinnstiftung durch Religion, religiöse Verzerrungen, quasireligiöse Fremdbestimmung" },
        { id: "sek910-lebensgestaltung", titel: "Lebensgestaltung", fokus: "Endlichkeit des Lebens" },
        { id: "sek910-nmt", titel: "Natur – Mensch – Technik", fokus: "Veränderung der menschlichen Natur durch medizinische Entwicklungen" }
      ]
    },
    bandFuer(jg) {
      if (jg <= 6) return "5/6";
      if (jg <= 8) return "7/8";
      return "9/10";
    }
  },

  gym: {
    name: "Ethikunterricht Gymnasium",
    stand: "2016 (Anpassung 01.08.2022 prüfen)",
    quelle: "Fachlehrplan Ethikunterricht Gymnasium Sachsen-Anhalt (LISA), CC BY-SA 3.0",
    kompetenzbereiche: [
      "Phänomenologische Kompetenz",
      "Hermeneutische Kompetenz",
      "Analytische Kompetenz",
      "Dialektische Kompetenz",
      "Spekulative Kompetenz"
    ],
    baender: {
      "5/6": [
        { id: "gym56-menschenbild", titel: "Ethik und Menschenbild: Moralische Gefühle und seelische Bedürfnisse darlegen", fokus: "Empathie, Empörung, seelische Grundbedürfnisse" },
        { id: "gym56-freiheit", titel: "Freiheit und Abhängigkeit: Zwischenmenschliche Konflikte auswerten", fokus: "Konfliktdynamik, Strategien, guter Kompromiss" },
        { id: "gym56-wahrheit", titel: "Wahrheit und Erkenntnis: Ursprünge des Philosophierens charakterisieren", fokus: "Staunen und Zweifel, Mythos und Logos, Sokrates" },
        { id: "gym56-moralphil", titel: "Moralphilosophie: Werte und Tugenden beurteilen", fokus: "Moralische Urteile, Tugenden, Goldene Regel" },
        { id: "gym56-recht", titel: "Recht und Gerechtigkeit: Verteilungsmaßstäbe problematisieren", fokus: "Verteilungsgerechtigkeit, Gleichbehandlung, Kinderrechte" },
        { id: "gym56-angewandt", titel: "Angewandte Ethik: Verantwortung für die Umwelt erläutern", fokus: "Eingriffe in die Natur, Ehrfurcht vor dem Leben (Schweitzer)" },
        { id: "gym56-glueck", titel: "Glück und Lebenssinn: Glücksvorstellungen untersuchen", fokus: "Bilder vom guten Leben, Aristoteles' Lebensformen" },
        { id: "gym56-religion", titel: "Religion und Weltanschauung: Religiöse Sinnangebote charakterisieren", fokus: "Judentum, Christentum, Islam; Religion und Religiosität" }
      ],
      "7/8": [
        { id: "gym78-menschenbild", titel: "Ethik und Menschenbild: Herkunft und Bestimmung des Menschen reflektieren", fokus: "Mensch als Vernunftwesen, Humanismus, Schöpfungserzählungen" },
        { id: "gym78-freiheit", titel: "Freiheit und Abhängigkeit: Soziale Beziehungen untersuchen", fokus: "Autonomie und Zugehörigkeit, Familie, Freundschaft, Toleranz" },
        { id: "gym78-wahrheit", titel: "Wahrheit und Erkenntnis: Moralische Urteile problematisieren", fokus: "Erkenntnisquellen, Fehlschlüsse, Skepsis" },
        { id: "gym78-moralphil", titel: "Moralphilosophie: Pflicht und Nutzen erörtern", fokus: "Deontologie und Teleologie, Dilemmata" },
        { id: "gym78-recht", titel: "Recht und Gerechtigkeit: Strafgerechtigkeit diskutieren", fokus: "Strafzwecke, Vergeltung und Vergebung" },
        { id: "gym78-angewandt", titel: "Angewandte Ethik: Verantwortung in der Gesellschaft erörtern", fokus: "Individuelle und kollektive Verantwortung, Medien, Ökologie" },
        { id: "gym78-glueck", titel: "Glück und Lebenssinn: Das Streben nach Lust beurteilen", fokus: "Epikur, Mill, Konsumgesellschaft" },
        { id: "gym78-religion", titel: "Religion und Weltanschauung: Erlösungsvorstellungen der Weltreligionen charakterisieren", fokus: "Erlösungskonzepte, symbolische religiöse Sprache" }
      ],
      "9": [
        { id: "gym9-freiheit", titel: "Freiheit und Abhängigkeit: Gewissensmodelle interpretieren", fokus: "Gewissen bei Freud, Fromm und in der Tradition" },
        { id: "gym9-moralphil", titel: "Moralphilosophie: Praktische Diskurse analysieren", fokus: "Diskursethik, sokratisches Gespräch" },
        { id: "gym9-angewandt", titel: "Angewandte Ethik: Liebe als Ideal und als Forderung diskutieren", fokus: "Romantische Liebe, Selbstliebe, Nächstenliebe" },
        { id: "gym9-religion", titel: "Religion und Weltanschauung: Religiöse Ethik problematisieren", fokus: "Fundamentalismus, religiöse und universale Moral" }
      ],
      "10": [
        { id: "gym10-menschenbild", titel: "Ethik und Menschenbild: Die Würde des Menschen erläutern", fokus: "Menschenwürde, Menschenrechte, Kants Selbstzweckformel" },
        { id: "gym10-wahrheit", titel: "Wahrheit und Erkenntnis: Wirklichkeitsauffassungen problematisieren", fokus: "Medienwirklichkeit, Höhlengleichnis, Konstruktivismus" },
        { id: "gym10-recht", titel: "Recht und Gerechtigkeit: Den Fairness-Gedanken darstellen", fokus: "Chancengleichheit, Menschenrechte, Generationengerechtigkeit" },
        { id: "gym10-glueck", titel: "Glück und Lebenssinn: Kontingenzerfahrungen reflektieren", fokus: "Sinn angesichts der Endlichkeit, Glückstheorien" }
      ],
      "11/12": [
        { id: "gym1112-menschenbild", titel: "Ethik und Menschenbild: Die moralische Natur des Menschen problematisieren", fokus: "Ambivalenz der Moral, Weltoffenheit, Entfremdung" },
        { id: "gym1112-freiheit", titel: "Freiheit und Abhängigkeit: Das Determinismusproblem erörtern", fokus: "Willensfreiheit, Selbstbestimmung" },
        { id: "gym1112-wahrheit", titel: "Wahrheit und Erkenntnis: Methodisch philosophieren", fokus: "Begriff und Erfahrung, Kants Wende, Sprache" },
        { id: "gym1112-moralphil", titel: "Moralphilosophie: Ethische Theorien prüfen", fokus: "Normative Theorien, Relativismus, Nihilismus" },
        { id: "gym1112-recht", titel: "Recht und Gerechtigkeit: Fragen der Rechtsgeltung prüfen", fokus: "Naturrecht, Rechtspositivismus, Widerstandsrecht, Rawls" },
        { id: "gym1112-angewandt", titel: "Angewandte Ethik: Neue Verantwortungsfragen diskutieren", fokus: "Technikfolgen, Grenzen des Wachstums, Nachhaltigkeit" },
        { id: "gym1112-glueck", titel: "Glück und Lebenssinn: Anleitungen zu einem geglückten Leben reflektieren", fokus: "Leistungskultur, Stoa, Existenzialismus, Montaigne" },
        { id: "gym1112-religion", titel: "Religion und Weltanschauung: Religion aus philosophischer Sicht untersuchen", fokus: "Gottesbegriff, Theodizee, Religionskritik, Religionsfreiheit" }
      ]
    },
    bandFuer(jg) {
      if (jg <= 6) return "5/6";
      if (jg <= 8) return "7/8";
      if (jg === 9) return "9";
      if (jg === 10) return "10";
      return "11/12";
    }
  }
};
