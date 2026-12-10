# Hörwelt C2.1 · Fehlerliste

| ID | Beobachtung auf Code 63 | Analyse und Korrektur in Code 64 |
|---|---|---|
| F-C2-01 | Hörzeitkreis bleibt bei null teilweise gefüllt. | Zwei rotierende und abgeschnittene Rahmen erzeugten Restflächen. Android Canvas zeichnet den Bogen mit `Restsekunden / wirksames Gesamtbudget` ab zwölf Uhr. Bei null wird der farbige Bogen ausgelassen. Separater nativer Wert für Tagesrest vor Zeitplan/Sperre. |
| F-C2-02 | Warnung rundet auf, Launcher rundet ab. | Kurze Restzeiten mit Minuten/Sekunden, ab einer Stunde mit Stunden/Minuten. Kein Countdown in der UI. App-Warnung darf die konkret freigegebene Hörzeit zeigen, während der globale Kreis das Tagesbudget zeigt. |
| F-C2-03 | Beide knappen Budgets werden rosa. | Budgetfarben bleiben separat. „Bald aufgebraucht“ erscheint bei höchstens einem Viertel, begrenzt auf 60 Sekunden. Keine Warnung bei einem noch vollen kleinen Budget. |
| F-C2-04 | Das WLAN-Symbol ändert sich kaum. | Durchgestrichen, verbunden, mit Warnzeichen ohne Verbindung oder mit Fragezeichen bei unbekanntem Status. Gleiches Modell im Schnellmenü. |
| F-C2-05 | Das bisherige Overlay liegt über der Uhr. | Inline-Statuszeile unter den Budgets mit reservierter Höhe. Externes Overlay unten rechts, ohne Touch-Interaktion. Eine native Quelle für Warnung und Sprachsteuerung. |
| F-C2-06 | Zeitweise zwei Akkuanzeigen. | Ein Akku-Symbol im Kinderkopf entfällt. Akkustand bleibt im Schnellmenü und in der Elternwelt erreichbar. Uhr nur bei bestätigter ausgeblendeter Statusleiste und Fensterfokus. Die Reaktion auf kurz eingeblendete OEM-Leisten ist am Samsung zu prüfen. |

Medienrestzeit erhält den Zusatz „Kapitel“ oder „Folge“ ausschließlich bei eindeutiger Untertitelangabe. Gesperrte App-Symbole bleiben kurz beschriftet und erklären den Grund beim Antippen. Gespeicherte Design- und Layoutdaten wurden strukturell nicht umgestellt. Die Ursache des Reihenfolge-Unterschieds zwischen Code 61 und 63 bleibt offen.
