#!/usr/bin/env python3
"""Check the original sampling column and the three single-line service bays."""

import json

import fitz
from shapely import union_all
from shapely.geometry import LineString, Point, Polygon, box

from scripts.shared.paths import ROOT
from scripts.cad.extract.podium.calibration import METRES_PER_POINT, ORIGIN


def check(floor, page):
    walls = union_all([Polygon(p[0], p[1:]) for p in floor['walls']])
    columns = union_all([Polygon(p[0], p[1:]) for p in floor['columns']])
    casing = box(19.952, .432, 20.798, 1.130)
    # Check the actual original column fill, independently of review constants.
    drawings = page.get_drawings()
    source = drawings[1951]
    assert source['layer'] == 'COLUMN' and source['fill'] is not None
    x, z, X, Z = [(v - o) * METRES_PER_POINT
                  for v, o in zip(source['rect'], (*ORIGIN, *ORIGIN))]
    assert columns.symmetric_difference(box(x, z, X, Z)).intersection(box(19.9, .3, 20.9, 1.3)).area < .003
    for index in (6821, 6823):
        outline = drawings[index]
        assert outline['layer'] == 'WINDOW' and outline['items'][0][0] == 'qu'
        x, z, X, Z = [(v - o) * METRES_PER_POINT
                      for v, o in zip(outline['rect'], (*ORIGIN, *ORIGIN))]
        # The adjoining original pane ends at .4403 while this outline starts
        # at .4318: allow only that tiny source joint, not a missing casing face.
        missing = box(x, z, X, Z).difference(walls.union(columns).buffer(.003))
        assert missing.area < .001, '原始闭合柱包边必须恢复为实体'
    assert casing.difference(walls.union(columns).buffer(.002)).area < .002, '柱包边必须连续实体'
    assert not any(LineString([w['a'], w['b']]).intersection(casing.buffer(-.003)).length > .01
                   for w in floor['windows']), '结构柱表面不得生成假窗'
    adjacent = [w for w in floor['windows'] if 19.95 < w['a'][0] < 20.82
                and w['a'][0] == w['b'][0] and w['a'][1] < 4.1 and w['b'][1] > -1.1]
    assert [w['number'] for w in adjacent if w['type'] == 'sampling'] == [1, 2, 3] and len(adjacent) == 3
    west = (drawings[5223]['rect'].x0 - ORIGIN[0]) * METRES_PER_POINT
    east = (drawings[6819]['rect'].x0 - ORIGIN[0]) * METRES_PER_POINT
    workroom, = [Polygon(p[0], p[1:]) for p in floor['rooms'] if Polygon(p[0], p[1:]).covers(Point(22.56, 1.461))]
    for w in adjacent:
        assert abs(w['a'][0] - (west + east) / 2) < .002, '三处窗口须沿原候诊侧同一条线'
        for t in (.2, .5, .8):
            a, b = w['a'], w['b']
            z = a[1] + (b[1] - a[1]) * t
            through = LineString([(west - .004, z), (21.01, z)])
            assert through.intersection(walls).length < .003, '真实采样窗至工作台内侧不得留有背墙'
            assert workroom.covers(Point(20.48, z)), '原双窗之间的窄单元须并入采样工作区'
            assert sum(Polygon(p[0], p[1:]).covers(Point(20.48, z)) for p in floor['rooms']) == 1
    print('2F采样：原结构柱和实体包边、同轴三处服务窗、柜台贯通及工作区单元通过')


if __name__ == '__main__':
    floor = json.loads((ROOT / 'src/data/generated/plan-data.json').read_text())['floors'][1]
    with fitz.open(next((ROOT / 'docs/cad/source').glob('建筑_15_*.pdf'))) as document:
        check(floor, document[0])
