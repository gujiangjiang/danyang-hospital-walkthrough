#!/usr/bin/env python3
"""Independently compare the recovered exterior access with original PDF paths."""
import json

import fitz
from shapely.geometry import Point, Polygon, box
from shapely.ops import unary_union

from scripts.shared.paths import ROOT
from scripts.cad.extract.podium.calibration import metres

floors = json.loads((ROOT / 'src/data/generated/plan-data.json').read_text())['floors']
floor = floors[0]
access, = floor['exteriorAccess']
with fitz.open(next((ROOT / 'docs/cad/source').glob('建筑_14_*.pdf'))) as doc:
    drawings = doc[0].get_drawings()
    borders = []
    for index in (1929, 1930, 1931, 1932, 1933):
        path = drawings[index]
        borders.append(next([metres(a), metres(b)] for op, a, b in path['items']
                            if op == 'l' and abs(a.y - b.y) < .001))
    left, right = sorted(p[0] for p in borders[0])
    zs = [edge[0][1] for edge in borders]
    assert access['y'] == .020 and access['landing']['y'] == -.750
    assert len(access['steps']) == 4
    for i, step in enumerate(access['steps']):
        actual = Polygon(step['polygon'][0])
        assert actual.symmetric_difference(box(left, zs[i], right, zs[i + 1])).area < .005
        assert abs(step['y'] - (-.75 + (i + 1) * .1925)) < .00001
    top = unary_union([Polygon(p[0]) for p in access['platform']])
    assert top.symmetric_difference(unary_union([
        box(0, zs[-1], 5.8504486068, 3.1792235661),
        box(4.9995513932, 0, 5.8504486068, zs[-1]),
    ])).area < .01
    canopy, = floor['exteriorCanopies']
    for column, index in zip(canopy['columns'], (1345, 1347)):
        q = drawings[index]['items'][0][1]
        original = Polygon([metres(p) for p in [q.ul, q.ur, q.lr, q.ll]])
        assert Polygon(column[0]).symmetric_difference(original).area < .003
    assert sum(len(f['columns']) for f in floors) == 253, '门廊柱独立保存，避免改动原楼内柱'
    assert 6.6 <= canopy['ceiling'] < canopy['underside'] < canopy['top'] < 7.2
    assert [len(f['canopyColumnIndices']) for f in floors] == [2, 2, 0]
    link = floor['exteriorPlazas'][0]
    assert link['y'] == -.015 and abs(link['grade'][1] * 11.920 + .035) < 1e-9
    platform = Polygon(link['polygon'][0], link['polygon'][1:])
    assert all(platform.covers(Point(x, 34.4)) for x in (28, 32.5, 33, 34, 38, 42))
    assert floor['atrium'] and canopy['preview']
print('建筑14：药房平台、四级踏面及标高，住院门廊两原柱位通过独立PDF复核。')
