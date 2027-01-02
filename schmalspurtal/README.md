# Schmalspurtal

Eisenbahnspiel fürs iPhone auf der echten Karte von Sachsen. three.js 0.188, läuft offline.

- `web/`: das Spiel. `npm run build` erzeugt `App/Web/index.html` und `App/Web/daten.js`.
- `App/`: Swift-Hülle mit WKWebView. Spielstand: `sachsen.json`. Der Stand des früheren Modus (`spielstand.json`) bleibt unberührt.
- `karte/`: Aufbereitung der Kartendaten, `karte/daten/`: das Ergebnis.
- Der frühere Modus mit Zufallswelt ist im Release `build-11` zu finden (Commit `055a19f`).

## Spiel (Etappe 2)

- Strecken kaufen und instand setzen. Was dem Spieler nicht gehört, ist rostig und zugewachsen.
- Eingleisige Abschnitte zweigleisig ausbauen (`zweitgleis.js`): neues Gleis mit Weichen an beiden Enden, Bahnsteige an Haltepunkten.
- `bahn.js`: Besitz, Blockabschnitte, Bahnsteige, Fahrwege. `fahrt.js`: Züge, Fahrplan, Belegung ohne Verklemmen, Umsetzen der Dampflok. `betrieb.js`: Geld, Kauf, Speichern, Oberfläche. `takt.js`: Linien und Takt, also Zugbedarf je Linie, gleichmäßige Abfahrten, Nachkauf und bestellte Züge. `signalbild.js`: Signale.
- Normalspur und 750 mm sind getrennte Netze. Güterverkehr kam in Etappe 4 dazu.
- Spielstand ab Version 3 mit Strecken und Zügen; Stände der Versionen 1 und 2 werden weiter geladen.

## Oberleitung und Elektrozüge (Etappe 3)

- `oberleitung.js`: Masten, Ausleger, Querträger, Tragseil, Hänger und Fahrdraht auf 5,30 m. Welche Gleise Draht haben, stammt aus OpenStreetMap; Abschnitte ohne Draht lassen sich elektrifizieren (`stromPlan` in `bahn.js`).
- Elektrozüge ohne Akku suchen ihren Fahrweg nur auf Gleisen mit Draht. Akkuzüge rechnen vor der Abfahrt mit 840 kWh Inhalt und einer Reserve und laden unter Draht. Verbrauch, Ladeleistung und Preise sind Spielwerte.

## Sachsen komplett (Etappe 4)

- `zuege4.js`: S-Bahn-Akkuzug nach Siemens Mireo, Dieseltriebwagen nach Desiro Classic (Baureihe 642), Elloks nach TRAXX (Baureihen 146 und 185), Containertragwagen und Kesselwagen
- Linien als Vorschläge: S 1 Leipzig – Döbeln durch den City-Tunnel, S 1, S 2 und S 3 in Dresden, RB 80, RB 81 und RB 95
- Güterverkehr: Container- und Kesselwagenzüge zwischen echten Güterstandorten. Sie halten auf den passenden Nebengleisen am nächsten Bahnhof, nicht im Werk selbst. Die Lok setzt am Ende um.
- Preise, Mengen, Akkuinhalt, Verbrauch und Takt der Güterzüge sind Spielwerte.

## Sachsen ausgebaut: Straßen, Häuser, mehr Linien

Der früher geplante Ausbau auf ganz Deutschland ist gestrichen, das Spiel bleibt bei Sachsen.

- `strassen.js`: alle öffentlichen Straßen mit Markierung, Gehwegen, Brücken, Unterführungen und Bahnübergängen. Das Gelände wird unter die Straßen gelegt (`anStrassen` in `welt.js`). `verkehr.js`: Autos rund um die Kamera, sie warten vor geschlossenen Übergängen. Die Schranken richten sich nach den Zügen.
- `haeuser.js`: Gebäude ab 38 m² Grundfläche als Rechteck an ihrer echten Stelle. Art und Höhe stammen aus OpenStreetMap, wo sie eingetragen sind, sonst sind sie nach Größe und Lage geschätzt. Die Fassaden sind erfunden. Häuser, die den Blick auf den Zug versperren, werden ausgeblendet.
- `zuege5.js`: Regio-Shuttle und Talent 2. `zuege4.js`: Mireo, Desiro, TRAXX und Kesselwagen nach Fotos überarbeitet.
- `linien.js`: rund 50 Linien als Vorschläge, nach Gegend sortiert. Strecken, die Sachsen kurz verlassen, sind ergänzt: Görlitz – Zittau durch Polen und Zeitz – Gera. In Neustadt macht die RB 71 Kopf.
- Breite der Straßen ohne Angabe, Verkehrsdichte, Tempo der Autos und die Ausstattung der Übergänge ohne Eintrag sind Spielwerte.

## Selbst fahren, Aufträge, Statistik, Foto

- `fuehrerstand.js`: Zug von Hand fahren. `vonHand` ersetzt in `Zug.tick` die Automatik, Fahrstraßen und Signale bleiben dieselben. Die Zugsicherung bremst bei zu hohem Tempo und vor Halt zeigenden Signalen; das Verhalten ist vereinfacht und keiner echten Bauart nachgebildet.
- `ziele.js`: Aufträge mit Belohnung und Rang, Gewinn je Linie und Tag, Fotomodus mit freier Uhrzeit und Zoom. Alles steht im Spielstand unter `ziele`; Stände ohne diesen Teil laden weiter.

## Wetter, Fahrgäste, Störungen

- `wetter.js`: Wolken, Regen, Nebel, Schnee und vier Jahreszeiten. Schnee und Nässe liegen im gemeinsamen Schattierer (`WITTERUNG` in `stoffe.js`), Herbstlaub und kahle Bäume in `natur.js`. Kein echtes Wetter, sondern zufällig je Jahreszeit.
- `leute.js`: Fahrgäste auf den Bahnsteigen in der Nähe der Kamera. Ihre Zahl folgt der Nachfrage und der Zeit seit dem letzten Zug.
- `stoerung.js`: Baum im Gleis, Signalausfall, Zugschaden. Gesperrte Gleise sind in `bahn.wer` mit -7 belegt, `bahn.meiden` lässt die Wegsuche umleiten. Häufigkeit, Dauer und Kosten sind Spielwerte.

## Historische Loks, Fernverkehr, Straßenbahnen

- `zuege6.js`: sächsische IV K (Gelenklok nach Meyer, 9 m), Baureihe 232 mit drei Achsen je Drehgestell, V 100 der Reichsbahn, ICE 4 siebenteilig, Ellok nach Siemens Vectron und blaue Reisezugwagen nach Prag. Die Altbaulok 99.73 ist eine Variante der vorhandenen Dampflok, der Intercity eine weiße Fassung von TRAXX und Doppelstockwagen. Drehzapfenabstände von Baureihe 232 und V 100, die Länge der Altbaulok und die Maße des Vectron sind aus dem Gedächtnis und nicht mit einer Quelle belegt.
- Neue Zugarten: Fernverkehr und Museumszüge. Bei Museumszügen setzt die Lok am Ende um. Der Kesselwagenzug mit Baureihe 232 fährt ohne Oberleitung.
- Das Dreischienengleis der Döllnitzbahn in Oschatz gehört im Spiel zur Schmalspur, damit die Strecke durchgehend befahrbar ist (`gleise.js`).
- `tram.js`: Straßenbahnen in Leipzig, Dresden, Chemnitz, Zwickau, Plauen, Görlitz und im Kirnitzschtal auf ihren echten Gleisen mit echten Linien und Haltestellen. Jede Linie ist ein geschlossener Umlauf mit eigenem Zeitplan; nahe der Kamera halten die Bahnen Abstand und bremsen vor Autos, Autos bremsen vor Bahnen. Takt, Tempo, Haltezeit, Maste, Wartehäuschen sowie Gras oder Schotter im Gleis sind Spielwerte. Linie 5 in Chemnitz und Linie 20 in Dresden fehlen, weil ihr Weg in den Daten nicht zu einem Umlauf passt.
- `tramwagen.js` und `stadtbahn.js`: Gelenkwagen und kantige Tatra-Wagen in den Farben der Städte, ohne Logos. Die Farben in Plauen und im Kirnitzschtal sind nicht nach Fotos geprüft.

## Bahnhöfe, Bahnsteige, Häuser

- `bahnhof.js`: Empfangsgebäude von Chemnitz, Dresden, Leipzig, Zwickau und Oberwiesenthal vereinfacht nach Fotos auf ihrem echten Grundriss, ohne Schriftzüge und Logos. Alle übrigen stehen auf ihrem echten Grundriss in erfundenen Bauweisen (Ziegel, Putz, Holz, modern). `HALLEN` beschreibt die Dächer der drei großen Hallen.
- Die Dachhaut der Hallen verschwindet, wenn man von oben hineinsieht (`dachAuf` in `gleisbild.js`, `hallenStoff` in `stoffe.js`).
- `steig.js`: Dächer, Bänke, Uhren, Anzeiger, Schilder, Wartehäuschen, Treppen und Lampen. Ausstattung und Dachlänge richten sich nach der Größe des Bahnhofs und sind Spielwerte. Sind in der Karte nur die zwei Kanten eines Inselbahnsteigs eingetragen, füllt `haelfte` die Lücke.
- `fassade.js`: Baukasten für Wände, Fenster, Gesimse und Dächer. `stadt.js`: Gründerzeithaus, Plattenbau, Hochhaus und Umgebindehaus für die Nähe.
- Unter Bahnsteigen und Hallen liegt Schotter, um Bahnhöfe ein befestigter Platz (`anBauten` in `welt.js`).
- RB 86 Leipzig – Annaberg-Buchholz mit Akkuzug, seit 13. Dezember 2026 in Tagesrandlage; im Spiel als Vorschlag alle zwei Stunden. Die Oberleitung in Annaberg-Buchholz Süd stammt aus OpenStreetMap.
- Grenzen: höchstens 450 Zeichenaufrufe und 1,5 Mio. Dreiecke auf Stufe Hoch.

## Fahrzeuge

Alle Fahrzeuge sind in `fahrzeuge.js`, `zuege4.js`, `zuege5.js`, `zuege6.js`, `tramwagen.js` und `verkehr.js` selbst im Code modelliert, an Vorbilder angelehnt und ohne Logos oder Schriftzüge: Diesellok nach Siemens ER20 (Baureihe 223), Reichsbahn-Abteilwagen mit Steuerwagen, rote Doppelstockwagen mit Steuerwagen, 750-mm-Dampflok nach Baureihe 99.77-79 mit Schmalspurwagen, elektrische Triebzüge nach Baureihe 1440 (Drei- und Fünfteiler) und 1440.4 mit Akku. Texturen entstehen im Code.

## Maßstab

1:1, eine Einheit ist ein Meter, auch in der Höhe. Gerechnet wird in Kartenmetern, gezeichnet relativ zu einem Nullpunkt, der mit der Kamera wandert (`ursprung.js`).

## Kartendaten

Bahnnetz, Bahnhöfe, Gewässer, Orte, Grenzen und Bodenbedeckung: **© OpenStreetMap-Mitwirkende**, [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/), geladen über die Overpass-Schnittstelle. Straßen, Bahnübergänge und Gebäude stammen aus den OpenStreetMap-Auszügen der Geofabrik, gleiche Lizenz. Die daraus abgeleiteten Daten in `karte/daten/` stehen ebenfalls unter der ODbL 1.0.

Höhen: **Copernicus DEM GLO-30**, © DLR e.V. 2010-2014 und © Airbus Defence and Space GmbH 2014-2018, bereitgestellt im Rahmen von COPERNICUS durch die Europäische Union und die ESA; alle Rechte vorbehalten.

Jedes in OpenStreetMap eingetragene Eisenbahngleis liegt an seiner echten Stelle, auch in Bahnhöfen (`gleise.bin`). Die Höhe je Gleis ist aus dem Geländemodell mit Höchststeigungen berechnet. Bahnsteige, Empfangsgebäude, Lokschuppen und Drehscheiben stehen auf ihrem echten Grundriss, alle anderen Gebäude stehen vereinfacht als Rechteck an ihrer echten Stelle. `netz.json` enthält das vereinfachte Streckennetz für Karte und Suche.

Neu erzeugen:

1. Workflow „Kartendaten laden“ von Hand starten, er legt die Rohdaten im Vorab-Release `karte-roh` ab.
2. Alle Dateien nach `roh/` laden, dann `strecken.py`, `gewaesser.py`, `gleise.py` und `packen.py` aus `karte/` nacheinander mit `roh` aufrufen, `packen.py` zusätzlich mit `karte/daten`.
3. `luecken.py roh` trägt Gleise außerhalb des Grundgebiets nach, `node karte/ergaenzen.mjs roh` schreibt sie samt fehlenden Streckenabschnitten in `netz.json`.
4. Für Straßen und Gebäude den Workflow mit `teil=strassen` starten, dann `strassen_packen.py roh karte/daten` aufrufen.
5. Für Straßenbahnen den Workflow mit `teil=strassenbahn` starten, dann nach `strassen_packen.py` noch `strassenbahn_packen.py roh karte/daten` aufrufen.
