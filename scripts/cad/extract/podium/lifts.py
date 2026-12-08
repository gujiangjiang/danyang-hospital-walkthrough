from collections import Counter
import math
from scripts.cad.extract.podium.room_labels import room_text
from scripts.cad.geometry import points

def load_lifts(lines, page):
    labels = room_text(page)
    axes = {'JZ1': 'west', 'JZ2': 'west', 'DT1': 'east', 'DT2': 'east',
            'DT3': 'west', 'DT4': 'west', 'DT5': 'west'}
    cabins = []
    boxes = Counter()
    for a, b in lines['EVTR']:
        w, d = abs(a[0] - b[0]), abs(a[1] - b[1])
        if min(w, d) > 1.2 and max(w, d) < 2.65:
            boxes[(min(a[0], b[0]), min(a[1], b[1]), max(a[0], b[0]), max(a[1], b[1]))] += 1
    for name, anchor in labels:
        if name not in axes:
            continue
        x, z, X, Z = min((bbox for bbox, count in boxes.items() if count > 1), key=lambda b: math.dist(anchor, ((b[0] + b[2]) / 2, (b[1] + b[3]) / 2)))
        h, v = (x + X) / 2, (z + Z) / 2
        side = axes[name]
        axis = {'south': (0, 1), 'north': (0, -1), 'east': (1, 0), 'west': (-1, 0)}[side]
        width = 1.30 if name in ('DT3', 'DT4') else 1.40
        depth = (Z - z) if axis[1] else (X - x)
        approach = .24 if name.startswith('JZ') else .26
        front = h + axis[0] * (depth / 2 + approach), v + axis[1] * (depth / 2 + approach)
        cabins.append({'id': name, 'bounds': [round(n, 3) for n in (x, z, X, Z)],
                       'front': points([front])[0], 'normal': axis, 'width': width})
    return sorted(cabins, key=lambda x: x['id'])
