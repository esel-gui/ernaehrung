# Übergabe: private Ernährungs-App (Stand v0.20)

## Auftrag an die nächste Sitzung
Nur die visuelle Gestaltung überarbeiten. Funktionen, Datenmodell und Backup-Format nicht ohne Zustimmung ändern.
Erst einen Entwurf für das Tagebuch zeigen und abstimmen, dann die App umstellen.
Sprache Deutsch, sachlich und knapp. Der Nutzer trifft die Entscheidungen. Nichts als getestet ausgeben, was nicht getestet wurde.

## Gestaltungsstand
- Akzentfarbe Petrol (vorläufig), Hell/Dunkel nach System
- Orientierung an YAZIO und anderen Tracking-Apps in Aufbau und Bedienung, keine Kopie von Grafiken oder Fotos
- Nutzer findet Rechner und Kalorienring gelungen; genaue Vorlieben folgen noch
- Gestaltung liegt in `app.css`; ein Teil des Aufbaus steckt als HTML in den Ansichts-Dateien (`diary.js`, `recipes.js`, `foods.js`, `trends.js`, `goals.js`)

## Technik
- PWA ohne Framework und Build-Schritt, GitHub Pages, alle Dateien flach in einem Ordner
- Aufbau, Quellen und Änderungen: `README.md`
- Bei jeder Änderung VERSION (`app.js`) und CACHE (`sw.js`) erhöhen; neue Dateien in `FILES` (`sw.js`)
- Nährwerte intern in g bzw. kcal/kJ; unbekannt ist nie 0

## Offen
- Gerätetests der neueren Funktionen (vor allem v0.9 bis v0.20) in Safari, iPhone und iPad, sind nicht bestätigt
- Mehrtägiger Alltagstest
- Fotos `s1.jpg` bis `s9.jpg` für die Rezeptvorschläge

## Bekannte Grenzen
- Kein Abgleich zwischen Geräten, Import ersetzt alles
- Rezepteditor hat keinen Zwischenspeicher
- BLS ohne Selen
- Textsuche von Open Food Facts kann zeitweise ausfallen (Fehler 503)

Gestaltung (Entwurf „Tagebuch-Entwurf“, abgestimmt am 28.12.2026): Farben warm (hell W2, dunkel N2), Tagebuch umgesetzt in v0.16.
v0.19: Akzentfarbe frei wählbar (prefs.js, Datensatz settings/prefs), Name, Profil bearbeiten, Animationen-Schalter. Yazio-Screenshots liegen vor; v0.20: Richtwert je Mahlzeit umgesetzt (Variante A). Wunsch: neue Vorschläge und neu Eingebautes als Bild zeigen.
