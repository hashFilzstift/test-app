# Schmalspurtal

Eisenbahnspiel fürs iPhone auf der echten Karte von Sachsen. three.js 0.188, läuft offline.

- `web/`: das Spiel. `npm run build` erzeugt `App/Web/index.html` und `App/Web/daten.js`.
- `App/`: Swift-Hülle mit WKWebView. Spielstand: `sachsen.json`. Der Stand des früheren Modus (`spielstand.json`) bleibt unberührt.
- `karte/`: Aufbereitung der Kartendaten, `karte/daten/`: das Ergebnis.
- Der frühere Modus mit Zufallswelt ist im Release `build-11` zu finden (Commit `055a19f`).
- `gleis.js`, `kurven.js`, `oberbau.js`, `parallel.js`, `ausbau.js`, `signale.js`, `zug.js`, `fahrplan.js`, `modelle.js`, `rauch.js` und `schilder.js` sind noch nicht eingebunden und werden in Etappe 2 weiterverwendet.

## Maßstab

1 Einheit = 10 m Strecke = 5 m Höhe. Züge und Häuser stehen in Originalgröße, angezeigt werden echte Kilometer.

## Kartendaten

Bahnnetz, Bahnhöfe, Gewässer, Orte, Grenzen und Bodenbedeckung: **© OpenStreetMap-Mitwirkende**, [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/), geladen über die Overpass-Schnittstelle. Die daraus abgeleiteten Daten in `karte/daten/` stehen ebenfalls unter der ODbL 1.0.

Höhen: **Copernicus DEM GLO-30**, © DLR e.V. 2010-2014 und © Airbus Defence and Space GmbH 2014-2018, bereitgestellt im Rahmen von COPERNICUS durch die Europäische Union und die ESA; alle Rechte vorbehalten.

Die Linien sind geglättet, dicht beieinanderliegende Gleise zu einer Trasse und sehr nahe Haltepunkte zu einem Bahnhof zusammengefasst. Täler und Flüsse sind passend dazu leicht verschoben.

Neu erzeugen:

1. Workflow „Kartendaten laden“ von Hand starten, er legt die Rohdaten im Vorab-Release `karte-roh` ab.
2. Alle Dateien nach `roh/` laden, dann `strecken.py`, `gewaesser.py`, `hoehenlage.py` und `packen.py` aus `karte/` nacheinander mit `roh` aufrufen, `packen.py` zusätzlich mit `karte/daten`.
