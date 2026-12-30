"""Legt die Höhen der Strecken fest: möglichst am Gelände, mit sanften Übergängen und begrenzter Steigung. Werte in Spieleinheiten."""
import pickle, sys
import numpy as np
import scipy.sparse as sp
from scipy.ndimage import gaussian_filter, map_coordinates, percentile_filter, gaussian_filter1d
from scipy.sparse.linalg import spsolve

ROH = sys.argv[1] if len(sys.argv) > 1 else 'roh'
D = pickle.load(open(f'{ROH}/aus/netz.pkl', 'rb')); Z = np.load(f'{ROH}/hoehen.npz'); H = Z['h'].astype(np.float32) / 10; X0, X1, Y0, Y1, W = Z['rand']
LANG, HOCH = 10, 5  # 1 Einheit sind 10 m Strecke, aber nur 5 m Höhe
G_ = pickle.load(open(f'{ROH}/aus/wasser.pkl', 'rb')); boden = G_['boden']  # schon passend zu den geglätteten Strecken verschoben
bei = lambda P, F: map_coordinates(F, [(Y1 - P[:, 1]) / W - 0.5, (P[:, 0] - X0) / W - 0.5], order=1, mode='nearest')
knoten, kanten = D['knoten'], D['kanten']; nr = {}; n = 0
for k in kanten:
    for o in 'ab':
        if k[o] not in nr: nr[k[o]] = n; n += 1
Zz, Ww, I = [], [], []
for k in kanten:
    m = len(k['Q']); k['ix'] = [nr[k['a']]] + list(range(n, n + m - 2)) + [nr[k['b']]]; n += m - 2
z, w = np.zeros(n), np.zeros(n); A, B, V, rhs = [], [], [], []; z_n = 0
S = []  # Abstände
for k in kanten:
    h = bei(k['Q'], boden) / HOCH; m = len(h); q = len(k['tunnel'])
    frei = np.array([k['tunnel'][min(q - 1, int(i / (m - 1) * (q - 1) + 0.5))] or k['bruecke'][min(q - 1, int(i / (m - 1) * (q - 1) + 0.5))] for i in range(m)])
    k['frei'] = frei; g = np.where(frei, 0.0004, 0.02 if k['art'] == 'normal' else 0.05)
    np.add.at(z, k['ix'], h * g); np.add.at(w, k['ix'], g)
    d = np.maximum(0.05, np.hypot(*np.diff(k['Q'], axis=0).T) / LANG); k['d'] = d; S.append((k, d))
rows, cols, vals, r = [], [], [], []; nz = 0
# Über Flüssen liegt das Gleis mindestens 2,6 Einheiten über dem Wasser, an Kreuzungen ohne Verbindung eine Strecke 7 Einheiten über der anderen
from shapely.geometry import LineString, Point
from shapely.strtree import STRtree
fl = [LineString(f['P']) for f in G_['fluesse']]; baum = STRtree(fl); quer = 0
pt = lambda g: [np.array(q.coords[0]) for q in (g.geoms if hasattr(g, 'geoms') else [g])]
for k, d in S:
    L = LineString(k['Q']); k['fluss'] = []
    for j in baum.query(L):
        if not L.intersects(fl[j]): continue
        for q in pt(L.intersection(fl[j])):
            f = G_['fluesse'][j]; h = f['h'][int(np.argmin(np.hypot(*(f['P'] - q).T)))] / HOCH + 2.6; m = f['b'] / 2 + 3; dd = np.hypot(*(k['Q'] - q).T) / LANG; quer += 1
            k['fluss'].append((L.project(Point(q)), f['b']))
            for i in np.nonzero(dd < max(m, dd.min() + 0.1))[0]: x = k['ix'][i]; zi = max(h, z[x] / w[x]); w[x] = 1.5; z[x] = zi * 1.5
print('Flussquerungen', quer)
strecken_baum = STRtree([LineString(k['Q']) for k, _ in S]); ueber = 0
for i, (k, d) in enumerate(S):
    L = LineString(k['Q'])
    for j in strecken_baum.query(L):
        if j <= i: continue
        k2 = S[j][0]
        if {k['a'], k['b']} & {k2['a'], k2['b']}: continue
        M = LineString(k2['Q'])
        if not L.intersects(M): continue
        for q in pt(L.intersection(M)):
            da, db = np.hypot(*(k['Q'] - q).T) / LANG, np.hypot(*(k2['Q'] - q).T) / LANG; ia, ib = int(da.argmin()), int(db.argmin()); xa, xb = k['ix'][ia], k2['ix'][ib]
            br = lambda k, i: k['bruecke'][min(len(k['bruecke']) - 1, int(i / (len(k['Q']) - 1) * (len(k['bruecke']) - 1) + 0.5))]
            hoch, dh, tief, dt = (k, da, k2, db) if br(k, ia) or not br(k2, ib) else (k2, db, k, da)
            if hoch['art'] != tief['art'] and hoch['art'] == 'normal' and not br(hoch, 0): pass
            g = z[tief['ix'][int(dt.argmin())]] / w[tief['ix'][int(dt.argmin())]]; ueber += 1; hoch.setdefault('hoch', []).append(L.project(Point(q)) if hoch is k else M.project(Point(q)))
            for u, y0, kk in ((dh, g + 5.2, hoch), (dt, g - 1.8, tief)):
                for i2 in np.nonzero(u < max(5, u.min() + 0.1))[0]: x = kk['ix'][i2]; w[x] = 3; z[x] = y0 * 3
print('Überwerfungen', ueber)
def dazu(eintraege, g, soll=0.0):
    global nz
    for c, v in eintraege: rows.append(nz); cols.append(c); vals.append(v * g)
    r.append(soll * g); nz += 1
for k, d in S:
    ix = k['ix']
    for i in range(1, len(ix) - 1):
        a, b = 1 / d[i - 1], 1 / d[i]; dazu([(ix[i - 1], a), (ix[i], -a - b), (ix[i + 1], b)], 9 if k['art'] == 'normal' else 5)
# An Knoten soll die Neigung durchlaufen
nach = {}
for k, d in S: nach.setdefault(k['a'], []).append((k['ix'][0], k['ix'][1], d[0])); nach.setdefault(k['b'], []).append((k['ix'][-1], k['ix'][-2], d[-1]))
for l in nach.values():
    for i in range(len(l)):
        for j in range(i + 1, len(l)):
            a, b = 1 / l[i][2], 1 / l[j][2]; dazu([(l[i][1], a), (l[i][0], -a - b), (l[j][1], b)], 7)
# Bahnhöfe liegen waagerecht
for k, d in S:
    for vorn in (True, False):
        o = 'a' if vorn else 'b'
        if 'h' not in knoten[k[o]]: continue
        s = 0; ix = k['ix'] if vorn else k['ix'][::-1]; dd = d if vorn else d[::-1]
        for i in range(len(ix) - 1):
            if s > (8 if k['art'] == 'normal' else 4.5): break
            dazu([(ix[i], 1 / dd[i]), (ix[i + 1], -1 / dd[i])], 6); s += dd[i]
grund_M = sp.csr_matrix((vals, (rows, cols)), shape=(nz, n)); grund_r = np.array(r)
extra = {}
kid = np.concatenate([np.full(len(d), i) for i, (_, d) in enumerate(S)]); a_ = np.concatenate([k['ix'][:-1] for k, _ in S]); b_ = np.concatenate([k['ix'][1:] for k, _ in S]); d_ = np.concatenate([d for _, d in S]); grenze = np.where(np.array([k['art'] == 'normal' for k, _ in S])[kid], 0.056, 0.085)
last = np.zeros(len(d_)); soll = np.zeros(len(d_)); W_ = np.sqrt(w)
for runde in range(90):
    akt = last > 0; m = int(akt.sum()); q = np.nonzero(akt)[0]
    E = sp.csr_matrix((np.concatenate([last[q] / d_[q], -last[q] / d_[q]]), (np.concatenate([np.arange(m)] * 2), np.concatenate([b_[q], a_[q]]))), shape=(m, n)) if m else sp.csr_matrix((0, n))
    M = sp.vstack([grund_M, E, sp.diags(W_)]).tocsc(); R = np.concatenate([grund_r, last[q] * soll[q], z / np.maximum(W_, 1e-9)])
    y = spsolve((M.T @ M).tocsc(), M.T @ R); st = (y[b_] - y[a_]) / d_; ue = np.abs(st) > grenze * 1.02
    if not ue.any(): break
    last[ue] = np.minimum(300, last[ue] * 1.8 + 2); soll[ue] = np.sign(st[ue]) * grenze[ue] * 0.98
print('Runden', runde, 'steilste Stelle ‰ (echt)', np.abs(st).max() * HOCH / LANG * 1000, 'zu steil', int(ue.sum()))
ab = []
for k, d in S: k['y'] = y[k['ix']]; k['g'] = bei(k['Q'], boden) / HOCH; ab.append(k['y'] - k['g'])
ab = np.concatenate(ab); print('über Boden: Prozentwerte 1/10/50/90/99', np.percentile(ab, [1, 10, 50, 90, 99]).round(1))
def dist(k): t = np.diff(k['Q'], axis=0); w_ = np.unwrap(np.arctan2(t[:, 1], t[:, 0])); return np.abs(np.diff(w_)) / np.maximum(1e-6, (k['d'][1:] + k['d'][:-1]) / 2)
for art in ('normal', 'schmal'):
    c = np.concatenate([dist(k) for k in kanten if k['art'] == art and len(k['Q']) > 4]); print(art, 'Halbmesser (Einheiten) bei 99,9/99/95 %', (1 / np.percentile(c, [99.9, 99, 95])).round(1))
pickle.dump(D, open(f'{ROH}/aus/netz2.pkl', 'wb'))
