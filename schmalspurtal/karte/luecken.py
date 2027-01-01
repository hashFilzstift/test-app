"""Trägt Strecken nach, die Sachsen verlassen und wiederkommen: Görlitz – Zittau durch Polen und Zeitz – Gera.
Die vorhandenen Gleise behalten ihre Nummern, das Neue wird angehängt. Nach gleise.py und packen.py aufrufen: luecken.py roh – danach ergaenzen.mjs roh und strassen_packen.py."""
import gzip, heapq, json, math, pickle, re, sys
from collections import defaultdict
import numpy as np, scipy.sparse as sp
from pyproj import Transformer
from scipy.ndimage import map_coordinates
from scipy.sparse.linalg import spsolve
from shapely.geometry import LineString, Point, Polygon
from shapely.ops import unary_union
from shapely.prepared import prep

ROH = sys.argv[1] if len(sys.argv) > 1 else 'roh'
T = Transformer.from_crs('EPSG:4326', '+proj=tmerc +lat_0=51 +lon_0=13.4 +k=1 +x_0=0 +y_0=0 +ellps=GRS80 +units=m', always_xy=True)
D = pickle.load(open(f'{ROH}/aus/netz.pkl', 'rb')); A = pickle.load(open(f'{ROH}/aus/wasser.pkl', 'rb')); X0, X1, Y0, Y1, W = A['rand']; B = A['boden']; GL = pickle.load(open(f'{ROH}/aus/gleise.pkl', 'rb'))
bei = lambda P: map_coordinates(B, [(Y1 - P[:, 1]) / W - 0.5, (P[:, 0] - X0) / W - 0.5], order=1, mode='nearest')
morton = lambda p: sum(((int(p[0] - X0) // 200 >> i & 1) << 2 * i) | ((int(p[1] - Y0) // 200 >> i & 1) << 2 * i + 1) for i in range(12))
kid = sorted(GL['kn'], key=lambda i: morton(GL['kn'][i][0])); kix = {i: j for j, i in enumerate(kid)}  # gleiche Reihenfolge wie in packen.py
bahn = json.load(gzip.open(f'{ROH}/bahn.json.gz')); kn = [e for e in bahn if e['type'] == 'node']; xy = np.array(T.transform([e['lon'] for e in kn], [e['lat'] for e in kn])).T; N = {e['id']: p for e, p in zip(kn, xy)}
gebiet = prep(D['gebiet'].buffer(200)); zahl = lambda t: int(m.group()) if (m := re.match(r'\s*\d+', t or '')) else 0
RAUM = [(100000, 114000, -12000, 8000), (-102500, -92000, -6000, 12000)]; ENDEN = [(('Hagenwerder', 109356, -8976), ('Hirschfelde', 104785, 5240)), (('Wetterzeube', -97363, -1849), ('Gera-Langenberg', -95099, 8407))]
HALTE = {'Krzewina Zgorzelecka': 6, 'Bad Köstritz': 6, 'Crossen an der Elster': 7, 'Crossen Ort': 7}
aus = dict(knoten=[], gleise=[], halte=[], bauten=[], heben=[]); KNEU = []; neu = {}
for (x0, x1, z0, z1), (von, nach) in zip(RAUM, ENDEN):
    wege = [w for w in bahn if w['type'] == 'way' and w['tags'].get('railway') == 'rail' and zahl(w['tags'].get('gauge', '1435')) == 1435 and len(w['nodes']) > 1 and any(x0 < N[i][0] < x1 and z0 < -N[i][1] < z1 for i in w['nodes'])]
    fremd = [w for w in wege if not gebiet.intersects(LineString([N[i] for i in w['nodes']]))]; fi = {w['id'] for w in fremd}
    # Kürzester Weg über alle Gleise zwischen den beiden Bahnhöfen; Anschlussgleise nur im Notfall
    g = defaultdict(list)
    for w in wege:
        f = {None: 1, 'siding': 1.3}.get(w['tags'].get('service'), 4)
        for p, q in zip(w['nodes'], w['nodes'][1:]): d = float(np.hypot(*(N[p] - N[q]))) * f; g[p].append((q, d, w)); g[q].append((p, d, w))
    nah = lambda x, z: min(g, key=lambda i: np.hypot(N[i][0] - x, -N[i][1] - z)); a, b = nah(*von[1:]), nah(*nach[1:]); best = {a: (0, None, None)}; H = [(0, a)]
    while H:
        d, p = heapq.heappop(H)
        if p == b: break
        if d > best[p][0]: continue
        for q, e, w in g[p]:
            if q not in best or d + e < best[q][0]: best[q] = (d + e, p, w); heapq.heappush(H, (d + e, q))
    weg = []; p = b
    while best[p][1] is not None: weg.append(best[p][2]); p = best[p][1]
    ganz = unary_union([LineString([N[i] for i in w['nodes']]) for w in weg]); ALT = np.vstack([k['P'] for k in GL['K']]); ALTY = np.concatenate([k['y'] for k in GL['K']])
    nutz = {w['id']: w for w in weg if w['id'] in fi}; linie = unary_union([LineString([N[i] for i in w['nodes']]) for w in nutz.values()])
    for w in fremd:  # Überholgleise direkt daneben
        L = LineString([N[i] for i in w['nodes']])
        if w['id'] not in nutz and w['tags'].get('service') in (None, 'siding', 'crossover') and max(linie.distance(Point(c)) for c in L.coords) < 22: nutz[w['id']] = w
    print(von[0], '–', nach[0], 'Weg', round(best[b][0]), 'm, neue Gleise', len(nutz), round(sum(LineString([N[i] for i in w['nodes']]).length for w in nutz.values())), 'm')
    seg = defaultdict(list)
    def art(t): return (1435, {'siding': 2, 'crossover': 5}.get(t.get('service')) or (1 if t.get('usage') == 'branch' else 0), 1 if t.get('electrified') == 'contact_line' else 0, zahl(t.get('maxspeed')), int(t.get('bridge') not in (None, 'no')), int(t.get('tunnel') in ('yes', 'covered')), 0)
    for w in nutz.values():
        for p, q in zip(w['nodes'], w['nodes'][1:]): seg[p].append((q, art(w['tags']))); seg[q].append((p, art(w['tags'])))
    knoten = {i for i, l in seg.items() if i in kix or len(l) != 2 or l[0][1] != l[1][1]}; sah = set(); K = []
    for p in knoten:
        for q, a_ in seg[p]:
            if (p, q) in sah: continue
            l = [p, q]; sah |= {(p, q), (q, p)}
            while l[-1] not in knoten: q = next(c for c, _ in seg[l[-1]] if c != l[-2]); sah |= {(l[-1], q), (q, l[-1])}; l.append(q)
            K.append((l, a_))
    print('  Stücke', len(K), 'Anschlüsse an vorhandene Gleise', sum(i in kix for i in knoten), 'offene Enden', [i for i in knoten if i not in kix and len(seg[i]) == 1])
    # Höhen: glatt, nah am Boden, an den Anschlüssen fest
    P, nr, frei, KK = [], {}, [], []
    def pt(i, p, f):
        if i is not None and i in nr: return nr[i]
        P.append(p); frei.append(f)
        if i is not None: nr[i] = len(P) - 1
        return len(P) - 1
    for l, a_ in K:
        ix = [pt(l[0], N[l[0]], 0)]
        for p, q in zip(l, l[1:]):
            m = max(1, math.ceil(np.hypot(*(N[q] - N[p])) / 40))
            for j in range(1, m): ix.append(pt(None, N[p] + (N[q] - N[p]) * j / m, a_[4] or a_[5]))
            ix.append(pt(q, N[q], a_[4] or a_[5]))
        KK.append((l, a_, np.array(ix)))
    P = np.array(P); n = len(P); z = bei(P); R, C, V, S = [], [], [], []; m = 0
    def gl(I, v, s): 
        global m
        R.extend([m] * len(I)); C.extend(I); V.extend(v); S.append(s); m += 1
    arm = defaultdict(list)
    for l, a_, ix in KK:
        d = np.maximum(0.5, np.hypot(*np.diff(P[ix], axis=0).T))
        for i in range(1, len(ix) - 1): a1, b1, f = 1 / d[i - 1], 1 / d[i], 900 / math.sqrt((d[i - 1] + d[i]) / 2); gl(ix[i - 1:i + 2].tolist(), [a1 * f, -(a1 + b1) * f, b1 * f], 0)
        arm[l[0]].append((ix[1], d[0])); arm[l[-1]].append((ix[-2], d[-1]))
        for i in range(len(ix)): g_ = (d[max(0, i - 1)] + d[min(len(d) - 1, i)]) / 2; w = math.sqrt((1e-7 if frei[ix[i]] else 2.2e-3) * g_); gl([int(ix[i])], [w], z[ix[i]] * w)
    for i, l in arm.items():
        for x in range(len(l)):
            for y_ in range(x + 1, len(l)):
                u, v = P[l[x][0]] - P[nr[i]], P[l[y_][0]] - P[nr[i]]
                if u @ v < -0.8 * np.hypot(*u) * np.hypot(*v): a1, b1 = 1 / l[x][1], 1 / l[y_][1]; f = 900 / math.sqrt((l[x][1] + l[y_][1]) / 2); gl([int(l[x][0]), nr[i], int(l[y_][0])], [a1 * f, -(a1 + b1) * f, b1 * f], 0)
    fest = {nr[i]: GL['kn'][i][1] for i in knoten if i in kix}
    for l, a_, ix in KK:  # kurze Brücke zwischen zwei schon festen Enden: beide treffen sich in der Mitte
        if ix[0] in fest and ix[-1] in fest and LineString(P[ix]).length < 60:
            a1, b1 = fest[ix[0]], fest[ix[-1]]; fest[ix[0]] = fest[ix[-1]] = (a1 + b1) / 2; aus['heben'] += [[kix[l[0]], round((b1 - a1) / 2, 2), 350], [kix[l[-1]], round((a1 - b1) / 2, 2), 350]]
    for i, h in fest.items(): gl([i], [3000], h * 3000)
    # Neigung setzt sich an den Anschlüssen fort
    for i in knoten:
        if i not in kix: continue
        for k in GL['K']:
            for o, e in ((0, k['ka']), (1, k['kb'])):
                if e != i: continue
                Q, yy = (k['P'], k['y']) if o == 0 else (k['P'][::-1], k['y'][::-1]); d0 = float(np.hypot(*(Q[1] - Q[0]))); st = (yy[0] - yy[1]) / max(1, d0)
                for j, d1 in arm[i]:
                    u, v = Q[1] - Q[0], P[j] - P[nr[i]]
                    if u @ v < -0.8 * np.hypot(*u) * np.hypot(*v): gl([int(j), nr[i]], [300 / d1, -300 / d1], 300 * st)
    for l, a_, ix in KK:
        L = LineString(P[ix])
        for f in A['fluesse']:
            F = LineString(f['P'])
            if not L.intersects(F): continue
            for q in [L.intersection(F)] if L.intersection(F).geom_type == 'Point' else list(L.intersection(F).geoms): c = np.array(q.coords[0]); r = int(np.argmin(np.hypot(*(f['P'] - c).T))); i = int(ix[np.argmin(np.hypot(*(P[ix] - c).T))]); gl([i], [8], 8 * max(f['h'][r] + 4.2, z[i] + 1)); print('  Fluss bei', c.round(), 'Brücke', a_[4])
    M = sp.csr_matrix((V, (R, C)), shape=(m, n)); y = spsolve((M.T @ M + sp.eye(n) * 1e-9).tocsc(), M.T @ np.array(S)); st = max(float(np.abs(np.diff(y[ix]) / np.maximum(0.5, np.hypot(*np.diff(P[ix], axis=0).T))).max()) for _, _, ix in KK); print('  steilste ‰', round(st * 1000, 1), 'über Boden', np.percentile(y - z, [1, 50, 99]).round(1))
    for i in sorted(knoten, key=str):
        if i in kix: neu[i] = kix[i]
        elif i not in neu: neu[i] = len(kid) + len(aus['knoten']); p = P[nr[i]]; aus['knoten'].append([round(p[0], 2), round(-p[1], 2), round(float(y[nr[i]]), 2), 2 if len(seg[i]) == 1 else 0])
    LI = []
    for l, a_, ix in KK:
        Q = P[ix]; Y = y[ix]; LI.append(LineString(Q)); aus['gleise'].append([neu[l[0]], neu[l[-1]], a_[0], a_[1], a_[2] | a_[4] << 1 | a_[5] << 2, a_[3], [round(float(v), 2) for t in zip(Q[1:-1, 0], -Q[1:-1, 1], Y[1:-1]) for v in t]]); KNEU.append(dict(P=Q, y=Y, a=a_, pd=0, ka=l[0], kb=l[-1], ix=ix, t=[None, None]))
    alle = unary_union(LI)
    for e in json.load(gzip.open(f'{ROH}/halte.json.gz')):
        c = e.get('center', e); h = T.transform(c['lon'], c['lat']); nm = e['tags'].get('name')
        if nm in HALTE and ganz.distance(Point(h)) < 300: q = ganz.interpolate(ganz.project(Point(h))); PP, YY = np.vstack([ALT, P]), np.concatenate([ALTY, y]); i = int(np.argmin(np.hypot(PP[:, 0] - q.x, PP[:, 1] - q.y))); aus['halte'].append([round(q.x), round(-q.y), round(float(YY[i]) * 100), nm, HALTE[nm], 1 if HALTE[nm] < 7 else 0, 0, 0]); print('  Halt', nm)
    for e in json.load(gzip.open(f'{ROH}/bahnsteige.json.gz')):
        if e['type'] != 'way' or e['tags'].get('railway') != 'platform': continue
        Q = np.array(T.transform([p['lon'] for p in e['geometry']], [p['lat'] for p in e['geometry']])).T
        if len(Q) < 2 or alle.distance(LineString(Q)) > 8 or gebiet.contains(Point(Q[0])): continue
        F = Polygon(Q).buffer(0) if len(Q) > 3 and np.hypot(*(Q[0] - Q[-1])) < 0.1 else LineString(Q).buffer(2.6, cap_style=2); F = F.difference(alle.buffer(1.72)).buffer(-0.45, join_style=2).buffer(0.45, join_style=2)
        for q in getattr(F, 'geoms', [F]):
            if q.area > 15: E = np.array(q.simplify(0.12).exterior.coords)[:-1]; i = int(np.argmin(np.hypot(P[:, 0] - E[:, 0].mean(), P[:, 1] - E[:, 1].mean()))); O = np.round(np.stack([E[:, 0], -E[:, 1]], 1) * 10).astype(int); aus['bauten'].append([0, round(float(y[i]) * 100), np.vstack([O[:1], np.diff(O, axis=0)]).ravel().tolist()])
print({k: len(v) for k, v in aus.items()}); json.dump(aus, open(f'{ROH}/aus/luecken.json', 'w'), ensure_ascii=False); pickle.dump(KNEU, open(f'{ROH}/aus/luecken.pkl', 'wb'))
