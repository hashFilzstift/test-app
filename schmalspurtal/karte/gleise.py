"""Übernimmt jedes einzelne Gleis aus OpenStreetMap an seiner echten Stelle und legt seine Höhe fest. Maßstab 1:1, alles in Metern."""
import gzip, json, math, pickle, re, sys
from collections import Counter, defaultdict
import numpy as np, scipy.sparse as sp
from pypardiso import spsolve
from pyproj import Transformer
from scipy.ndimage import map_coordinates
from scipy.spatial import cKDTree
from shapely.geometry import LineString, Point
from shapely.prepared import prep
from shapely.strtree import STRtree

ROH = sys.argv[1] if len(sys.argv) > 1 else 'roh'
T = Transformer.from_crs('EPSG:4326', '+proj=tmerc +lat_0=51 +lon_0=13.4 +k=1 +x_0=0 +y_0=0 +ellps=GRS80 +units=m', always_xy=True)
D = pickle.load(open(f'{ROH}/aus/netz.pkl', 'rb')); A = pickle.load(open(f'{ROH}/aus/wasser.pkl', 'rb')); X0, X1, Y0, Y1, W = A['rand']; B = A['boden']
bei = lambda P: map_coordinates(B, [(Y1 - P[:, 1]) / W - 0.5, (P[:, 0] - X0) / W - 0.5], order=1, mode='nearest')
bahn = json.load(gzip.open(f'{ROH}/bahn.json.gz')); kn = [e for e in bahn if e['type'] == 'node']; xy = np.array(T.transform([e['lon'] for e in kn], [e['lat'] for e in kn])).T
N = {e['id']: p for e, p in zip(kn, xy)}; NT = {e['id']: e['tags'] for e in kn if e.get('tags')}; del kn
gebiet = prep(D['gebiet'].buffer(200))
zahl = lambda t: int(m.group()) if (m := re.match(r'\s*\d+', t or '')) else None
KL = {'siding': 2, 'yard': 3, 'spur': 4, 'crossover': 5}


def art(t):
    g = [int(x) for x in re.findall(r'\d+', t.get('gauge', ''))]; s = max(g) if g else (1435 if t['railway'] != 'narrow_gauge' else 600)
    if s < 350: return None
    kl = KL.get(t.get('service')) or (0 if t.get('usage') == 'main' else 1 if t.get('usage') in ('branch', 'tourism') or t['railway'] == 'light_rail' else 6)
    return (s, kl, 1 if t.get('electrified') == 'contact_line' else 0, zahl(t.get('maxspeed')) or 0, 1 if t.get('bridge') not in (None, 'no') else 0, 1 if t.get('tunnel') in ('yes', 'covered') else 0, zahl((t.get('layer') or '0').replace('-', '')) * (-1 if (t.get('layer') or '').startswith('-') else 1) if re.match(r'-?\d', t.get('layer') or '0') else 0)


seg = defaultdict(list); wege = 0
for w in bahn:
    if w['type'] != 'way': continue
    a = art(w['tags'])
    if not a or len(w['nodes']) < 2 or not gebiet.intersects(LineString([N[i] for i in w['nodes']])): continue
    wege += 1; pd = {'forward': 1, 'backward': -1}.get(w['tags'].get('railway:preferred_direction'), 0)
    for p, q in zip(w['nodes'], w['nodes'][1:]):
        if p != q: seg[p].append((q, a, pd)); seg[q].append((p, a, -pd))
knoten = {i for i, l in seg.items() if len(l) != 2 or l[0][1] != l[1][1]}
ketten = []; sah = set()
def gehen(p, s):
    l = [p]; q, a, pd = s
    while True:
        sah.add((l[-1], q)); sah.add((q, l[-1])); l.append(q)
        if q in knoten: break
        w = [x for x in seg[q] if x[0] != l[-2]]
        if not w or q == l[0]: break
        q = w[0][0]
    return l, a, pd
for p in knoten:
    for s in seg[p]:
        if (p, s[0]) not in sah: ketten.append(gehen(p, s))
for p in seg:  # geschlossene Ringe ohne Weiche
    for s in seg[p]:
        if (p, s[0]) not in sah: knoten.add(p); ketten.append(gehen(p, s))
print('Wege', wege, 'Gleisstücke', len(ketten), 'Knoten', len(knoten), 'Weichen', sum(len(seg[i]) == 3 for i in knoten), 'km', round(sum(LineString([N[i] for i in l]).length for l, _, _ in ketten) / 1000), Counter(a[0] for _, a, _ in ketten).most_common(8))

# ---------- Punkte: OSM-Punkte, dazwischen höchstens 40 m ----------
nr = {}; P, frei, ebene = [], [], []
def neu(p, f, e): P.append(p); frei.append(f); ebene.append(e); return len(P) - 1
for i in knoten: nr[i] = neu(N[i], 0, 0)
for k in ketten:
    pass
K = []
for l, a, pd in ketten:
    ix = [nr[l[0]]]
    for p, q in zip(l, l[1:]):
        d = np.hypot(*(N[q] - N[p])); m = max(1, int(math.ceil(d / 40)))
        for j in range(1, m): ix.append(neu(N[p] + (N[q] - N[p]) * j / m, a[4] or a[5], a[6]))
        ix.append(nr[q] if q in knoten else neu(N[q], a[4] or a[5], a[6]))
    K.append(dict(ix=np.array(ix), a=a, pd=pd, ka=l[0], kb=l[-1]))
P = np.array(P); n = len(P); frei = np.array(frei, bool); print('Punkte', n)
for i in knoten:
    if all(s[1][4] or s[1][5] for s in seg[i]): frei[nr[i]] = True
z = bei(P); g = np.full(n, 0.0)
rows, cols, vals, rhs = [], [], [], []; nz = 0
def dazu(I, V, soll=None):
    """Fügt viele Gleichungen auf einmal an: Spalten I (m x k), Werte V, Sollwerte."""
    global nz
    m = len(I); rows.append(np.repeat(np.arange(nz, nz + m), I.shape[1])); cols.append(I.ravel()); vals.append(V.ravel()); rhs.append(np.zeros(m) if soll is None else soll); nz += m
SA, SB, SG = [], [], []; k3, v3 = [], []
for k in K:
    ix = k['ix']; d = np.maximum(0.5, np.hypot(*np.diff(P[ix], axis=0).T)); k['d'] = d; np.add.at(g, ix[:-1], d / 2); np.add.at(g, ix[1:], d / 2)
    SA.append(ix[:-1]); SB.append(ix[1:]); SG.append(np.full(len(d), 0.031 if k['a'][0] > 1200 else 0.042))
    if len(ix) > 2: a, b = 1 / d[:-1], 1 / d[1:]; f = np.sqrt((d[:-1] + d[1:]) / 2); k3.append(np.stack([ix[:-2], ix[1:-1], ix[2:]], 1)); v3.append(np.stack([a, -a - b, b], 1) * 900 / f[:, None])
# Über Weichen hinweg läuft die Neigung durch
arm = defaultdict(list)
for j, k in enumerate(K): ix = k['ix']; arm[k['ka']].append((j, 0, ix[1], k['d'][0])); arm[k['kb']].append((j, 1, ix[-2], k['d'][-1]))
tang = {}
for i, l in arm.items():
    c = nr[i]; R = [(P[x[2]] - P[c]) / max(1e-6, np.hypot(*(P[x[2]] - P[c]))) for x in l]; best = None
    for x in range(len(l)):
        for y in range(x + 1, len(l)):
            s = float(R[x] @ R[y])
            if s < -0.8:
                a, b = 1 / l[x][3], 1 / l[y][3]; k3.append(np.array([[l[x][2], c, l[y][2]]])); v3.append(np.array([[a, -a - b, b]]) * 900 / math.sqrt((l[x][3] + l[y][3]) / 2))
            if best is None or s < best[0]: best = (s, R[x] - R[y])
    if best and best[0] < -0.7: tang[i] = best[1] / np.hypot(*best[1])
dazu(np.vstack(k3), np.vstack(v3))
# Nachbargleise liegen gleich hoch
seg_a, seg_b = np.concatenate(SA), np.concatenate(SB); seg_k = np.concatenate([np.full(len(k['d']), j) for j, k in enumerate(K)]); ma = (P[seg_a] + P[seg_b]) / 2; kd = cKDTree(ma)
eb = np.array(ebene); paar = kd.query_ball_point(P, 26); I, V = [], []; punkt_k = defaultdict(set)
for j, k in enumerate(K):
    for x in k['ix'][[0, -1]]: punkt_k[int(x)].add(j)
kv = np.full(n, -1)
for j, k in enumerate(K): kv[k['ix'][1:-1]] = j
for i in range(n):
    if frei[i]: continue
    besser = {}
    for s in paar[i]:
        j = seg_k[s]
        if j == kv[i] or j in punkt_k.get(i, ()) or frei[seg_a[s]] and frei[seg_b[s]]: continue
        a, b = P[seg_a[s]], P[seg_b[s]]; v = b - a; t = float(np.clip((P[i] - a) @ v / max(1e-6, v @ v), 0, 1)); q = np.hypot(*(a + v * t - P[i]))
        if q < 9 and (j not in besser or besser[j][0] > q): besser[j] = (q, s, t)
    for q, s, t in sorted(besser.values())[:4]: I.append((i, seg_a[s], seg_b[s])); V.append((1.0, t - 1, -t))
dazu(np.array(I), np.array(V) * 2.5); print('Kopplungen', len(I))
# Kreuzungen ohne gemeinsamen Punkt: das Gleis auf der Brücke liegt darüber
L = [LineString(P[k['ix']]) for k in K]; baum = STRtree(L); hoch, ueber = [], 0
fl = [LineString(f['P']) for f in A['fluesse']]; fbaum = STRtree(fl); pt = lambda g_: [np.array(q.coords[0]) for q in (g_.geoms if hasattr(g_, 'geoms') else [g_])]
stelle = lambda k, q: (lambda dd: (k['ix'][int(dd.argmin())], float(dd.min())))(np.hypot(*(P[k['ix']] - q).T))
br = [j for j, k in enumerate(K) if k['a'][4]]
for j in br:
    k = K[j]
    for m in baum.query(L[j]):
        k2 = K[m]
        if m == j or {k['ka'], k['kb']} & {k2['ka'], k2['kb']} or k2['a'][6] >= k['a'][6] and k2['a'][4] or not L[j].intersects(L[m]): continue
        for q in pt(L[j].intersection(L[m])): (a, _), (b, _) = stelle(k, q), stelle(k2, q); hoch.append((a, b)); ueber += 1
hoch = np.array(hoch) if hoch else np.zeros((0, 2), int)
fz, fs, wasser = [], [], []
for j, k in enumerate(K):
    if k['a'][5]: continue
    for m in fbaum.query(L[j]):
        if not L[j].intersects(fl[m]): continue
        f = A['fluesse'][m]
        for q in pt(L[j].intersection(fl[m])): r = int(np.argmin(np.hypot(*(f['P'] - q).T))); a, _ = stelle(k, q); fz.append(a); fs.append(f['h'][r] + 4.2); wasser.append((j, q, float(f['b'][r])))
print('Überwerfungen', ueber, 'Flussquerungen', len(fz))
gw = np.sqrt(np.where(frei, 1e-7, 2.2e-3) * g); dazu(np.arange(n)[:, None], gw[:, None], z * gw)
M0 = sp.csr_matrix((np.concatenate(vals), (np.concatenate(rows), np.concatenate(cols))), shape=(nz, n)); r0 = np.concatenate(rhs); sd = np.concatenate([k['d'] for k in K]); sg = np.concatenate(SG)
last = np.zeros(len(sd)); soll = np.zeros(len(sd)); fz, fs = np.array(fz), np.array(fs); fw = np.zeros(len(fz)); hw = np.zeros(len(hoch))
for runde in range(40):
    q = np.nonzero(last)[0]; m = len(q); E = [M0]; R = [r0]
    if m: E.append(sp.csr_matrix((np.concatenate([last[q] / sd[q], -last[q] / sd[q]]), (np.tile(np.arange(m), 2), np.concatenate([seg_b[q], seg_a[q]]))), shape=(m, n))); R.append(last[q] * soll[q])
    E.append(sp.csr_matrix((fw, (np.arange(len(fz)), fz)), shape=(len(fz), n))); R.append(fw * fs); E.append(sp.csr_matrix((np.concatenate([hw, -hw]), (np.tile(np.arange(len(hoch)), 2), np.concatenate([hoch[:, 0], hoch[:, 1]]))), shape=(len(hoch), n))); R.append(hw * 6.4)
    M = sp.vstack(E).tocsr(); y = spsolve((M.T @ M + sp.eye(n) * 1e-9).tocsr(), M.T @ np.concatenate(R)); st = (y[seg_b] - y[seg_a]) / sd; ue = np.abs(st) > sg * 1.03; tief = y[fz] < fs - 0.3; eng = y[hoch[:, 0]] - y[hoch[:, 1]] < 6.0
    if not ue.any() and not tief.any() and not eng.any(): break
    last[ue] = np.minimum(3000, last[ue] * 1.8 + 30); soll[ue] = np.sign(st[ue]) * sg[ue] * 0.98; fw[tief] = np.minimum(300, fw[tief] * 2 + 1); hw[eng] = np.minimum(300, hw[eng] * 2 + 1)
print('Runden', runde + 1, 'zu steil', int(ue.sum()), 'zu tief über Wasser', int(tief.sum()), 'zu eng', int(eng.sum()), 'steilste ‰', round(float(np.percentile(np.abs(st), 99.99)) * 1000)); ab = y - z; print('über Boden 0,1/1/10/50/90/99/99,9 %', np.percentile(ab, [0.1, 1, 10, 50, 90, 99, 99.9]).round(1))
for k in K:
    k['P'] = P[k['ix']]; k['y'] = y[k['ix']]; R_ = []
    for o, i in ((0, k['ka']), (1, k['kb'])):
        r = (k['P'][1] - k['P'][0]) if o == 0 else (k['P'][-1] - k['P'][-2]); r = r / max(1e-6, np.hypot(*r)); t = tang.get(i); R_.append(None if t is None or abs(t @ r) < 0.86 else t * np.sign(t @ r))
    k['t'] = R_
bock = {i for i in knoten if len(seg[i]) == 1 and NT.get(i, {}).get('railway') == 'buffer_stop'}
print('Prellböcke', len(bock), 'offene Enden', sum(len(seg[i]) == 1 for i in knoten))
sig = Counter(t.get('railway') for i, t in NT.items() if i in seg); print(sig.most_common(5))
# ---------- Bahnsteige und Gebäude ----------
gk = cKDTree(P); bau = []
gh = lambda c: (lambda d, i: float(y[i]) if d < 60 else None)(*gk.query(c))
for e in json.load(gzip.open(f'{ROH}/bahnsteige.json.gz')):
    t = e['tags']; ring = lambda g_: np.array(T.transform([p['lon'] for p in g_ if p], [p['lat'] for p in g_ if p])).T; h = zahl(re.sub(r'^0[.,]', '', t.get('height', ''))) if t.get('height') else None
    teile = [e['geometry']] if e['type'] == 'way' else [m['geometry'] for m in e.get('members', []) if m.get('geometry') and m['role'] != 'inner'] if e['type'] == 'relation' else []
    for g_ in teile:
        Q = ring(g_)
        if len(Q) < 2 or not gebiet.contains(Point(Q[0])): continue
        zu = len(Q) > 3 and np.hypot(*(Q[0] - Q[-1])) < 0.1; h0 = gh(Q.mean(0))
        if t.get('railway') == 'platform': bau.append((0 if zu else 1, Q[:-1] if zu else Q, h0 if h0 is not None else float(bei(Q.mean(0)[None])[0])))
        elif zu and t.get('railway') not in ('turntable', 'traverser'): bau.append((2 if t.get('building') == 'train_station' else 3, Q[:-1], h0 if h0 is not None else float(bei(Q.mean(0)[None])[0])))
        elif zu and t.get('railway') == 'turntable': bau.append((4, Q[:-1], h0 or float(bei(Q.mean(0)[None])[0])))
print('Bauten', Counter(b[0] for b in bau))
pickle.dump(dict(K=K, kn={i: (P[nr[i]], float(y[nr[i]]), 1 if i in bock else 2 if len(seg[i]) == 1 else 0) for i in knoten}, bau=bau, wasser=wasser), open(f'{ROH}/aus/gleise.pkl', 'wb'))
