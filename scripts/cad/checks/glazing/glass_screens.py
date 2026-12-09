#!/usr/bin/env python3
"""Check annotated interior screens against independent original CAD paths."""

import json
import math

import fitz
from shapely import union_all
from shapely.geometry import LineString, Point, Polygon, box

from scripts.cad.extract.podium.calibration import METRES_PER_POINT, ORIGIN
from scripts.shared.paths import ROOT


def calibrated(point):
    return tuple((v - o) * METRES_PER_POINT for v, o in zip(point, ORIGIN))


def check(floor, page):
    drawings = page.get_drawings()
    walls = union_all([Polygon(p[0], p[1:]) for p in floor['walls']])
    fixed = [(w, LineString([w['a'], w['b']]).buffer(w['depth'] / 2, cap_style=2))
             for w in floor['windows'] if w['type'] == 'glass']
    glass = union_all([p for _, p in fixed] + [Polygon(p[0], p[1:]) for p in floor['glassPartitions']])
    # These source IDs are independent of the extraction review constants.
    paths = {1: (19711, 19713, 19715),
              2: (17828, 17829, 17830, 17831, 17832, 17833, 17834, 17835, 17836,
                  *range(17910, 17918), 17918, 17920, 17922, 17945, 17946, 17947, 17948),
             3: (32017, 32018, 32019, 32020, 32022, 32023, 32024, 32025, 32026, 32028,
                 5539, 5540, 5541, 5542, 5544, 5546)}[floor['id']]
    source_samples = 0
    for index in paths:
        for op in drawings[index]['items']:
            if op[0] != 'l':
                continue
            a, b = map(calibrated, op[1:])
            line = LineString([a, b])
            if line.length < .15:
                continue
            if index in (17832, 17833) and abs(a[1] - b[1]) < .001:
                continue  # 大型输液库的门洞端盖，单独核对 M1023。
            # The north injection screen has mitred corner faces; sample its
            # central run, leaving the corner for explicit full-depth probes.
            for t in (.15, .3, .5, .7, .85):
                at = line.interpolate(t, normalized=True)
                if floor['id'] == 1 and at.y < 32.796:
                    continue  # 北端内框线伸入原横墙；外框19715从32.7913起。
                assert glass.distance(at) < .004, (floor['id'], index, '原始玻璃框外缘漏建', at.wkt)
                source_samples += 1

    probes = {1: [((1.4055, z), (1, 0), .1016) for z in (32.85, 33.0, 33.12)],
              2: [*((((x, 16.7386), (0, 1), .1777)) for x in (12.2, 13.2, 14.2, 15.3)),
                   *((((15.6485, z), (1, 0), .182)) for z in (16.95, 17.2, 17.4)),
                   *[((x, 21.4778), (0, 1), .182) for x in (17.1, 17.7, 18.2)],
                   *[((18.4996, z), (1, 0), .1778) for z in (21.63, 22.95, 23.57, 24.66)],
                   *[((x, 25.1798), (0, 1), .1778) for x in (17.0, 17.6, 18.2)]],
              3: [*((((x, 22.7245), (0, 1), .1016)) for x in (28.15, 29.5, 32.8, 34.25)),
                  *((((x, 18.7007), (0, 1), .182)) for x in (-1.3, -.4, .6, 1.4, 1.86))]}[floor['id']]
    for (x, z), (nx, nz), depth in probes:
        through = LineString([(x - nx * .23, z - nz * .23), (x + nx * .23, z + nz * .23)])
        assert through.intersection(walls).length < .003, (floor['id'], '完整玻璃框厚后仍有实墙', through.wkt)
        assert through.intersection(glass).length >= depth - .004, (floor['id'], '玻璃框厚不足', through.wkt)

    if floor['id'] == 1:
        w, = [w for w, p in fixed if p.covers(Point(1.4055, 33.0))]
        assert w['a'][1] >= 32.79 and abs(w['depth'] - .1016) < .002
        assert walls.covers(Point(1.44, 32.72)), '保留创伤科北侧真实横墙'
    if floor['id'] == 2:
        assert walls.covers(Point(15.58, 18.60)), '保留注射间门南侧原实墙'
        door, = [d for d in floor['doors'] if math.dist(d['a'], (15.68, 17.547)) < .003]
        assert door.get('glazed') and math.dist(door['b'], (15.68, 18.487)) < .003
        store, = [d for d in floor['doors'] if math.dist(d['a'], (18.4996, 21.7127)) < .002]
        assert store['glazed'] and store['height'] == 2.30 and math.dist(store['b'], (18.4996, 22.716)) < .002
        assert walls.union(glass).intersection(LineString([store['a'], store['b']])).length < .002
        west, = [w for w in floor['windows'] if math.dist(w['a'], (16.521, 23.461)) < .002]
        assert west['innerFireWindow']['evidence'][1] == 'FC甲3', '保留西侧庭院防火窗'
        columns = union_all([Polygon(p[0], p[1:]) for p in floor['columns']])
        assert columns.covers(Point(16.65, 22.5)) and columns.covers(Point(16.60, 25.01)), '保留西侧原结构柱'
    if floor['id'] == 3:
        expected = {str(n) for n in [*range(301, 305), *range(312, 319)]} | {'318-storage'}
        entries = [d for d in floor['doors'] if d.get('privacy')]
        assert len(entries) == len(expected) and {d.get('wardAntePartition') for d in entries} == expected
        obstacles = walls.union(glass)
        for d in entries:
            assert d.get('glazed') and d['height'] == 2.30, '前区M1023应使用统一门扇和上亮'
            assert LineString([d['a'], d['b']]).intersection(obstacles).length < .003, '玻璃不可封住入口'
        wc = [w for w, _ in fixed if w.get('privacy')]
        assert len(wc) == 24 and all(w['low'] == .065 for w in wc)
        for x in (29.8, 32.603):
            m5, = [d for d in floor['doors'] if math.dist(d['a'], (x, 23.203)) < .003]
            assert not m5.get('glazed'), 'M5厕位门不在玻璃圈注范围'
        for at in [(29.8, 23), (32.603, 23), (31.2, 23.7), (3.6, 33.8)]:
            assert walls.covers(Point(at)), ('保留卫生间实体侧墙、共墙及EICU库房', at)
    print(f'{floor["id"]}F：{source_samples}处原始玻璃框线、{len(probes)}条全厚截面及邻接实墙/门洞通过')


if __name__ == '__main__':
    for floor in json.loads((ROOT / 'src/data/generated/plan-data.json').read_text())['floors']:
        with fitz.open(next((ROOT / 'docs/cad/source').glob(f'建筑_{floor["id"] + 13}_*.pdf'))) as document:
            check(floor, document[0])
