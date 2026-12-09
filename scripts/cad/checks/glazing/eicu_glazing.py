#!/usr/bin/env python3
"""Verify the EICU treatment screen and opaque store against 建筑16 vectors."""

import json
from math import dist

import fitz
from shapely import union_all
from shapely.geometry import LineString, Point, Polygon, box

from scripts.cad.extract.podium.calibration import METRES_PER_POINT, ORIGIN
from scripts.shared.paths import ROOT


def calibrated(point):
    return tuple((v - o) * METRES_PER_POINT for v, o in zip(point, ORIGIN))


def check(floor, page):
    walls = union_all([Polygon(p[0], p[1:]) for p in floor['walls']])
    panes = [Polygon(p[0], p[1:]) for p in floor['glassPartitions']]
    glass = union_all(panes)
    drawings = page.get_drawings()
    # Independent source paths: the outer/inner pairs of both frame runs.
    # Their 182 mm outer envelope must all be glass above the 900 mm sill.
    samples = 0
    for index in (5425, 5427, 5429, 5441, 5442, 5443):
        path = drawings[index]
        assert path['layer'] == 'WALL-增加'
        for op in path['items']:
            if op[0] != 'l':
                continue
            a, b = map(calibrated, op[1:])
            line = LineString([a, b])
            if line.length < .5:
                continue
            for i in range(1, 20):
                at = line.interpolate(i / 20, normalized=True)
                assert glass.distance(at) < .003, (index, 'original frame face missing from glass', at.wkt)
                samples += 1

    # Sweep across the complete thickness. The old 150 mm glass band left
    # a 30 mm opaque backing on its room side, invisible to centreline tests.
    for a, b in [((3.40, z), (3.80, z)) for z in (27.65, 28.0, 28.8, 29.6, 30.4, 31.4)] + [
            ((x, 27.10), (x, 27.50)) for x in (3.9, 4.2, 4.6)]:
        through = LineString([a, b])
        assert through.intersection(walls).length < .002, ('opaque backing remains', through.wkt)
        assert through.intersection(glass).length >= .175, ('incomplete frame thickness', through.wkt)

    # The store and the treatment room's southern separator are masonry.
    # Neither the fire door approach nor the unannotated store receives glass.
    assert walls.covers(box(3.53, 33.20, 3.67, 35.10)), '库房一侧必须是连续实墙'
    assert not glass.intersects(box(3.40, 31.72, 3.80, 36.40)), '玻璃必须止于治疗室南端，不能跨过FMZ1023进入库房'
    assert walls.covers(box(3.9, 31.74, 5.7, 31.87)), '治疗室与库房方向的横向实墙须保留'
    assert walls.covers(Point(3.60, 31.95)), '治疗室南端与防火门之间须保留实墙门垛'
    for poly in panes:
        if poly.intersects(box(3.4, 27.1, 4.8, 31.72)):
            x, z, X, Z = poly.bounds
            assert min(X - x, Z - z) < .21, '折角玻璃须按直框分别输出，不能生成宽达房间的竖框'

    expected = [((5.770, 27.301), (4.767, 27.301), 'swing'),
                ((3.600, 32.025), (3.600, 33.028), 'fire'),
                ((6.001, 32.025), (6.001, 33.028), 'fire')]
    for a, b, kind in expected:
        door, = [d for d in floor['doors'] if dist(d['a'], a) < .003 and dist(d['b'], b) < .003]
        assert door['type'] == kind and not door.get('glazed'), '保留原M1023/FMZ1023门型和洞口'
        assert LineString([a, b]).intersection(walls.union(glass)).length < .003, '门洞不得被墙或玻璃封住'

    print(f'3F EICU：{samples}处原图玻璃框线、9条全厚开口、库房/南隔墙/门垛实墙及3处原门洞核对通过')


if __name__ == '__main__':
    floor = json.loads((ROOT / 'src/data/generated/plan-data.json').read_text())['floors'][2]
    with fitz.open(next((ROOT / 'docs/cad/source').glob('建筑_16_*.pdf'))) as document:
        check(floor, document[0])
