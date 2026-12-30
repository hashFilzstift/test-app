// Erzeugt aus web/ die Seite für die iPhone-App und aus karte/daten/ die eingebauten Kartendaten.
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const r = await build({ entryPoints: ['web/spiel.js'], bundle: true, minify: true, format: 'iife', target: 'safari16', write: false, legalComments: 'none' });
mkdirSync('App/Web', { recursive: true });
const js = r.outputFiles[0].text.replaceAll('</script', '<\\/script');
writeFileSync('App/Web/index.html', readFileSync('web/index.html', 'utf8').replace('<!--KOPF-->\n', '').replace('<!--SKRIPT-->', () => `<script>${js}</script>`));
// Kartendaten als Skript: Dateien neben der Seite darf die App nicht anders nachladen
const text = n => JSON.stringify(readFileSync(`karte/daten/${n}.json`, 'utf8')), bin = n => `"${readFileSync(`karte/daten/${n}.bin`).toString('base64')}"`;
const daten = `/* © OpenStreetMap-Mitwirkende (ODbL 1.0); Höhen: Copernicus DEM GLO-30 */\nwindow.KARTE={netz:${text('netz')},wasser:${text('wasser')},orte:${text('orte')},hoehen:${bin('hoehen')},decke:${bin('decke')}};\n`;
writeFileSync('App/Web/daten.js', daten);
console.log(`${Math.round(js.length / 1024)} KB Spiel, ${Math.round(daten.length / 1024)} KB Karte`);
