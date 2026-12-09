# Hörwelt · Geräteabnahme Phase C

Praktische Tests für Code 61 stehen aus. Die Prüfungen bauen auf [T25](../TESTPROTOKOLL.md#t25--kinderoberfläche-und-themes-hw-024) und der [B3/B4-Checkliste](hoerwelt-b34-geraeteabnahme.md) auf.

| Reihenfolge | Prüfung |
|---|---|
| 1 · Update und B1 | Nach Freigabe Code 61 über Code 60 installieren. Device Owner, Accessibility, PIN, Apps, Nutzungsdaten, MQTT-ID und Lock Task dokumentieren. WLAN-Schalter und native Benachrichtigungen aus Hörwelt und Voice testen, Settings-Wege gesperrt. |
| 2 · T25a–d | Auf beiden A15 Fensterfläche, Insets und Font Scale notieren. Null, eine, neun und mehr Apps testen. Langer Name bleibt für TalkBack vollständig. Drei/vier Spalten, große Schrift, zwei Spalten als Ausweichfall, weitere Seiten per Wischgeste und Schaltfläche. Sichtbare Android- und Hörwelt-Uhr dürfen sich im normalen Betrieb nicht doppeln. Kacheln für Kamera/Galerie, echte Icons, Sperrgründe und lokale Restzeit testen. |
| 3 · T25e und B2/B3 | Voice und andere erlaubte Medien-App wechseln. Titel, Cover, Position, Dauer und getrenntes Öffnen/Play/Pause testen. Bei fehlender oder mehrdeutiger Session und ausgeschöpftem Budget auf korrekt eingeschränkte Aktionen achten. Anschließend die offene B3/B4-Zeit- und MQTT-Abnahme durchführen. |
| 4 · T25f–h | Zwei Paletten und zwei Bilder kreuzweise auswählen. Ein gültiges eigenes Bild sowie gültiges/ungültiges JSON importieren. Beim Abbrechen oder Zurückkehren muss Lock Task wieder aktiv sein. Standarddesign, Offline-Nutzung und getrennte Seiten/Designs nach Neustart und Update auf beiden Geräten prüfen. |

Wartungs- und Importpfad ausschließlich über den Eltern-PIN benutzen. Verbleibende Messwerte und Abweichungen je Gerät festhalten.
