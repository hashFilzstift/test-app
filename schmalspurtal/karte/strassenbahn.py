"""Zieht Straßenbahngleise, Haltestellen und Linienwege aus einem Geofabrik-Auszug von OpenStreetMap. Läuft nur im Workflow karte.yml, nie im Spiel.
Aufruf: strassenbahn.py auszug.osm.pbf – der Auszug enthält nur noch Straßenbahnen."""
import gzip, json, sys
import osmium
from pyproj import Transformer

T = Transformer.from_crs('EPSG:4326', '+proj=tmerc +lat_0=51 +lon_0=13.4 +k=1 +x_0=0 +y_0=0 +ellps=GRS80 +units=m', always_xy=True)
ja = lambda t, k: 1 if t.get(k, 'no') != 'no' else 0
wege, halte, linien = [], [], []
for o in osmium.FileProcessor(sys.argv[1]).with_locations():
    t = o.tags
    if o.is_node() and t.get('railway') == 'tram_stop':
        x, y = T.transform(o.lon, o.lat); halte.append([o.id, t.get('name') or '', round(x, 2), round(y, 2)])
    elif o.is_way() and t.get('railway') in ('tram', 'light_rail', 'rail', 'narrow_gauge'):  # Bahngleise sind nur dabei, wenn eine Straßenbahnlinie darüber fährt
        P = [(q.ref, *T.transform(q.lon, q.lat)) for q in o.nodes if q.location.valid()]
        if len(P) > 1: wege.append([o.id, ja(t, 'bridge'), ja(t, 'tunnel'), 1 if t.get('oneway') == 'yes' else -1 if t.get('oneway') == '-1' else 0, t.get('service') or '', t.get('gauge') or '', t.get('layer') or '', t.get('railway'), [p[0] for p in P], [round(p[1], 2) for p in P], [round(p[2], 2) for p in P]])
    elif o.is_relation() and t.get('type') == 'route' and t.get('route') == 'tram':
        linien.append([o.id, t.get('ref') or '', t.get('operator') or '', t.get('network') or '', t.get('colour') or '', t.get('from') or '', t.get('to') or '', [[m.type, m.ref, m.role] for m in o.members]])
with gzip.open('strassenbahn.json.gz', 'wt') as f: json.dump({'wege': wege, 'halte': halte, 'linien': linien}, f, separators=(',', ':'), ensure_ascii=False)
print('Wege', len(wege), 'Haltestellen', len(halte), 'Linien', len(linien), flush=True)
