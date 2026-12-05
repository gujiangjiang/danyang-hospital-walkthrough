#!/usr/bin/env python3
"""Keep 建筑15 sampling-column casing opaque and its adjacent panes clear."""

import json

import fitz
from shapely import union_all
from shapely.geometry import LineString, Polygon, box

from extract_plans import ROOT, METRES_PER_POINT, ORIGIN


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
    assert len(adjacent) == 4, '保留柱两侧原有四段真实采样窗／传递窗'
    for w in adjacent:
        for t in (.2, .5, .8):
            a, b = w['a'], w['b']
            z = a[1] + (b[1] - a[1]) * t
            through = LineString([(a[0] - w['depth'] / 2 - .004, z),
                                  (a[0] + w['depth'] / 2 + .004, z)])
            assert through.intersection(walls).length < .003, '真实采样窗内不应留有实墙'
    print('2F采样：原COLUMN1951、完整实体柱包边及四段真实窗通过；取消两段假玻璃')


if __name__ == '__main__':
    floor = json.loads((ROOT / 'src/plan-data.json').read_text())['floors'][1]
    with fitz.open(next((ROOT / 'blueprints').glob('建筑_15_*.pdf'))) as document:
        check(floor, document[0])
