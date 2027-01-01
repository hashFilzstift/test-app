"""Verkleinert Straßen und Gebäude und legt Höhen fest: Brücken über und unter der Bahn, Bahnübergänge auf Schienenhöhe. Schreibt strassen.bin, strassen.json und haeuser.bin.
Aufruf: strassen_packen.py roh daten – braucht roh/aus/gleise.pkl und roh/aus/wasser.pkl."""
import gzip, heapq, json, math, os, pickle, sys, zlib
from collections import defaultdict
import numpy as np, shapely
from shapely.geometry import LineString
from shapely.strtree import STRtree

ROH, ZIEL = sys.argv[1:3]
A = pickle.load(open(f'{ROH}/aus/wasser.pkl', 'rb')); X0, X1, Y0, Y1, W = A['rand']; B = np.round(A['boden'] * 5) / 5; GL = pickle.load(open(f'{ROH}/aus/gleise.pkl', 'rb'))['K'] + (pickle.load(open(f'{ROH}/aus/luecken.pkl', 'rb')) if os.path.exists(f'{ROH}/aus/luecken.pkl') else [])
pack = lambda b: (lambda c: c.compress(b) + c.flush())(zlib.compressobj(9, zlib.DEFLATED, -15))


def raster(x, y):
    """Dieselbe weiche Höhe, die auch das Spiel rechnet."""
    fx = np.clip((x - X0) / W - 0.5, 1, B.shape[1] - 3); fz = np.clip((Y1 - y) / W - 0.5, 1, B.shape[0] - 3); i = fx.astype(int); j = fz.astype(int); u, v = fx - i, fz - j
    w = lambda t: ((1 - t) ** 3 / 6, (3 * t ** 3 - 6 * t * t + 4) / 6, (-3 * t ** 3 + 3 * t * t + 3 * t + 1) / 6, t ** 3 / 6); a, b = w(u), w(v); h = np.zeros(len(x))
    for q in range(4):
        for p in range(4): h += B[j + q - 1, i + p - 1] * b[q] * a[p]
    return h


def strom(z):
    """Ganze Zahlen als Folge von Siebenerpäckchen; negative abwechselnd mit positiven."""
    a = np.asarray(z, np.int64); a = np.where(a >= 0, a * 2, -a * 2 - 1); k = np.ones(len(a), int)
    for s in range(1, 6): k += a >= (1 << 7 * s)
    o = np.concatenate([[0], np.cumsum(k)]); aus = np.zeros(o[-1], np.uint8)
    for s in range(6): m = k > s; aus[o[:-1][m] + s] = ((a[m] >> 7 * s) & 127) | np.where(k[m] > s + 1, 128, 0)
    return aus.tobytes()


def morton(x, y, m=200):
    i, j = ((x - X0) / m).astype(np.int64), ((Y1 - y) / m).astype(np.int64); r = np.zeros(len(i), np.int64)
    for b in range(12): r |= ((i >> b) & 1) << 2 * b | ((j >> b) & 1) << 2 * b + 1
    return r


# ---------- Wege zu Zügen verbinden ----------
wege = json.load(gzip.open(f'{ROH}/strassen.json.gz')); D = np.load(f'{ROH}/strassen-punkte.npz'); px, py, ref = D['x'], D['y'], D['ref']
n = np.array([w[9] for w in wege]); o = np.concatenate([[0], np.cumsum(n)]); _, kn = np.unique(ref, return_inverse=True); del ref, D
kx = np.zeros(kn.max() + 1); ky = np.zeros_like(kx); kx[kn] = px; ky[kn] = py; drin = (kx > X0 + 400) & (kx < X1 - 400) & (ky > Y0 + 400) & (ky < Y1 - 400)
ziel = np.zeros(len(kx), np.int32); np.add.at(ziel, kn, 2); enden = np.concatenate([kn[o[:-1]], kn[o[1:] - 1]]); np.add.at(ziel, enden, -1)  # Arme je Knoten: innen zwei, am Ende einer
W_ = []; lage = {}
for i, w in enumerate(wege):
    P = kn[o[i]:o[i + 1]]; P = P[np.concatenate([[True], P[1:] != P[:-1]])]
    if w[6] == -1: P = P[::-1]; w[6] = 1
    q = np.nonzero(~drin[P])[0]
    if len(q):
        teile = [t for t in np.split(np.arange(len(P)), q) if len(t) and True]; teile = [t[drin[P[t]]] for t in teile]; teile = [P[t] for t in teile if len(t) > 1]
    else: teile = [P] if len(P) > 1 else []
    for t in teile: W_.append([tuple(w[:9]), t])
am = defaultdict(list)
for i, (k, P) in enumerate(W_): am[P[0]].append((i, 0)); am[P[-1]].append((i, 1))
weg = np.zeros(len(W_), bool); Z = []
for i in range(len(W_)):
    if weg[i]: continue
    k, P = W_[i]; weg[i] = True; teile = [P]
    for e in (1, 0):
        while True:
            c = teile[-1][-1] if e else teile[0][0]
            if ziel[c] != 2: break
            l = [q for q in am[c] if not weg[q[0]] and W_[q[0]][0] == k]
            if len(l) != 1: break
            j, s = l[0]; Q = W_[j][1]
            if k[6] and s == e: break  # Einbahn nur in Fahrtrichtung verlängern
            weg[j] = True
            if e: teile.append(Q[1:] if s == 0 else Q[::-1][1:])
            else: teile.insert(0, Q[:-1] if s == 1 else Q[::-1][:-1])
    Z.append([k, np.concatenate(teile)])
print('Wege', len(wege), 'Züge', len(Z), 'km', round(sum(np.hypot(np.diff(kx[P]), np.diff(ky[P])).sum() for _, P in Z) / 1000), flush=True)

# ---------- Kreuzungen mit der Bahn ----------
RL = [LineString(k['P']) for k in GL]; baum = STRtree(RL); lz = [np.column_stack([kx[P], ky[P]]) for _, P in Z]; SL = shapely.linestrings(np.vstack(lz), indices=np.repeat(np.arange(len(lz)), [len(q) for q in lz]))
si, gi = baum.query(SL, predicate='intersects'); print('Kreuzungen mit Gleisen', len(si))
ueb = [(u[1], u[2], u[3]) for u in json.load(gzip.open(f'{ROH}/uebergaenge.json.gz'))]; from scipy.spatial import cKDTree
ukd = cKDTree(np.array([u[:2] for u in ueb])); stellen = defaultdict(list); hohl = []; BUE = []; art = defaultdict(int)
for s, g in zip(si, gi):
    k = Z[s][0]; r = GL[g]; q = SL[s].intersection(RL[g])
    for p in (q.geoms if hasattr(q, 'geoms') else [q]):
        if p.geom_type != 'Point': p = p.interpolate(0.5, normalized=True)
        u = RL[g].project(p); d = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(r['P'], axis=0).T))]); y = float(np.interp(u, d, r['y'])); st = SL[s].project(p); da = ukd.query((p.x, p.y))[0]
        if k[4]: art['Tunnel'] += 1; continue
        if r['a'][5]:  # kurzer Bahntunnel: in Wirklichkeit eine Straßenbrücke über dem Gleis
            if RL[g].length < 170: stellen[s].append((st, 1, y + 6.2)); art['Straße über kurzem Tunnel'] += 1
            else: art['Tunnel'] += 1
            continue
        if k[3] and not (r['a'][4] and r['a'][6] > k[7]): stellen[s].append((st, 1, y + 6.5)); art['Straße oben'] += 1
        elif r['a'][4] or k[7] < 0: stellen[s].append((st, -1, y - 5.4)); hohl.append((p.x, p.y, y - 5.4)); art['Straße unten'] += 1
        else: stellen[s].append((st, 0, y - 0.02)); BUE.append((s, st, p.x, p.y, y, da < 30, ueb[ukd.query((p.x, p.y))[1]][2] if da < 30 else '', g)); art['Übergang' if da < 30 else 'Übergang ohne Zeichen'] += 1
print(dict(art), flush=True)
# Straßenbrücken über Straßen und Wasser
br = [i for i, z in enumerate(Z) if z[0][3]]; boden = [i for i, z in enumerate(Z) if not z[0][3] and not z[0][4]]; sb = STRtree(SL[boden]); a_, b_ = sb.query(SL[br], predicate='crosses')
for i, j in zip(a_, b_):
    p = SL[br[i]].intersection(SL[boden[j]]); p = p.geoms[0] if hasattr(p, 'geoms') else p
    if p.geom_type == 'Point': stellen[br[i]].append((SL[br[i]].project(p), 1, float(raster(np.array([p.x]), np.array([p.y]))[0]) + 5.3))
FL = [LineString(f['P']) for f in A['fluesse']]; fb = STRtree(FL); a_, b_ = fb.query(SL[br], predicate='intersects')
for i, j in zip(a_, b_):
    p = SL[br[i]].intersection(FL[j]); p = p.geoms[0] if hasattr(p, 'geoms') else p; f = A['fluesse'][j]
    if p.geom_type == 'Point': stellen[br[i]].append((SL[br[i]].project(p), 1, float(f['h'][np.argmin(np.hypot(*(f['P'] - (p.x, p.y)).T))]) + 2.2 + min(2.5, float(np.median(f['b'])) * 0.03)))

# ---------- Punkte verdichten, Stellen einfügen, Höhen über das Netz ausbreiten ----------
VX, VY = [kx], [ky]; nv = len(kx); V = []
for i, (k, P) in enumerate(Z):
    d = np.hypot(np.diff(kx[P]), np.diff(ky[P])); s = np.concatenate([[0], np.cumsum(d)]); neu = []
    if i in stellen or d.max() > 40:
        for q in np.nonzero(d > 40)[0]: m = int(math.ceil(d[q] / 40)); neu += [s[q] + d[q] * t / m for t in range(1, m)]
        for st, a, y in stellen.get(i, ()): neu += [st] if a else [v for v in (st - 4, st, st + 4) if 0.5 < v < s[-1] - 0.5]
    if neu:
        neu = np.unique(np.round(neu, 2)); neu = neu[np.abs(neu[:, None] - s[np.clip(np.searchsorted(s, neu)[:, None] + [-1, 0], 0, len(s) - 1)]).min(1) > 0.4]
        x, y = np.interp(neu, s, kx[P]), np.interp(neu, s, ky[P]); nr = np.arange(nv, nv + len(neu)); nv += len(neu); VX.append(x); VY.append(y); o_ = np.argsort(np.concatenate([s, neu]), kind='stable'); V.append((np.concatenate([P, nr])[o_], np.concatenate([s, neu])[o_]))
    else: V.append((P, s))
VX, VY = np.concatenate(VX), np.concatenate(VY); N = len(VX); G = raster(VX, VY); ab = np.zeros(N); fest = np.zeros(N, bool); print('Punkte', N, flush=True)
ea = np.concatenate([p[:-1] for p, _ in V]); eb = np.concatenate([p[1:] for p, _ in V]); el = np.concatenate([np.diff(s) for _, s in V]); bruecke = np.repeat([bool(z[0][3]) for z in Z], [len(p) - 1 for p, _ in V])
I = np.concatenate([ea, eb]); J = np.concatenate([eb, ea]); L = np.tile(el, 2); BR = np.tile(bruecke, 2); q = np.argsort(I, kind='stable'); I, J, L, BR = I[q], J[q], L[q], BR[q]; zeig = np.searchsorted(I, np.arange(N + 1)); nurB = np.ones(N, bool); nurB[I[~BR]] = False; nurB[np.diff(zeig) == 0] = False
# Flussnähe: Straßen am Ufer liegen über dem Wasser
fp = np.vstack([f['P'] for f in A['fluesse']]); fh = np.concatenate([f['h'] for f in A['fluesse']]); fw = np.concatenate([f['b'] for f in A['fluesse']]) / 2; fk = cKDTree(fp); d, i = fk.query(np.column_stack([VX, VY]), distance_upper_bound=90); ok = np.isfinite(d); nass = np.zeros(N); nass[ok] = np.where(d[ok] < fw[i[ok]] + 16, fh[i[ok]] + 1.1 - G[ok], 0); ab = np.where(nurB, 0, np.clip(nass, 0, 4)); del fp, fh, fw
unten = {}; oben = {}; gleich = {}
for s, l in stellen.items():
    p, t = V[s]
    for st, a, y in l:
        for c in ([int(np.argmin(np.abs(t - st)))] if a else np.nonzero(np.abs(t - st) < 4.6)[0]):
            v = int(p[c]); w = y - G[v]
            if a > 0: oben[v] = max(oben.get(v, -99), y)
            elif a < 0: unten[v] = min(unten.get(v, 99), w)
            else: gleich[v] = w
def breit(start, vz, steil, absolut=False):
    """Höchster (vz 1) oder tiefster Wert, der mit begrenzter Steigung von den Startpunkten aus nötig ist."""
    best = {}; H = [(-vz * w, v) for v, w in start.items()]; heapq.heapify(H)
    while H:
        w, v = heapq.heappop(H); w = -vz * w
        if v in best: continue
        best[v] = w
        for e in range(zeig[v], zeig[v + 1]):
            u = int(J[e])
            if absolut and not BR[e] or u in best: continue
            c = w - vz * L[e] * steil
            if absolut or c * vz > 0.05: heapq.heappush(H, (-vz * c, u))
    return best
# Brücken: nötige Höhe entlang der Brücke, an den Enden auf die Rampen übertragen
soll = breit(oben, 1, 0.045, True); hoch = {v: y - G[v] for v, y in soll.items() if not nurB[v] and y - G[v] > 0}; hoch.update({v: w for v, w in gleich.items() if w > 0}); tief = {**unten, **{v: w for v, w in gleich.items() if w < 0}}; tief = {v: w for v, w in tief.items() if w < 0}
for v, w in breit(hoch, 1, 0.055).items(): ab[v] = max(ab[v], w)
for v, w in breit(tief, -1, 0.055).items(): ab[v] = min(ab[v], w) if ab[v] <= 0.3 or v in tief else ab[v]
for v, w in gleich.items(): ab[v] = w
H = G + ab; innen = np.nonzero(nurB)[0]; print('Brückenpunkte', len(innen), 'angehoben', len(hoch), 'abgesenkt', len(tief))
import scipy.sparse as sp
from scipy.sparse.linalg import spsolve
nr = np.full(N, -1); nr[innen] = np.arange(len(innen)); m = (nr[I] >= 0) & BR; w = 1 / np.maximum(0.3, L[m]); r, c = nr[I[m]], nr[J[m]]; dia = np.bincount(r, w, len(innen)); rs = np.zeros(len(innen)); u = c < 0; np.add.at(rs, r[u], w[u] * H[J[m][u]]); allein = dia == 0; dia[allein] = 1
M = sp.diags(dia + 1e-9) - sp.csr_matrix((w[~u], (r[~u], c[~u])), shape=(len(innen),) * 2); H[innen] = spsolve(M.tocsc(), rs)
frei_ = H[innen] < 1; H[innen[frei_]] = G[innen[frei_]]  # Brücken ohne Anschluss
for v, y in soll.items():
    if nurB[v]: H[v] = max(H[v], y)
ab = H - G; print('Abweichung vom Boden %', np.percentile(ab, [0.1, 1, 50, 99, 99.9]).round(1), flush=True)

# ---------- Vereinfachen: Kreuzungen und Höhenknicke bleiben ----------
grad = np.diff(zeig); bleibt = grad > 2; teil, tz = [], []; stueck = []
for i, (p, t) in enumerate(V):
    h = ab[p]; k = bleibt[p].copy(); k[[0, -1]] = True
    if Z[i][0][3]: h = H[p]
    if len(p) > 2: dd = np.maximum(0.5, np.diff(t)); kn_ = np.abs((h[2:] - h[1:-1]) / dd[1:] - (h[1:-1] - h[:-2]) / dd[:-1]) * np.minimum(dd[1:], dd[:-1]); k[1:-1] |= kn_ > 0.12
    c = np.nonzero(k)[0]; stueck.append(c)
    for a, b in zip(c, c[1:]): teil.append(p[a:b + 1]); tz.append(i)
ix = np.repeat(np.arange(len(teil)), [len(t) for t in teil]); al = np.concatenate(teil); LS = shapely.linestrings(np.column_stack([VX[al], VY[al], al]), indices=ix); LS = shapely.simplify(LS, 0.45, preserve_topology=False); co, ci = shapely.get_coordinates(LS, include_z=True, return_index=True); gr = np.searchsorted(ci, np.arange(len(teil) + 1)); cid = co[:, 2].astype(np.int64)
fertig = defaultdict(list)
for j, i in enumerate(tz): q = cid[gr[j]:gr[j + 1]]; fertig[i].append(q if not fertig[i] else q[1:])
R = []; refs = {'': 0}
for i, (k, _) in enumerate(Z):
    if i not in fertig: continue
    p = np.concatenate(fertig[i]); q = refs.setdefault(k[2].split(';')[0].strip() if k[0] < 5 else '', len(refs)); R.append((k, q, p, i))
print('Punkte nach dem Vereinfachen', sum(len(r[2]) for r in R), 'Nummern', len(refs), flush=True)
m = morton(np.array([VX[r[2][0]] for r in R]), np.array([VY[r[2][0]] for r in R])); R = [R[i] for i in np.argsort(m, kind='stable')]
E = 5; qx = np.round(VX * E).astype(np.int64); qz = np.round(-VY * E).astype(np.int64); kopf = [len(R)]; ve = vx = vz = 0
for k, q, p, i in R: kopf += [k[0] | k[1] << 3 | k[3] << 4 | k[4] << 5 | (1 if k[6] else 0) << 6 | k[8] << 7, min(9, k[5]), q, len(p)]
al = np.concatenate([r[2] for r in R]); dx = np.diff(qx[al], prepend=0); dz = np.diff(qz[al], prepend=0); hh = np.round(ab[al] * 10).astype(np.int64) * 2; hh = np.where(hh >= 0, hh, hh) + np.where(grad[al] > 2, 1, 0)
T = [strom(kopf), strom(dx), strom(dz), strom(hh)]; roh = np.array([len(t) for t in T], np.int32).tobytes() + b''.join(T); open(f'{ZIEL}/strassen.bin', 'wb').write(pack(roh))
pickle.dump([(k[0], k[1], k[3], k[4], k[5], 1 if k[6] else 0, np.column_stack([VX[q], VY[q], ab[q]])) for k, _, q, _ in R], open(f'{ROH}/aus/strassen.pkl', 'wb'))  # für strassenbahn_packen.py
# ---------- Bahnübergänge: benachbarte Gleise zusammenfassen ----------
GR = []; nachher = {r[3]: j for j, r in enumerate(R)}
for s, st, x, y, h, echt, schranke, g in sorted(BUE, key=lambda b: (b[0], b[1])):
    if GR and GR[-1]['s'] == s and st - GR[-1]['b'] < 22: GR[-1]['b'] = st; GR[-1]['h'] = max(GR[-1]['h'], h); GR[-1]['k'] |= schranke not in ('', 'no'); GR[-1]['n'] = GR[-1]['n'] or schranke == 'no'
    else: GR.append(dict(s=s, a=st, b=st, h=h, k=schranke not in ('', 'no'), n=schranke == 'no'))
LU = []
for g in GR:
    a, b = SL[g['s']].interpolate(g['a']), SL[g['s']].interpolate(g['b']); c, d = SL[g['s']].interpolate(max(0, g['a'] - 3)), SL[g['s']].interpolate(g['b'] + 3); w = math.atan2(-(d.y - c.y), d.x - c.x); LU.append([round((a.x + b.x) / 2, 1), round(-(a.y + b.y) / 2, 1), round(g['h'], 2), round(w, 3), round(g['b'] - g['a'], 1), Z[g['s']][0][0], 1 if g['k'] else 2 if g['n'] else 0])
json.dump(dict(quelle='© OpenStreetMap-Mitwirkende, ODbL 1.0', nummern=list(refs), uebergaenge=LU, hohl=[[round(x), round(-y), round(h, 1)] for x, y, h in hohl]), open(f'{ZIEL}/strassen.json', 'w'), ensure_ascii=False, separators=(',', ':')); print('Übergänge', len(LU), 'Unterführungen', len(hohl))

# ---------- Gebäude ----------
g = np.load(f'{ROH}/gebaeude.npz'); p, a = g['p'], g['a']; w, d, r, f, voll, typ, et = a.T; ok = (f >= 38) & (w < 400) & (d < 400) & (p[:, 0] > X0 + 400) & (p[:, 0] < X1 - 400) & (p[:, 1] > Y0 + 400) & (p[:, 1] < Y1 - 400) & ~((typ == 5) & (f < 60)); print('Gebäude', len(f), 'davon groß genug', int(ok.sum()))
p, w, d, r, f, voll, typ, et = p[ok], w[ok], d[ok], r[ok], f[ok], voll[ok], typ[ok], et[ok]; s = np.where(voll < 0.8, np.maximum(0.55, voll / 0.9), 1); lang = w >= d; w, d = np.where(lang, w, w * s), np.where(lang, d * s, d); dreh = np.where(lang, r, r + 90); w, d = np.where(lang, w, d), np.where(lang, d, w)  # w ist jetzt die lange Seite, dreh ihr Winkel gegen Osten
m = np.argsort(morton(p[:, 0], p[:, 1], 100), kind='stable'); p, w, d, dreh, typ, et = p[m], w[m], d[m], dreh[m], typ[m], et[m]
x = np.round(p[:, 0] * 2).astype(np.int64); z = np.round(-p[:, 1] * 2).astype(np.int64); T = [strom(np.diff(x, prepend=0)), strom(np.diff(z, prepend=0)), strom(np.round(w * 2).astype(int)), strom(np.round(d * 2).astype(int)), (np.round(dreh / 180 * 64).astype(int) % 64).astype(np.uint8).tobytes(), (typ.astype(int) | np.clip(np.round(et), 0, 31).astype(int) << 3).astype(np.uint8).tobytes()]
roh = np.array([len(x)] + [len(t) for t in T], np.int32).tobytes() + b''.join(T); open(f'{ZIEL}/haeuser.bin', 'wb').write(pack(roh))
import os
for n_ in ('strassen.bin', 'strassen.json', 'haeuser.bin'): print(n_, os.path.getsize(f'{ZIEL}/{n_}') // 1024, 'KB')
