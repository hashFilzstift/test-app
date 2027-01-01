// Erzeugt aus web/ die Seite für die iPhone-App und aus karte/daten/ die eingebauten Kartendaten.
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { deflateRawSync } from 'node:zlib';
const r = await build({ entryPoints: ['web/spiel.js'], bundle: true, minify: true, format: 'iife', target: 'safari16', write: false, legalComments: 'none' });
mkdirSync('App/Web', { recursive: true });
const js = r.outputFiles[0].text.replaceAll('</script', '<\\/script');
writeFileSync('App/Web/index.html', readFileSync('web/index.html', 'utf8').replace('<!--KOPF-->\n', '').replace('<!--SKRIPT-->', () => `<script>${js}</script>`));
// Kartendaten als Skript: Dateien neben der Seite darf die App nicht anders nachladen
const text = n => `"${deflateRawSync(readFileSync(`karte/daten/${n}.json`), { level: 9 }).toString('base64')}"`, bin = n => `"${readFileSync(`karte/daten/${n}.bin`).toString('base64')}"`;
const teile = [['netz', text], ['bauten', text], ['wasser', text], ['orte', text], ['tram', text], ['strasse', n => text('strassen')], ['strassen', bin], ['haeuser', bin], ['gleise', bin], ['hoehen', bin], ['decke', bin]].map(([n, f]) => `${n}:${f(n)}`).join();
const daten = `/* © OpenStreetMap-Mitwirkende (ODbL 1.0); Höhen: Copernicus DEM GLO-30 */\nwindow.KARTE={${teile}};\n`;
writeFileSync('App/Web/daten.js', daten);
console.log(`${Math.round(js.length / 1024)} KB Spiel, ${Math.round(daten.length / 1024)} KB Karte`);
