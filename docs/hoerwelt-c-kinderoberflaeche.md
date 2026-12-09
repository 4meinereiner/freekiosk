# Hörwelt · Kinderoberfläche fürs Galaxy A15

Phase C / HW-024 · Arbeitspaket 2 von 3 · 01.12.2026 · [geprüfter GitHub-Stand `f1c21dc`](https://github.com/4meinereiner/freekiosk/commit/f1c21dc64a537ea9b788d5e16e5c6700f2fe0300). Konzept und Abnahmeplanung. B1-Kernprüfungen bestanden; Bluetooth und vollständiger Update-Erhalt noch offen. [B3-Zeitmodell](hoerwelt-b3-analyse.md) · [B2-Steuerungsplan](hoerwelt-b2-analyse.md)

## Entwurf

**Aktualisierung 01.12.2026 · Variante B (Nutzerentscheidung):** Nutzerentscheidung 01.12.2026 (Variante B): eigene gut lesbare Uhr als gestalterischer Bestandteil der Hörwelt-Startseite, kleiner und weniger dominant als im bisherigen Entwurf, mit Wochentag und Datum. Keine zweite sichtbare Systemuhr gleichzeitig. Native Statusleiste nur auf der Hörwelt-Oberfläche ausblenden, soweit Android/One UI das mit weiterhin erreichbaren Benachrichtigungen und aktivem Lock Task sicher unterstützt. WLAN und Akku über eigene kompakte Anzeige, WLAN-Kurzweg beibehalten; auf Folgeseiten maximal eine kompakte eigene Uhr. Kein globaler Eingriff in System-UI fremder Apps und keine Lockerung von HW-013a. Wenn die Kombination technisch nicht möglich ist, Alternative mit einer einzigen sichtbaren Uhr und erhaltenem Benachrichtigungszugang mit Nutzer abstimmen. Vorhandener SVG-Entwurf ist historisch und für diese Uhrentscheidung nicht maßgeblich.

**Erste Gerätevermessung:** ADB am ersten Galaxy A15: `wm size` Physical size 1080x2340, `wm density` Physical density 450, kein Override gemeldet; `font_scale` 1.0; `ro.build.version.release` 17, `ro.build.version.oneui` 90000 (als One UI 9.0 interpretiert). Daraus rechnerisch 384 × 832 dp bei Faktor 450/160 = 2,8125, vor Insets. Tatsächliche Fenstergröße, Kamera-/Systemleisten-Insets, Navigation und große Schrift noch messen; T25a nur teilweise erfüllt.

![Startseite und weitere Apps der Hörwelt auf zwei gleich großen Galaxy-A15-Displays](hoerwelt-c-a15-entwurf.svg)

Samsung nennt 1080 × 2340 Pixel in Hochformat. Beide Displayrahmen im Entwurf sind deshalb exakt 360 × 780 Entwurfseinheiten groß, im Verhältnis **9:19,5**. Android-Dichte, Anzeige-/Schriftgröße, Kameraausschnitt und Status-/Navigationsleisten bestimmen erst auf dem Gerät die nutzbare Fläche. Die gezeichneten Kachel-Symbole markieren die Stellen für echte App-Icons. [Samsung Galaxy A15 LTE](https://images.samsung.com/is/content/samsung/assets/global/ir/docs/2025_3Q_Interim_Report.pdf#page=177)

| Bereich | Startseite | Weitere Seiten |
|---|---|---|
| Oben | Eigene gut lesbare, gegenüber Altentwurf verkleinerte Uhr, Wochentag und Datum; keine doppelte Systemuhr. WLAN und Akku kompakt. WLAN bleibt direkt erreichbar. | Kompakte Kopfzeile mit Seitenname, WLAN, Akku und optional kompakter Uhr. |
| Zeit | Hörzeit und Bildschirmzeit als zwei Zahlenfelder. Balken ergänzen endliche Werte mit bekanntem Bezugswert. | Kompakte Restzeitzeile für beide Kategorien. |
| Weiterhören | Kompakte Karte oberhalb des Rasters. Titel, App, Cover/Position soweit verfügbar. Die Karte liegt nahe an der Zeitanzeige und bleibt vor zusätzlichen App-Zeilen sichtbar. | Die Startseite führt jederzeit zur Karte zurück. |
| Raster | Bevorzugte Apps nach Elternsortierung. Referenz sind drei Spalten und zwei primäre Zeilen. Eine weitere Zeile ist eine Möglichkeit bei genügend gemessener Höhe. | Zusätzliche Seiten entstehen bei Bedarf. Eltern können Apps verschieben, Seiten benennen und die Startseite bestimmen. |
| Unten | Erreichbare, beschriftete Navigation. | Per Wischen oder beschrifteten Zielen navigieren. Bei mehr als zwei Seiten aktuelle Seite und Vor/Zurück anzeigen und für TalkBack ansagen. |

**Layoutregeln:** Reaktive Fensterbreite und -höhe samt Insets messen. Drei Spalten als Ausgangspunkt. Ist die Schrift größer oder die Zeile zu schmal, auf zwei Spalten wechseln und die Anzahl Kacheln pro Seite aus der gemessenen Höhe ableiten. Umbruch, zusätzliche Seiten und bei Bedarf vertikales Scrollen halten alle Apps erreichbar. Zwei Namenszeilen und eine separate Statuszeile vorsehen. Lange Namen vollständig für TalkBack hinterlegen. Mindestens 48 dp Touchziel anstreben und am Gerät prüfen, auch Play/Pause und WLAN. Startseite direkt erreichbar halten. Leere Zusatzseiten ausblenden. Bei null Apps bleibt die Startseite mit Elternzugang verfügbar. Bei einer einzigen App bleibt der neue Kinder-Launcher sichtbar. Der ausdrücklich konfigurierte Einzel-App-Modus behält sein Verhalten.

Ist keine zulässige letzte Medien-App bekannt, entfällt die Weiterhören-Karte und das Raster rückt nach oben. Gibt es ein bekanntes Paket ohne Titel oder Cover, genügen App-Name und Original-App-Icon.

## Zeitwerte, App-Start und Weiterhören

| Zustand | Anzeige im Kindermodus | Verhalten |
|---|---|---|
| Endliche wirksame Restzeit | „Noch 5 Min.“ unter dem Icon | HW-029 liefert die verfügbare Zeit. Bei 12 Minuten App-Zeit und 5 Minuten global zeigt Voice 5 Minuten. Die UI formatiert den Wert. |
| Positiver Rest unter einer Minute | „Unter 1 Min.“ | Der Status bleibt verfügbar. |
| Unbegrenzt / ausgenommen | „Unbegrenzt“ bei fehlender Zeitgrenze. „Ausgenommen“ ohne Einzellimit kann ruhig am App-Status erscheinen. | Eine ausgenommene App mit Einzellimit zeigt ihre individuell verbleibenden Minuten. |
| Budget aufgebraucht | „Heute keine Zeit mehr“ | Kein Start. Elternansicht zeigt, ob das App-Limit, das globale Budget oder beide ausschlaggebend sind. |
| Wochenplan / manuelle Sperre | „Ab 16:00 Uhr“ bei belegtem nächstem Zeitpunkt, sonst „Jetzt nicht verfügbar“. Manuell „Gesperrt“. | Antippen zeigt den Grund. Keine Weiterleitung in die App. |
| Status unklar | „Zeitstatus nicht verfügbar“ | Startentscheidung bleibt im nativen Regelpfad. `unknown`, `unlimited` und aufgebraucht getrennt darstellen. |

Der native Status liefert die Priorität bei mehreren Gründen und die nächste erlaubte Zeit, soweit bekannt. Text und gegebenenfalls Symbol tragen die Bedeutung. Farbe und Balken ergänzen sie. Ein Balken benennt den Nenner, etwa „5 von 30 Min. übrig“. Nenner, Kategorie oder Status unbekannt: nur belegte Werte darstellen. Zusatzzeit und Umschaltung aktualisieren die Anzeige aus demselben Status wie die Durchsetzung.

Alle freigegebenen Apps, auch Spiele, Kamera, Galerie, Kalender und künftig hinzukommende Apps, verwenden dasselbe Kachelmodell. Zeitkategorie und Limit kommen von HW-029. App-Start, Weiterhören-Karte und Transport verwenden jeweils die aktuelle Freigabe. Tippen auf Titel/App öffnet das zugehörige Paket. Play/Pause ist sichtbar, wenn eine passende erlaubte MediaSession die Funktion anbietet. Bei Mehrdeutigkeit oder fehlender Session nur den geprüften App-Start anbieten. Die UI löst beim Öffnen keinen Play-Befehl aus. App-eigenes Autoplay mit B2 praktisch prüfen. Cover, Dauer und Position bleiben optional. Uhr, App-Liste, lokal verfügbare Zeit und Offline-Inhalte funktionieren ohne HA. Ein Netzausfall setzt weder Verbrauch noch Sperren zurück.

## Modulares Theme-System · Palette und Hintergrund

**Ein Launcher mit gemeinsamem Komponentenbaum.** Renderlogik, Raster, Original-Icons, Freigaben und Fokusführung sind für jedes Design gleich. Ein Theme ist ein versionierter Datensatz mit stabiler Theme-ID, Name, Standard-Palette, Standard-Hintergrund und optionaler Vorschau. Paletten und Hintergrundbilder besitzen eigene stabile IDs und werden unabhängig gewählt und erweitert. Weitere Designwelten verwenden dieselbe APK und dieselben Komponenten.

| Einstellung | Inhalt und Unabhängigkeit |
|---|---|
| Designvorlage | Setzt Vorschläge für Standard-Palette und Standard-Hintergrund. Auswahl zeigt eine Vorschau. Explizite individuelle Auswahlen bleiben bestehen. „Vorlage verwenden“ stellt beide Komponenten nach bewusster Aktion auf ihren Standard zurück. |
| Farbschema | Semantische Farbwerte für Text, ruhigen Text, Flächen, Akzent, Fokus, Hörzeit, Bildschirmzeit und Sperre. Wechsel ändert nur die Palette. Bild, Zuschnitt und App-Anordnung bleiben erhalten. |
| Hintergrund | „Vorlage“, „Ohne Bild“, integrierte Bild-ID oder ein lokal importiertes Bild. Zuschnitt/Fokus und Deckschicht als eigene Darstellungseinstellungen. Bildwechsel erhält Farbpalette und Layout. |
| Layout | Startseite, Seitenreihenfolge, Anzeigenamen und App-Reihenfolge pro Gerät und getrennt vom Design. Paketnamen sind die stabilen Referenzen. |
| Persistenz und Rückfall | Je Gerät eine kleine versionierte Konfiguration mit getrennten IDs für Vorlage, Palette und Hintergrund. Unbekannte IDs fallen eigenschaftsweise auf passende Standards zurück. Bei fehlendem Bild bleibt das gewählte Farbschema sichtbar. Hörwelt 1 und 2 bleiben unabhängig. |

Auflösung je Eigenschaft: explizite Elternauswahl → Standard der Vorlage → eingebauter Ersatz. „Ohne Bild“ ist eine explizite Wahl und wird nicht automatisch ersetzt. Neue mitgelieferte Hintergründe oder Paletten werden als Datensätze registriert. Optionaler lokaler Bildimport erfolgt aus dem Elternbereich über Dateiauswahl. Für Offline-Nutzung eine begrenzte, optimierte lokale Kopie verwenden. Keine Abhängigkeit von Online-Bild-URLs. Backup/Import erfolgt gemäß HW-018. Fehlende Bilddateien zeigen die Standardfläche, vorhandene Konfiguration und App-Anordnung bleiben lesbar.

**Muster:** „Nachtblau“ und „Hell und warm“ lassen sich jeweils mit einem Sternenhimmel oder einem hellen Landschaftsbild kombinieren. Die Vorschau zeigt Nachtblau. Die fünf Textfarbpaare mit der vorgesehenen Kartenfläche erreichen rechnerisch mindestens 8,44:1 in Nachtblau und 7,36:1 in Hell und warm. Gemusterte Bilder bleiben hinter ruhigen Flächen. In echten Bildkombinationen Zielwert mindestens 4,5:1 für normalen Text prüfen. Bei Benutzerbildern schützen Deckschicht und Kartenflächen die Lesbarkeit. Original-App-Icons, lokale Berechtigungen und Zugänglichkeit bleiben über alle Kombinationen gleich.

## Ergänzung aus Arbeitspaket 3

- **Rasterziel:** Möglichst neun Apps auf der ersten Seite (3 × 3), soweit echte Fensterfläche, Lesbarkeit und Touch-Ziele dies tragen. Drei Spalten bleiben Standard. Vier sind eine Elternoption bei genügend Breite. Zwei sind der automatische Ausweichwert bei großer Schrift oder schmalem Fenster. Bei Platzmangel weitere Seiten nutzen. Der vorhandene Entwurf zeigt beispielhaft sechs sichtbare Apps und legt keine Seitenkapazität fest.
- **Kalender:** Nächsten freigegebenen Termin auf der Startseite optional als kompakte Zeile vor der Seitennavigation einblenden. Eine optionale zusätzliche Seite enthält Tages- und Wochenübersicht mit kurzem Status für Offline-Daten. Ohne Platz oder ohne aktiviertem Kalender-Datensatz bleibt die übrige Fläche den Apps. [HW-028 und Datenmodell](hoerwelt-familie-analyse.md)
- **Sechs Designvorlagen:** Space (Sterne), Adventure (Landschaft), Neon (leuchtende Akzente), Comic (farbige Illustration), Ocean (Unterwasser) und Modern (ruhig, reduziert). Vorlagen kombinieren Standardbild und Standardpalette im selben Layout. Die beiden Werte bleiben getrennt wählbar. Beispiel: Ocean-Bild mit violetter Neon-Palette.
- **Lokaler Import ohne neue APK:** Für freigegebene Elternimporte einzelne Bilder, Palettendateien oder vollständige Theme-Datensätze vorsehen. Versioniertes deklaratives JSON mit stabilen IDs, Anzeigename, Palette bzw. Palettenreferenz, Bildreferenz und begrenzten visuellen Optionen. Nur definierte Felder, unterstützte Bildformate und lokale Ressourcen. Falls ein Paketcontainer nötig ist, nur erlaubte Einträge in ein begrenztes isoliertes Importverzeichnis kopieren, absolute/externe Pfade und Überschreitung der Größen-/Bildgrenzen zurückweisen. Kein HTML, keine Skripte oder Theme-Programmiersprache. Vor Aktivierung Vorschau und Kontrast prüfen. Beschädigter Import lässt das vorige Design nutzbar. Im PIN-Elternmodus besteht eine Rückkehr zum Standarddesign. Einstellungen und importierte Assets bleiben getrennt pro Hörwelt-Gerät.

## Quellcodeprüfung und Wiederverwendung

| Bereich | Vorhanden und nächster Eingriff |
|---|---|
| [KioskScreen](../src/screens/KioskScreen.tsx#L2855) | Start-, Rückkehr- und PIN-Pfade verwenden. Der Mehrfach-App-Modus startet heute bei genau einer sichtbaren App automatisch, auch beim Rückkehrpfad. Für den neuen Kinder-Launcher die Entscheidung an beiden Stellen vereinheitlichen. Der getrennte Einzel-App-Modus und der native Lock-Task-Schutz bleiben erhalten. |
| [ExternalAppOverlay](../src/components/ExternalAppOverlay.tsx#L154) | Filtert nach `showOnHomeScreen`, verwendet ein reaktives Fenstermaß mit festen vier Spalten, ein `FlatList`-Raster, WLAN-Dialog und Eltern-Geste. Raster, Kachelstart und Schnellzugriff sind wiederverwendbar. Seiteneinteilung nach Kapazität, beschriftete Navigation und variable Spalten ergänzen. Das heutige Icon-Update hängt u. a. von der Listenlänge ab. Identitätswechsel bei gleicher Länge und App-Updates künftig über Paket-/Versionssignatur abgleichen. |
| [Managed Apps](../src/types/managedApps.ts) und [Storage](../src/utils/storage.ts#L1121) | Paket, Anzeigename und Launcher-Sichtbarkeit liegen vor. Boot-/Keep-alive- und Accessibility-Flag getrennt lassen. Reihenfolge/Seite in separaten Layoutdaten nach Paket speichern. Neue freigegebene Apps am Ende freier Plätze einsortieren. Deinstallierte Apps aus der sichtbaren Liste entfernen. Elternsortierung bleibt bei unverändertem Paket erhalten, ohne entfernte Freigaben wieder zu erteilen. |
| [Android Launcher](../android/app/src/main/java/com/freekiosk/AppLauncherModule.kt#L253) | Vorhandene native Auflösung mittels `PackageManager` für Original-Icon und Label. Vorübergehend Initialen oder neutraler Platzhalter bei fehlendem Icon. Keine redaktionellen Ersatzicons im Produkt. |
| [StatusBar](../src/components/StatusBar.tsx#L67) | `SystemInfoModule` liefert Systemdaten, WLAN und Akku. Logik bzw. Abfrage wiederverwenden, eigene, weniger dominante Uhr und Datum lokal formatieren. Heute gibt es ein separates hell/dunkel der Statusbar. Das neue Theme liefert semantische Tokens, vorhandene technische Statusbar-Optionen bleiben kompatibel. |
| [Elternstatus](../src/components/HoerweltParentsSection.tsx#L4) | PIN und lokaler Snapshot für Hörregeln vorhanden. HW-029 ergänzt berechnete Bildschirm-, globale und appbezogene Werte mit bekannten/unbekannten Zuständen. B2 liefert eindeutige aktive oder letzte Medien-App, MediaSession-Fähigkeiten und sichere Start-/Transportaktionen. Bis dahin mit definierten Testdaten gestalten und fehlende Werte sichtbar behandeln. |

WLAN bleibt über den Hörwelt-Kurzweg und die dafür vorgesehenen B1-Regeln erreichbar. Bluetooth/Helligkeit nur über die bereits geprüften bzw. vorgesehenen Kiosk-Funktionen hinzufügen. Elternlayout, Designs, Import und geschützte Android-Einstellungen bleiben im PIN-Bereich. Die bisherige Eltern-Geste bleibt als Einstieg vorgesehen. Ein beschrifteter Eltern-Einstieg darf ausschließlich den PIN-Dialog öffnen.

## Umsetzung und Abnahme

| Stufe | Ergebnis und Abhängigkeit |
|---|---|
| C1.0 · Geometrie | Entwurf mit tatsächlichen A15-Inset-, Breiten-, Höhen- und Schriftwerten gegenprüfen. Standard und vergrößerte Schrift, Gesten- und Tasten-Navigation sowie wenige/viele Apps durchspielen. |
| C1.1 · Launcher und Themes | Bestehenden Mehrfach-App-Einstieg erweitern. Paketgestützte App-Liste, reaktives Raster, Seiten, lokale Layoutdaten und getrennte, versionierte Theme-Registry. Vorschau im Elternmodus, zwei Paletten mit zwei Hintergründen unabhängig kombinieren. |
| C2 · Zeit und Weiterhören | Gemeinsamen HW-029-Status anbinden und sichere Start-/Transportpfade aus B2 einsetzen. Offline-, unbekannt- und gesperrt-Szenarien zuerst mit Testdaten prüfen. Native Durchsetzung und B1-Kiosk-Abnahme voraussetzen. |
| C3 · Eltern und Geräteabnahme | Layout/Theme im PIN-Bereich, Diagnose und Backup gemäß Roadmap. T25a–h auf beiden A15 und B1-Kioskregression im betroffenen Umfang. Nachweis der realen Bildschirmmaße, der Bedienung und des Neustarts gesondert erfassen. |

**Nächster konkreter Schritt bei Gerätezugang:** Nach B1-Abnahme auf dem echten A15 nutzbare Fenstergröße, Insets, Anzeige-/Schriftgröße und Navigationsmodus aufnehmen. Standardraster mit sechs Apps, weiterer Seite und einem langen Namen testen. Dann die Umbruchgrenze und den Platzbedarf bei großer Schrift festlegen. [Abnahme T25](../TESTPROTOKOLL.md#t25--kinderoberfläche-und-themes-hw-024)


## Implementierter Stand · Code 61

Die sechs eingebauten Vorlagen verwenden die freigegebene Raster-/Kartenstruktur. Die Space-Fläche folgt dem A15-Entwurf. Android-Icons und native Zeitwerte ersetzen die Platzhalter. Als Datum und eigene Uhr gilt die deutsche lokale Darstellung. Uhr, Kalendertermin und weitere Karten sind getrennte Layoutbereiche. Phase C hat noch keine Kalender-Datenquelle und blendet dafür keine Kachel ein.

**Theme-Import:** Zuerst im PIN-Elternmodus unter „Design und App-Anordnung“ optional eine JPEG-, PNG- oder WebP-Datei importieren (bis 8 MiB, Bildmaße bis 8192 Pixel pro Seite und 32 Megapixel, lokale JPEG-Kopie). Die eigene Bildkennung erscheint neben dem Namen. Darauf kann ein importiertes Theme verweisen. Die JSON-Datei beginnt mit Version 1 und verwendet einen der beiden folgenden Datensätze. Nach Import Vorschau wählen und speichern.

```json
{"version":1,"kind":"theme","id":"mein-ocean","name":"Mein Ocean","palette":"neon","background":"ocean"}
```

```json
{"version":1,"kind":"palette","id":"nachtblau","name":"Nachtblau","colors":{"background":"#11182D","card":"#222C45","text":"#F8FAFC","muted":"#C0CCE4","accent":"#94E2CC","hearing":"#94E2CC","screen":"#FFC69A","blocked":"#FFB7BF"}}
```

Integrierte Kennungen sind `space`, `adventure`, `neon`, `comic`, `ocean` und `modern`. `none` bedeutet beim Hintergrund bewusst ohne Bild. Eigene Kennungen bestehen aus Kleinbuchstaben, Zahlen und Bindestrichen. Der Import akzeptiert lokale Kennungen, begrenzte Dateigrößen und bekannte Felder des Formats. Ein Bild, eine Palette und ein Theme können unabhängig gespeichert und kombiniert werden. Der Standarddesign-Knopf lässt die App-Anordnung bestehen.
