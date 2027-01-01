// Maße und Farben der Straßenbahnwagen je Stadt; eigene Datei, damit sich die Fahrzeugmodule gegenseitig laden können.
/** Je Stadt: Bauart, halbe Breite, Länge von Kopf und Mittelteil, Zahl der Mittelteile, Farben. */
export const STADTBAHN = [
  { art: 0, B: 1.15, kopf: 9.2, mitte: 6.4, teile: 3, haut: '#9fa5a8', dach: '#f0b419', rock: '#2a56a5', tuer: '#8e9599', maske: '#15181b', strich: null }, // Leipzig: silbern, gelbes Dach, blaue Kante
  { art: 0, B: 1.32, kopf: 9.4, mitte: 8.3, teile: 3, haut: '#f2b705', dach: '#f2b705', rock: '#f2b705', tuer: '#1a1d1f', maske: '#15181b', strich: null }, // Dresden: gelb mit schwarzen Türen
  { art: 0, B: 1.32, kopf: 8.9, mitte: 6.8, teile: 2, haut: '#2f6fb5', dach: '#3a4046', rock: '#2f6fb5', tuer: '#22282d', maske: '#14171a', strich: '#e6e8e8' }, // Chemnitz: blau mit dunklem Gesicht
  { art: 0, B: 1.15, kopf: 9.0, mitte: 8.8, teile: 1, haut: '#e2e3e0', dach: '#d5d7d4', rock: '#b81f2a', tuer: '#d4d6d3', maske: '#1b1f22', strich: '#b81f2a' }, // Zwickau: weiß mit roter Kante
  { art: 1, B: 1.1, kopf: 9.05, mitte: 0, teile: 0, haut: '#d9d6c8', dach: '#8f9492', rock: '#a82a24', tuer: '#a82a24', strich: '#a82a24' }, // Plauen
  { art: 1, B: 1.1, kopf: 9.05, mitte: 0, teile: 0, haut: '#e9b314', dach: '#8f9492', rock: '#8a8f90', tuer: '#e9b314', strich: '#2b2f31' }, // Görlitz: gelb
  { art: 1, B: 1.1, kopf: 9.05, mitte: 0, teile: 0, haut: '#e8dcae', dach: '#8f9492', rock: '#d8a21c', tuer: '#d8a21c', strich: '#d8a21c' }, // Kirnitzschtal: gelb und elfenbein
];
export const laengeVon = C => C.kopf * 2 + C.mitte * C.teile;
