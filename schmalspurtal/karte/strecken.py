"""Macht aus den einzelnen OSM-Gleisen einen Streckengraphen: Mittellinien, Abzweige, Bahnhöfe, Gleiszahl, Draht, Tempo, Brücken und Tunnel."""
import gzip, json, math, re, sys
from collections import Counter, defaultdict, deque
import cv2, numpy as np
from pyproj import Transformer
from scipy import ndimage as ndi
from scipy.spatial import cKDTree
from shapely.geometry import LineString, MultiPolygon, Point, Polygon
from shapely.ops import linemerge, polygonize, unary_union
from shapely.prepared import prep
from skimage.morphology import skeletonize

ROH = sys.argv[1] if len(sys.argv) > 1 else 'roh'
PROJ = '+proj=tmerc +lat_0=51 +lon_0=13.4 +k=1 +x_0=0 +y_0=0 +ellps=GRS80 +units=m'
T = Transformer.from_crs('EPSG:4326', PROJ, always_xy=True)
laden = lambda n: json.load(gzip.open(f'{ROH}/{n}.json.gz'))
X0, Y0, X1, Y1, R = -122000, -95000, 126000, 88000, 10  # Raster mit 10 m


def flaeche(rel):
    l = [LineString([(p['lon'], p['lat']) for p in m['geometry'] if p]) for m in rel['members'] if m['type'] == 'way' and m.get('geometry') and m.get('role') in ('outer', '') and sum(1 for p in m['geometry'] if p) > 1]
    return unary_union(list(polygonize(unary_union(l))))


def eben(g):
    f = lambda r: list(zip(*T.transform(*zip(*[(a, b) for a, b in r]))))
    teile = g.geoms if hasattr(g, 'geoms') else [g]
    return unary_union([Polygon(f(p.exterior.coords), [f(i.coords) for i in p.interiors]).buffer(0) for p in teile])


sachsen = eben(flaeche(laden('sachsen')[0]))
print('Sachsen km²', sachsen.area / 1e6)
from shapely.geometry import box
laender = {e['tags']['ISO3166-1']: e for e in laden('laender')}
# Grenzlinien Deutschlands zu Tschechien und Polen; das Land innerhalb des Kartenausschnitts entsteht durch Zerschneiden des Rahmens
gl = []
for m in laender['DE']['members']:
    if m['type'] == 'way' and m.get('geometry') and m.get('role') in ('outer', ''):
        teil = []
        for p in m['geometry'] + [None]:
            if p: teil.append((p['lon'], p['lat']))
            else:
                if len(teil) > 1: gl.append(LineString(teil))
                teil = []
rahmen = box(11.5, 49.95, 15.4, 51.95)
grenze = linemerge(gl)
stuecke = list(polygonize(unary_union([rahmen.exterior, grenze.intersection(rahmen.buffer(0.01))])))
de = eben(unary_union([s for s in stuecke if s.contains(Point(13.74, 51.05)) or s.contains(Point(12.4, 51.34))]))
print('Deutschland im Rahmen km²', de.area / 1e6, len(stuecke))
gebiet = sachsen.buffer(20000).intersection(de)

bahn = laden('bahn')
N = {e['id']: (e['lon'], e['lat']) for e in bahn if e['type'] == 'node'}
ids = list(N); xy = np.array(T.transform(*np.array([N[i] for i in ids]).T)).T; N = dict(zip(ids, xy))
wege = [e for e in bahn if e['type'] == 'way']


def art(t):
    g = t.get('gauge', '')
    if t['railway'] == 'narrow_gauge' or (g and '1435' not in g): return 'schmal' if '750' in g else None
    return 'normal' if t['railway'] == 'rail' or (t['railway'] == 'light_rail' and '1435' in g) else None  # light_rail: Vogtlandbahn nach Zwickau Zentrum


def linie(t):
    return art(t) and t.get('service') is None and (t['railway'] == 'light_rail' or t.get('usage') in ('main', 'branch') or (t.get('usage') == 'tourism'))


innen = prep(gebiet)
for w in wege: w['P'] = np.array([N[i] for i in w['nodes']]); w['art'] = art(w['tags']); w['linie'] = bool(linie(w['tags']))
auswahl = [w for w in wege if w['linie'] and innen.intersects(LineString(w['P']))]
print('Linienwege', len(auswahl), Counter(w['art'] for w in auswahl), 'km', sum(LineString(w['P']).length for w in auswahl) / 1000)

# ---------- Mittellinien durch Ausdünnen eines Rasterbands ----------
px = lambda P: np.stack([(P[:, 0] - X0) / R, (Y1 - P[:, 1]) / R], 1)


def mittellinien(ws, radius, loch):
    U = unary_union([LineString(w['P']).buffer(radius, 4) for w in ws])
    B = np.zeros(((Y1 - Y0) // R, (X1 - X0) // R), np.uint8); I = lambda r: np.round(px(np.array(r.coords)) * 16).astype(np.int32)
    for p in (U.geoms if hasattr(U, 'geoms') else [U]):
        # Schmale Löcher zwischen Gleisen schließen, Gleisdreiecke offen lassen
        cv2.fillPoly(B, [I(p.exterior)] + [I(r) for r in p.interiors if not Polygon(r).buffer(-loch).is_empty], 1, cv2.LINE_8, 4)
    return skeletonize(B, method='zhang')


def graph(S):
    ys, xs = np.nonzero(S); P = {(x, y) for x, y in zip(xs.tolist(), ys.tolist())}
    nb = lambda p: [(p[0] + a, p[1] + b) for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1)) if (p[0] + a, p[1] + b) in P] 
    def nachbarn(p):
        l = nb(p); s = set(l)
        for a, b in ((1, 1), (1, -1), (-1, 1), (-1, -1)):
            q = (p[0] + a, p[1] + b)
            if q in P and (p[0] + a, p[1]) not in s and (p[0], p[1] + b) not in s: l.append(q)
        return l
    V = {p: nachbarn(p) for p in P}
    knoten = {p for p in P if len(V[p]) != 2}
    # benachbarte Knotenpunkte zusammenfassen
    gruppe, mitte = {}, []
    for p in knoten:
        if p in gruppe or len(V[p]) == 1: continue
        k = len(mitte); st = [p]; gruppe[p] = k; l = [p]
        while st:
            q = st.pop()
            for r in V[q]:
                if r in knoten and r not in gruppe and len(V[r]) != 1: gruppe[r] = k; st.append(r); l.append(r)
        mitte.append(np.mean(l, 0))
    for p in knoten:
        if p not in gruppe: gruppe[p] = len(mitte); mitte.append(np.array(p, float))
    E = []; sah = set()
    for p in knoten:
        for q in V[p]:
            if q in gruppe and gruppe[q] == gruppe[p]: continue
            if (p, q) in sah: continue
            l = [p, q]
            while l[-1] not in gruppe:
                w = [r for r in V[l[-1]] if r != l[-2]]
                if not w: break
                l.append(w[0])
            sah.add((l[-1], l[-2]))
            if l[-1] in gruppe: E.append((gruppe[p], gruppe[l[-1]], np.array([mitte[gruppe[p]]] + l[1:-1] + [mitte[gruppe[l[-1]]]], float)))
    m = lambda Q: np.stack([X0 + (Q[:, 0] + 0.5) * R, Y1 - (Q[:, 1] + 0.5) * R], 1)
    return m(np.array(mitte)), [(a, b, m(Q)) for a, b, Q in E]


laenge = lambda P: float(np.hypot(*np.diff(P, axis=0).T).sum())


class Graph:
    def __init__(s, M, E):
        s.n = {i: p for i, p in enumerate(M)}; s.e = {i: dict(a=a, b=b, P=P) for i, (a, b, P) in enumerate(E)}; s.nr = len(E)
    def grad(s):
        g = defaultdict(list)
        for i, e in s.e.items(): g[e['a']].append(i); g[e['b']].append(i)
        return g
    def verschmelzen(s, fest=()):
        """Löst Knoten mit genau zwei Enden auf."""
        neu = True
        while neu:
            neu = False; g = s.grad()
            for k, l in g.items():
                if k in fest or len(l) != 2 or l[0] == l[1] or l[0] not in s.e or l[1] not in s.e: continue
                p, q = s.e[l[0]], s.e[l[1]]
                if p['a'] == k and p['b'] == k or q['a'] == k and q['b'] == k: continue
                A = p['P'] if p['b'] == k else p['P'][::-1]; a = p['a'] if p['b'] == k else p['b']
                B = q['P'] if q['a'] == k else q['P'][::-1]; b = q['b'] if q['a'] == k else q['a']
                del s.e[l[0]], s.e[l[1]]; s.e[s.nr] = dict(a=a, b=b, P=np.vstack([A, B[1:]])); s.nr += 1; s.n.pop(k, None); neu = True
    def stutzen(s, echt, grenze):
        """Entfernt Stummel, die beim Ausdünnen entstehen, wenn dort kein Gleis endet."""
        while True:
            g = s.grad(); weg = [i for i, e in s.e.items() if (len(g[e['a']]) == 1) != (len(g[e['b']]) == 1) and laenge(e['P']) < grenze(e['P'][0 if len(g[e['a']]) == 1 else -1])]
            if not weg: return
            weg = sorted(weg, key=lambda i: laenge(s.e[i]['P'])); frei = set(); raus = False
            for i in weg:
                e = s.e[i]; k = e['b'] if len(g[e['a']]) == 1 else e['a']
                if k in frei: continue
                frei.add(k); del s.e[i]; raus = True
            s.verschmelzen()
            if not raus: return


def enden(ws):
    z = Counter()
    for w in ws:
        for i in (w['nodes'][0], w['nodes'][-1]): z[i] += 1
        for i in w['nodes'][1:-1]: z[i] += 2
    return np.array([N[i] for i, c in z.items() if c == 1])


# Winkeltreue Suche auf den echten Gleisen: Kann ein Zug ohne Wende von einem Arm zum anderen?
segmente = defaultdict(list)
for w in wege:
    if w['art']:
        for a, b in zip(w['nodes'], w['nodes'][1:]): segmente[a].append(b); segmente[b].append(a)
KN = {i: N[i] for i in segmente}; kid = np.array(list(KN)); kb = cKDTree(np.array(list(KN.values())))


def verbunden(p, richt_p, q, richt_q, weit):
    """Von p in Richtung richt_p losfahren, bei q in Richtung richt_q ankommen."""
    start = [(a, b) for a in kid[kb.query_ball_point(p, 42)] for b in segmente[a] if np.dot(N[b] - N[a], richt_p) > 0.6 * np.hypot(*(N[b] - N[a]))]
    ziel = {int(i) for i in kid[kb.query_ball_point(q, 42)]}
    # weit auseinanderliegende OSM-Punkte überbrücken
    if not ziel or not start: return None
    d = {s: 0.0 for s in start}; w = deque(start)
    while w:
        a, b = w.popleft(); v = N[b] - N[a]; l = np.hypot(*v)
        if b in ziel and np.dot(v, richt_q) > 0.5 * l: return True
        for c in segmente[b]:
            if c == a: continue
            u = N[c] - N[b]; m = np.hypot(*u)
            if l > 0 and m > 0 and np.dot(u, v) < 0.8 * l * m: continue
            s = d[(a, b)] + m
            if s < weit and s < d.get((b, c), 1e9): d[(b, c)] = s; w.append((b, c))
    return False


def punkt(P, s):
    d = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(P, axis=0).T))]); s = min(max(s, 0), d[-1])
    return np.array([np.interp(s, d, P[:, 0]), np.interp(s, d, P[:, 1])])


def abtasten(P, schritt):
    d = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(P, axis=0).T))]); n = max(2, int(round(d[-1] / schritt)) + 1); t = np.linspace(0, d[-1], n)
    return np.stack([np.interp(t, d, P[:, 0]), np.interp(t, d, P[:, 1])], 1)


def glatt(P, sigma, schritt=25, rmin=360):
    """Glättet eine Linie und zieht zu enge Bögen auf, bis der kleinste Halbmesser passt; die Enden bleiben liegen."""
    Q = abtasten(P, schritt); n = len(Q)
    if n < 5: return Q
    k = sigma / schritt; r = int(min(3 * k, n - 1)); E = np.vstack([2 * Q[0] - Q[r:0:-1], Q, 2 * Q[-1] - Q[-2:-r - 2:-1]])
    S = ndi.gaussian_filter1d(E, k, axis=0)[r:r + n]; S[0], S[-1] = Q[0], Q[-1]
    for _ in range(4000):
        t = np.diff(S, axis=0); l = np.hypot(*t.T); w = np.arctan2(t[:, 1], t[:, 0]); dw = np.abs((np.diff(w) + np.pi) % (2 * np.pi) - np.pi); eng = dw / np.maximum(1, (l[1:] + l[:-1]) / 2) * rmin
        if eng.max() < 1: break
        g = ndi.maximum_filter1d(np.clip((eng - 0.9) * 4, 0, 1), 13); g = ndi.uniform_filter1d(g, 9)[:, None]
        S[1:-1] += 0.45 * g * (S[:-2] / 2 + S[2:] / 2 - S[1:-1])
    return abtasten(S, schritt)


import os, pickle
ZWISCHEN = f'{ROH}/aus/graph1.pkl'
if not os.path.exists(ZWISCHEN):
    os.makedirs(f'{ROH}/aus', exist_ok=True); roh = {}
    for gauge, radius, loch in (('normal', 30, 45), ('schmal', 18, 25)):
        ws = [w for w in auswahl if w['art'] == gauge]
        G = Graph(*graph(mittellinien(ws, radius, loch))); en = cKDTree(enden(ws)); G.verschmelzen()
        G.stutzen(en, lambda p: 1200 if en.query(p)[0] > 60 else 350); G.verschmelzen()
        roh[gauge] = (G.n, G.e)
    pickle.dump(roh, open(ZWISCHEN, 'wb'))
roh = pickle.load(open(ZWISCHEN, 'rb'))

# ---------- Beide Spurweiten in einen Graphen, kurze Stücke zwischen Abzweigen zusammenziehen ----------
G = Graph([], [])
for gauge, (n, e) in roh.items():
    v = max(G.n, default=-1) + 1
    for k, q in n.items(): G.n[k + v] = q
    for x in e.values(): G.e[G.nr] = dict(a=x['a'] + v, b=x['b'] + v, P=x['P'], art=gauge); G.nr += 1
_v = Graph.verschmelzen
def verschmelzen(s, fest=()):
    arten = {}
    for e in s.e.values(): arten[e['a']] = arten[e['b']] = e['art']
    _v(s, fest)
    for e in s.e.values(): e['art'] = arten[e['a']]
Graph.verschmelzen = verschmelzen
KURZ = {'normal': 320, 'schmal': 200}
while True:
    g = G.grad(); k = [(laenge(e['P']), i) for i, e in G.e.items() if len(g[e['a']]) > 1 and len(g[e['b']]) > 1 and laenge(e['P']) < KURZ[e['art']]]
    if not k: break
    _, i = min(k); e = G.e.pop(i); a, b = e['a'], e['b']
    if a == b: continue
    m = (G.n[a] + G.n[b]) / 2; G.n[a] = m; G.n.pop(b)
    for x in G.e.values():
        for o in 'ab':
            if x[o] == b: x[o] = a
            if x[o] == a: x['P'][0 if o == 'a' else -1] = m
G.verschmelzen()

# ---------- Welche Arme sind an einem Abzweig wirklich verbunden? ----------
arm = lambda e, o, s: punkt(e['P'] if o == 'a' else e['P'][::-1], s)
paare = {}; kreuzungen = []
for k, l in list(G.grad().items()):
    if len(l) < 3: continue
    A = [(i, o) for i in dict.fromkeys(l) for o in 'ab' if G.e[i][o] == k]; pr = set()
    for x in range(len(A)):
        for y in range(x + 1, len(A)):
            (i, o), (j, q) = A[x], A[y]; ok = False
            for d in (450, 250):
                sa, sb = min(d, laenge(G.e[i]['P']) * 0.45), min(d, laenge(G.e[j]['P']) * 0.45)
                pa, qa, pb, qb = arm(G.e[i], o, sa), arm(G.e[i], o, max(0, sa - 60)), arm(G.e[j], q, sb), arm(G.e[j], q, max(0, sb - 60))
                u = (qa - pa) / max(1e-6, np.hypot(*(qa - pa))); v = (pb - qb) / max(1e-6, np.hypot(*(pb - qb)))
                if verbunden(pa, u, pb, v, 3500) or verbunden(pb, -v, pa, -u, 3500): ok = True; break
            if ok: pr.add((x, y))
    paare[k] = (A, pr)
print('Abzweige', len(paare), Counter((len(a), len(p)) for a, p in paare.values()))
unverb = [(k, G.n[k].round(), len(a), p) for k, (a, p) in paare.items() if len(a) == 4 and p in ({(0, 1), (2, 3)}, {(0, 2), (1, 3)}, {(0, 3), (1, 2)})]
print('Kreuzungen ohne Verbindung', unverb)
lose = [(k, G.n[k].round(), len(a), p) for k, (a, p) in paare.items() if set(range(len(a))) - {x for q in p for x in q}]
print('Knoten mit losen Armen', len(lose), lose[:20])

# Lose Arme (in Wirklichkeit Kopfmachen oder ein Nebengleis) an den am besten passenden Arm anschließen; reine Überwerfungen trennen
richt = lambda e, o: (lambda v: v / np.hypot(*v))(arm(e, o, min(400, laenge(e['P']) * 0.6)) - arm(e, o, 0))
ueber = []
for k, (A, pr) in list(paare.items()):
    n = len(A)
    if n == 4 and any(pr == q for q in ({(0, 1), (2, 3)}, {(0, 2), (1, 3)}, {(0, 3), (1, 2)})): ueber.append((k, A, sorted(pr))); del paare[k]; continue
    D = [richt(G.e[i], o) for i, o in A]
    for x in range(n):
        if not any(x in q for q in pr): y = min((y for y in range(n) if y != x), key=lambda y: np.dot(D[x], D[y])); pr.add((min(x, y), max(x, y)))
kreuz = []
for k, A, pr in ueber:
    p = G.n[k]
    for nr, (x, y) in enumerate(pr):
        nk = max(G.n) + 1; G.n[nk] = p
        for i, o in (A[x], A[y]): G.e[i][o] = nk
        kreuz.append((p, nr))
    G.n.pop(k)
# Zweier-Knoten der Kreuzungen auflösen, Abzweige bleiben
alt = {k: [(id(G.e[i]), i, o) for i, o in A] for k, (A, _) in paare.items()}
for i, e in G.e.items(): e['nr'] = {('a'): (e['a'], 'a'), ('b'): (e['b'], 'b')}
marke = {}
for k, (A, pr) in paare.items():
    for x, (i, o) in enumerate(A): marke[(k, round(float(arm(G.e[i], o, 30)[0]), 2), round(float(arm(G.e[i], o, 30)[1]), 2))] = x
G.verschmelzen()
armvon = {}
for i, e in G.e.items():
    for o in 'ab':
        q = arm(e, o, 30); m = marke.get((e[o], round(float(q[0]), 2), round(float(q[1]), 2)))
        if m is not None: armvon[(e[o], m)] = (i, o)
assert all((k, x) in armvon for k, (A, _) in paare.items() for x in range(len(A)))

# ---------- Eigenschaften aus den OSM-Gleisen ----------
dicht, wer, ri = [], [], []
for j, w in enumerate(auswahl):
    Q = abtasten(w['P'], 15) if len(w['P']) > 1 else w['P']; d = np.gradient(Q, axis=0); dicht.append(Q); wer += [j] * len(Q); ri.append(d / np.maximum(1e-6, np.hypot(*d.T))[:, None])
dicht, ri, wer = np.vstack(dicht), np.vstack(ri), np.array(wer); kd = cKDTree(dicht)


def zahl(t):
    m = re.match(r'\d+', t or ''); return int(m.group()) if m else None


for e in G.e.values():
    e['roh'] = e['P']; P = abtasten(e['P'], 25); d = np.gradient(P, axis=0); d /= np.maximum(1e-6, np.hypot(*d.T))[:, None]; e['probe'] = []
    for p, r in zip(P, d):
        l = [int(q) for q in kd.query_ball_point(p, 48) if abs(ri[q] @ r) > 0.8]; ws = {wer[q] for q in l}
        nah = min(l, key=lambda q: np.hypot(*(dicht[q] - p))) if l else None
        T_ = [auswahl[j]['tags'] for j in ws if auswahl[j]['art'] == e['art']]
        e['probe'].append(dict(gl=max([zahl(t.get('passenger_lines')) or 1 for t in T_], default=1), draht=sum(t.get('electrified') == 'contact_line' for t in T_) * 2 > len(T_), v=max([zahl(t.get('maxspeed')) or 0 for t in T_], default=0), ref=[t['ref'] for t in T_ if t.get('ref')], tunnel=bool(T_) and all(t.get('tunnel') in ('yes',) for t in T_), bruecke=nah is not None and auswahl[wer[nah]]['tags'].get('bridge') not in (None, 'no'), name=[t['name'] for t in T_ if t.get('name')]))

# ---------- Bahnhöfe ----------
halte = []
for h in laden('halte'):
    t = h['tags']; lo, la = (h['lon'], h['lat']) if 'lon' in h else (h['center']['lon'], h['center']['lat'])
    if t.get('station') in ('miniature', 'funicular', 'subway') or t.get('usage') == 'leisure' or not t.get('name') or t.get('disused') == 'yes' or t.get('train') == 'no': continue
    p = np.array(T.transform(lo, la))
    if not gebiet.contains(Point(p)): continue
    kat = zahl(t.get('railway:station_category')); name = t['name'].replace('Hauptbahnhof', 'Hbf').replace(' (tief)', '').replace(' tief', '')
    name = re.split(' / ', name)[0] if ' / ' in name or not re.search('[čćěłńřšźžŁó]', name) else re.split(' - ', name)[0]  # sorbischer Name steht dahinter
    halte.append(dict(name=name, p=p, bf=t['railway'] == 'station', kat=kat, hbf='Hbf' in name, ort=t.get('uic_name')))
flaechen = {i: LineString(e['P']) for i, e in G.e.items()}
gr = G.grad()
for h in halte:
    # Der Halt gehört an die Strecke, deren echtes Gleis ihm am nächsten liegt, auch wenn dicht daneben eine andere verläuft
    ab, q = kd.query(h['p']); echt = auswahl[wer[q]]; pg = dicht[q]
    c = sorted((L.distance(Point(pg)), i) for i, L in flaechen.items() if G.e[i]['art'] == echt['art'] and L.distance(Point(pg)) < 150) if ab < 330 else []
    if not c: h['e'] = None; continue
    i = c[0][1]; n_ = lambda i, k: any(armvon[(k, x)][0] == i for x in range(len(paare[k][0])))
    # Liegt der Bahnhof genau im Abzweig, kommt er an den Arm mit den meisten Verbindungen
    for k, (A, pr) in paare.items():
        if h['bf'] and np.hypot(*(G.n[k] - pg)) < 330 and n_(i, k):
            z = Counter(x for q in pr for x in q); best = max(range(len(A)), key=lambda x: (z[x], laenge(G.e[armvon[(k, x)][0]]['P']) > 1500)); j = armvon[(k, best)][0]
            if z[best] > max((z[x] for x in range(len(A)) if armvon[(k, x)][0] == i)): i = j
            break
    h['e'] = i; h['s'] = flaechen[i].project(Point(pg)); h['s0'] = h['s']
for h in halte: h['ab'] = float(kd.query(h['p'])[0])
fern = sorted([(round(h['ab']), h['name']) for h in halte if h['e'] is not None and h['ab'] > 90], reverse=True); print('weit vom Gleis:', fern)
print('Bahnhöfe', len(halte), 'ohne Strecke', sum(h['e'] is None for h in halte), [h['name'] for h in halte if h['e'] is None][:40])
wert = lambda h: (h['hbf'], -(h['kat'] or (6 if h['bf'] else 8)), h['bf'])
halte = sorted([h for h in halte if h['e'] is not None], key=wert, reverse=True); da = defaultdict(list); weg = []; namen = {}
for h in halte:
    e = G.e[h['e']]; L = laenge(e['P']); rand = 650 if h['bf'] else 480; ra = rand if e['a'] in paare else 0; rb = rand if e['b'] in paare else 0  # Platz für Weichen und Bahnsteig
    if ra + rb > L * 0.8: ra, rb = min(ra, L * 0.4), min(rb, L * 0.4)
    if ra and not rb: ra = min(ra, L * 0.6)
    if rb and not ra: rb = min(rb, L * 0.6)
    h['s'] = min(max(h['s'], ra), L - rb)
    if L - h['s'] < 350 and e['b'] not in paare: h['s'] = L
    if h['s'] < 350 and e['a'] not in paare: h['s'] = 0
    if any(abs(q['s'] - h['s']) < (900 if e['art'] == 'normal' and (h['kat'] or 9) > 4 else 700 if (h['kat'] or 9) > 3 else 520) for q in da[h['e']]) or (h['name'] in namen and np.hypot(*(namen[h['name']] - h['p'])) < 3000 and G.e[h['e']]['art'] == namen.get((h['name'], 1))): weg.append(h['name'] + ' < ' + min((q for q in da[h['e']]), key=lambda q: abs(q['s'] - h['s']), default=h)['name']); continue
    da[h['e']].append(h); namen[h['name']] = h['p']; namen[(h['name'], 1)] = e['art']
ver = sorted([(round(float(np.hypot(*(punkt(G.e[h['e']]['P'], h['s']) - h['p'])))), h['name']) for l in da.values() for h in l], reverse=True)
print('Versatz zum echten Ort: Median', ver[len(ver) // 2][0], 'm, über 500 m:', [v for v in ver if v[0] > 500])
print('übernommen', sum(map(len, da.values())), 'zusammengelegt', len(weg), weg)

# ---------- Kanten zwischen Bahnhöfen und Abzweigen ----------
knoten, kanten = [], []
kn = {}
def knoten_neu(k, p):
    if k not in kn: kn[k] = len(knoten); knoten.append(dict(p=p))
    return kn[k]
minR = []
for i, e in G.e.items():
    L = laenge(e['P']); S = glatt(e['P'], 170, rmin=370) if e['art'] == 'normal' else glatt(e['P'], 85, rmin=165); ls = laenge(S); f = ls / L
    d = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(S, axis=0).T))])
    schnitt = sorted(da[i], key=lambda h: h['s']); pos = [(0, ('n', e['a']), None)] + [(h['s'], ('h', id(h)), h) for h in schnitt] + [(L, ('n', e['b']), None)]
    if schnitt and schnitt[0]['s'] == 0: pos.pop(0)
    if schnitt and schnitt[-1]['s'] == L: pos.pop()
    for (s0, k0, h0), (s1, k1, h1) in zip(pos, pos[1:]):
        t = np.linspace(s0, s1, max(3, int((s1 - s0) / 25) + 1)); Q = np.stack([np.interp(t * f, d, S[:, 0]), np.interp(t * f, d, S[:, 1])], 1); W0 = np.array([punkt(e['roh'], v) for v in t])
        a, b = knoten_neu(k0, Q[0]), knoten_neu(k1, Q[-1])
        for x, h in ((a, h0), (b, h1)):
            if h is not None: knoten[x]['h'] = h; knoten[x]['art'] = e['art']
        pb = e['probe'][int(s0 / L * (len(e['probe']) - 1)):int(math.ceil(s1 / L * (len(e['probe']) - 1))) + 1]
        me = lambda k: Counter(q[k] for q in pb).most_common(1)[0][0]; v = sorted(q['v'] for q in pb if q['v'])
        q3 = Counter(r for q in pb for r in q['ref']).most_common(1); nm = Counter(r for q in pb for r in q['name']).most_common(1)
        kanten.append(dict(a=a, b=b, Q=Q, W=W0, km=(s1 - s0) / 1000, art=e['art'], gl=2 if sum(q['gl'] > 1 for q in pb) * 2 > len(pb) else 1, draht=me('draht'), v=v[len(v) // 2] if v else (25 if e['art'] == 'schmal' else 60), ref=q3[0][0] if q3 else '', name=nm[0][0] if nm else '', tunnel=[q['tunnel'] for q in pb], bruecke=[q['bruecke'] for q in pb], e=i, s0=s0, s1=s1, L=L))
for k in paare:
    if k in {x[1] for x in kn if x[0] == 'n'}: knoten[kn[('n', k)]]['abzweig'] = k
# Enden ohne Bahnhof abschneiden, Inseln ohne zwei Bahnhöfe weglassen
while True:
    g = Counter(x for k in kanten for x in (k['a'], k['b'])); n0 = len(kanten)
    kanten = [k for k in kanten if not any(g[k[o]] == 1 and 'h' not in knoten[k[o]] for o in 'ab')]
    if len(kanten) == n0: break
import networkx as nx
X = nx.Graph([(k['a'], k['b']) for k in kanten]); gut = set()
for c in nx.connected_components(X):
    mind = 2 if any(knoten[x].get('art') == 'schmal' for x in c) else 5  # abgehängte Reststücke der Normalspur sind nicht erreichbar
    if sum('h' in knoten[x] for x in c) >= mind and sum(k['km'] for k in kanten if k['a'] in c) > 3: gut |= c
    else: print('Insel weg', [knoten[x]['h']['name'] for x in c if 'h' in knoten[x]])
kanten = [k for k in kanten if k['a'] in gut]; X = X.subgraph(gut)
print('Netz: Knoten', X.number_of_nodes(), 'Kanten', len(kanten), 'km', round(sum(k['km'] for k in kanten)), 'Teile', [(len(c), next((knoten[x]['h']['name'] for x in c if 'h' in knoten[x]), '')) for c in sorted(nx.connected_components(X), key=len, reverse=True)])
print('elektrisch km', round(sum(k['km'] for k in kanten if k['draht'])), 'zweigleisig', round(sum(k['km'] for k in kanten if k['gl'] > 1)))
pickle.dump(dict(knoten=knoten, kanten=kanten, paare={k: (len(A), sorted(pr), [armvon[(k, x)] for x in range(len(A))]) for k, (A, pr) in paare.items()}, kreuz=kreuz, sachsen=sachsen, de=de, gebiet=gebiet), open(f'{ROH}/aus/netz.pkl', 'wb'))
