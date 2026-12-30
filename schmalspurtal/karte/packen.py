"""Schreibt die fertigen Kartendaten: netz.json, wasser.json, orte.json, hoehen.bin (Höhen) und decke.bin (Bodenbedeckung). 1 Einheit = 10 m Strecke = 5 m Höhe."""
import glob, gzip, json, os, pickle, sys, zlib
import cv2, numpy as np
from pyproj import Transformer
from scipy.ndimage import map_coordinates
from shapely.geometry import LineString, Point, Polygon
from shapely.prepared import prep

ROH, ZIEL = (sys.argv + ['roh', 'daten'])[1:3] if len(sys.argv) > 2 else ('roh', 'daten')
T = Transformer.from_crs('EPSG:4326', '+proj=tmerc +lat_0=51 +lon_0=13.4 +k=1 +x_0=0 +y_0=0 +ellps=GRS80 +units=m', always_xy=True)
laden = lambda n: json.load(gzip.open(f'{ROH}/{n}.json.gz'))
D = pickle.load(open(f'{ROH}/aus/netz2.pkl', 'rb')); A = pickle.load(open(f'{ROH}/aus/wasser.pkl', 'rb')); X0, X1, Y0, Y1, W = A['rand']; V = A['V']; B = A['boden']
feld = lambda P: np.stack([map_coordinates(v, [(Y1 - P[:, 1]) / 100 - 0.5, (P[:, 0] - X0) / 100 - 0.5], order=1, mode='nearest') for v in V], 1)
vor = lambda P: P + feld(P)
os.makedirs(ZIEL, exist_ok=True)


def duenn(P, tol):
    """Punkte weglassen, die für die Form nicht nötig sind; liefert die Nummern der bleibenden."""
    n = len(P); da = np.zeros(n, bool); da[[0, -1]] = True; st = [(0, n - 1)]
    while st:
        a, b = st.pop()
        if b - a < 2: continue
        q = P[a:b + 1]; t = np.linspace(0, 1, len(q))[:, None] if False else None
        v = q[-1] - q[0]; l = np.hypot(*v[:2]); d = np.abs(v[0] * (q[:, 1] - q[0, 1]) - v[1] * (q[:, 0] - q[0, 0])) / l if l > 1 else np.hypot(*(q[:, :2] - q[0, :2]).T)
        if P.shape[1] > 2: s = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(q[:, :2], axis=0).T))]); d = np.maximum(d, np.abs(q[:, 2] - (q[0, 2] + (q[-1, 2] - q[0, 2]) * s / max(1, s[-1]))))
        i = int(d.argmax())
        if d[i] > tol: da[a + i] = True; st += [(a, a + i), (a + i, b)]
    return np.nonzero(da)[0]


def lauf(P, y=None):
    """Punktfolge als Differenzen: x und z in Zehntel, y in Hundertstel Einheiten; z zeigt nach Süden."""
    Q = [np.round(P[:, 0] / 1).astype(int), np.round(-P[:, 1] / 1).astype(int)] + ([np.round(y * 100).astype(int)] if y is not None else [])
    Q = np.stack(Q, 1); return np.vstack([Q[:1], np.diff(Q, axis=0)]).ravel().tolist()


def bereiche(b, km):
    """Zusammenhängende Stücke (Brücken, Tunnel) in Zehntel-Einheiten entlang der Strecke."""
    b = np.concatenate([[0], np.array(b, int), [0]]); d = np.diff(b); n = len(b) - 2; f = km * 1000 / max(1, n - 1)
    return [[int(round(a * f)), int(round((c - 1) * f))] for a, c in zip(np.nonzero(d == 1)[0], np.nonzero(d == -1)[0]) if (c - 1 - a) * f >= 75]


# ---------- Netz ----------
sa = prep(D['sachsen']); used = sorted({k[o] for k in D['kanten'] for o in 'ab'}); num = {k: i for i, k in enumerate(used)}; ykn = {}
for k in D['kanten']: ykn[k['a']] = k['y'][0]; ykn[k['b']] = k['y'][-1]
KN = []
for u in used:
    n = D['knoten'][u]; p = n['p']; o = [int(round(p[0])), int(round(-p[1])), int(round(ykn[u] * 100))]
    if 'h' in n: h = n['h']; o += [h['name'], h['kat'] or (6 if h['bf'] else 7), 1 if h['bf'] else 0, 1 if n['art'] == 'schmal' else 0, 1 if sa.contains(Point(h['p'])) else 0]
    KN.append(o)
KA, erste = [], {}
for k in D['kanten']:
    P = k['Q']; i = duenn(np.column_stack([P, k['y'] * 20]), 1.6); erste.setdefault((k['e'], 'a' if k['s0'] == 0 else ''), len(KA)); 
    if abs(k['s1'] - k['L']) < 1: erste[(k['e'], 'b')] = len(KA)
    KA.append(dict(a=num[k['a']], b=num[k['b']], m=int(round(k['km'] * 1000)), s=1 if k['art'] == 'schmal' else 0, g=k['gl'], d=1 if k['draht'] else 0, v=k['v'], r=k['ref'][:9], n=k['name'][:60], t=bereiche(k['tunnel'], k['km']), u=bereiche(k['bruecke'], k['km']), p=lauf(P[i], k['y'][i])))
# Abzweige: welche Arme (Kantennummer, Ende) verbunden sind
kn_ab = {n['abzweig']: num[i] for i, n in enumerate(D['knoten']) if 'abzweig' in n and i in num}; AB = []
for k, (n, pr, arme) in D['paare'].items():
    if k not in kn_ab: continue
    E = [(erste.get((i, o)), o) for i, o in arme]
    l = [[E[x][0], 0 if E[x][1] == 'a' else 1, E[y][0], 0 if E[y][1] == 'a' else 1] for x, y in pr if E[x][0] is not None and E[y][0] is not None]
    AB.append([kn_ab[k], l])
stand = json.load(open(f'{ROH}/stand.json'))['stand'] if os.path.exists(f'{ROH}/stand.json') else '2026-12-30'
json.dump(dict(quelle='© OpenStreetMap-Mitwirkende, ODbL 1.0', stand=stand, knoten=KN, kanten=KA, abzweige=AB), open(f'{ZIEL}/netz.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print('Knoten', len(KN), 'Kanten', len(KA), 'Punkte', sum(len(k['p']) // 3 for k in KA), 'Tunnel', sum(len(k['t']) for k in KA), 'Brücken', sum(len(k['u']) for k in KA), 'Abzweige', len(AB))

# ---------- Wasser ----------
FL = []
for f in A['fluesse']:
    i = duenn(np.column_stack([f['P'], f['h'] * 4]), 3); FL.append([f['name'], f['b'], lauf(f['P'][i], f['h'][i] / 5)])
SE = []
for s in A['seen']:
    r = lambda c: lauf(np.array(c)[duenn(np.array(c), 5)][:-1]); SE.append([s['name'], int(round(s['h'] / 5 * 100)), r(s['P'].exterior.coords)] + [r(i.coords) for i in s['P'].interiors])
json.dump(dict(quelle='© OpenStreetMap-Mitwirkende, ODbL 1.0', fluesse=FL, seen=SE), open(f'{ZIEL}/wasser.json', 'w'), ensure_ascii=False, separators=(',', ':'))

# ---------- Orte und Grenzen ----------
OR = []
for e in laden('orte'):
    t = e['tags']; p = vor(np.array([T.transform(e['lon'], e['lat'])]))[0]
    if not t.get('name') or not (X0 < p[0] < X1 and Y0 < p[1] < Y1): continue
    ew = int(''.join(c for c in t.get('population', '0').split(';')[0].split(',')[0] if c.isdigit()) or 0); r = {'city': 0, 'town': 1, 'village': 2, 'suburb': 3}[t['place']]
    n = t['name'].split(' / ')[0].split(' - ')[0]
    if r == 3 and ew < 3000: continue
    OR.append([n, int(round(p[0])), int(round(-p[1])), r, ew])
GR = []
for g, art in ((D['sachsen'], 0), (D['de'], 1)):
    for p in (g.geoms if hasattr(g, 'geoms') else [g]):
        if p.area > 4e6: c = vor(np.array(p.exterior.coords)); GR.append([art, lauf(c[duenn(c, 40)])])
json.dump(dict(quelle='© OpenStreetMap-Mitwirkende, ODbL 1.0', orte=OR, grenzen=GR), open(f'{ZIEL}/orte.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print('Orte', len(OR), 'Flüsse', len(FL), 'Seen', len(SE))

# ---------- Raster: Zeilenweise Differenzen, dann verdichtet ----------
h = np.round((B[0::2, 0::2] + B[1::2, 0::2] + B[0::2, 1::2] + B[1::2, 1::2]) / 4 / 5 * 10).astype(np.int32)  # 100 m, Zehntel-Einheiten
def rest(a):  # Vorhersage aus drei Nachbarn
    p = np.zeros_like(a); p[1:, 1:] = a[1:, :-1] + a[:-1, 1:] - a[:-1, :-1]; p[0, 1:] = a[0, :-1]; p[1:, 0] = a[:-1, 0]; return a - p
r = rest(h); z = np.where(r >= 0, r * 2, -r * 2 - 1).astype(np.uint16)
kopf = np.array([h.shape[1], h.shape[0], X0 // 10, -Y1 // 10, 10], np.int32).tobytes()
pack = lambda b: (lambda c: c.compress(b) + c.flush())(zlib.compressobj(9, zlib.DEFLATED, -15))
open(f'{ZIEL}/hoehen.bin', 'wb').write(pack(kopf + (z & 255).astype(np.uint8).tobytes() + (z >> 8).astype(np.uint8).tobytes()))

C = np.zeros(B.shape, np.uint8); SH = 4
def malen(P, I, c):
    f = lambda q: np.round(np.stack([(q[:, 0] - X0) / W - 0.5, (Y1 - q[:, 1]) / W - 0.5], 1) * 2 ** SH).astype(np.int32)
    cv2.fillPoly(C, [f(vor(np.array(P)))] + [f(vor(np.array(i))) for i in I if len(i) > 3], c, cv2.LINE_8, SH)
from shapely.ops import polygonize, unary_union
KL = {'forest': 1, 'wood': 1, 'heath': 5, 'quarry': 4, 'residential': 2, 'industrial': 3, 'commercial': 3}

if os.path.exists(f'{ROH}/decke.json.gz'):
    el = laden('decke'); gr = {1: [], 2: [], 3: [], 4: [], 5: []}
    for e in el:
        t = e.get('tags', {}); c = KL.get(t.get('landuse')) or KL.get(t.get('natural'))
        if not c: continue
        xy = lambda g: [T.transform(p['lon'], p['lat']) for p in g if p]
        if e['type'] == 'way':
            if len(e.get('geometry', [])) > 3: gr[c].append((xy(e['geometry']), []))
        else:
            a, i = [], []
            for m in e['members']:
                q = xy(m.get('geometry') or [])
                if len(q) > 1: (i if m['role'] == 'inner' else a).append(LineString(q))
            if not a: continue
            io = [list(p.exterior.coords) for p in polygonize(unary_union(i))] if i else []
            for p in polygonize(unary_union(a)): gr[c].append((list(p.exterior.coords), io))
    for c in (5, 1, 4, 2, 3):
        for P, I in gr[c]: malen(P, I, c)
    print('Anteile', {c: round(float((C == c).mean()), 3) for c in range(6)})
c4 = (C[:, 0::2] | (C[:, 1::2] << 4)).astype(np.uint8)
open(f'{ZIEL}/decke.bin', 'wb').write(pack(np.array([C.shape[1], C.shape[0], X0 // 10, -Y1 // 10, 5], np.int32).tobytes() + c4.tobytes()))
np.save(f'{ROH}/aus/decke.npy', C)
for n in sorted(os.listdir(ZIEL)): print(n, os.path.getsize(f'{ZIEL}/{n}') // 1024, 'KB')
