#!/usr/bin/env python3
"""Measure four-line exterior window envelopes directly from each original PDF."""

import json
import math
from itertools import combinations

import fitz
from shapely import union_all
from shapely.geometry import LineString, Polygon

from scripts.shared.paths import ROOT
from scripts.cad.extract.podium.calibration import ORIGIN, METRES_PER_POINT
from scripts.cad.extract.podium.reference import OUTLINE, COURTYARD


def calibrated(p):
    return tuple((v - o) * METRES_PER_POINT for v, o in zip(p, ORIGIN))


def check_source_coverage(floor, page):
    """Start at the PDF, so a discarded window cannot disappear from the audit."""
    boundary = union_all([Polygon(list(map(calibrated, OUTLINE[floor['id']]))).boundary,
                          Polygon(list(map(calibrated, COURTYARD))).boundary])
    edges = []
    for index, path in enumerate(page.get_drawings()):
        if path.get('layer') not in ('WINDOW', 'A-WINDOW', 'WIN', '_WIN', 'CURTWALL', 'A-CURTWALL'):
            continue
        for item_index, item in enumerate(path['items']):
            if item[0] == 'l':
                vertices = item[1:]
            elif item[0] in ('qu', 're'):
                q = item[1]
                vertices = (q.ul, q.ur, q.lr, q.ll, q.ul) if item[0] == 'qu' else (q.tl, q.tr, q.br, q.bl, q.tl)
            else:
                continue
            for sub_index, (a, b) in enumerate(zip(vertices, vertices[1:])):
                if not all(610 < p.x < 2570 and 490 < p.y < 1800 for p in (a, b)):
                    continue
                a, b = calibrated(a), calibrated(b)
                length = math.dist(a, b)
                if length < .35:
                    continue
                u = ((b[0] - a[0]) / length, (b[1] - a[1]) / length)
                if u[0] < -.001 or abs(u[0]) < .001 and u[1] < 0:
                    u = (-u[0], -u[1])
                n = (-u[1], u[0])
                along = sorted(p[0] * u[0] + p[1] * u[1] for p in (a, b))
                edges.append(dict(key=(index, item_index, sub_index), layer=path['layer'], u=u, n=n,
                                  start=along[0], end=along[1], off=a[0] * n[0] + a[1] * n[1]))
    symbols = {}
    for edge in edges:
        tolerance = .25 if 'CURT' in edge['layer'] else .035
        similar = [e for e in edges if e['layer'] == edge['layer'] and math.dist(e['u'], edge['u']) < .001
                   and abs(e['start'] - edge['start']) < tolerance and abs(e['end'] - edge['end']) < tolerance
                   and abs(e['off'] - edge['off']) < .275]
        unique = []
        for e in sorted(similar, key=lambda e: e['off']):
            if not unique or e['off'] - unique[-1]['off'] > .004:
                unique.append(e)
        for faces in combinations(unique, 4):
            offsets = [e['off'] for e in faces]
            if not (.14 < offsets[3] - offsets[0] < .27 and .024 < offsets[1] - offsets[0] < .105
                    and abs(offsets[0] + offsets[3] - offsets[1] - offsets[2]) < .012):
                continue
            start, end = max(e['start'] for e in faces), min(e['end'] for e in faces)
            offset = (offsets[0] + offsets[3]) / 2
            at = lambda t: (edge['u'][0] * t + edge['n'][0] * offset,
                            edge['u'][1] * t + edge['n'][1] * offset)
            axis = LineString([at(start), at(end)])
            if boundary.distance(axis.centroid) < .48:
                symbols[tuple(sorted(e['key'] for e in faces))] = axis

    modeled = union_all([LineString([w['a'], w['b']]).buffer(.02, cap_style=2)
                         for w in floor['windows'] if w['outside']])
    missing = [(key, list(axis.coords), axis.difference(modeled).length)
               for key, axis in symbols.items() if axis.difference(modeled).length > .025]
    assert not missing, (floor['id'], '原图四线外窗未生成或只生成局部窗', missing)
    assert len(symbols) >= 40, (floor['id'], '原图反查覆盖不足', len(symbols))

    walls = union_all([Polygon(p[0], p[1:]) for p in floor['walls']])
    rays = 0
    for w in floor['windows']:
        if not any('原始四线外窗框' in s or '连续斜回折' in s for s in w.get('evidence', [])):
            continue
        a, b = w['a'], w['b']
        length = math.dist(a, b)
        nx, nz = -(b[1] - a[1]) / length, (b[0] - a[0]) / length
        for t in (.15, .35, .5, .65, .85):
            x, z = a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t
            depth = w['depth'] / 2
            section = LineString([(x - nx * depth, z - nz * depth), (x + nx * depth, z + nz * depth)])
            if w.get('radiationProtection'):
                assert floor['id'] == 2 and 'PM-完成面7218' in ' '.join(w['evidence'])
                assert section.intersection(walls).length > w['depth'] - .003, 'DSA六面防护封闭层被误开窗'
            else:
                assert section.intersection(walls).length < .003, (floor['id'], w['evidence'], t, '外窗全厚内残留实墙')
            rays += 1
    print(f'{floor["id"]}F：从原PDF反查{len(symbols)}组四线外窗均有模型；修复窗{rays}条全厚截面通过（防护封堵单独保留）')


def check(floor, page):
    check_source_coverage(floor, page)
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
    for floor in json.loads((ROOT / 'src/data/generated/plan-data.json').read_text())['floors']:
        with fitz.open(next((ROOT / 'docs/cad/source').glob(f'建筑_{floor["id"] + 13}_*.pdf'))) as document:
            check(floor, document[0])
