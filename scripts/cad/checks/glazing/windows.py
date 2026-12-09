#!/usr/bin/env python3
"""Verify all 20 added fire windows against original PDF strokes."""

import json
import math
from collections import Counter

import fitz
from shapely import union_all
from shapely.geometry import LineString, Point, Polygon

from scripts.cad.extract.podium.calibration import METRES_PER_POINT, ORIGIN
from scripts.shared.paths import ROOT


def check(floor, page):
    masonry = union_all([Polygon(p[0], p[1:]) for p in floor['walls']])
    drawings = page.get_drawings()
    windows = [w for w in floor['windows'] if 'innerFireWindow' in w]
    expected = {
        'FC甲1': 1, 'FC甲2': 1, 'FC甲3': 2, 'FC甲4': 1, 'FC甲5': 1,
    }
    if floor['id'] == 3:
        expected['FC乙1'] = 2
    assert Counter(w['innerFireWindow']['evidence'][1] for w in windows) == expected, \
        (floor['id'], 'All drawn inner fire-window bays must exist')
    for w in windows:
        a, b = w['a'], w['b']
        length = math.dist(a, b)
        dx, dz = [(b[i] - a[i]) / length for i in (0, 1)]
        nx, nz = -dz, dx
        region = LineString([a, b]).buffer(.44, cap_style=2).buffer(.02)
        source = {'WINDOW': [], 'WALL-增加': []}
        ids = {key: [] for key in source}
        for index, path in enumerate(drawings):
            layer = path.get('layer')
            if layer not in source:
                continue
            for item in path['items']:
                if item[0] != 'l':
                    continue
                p, q = [tuple((v - o) * METRES_PER_POINT for v, o in zip(pt, ORIGIN)) for pt in item[1:]]
                if abs(math.dist(p, q) - length) > .02 or not region.covers(LineString([p, q])):
                    continue
                if abs((q[0] - p[0]) * nx + (q[1] - p[1]) * nz) > .008:
                    continue
                if any(abs(t - expected) > .02 for t, expected in zip(
                        sorted((p[0] * dx + p[1] * dz, q[0] * dx + q[1] * dz)),
                        sorted((a[0] * dx + a[1] * dz, b[0] * dx + b[1] * dz)))):
                    continue
                source[layer].append(((p[0] + q[0]) * nx + (p[1] + q[1]) * nz) / 2)
                ids[layer].append(index)
        assert all(len(lines) == 4 for lines in source.values()), (floor['id'], ids)
        for assembly, layer in [(w, 'WINDOW'), (w['innerFireWindow'], 'WALL-增加')]:
            offsets = sorted(source[layer])
            centre = sum(assembly['a'][i] * n for i, n in enumerate((nx, nz)))
            assert abs(centre - (offsets[0] + offsets[-1]) / 2) < .003
            assert abs(assembly['depth'] - (offsets[-1] - offsets[0])) < .006
            assert abs(assembly['frameDepth'] - (offsets[2] - offsets[1])) < .006
        for t in (.13, .33, .53, .73, .90):
            x, z = a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t
            through = LineString([(x + nx * .45, z + nz * .45), (x - nx * .45, z - nz * .45)])
            assert masonry.intersection(through).length < .002, (floor['id'], 'Masonry blocks the complete double-window assembly')
        print(f'{floor["id"]}F {w["innerFireWindow"]["evidence"][1]}: original WINDOW {ids["WINDOW"]}, '
              f'inner fire-window WALL-增加 {ids["WALL-增加"]}; both apertures clear')
    assert masonry.contains(Point(13.55, 19.60)), 'Retain the solid wall between FC甲4 and FC甲5'
    assert masonry.contains(Point(16.52, 25.7)), 'Retain the east pier between FC甲3 and FC甲1'
    assert masonry.contains(Point(8.73, 17.7)), 'Retain the north-west return wall'
    if floor['id'] in (2, 3):
        assert masonry.covers(Polygon([(11.02, 29.80), (11.59, 29.80), (11.59, 29.88), (11.02, 29.88)])), \
            'The drawn south C2″ 600×102 mm return must remain solid'
    if floor['id'] == 2:
        assert masonry.intersection(LineString([(16.64, 27.2), (16.91, 27.2)])).length < .002, \
            'Open door-leaf lines beside FC甲1 must not form masonry'
        assert any(math.dist(d['a'], (16.844, 26.6)) < .003
                   and math.dist(d['b'], (17.843, 26.6)) < .003 for d in floor['doors']), \
            'Preserve the rest-room moving door beside FC甲1'


if __name__ == '__main__':
    for floor in json.loads((ROOT / 'src/data/generated/plan-data.json').read_text())['floors']:
        pdf = next((ROOT / 'docs/cad/source').glob(f'建筑_{floor["id"] + 13}_*.pdf'))
        with fitz.open(pdf) as document:
            check(floor, document[0])
