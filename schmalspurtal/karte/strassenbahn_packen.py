"""Macht aus den Straßenbahndaten ein Netz für das Spiel: Gleise mit Höhe, Haltestellen und je Linie ein geschlossener Umlauf. Schreibt tram.json.
Aufruf nach strassen_packen.py: strassenbahn_packen.py roh daten"""
import gzip, heapq, json, math, pickle, sys
from collections import defaultdict
import numpy as np, shapely
from shapely.geometry import LineString, Point
from shapely.strtree import STRtree

ROH, ZIEL = sys.argv[1:3]
D = json.load(gzip.open(f'{ROH}/strassenbahn.json.gz')); A = pickle.load(open(f'{ROH}/aus/wasser.pkl', 'rb')); X0, X1, Y0, Y1, W = A['rand']; B = np.round(A['boden'] * 5) / 5; GL = pickle.load(open(f'{ROH}/aus/gleise.pkl', 'rb'))['K']
STADT = {'Leipziger': 0, 'DVB': 1, 'Chemnitzer': 2, 'SVZ': 3, 'Plauener': 4, 'Görlitzer': 5, 'Regionalverkehr': 6}; NAMEN = ['Leipzig', 'Dresden', 'Chemnitz', 'Zwickau', 'Plauen', 'Görlitz', 'Kirnitzschtal']


def raster(x, y):
    fx = np.clip((x - X0) / W - 0.5, 1, B.shape[1] - 3); fz = np.clip((Y1 - y) / W - 0.5, 1, B.shape[0] - 3); i = fx.astype(int); j = fz.astype(int); u, v = fx - i, fz - j
    w = lambda t: ((1 - t) ** 3 / 6, (3 * t ** 3 - 6 * t * t + 4) / 6, (-3 * t ** 3 + 3 * t * t + 3 * t + 1) / 6, t ** 3 / 6); a, b = w(u), w(v); h = np.zeros(len(x))
    for q in range(4):
        for p in range(4): h += B[j + q - 1, i + p - 1] * b[q] * a[p]
    return h


# ---------- Netz: Wege an Weichen teilen ----------
xy = {}; grad = defaultdict(int); wege = {}
for w in D['wege']:
    if w[4] == 'yard': continue
    wege[w[0]] = w
    for n, x, y in zip(w[8], w[9], w[10]): xy[n] = (x, y)
    for a, b in zip(w[8], w[8][1:]): grad[a] += 1; grad[b] += 1
K = []; vonKn = defaultdict(list); wegKanten = defaultdict(list)
for i, w in wege.items():
    n = w[8]; s = 0
    for k in range(1, len(n)):
        if k == len(n) - 1 or grad[n[k]] != 2:
            e = dict(n=n[s:k + 1], bahn=int(w[7] != 'tram'), br=w[1], tu=w[2], ein=w[3], spur=1435 if not w[5] else int(w[5].split(';')[0])); P = np.array([xy[q] for q in e['n']]); e['P'] = P; e['l'] = float(np.hypot(*np.diff(P, axis=0).T).sum()); wegKanten[i].append(len(K)); vonKn[n[s]].append((len(K), 1)); vonKn[n[k]].append((len(K), -1)); K.append(e); s = k
print('Kanten', len(K), 'km', round(sum(e['l'] for e in K) / 1000, 1))
winkel = lambda e, r, ende: (lambda P: math.atan2(*(P[-1] - P[-2])[::-1]) if ende else math.atan2(*(P[1] - P[0])[::-1]))(K[e]['P'] if r > 0 else K[e]['P'][::-1])
ziel = lambda e, r: K[e]['n'][-1 if r > 0 else 0]; anf = lambda e, r: K[e]['n'][0 if r > 0 else -1]
biegung = lambda a, b: abs((winkel(*b, False) - winkel(*a, True) + math.pi) % (2 * math.pi) - math.pi)
genutzt = set()


def suchen(start, ende, grenze, frei=False):
    """Kürzester Weg von Kante start nach Kante ende (jeweils mit Richtung) ohne Kehre auf der Stelle."""
    H = [(0, start, None)]; best = {}
    while H:
        c, k, v = heapq.heappop(H)
        if k in best: continue
        best[k] = v
        if k == ende:
            l = [];
            while k: l.append(k); k = best[k]
            return l[::-1]
        if c > grenze: return None
        for m in vonKn[ziel(*k)]:
            if m in best or biegung(k, m) > 1.0: continue
            e = K[m[0]]; gegen = e['ein'] * m[1] < 0 or (m[0], -m[1]) in genutzt and m not in genutzt
            if gegen and not frei: continue
            heapq.heappush(H, (c + e['l'] * (4 if gegen else 1), m, k))
    return None


def folge(l):
    """Mitglieder einer Linie zu einer lückenlosen Folge gerichteter Kanten ordnen."""
    R = []; luecken = 0
    for t, r, rolle in l[7]:
        if t != 'w' or r not in wegKanten: continue
        q = wegKanten[r]; vor = [(k, 1) for k in q]; rueck = [(k, -1) for k in q[::-1]]
        if not R: R.append((vor, rueck)); continue
        R.append((vor, rueck))
    if not R: return []
    # erste Richtung aus dem Anschluss an den zweiten Weg
    aus = []
    for i, (v, r) in enumerate(R):
        if not aus:
            if len(R) > 1: n = {anf(*R[1][0][0]), ziel(*R[1][0][-1])}; q = v if ziel(*v[-1]) in n else r if ziel(*r[-1]) in n else v
            else: q = v
        else:
            z = ziel(*aus[-1]); q = v if anf(*v[0]) == z else r if anf(*r[0]) == z else None
            if q is None:
                luecken += 1; c = [(len(p), o, p) for o, p in ((o, suchen(aus[-1], o[0], 900, True)) for o in (v, r)) if p]
                if not c: continue
                _, q, p = min(c, key=lambda t: sum(K[e[0]]['l'] for e in t[2])); aus += p[1:-1]
        aus += q
    return aus


L = defaultdict(list)
for l in D['linien']:
    s = next((v for k, v in STADT.items() if l[2].startswith(k)), None)
    if s is None or l[1].endswith('E') or l[1].startswith('N') or not l[1]: continue
    f = folge(l)
    if len(f) > 3: L[(s, l[1])].append((sum(K[e[0]]['l'] for e in f), f, l)); genutzt.update(f)
halte = {h[0]: h for h in D['halte']}; LI = []
pkt = lambda k: np.array(xy[k]); weit = lambda a, b: float(np.hypot(*(pkt(a) - pkt(b))))
for (s, ref), F in sorted(L.items()):
    F.sort(key=lambda f: -f[0]); best = None
    for la, fa, a in F:
        for lb, fb, b in F:
            if a is b: continue
            d = weit(ziel(*fa[-1]), anf(*fb[0])) + weit(ziel(*fb[-1]), anf(*fa[0])); w = la + lb - 6 * d
            if best is None or w > best[0]: best = (w, d, fa, fb, a, b)
    if best is None or best[1] > 2500: print('ohne Gegenrichtung', NAMEN[s], ref); continue
    _, d, fa, fb, a, b = best; U = []; off = 0
    for f, g in ((fa, fb), (fb, fa)):
        p = suchen(f[-1], g[0], 2600) or suchen(f[-1], g[0], 2600, True); U += f[:-1] if p else f
        if p: U += p[:-1]
        else: off += 1; U.append(None)
    V = [U[0]]
    for k in U[1:]:
        if k != V[-1]: V.append(k)
    U = V; stopp = [halte[r][1:] for l in (a, b) for t, r, q in l[7] if t == 'n' and r in halte]
    LI.append(dict(s=s, ref=ref, farbe=a[4], U=U, H=stopp, von=a[5], nach=a[6], auf=off)); print(NAMEN[s], ref, 'Umlauf km', round(sum(K[k[0]]['l'] for k in U if k) / 1000, 1), 'Halte', len(stopp), 'offene Enden', off)

# ---------- Höhe: in der Straße wie die Straße, sonst knapp über dem Gelände; Brücken gerade ----------
S = pickle.load(open(f'{ROH}/aus/strassen.pkl', 'rb')); SL = [LineString(s[6][:, :2]) for s in S]; baum = STRtree(SL); HALB = [5.6, 4, 3.75, 3.4, 3, 2.5, 2.7, 2.3]
def breite(s): k, link, _, _, sp, ein, _ = s; return 2.6 if link else (max(2, sp or 2) * 1.85 + (0.6 if k else 1.6) if k < 2 else max(1, sp or 1) * 1.7 + 0.5 if k < 5 else 2.2) if ein else max(HALB[k], sp * 1.65 if k < 5 and sp > 2 else 0)
BR = [breite(s) for s in S]; SP = [(np.concatenate([[0], np.cumsum(np.hypot(*np.diff(s[6][:, :2], axis=0).T))]), s[6][:, 2]) for s in S]
GLB = STRtree([LineString(k['P']) for k in GL]); knick = 0
for e in K:
    P = e['P']; d = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(P, axis=0).T))]); t = [0.0]
    for a, b in zip(d, d[1:]): m = max(1, math.ceil((b - a) / 4)); t += [a + (b - a) * q / m for q in range(1, m + 1)]
    t = np.array(t); Q = np.column_stack([np.interp(t, d, P[:, 0]), np.interp(t, d, P[:, 1])]); G = raster(Q[:, 0], Q[:, 1]); ab = np.full(len(t), 0.05); drin = np.zeros(len(t), int); sicher = np.zeros(len(t), bool)
    for i, q in enumerate(Q):
        r = Q[min(i + 1, len(Q) - 1)] - Q[max(i - 1, 0)]; r = r / (np.hypot(*r) or 1); best = None
        for j in baum.query(Point(q).buffer(16)):
            s = S[j]
            if s[3] and not e['tu']: continue
            p = Point(q); a = SL[j].distance(p) - BR[j]
            if a > 9: continue
            u = SL[j].project(p); c = np.array(SL[j].interpolate(min(u + 3, SL[j].length)).coords[0]) - np.array(SL[j].interpolate(max(u - 3, 0)).coords[0]); quer = abs(float(c @ r)) / (np.hypot(*c) or 1)
            if bool(s[2]) != bool(e['br']) and (s[2] or abs(quer) < 0.7): continue
            wert = -1 if a < -0.3 and quer > 0.7 else 0 if a < -0.3 else a + (0 if quer > 0.7 else 4)
            if best is None or wert < best[0]: best = (wert, a, float(np.interp(u, *SP[j])), SL[j].interpolate(u))
        if best:
            k = max(0, min(1, 1 - (best[1] - 1.5) / 7.5)); c = best[3]; ab[i] = (raster(np.array([c.x]), np.array([c.y]))[0] + best[2] - G[i]) * k + 0.05 * (1 - k);  # Straßen sind quer eben
            drin[i] = best[1] < -0.3; sicher[i] = best[1] < 2
    if e['br'] and not sicher.all():  # eigene Brücke: gerade zwischen den Enden
        y = G + ab; ab = np.where(sicher, ab, y[0] + (y[-1] - y[0]) * t / max(t[-1], 1e-6) - G)
    if e['bahn']:  # fährt auf einem Gleis, das schon im Spiel ist
        for i, q in enumerate(Q):
            l = [(GLB.geometries[j].distance(Point(q)), j) for j in GLB.query(Point(q).buffer(4))]
            if l: j = min(l)[1]; r = GL[j]; dd = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(r['P'], axis=0).T))]); ab[i] = float(np.interp(GLB.geometries[j].project(Point(q)), dd, r['y'])) - G[i]; sicher[i] = True
    # einzelne Ausreißer glätten
    for _ in range(2): ab[1:-1] = np.where(np.abs(ab[1:-1] - (ab[:-2] + ab[2:]) / 2) > 0.25, (ab[:-2] + ab[2:]) / 2, ab[1:-1])
    e.update(Q=Q, ab=ab, G=G, drin=drin)
# An gemeinsamen Knoten gleiche Höhe
kn = defaultdict(list)
for e in K: kn[e['n'][0]].append((e, 0)); kn[e['n'][-1]].append((e, -1))
for l in kn.values():
    m = float(np.median([e['ab'][i] for e, i in l]))
    for e, i in l:
        d = m - e['ab'][i]; n = min(12, len(e['ab']))
        for q in range(n): j = q if i == 0 else -1 - q; e['ab'][j] += d * (1 - q / n)
# Kreuzungen mit der Bahn prüfen und freischneiden
kreuz = defaultdict(int)
for e in K:
    if e['bahn']: continue
    ls = LineString(e['Q'])
    for g in GLB.query(ls, predicate='intersects'):
        r = GL[g]
        if r['a'][5]: continue
        q = ls.intersection(GLB.geometries[g])
        for p in (q.geoms if hasattr(q, 'geoms') else [q]):
            if p.geom_type != 'Point': continue
            d = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(r['P'], axis=0).T))]); y = float(np.interp(GLB.geometries[g].project(p), d, r['y'])); u = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(e['Q'], axis=0).T))]); st = ls.project(p); h = float(np.interp(st, u, e['G'] + e['ab'])) - y
            if h > 5.5: kreuz['oben'] += 1
            elif h < -4.9: kreuz['unten'] += 1
            elif abs(h) < 0.6: kreuz['gleich'] += 1
            else:
                soll = 6.3 if h > 1.5 or e['br'] else -5.3; dd = soll - h; kreuz['angepasst'] += 1; e['ab'] += dd * np.clip(1 - np.abs(u - st) / 90, 0, 1)
print('Kreuzungen mit der Bahn', dict(kreuz))
# ---------- Zu steile Stellen ausgleichen: höchstens 7 % auf eigenem Bahnkörper, 11 % in der Straße ----------
nr_ = {}; IDX = []; Yg = []; fest = []
for e in K:
    l = []
    for i in range(len(e['Q'])):
        k = e['n'][0] if i == 0 else e['n'][-1] if i == len(e['Q']) - 1 else None
        if k is not None and k in nr_: l.append(nr_[k]); continue
        l.append(len(Yg)); Yg.append(e['G'][i] + e['ab'][i]); fest.append(0.15 if e['drin'][i] or e['bahn'] else 1.0)
        if k is not None: nr_[k] = l[-1]
    IDX.append(np.array(l))
Yg = np.array(Yg); fest = np.array(fest); alt = Yg.copy(); a_ = np.concatenate([q[:-1] for q in IDX]); b_ = np.concatenate([q[1:] for q in IDX]); d_ = np.concatenate([np.maximum(0.3, np.hypot(*np.diff(e['Q'], axis=0).T)) for e in K]); gr_ = np.where((fest[a_] < 1) & (fest[b_] < 1), 0.11, 0.07) * d_; w_ = fest[a_] + fest[b_]; zahl_ = np.maximum(1, np.bincount(np.concatenate([a_, b_]), minlength=len(Yg)))
steil = lambda: int((np.abs(Yg[b_] - Yg[a_]) > gr_ * 1.3).sum()); print('zu steil vorher', steil())
for _ in range(4000):
    h = Yg[b_] - Yg[a_]; zu = np.sign(h) * np.maximum(0, np.abs(h) - gr_)
    if np.abs(zu).max() < 0.01: break
    v = np.zeros(len(Yg)); np.add.at(v, a_, zu * fest[a_] / w_); np.add.at(v, b_, -zu * fest[b_] / w_); Yg += v / zahl_ * 1.5
print('zu steil nachher', steil(), 'größte Änderung m', round(float(np.abs(Yg - alt).max()), 1))
for e, q in zip(K, IDX): e['ab'] = Yg[q] - e['G']
# ---------- Schreiben ----------
# Nur Gleise, die zu einer der Städte gehören; die Stadt kommt von der nächsten Linie
aus = []; nr = {}; mitte = defaultdict(list)
for l in LI:
    for k in l['U']:
        if k: mitte[l['s']].append(K[k[0]]['P'][0])
mitte = {s: np.median(np.array(p), axis=0) for s, p in mitte.items()}
for i, e in enumerate(K):
    Q, ab = e['Q'], e['ab']; s = min(mitte, key=lambda s: float(np.hypot(*(mitte[s] - Q[0]))))
    if np.hypot(*(mitte[s] - Q[0])) > 26000 or not (Q[:, 0] > X0 + 300).all(): continue
    # Punkte sparen: gerade Stücke mit gleichmäßiger Höhe zusammenfassen
    b = [0]
    for j in range(1, len(Q) - 1):
        a = b[-1]; n = j + 1; v = Q[n] - Q[a]; l = np.hypot(*v) or 1; m = slice(a + 1, n); q = np.abs((Q[m, 0] - Q[a, 0]) * v[1] - (Q[m, 1] - Q[a, 1]) * v[0]) / l; u = np.hypot(*(Q[m] - Q[a]).T) / l
        if q.max() > 0.06 or l > 60 or np.abs(ab[m] - (ab[a] + (ab[n] - ab[a]) * u)).max() > 0.06 or e['drin'][j] != e['drin'][a] or (e['br'] and not e['drin'][j] and np.abs(e['G'][m] - (e['G'][a] + (e['G'][n] - e['G'][a]) * u)).max() > 0.1): b.append(j)
    b.append(len(Q) - 1); nr[i] = len(aus); x = np.round(Q[b, 0] * 10).astype(int); z = np.round(-Q[b, 1] * 10).astype(int); h = np.round(ab[b] * 20).astype(int) * 2 + e['drin'][b]
    aus.append([e['br'] | e['tu'] << 1 | e['bahn'] << 2, e['spur'], s, *[int(v) for t in zip(np.diff(x, prepend=0), np.diff(z, prepend=0), h) for v in t]])
linien = []
for l in LI:
    linien.append([l['s'], l['ref'], l['farbe'], l['von'].split(',')[-1].strip(), l['nach'].split(',')[-1].strip(), [0 if k is None else (nr[k[0]] + 1) * k[1] for k in l['U'] if k is None or k[0] in nr], [[h[0].split(',')[-1].strip(), round(h[1]), round(-h[2])] for h in l['H']]])
json.dump(dict(quelle='© OpenStreetMap-Mitwirkende, ODbL 1.0', staedte=NAMEN, gleise=aus, linien=linien), open(f'{ZIEL}/tram.json', 'w'), ensure_ascii=False, separators=(',', ':'))
import os, zlib; t = open(f'{ZIEL}/tram.json', 'rb').read(); print('tram.json', len(t) // 1024, 'KB, gepackt', len(zlib.compress(t, 9)) // 1024, 'KB, Gleise', len(aus), 'Linien', len(linien), 'Punkte', sum((len(a) - 3) // 3 for a in aus))
