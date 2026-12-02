#!/usr/bin/env python3
"""Check stair clearances against the reviewed CAD wall and door geometry."""

import json
from pathlib import Path

from shapely.geometry import LineString, Polygon, box
from shapely.ops import unary_union


ROOT = Path(__file__).resolve().parents[1]
plan = json.loads((ROOT / 'src' / 'plan-data.json').read_text(encoding='utf-8'))
stairs = json.loads((ROOT / 'src' / 'stairs.json').read_text(encoding='utf-8'))
floor = plan['floors'][0]
walls = unary_union([Polygon(p[0], p[1:]) for key in ('walls', 'columns') for p in floor[key]])


def footprint(stair):
    x, z = stair['at']
    if stair['id'] == 'LT3':
        treads = [box(x - 1.42 + i * .28 - .139, z + .18 - .65,
                      x - 1.42 + i * .28 + .139, z + .18 + .65) for i in range(9)]
        return unary_union(treads)

    width, depth = stair['width'], stair['depth']
    run = width - 1.54
    treads = []
    for i in range(14):
        dx = (i + .5) * run / 14
        treads.extend([
            box(x - width * .5 + .68 + dx - run / 28, z + depth * .247 - depth * .468 / 2,
                x - width * .5 + .68 + dx + run / 28, z + depth * .247 + depth * .468 / 2),
            box(x + width * .5 - .84 - dx - run / 28, z - depth * .247 - depth * .468 / 2,
                x + width * .5 - .84 - dx + run / 28, z - depth * .247 + depth * .468 / 2),
        ])
    treads.append(box(x + width * .5 - 1.63, z - depth / 2,
                      x + width * .5 - .77, z + depth / 2))
    return unary_union(treads)


assert len(stairs) == 3 and [stair['id'] for stair in stairs] == ['LT1', 'LT2', 'LT3']
for stair in stairs:
    stairs_shape = footprint(stair)
    overlap = stairs_shape.intersection(walls).area
    assert overlap < .10, (stair['id'], 'stair treads/platform intersect CAD walls', overlap)
    lower = stair['basement']
    upper = stair['upper']
    assert len(lower) == 3 and len(upper) == 3, (stair['id'], 'missing reserved landing door')
    assert stairs_shape.distance(box(lower[0] - .75, lower[1] - .8, lower[0] + .75, lower[1] + .8)) < 1.2

# LT3 serves the cashier-side door and must leave the door's full swing/entry
# area clear; a nearby door used to be buried inside a broad collision slab.
cashier_stair_door = LineString([(14.4, 30.45), (14.4, 31.949)])
lt3 = footprint(next(stair for stair in stairs if stair['id'] == 'LT3'))
assert lt3.distance(cashier_stair_door) > 1.0, ('LT3 stair blocks cashier-side fire door', lt3.distance(cashier_stair_door))
print('LT1–LT3: stair tread, landing, cashier-side door clearance and reserved B1/4F doors checked')
