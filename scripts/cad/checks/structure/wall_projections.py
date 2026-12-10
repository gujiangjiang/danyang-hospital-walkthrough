#!/usr/bin/env python3
"""Audit parallel wall backing at every window against independent CAD evidence."""
import argparse
import json
import math

import fitz
from shapely import union_all
from shapely.geometry import LineString, Point, Polygon, box

from scripts.shared.paths import ROOT
from scripts.cad.extract.podium.calibration import ORIGIN, METRES_PER_POINT


def metres(point):
    return tuple((value - origin) * METRES_PER_POINT for value, origin in zip(point, ORIGIN))


def edges(path):
    for item in path['items']:
        if item[0] == 'l':
            points = item[1:]
        elif item[0] == 'qu':
            q = item[1]
            points = [q.ul, q.ur, q.lr, q.ll, q.ul]
        elif item[0] == 're':
            q = item[1]
            points = [q.tl, q.tr, q.br, q.bl, q.tl]
        else:
            continue
        yield from (LineString([metres(a), metres(b)]) for a, b in zip(points, points[1:]))


def check(floor, page):
    paths = page.get_drawings()
    # These are actual intersecting room/shaft walls and explicit radiation
    # closures. The courtyard end strips 49773/62462/60393 are deliberately
    # absent: an unhatched assembly outline is not proof of full-height masonry.
    protected = {
        1: [('SLF送风井', 'WALL-增加', [17954, 17955, 17956])],
        2: [('西侧卫生间回折', 'WALL-增加', [31464, 31479]),
            ('天井南侧原墙回折', 'WALL-增加', [23274])],
        3: [('天井南侧原墙回折', 'WALL-增加', [43064])],
    }
    allowed = []
    for label, layer, indices in protected[floor['id']]:
        for index in indices:
            assert paths[index]['layer'] == layer
            allowed.extend((label, edge.buffer(.004, cap_style=3)) for edge in edges(paths[index]))
    if floor['id'] == 1:
        for a, b in [(21.001, 23.398), (24.6, 27), (31.801, 34.201), (35.399, 37.799)]:
            allowed.append(('原注记要求的射线防护封堵', box(a - .004, .716, b + .004, .844)))
    if floor['id'] == 2:
        # 建筑15 WALL-增加4028–4082、4170–4191、4428–4449 form the dashed
        # face of the separate 3h fire wall north of the three lobby windows.
        # Span the dash gaps, but keep this evidence specific to those bays.
        for start, end in [(4028, 4082), (4170, 4191), (4428, 4449)]:
            assert all(paths[i]['layer'] == 'WALL-增加' for i in range(start, end + 1))
            x, z, X, Z = union_all([edge for i in range(start, end + 1) for edge in edges(paths[i])]).bounds
            allowed.append(('现状内窗北侧180mm厚3小时防火墙', box(x - .004, z - .184, X + .004, Z + .004)))
        assert paths[7219]['layer'] == 'PM-完成面'
        allowed.extend(('DSA南窗内侧原防护衬墙', edge.buffer(.004, cap_style=3)) for edge in edges(paths[7219]))
    samples = protected_faces = 0
    for index, window in enumerate(floor['windows']):
        a, b = window['a'], window['b']
        length = math.dist(a, b)
        dx, dz = [(b[i] - a[i]) / length for i in (0, 1)]
        for polygon in floor['walls']:
            for ring in polygon:
                for c, d in zip(ring, ring[1:] + ring[:1]):
                    along = sorted((p[0] - a[0]) * dx + (p[1] - a[1]) * dz for p in [c, d])
                    offset = [-(p[0] - a[0]) * dz + (p[1] - a[1]) * dx for p in [c, d]]
                    start, end = max(.03, along[0]), min(length - .03, along[1])
                    if end - start <= .30 or abs(offset[0] - offset[1]) >= .006:
                        continue
                    normal = sum(offset) / 2
                    if not window['depth'] / 2 + .007 < abs(normal) < .48:
                        continue
                    line = LineString([(a[0] + dx * t - dz * normal, a[1] + dz * t + dx * normal)
                                       for t in [start, end]])
                    assert any(region.covers(line) for _, region in allowed), (
                        floor['id'], index, '窗内侧有未经核定的平行整高墙面', line.wkt)
                    protected_faces += 1
        samples += 1

    # Directly measure the original west column/window face, not the generated
    # correction bounds. The end of the adjacent long pane must be unobstructed.
    source_index, rail_index = {1: (49773, 49774), 2: (62462, 62463), 3: (60393, 60394)}[floor['id']]
    source = paths[source_index]
    assert source['layer'] == 'WALL-增加' and not source.get('fill')
    assert paths[rail_index]['layer'] == 'A-HANDRAIL'
    columns = union_all([Polygon(p[0], p[1:]) for p in floor['columns']])
    walls = union_all([Polygon(p[0], p[1:]) for p in floor['walls']])
    probe = Point(8.8, 22.8)
    original_fills = []
    for path in paths:
        if path.get('layer') == 'COLUMN' and path.get('fill'):
            region = union_all(list(edges(path)))
            if region.distance(probe) < .3:
                original_fills.extend(list(region.coords) if region.geom_type == 'LineString' else
                                      [p for line in region.geoms for p in line.coords])
    face = min(p[0] for p in original_fills)
    assert abs(face - 8.6106) < .001
    assert columns.boundary.distance(Point(face, 22.8)) < .002
    forbidden = box(face - .12, 22.595, face - .004, 23.70)
    assert walls.intersection(forbidden).area < 1e-8, '西侧窗柱齐平面前不得生成附加墙块'
    for z in [23.06, 23.20, 23.40, 23.60]:
        through = LineString([(8.30, z), (8.95, z)])
        assert through.intersection(walls.union(columns)).length < .002, '西侧长窗端部仍被整高墙遮挡'
    assert protected_faces == {1: 5, 2: 12, 3: 1}[floor['id']]
    return dict(floor=floor['id'], windows=samples, protectedBackingFaces=protected_faces,
                flushColumnFace=round(face, 4), clearWindowEndSections=4)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--plan', type=str, default=str(ROOT / 'src/data/generated/plan-data.json'))
    args = parser.parse_args()
    for floor in json.loads(open(args.plan, encoding='utf-8').read())['floors']:
        with fitz.open(next((ROOT / 'docs/cad/source').glob(f'建筑_{floor["id"] + 13}_*.pdf'))) as document:
            print(json.dumps(check(floor, document[0]), ensure_ascii=False))
