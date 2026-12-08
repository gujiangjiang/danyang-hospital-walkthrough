#!/usr/bin/env python3
"""Independently check measured half-landing edges against original PDF lines."""
import json
from pathlib import Path

import fitz
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

ROOT = Path(__file__).resolve().parents[1]
stairs = json.loads((ROOT / 'src/data/config/stairs.json').read_text())
floors = json.loads((ROOT / 'src/data/generated/plan-data.json').read_text())['floors']
scale = 65.1 / (2527.08 - 681.72)
samples = 0
for index, pdf in enumerate(sorted((ROOT / 'blueprints').glob('*.pdf'))):
    page = fitz.open(pdf)[0]
    lines = []
    for path in page.get_drawings():
        if path.get('layer') not in ('WALL', 'WALL-增加', 'COLUMN'):
            continue
        for op in path['items']:
            if op[0] == 'l':
                lines.append(LineString([((p.x - 681.72) * scale, (p.y - 544.88) * scale) for p in op[1:]]))
    source = unary_union(lines)
    floor = floors[index]
    shape = lambda key: unary_union([Polygon(p[0], p[1:]) for p in floor[key]])
    for stair in stairs:
        ring = stair['enclosures'][index]
        shaft = Polygon(ring)
        assert shaft.is_valid
        assert shape('outline').covers(shaft), (floor['id'], stair['id'], 'outline clips stair enclosure')
        for a, b in zip(ring, ring[1:] + ring[:1]):
            edge = LineString([a, b])
            for i in range(max(1, round(edge.length / .18))):
                point = edge.interpolate((i + .5) / max(1, round(edge.length / .18)), normalized=True)
                if point.x <= stair['end'] + .025:
                    continue
                assert source.distance(point) < .008, (floor['id'], stair['id'], point, 'not an original wall face')
                samples += 1
        void = shaft.intersection(box(stair['start'], -10, 80, 60)).buffer(-.004)
        for key in ('slab', 'structureSlab'):
            if floor['id'] == stair.get('firstFloor'):
                assert void.difference(shape(key)).area < .0001, (floor['id'], stair['id'], key, 'missing landing slab')
            else:
                assert shape(key).intersection(void).area < .0001, (floor['id'], stair['id'], key, 'stair opening was infilled')
        assert shape('soffit').intersection(shaft.buffer(-.004)).area < .0001
    print(f"建筑{14 + index}: LT1–LT3真实内墙线、半平台及楼板/吊顶井口通过原PDF复核")
assert samples > 200
wall = unary_union([Polygon(p[0], p[1:]) for p in floors[0]['walls']])
assert wall.covers(box(15.60, -.11, 16.45, .11)), '建筑14 WALL1554/1555北侧原墙仍被主轮廓裁掉'
print(f'{samples}处原始PDF墙线采样通过，1F LT2北侧原墙厚度完整。')
