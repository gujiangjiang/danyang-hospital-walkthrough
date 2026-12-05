#!/usr/bin/env python3
"""Measure four-line exterior window envelopes directly from each original PDF."""

import json
import math

import fitz
from shapely import union_all
from shapely.geometry import LineString, Polygon

from extract_plans import ROOT, ORIGIN, METRES_PER_POINT


def calibrated(p):
    return tuple((v - o) * METRES_PER_POINT for v, o in zip(p, ORIGIN))


def check(floor, page):
    edges = []
    for index, path in enumerate(page.get_drawings()):
        if path.get('layer') not in ('WINDOW', 'A-WINDOW', 'WIN', '_WIN'):
            continue
        for item in path['items']:
            if item[0] == 'l':
                points = item[1:]
            elif item[0] == 'qu':
                q = item[1]
                points = (q.ul, q.ur, q.lr, q.ll, q.ul)
            elif item[0] == 're':
                q = item[1]
                points = (q.tl, q.tr, q.br, q.bl, q.tl)
            else:
                continue
            for a, b in zip(points, points[1:]):
                a, b = calibrated(a), calibrated(b)
                if math.dist(a, b) > .35:
                    edges.append((index, a, b))
    count = 0
    for w in floor['windows']:
        if w['type'] != 'window' or not w['outside']:
            continue
        a, b = w['a'], w['b']
        length = math.dist(a, b)
        dx, dz = (b[0] - a[0]) / length, (b[1] - a[1]) / length
        nx, nz = -dz, dx
        off = a[0] * nx + a[1] * nz
        ends = sorted(p[0] * dx + p[1] * dz for p in (a, b))
        source = []
        for index, p, q in edges:
            normal = [v[0] * nx + v[1] * nz for v in (p, q)]
            along = sorted(v[0] * dx + v[1] * dz for v in (p, q))
            if abs(normal[0] - normal[1]) > .008 or abs(sum(normal) / 2 - off) > .28:
                continue
            if any(abs(c - d) > .035 for c, d in zip(ends, along)):
                continue
            source.append((sum(normal) / 2, index))
        source.sort()
        unique = []
        for pair in source:
            if not unique or abs(pair[0] - unique[-1][0]) > .004:
                unique.append(pair)
        if len(unique) != 4:
            continue  # user-requested openings and interrupted symbols have separate checks
        offsets, ids = zip(*unique)
        depth = offsets[-1] - offsets[0]
        if not .14 < depth < .27:
            continue
        assert abs(w['depth'] - depth) < .006, (floor['id'], ids, '未按外框完整厚度提取', w['depth'], depth)
        assert abs(off - (offsets[0] + offsets[-1]) / 2) < .005, (floor['id'], ids, '窗轴偏移')
        assert abs(w['frameDepth'] - (offsets[2] - offsets[1])) < .006, (floor['id'], ids, '内框厚度错误')
        count += 1
    assert count >= 30, (floor['id'], '完整原图窗框覆盖不足', count)

    walls = union_all([Polygon(p[0], p[1:]) for p in floor['walls']])
    if floor['id'] == 1:
        for x in (22.2, 25.8, 33, 36.6):
            for t in (-.6, 0, .6):
                section = LineString([(x + t, .70), (x + t, .98)])
                assert section.intersection(walls).length >= .115, '保留原图要求的外窗射线防护封堵'
    if floor['id'] == 2:
        for t in (.17, .57, .82):
            x, z = 56.5868 + 3.2174 * t, 19.0119 - 3.2173 * t
            section = LineString([(x - .09, z - .09), (x + .09, z + .09)])
            assert section.intersection(walls).length < .003, '二层斜窗完整框厚内残墙'
    print(f'{floor["id"]}F：{count}组原图四线窗的完整外框、轴线和内框厚度通过')


if __name__ == '__main__':
    for floor in json.loads((ROOT / 'src/plan-data.json').read_text())['floors']:
        with fitz.open(next((ROOT / 'blueprints').glob(f'建筑_{floor["id"] + 13}_*.pdf'))) as document:
            check(floor, document[0])
