#!/usr/bin/env python3
"""Check all stair shafts against CAD walls, slabs, ceilings and thresholds."""

import json
from pathlib import Path

from shapely.geometry import LineString, Polygon, box
from shapely.ops import unary_union

ROOT = Path(__file__).resolve().parents[1]
plan = json.loads((ROOT / 'src/data/generated/plan-data.json').read_text(encoding='utf-8'))
stairs = json.loads((ROOT / 'src/data/config/stairs.json').read_text(encoding='utf-8'))
assert [s['id'] for s in stairs] == ['LT1', 'LT2', 'LT3']

for floor in plan['floors']:
    def shape(key):
        return unary_union([Polygon(p[0], p[1:]) for p in floor[key]])

    walls = unary_union([shape('walls'), shape('columns')])
    for s in stairs:
        runs = [box(s['start'], s[lane][0], s['end'], s[lane][1]) for lane in ('north', 'south')]
        treads = unary_union([*runs, Polygon(s['turn'])])
        assert treads.intersection(walls).area < .002, (floor['id'], s['id'], 'stair intersects wall')
        if floor['id'] == s.get('firstFloor'):
            assert treads.difference(shape('slab')).area < .002, (floor['id'], s['id'], 'missing flat landing slab')
        else:
            assert treads.intersection(shape('slab')).area < .002, (floor['id'], s['id'], 'slab hides treads')
        assert Polygon(s['enclosures'][floor['id'] - 1]).intersection(shape('soffit')).area < .002, (floor['id'], s['id'], 'ceiling blocks stairs')
        assert s.get('evidence'), 'Stair geometry requires drawing provenance'
        # An actual full-width landing remains between the CAD door and flights.
        assert s['start'] - s['bounds'][0] > 1.25, (s['id'], 'entry landing too narrow')
    print(f'{floor["id"]}F: LT1–LT3 踏步、墙体、楼板及吊顶开洞通过检查')

lt3 = next(s for s in stairs if s['id'] == 'LT3')
cashier_door = LineString([(14.4, 30.45), (14.4, 31.949)])
assert lt3['start'] - cashier_door.centroid.x > 1.4, 'LT3 treads obstruct cashier-side door swing'
assert lt3['ascending'] == 'north' and lt3['firstFloor'] == 1
print('LT1、LT2 至 B1；LT3 首层楼板完整，1F 起步。')
