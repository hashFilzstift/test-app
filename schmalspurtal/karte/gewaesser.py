"""Verschiebt die Landschaft so, dass Täler zu den geglätteten Strecken passen, und bereitet Flüsse und Seen auf."""
import gzip, json, pickle, re, sys
from collections import defaultdict
import cv2, numpy as np
from pyproj import Transformer
from scipy.ndimage import gaussian_filter, gaussian_filter1d, map_coordinates, minimum_filter1d, percentile_filter
from scipy.spatial import cKDTree
from shapely.geometry import LineString, Polygon, box
from shapely.ops import linemerge, polygonize, unary_union

ROH = sys.argv[1] if len(sys.argv) > 1 else 'roh'
T = Transformer.from_crs('EPSG:4326', '+proj=tmerc +lat_0=51 +lon_0=13.4 +k=1 +x_0=0 +y_0=0 +ellps=GRS80 +units=m', always_xy=True)
laden = lambda n: json.load(gzip.open(f'{ROH}/{n}.json.gz'))
D = pickle.load(open(f'{ROH}/aus/netz.pkl', 'rb')); Z = np.load(f'{ROH}/hoehen.npz'); H = Z['h'].astype(np.float32) / 10; X0, X1, Y0, Y1, W = [int(v) for v in Z['rand']]
ny, nx = H.shape

# ---------- Verschiebung ----------
G = 100; gx, gy = (X1 - X0) // G, (Y1 - Y0) // G; num = np.zeros((2, gy, gx)); den = np.zeros((gy, gx))
for k in D['kanten']:
    i, j = ((k['W'][:, 0] - X0) / G).astype(int).clip(0, gx - 1), ((Y1 - k['W'][:, 1]) / G).astype(int).clip(0, gy - 1); d = k['Q'] - k['W']
    for a in (0, 1): np.add.at(num[a], (j, i), d[:, a])
    np.add.at(den, (j, i), 1)
s = 2.6; dn = gaussian_filter(den, s, truncate=5); V = np.stack([gaussian_filter(num[a], s, truncate=5) for a in (0, 1)]) / (dn + 0.012)
V = np.stack([gaussian_filter(v, 1.2) for v in V]); print('Verschiebung max m', np.hypot(*V).max().round(), '99 % an Strecken', np.percentile(np.hypot(*V)[den > 0], 99).round())
feld = lambda P: np.stack([map_coordinates(v, [(Y1 - P[:, 1]) / G - 0.5, (P[:, 0] - X0) / G - 0.5], order=1, mode='nearest') for v in V], 1)
vor = lambda P: P + feld(P)
def karte_zurueck(nyy, nxx, w):
    """Für jede Zelle des Zielrasters: wo sie in Wirklichkeit liegt (Umkehrung durch Annähern)."""
    Y, X = np.mgrid[0:nyy, 0:nxx]; P = np.stack([X0 + (X.ravel() + 0.5) * w, Y1 - (Y.ravel() + 0.5) * w], 1).astype(np.float64); Q = P.copy()
    for _ in range(6): Q = P - feld(Q)
    return Q.reshape(nyy, nxx, 2)
R = karte_zurueck(ny, nx, W); np.save(f'{ROH}/aus/zurueck.npy', R.astype(np.float32))
boden = gaussian_filter(percentile_filter(H, 30, size=3), 0.8)
B = map_coordinates(boden, [(Y1 - R[..., 1]) / W - 0.5, (R[..., 0] - X0) / W - 0.5], order=1, mode='nearest').astype(np.float32); del R
bei = lambda P, F=B: map_coordinates(F, [(Y1 - P[:, 1]) / W - 0.5, (P[:, 0] - X0) / W - 0.5], order=1, mode='nearest')

# ---------- Seen ----------
def ringe(e):
    f = lambda g: [T.transform(p['lon'], p['lat']) for p in g if p]
    if e['type'] == 'way': return Polygon(f(e['geometry'])).buffer(0) if len(e.get('geometry', [])) > 3 else None
    a = [LineString(f(m['geometry'])) for m in e['members'] if m.get('geometry') and m['role'] != 'inner' and len(f(m['geometry'])) > 1]; i = [LineString(f(m['geometry'])) for m in e['members'] if m.get('geometry') and m['role'] == 'inner' and len(f(m['geometry'])) > 1]
    if not a: return None
    A = unary_union(list(polygonize(unary_union(a)))); return A.difference(unary_union(list(polygonize(unary_union(i))))) if i else A
fluss_teile = ('river', 'canal', 'stream', 'ditch', 'wastewater', 'basin', 'lock', 'oxbow')
seen = []
for e in laden('wasser'):
    t = e.get('tags', {})
    if t.get('water') in fluss_teile or t.get('waterway') or t.get('intermittent') == 'yes': continue
    try: p = ringe(e)
    except Exception: continue
    if p is None or p.is_empty or p.area < 45000: continue
    seen.append((p, t.get('name', '')))
U = unary_union([p for p, _ in seen]); teile = list(U.geoms); rand = box(X0 + 500, Y0 + 500, X1 - 500, Y1 - 500)
print('Seen', len(teile), 'größter km²', max(p.area for p in teile) / 1e6)
lage = []
for p in teile:
    p = p.simplify(18).intersection(rand)
    for q in (p.geoms if hasattr(p, 'geoms') else [p]):
        if q.geom_type != 'Polygon' or q.area < 45000: continue
        P = vor(np.array(q.exterior.coords)); I = [vor(np.array(r.coords)) for r in q.interiors if Polygon(r).area > 8000]
        M = Polygon(P, I).buffer(0); M = max(M.geoms, key=lambda g: g.area) if hasattr(M, 'geoms') else M
        x0, y0, x1, y1 = M.bounds; m = max(25, (M.area / 400) ** 0.5); X, Y = np.meshgrid(np.arange(x0, x1, m), np.arange(y0, y1, m)); pr = np.stack([X.ravel(), Y.ravel()], 1)
        from shapely import contains_xy
        pr = pr[contains_xy(M, pr[:, 0], pr[:, 1])]; h = float(np.percentile(bei(pr) if len(pr) else bei(P), 35))
        name = max(((n, a.intersection(q).area) for a, n in seen if n and a.intersects(q)), key=lambda v: v[1], default=('', 0))[0] if q.area > 400000 else ''
        lage.append(dict(P=M, h=h, name=name))
print('Seen übernommen', len(lage), sorted([(round(l['P'].area / 1e6, 1), l['name'], round(l['h'])) for l in lage], reverse=True)[:12])

# ---------- Flüsse ----------
BREIT = {'Elbe': 42, 'Labe': 42, 'Saale': 26, 'Mulde': 26, 'Vereinigte Mulde': 26, 'Zwickauer Mulde': 18, 'Freiberger Mulde': 18, 'Weiße Elster': 17, 'Spree': 15, 'Lausitzer Neiße': 17, 'Nysa Łużycka': 17, 'Lužická Nisa': 15, 'Zschopau': 16, 'Flöha': 13, 'Schwarze Elster': 15, 'Ohře': 22, 'Unstrut': 18, 'Chemnitz': 12, 'Pleiße': 11, 'Große Röder': 10}
namen = defaultdict(list)
for w in laden('fluesse'):
    n = w['tags'].get('name', '')
    if not n or w['tags'].get('tunnel') == 'culvert' and len(w['geometry']) < 3: continue
    n = re.split(r' ?[/;–] ?', n)[0]; P = [(p['lon'], p['lat']) for p in w['geometry'] if p]
    if len(P) > 1: namen[n].append(LineString([T.transform(*p) for p in P]))
gleis = np.vstack([k['Q'] for k in D['kanten']]); kd = cKDTree(gleis); gl = [LineString(k['Q']) for k in D['kanten']]
from shapely.strtree import STRtree
baum = STRtree(gl)
fluesse = []
for n, l in namen.items():
    if sum(x.length for x in l) < 9000 and n not in BREIT: continue
    # nur aneinanderhängende Hauptläufe, kleine Seitenarme weglassen
    M = linemerge(l); M = [M] if M.geom_type == 'LineString' else list(M.geoms)
    enden = defaultdict(list)
    for i, x in enumerate(M): enden[tuple(np.round(x.coords[0]))].append(i)
    sah = set(); ketten = []
    for i in sorted(range(len(M)), key=lambda i: -M[i].length):  # Ketten flussabwärts, an Gabelungen der längere Arm
        if i in sah: continue
        k = [i]; sah.add(i)
        while True:
            f = [j for j in enden.get(tuple(np.round(M[k[-1]].coords[-1])), []) if j not in sah]
            if not f: break
            j = max(f, key=lambda j: M[j].length); k.append(j); sah.add(j)
        ketten.append(k)
    # Ketten, deren Ende am Anfang einer anderen liegt, verbinden
    K = [np.vstack([np.array(M[i].coords) for i in k]) for k in ketten]
    neu = True
    while neu:
        neu = False
        for a in range(len(K)):
            for b in range(len(K)):
                if a != b and np.hypot(*(K[a][-1] - K[b][0])) < 60: K[a] = np.vstack([K[a], K[b]]); K.pop(b); neu = True; break
            if neu: break
    for P in K:
        L = LineString(P)
        if L.length < 5000: continue
        m = int(L.length / 50) + 2; P = np.array([L.interpolate(v).coords[0] for v in np.linspace(0, L.length, m)]); P = vor(P)
        P[1:-1] = gaussian_filter1d(P, 1.6, axis=0, mode='nearest')[1:-1]; b = BREIT.get(n, 9)
        # Abstand zu Strecken halten, außer der Fluss wird gerade überquert
        for _ in range(60):
            lp = LineString(P); quer = [lp.intersection(gl[i]) for i in baum.query(lp) if lp.intersects(gl[i])]; qp = [np.array(g.coords[0]) for q in quer for g in (q.geoms if hasattr(q, 'geoms') else [q])]
            d, i = kd.query(P); soll = (b / 2 + 7.5) * 10; frei = np.ones(len(P))
            if qp: dq = cKDTree(np.array(qp)).query(P)[0]; frei = np.clip((dq - 120) / 250, 0, 1)
            schub = np.clip(soll - d, 0, 40) * frei; schub[0] = schub[-1] = 0
            if schub.max() < 4: break
            r = P - gleis[i]; P = P + r / np.maximum(1, d)[:, None] * schub[:, None] * 0.6; P[1:-1] = gaussian_filter1d(P, 1.0, axis=0, mode='nearest')[1:-1]
        in_ = (P[:, 0] > X0 + 600) & (P[:, 0] < X1 - 600) & (P[:, 1] > Y0 + 600) & (P[:, 1] < Y1 - 600)
        for t in np.split(np.arange(len(P)), np.nonzero(np.diff(in_.astype(int)))[0] + 1):
            if not in_[t[0]] or len(t) < 40: continue
            Q = P[t]; nb = np.min([bei(Q + v) for v in ((0, 0), (40, 0), (-40, 0), (0, 40), (0, -40))], 0); h = gaussian_filter1d(minimum_filter1d(nb, 7), 6)
            if h[:20].mean() < h[-20:].mean() - 1: Q, h = Q[::-1], h[::-1]
            h = gaussian_filter1d(np.minimum.accumulate(h), 5); h = np.minimum.accumulate(h)
            fluesse.append(dict(name=n, P=Q, h=h, b=b))
print('Flüsse', len(fluesse), 'km', round(sum(len(f['P']) * 0.05 for f in fluesse)), sorted([(round(len(f['P']) * 0.05), f['name'], round(f['h'][0]), round(f['h'][-1])) for f in fluesse], reverse=True)[:25])
nah = kd.query(np.vstack([f['P'] for f in fluesse]))[0]; print('Flusspunkte dichter als 60 m an der Strecke', (nah < 60).mean().round(3))
pickle.dump(dict(fluesse=fluesse, seen=lage, boden=B, V=V, rand=(X0, X1, Y0, Y1, W)), open(f'{ROH}/aus/wasser.pkl', 'wb'))
