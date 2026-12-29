# Test-App

Kleine iPhone-App (SwiftUI, ab iOS 17). Sie zeigt, wann die Sideload-Signatur abläuft,
erinnert auf Wunsch einen Tag vorher und testet Speichern, Vibration und Mitteilungen.

GitHub Actions baut bei jedem Push auf `main` eine unsignierte IPA und legt sie unter
**Releases** ab. Die neueste liegt immer unter `releases/latest/download/TestApp.ipa`.

## Schmalspurtal

Eigenes 3D-Eisenbahnspiel im Ordner `schmalspurtal`. `web/` enthält das Spiel (three.js),
`npm run build` packt es in eine Datei, und die App zeigt sie an und speichert den Spielstand.
IPA: `releases/latest/download/Schmalspurtal.ipa`

Alle Texturen, Blattbilder, Modelle und Geräusche entstehen beim Start im Gerät aus eigenem Code
(`stoffe.js`, `natur.js`, `modelle.js`, `bauten.js`, `ton.js`). Es sind keine fremden Bilder oder
Modelle enthalten, und das Spiel lädt nichts aus dem Netz.

Die Welt ist endlos und folgt allein aus dem Seed (`erde.js`). `welt.js` lädt sie in Kacheln um die
Kamera, `markt.js` regelt Preise und Lager, `karte.js` zeichnet die Übersichtskarte.
Spielstände der Versionen 1 und 2 werden übernommen.
