"""Bereitet Bodenhöhe, Flüsse und Seen auf. Flüsse bekommen ihre echte Breite aus den Wasserflächen."""
import gzip, json, pickle, re, sys
from collections import defaultdict
import numpy as np
from pyproj import Transformer
from scipy.ndimage import gaussian_filter, gaussian_filter1d, map_coordinates, median_filter, minimum_filter1d, percentile_filter
from shapely import contains_xy
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import linemerge, polygonize, unary_union
from shapely.strtree import STRtree

ROH = sys.argv[1] if len(sys.argv) > 1 else 'roh'
T = Transformer.from_crs('EPSG:4326', '+proj=tmerc +lat_0=51 +lon_0=13.4 +k=1 +x_0=0 +y_0=0 +ellps=GRS80 +units=m', always_xy=True)
laden = lambda n: json.load(gzip.open(f'{ROH}/{n}.json.gz'))
Z = np.load(f'{ROH}/hoehen.npz'); H = Z['h'].astype(np.float32) / 10; X0, X1, Y0, Y1, W = [int(v) for v in Z['rand']]
# Das Satellitenmodell enthält Baumkronen und Dächer: der untere Teil der Umgebung ist der Boden
B = gaussian_filter(percentile_filter(H, 30, size=3), 0.7).astype(np.float32); del H
bei = lambda P, F=B: map_coordinates(F, [(Y1 - P[:, 1]) / W - 0.5, (P[:, 0] - X0) / W - 0.5], order=1, mode='nearest')


def flaeche(e):
    f = lambda g: list(zip(*T.transform([p['lon'] for p in g if p], [p['lat'] for p in g if p])))
    if e['type'] == 'way': return Polygon(f(e['geometry'])).buffer(0) if len(e.get('geometry', [])) > 3 else None
    a = [LineString(f(m['geometry'])) for m in e['members'] if m.get('geometry') and m['role'] != 'inner' and len(f(m['geometry'])) > 1]; i = [LineString(f(m['geometry'])) for m in e['members'] if m.get('geometry') and m['role'] == 'inner' and len(f(m['geometry'])) > 1]
    if not a: return None
    A = unary_union(list(polygonize(unary_union(a)))); return A.difference(unary_union(list(polygonize(unary_union(i))))) if i else A


seen, ufer = [], []
for e in laden('wasser'):
    t = e.get('tags', {}); w = t.get('water')
    if t.get('intermittent') == 'yes' or w in ('wastewater', 'basin', 'ditch'): continue
    try: p = flaeche(e)
    except Exception: continue
    if p is None or p.is_empty: continue
    if w in ('river', 'canal', 'stream', 'oxbow', 'lock') or t.get('waterway') == 'riverbank': ufer += [q for q in (p.geoms if hasattr(p, 'geoms') else [p]) if q.geom_type == 'Polygon']
    elif p.area >= 1500: seen.append((p, t.get('name', '')))
U = unary_union([p for p, _ in seen]); rand = box(X0 + 300, Y0 + 300, X1 - 300, Y1 - 300); lage = []; sb = STRtree([p for p, _ in seen])
for p in U.geoms:
    p = p.simplify(1.5 if p.area < 1e5 else 4).intersection(rand)
    for M in (p.geoms if hasattr(p, 'geoms') else [p]):
        if M.geom_type != 'Polygon' or M.area < 1500: continue
        x0, y0, x1, y1 = M.bounds; m = max(8, (M.area / 300) ** 0.5); X, Y = np.meshgrid(np.arange(x0, x1, m), np.arange(y0, y1, m)); pr = np.stack([X.ravel(), Y.ravel()], 1); pr = pr[contains_xy(M, pr[:, 0], pr[:, 1])]
        c = np.array(M.exterior.coords); h = float(np.percentile(bei(pr if len(pr) else c), 25)); name = ''
        if M.area > 60000: name = max(((seen[i][1], seen[i][0].area) for i in sb.query(M) if seen[i][1] and seen[i][0].intersects(M)), key=lambda v: v[1], default=('', 0))[0]
        lage.append(dict(P=Polygon(M.exterior, [r for r in M.interiors if Polygon(r).area > 300]), h=h, name=name))
print('Seen', len(lage), 'Flussflächen', len(ufer), sorted([(round(l['P'].area / 1e6, 1), l['name'], round(l['h'])) for l in lage], reverse=True)[:6])
ub = STRtree(ufer)

BREIT = {'Elbe': 110, 'Labe': 90, 'Saale': 45, 'Mulde': 40, 'Vereinigte Mulde': 45, 'Zwickauer Mulde': 25, 'Freiberger Mulde': 20, 'Weiße Elster': 22, 'Spree': 15, 'Lausitzer Neiße': 22, 'Zschopau': 18, 'Flöha': 12, 'Schwarze Elster': 16, 'Ohře': 35, 'Unstrut': 35, 'Chemnitz': 11, 'Pleiße': 10, 'Große Röder': 8}
namen = defaultdict(list)
for w in laden('fluesse'):
    n = w['tags'].get('name', '')
    if w['tags'].get('tunnel') in ('culvert', 'yes'): continue
    n = re.split(r' ?[/;–] ?', n)[0]; P = [(p['lon'], p['lat']) for p in w['geometry'] if p]
    if len(P) > 1: namen[n].append(LineString([T.transform(*p) for p in P]))
fluesse = []; kante = [q.exterior for q in ufer]
for n, l in namen.items():
    M = linemerge(l) if len(l) > 1 else l[0]
    for L in ([M] if M.geom_type == 'LineString' else M.geoms):
        if L.length < 60: continue
        m = max(3, int(L.length / 15) + 1); P = np.array([L.interpolate(v).coords[0] for v in np.linspace(0, L.length, m)]); t = np.gradient(P, axis=0); t /= np.maximum(1e-6, np.hypot(*t.T))[:, None]; q = np.stack([-t[:, 1], t[:, 0]], 1); li = np.full(m, np.nan); re_ = np.full(m, np.nan)
        for i in range(m):
            pt = Point(P[i]); f = [j for j in ub.query(pt) if ufer[j].contains(pt)]
            if not f: continue
            for s, z in ((1, li), (-1, re_)):
                x = LineString([P[i], P[i] + q[i] * s * 160]).intersection(ufer[f[0]].exterior)
                if not x.is_empty: z[i] = pt.distance(x)
        b = li + re_; gut = ~np.isnan(b); std = BREIT.get(n, 6)
        if gut.sum() > 3:
            idx = np.arange(m); b = np.where(gut, b, np.interp(idx, idx[gut], b[gut])) if gut.mean() > 0.5 else np.where(gut, b, std); v = np.where(gut, (li - re_) / 2, 0)
            k = min(9, m // 2 * 2 - 1) if m > 4 else 1; b = median_filter(b, max(1, k), mode='nearest'); v = median_filter(v, max(1, k), mode='nearest'); b = gaussian_filter1d(b, 2, mode='nearest'); P = P + q * gaussian_filter1d(v, 2, mode='nearest')[:, None]
        else: b = np.full(m, float(std))
        in_ = (P[:, 0] > X0 + 300) & (P[:, 0] < X1 - 300) & (P[:, 1] > Y0 + 300) & (P[:, 1] < Y1 - 300)
        for t_ in np.split(np.arange(m), np.nonzero(np.diff(in_.astype(int)))[0] + 1):
            if not in_[t_[0]] or len(t_) < 3: continue
            Q = P[t_]; nb = np.min([bei(Q + v) for v in ((0, 0), (25, 0), (-25, 0), (0, 25), (0, -25))], 0); w_ = min(25, len(t_) // 2 * 2 - 1); h = gaussian_filter1d(minimum_filter1d(nb, max(1, w_), mode='nearest'), min(12, len(t_) / 3), mode='nearest')
            fluesse.append(dict(name=n, P=Q, h=h, b=b[t_]))
# Gefälle: Wasserstände an gemeinsamen Enden angleichen, flussabwärts nie steigend
from scipy.spatial import cKDTree
for _ in range(8):
    E = np.array([f['P'][0] for f in fluesse]); kd = cKDTree(E)
    for f in fluesse:
        f['h'] = np.minimum.accumulate(f['h'])
        for j in kd.query_ball_point(f['P'][-1], 12):
            g = fluesse[j]
            if g is not f and g['h'][0] > f['h'][-1]: g['h'] = np.minimum(g['h'], f['h'][-1])
            elif g is not f and f['h'][-1] > g['h'][0] + 0.3 : k = len(f['h']); r = min(k, 60); f['h'][-r:] = np.minimum(f['h'][-r:], np.linspace(f['h'][-r], g['h'][0], r))
print('Flüsse', len(fluesse), 'km', round(sum(len(f['P']) * 0.015 for f in fluesse)), {n: round(float(np.median(np.concatenate([f['b'] for f in fluesse if f['name'] == n])))) for n in ('Elbe', 'Zwickauer Mulde', 'Freiberger Mulde', 'Weiße Elster', 'Zschopau', 'Lausitzer Neiße', 'Müglitz') if any(f['name'] == n for f in fluesse)})
pickle.dump(dict(fluesse=fluesse, seen=lage, boden=B, rand=(X0, X1, Y0, Y1, W)), open(f'{ROH}/aus/wasser.pkl', 'wb'))
