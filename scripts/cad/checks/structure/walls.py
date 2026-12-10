#!/usr/bin/env python3
"""Read original WALL outlines independently and detect missing short masonry."""

import argparse
import json
from math import dist

import fitz
from shapely import STRtree, union_all
from shapely.geometry import LineString, Polygon, box
from shapely.validation import explain_validity

from scripts.cad.checks.structure.wall_projections import edges
from scripts.cad.rules.annotations import annotation_paths
from scripts.cad.rules.wall_junctions import missing_wall_junctions, wall_junctions
from scripts.cad.extract.podium.calibration import METRES_PER_POINT, ORIGIN, inside_sheet
from scripts.shared.paths import ROOT
from scripts.cad.extract.podium.reference import STAIRWELLS, WALL_LAYERS
from scripts.cad.geometry import polies, span_box
from scripts.cad.extract.podium.vectors import read_paths


def calibrated(point):
    return tuple((v - o) * METRES_PER_POINT for v, o in zip(point, ORIGIN))


def polyline(path, layer):
    assert path['layer'] == layer and all(item[0] == 'l' for item in path['items'])
    return [calibrated(path['items'][0][1]), *[calibrated(item[2]) for item in path['items']]]


def check_corners(number, paths, walls):
    # Each profile is traced directly from the original line vertices, separate
    # from the extractor's matching and coverage thresholds.
    triage_path = {1: 1902, 2: 18336, 3: 2286}[number]
    a, c, d, b = polyline(paths[triage_path], 'WALL')
    cross = a[1] - .09
    profiles = {'预检分诊外墙倒角': Polygon([(a[0], cross), a, c, d, b, (b[0], cross)])}
    if number == 1:
        a, c = polyline(paths[1353], 'WALL')
        d, b, _ = polyline(paths[1352], 'WALL')
        profiles['LT1 东侧斜角'] = Polygon([(a[0], 10.3), a, c, d, b, (b[0], 10.3)])
        c, a = polyline(paths[32767], 'WALL-增加')
        d, b = polyline(paths[32768], 'WALL-增加')
        _, e = polyline(paths[32769], 'WALL')
        _, f = polyline(paths[32770], 'WALL')
        def near(start, end):
            return LineString([start, end]).interpolate(.19).coords[0]
        profiles['LT1 对侧通道转角'] = Polygon([near(a, c), a, near(a, e), near(b, f), b, near(b, d)])
    if number == 3:
        a, c, d, b = polyline(paths[5751], 'WALL')
        profiles['被服间 FMZ1023 门边墙角'] = Polygon([(21.10, a[1]), a, c, d, b, (21.10, b[1])])
    for name, profile in profiles.items():
        core = profile.buffer(-.006)
        assert any(wall.buffer(.002).covers(core) for wall in polies(walls)), (
            number, name, '原图转角须由连续墙体覆盖')
    # Short unpaired CAD runs can also terminate against a T-wall or a door
    # stop. Sample inside the drawn wall, beyond the trim of the actual door.
    returns = {
        1: [box(1.37, 11.738, 1.44, 11.800), box(59.906, 3.24, 60.09, 3.365)],
        2: [box(23.96, 4.058, 24.035, 4.100), box(61.73, 11.035, 61.87, 11.172)],
        3: [box(56.316, 3.216, 56.54, 3.38), box(56.20, 11.262, 56.47, 11.40)],
    }
    for profile in returns[number]:
        assert walls.covers(profile), (number, '门止口或T形墙漏接', profile.bounds)


def check_facade_column_lines(floor, paths, solid):
    # Test the outer assembly, including sill/head footprints, against the
    # actual CAD outer stroke across every corrected bay rather than only at
    # a COLUMN fill. The inner ~80 mm frame pair must not set the wall plane.
    paired = {
        1: [(3504, 3505), (4030, 4031)],
        2: [(4495, 4496), (4360, 4361), (4969, 4970)],
        3: [(4811, 4812), (5483, 5484), (4815, 4816), (4819, 4820), (5622, 5623)],
    }
    for inner, outer in paired[floor['id']]:
        a, b = polyline(paths[inner], 'CURTWALL')
        c, d = polyline(paths[outer], 'CURTWALL')
        start = max(min(a[0], b[0]), min(c[0], d[0])) + .015
        end = min(max(a[0], b[0]), max(c[0], d[0])) - .015
        assert solid.buffer(.003).covers(box(start, a[1] + .005, end, c[1] - .005)), (
            floor['id'], outer, '外墙未达到原图齐平的外侧线')
        assert not solid.intersects(box(start, c[1] + .004, end, c[1] + .12)), (
            floor['id'], outer, '外墙超出原图外侧线')


def check_recesses(floor, original, excluded, physical, lift_thresholds):
    # Find short notches/slots in the exported assembly, then require an
    # independent raw CAD face running into the void. Geometry alone would
    # also close real reveals, wall cavities and open doorways. This scan
    # does not reuse the extractor's assumptions about paired or U-shaped
    # strokes, or its list of previously corrected locations.
    openings = [*floor['doors'], *floor['passages'], *floor['windows'], *floor.get('glazingJoints', []),
                *[w['innerFireWindow'] for w in floor['windows'] if 'innerFireWindow' in w]]
    assembly = union_all([physical, *lift_thresholds,
                          *[span_box(w['a'], w['b'], w['depth']) for w in openings]])
    # These low-length strokes are the added FC window's end fittings (all
    # floors), and 建筑16's annotation leader into the west cubicle bay.
    # Neither is evidence for a solid wall between two drawn assemblies.
    excluded = excluded | {1: {34823, 34824, 34828, 34877}, 2: {32576, 32577, 32581},
                           3: {43749, 43750, 43753, 33145}}[floor['id']]
    source = [(i, edge) for i, path in enumerate(original) if i not in excluded
              and inside_sheet(path['rect']) and path.get('layer') in WALL_LAYERS | {'COLUMN', 'A-COLUMN'}
              and path.get('dashes') == '[] 0' for edge in edges(path) if edge.length >= .035]
    index = STRtree([edge for _, edge in source])
    supported = assembly.buffer(.005)
    gaps = []
    checked = 0
    # The narrow and broad passes keep holes that would otherwise merge into
    # a larger cavity at one tolerance, or miss the shoulder of a thick pier.
    for reach in (.03, .075, .17, .23):
        closed = assembly.buffer(reach, join_style=2).buffer(-reach, join_style=2)
        for recess in polies(closed.difference(assembly)):
            x, z, X, Z = recess.bounds
            if recess.area < .00012 or max(X - x, Z - z) > 1.4:
                continue
            checked += 1
            near = recess.buffer(.004)
            missing = [source[i][0] for i in index.query(near)
                       if near.intersection(source[i][1]).difference(supported).length >= .015]
            if missing:
                gaps.append((tuple(round(v, 3) for v in recess.bounds), sorted(set(missing))))
    assert not gaps, (floor['id'], '原图实体线迹在接头处断开', gaps)
    return checked


def check(floor, page):
    wall_polygons = [Polygon(p[0], p[1:]) for p in floor['walls']]
    for index, wall in enumerate(wall_polygons):
        assert wall.is_valid, (floor['id'], index, explain_validity(wall))
    walls = union_all(wall_polygons)
    columns = union_all([Polygon(p[0], p[1:]) for p in floor['columns']])
    apertures = union_all([LineString([w['a'], w['b']]).buffer(
        max(w.get('thresholdDepth', 0), w['depth'] + .30 if w.get('type') == 'slide'
            else w['depth'] + .18), cap_style=2)
        for w in floor['windows'] + floor['doors'] + floor['passages']])
    lift_thresholds, lift_trim = [], []
    for lift in floor['lifts']:
        x, z = lift['front']
        nx, nz = lift['normal']
        width = lift['width'] / 2
        axis = LineString([(x - nz * width, z + nx * width), (x + nz * width, z - nx * width)])
        lift_thresholds.append(axis.buffer(.335, cap_style=2))
        lift_trim.append(axis.buffer(.275, cap_style=2))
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
    check_corners(floor['id'], original, walls)
    window_bodies = [span_box(w['a'], w['b'], w['depth']) for w in floor['windows']]
    check_facade_column_lines(floor, original, physical.union(union_all(window_bodies)))

    # Sweep the same family of mitered junctions against the exported plan,
    # after every rounding, filter and opening cut, in all three sheets.
    lines, _, _ = read_paths(page, shell, floor['id'])
    wall_strokes = [edge for layer in sorted(WALL_LAYERS) for edge in lines[layer]]
    cutouts = union_all([columns, *window_bodies, *lift_thresholds,
                         *[span_box(d['a'], d['b'], max(d['depth'] + .035, d.get('thresholdDepth', 0),
                                                       .56 if d.get('type') == 'slide' else 0))
                           for d in floor['doors'] + floor['passages']],
                         *[box(*s['separator']) for s in STAIRWELLS if 'separator' in s]])
    missing = list(missing_wall_junctions(wall_strokes, physical, shell.buffer(.12), cutouts))
    assert not missing, (floor['id'], '仍存在未封闭的CAD转角', [p.bounds for p in missing])
    junctions = sum(1 for _ in wall_junctions(wall_strokes))
    recesses = check_recesses(floor, original, excluded, physical, lift_trim)
    print(f'{floor["id"]}F: {strokes} 条 WALL 线迹、{outlines} 个短墙轮廓、{junctions} 处配对转角、'
          f'{recesses} 处短接头候选及外墙齐平面通过核查')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--plan', default=ROOT / 'src/data/generated/plan-data.json')
    with open(parser.parse_args().plan, encoding='utf-8') as file:
        plan = json.load(file)
    for floor in plan['floors']:
        file, = (ROOT / 'docs/cad/source').glob(f'建筑_{floor["id"] + 13}_*.pdf')
        with fitz.open(file) as doc:
            check(floor, doc[0])
