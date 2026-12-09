# Hörwelt C2 · Designvorgaben

Die im Auftrag beigefügte Nutzerabbildung ist maßgeblich. [SVG-Referenz](hoerwelt-c2-entwurf.svg) ist eine Rekonstruktion daraus. Die separate SVG-Quelldatei konnte nicht aus dem Workspace abgerufen werden. Markensymbole und Cover in der App stammen aus Android; die SVG verwendet neutrale Platzhalter.

Referenzfläche 1080 × 2340 Pixel bzw. 384 × 832 dp vor System-Insets. Kopf mit symmetrischen Seiten, Zeitkreise und Weiterhören auf ruhigen Flächen, anschließend freie Original-App-Symbole mit Status. Geringe Breite und große Schrift erlauben zwei Spalten und Scrollen. Wenn Android die Statusleiste zeigt oder ihren Zustand nicht meldet, unterdrückt Hörwelt eigene Uhr und Akkuanzeige. Die vorhandene sichere native Benachrichtigungsleiste bleibt der Systemzugang.

Vorschau und Launcher sollen denselben Renderer und Hintergrundzuschnitt verwenden. Alle Vorschauaktionen sind lokal. Zeit- und Transportdaten stammen aus der vorhandenen nativen Architektur.

## Umsetzung und sichtbare Abweichungen

- Zehn stilisierte Originalmotive liegen lokal als JPEGs in 1080 × 2340 Pixeln vor. Das blaue Nachtmotiv übernimmt die Farb- und Landschaftsrichtung der Vorlage. Die SVG ist eine Rekonstruktion anhand der beigefügten Abbildung.
- Bei sichtbarer Systemstatusleiste enthält der Kopfbereich das mittige Datum. Uhr und Akku stehen in diesem Fall in der Systemleiste. Diese Entscheidung erhält den vorgesehenen Benachrichtigungspfad.
- Die kompakten Ringe und Karten lassen Platz für das App-Raster. Bei knapper Fläche oder großer Schrift stehen zusätzliche Seiten und bei Bedarf vertikales Scrollen zur Verfügung. Der Nachweis für neun Plätze auf dem realen Samsung steht aus.
- Cover, Titelzusatz, Position und Restdauer erscheinen abhängig von der gewählten Mediensitzung. Angezeigte Restdauer bezieht sich auf das Kapitel, die Episode oder die andere von der App gemeldete Einheit.
