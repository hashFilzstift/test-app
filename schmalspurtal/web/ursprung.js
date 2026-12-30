// Der Nullpunkt der Darstellung wandert mit der Kamera mit. Sachsen ist 240 km breit, so weit vom Nullpunkt rechnet der Grafikchip zu ungenau.
// Alle Rechnungen im Spiel nutzen echte Kartenmeter, nur was gezeichnet wird, liegt relativ zu U. Die Schrittweite passt zu den Wiederholungen der Bodentexturen.
export const U = { x: 0, z: 0 }, SCHRITT = 4000;
export const verschieben = (x, z) => { const a = Math.round(x / SCHRITT) * SCHRITT, b = Math.round(z / SCHRITT) * SCHRITT; if (Math.max(Math.abs(x - U.x), Math.abs(z - U.z)) < 2600) return false; U.x = a; U.z = b; return true; };
