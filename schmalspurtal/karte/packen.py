"""Schreibt die fertigen Kartendaten im Maßstab 1:1: gleise.bin (jedes Gleis), netz.json (Strecken und Bahnhöfe), bauten.json, wasser.json, orte.json, hoehen.bin und decke.bin."""
import gzip, json, math, os, pickle, sys, zlib
import cv2, numpy as np
from pyproj import Transformer
from scipy.ndimage import map_coordinates
from shapely.geometry import LineString, Point, Polygon
from shapely.prepared import prep

ROH, ZIEL = (sys.argv + ['roh', 'daten'])[1:3] if len(sys.argv) > 2 else ('roh', 'daten')
T = Transformer.from_crs('EPSG:4326', '+proj=tmerc +lat_0=51 +lon_0=13.4 +k=1 +x_0=0 +y_0=0 +ellps=GRS80 +units=m', always_xy=True)
laden = lambda n: json.load(gzip.open(f'{ROH}/{n}.json.gz'))
D = pickle.load(open(f'{ROH}/aus/netz.pkl', 'rb')); A = pickle.load(open(f'{ROH}/aus/wasser.pkl', 'rb')); X0, X1, Y0, Y1, W = A['rand']; B = A['boden']; GL = pickle.load(open(f'{ROH}/aus/gleise.pkl', 'rb'))
vor = lambda P: P
from scipy.spatial import cKDTree
gp = np.vstack([k['P'] for k in GL['K']]); gy = np.concatenate([k['y'] for k in GL['K']]); gkd = cKDTree(gp); hoehe = lambda P: gy[gkd.query(P)[1]]
os.makedirs(ZIEL, exist_ok=True)


def duenn(P, tol):
    """Punkte weglassen, die für die Form nicht nötig sind; liefert die Nummern der bleibenden."""
    n = len(P); da = np.zeros(n, bool); da[[0, -1]] = True; st = [(0, n - 1)]
    while st:
        a, b = st.pop()
        if b - a < 2: continue
        q = P[a:b + 1]
        v = q[-1] - q[0]; l = np.hypot(*v[:2]); d = np.abs(v[0] * (q[:, 1] - q[0, 1]) - v[1] * (q[:, 0] - q[0, 0])) / l if l > 1 else np.hypot(*(q[:, :2] - q[0, :2]).T)
        if P.shape[1] > 2: s = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(q[:, :2], axis=0).T))]); d = np.maximum(d, np.abs(q[:, 2] - (q[0, 2] + (q[-1, 2] - q[0, 2]) * s / max(1e-6, s[-1]))))
        i = 1 + int(d[1:-1].argmax())
        if d[i] > tol: da[a + i] = True; st += [(a, a + i), (a + i, b)]
    return np.nonzero(da)[0]


def lauf10(P):
    """Wie lauf, aber auf 10 cm genau."""
    Q = np.round(np.stack([P[:, 0], -P[:, 1]], 1) * 10).astype(int); return np.vstack([Q[:1], np.diff(Q, axis=0)]).ravel().tolist()


def lauf(P, y=None):
    """Punktfolge als Differenzen: x und z in Zehntel, y in Hundertstel Einheiten; z zeigt nach Süden."""
    Q = [np.round(P[:, 0] / 1).astype(int), np.round(-P[:, 1] / 1).astype(int)] + ([np.round(y * 100).astype(int)] if y is not None else [])
    Q = np.stack(Q, 1); return np.vstack([Q[:1], np.diff(Q, axis=0)]).ravel().tolist()


def bereiche(b, km):
    """Zusammenhängende Stücke (Brücken, Tunnel) in Zehntel-Einheiten entlang der Strecke."""
    b = np.concatenate([[0], np.array(b, int), [0]]); d = np.diff(b); n = len(b) - 2; f = km * 1000 / max(1, n - 1)
    return [[int(round(a * f)), int(round((c - 1) * f))] for a, c in zip(np.nonzero(d == 1)[0], np.nonzero(d == -1)[0]) if (c - 1 - a) * f >= 40]


# ---------- Netz ----------
sa = prep(D['sachsen']); used = sorted({k[o] for k in D['kanten'] for o in 'ab'}); num = {}; KN = []; hier = {}
for u in used:
    n = D['knoten'][u]; p = n['h']['p'] if 'h' in n else n['p']
    if 'h' in n:  # Umsteigebahnhof: beide Spurweiten hängen am selben Knoten
        gleich = [i for i in hier.get(n['h']['name'], []) if np.hypot(KN[i][0] - p[0], -KN[i][1] - p[1]) < 400 and KN[i][6] != (1 if n['art'] == 'schmal' else 0)]
        if gleich: num[u] = gleich[0]; KN[gleich[0]][6] = 2; continue
    num[u] = len(KN); o = [int(round(p[0])), int(round(-p[1])), int(round(float(hoehe(p)) * 100))]
    if 'h' in n: h = n['h']; o += [h['name'], h['kat'] or (6 if h['bf'] else 7), 1 if h['bf'] else 0, 1 if n['art'] == 'schmal' else 0, 1 if sa.contains(Point(h['p'])) else 0]; hier.setdefault(h['name'], []).append(num[u])
    KN.append(o)
KA, erste = [], {}
for k in D['kanten']:
    P = k['Q']; i = duenn(P, 4); erste.setdefault((k['e'], 'a' if k['s0'] == 0 else ''), len(KA)); 
    if abs(k['s1'] - k['L']) < 1: erste[(k['e'], 'b')] = len(KA)
    KA.append(dict(a=num[k['a']], b=num[k['b']], m=int(round(k['km'] * 1000)), s=1 if k['art'] == 'schmal' else 0, g=k['gl'], d=1 if k['draht'] else 0, v=k['v'], r=k['ref'][:9], n=k['name'][:60], t=bereiche(k['tunnel'], k['km']), u=bereiche(k['bruecke'], k['km']), p=lauf(P[i])))
# Abzweige: welche Arme (Kantennummer, Ende) verbunden sind
kn_ab = {n['abzweig']: num[i] for i, n in enumerate(D['knoten']) if 'abzweig' in n and i in num}; AB = []
for k, (n, pr, arme) in D['paare'].items():
    if k not in kn_ab: continue
    E = [(erste.get((i, o)), o) for i, o in arme]
    l = [[E[x][0], 0 if E[x][1] == 'a' else 1, E[y][0], 0 if E[y][1] == 'a' else 1] for x, y in pr if E[x][0] is not None and E[y][0] is not None]
    AB.append([kn_ab[k], l])

# ---------- Jedes Gleis: ein Strom ganzer Zahlen, klein durch Differenzen ----------
def strom(z):
    a = np.array(z, np.int64); a = np.where(a >= 0, a * 2, -a * 2 - 1).astype(np.uint64); aus = bytearray()
    for v in a.tolist():
        while v > 127: aus.append(v & 127 | 128); v >>= 7
        aus.append(v)
    return bytes(aus)
morton = lambda p: sum(((int(p[0] - X0) // 200 >> i & 1) << 2 * i) | ((int(p[1] - Y0) // 200 >> i & 1) << 2 * i + 1) for i in range(12))
kid = sorted(GL['kn'], key=lambda i: morton(GL['kn'][i][0])); kix = {i: j for j, i in enumerate(kid)}; z = [len(kid)]; vx = vz = vy = 0; KC = []
for i in kid: p, y, f = GL['kn'][i]; c = (round(p[0] * 100), round(-p[1] * 100), round(y * 100)); KC.append(c); z += [c[0] - vx, c[1] - vz, c[2] - vy, f]; vx, vz, vy = c
ED = sorted(GL['K'], key=lambda k: (kix[k['ka']], kix[k['kb']])); z.append(len(ED)); va = 0; zp = 0
for k in ED:
    a, b = kix[k['ka']], kix[k['kb']]; s_, kl, dr, v, br, tu, la = k['a']; i = duenn(np.column_stack([k['P'], k['y'] * 0.7]), 0.05)[1:-1]
    w = [9999 if t is None else round(math.atan2(-t[1], t[0]) * 1000) for t in k['t']]
    z += [a - va, b - a, s_, kl, dr | br << 1 | tu << 2, v, k['pd'], w[0], w[1], len(i)]; va = a; vx, vz, vy = KC[a]; zp += len(i)
    for j in i: c = (round(k['P'][j][0] * 100), round(-k['P'][j][1] * 100), round(k['y'][j] * 100)); z += [c[0] - vx, c[1] - vz, c[2] - vy]; vx, vz, vy = c
gleisstrom = strom(z); print('Gleisstücke', len(ED), 'Zwischenpunkte', zp)
# ---------- Bahnsteige, Gebäude, Hallen ----------
from shapely.geometry import LineString, Polygon
from shapely.ops import polygonize, unary_union
from shapely.strtree import STRtree
LI = [LineString(k['P']) for k in GL['K']]; TU = [bool(k['a'][5]) for k in GL['K']]; TR = STRtree(LI); BAU = []; weg = 0
def frei(G_, mehr):  # Fläche ohne den Raum, den Züge auf den Gleisen daneben brauchen
    w = [LI[k].buffer((1.72 if GL['K'][k]['a'][0] > 1300 else 1.35) + mehr) for k in TR.query(G_.buffer(3)) if not TU[k]]
    return (G_.difference(unary_union(w)) if w else G_).buffer(-0.45, join_style=2).buffer(0.45, join_style=2)
def richtung(l, p): s = l.project(p); a, b = l.interpolate(max(0, s - 4)), l.interpolate(min(l.length, s + 4)); return math.atan2(b.y - a.y, b.x - a.x)
for a, P, h in GL['bau']:
    if a < 2:  # nur Bahnsteige, die wirklich an einem oberirdischen Gleis liegen; sonst sind es Straßenbahn oder Tunnel
        L_ = LineString(P) if a == 1 else LineString(np.vstack([P, P[:1]])); gut = n = 0
        for t in np.linspace(0.04, 0.96, 12):
            q = L_.interpolate(t, normalized=True); i = TR.nearest(q); d = LI[i].distance(q); n += 1
            if TU[i] or d > (9 if a == 1 else 14): continue
            if a == 1:
                r = L_.interpolate(max(0, t - 0.04), normalized=True), L_.interpolate(min(1, t + 0.04), normalized=True); w = math.atan2(r[1].y - r[0].y, r[1].x - r[0].x) - richtung(LI[i], q)
                if d < 0.9 or abs(math.sin(w)) > 0.45: continue
            gut += 1
        if gut < n * 0.5: weg += 1; continue
        # Kante mit echtem Abstand zur Gleismitte: In der Karte ragen viele Bahnsteige ins Gleis, Linien liegen oft auf der Kante
        F_ = Polygon(P).buffer(0) if a == 0 else L_.buffer(2.6, cap_style=2); F_ = frei(F_, 0)
        for q in getattr(F_, 'geoms', [F_]):
            if q.area > 15: BAU.append((0, np.array(q.simplify(0.12).exterior.coords)[:-1], h))
        continue
    if a != 2: BAU.append((a, P, h)); continue
    G_ = Polygon(P).buffer(0); innen = [k for k in TR.query(G_) if not TU[k]]; T_ = [LI[k].intersection(G_) for k in innen]; laenge = sum(t.length for t in T_)
    if laenge < 60:
        F_ = frei(G_, 0.8)
        for q in getattr(F_, 'geoms', [F_]):
            if q.area > 25: BAU.append((2, np.array(q.simplify(0.12).exterior.coords)[:-1], h))
        continue
    halle = G_.intersection(unary_union([t.buffer(10, cap_style=2) for t in T_ if t.length > 1]).buffer(6).buffer(-6)); hy = float(np.median(np.concatenate([GL['K'][k]['y'] for k in innen])))
    for q in getattr(halle, 'geoms', [halle]):
        if q.area > 250: BAU.append((5, np.array(q.simplify(0.8).exterior.coords)[:-1], hy))
    rest_ = G_.difference(halle).buffer(-2).buffer(2)
    for q in getattr(rest_, 'geoms', [rest_]):
        if q.area > 60: BAU.append((2, np.array(q.simplify(0.4).exterior.coords)[:-1], hy))
print('Bauten', len(BAU), 'Hallen', sum(b[0] == 5 for b in BAU), 'fremde Bahnsteige', weg)
json.dump([[a, int(round(h * 100)), lauf10(P)] for a, P, h in BAU], open(f'{ZIEL}/bauten.json', 'w'), separators=(',', ':'))
stand = json.load(open(f'{ROH}/stand.json'))['stand'] if os.path.exists(f'{ROH}/stand.json') else '2026-12-30'
json.dump(dict(quelle='© OpenStreetMap-Mitwirkende, ODbL 1.0', stand=stand, knoten=KN, kanten=KA, abzweige=AB), open(f'{ZIEL}/netz.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print('Knoten', len(KN), 'Kanten', len(KA), 'Punkte', sum(len(k['p']) // 3 for k in KA), 'Tunnel', sum(len(k['t']) for k in KA), 'Brücken', sum(len(k['u']) for k in KA), 'Abzweige', len(AB))

# ---------- Wasser ----------
FL = []
for f in A['fluesse']:
    i = duenn(np.column_stack([f['P'], f['h'] * 3 + f['b'] * 0.5]), 1.2); q = np.stack([np.round(f['P'][i, 0]), np.round(-f['P'][i, 1]), np.round(f['h'][i] * 100), np.round(f['b'][i] * 10)], 1).astype(int); FL.append([f['name'], np.vstack([q[:1], np.diff(q, axis=0)]).ravel().tolist()])
SE = []
for s_ in A['seen']:
    r = lambda c: lauf(np.array(c)[duenn(np.array(c), 1.5)][:-1]); SE.append([s_['name'], int(round(s_['h'] * 100)), r(s_['P'].exterior.coords)] + [r(i.coords) for i in s_['P'].interiors])
json.dump(dict(quelle='© OpenStreetMap-Mitwirkende, ODbL 1.0', fluesse=FL, seen=SE), open(f'{ZIEL}/wasser.json', 'w'), ensure_ascii=False, separators=(',', ':'))

# ---------- Orte und Grenzen ----------
OR = []
for e in laden('orte'):
    t = e['tags']; p = vor(np.array([T.transform(e['lon'], e['lat'])]))[0]
    if not t.get('name') or not (X0 < p[0] < X1 and Y0 < p[1] < Y1): continue
    ew = int(''.join(c for c in t.get('population', '0').split(';')[0].split(',')[0] if c.isdigit()) or 0); r = {'city': 0, 'town': 1, 'village': 2, 'suburb': 3}[t['place']]
    n = t['name'].split(' / ')[0].split(' - ')[0]
    OR.append([n, int(round(p[0])), int(round(-p[1])), r, ew])
GR = []
for g, art in ((D['sachsen'], 0), (D['de'], 1)):
    for p in (g.geoms if hasattr(g, 'geoms') else [g]):
        if p.area > 4e6: c = vor(np.array(p.exterior.coords)); GR.append([art, lauf(c[duenn(c, 40)])])
json.dump(dict(quelle='© OpenStreetMap-Mitwirkende, ODbL 1.0', orte=OR, grenzen=GR), open(f'{ZIEL}/orte.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print('Orte', len(OR), 'Flüsse', len(FL), 'Seen', len(SE))

# ---------- Raster: Zeilenweise Differenzen, dann verdichtet ----------
h = np.round(B * 5).astype(np.int32)  # 50 m Weite, Stufen von 20 cm
def rest(a):  # Vorhersage aus drei Nachbarn
    p = np.zeros_like(a); p[1:, 1:] = a[1:, :-1] + a[:-1, 1:] - a[:-1, :-1]; p[0, 1:] = a[0, :-1]; p[1:, 0] = a[:-1, 0]; return a - p
r = rest(h); z = np.where(r >= 0, r * 2, -r * 2 - 1).astype(np.uint16)
kopf = np.array([h.shape[1], h.shape[0], X0, -Y1, W], np.int32).tobytes()
pack = lambda b: (lambda c: c.compress(b) + c.flush())(zlib.compressobj(9, zlib.DEFLATED, -15))
open(f'{ZIEL}/gleise.bin', 'wb').write(pack(gleisstrom)); open(f'{ZIEL}/hoehen.bin', 'wb').write(pack(kopf + (z & 255).astype(np.uint8).tobytes() + (z >> 8).astype(np.uint8).tobytes()))

F = 25; C = np.zeros((B.shape[0] * 2, B.shape[1] * 2), np.uint8); SH = 4  # Bodenbedeckung mit 25 m Weite
def malen(P, I, c):
    f = lambda q: np.round(np.stack([(q[:, 0] - X0) / F - 0.5, (Y1 - q[:, 1]) / F - 0.5], 1) * 2 ** SH).astype(np.int32)
    cv2.fillPoly(C, [f(vor(np.array(P)))] + [f(vor(np.array(i))) for i in I if len(i) > 3], c, cv2.LINE_8, SH)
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
    # Lücken in Städten sind keine Äcker: 6 = Stadtgrün; die Innenstadt selbst wird Ort, dichte Gleisfelder bekommen Schotter (7)
    zu = cv2.morphologyEx(((C == 2) | (C == 3)).astype(np.uint8), cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (17, 17))) > 0; zelle = lambda x, y_: (int((x - X0) / F), int((Y1 - y_) / F)); fluss = np.zeros_like(C)
    for f in A['fluesse']:
        if np.median(f['b']) > 40: cv2.polylines(fluss, [np.array([zelle(*p) for p in f['P']], np.int32)], False, 1, max(1, int((np.median(f['b']) + 240) / F)))
    C[zu & (C == 0)] = 6
    for n_, x, z_, r_, ew in OR:
        if ew < 30000 or r_ == 3: continue
        m_ = np.zeros_like(C); cv2.circle(m_, zelle(x, -z_), int(130 * math.sqrt(ew / 1000) / F), 1, -1); C[(m_ > 0) & (C == 0)] = 6
        m_ = np.zeros_like(C); cv2.circle(m_, zelle(x, -z_), int(48 * math.sqrt(ew / 1000) / F), 1, -1); C[(m_ > 0) & ((C == 6) | (C == 3)) & (fluss == 0)] = 2
    gf = np.zeros(C.shape, np.float32)
    for k in GL['K']:
        if k['a'][5]: continue
        l_ = LineString(k['P']); n_ = max(1, int(l_.length / 10)); q = np.array([l_.interpolate((i + 0.5) / n_, normalized=True).coords[0] for i in range(n_)]); i, j = ((q[:, 0] - X0) / F).astype(int), ((Y1 - q[:, 1]) / F).astype(int); g_ = (i >= 0) & (j >= 0) & (i < C.shape[1]) & (j < C.shape[0]); np.add.at(gf, (j[g_], i[g_]), l_.length / n_)
    C[(cv2.blur(gf, (3, 3)) * 9 > 560) & (gf > 25)] = 7
    print('Anteile', {c: round(float((C == c).mean()), 3) for c in range(8)})
c4 = (C[:, 0::2] | (C[:, 1::2] << 4)).astype(np.uint8)
open(f'{ZIEL}/decke.bin', 'wb').write(pack(np.array([C.shape[1], C.shape[0], X0, -Y1, F], np.int32).tobytes() + c4.tobytes()))
np.save(f'{ROH}/aus/decke.npy', C)
for n in sorted(os.listdir(ZIEL)): print(n, os.path.getsize(f'{ZIEL}/{n}') // 1024, 'KB')
