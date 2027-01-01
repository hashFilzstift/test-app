"""Zieht Straßen, Bahnübergänge und Gebäude aus den Geofabrik-Auszügen von OpenStreetMap. Läuft nur im Workflow karte.yml, nie im Spiel.
Aufruf: strassen.py auszug.osm.pbf – der Auszug ist schon auf das Kartengebiet zugeschnitten und gefiltert."""
import gzip, json, sys
import numpy as np, osmium, cv2
from pyproj import Transformer

T = Transformer.from_crs('EPSG:4326', '+proj=tmerc +lat_0=51 +lon_0=13.4 +k=1 +x_0=0 +y_0=0 +ellps=GRS80 +units=m', always_xy=True)
ART = {'motorway': 0, 'trunk': 1, 'primary': 2, 'secondary': 3, 'tertiary': 4, 'unclassified': 5, 'residential': 6, 'living_street': 7, 'pedestrian': 7}
HAUS = {'house': 1, 'detached': 1, 'semidetached_house': 1, 'terrace': 1, 'bungalow': 1, 'farm': 1, 'residential': 2, 'apartments': 2, 'dormitory': 2, 'hotel': 2, 'office': 3, 'commercial': 3, 'retail': 3, 'supermarket': 3, 'school': 3, 'kindergarten': 3, 'hospital': 3, 'university': 3, 'public': 3, 'civic': 3, 'government': 3,
        'industrial': 4, 'warehouse': 4, 'hangar': 4, 'manufacture': 4, 'garage': 5, 'garages': 5, 'carport': 5, 'shed': 5, 'barn': 6, 'farm_auxiliary': 6, 'stable': 6, 'cowshed': 6, 'sty': 6, 'greenhouse': 5, 'church': 7, 'chapel': 7, 'cathedral': 7, 'roof': -1, 'ruins': -1, 'construction': -1, 'train_station': -1, 'collapsed': -1, 'demolished': -1}
wege, punkte, knoten, ueber, H, L, n = [], [], [], [], [], [], 0
for o in osmium.FileProcessor(sys.argv[1]).with_locations():
    t = o.tags
    if o.is_node():
        if t.get('railway') in ('level_crossing',): ueber.append((o.id, o.lon, o.lat, t.get('crossing:barrier', '')))
        continue
    if not o.is_way(): continue
    h = t.get('highway'); b = t.get('building')
    if h:
        link = h.endswith('_link'); a = ART.get(h[:-5] if link else h)
        if a is None or t.get('area') == 'yes': continue
        P = [(q.ref, q.lon, q.lat) for q in o.nodes if q.location.valid()]
        if len(P) < 2: continue
        zahl = lambda s: int(s) if s and s.isdigit() else 0
        wege.append([a, 1 if link else 0, (t.get('ref') or '')[:14], 1 if t.get('bridge', 'no') != 'no' else 0, 1 if t.get('tunnel', 'no') != 'no' or t.get('covered') == 'yes' else 0, zahl(t.get('lanes')), 1 if t.get('oneway') in ('yes', '1') or t.get('junction') == 'roundabout' or a == 0 else -1 if t.get('oneway') == '-1' else 0, int(float(t.get('layer', '0')) if t.get('layer', '0').lstrip('-').replace('.', '', 1).isdigit() else 0), 1 if t.get('surface') in ('cobblestone', 'sett', 'unhewn_cobblestone', 'paving_stones') else 2 if t.get('surface') in ('gravel', 'ground', 'dirt', 'unpaved', 'compacted', 'fine_gravel', 'grass') else 0, len(P)])
        punkte += P
    elif b and b != 'no':
        a = HAUS.get(b, 0)
        if a < 0: continue
        g = [(q.lon, q.lat) for q in o.nodes if q.location.valid()]
        if len(g) < 4: continue
        try: s = float(t.get('building:levels', '0').replace(',', '.'))
        except ValueError: s = 0
        H.append((a, min(s, 60), len(g))); L += g
    n += 1
    if n % 500000 == 0: print(n, len(wege), len(H), flush=True)
p = np.array(punkte, dtype=np.float64); x, y = T.transform(p[:, 1], p[:, 2]); ref = p[:, 0].astype(np.int64)
with gzip.open('strassen.json.gz', 'wt') as f: json.dump(wege, f, separators=(',', ':'), ensure_ascii=False)
np.savez_compressed('strassen-punkte.npz', x=np.round(x, 2).astype(np.float64), y=np.round(y, 2).astype(np.float64), ref=ref)
u = [(i, *T.transform(a, b), c) for i, a, b, c in ueber]
with gzip.open('uebergaenge.json.gz', 'wt') as f: json.dump(u, f)
print('Straßen', len(wege), 'Punkte', len(p), 'Übergänge', len(u), flush=True)
# Gebäude: das kleinste gedrehte Rechteck um den Grundriss, schmaler gemacht, wenn der Grundriss es nicht ausfüllt
g = np.array(L); gx, gy = T.transform(g[:, 0], g[:, 1]); A = np.zeros((len(H), 7), np.float32); k = 0; ox = np.zeros((len(H), 2))
for i, (a, s, m) in enumerate(H):
    q = np.stack([gx[k:k + m], gy[k:k + m]], 1); k += m; c = q.mean(0); q = (q - c).astype(np.float32); (mx, my), (w, d), r = cv2.minAreaRect(q); f = float(cv2.contourArea(q)); voll = f / max(1e-3, w * d)
    ox[i] = c[0] + mx, c[1] + my; A[i] = w, d, r, f, voll, a, s
gut = A[:, 3] > 18
np.savez_compressed('gebaeude.npz', p=np.round(ox[gut], 1), a=A[gut])
print('Gebäude', int(gut.sum()), 'von', len(H), flush=True)
