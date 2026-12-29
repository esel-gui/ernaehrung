# Private Ernährungs-App

PWA ohne Server, Daten liegen lokal (IndexedDB). Update: alle Dateien ersetzen, vorher Backup exportieren.
Neue Version: VERSION in `app.js` und CACHE in `sw.js` erhöhen, neue Dateien in `FILES` eintragen.

## Aufbau
`app.js` Navigation · `db.js` Datenbank · `backup.js` Export/Import · `units.js`, `nutrition.js` Berechnung ·
`foods.js`, `recipes.js`, `diary.js`, `goals.js`, `trends.js` Ansichten · `off.js`, `online.js`, `scanner.js` Open Food Facts und Scanner

## Quellen
BLS 4.0, Max Rubner-Institut (2025), CC BY 4.0, DOI 10.25826/Data20251217-134202-0 (gekürzt, umgerechnet) ·
Open Food Facts (ODbL) · zxing-wasm (MIT, siehe Lizenzdatei)

## Änderungen
- 0.21 Hell/Dunkel wählbar, ein Profilblock, neue Leiste mit Symbolen, neue Seite „Mahlzeiten bearbeiten“, Symbole in Menüs, Links als Knöpfe
- 0.20 Richtwert je Mahlzeit (30/40/25/5 %) mit Fortschrittsring
- 0.19 Akzentfarbe frei wählbar, Name mit Begrüßung, Profil mit Gewichtsverlauf, Animationen abschaltbar, Mahlzeit-Symbole, Gewicht in 0,1-Schritten
- 0.18 Neue Seite zum Eintragen mit „Mehr“-Menü, Schnell hinzufügen und Mahlzeit erstellen; neue Wassergläser, Waage und Notiz-Symbol; Sportsymbole; Kalender, Diagrammauswahl und Einstellungen überarbeitet
- 0.17 Lebensmittel, Rezepte, Trends und Einstellungen neu; eigene Menüs und Kalender; Wassergläser; Animationen
- 0.16 Neugestaltung: warme Farben hell und dunkel, schwebende Navigation unten (auch iPad), neues Tagebuch mit aufklappbaren Inseln
- 0.15 Kein Defizit bei Untergewicht oder erreichtem Zielgewicht, strengere Backup-Prüfung, Zutaten s7/s8 ergänzt, Zieldatum beim Verlassen zurückgesetzt
- 0.1 Grundgerüst, offline · 0.2 Datenbank, Backup · 0.3 Lebensmittel, BLS · 0.4 Scanner, Open Food Facts
- 0.5 Tagebuch · 0.6 Navigation, Mahlzeiten, Wasser · 0.7 Kalorienziel, Gewicht, Trends
- 0.8 Aktivitäten, Makroverteilung · 0.9 Rezepte · 0.10 Rezeptvorschläge
- 0.14 Bildoptionen durch Antippen des Bildes
- 0.13 Vorschau für Vorschläge, Bilder nachträglich ändern
- 0.12 Rezeptkarten mit Foto (s1.jpg bis s9.jpg) und Makros
- 0.11 Kalender, häufig verwendet, Kategorien, Datenschutz, Zielgewicht im Verlauf
