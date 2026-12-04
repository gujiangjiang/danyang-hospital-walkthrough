#!/usr/bin/env python3
"""Read original WALL outlines independently and detect missing short masonry."""

import json
from math import dist

import fitz
from shapely import union_all
from shapely.geometry import LineString, Polygon, box

from cad_annotations import annotation_paths
from extract_plans import METRES_PER_POINT, ORIGIN, ROOT


def calibrated(point):
    return tuple((v - o) * METRES_PER_POINT for v, o in zip(point, ORIGIN))


def check(floor, page):
    walls = union_all([Polygon(p[0], p[1:]) for p in floor['walls']])
    assert all(Polygon(p[0], p[1:]).is_valid for p in floor['walls'])
    columns = union_all([Polygon(p[0], p[1:]) for p in floor['columns']])
    apertures = union_all([LineString([w['a'], w['b']]).buffer(
        max(w.get('thresholdDepth', 0), w['depth'] + .30 if w.get('type') == 'slide'
            else w['depth'] + .18), cap_style=2)
        for w in floor['windows'] + floor['doors'] + floor['passages']])
    lift_thresholds = []
    for lift in floor['lifts']:
        x, z = lift['front']
        nx, nz = lift['normal']
        width = lift['width'] / 2
        lift_thresholds.append(LineString([(x - nz * width, z + nx * width),
                                           (x + nz * width, z - nx * width)]).buffer(.335, cap_style=2))
    apertures = apertures.union(union_all(lift_thresholds))
    physical = union_all([walls, columns, *[Polygon(p[0], p[1:])
                                          for key in ('partitions', 'glassPartitions') for p in floor[key]]])
    original = page.get_drawings()
    excluded = annotation_paths(original, floor['id'])
    shell = union_all([Polygon(p[0], p[1:]) for p in floor['outline']])
    # The broad stroke check tolerates a wall face's distance to its body;
    # the independent short-outline check below uses millimetre precision.
    coverage = walls.union(columns).union(apertures).buffer(.255)
    outlines, strokes = 0, 0
    for index, path in enumerate(original):
        rect = path['rect']
        if (index in excluded or path.get('layer') != 'WALL'
                or not (616 <= rect.x0 <= rect.x1 <= 2561 and 491 <= rect.y0 <= rect.y1 <= 1796)
                or rect.x1 > 2285 and rect.y1 > 1135):
            continue
        vertices = []
        continuous = True
        for op in path['items']:
            if op[0] == 'l':
                a, b = map(calibrated, op[1:])
                line = LineString([a, b]).intersection(shell)
                assert line.difference(coverage).length < .08, (floor['id'], index, 'missing WALL run')
                strokes += 1
                if vertices and dist(vertices[-1], a) > .002:
                    continuous = False
                if not vertices:
                    vertices.append(a)
                vertices.append(b)
            elif op[0] in ('qu', 're') and len(path['items']) == 1:
                q = op[1]
                vertices = list(map(calibrated, [q.ul, q.ur, q.lr, q.ll] if op[0] == 'qu'
                                    else [q.tl, q.tr, q.br, q.bl]))
            else:
                continuous = False
        if not continuous or len(vertices) < 4:
            continue
        polygon = Polygon(vertices)
        x, z, X, Z = polygon.bounds
        if not polygon.is_valid or not .008 <= polygon.area <= .25 or max(X - x, Z - z) > 1.35:
            continue
        required = polygon.intersection(shell).difference(columns.union(apertures)).buffer(-.004)
        assert required.difference(physical.buffer(.003)).area < .004, (
            floor['id'], index, 'short original WALL outline is missing',
            required.difference(walls.buffer(.003)).area,
        )
        outlines += 1
    # Independent surveyed probes at the exact cracks, not just the nearby
    # column. These were empty with the old long-parallel-faces extraction.
    for patch in [box(16.20, 22.29, 16.27, 22.35), box(16.44, 23.34, 16.57, 23.41)
                  if floor['id'] == 1 else box(16.44, 23.20, 16.57, 23.23)]:
        assert walls.buffer(.003).covers(patch), (floor['id'], 'courtyard return still open')
    print(f'{floor["id"]}F: {strokes}条原图WALL线迹及{outlines}个短墙轮廓、采光井裂口通过独立核查')


if __name__ == '__main__':
    plan = json.loads((ROOT / 'src/plan-data.json').read_text())
    for floor in plan['floors']:
        file, = (ROOT / 'blueprints').glob(f'建筑_{floor["id"] + 13}_*.pdf')
        with fitz.open(file) as doc:
            check(floor, doc[0])
