# LehrerApp v0.1 – Einrichtung

Die App ist eine installierbare Web-App (PWA). Sie läuft auf Windows (Edge/Chrome) und Android (Chrome).
Einrichtung einmalig, ca. 30 Minuten.

## Schritt 1: App ins Internet stellen (GitHub Pages, kostenlos)

Für die Microsoft-Anmeldung braucht die App eine feste https-Adresse.

1. Auf https://github.com ein kostenloses Konto anlegen.
2. Oben rechts **+ → New repository**. Name z. B. `lehrerapp`, **Public**, dann **Create repository**.
3. Auf **uploading an existing file** klicken und **alle Dateien aus dieser ZIP** (entpackt, inkl. Ordner `icons`) hineinziehen. **Commit changes**.
4. **Settings → Pages**: unter *Branch* `main` und `/ (root)` wählen, **Save**.
5. Nach 1–2 Minuten ist die App erreichbar unter
   `https://DEIN-NAME.github.io/lehrerapp/index.html`
   Diese Adresse brauchst du in Schritt 2 genau so.

Hinweis: Im Repository liegen nur die Programmdateien. Deine Daten, Schlüssel und Noten landen dort nie.

## Schritt 2: App bei Microsoft registrieren

1. https://entra.microsoft.com mit deinem privaten Microsoft-Konto öffnen.
   - Microsoft erlaubt neue App-Registrierungen nur in einem *Verzeichnis* (Mandant).
     Falls du keins hast, erzeugt ein kostenloses Azure-Konto (https://azure.microsoft.com/free) eins.
     Dabei kann eine Identitätsprüfung verlangt werden; die App-Registrierung selbst kostet nichts.
2. **Identität → Anwendungen → App-Registrierungen → Neue Registrierung**
   - Name: `LehrerApp`
   - Unterstützte Kontotypen: **Konten in einem beliebigen Organisationsverzeichnis und persönliche Microsoft-Konten**
   - Umleitungs-URI: Plattform **Single-Page-Anwendung (SPA)**, Adresse aus Schritt 1
     (z. B. `https://DEIN-NAME.github.io/lehrerapp/index.html`)
   - **Registrieren**
3. Auf der Übersichtsseite die **Anwendungs-ID (Client-ID)** kopieren.
4. **API-Berechtigungen → Berechtigung hinzufügen → Microsoft Graph → Delegierte Berechtigungen**:
   `Notes.ReadWrite`, `Files.ReadWrite.AppFolder`, `offline_access`, `User.Read`
   (Eine Administrator-Zustimmung ist für private Konten nicht nötig – du stimmst beim ersten Login selbst zu.)

## Schritt 3: KI-Schlüssel besorgen

1. https://console.anthropic.com öffnen, anmelden, Guthaben aufladen (z. B. 5 €).
2. **API Keys → Create Key**, Schlüssel kopieren (beginnt mit `sk-ant-`).
   Eine Zuordnung kostet je nach Länge des Entwurfs meist nur Bruchteile eines Cents bis wenige Cent.

## Schritt 4: App einrichten und installieren

1. Die Adresse aus Schritt 1 öffnen → **Einstellungen**:
   Client-ID und KI-Schlüssel eintragen → **Speichern**.
2. Oben **Mit Microsoft anmelden** → Konto wählen → Zugriff erlauben.
3. Installieren:
   - **Windows (Edge):** Menü „…“ → *Apps* → *Diese Website als App installieren*
   - **Android (Chrome):** Menü „⋮“ → *Zum Startbildschirm hinzufügen* / *App installieren*
4. Auf dem zweiten Gerät Schritt 4.1–4.3 wiederholen (Client-ID und Schlüssel je Gerät eintragen).
   Klassen und Zuordnungen kommen automatisch über dein OneDrive.

## Benutzung

- **Klassen:** Kachel antippen, um die Klasse zu öffnen. **+ Neue Klasse:** Name, Fach (Ethik = Blautöne, Sport = Rottöne), Zweig (Sek/Gym), Jahrgang, OneNote-Abschnitt wählen.
- **Klasse bearbeiten** und **Stundenplan bearbeiten** stehen in der Klasse unter *Stunden* ganz unten.
- **Planung (in der Klasse):** *+ Neue Sequenz* legt eine Reihe auf die nächsten freien Termine. Mehrere Themen lassen sich
  untereinander einfügen, je Zeile eins.
- **OneNote-Abschnitt einer Sequenz:** beim Anlegen oder unter *Sequenz bearbeiten* auswählen. Danach öffnet ein Tipp den Abschnitt
  in OneNote, und seine Seiten stehen in den Stunden der Sequenz als Entwurf zur Auswahl.
- **Ausfall:** Stunde öffnen → *Stunde fällt aus* → *Speichern*. Das Thema und alle folgenden rücken nach.
  Feste Termine (z. B. Klassenarbeiten) bleiben stehen, die nächste leere Stunde fängt die Verschiebung auf.
- In der Klasse erscheinen deine OneNote-Seiten. **KI-Zuordnung** → Vorschlag prüfen,
  bei Bedarf anpassen → **Bestätigen**. Nur bestätigte Zuordnungen zählen für die Abdeckung.
- **Text einfügen:** Stunden ohne OneNote erfassen (oder zum Ausprobieren vor der Microsoft-Einrichtung).
- **Neues anlegen:** In *To Do*, *Gespräche* und *Ideenspeicher* öffnet das gelbe Plus unten rechts die Eingabe.
- **Gespräche:** Das Plus hält kurz fest, mit wem, worum es ging und was vereinbart wurde. Outlook-Termine bis heute lassen sich im
  Kalender (Tag oder Woche) antippen und protokollieren. Alle Gespräche stehen auch im Kalender der App, in Outlook wird nichts geändert.
- **Ideenspeicher:** kurze Ideen als Text, Screenshots (am PC mit Strg+V einfügen), Handyfotos (Kamerasymbol auf der Kachel)
  und gesprochene Ideen bis 5 Minuten (Mikrofonsymbol), die als Text gespeichert werden. Dafür überträgt der Browser die Stimme
  an seinen Anbieter (Chrome: Google, Edge: Microsoft). Ohne Texterkennung, z. B. in Firefox, wird der Ton gespeichert. Bilder und Aufnahmen liegen als Dateien im App-Ordner
  deines OneDrive und sind nicht in *Sicherung herunterladen* enthalten.
- **Lehrplan:** Übersicht beider Fachlehrpläne.

## Gut zu wissen

- Die Microsoft-Anmeldung hält bei Web-Apps etwa 24 Stunden; danach einfach erneut anmelden.
- Datenschutz: Zur Zuordnung wird der Text des Stundenentwurfs an die KI geschickt.
  Bitte keine Schülernamen oder Noten in die Entwürfe schreiben.
- Lehrplan Gymnasium: Die Daten beruhen auf der Fassung 2016. Bitte mit der Fassung vom
  01.08.2022 abgleichen; Korrekturen baue ich gern in die nächste Version ein.
- Lehrplandaten: Fachlehrpläne Ethikunterricht Sachsen-Anhalt (LISA), Lizenz CC BY-SA.
  Die Kurzbeschreibungen in der App sind Zusammenfassungen.

## Neue Version einspielen

Neue ZIP entpacken und die Dateien im GitHub-Repository ersetzen (*Add file → Upload files*).
Die App aktualisiert sich beim nächsten Öffnen. Deine Daten bleiben erhalten.

## PC-Ansicht (ab Version 1.7)

Auf breiten Bildschirmen (ab 1000 px, z. B. Surface) zeigt die App links eine Seitenleiste, als Startseite eine Übersicht
(heutiger Unterricht, Aufgaben, Woche, kleiner Monatskalender) und Klassen zweispaltig: links die Stunden, rechts Planung, Schüler oder Lehrplan.
Die Seitenleiste lässt sich oben über das Symbol neben „LehrerApp“ zuklappen; dann bleiben nur die Symbole stehen.
Die Reihenfolge der Bereiche änderst du, indem du ein Symbol mit gedrückter Maustaste nach oben oder unten ziehst.
Am Handy bleibt alles wie bisher. Zurück zur alten Darstellung: **Einstellungen → Ansicht am PC → Klassisch**.
