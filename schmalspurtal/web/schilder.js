// Stationsschilder mit dem echten Ortsnamen; die Schrift wird im Gerät gezeichnet.
import * as THREE from 'three';

export function stationsschild(ort, b) {
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 768; c.height = 128;
  g.fillStyle = '#0f3d7a'; g.fillRect(0, 0, 768, 128); g.strokeStyle = '#f4f2ec'; g.lineWidth = 6; g.strokeRect(11, 11, 746, 106);
  g.fillStyle = '#f8f6f0'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'bold 76px "DIN Alternate","Bahnschrift","Avenir Next",system-ui,sans-serif'; g.fillText(ort, 384, 68, 690);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const p = new THREE.PlaneGeometry(5.6, 0.95), q = p.clone().rotateY(Math.PI).translate(0, 0, -0.12), a = new THREE.BufferGeometry();
  for (const n of ['position', 'normal', 'uv']) { const s = p.attributes[n], v = new Float32Array(s.array.length * 2); v.set(s.array); v.set(q.attributes[n].array, s.array.length); a.setAttribute(n, new THREE.BufferAttribute(v, s.itemSize)); }
  a.setIndex([...p.index.array, ...[...p.index.array].map(i => i + 4)]);
  const m = new THREE.Mesh(a, new THREE.MeshStandardMaterial({ map: t, roughness: 0.35 })); m.receiveShadow = true; m.position.set(10.5, 2.975, -6.24 - (b?.eigen ? (b.gleiseZahl - 1) * 2.2 - 2.2 : 0));
  return m;
}
