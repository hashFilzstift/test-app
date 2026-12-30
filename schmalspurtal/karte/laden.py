"""Holt die Kartendaten über die Overpass-Schnittstelle von OpenStreetMap. Läuft nur im Workflow karte.yml, nie im Spiel."""
import gzip, json, sys, time, urllib.error, urllib.parse, urllib.request

NUR_DECKE = 'decke' in sys.argv  # der größte Teil lässt sich einzeln nachladen

SERVER = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter']
W, S, O, N = 11.75, 50.18, 15.15, 51.75
AGENT = 'Schmalspurtal-Kartendaten/1.0 (https://github.com/hashFilzstift/test-app)'


def frage(text):
    letzter = None
    for versuch in range(6):
        url = SERVER[versuch % 2]
        try:
            r = urllib.request.Request(url, data=urllib.parse.urlencode({'data': text}).encode(), headers={'User-Agent': AGENT})
            d = json.loads(urllib.request.urlopen(r, timeout=900).read())
            if 'remark' in d and 'error' in d['remark']:
                raise RuntimeError(d['remark'])
            time.sleep(25)  # Rücksicht auf den gemeinschaftlichen Server
            return d['elements'], d.get('osm3s', {}).get('timestamp_osm_base')
        except Exception as e:  # überlastet oder nicht erreichbar: warten und den anderen Server nehmen
            letzter = e
            print('  ', url.split('/')[2], repr(e)[:160], flush=True)
            time.sleep(75 * (versuch + 1))
    raise RuntimeError(f'Overpass antwortet nicht: {letzter!r}')


def ablegen(name, teile):
    with gzip.open(name + '.json.gz', 'wt') as f:
        json.dump(teile, f, separators=(',', ':'))
    print(name, len(teile), flush=True)


TEIL = sys.argv[1] if len(sys.argv) > 1 else 'alles'
KOPF = '[out:json][timeout:800][maxsize:1500000000];'
B = f'({S},{W},{N},{O})'
if TEIL in ('alles', 'bahnsteige'):
    steige, _ = frage(KOPF + f'(way["railway"="platform"]{B};rel["railway"="platform"]{B};way["building"="train_station"]{B};way["railway"~"^(engine_shed|roundhouse)$"]{B};way["building"~"^(engine_shed|roundhouse)$"]{B};nwr["railway"~"^(turntable|traverser)$"]{B};);out geom;')
    ablegen('bahnsteige', steige)
if TEIL == 'bahnsteige':
    sys.exit()
if not NUR_DECKE:
    bahn, stand = frage(KOPF + f'(way["railway"~"^(rail|narrow_gauge|light_rail)$"]{B};)->.w;.w out body;node(w.w);out body;')
    ablegen('bahn', bahn)
    halte, _ = frage(KOPF + f'nwr["railway"~"^(station|halt)$"]{B};out tags center;')
    ablegen('halte', halte)
    rel, _ = frage(KOPF + f'rel["type"="route"]["route"~"^(tracks|railway)$"]{B};out body;')
    ablegen('strecken', rel)
    orte, _ = frage(KOPF + f'node["place"~"^(city|town|village|suburb)$"]{B};out body;')
    ablegen('orte', orte)
    grenze, _ = frage(KOPF + 'rel["boundary"="administrative"]["admin_level"="4"]["name"="Sachsen"];out geom;')
    ablegen('sachsen', grenze)
    land, _ = frage(KOPF + f'rel["boundary"="administrative"]["admin_level"="2"]["ISO3166-1"~"^(DE|CZ|PL)$"];out geom({S - 0.3},{W - 0.4},{N + 0.3},{O + 0.4});')
    ablegen('laender', land)
    fluss, _ = frage(KOPF + f'way["waterway"="river"]{B};out geom;')
    ablegen('fluesse', fluss)
    wasser, _ = frage(KOPF + f'(wr["natural"="water"]{B};wr["landuse"="reservoir"]{B};);out geom;')
    ablegen('wasser', wasser)
    json.dump({'stand': stand, 'rand': [W, S, O, N]}, open('stand.json', 'w'))

# Landbedeckung in Kacheln; Wiesen und Äcker entstehen im Spiel, deshalb nur Wald, Siedlung, Industrie, Tagebau und Heide
decke, NX, NY, fehlt = {}, 5, 3, []
for j in range(NY):
    for i in range(NX):
        b = f'({S + (N - S) * j / NY},{W + (O - W) * i / NX},{S + (N - S) * (j + 1) / NY},{W + (O - W) * (i + 1) / NX})'
        try:
            t, _ = frage(KOPF + f'(wr["landuse"~"^(forest|residential|industrial|commercial|quarry)$"]{b};wr["natural"~"^(wood|heath)$"]{b};);out geom;')
        except RuntimeError as e:
            fehlt.append((j, i)); print('Fehlt:', j, i, e, flush=True); continue
        for e in t:
            decke[e['type'][0] + str(e['id'])] = e
        ablegen(f'decke-{j}{i}', t)
ablegen('decke', list(decke.values()))
if fehlt:
    sys.exit(f'Unvollständig: {fehlt}')
