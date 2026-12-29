// Erzeugt aus web/ eine einzelne HTML-Datei für die iPhone-App.
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const r = await build({ entryPoints: ['web/spiel.js'], bundle: true, minify: true, format: 'iife', target: 'safari16', write: false, legalComments: 'none' });
mkdirSync('App/Web', { recursive: true });
const js = r.outputFiles[0].text.replaceAll('</script', '<\\/script');
writeFileSync('App/Web/index.html', readFileSync('web/index.html', 'utf8').replace('<!--KOPF-->\n', '').replace('<!--SKRIPT-->', () => `<script>${js}</script>`));
console.log(Math.round(js.length / 1024) + ' KB');
