#!/usr/bin/env python3
"""Build navigable metre coordinates from the three AutoCAD PDF sheets.

The source is the large 1:100 plan on each sheet. Walls and glazing use the
CAD faces, doors use the jambs of complete opening symbols, and columns use
their original fill paths. All calculations take place in vector space.
"""

import argparse
from collections import Counter, defaultdict
import json
import math
from pathlib import Path

import fitz
from shapely import affinity, from_wkb, make_valid, set_precision, union_all
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import nearest_points, polygonize

from cad_openings import detect_doors, overlap, swings
from cad_annotations import annotation_paths
from cad_clinical import restore_clinical_rooms
from cad_wall_junctions import restore_wall_junctions
from cad_wall_finishes import finish_exterior_returns, restore_courtyard_wall_faces
from cad_exterior_windows import restore_exterior_windows
from cad_ward_glazing import restore_ward_ante_glazing
from cad_review import (BASIN_BANKS, COURTYARD_GLAZING_ENDS, EICU_ISOLATION_GLASS, EICU_TREATMENT_GLASS, FINAL_GLASS_SCREENS,
                        GLASS_BANDS, GLASS_SPANS, LOBBY_WINDOWS, OPEN_PASSAGES, PEDIATRIC_DUTY_SCREEN, SAMPLING_COLUMN_CASE, SAMPLING_WINDOWS,
                        THRESHOLD_APPROACHES, VISION_SPANS, WALL_NOTES, WALL_RETURNS, reviewed_doors)


ROOT = Path(__file__).resolve().parents[1]
STAIRWELLS = json.loads((ROOT / 'src' / 'stairs.json').read_text(encoding='utf-8'))
CLINIC_DUTY_ROOMS = json.loads((ROOT / 'src' / 'clinic-duty-rooms.json').read_text(encoding='utf-8'))
ORIGIN = (681.72, 544.88)  # ① / P grid intersection, common to all sheets
METRES_PER_POINT = 65.100 / (2527.08 - ORIGIN[0])  # dimension ①–⑮
DIRECTIONS = [(1, 0), (0, 1), (2 ** -.5, 2 ** -.5), (2 ** -.5, -2 ** -.5)]
WALL_LAYERS = {'WALL', 'WALL-增加', 'WALL-MOVE', 'PM-成品隔断'}
GLAZING_LAYERS = {'WINDOW', 'A-WINDOW', 'A-CURTWALL', 'CURTWALL', 'WIN', '_WIN'}
DOOR_LAYERS = {'DOOR', 'DOOR_FIRE', 'WINDOW', 'WALL-增加'}

# Slab edges at the traced outer wall faces, in PDF points. Open decks and
# the existing light well are recorded separately so they are never infilled.
OUTLINE = {
    1: [(671, 635), (847, 635), (847, 545), (1122, 545), (1122, 559.52),
        (2467.56, 559.52), (2467.56, 692), (2528, 692), (2528, 725), (2556, 725),
        (2556, 955), (2531, 955), (2531, 990.8), (2382.48, 990.8), (2192, 1184),
        (2192, 1253.5), (2069.5, 1253.5), (2069.5, 1398), (1467, 1398),
        (1467, 1711.4), (1384, 1789.4), (925, 1789.4), (925, 1672), (671, 1672)],
    2: [(627.24, 634.64), (762, 634.64), (762, 542), (1123, 542), (1123, 507.8),
        (2471, 507.8), (2471, 692), (2528, 692), (2528, 725), (2556, 725),
        (2556, 955), (2531, 955), (2531, 990.8), (2382.48, 990.8), (2192, 1184),
        (2192, 1253.5), (2069.5, 1253.5), (2069.5, 1398), (1467, 1398),
        (1467, 1711.4), (1384, 1789.4), (847, 1789.4), (847, 1672), (627.24, 1672)],
    3: [(627.24, 634.64), (847, 634.64), (847, 542), (1123, 542), (1123, 507.8),
        (2471, 507.8), (2471, 692), (2528, 692), (2528, 725), (2556, 725),
        (2556, 955), (2531, 955), (2531, 990.8), (2382.48, 990.8), (2192, 1184),
        (2192, 1245), (1467, 1245), (1467, 1711.4), (1384, 1789.4), (1276, 1789.4),
        (1276, 1672), (627.24, 1672)],
}
COURTYARD = [(928, 1017), (982, 1017), (1148, 1181), (1148, 1384), (928, 1384)]
ATRIUM = [(1670, 1202), (2064, 1202), (2064, 1390), (1670, 1390)]

CASHIER_WINDOW = (1115.40, 1548.32, 1194.84, 1548.32)  # C2815, between the jambs of the 2800 mm opening
PHARMACY_WINDOW = (851.82, 709.04, 851.82, 771.32)  # 建筑14 A-WINDOW paths 1936–1941, 发药窗口 / 详装修设计 / 2200
PHARMACY_DESKS = [(836.52, 710.12, 849.24, 740.72), (836.52, 740.72, 849.24, 771.32)]  # FF-活动家具 paths 18004 / 18019
# 建筑14 CURTWALL3504/3505: z=43.6794/43.9207, flush with COLUMN1280/1304.
# Retain the preview opening width, centred on the complete facade assembly.
WAITING_WINDOW = ((10.00, 43.800), (12.40, 43.800))
# 建筑16 MLC1 门与固定玻璃同高；低槛沿用南侧装修做法。
BALCONY_LIGHT = {'type': 'glass', 'low': .065, 'high': 2.22}


def metres(point):
    return tuple((v - o) * METRES_PER_POINT for v, o in zip(point, ORIGIN))


def dot(a, b):
    return a[0] * b[0] + a[1] * b[1]


def normal(u):
    return -u[1], u[0]


def unproject(t, offset, u):
    n = normal(u)
    return u[0] * t + n[0] * offset, u[1] * t + n[1] * offset


def span_box(a, b, depth):
    return LineString([a, b]).buffer(depth / 2, cap_style=2)


def polies(geom):
    if geom.geom_type == 'Polygon':
        if not geom.is_empty:
            yield geom
    elif hasattr(geom, 'geoms'):
        for child in geom.geoms:
            yield from polies(child)


def points(points_):
    return [[round(x, 3), round(z, 3)] for x, z in points_]


def encode(geom, minimum=0):
    return [[points(list(p.exterior.coords)[:-1]),
             *[points(list(r.coords)[:-1]) for r in p.interiors]]
            for p in polies(geom) if p.area >= minimum]


def inside_sheet(rect):
    return (616 <= rect.x0 and rect.x1 <= 2561 and 491 <= rect.y0 and rect.y1 <= 1796
            and not (rect.x1 > 2285 and rect.y1 > 1135))


def short_wall_outline(path, columns):
    """Keep a short WALL return's drawn outline, including its end face.

    建筑14/15/16 WALL 2967/17943/4192 at FC甲5 meet the original
    column with faces shorter than paired_faces' minimum. 建筑14 WALL
    2989 is the neighbouring 267 mm window return. These are outlined
    masonry, not gaps to be inferred by buffering the finished model.
    """
    vertices = []
    for op in path['items']:
        if op[0] == 'l':
            a, b = map(metres, op[1:])
            if vertices and math.dist(vertices[-1], a) > .002:
                return None
            if not vertices:
                vertices.append(a)
            vertices.append(b)
        elif op[0] in ('qu', 're') and len(path['items']) == 1:
            q = op[1]
            vertices = list(map(metres, [q.ul, q.ur, q.lr, q.ll] if op[0] == 'qu'
                                else [q.tl, q.tr, q.br, q.bl]))
        else:
            return None
    if len(vertices) < 4:
        return None
    # Some U outlines stop at a separately drawn column. 建筑16 WALL4192
    # omits the final 120 mm end-face stroke present in 建筑14 WALL2967.
    # Continue that measured end-face direction to the original column face.
    if len(vertices) == 4 and columns.distance(Point(vertices[0])) < .003:
        a, b = vertices[1:3]
        dx, dz = a[0] - b[0], a[1] - b[1]
        length = math.hypot(dx, dz)
        if abs(dx) > .01 and abs(dz) > .01:
            end = vertices[-1]
            cap = LineString([end, (end[0] + dx / length * .15, end[1] + dz / length * .15)])
            hit = cap.intersection(columns)
            if not hit.is_empty:
                vertices.append(nearest_points(Point(end), hit)[1].coords[0])
    polygon = Polygon(vertices)
    if not polygon.is_valid or not .008 <= polygon.area <= .25:
        return None
    x, z, X, Z = polygon.bounds
    return polygon if max(X - x, Z - z) <= 1.35 else None


def read_paths(page, shell, number):
    lines, records, fills = defaultdict(list), {}, defaultdict(list)
    short_returns = []
    outline = shell.buffer(.55)
    notes = [box(*bounds) for bounds in WALL_NOTES.get(number, [])]
    drawings = page.get_drawings()
    excluded = annotation_paths(drawings, number)
    for index, path in enumerate(drawings):
        if index in excluded:
            continue
        layer = path.get('layer', '')
        if layer not in WALL_LAYERS | GLAZING_LAYERS | DOOR_LAYERS | {'COLUMN', 'A-COLUMN', 'EVTR'}:
            continue
        rect = path['rect']
        at_inset_edge = not inside_sheet(rect)
        if at_inset_edge:
            a, b = metres(rect.tl), metres(rect.br)
            if not outline.intersects(box(*a, *b).buffer(.006)):
                continue
        if layer == 'WALL' and not at_inset_edge:
            short_returns.append(path)
        filled_edges, segments_in_path, arcs_in_path = [], [], []
        for op in path['items']:
            kind = op[0]
            if kind == 'c' and layer in DOOR_LAYERS:
                arc = tuple(metres(p) for p in op[1:])
                if not at_inset_edge or outline.covers(LineString(arc)):
                    arcs_in_path.append(arc)
            if kind == 'l':
                edge = [metres(p) for p in op[1:]]
            elif kind == 're':
                r = op[1]
                edge = list(map(metres, [r.tl, r.tr, r.br, r.bl, r.tl]))
            elif kind == 'qu':
                r = op[1]
                edge = list(map(metres, [r.ul, r.ur, r.lr, r.ll, r.ul]))
            else:
                continue
            segments = [(a, b) for a, b in zip(edge, edge[1:]) if math.dist(a, b) > .008]
            if at_inset_edge:
                segments = [(a, b) for a, b in segments if outline.covers(LineString([a, b]))]
            if layer == 'WALL-增加' and notes:
                segments = [(a, b) for a, b in segments if not any(note.covers(LineString([a, b])) for note in notes)]
            if path['type'] == 's' or layer in GLAZING_LAYERS:
                lines[layer].extend(segments)
                segments_in_path.extend(segments)
            elif path.get('fill'):
                filled_edges.extend(LineString([a, b]) for a, b in segments)
        if filled_edges:
            fills[layer].extend(polygonize(union_all(filled_edges)))
        if layer in DOOR_LAYERS and (segments_in_path or arcs_in_path):
            records[index] = layer, segments_in_path, arcs_in_path
    original_columns = union_all(fills['COLUMN'] + fills['A-COLUMN'])
    fills['short-wall-returns'] = [polygon for path in short_returns
                                  if (polygon := short_wall_outline(path, original_columns)) is not None]
    return lines, records, fills


def merge_intervals(intervals, gap):
    merged = []
    for a, b in sorted(intervals):
        if merged and a <= merged[-1][1] + gap:
            merged[-1] = (merged[-1][0], max(b, merged[-1][1]))
        else:
            merged.append((a, b))
    return merged


def axis_runs(segments, gap):
    """Project plot segments onto the grid directions; join split strokes."""
    grouped = defaultdict(list)
    for a, b in segments:
        if math.dist(a, b) < .08:
            continue
        for direction, u in enumerate(DIRECTIONS):
            p, q = dot(a, normal(u)), dot(b, normal(u))
            if abs(p - q) <= .0085:
                offset = round((p + q) / 2 / .006) * .006
                grouped[direction, offset].append(tuple(sorted((dot(a, u), dot(b, u)))))
                break
    result = defaultdict(list)
    for (direction, offset), intervals in grouped.items():
        for a, b in merge_intervals(intervals, gap):
            result[direction].append((offset, a, b))
    return result


def paired_faces(runs, depth_min, depth_max, length_min, ratio):
    for direction, runs_ in runs.items():
        u = DIRECTIONS[direction]
        ordered = sorted(runs_)
        for i, (low, a, b) in enumerate(ordered):
            for high, c, d in ordered[i + 1:]:
                thick = high - low
                if thick > depth_max:
                    break
                start, end = max(a, c), min(b, d)
                if thick < depth_min or end - start < max(length_min, ratio * thick):
                    continue
                yield direction, (low + high) / 2, start, end, thick


def make_walls(lines, fills, slab):
    primary = [edge for layer in sorted(WALL_LAYERS) for edge in lines[layer]]
    runs = axis_runs(primary, .245)
    pairs = list(paired_faces(runs, .068, .39, .157, .80))
    # Longer 400 mm masonry runs, e.g. the east return to stair LT1.
    pairs.extend(paired_faces(runs, .391, .417, 1.55, 3.0))
    pieces = [span_box(unproject(a, offset, DIRECTIONS[k]), unproject(b, offset, DIRECTIONS[k]), depth)
              for k, offset, a, b, depth in pairs]
    pieces.extend(p for layer in sorted(WALL_LAYERS) for p in fills[layer] if p.area > .022)
    wall = union_all(pieces, grid_size=.002)
    wall = wall.buffer(.077, join_style=2).buffer(-.077, join_style=2).intersection(slab.buffer(.12))
    columns = union_all(fills['COLUMN'] + fills['A-COLUMN'], grid_size=.002)
    columns = union_all([p for p in polies(columns) if p.area > .032], grid_size=.002)
    # WALL-增加 also contains outlined annotation glyphs. Their vertical
    # strokes are short and don't have a continuous pair of wall faces.
    continuous = paired_faces(axis_runs(primary, .045), .065, .455, .41, 1.25)
    faces = union_all([span_box(unproject(a, off, DIRECTIONS[k]), unproject(b, off, DIRECTIONS[k]), depth)
                       for k, off, a, b, depth in continuous])
    structural_fills = union_all([p for p in fills['WALL'] if p.area > .045])
    return wall, columns, faces.union(structural_fills)


def retain_wall_returns(wall, columns, openings, faces, lines):
    jambs = [Point(p).buffer(.072) for door in openings for p in (door['a'], door['b'])]
    curtain = [LineString(edge) for layer in ('CURTWALL', 'A-CURTWALL') for edge in lines[layer]]
    anchors = union_all([columns.buffer(.026), *jambs, *curtain])
    # Short returns can join a column, a jamb or a curtain wall without
    # having a long face of their own. Detached note strokes have neither.
    return union_all([p for p in polies(wall) if p.area >= .016
                      and (p.intersects(anchors) or p.intersection(faces).area > .008)])


def jamb_returns(lines, openings):
    # Recover short measured returns even when interrupted by unequal wall faces
    # at an adjoining column. Pair the faces only in the direction of a jamb.
    runs = axis_runs([s for layer in sorted(WALL_LAYERS) for s in lines[layer]], .082)
    faces = list(paired_faces(runs, .065, .455, .087, .35))
    jambs = [(opening, LineString([opening['a'], opening['b']])) for opening in openings]
    pieces = []
    for k, offset, start, end, depth in faces:
        u = DIRECTIONS[k]
        for opening, axis in jambs:
            a, b = axis.coords
            along = dot((b[0] - a[0], b[1] - a[1]), u)
            if abs(along) < axis.length * .995 or abs(depth - opening['depth']) > .096:
                continue
            if abs(dot(axis.centroid.coords[0], normal(u)) - offset) > .062:
                continue
            left, right = sorted((dot(a, u), dot(b, u)))
            for lo, hi in [(max(start, left - .6), min(end, left)), (max(start, right), min(end, right + .6))]:
                if hi - lo >= .06 and min(abs(hi - left), abs(lo - right)) < .045:
                    pieces.append(span_box(unproject(lo, offset, u), unproject(hi, offset, u), depth))
    return union_all(pieces)


def washroom_partitions(lines, number):
    if number not in (2, 3):
        return union_all([])
    # The west washrooms are drawn as thin cubicle panels instead of masonry.
    stalls = box(-1.65, 7.2, 1.28, 13.18)
    if number == 2:
        # 建筑15 PM-成品隔断9380–9584: independent female/male shower
        # and toilet cubicles behind the changing rooms, including 45° runs.
        stalls = stalls.union(box(49, 17.2, 57.7, 24.8))
    stroke = [edge for layer in sorted(WALL_LAYERS) for edge in lines[layer]]
    runs = axis_runs([edge for edge in stroke if stalls.covers(LineString(edge))], .16)
    pieces = []
    for direction, off, a, b, thickness in paired_faces(runs, .020, .063, .72, 5.0):
        u = DIRECTIONS[direction]
        pieces.append(span_box(unproject(a, off, u), unproject(b, off, u), thickness))
    return union_all(pieces, grid_size=.002)


def determine_doors(records, lines, wall, columns, floor):
    curtain = lines['CURTWALL'] + lines['A-CURTWALL']
    outlines = [edge for layer in sorted(WALL_LAYERS) for edge in lines[layer]] + curtain
    for polygon in polies(columns):
        edge = list(polygon.exterior.coords)
        outlines.extend(zip(edge, edge[1:]))
    support = union_all([wall, columns, *[span_box(a, b, .041) for a, b in curtain]]).buffer(.009)
    doors, consumed = detect_doors(records, outlines, support)

    reviewed = reviewed_doors(floor)
    measured = [LineString([d['a'], d['b']]) for d in reviewed]
    doors = [d for d in doors if not any(overlap(m, LineString([d['a'], d['b']])) for m in measured)]
    doors.extend(reviewed)
    axes = [LineString([d['a'], d['b']]) for d in doors]
    used_segments = {s for i in consumed if records[i][0] == 'WINDOW' for s in records[i][1]}
    for leaf in swings(records):
        if leaf.layer != 'WINDOW':
            continue
        for axis in axes:
            if axis.distance(Point(leaf.hinge)) > .10 or min(axis.distance(Point(p)) for p in leaf.ends) > .10:
                continue
            end = max(leaf.ends, key=lambda p: axis.distance(Point(p)))
            wing = LineString([leaf.hinge, end]).buffer(.067, cap_style=3)
            for index in range(leaf.record - 5, leaf.record + 7):
                layer, segments, _ = records.get(index, ('', (), ()))
                if layer == 'WINDOW':
                    used_segments.update((a, b) for a, b in segments if wing.covers(LineString([a, b])))
            break

    curtain_edges = [LineString(edge) for edge in curtain]
    # 建筑14：各诊室后侧 M1023，复用此前已从原弧线识别的门位及开启方向。
    staff_doors = {room['doorPath']: room['name'] for room in CLINIC_DUTY_ROOMS['1']} if floor == 1 else {}
    for door in doors:
        axis = LineString([door['a'], door['b']])
        if all(any(edge.distance(Point(p)) < .085 for edge in curtain_edges) for p in (door['a'], door['b'])):
            door['glazed'] = True
        x, z = axis.centroid.coords[0]
        for cx, cz, evidence in THRESHOLD_APPROACHES.get(floor, []):
            if math.dist((x, z), (cx, cz)) < .02:
                door['thresholdDepth'] = 1.60
                door['evidence'] = [*door.get('evidence', []), f'建筑{floor + 13}', evidence]
        if floor == 1 and abs(x - 6) < .08:
            if 33.6 < z < 35.1:
                door.update(room='急诊创伤科', height=2.30)
            if 37.6 < z < 39.1:
                door.update(room='急诊综合科', height=2.30)
        if floor == 1 and abs(z - 32.7) < .04 and 3.8 < x < 4.5:
            door.update(height=2.30, glazed=True)
        evidence = door.get('evidence', [])
        if evidence[:2] == ['DOOR', 'leaf+jambs'] and evidence[2] in staff_doors:
            door.update(room=staff_doors[evidence[2]], height=2.30, glazed=True)
        if floor == 3 and evidence[:2] == ['WINDOW', 'leaf+jambs'] and evidence[2] in (44337, 44391):
            # 圈注31889双引线正落在两组M1023入口；M5厕位门和侧墙保留。
            door.update(glazed=True, privacy=True, height=2.30,
                        evidence=[*evidence, '建筑16：31889–32004玻璃隔墙详内装设计'])
    return doors, used_segments


def reviewed_windows(number):
    if number == 1:
        x, z, X, Z = CASHIER_WINDOW
        px, pz, pX, pZ = PHARMACY_WINDOW
        return [{'a': metres((x, z)), 'b': metres((X, Z)), 'depth': 5.04 * METRES_PER_POINT,
                 'type': 'cashier', 'code': 'C2815', 'height': 1.50, 'outside': False},
                {'a': metres((px, pz)), 'b': metres((pX, pZ)), 'depth': 5.16 * METRES_PER_POINT,
                 'type': 'pharmacy', 'outside': False,
                 'worktops': [[*points([metres((a, b))])[0], *points([metres((c, d))])[0]]
                              for a, b, c, d in PHARMACY_DESKS],
                 'evidence': ['建筑14', '急诊摆药东墙：发药窗口，详装修设计；标注2200',
                              'A-WINDOW矢量1936–1941；PDF窗轴x=851.82，y=709.04–771.32',
                              'FF-活动家具18004/18019：窗内两个原图桌面；高度及半幅玻璃为装修预览']},
                {'a': WAITING_WINDOW[0], 'b': WAITING_WINDOW[1], 'depth': .24,
                 'type': 'window', 'outside': True, 'evidence': ['建筑14候诊区外墙',
                 '用户要求的室内预览优化；沿原墙轴线开窗，不改变房间轮廓']},
                *[{'a': (a, 43.799), 'b': (b, 43.799), 'depth': .24, 'type': 'glass',
                   'outside': True, 'low': .065, 'high': 2.60,
                   'evidence': ['建筑14 M2421', '入口优化：固定侧玻璃，中央双扇保持2400净宽']}
                  for a, b in ((15.155, 15.955), (18.359, 19.159))]]
    if number == 2:
        # The east changing-room facade has the same diagonal run of windows
        # on all three drawings. The inner partition masks part of its symbol.
        screen = PEDIATRIC_DUTY_SCREEN
        # 儿科沿原图两段框轴；装修预览采用创伤科值班隔间的到顶玻璃做法。
        return [{'a': (56.5868, 19.0119), 'b': (59.8042, 15.7946), 'depth': .24,
                 'frameDepth': .078, 'cutoutDepth': .252,
                 'type': 'window', 'outside': True,
                 'evidence': ['建筑15', 'WINDOW2320–2325四线框；斜外窗240mm完整总成']},
                *[{'a': a, 'b': b, 'depth': .102, 'type': 'glass', 'outside': False,
                   'evidence': ['建筑15', '儿科圈注：玻璃隔断 1800 高，耐火极限不低于 0.75 h',
                                'A-CURTWALL 17437–17442']}
                  for a, b in (screen[:2], screen[2:])]]
    if number == 3:
        # The south fixed light is continuous with the MLC1 balcony jamb.
        return [dict(a=(53.949, 19.200), b=(55.533, 19.200), depth=.097, frameDepth=.0296,
                     outside=False, evidence=['建筑16', 'MLC1 阳台门联固定玻璃', 'WINDOW4763–4768'],
                     **BALCONY_LIGHT)]
    return []


def make_windows(lines, wall, columns, doors, slab, lightwell):
    pieces, result = [], []
    for layers, kind in [(['WINDOW', 'A-WINDOW', 'WIN', '_WIN'], 'window'),
                         (['CURTWALL', 'A-CURTWALL'], 'glass')]:
        stroke = [edge for layer in layers for edge in lines[layer]]
        minimum = .16 if kind == 'glass' else .36
        runs = axis_runs(stroke, .075)
        candidates = list(paired_faces(runs, .015, .23, minimum, 2.25))
        # WINDOW draws four parallel faces at a typical 240 mm facade:
        # two outer masonry/jamb faces and the inner ~80 mm frame faces.
        # Keep the existing symbol/door classification, then recover the
        # complete measured assembly for sills and heads. Otherwise
        # picking the first 80 mm pair shifts the axis by 80 mm and leaves
        # the courtyard sill disconnected from the slab on every storey.
        # Some east bays have a measured 199mm envelope. Recover that full
        # assembly too, instead of accepting an off-centre 72mm frame pair.
        # The 1F 500mm north bay is still a full 237mm wall assembly;
        # a frame-pair aspect ratio must not discard its outer faces.
        envelopes = sorted(paired_faces(runs, .14, .27, minimum, 1.25), key=lambda v: v[4], reverse=True)
        end_tolerance = .03
        if kind == 'glass':
            # 建筑14 CURTWALL3502–3505 / 1913, 建筑15 CURTWALL4358–4361 /
            # 4493–4496 and 建筑16 CURTWALL4809–4823: the outer strokes
            # meet the columns. The two frame strokes straddle the midplane;
            # allow short staggered ends where the jambs or returns differ.
            end_tolerance = .15
            framed = []
            for direction, centre, start, end, depth in envelopes:
                inner = [off for off, a, b in runs[direction]
                         if abs(a - start) < end_tolerance and abs(b - end) < end_tolerance
                         and .024 < abs(off - centre) < min(.060, depth / 2 - .008)]
                if len(inner) == 2 and abs(sum(inner) / 2 - centre) < .009:
                    framed.append((direction, centre, start, end, depth))
            envelopes = framed
        candidates.sort(key=lambda v: v[3] - v[2], reverse=True)
        for k, off, a, b, thick in candidates:
            u = DIRECTIONS[k]
            p, q = unproject(a, off, u), unproject(b, off, u)
            guide = LineString([p, q])
            if not slab.buffer(.23).covers(guide):
                continue
            # Ignore hinge/sash strokes perpendicular to an already selected opening.
            if any(k == k0 and abs(off - o) <= .255 and min(q1, b) - max(p1, a) >= .8 * (b - a)
                   for k0, o, p1, q1 in pieces):
                continue
            hit = guide.intersection(wall.union(columns).buffer(.028)).length
            if hit > (b - a) * .37:
                continue
            # True cutouts are attached to the wall at either jamb. Internal
            # curtain walls can terminate at the adjoining door frame instead.
            near_wall = min(wall.distance(Point(p)), wall.distance(Point(q)),
                            columns.distance(Point(p)), columns.distance(Point(q))) < .40
            if not near_wall and kind != 'glass':
                continue
            clipped = guide.difference(doors.union(columns))
            segments = [clipped] if clipped.geom_type == 'LineString' else getattr(clipped, 'geoms', [])
            for seg in segments:
                if seg.geom_type != 'LineString' or seg.length < minimum:
                    continue
                start, end = seg.coords[0], seg.coords[-1]
                mid = seg.centroid
                outside = min(slab.boundary.distance(mid), lightwell.boundary.distance(mid)) < .47
                window = {'a': start, 'b': end, 'depth': round(thick, 3),
                          'type': kind if kind == 'glass' or outside else 'vision', 'outside': outside}
                envelope = next((assembly for assembly in envelopes
                                 if outside and assembly[0] == k and abs(assembly[1] - off) < .125
                                 and abs(assembly[2] - a) < end_tolerance
                                 and abs(assembly[3] - b) < end_tolerance), None)
                if envelope:
                    _, centre, _, _, depth = envelope
                    frame = min((t for direction, o, c, d, t in candidates
                                 if direction == k and abs(o - centre) < .009
                                  and abs(c - a) < end_tolerance and abs(d - b) < end_tolerance), default=thick)
                    window.update(a=unproject(dot(start, u), centre, u),
                                  b=unproject(dot(end, u), centre, u), depth=round(depth, 3),
                                  frameDepth=round(frame, 3))
                result.append(window)
            pieces.append((k, off, a, b))
    return result


def complete_interior_window_frames(floor, lines):
    """Recover four-line interior frames after global cell/precision passes.

    A 34/66 mm inner pair is glazing-frame geometry, not the complete screen
    or wall opening. Correct only measured opening strips here, so changing
    their width never reorders and resimplifies unrelated CAD rooms/walls.
    """
    runs = {}
    for kind, layers in [('glass', ['CURTWALL', 'A-CURTWALL']),
                         ('vision', ['WINDOW', 'A-WINDOW', 'WIN', '_WIN'])]:
        # The global extractor uses a 6 mm grouping grid. Here retain the
        # measured faces: the 102 mm screen must align with its door jamb.
        grouped = defaultdict(list)
        for a, b in [edge for layer in layers for edge in lines[layer]]:
            if math.dist(a, b) < .08:
                continue
            for direction, u in enumerate(DIRECTIONS):
                p, q = dot(a, normal(u)), dot(b, normal(u))
                if abs(p - q) < .001:
                    grouped[direction, round((p + q) / 2, 6)].append(tuple(sorted((dot(a, u), dot(b, u)))))
                    break
        runs[kind] = defaultdict(list)
        for (direction, offset), intervals in grouped.items():
            runs[kind][direction].extend((offset, a, b) for a, b in merge_intervals(intervals, .075))
    cutouts, extra = [], []
    for window in floor['windows']:
        if window['outside'] or window['type'] not in runs:
            continue
        a, b = window['a'], window['b']
        u = max(DIRECTIONS, key=lambda u: abs(dot((b[0] - a[0], b[1] - a[1]), u)))
        direction = DIRECTIONS.index(u)
        start, end = sorted((dot(a, u), dot(b, u)))
        offset = dot(a, normal(u))
        offsets = sorted(o for o, c, d in runs[window['type']][direction]
                         if abs(c - start) < .03 and abs(d - end) < .03 and abs(o - offset) < .22)
        offsets = list(dict.fromkeys(offsets))
        if len(offsets) != 4 or not .06 < offsets[-1] - offsets[0] < .27:
            continue
        centre, depth = (offsets[0] + offsets[-1]) / 2, offsets[-1] - offsets[0]
        frame_depth = offsets[2] - offsets[1]
        if window.get('frameDepth') is not None:
            continue  # explicitly reviewed final screens already use exact source faces
        old_body = span_box(a, b, window['depth'])
        window.update(a=[round(v, 4) for v in unproject(dot(a, u), centre, u)],
                      b=[round(v, 4) for v in unproject(dot(b, u), centre, u)],
                      depth=round(depth, 4), frameDepth=round(frame_depth, 4))
        body = span_box(window['a'], window['b'], window['depth'])
        cutouts.append(body.buffer(.004, join_style=2))
        extra.append(body.difference(old_body))
    if cutouts:
        def recut(items, cutout):
            result = []
            for item in items:
                polygon = Polygon(item[0], item[1:])
                if polygon.intersection(cutout).area < 1e-12:
                    result.append(item)
                    continue
                # Keep new intersections precise. Rounding an intersection
                # on a slightly sloped cross-wall to 1 mm bends the complete
                # wall edge far beyond this opening.
                result.extend([[list(p) for p in list(ring.coords)[:-1]]
                               for ring in [part.exterior, *part.interiors]]
                              for part in polies(polygon.difference(cutout)))
            return result
        floor['walls'] = recut(floor['walls'], union_all(cutouts))
        floor['rooms'] = recut(floor['rooms'], union_all(extra))
    return floor


def courtyard_glazing_end_finish(floor, page):
    """Remove the obsolete full-height overlay beside the compact west window.

    Keep the source strip in reference.walls. Its unhatched outline adjoins an
    A-HANDRAIL run; the original COLUMN and WINDOW share the corridor face.
    Apply this local correction after cell/precision passes, so changing that
    assembly never resimplifies unrelated walls, rooms or structural slabs.
    """
    drawings = page.get_drawings()
    source, handrail = (drawings[i] for i in COURTYARD_GLAZING_ENDS[floor['id']])
    assert source['layer'] == 'WALL-增加' and not source.get('fill')
    assert handrail['layer'] == 'A-HANDRAIL'
    assert len(source['items']) == 1 and source['items'][0][0] == 'qu'
    quad = source['items'][0][1]
    strip = Polygon([metres(p) for p in [quad.ul, quad.ur, quad.lr, quad.ll]])
    x, z, X, Z = strip.bounds
    assert abs(X - x - .1016) < .001 and abs(Z - z - 1.0371) < .001
    column, = [Polygon(p[0], p[1:]) for p in floor['columns']
               if Polygon(p[0], p[1:]).distance(strip) < .003
               and abs(Polygon(p[0], p[1:]).bounds[0] - X) < .003]
    cx, cz, cX, cZ = column.bounds
    assert abs(cz - 22.602) < .003 and abs(cZ - 23.0) < .003
    window, = [w for w in floor['windows'] if w['outside']
               and math.dist(w['a'], (8.73, cZ)) < .003
               and math.dist(w['b'], (8.73, 29.39)) < .02]
    assert abs(window['a'][0] - window['depth'] / 2 - cx) < .003
    cutout = box(x - .002, cz - .010, cx + .002, Z + .002)
    result = []
    for item in floor['walls']:
        polygon = Polygon(item[0], item[1:])
        if polygon.intersection(cutout).area < 1e-12:
            result.append(item)
        else:
            result.extend([[list(p) for p in list(ring.coords)[:-1]]
                           for ring in [part.exterior, *part.interiors]]
                          for part in polies(polygon.difference(cutout)))
    floor['walls'] = result
    return floor


def sampling_frontage(floor):
    # Preserve the original vectors in reference.glass and the structural
    # casing between bays 01 and 02. Replace the two extracted frame rows by
    # one service line after the global wall and room simplifications.
    floor['windows'] = [w for w in floor['windows'] if w.get('evidence', [])[1:2] != ['采样窗原图线迹']]
    floor['windows'] += [dict(w, a=list(w['a']), b=list(w['b'])) for w in SAMPLING_WINDOWS]
    west = SAMPLING_WINDOWS[0]['a'][0] + SAMPLING_WINDOWS[0]['depth'] / 2 + .04
    room = next(p for p in floor['rooms'] if Polygon(p[0], p[1:]).covers(Point(22.56, 1.461)))
    old = Polygon(room[0], room[1:])
    x, z, _, Z = old.bounds
    extension = box(west, z, x + .001, Z).difference(box(*SAMPLING_COLUMN_CASE).buffer(.04, join_style=2))
    combined = old.union(extension)
    covered = combined.buffer(.003)
    floor['rooms'] = [encode(combined)[0] if p is room else p for p in floor['rooms']
                      if p is room or not covered.covers(Polygon(p[0], p[1:]))]


def review_glazing(candidates, number, doors, columns):
    """Require a plan note/window symbol; all other spans become masonry."""
    windows, masonry, discarded = [], [], []
    for window in candidates:
        axis = LineString([window['a'], window['b']])
        # WINDOW includes the sampling column's closed casing rectangle.
        # Keep the column and its measured finish solid, without false panes
        # or metal window frames on either face. The window candidates beside
        # it establish the original clearance for the final service fit-out.
        if number == 2 and box(*SAMPLING_COLUMN_CASE).buffer(.003).covers(axis):
            continue
        # WINDOW also carries the open leaf parallel to the threshold, 128 mm
        # behind the CT/DR/DSA jambs. It is neither a pane nor another wall.
        if any(axis.buffer(.16, cap_style=2).covers(LineString([d['a'], d['b']]))
               and abs(axis.length - math.dist(d['a'], d['b'])) < .05 for d in doors):
            continue
        if window['type'] == 'window' and window['outside']:
            window['evidence'] = [f'建筑{number + 13}', '外窗符号']
            windows.append(window)
            continue
        specifications = GLASS_SPANS.get(number, []) if window['type'] == 'glass' else VISION_SPANS.get(number, [])
        match = next((note for a, b, note in specifications
                      if (box(*a, *b).buffer(.09) if a[0] != b[0] and a[1] != b[1]
                          else LineString([a, b]).buffer(.12)).covers(axis)), None)
        if match:
            window['evidence'] = [f'建筑{number + 13}', match]
            if number == 2 and window['type'] == 'glass':
                window['low'] = .90
            windows.append(window)
        else:
            # Interior curtain-layer runs need a construction note. Exterior
            # four-line frames are reviewed independently and recovered late;
            # the interior-note rule must not be their final classification.
            depth = window['depth'] if window.get('frameDepth') else .24
            depth = depth if window['outside'] else .18
            masonry.append(span_box(window['a'], window['b'], depth))
            discarded.append(dict(a=window['a'], b=window['b'], depth=depth))
    if number == 2:
        masonry.append(box(*SAMPLING_COLUMN_CASE))
    cutouts = union_all([span_box(d['a'], d['b'], d['depth'] + .035) for d in doors])
    return windows, union_all(masonry).difference(cutouts.union(columns)), discarded


def courtyard_fire_windows(windows, lines, number):
    """建筑14–16 FC甲1–5 and 建筑16 FC乙1: drawn on WALL-增加.

    Require four complete, parallel source strokes at each reviewed bay.
    Read their actual offsets and jambs, including the 1F west 9 mm shift and
    each floor's different east short window. Layer names alone do not make
    these assemblies masonry. The north FC甲3 is 250 mm behind its outer
    window; the other five are about 170 mm behind theirs.
    """
    bays = [((9.45, 16.8), 'FC甲3'), ((8.73, 20.75), 'FC甲2'),
             ((12.296, 18.337), 'FC甲4'), ((15.009, 21.051), 'FC甲5'),
             ((16.521, 24.0), 'FC甲3'), ((16.521, 27.89), 'FC甲1')]
    if number == 3:
        # 建筑16 46379–46384 / 46391–46396，圈注33927–34121。
        # 北侧两组FC乙1比天井窗内退更深，最内框面距外窗轴379mm。
        bays += [((36.599, -1.2), 'FC乙1'), ((40.197, -1.2), 'FC乙1')]
    for at, code in bays:
        window, = [w for w in windows if math.dist(LineString([w['a'], w['b']]).centroid.coords[0], at) < .25]
        axis = LineString([window['a'], window['b']])
        direction = (window['b'][0] - window['a'][0], window['b'][1] - window['a'][1])
        u = max(DIRECTIONS, key=lambda u: abs(dot(direction, u)))
        start, end = sorted((dot(window['a'], u), dot(window['b'], u)))
        outside = dot(window['a'], normal(u))
        strokes = []
        for a, b in lines['WALL-增加']:
            c, d = sorted((dot(a, u), dot(b, u)))
            p, q = dot(a, normal(u)), dot(b, normal(u))
            offset = (p + q) / 2
            if (abs(p - q) < .008 and .10 < abs(offset - outside) < (.40 if code == 'FC乙1' else .32)
                    and abs(start - c) < .02 and abs(end - d) < .02
                    and abs(math.dist(a, b) - axis.length) < .02):
                strokes.append((offset, c, d))
        strokes.sort()
        assert len(strokes) == 4, (number, code, at, 'Expected four drawn inner fire-window faces', strokes)
        centre = (strokes[0][0] + strokes[-1][0]) / 2
        depth = strokes[-1][0] - strokes[0][0]
        frame_depth = strokes[2][0] - strokes[1][0]
        assert .09 < depth < .11 and .025 < frame_depth < .045, (number, code, strokes)
        c, d = max(s[1] for s in strokes), min(s[2] for s in strokes)
        window['innerFireWindow'] = {
            'a': points([unproject(c, centre, u)])[0], 'b': points([unproject(d, centre, u)])[0],
            'depth': round(depth, 3), 'frameDepth': round(frame_depth, 3),
            'evidence': [f'建筑{number + 13}', code, f'内侧增加{code[2]}级防火窗；钢附框固定，详装修',
                         'WALL-增加四条连续窗总成线；不是实体墙'],
        }


def courtyard_open_leaf_cutout(lines, number):
    """建筑15 WALL-增加 16856/16857: rest-room open leaf beside FC甲1.

    Its 51 mm faces were paired with the fire-window frame as 156 mm masonry.
    Keep the separately detected moving door (arc 16855), clearing only the
    source leaf's false backing and the small bridge back to the inner window.
    """
    if number != 2:
        return union_all([])
    leaves = [(a, b) for a, b in lines['WALL-增加']
              if abs(a[0] - b[0]) < .003 and 16.84 < a[0] < 16.90
              and abs(min(a[1], b[1]) - 26.598) < .003
              and abs(max(a[1], b[1]) - 27.576) < .003]
    assert len(leaves) == 2 and abs(leaves[0][0][0] - leaves[1][0][0]) < .055
    end = max(p[0] for leaf in leaves for p in leaf)
    start, stop = min(p[1] for leaf in leaves for p in leaf), max(p[1] for leaf in leaves for p in leaf)
    return box(16.637, start - .004, end + .004, stop + .004)


def close_assembly_joints(wall, columns, glass, partitions, windows, passages, doors):
    """Seal short CAD assembly joints without filling real openings.

    建筑14: the separate column fills at the ECG / dental boundary and C2''
    talk-room window returns stop 98–180 mm short of adjoining faces. Review
    all three sheets using the final wall/column/window assembly, rather than
    closing masonry alone. Long parallel wall cavities are intentionally kept.
    """
    window_bodies = union_all([span_box(w['a'], w['b'], max(w['depth'], .09)) for w in windows])
    assembly = union_all([wall, columns, glass, partitions, window_bodies])
    seams = assembly.buffer(.16, join_style=2).buffer(-.16, join_style=2).difference(assembly)
    short_joints = []
    for piece in polies(seams):
        x, z, X, Z = piece.bounds
        if max(X - x, Z - z) < 1.0 and piece.area < .17:
            short_joints.append(piece)
    # A wider, correctly measured sill can connect a 98–180 mm column joint
    # to a long parallel cavity in the seam geometry. Recover that local joint
    # independently; the long cavity itself must still remain unfilled.
    # A short, narrow void directly beside a measured exterior window is an
    # interrupted sill return, not the long parallel wall cavity above. The
    # CAD window body is intentionally the full 240 mm wall assembly, so keep
    # the masonry return joined to that body while preserving actual openings.
    window_returns = []
    for window in windows:
        axis = LineString([window['a'], window['b']])
        # Masonry is snapped to a 2 mm grid below; allow that same tolerance
        # at the window ends instead of rejecting a 0.1 mm endpoint sliver.
        near_window = axis.buffer(.22, cap_style=2).buffer(.002)
        for piece in polies(seams):
            x, z, X, Z = piece.bounds
            size = max(X - x, Z - z)
            if size < 1.0 or size >= 1.5 or piece.area >= .17:
                continue
            if near_window.covers(piece):
                window_returns.append(piece)

    members = list(polies(columns))
    for i, first in enumerate(members):
        x, z, X, Z = first.bounds
        for second in members[i + 1:]:
            a, b, A, B = second.bounds
            if min(X, A) - max(x, a) > .10 and .006 < max(z, b) - min(Z, B) < .20:
                short_joints.append(seams.intersection(box(max(x, a), min(Z, B), min(X, A), max(z, b))))
            if min(Z, B) - max(z, b) > .10 and .006 < max(x, a) - min(X, A) < .20:
                short_joints.append(seams.intersection(box(min(X, A), max(z, b), max(x, a), min(Z, B))))
    door_bodies = union_all([span_box(d['a'], d['b'], d['depth'] + .035) for d in doors])
    return union_all([wall, *short_joints, *window_returns]).difference(union_all([
        columns, glass, partitions, window_bodies, passages, door_bodies,
    ]))


def load_lifts(lines, page):
    labels = room_text(page)
    axes = {'JZ1': 'west', 'JZ2': 'west', 'DT1': 'east', 'DT2': 'east',
            'DT3': 'west', 'DT4': 'west', 'DT5': 'west'}
    cabins = []
    boxes = Counter()
    for a, b in lines['EVTR']:
        w, d = abs(a[0] - b[0]), abs(a[1] - b[1])
        if min(w, d) > 1.2 and max(w, d) < 2.65:
            boxes[(min(a[0], b[0]), min(a[1], b[1]), max(a[0], b[0]), max(a[1], b[1]))] += 1
    for name, anchor in labels:
        if name not in axes:
            continue
        x, z, X, Z = min((bbox for bbox, count in boxes.items() if count > 1), key=lambda b: math.dist(anchor, ((b[0] + b[2]) / 2, (b[1] + b[3]) / 2)))
        h, v = (x + X) / 2, (z + Z) / 2
        side = axes[name]
        axis = {'south': (0, 1), 'north': (0, -1), 'east': (1, 0), 'west': (-1, 0)}[side]
        width = 1.30 if name in ('DT3', 'DT4') else 1.40
        depth = (Z - z) if axis[1] else (X - x)
        approach = .24 if name.startswith('JZ') else .26
        front = h + axis[0] * (depth / 2 + approach), v + axis[1] * (depth / 2 + approach)
        cabins.append({'id': name, 'bounds': [round(n, 3) for n in (x, z, X, Z)],
                       'front': points([front])[0], 'normal': axis, 'width': width})
    return sorted(cabins, key=lambda x: x['id'])


def room_text(page):
    labels = []
    for block in page.get_text('dict')['blocks']:
        for line in block.get('lines', []):
            for sp in line['spans']:
                x, z, X, Z = sp['bbox']
                text = sp['text'].strip()
                if 7 < sp['size'] < 22 and text and inside_sheet(fitz.Rect(x, z, X, Z)):
                    labels.append((text, metres(((x + X) / 2, (z + Z) / 2))))
    return labels


def washbasins(page, number, shell, solids):
    """Recognize the round basin symbol by its drain and two tap holes.

    A small concentric drain pair alone is insufficient (chairs and equipment
    also contain circles). Both tap holes must be present and paired behind it.
    """
    circles = []
    for index, path in enumerate(page.get_drawings()):
        rect = path['rect']
        diameter = rect.width * METRES_PER_POINT
        if (len(path['items']) == 4 and all(op[0] == 'c' for op in path['items'])
                and abs(rect.width - rect.height) < .06 and .018 < diameter < .09 and inside_sheet(rect)):
            circles.append((index, metres(rect.tl + (rect.br - rect.tl) / 2), diameter))
    result = []
    for index, at, diameter in circles:
        if not .05 < diameter < .077 or not shell.covers(Point(at)):
            continue
        inner = any(i != index and math.dist(at, p) < .0036 and .65 < d / diameter < .80 for i, p, d in circles)
        taps = [p for _, p, d in circles if .021 < d < .039 and .06 < math.dist(at, p) < .20]
        taps = sorted(set((round(p[0], 3), round(p[1], 3)) for p in taps))
        if not inner or len(taps) != 2 or math.dist(*taps) < .12:
            continue
        if any(math.dist(at, b['symbol']) < .02 for b in result):
            continue
        rear = tuple((taps[0][i] + taps[1][i]) / 2 - at[i] for i in (0, 1))
        length = math.hypot(*rear)
        front = tuple(-v / length for v in rear)
        yaw = math.atan2(front[0], front[1])
        aligned = round(yaw / (math.pi / 4)) * math.pi / 4
        if abs(yaw - aligned) < .05:
            yaw = aligned
            front = math.sin(yaw), math.cos(yaw)
        # The CAD mark is the drain, close to the rear edge. Offset the basin
        # body into the room, then check its whole footprint against masonry.
        pose = None
        for offset in (.10, .14, .18, .22, .26, .30, .34, .38):
            x, z = [at[i] + front[i] * offset for i in (0, 1)]
            footprint = affinity.rotate(box(-.28, -.225, .28, .225), -math.degrees(yaw), origin=(0, 0))
            footprint = affinity.translate(footprint, xoff=x, yoff=z)
            if shell.covers(footprint) and footprint.intersection(solids).area < .0002:
                pose = [round(x, 3), round(z, 3)]
                break
        if pose is None:
            raise ValueError(f'建筑{number + 13}: basin at {at} needs a wall clearance review')
        result.append({'at': pose, 'yaw': round(yaw, 5), 'symbol': points([at])[0],
                       'evidence': [f'建筑{number + 13}', '圆形洗手盆：同心排水孔与成对龙头孔', index]})
    return result


def exterior_access(page, number):
    """建筑14药房北平台；尺寸和踏面线直接取原始矢量路径。"""
    if number != 1:
        return []
    drawings = page.get_drawings()
    edges = []
    for index in range(1929, 1934):
        path = drawings[index]
        assert path['layer'] == '0'
        op, a, b = max(path['items'], key=lambda item: math.dist(item[1], item[2]))
        assert op == 'l'
        edges.append(sorted([metres(a), metres(b)]))
    left, right = edges[0][0][0], edges[0][1][0]
    levels = [edge[0][1] for edge in edges]
    side = drawings[1934]
    assert side['layer'] == '0'
    east = metres(side['items'][0][1])[0]
    bypass = metres(side['items'][3][1])[0]
    south = metres(drawings[1946]['items'][0][1])[1]
    terrace = union_all([box(left, levels[-1], east, south), box(bypass, 0, east, levels[-1])])
    top, ground = .020, -.750  # 原图平台 +.020、室外 -.750；四等分踢面。
    steps = [{'polygon': encode(box(left, low, right, high))[0],
              'y': round(ground + (i + 1) * (top - ground) / 4, 4)}
             for i, (low, high) in enumerate(zip(levels, levels[1:]))]
    # 原图未限定场地边界：只补北侧2m可回转落地，明确为场景预览。
    landing = box(left, levels[0] - 2, right, levels[0])
    return [{
        'id': 'pharmacy-north', 'name': '急诊药房北门平台',
        'platform': encode(terrace), 'y': top, 'steps': steps,
        'landing': {'polygon': encode(landing)[0], 'y': ground, 'preview': True},
        'groundCut': encode(box(left, levels[0] - 2, right, levels[-1]))[0][0],
        'reference': [points(edge) for edge in edges],
        'evidence': ['建筑14', '0:1929–1934、1973；WALL1946；COLUMN1257',
                     '平台 +.020，室外 -.750；四级台阶，踢面192.5mm'],
    }]


def exterior_canopies(page, number):
    if number != 1:
        return []
    drawings = page.get_drawings()
    columns = []
    for index in (1345, 1347):
        path = drawings[index]
        assert path['layer'] == 'COLUMN' and path['items'][0][0] == 'qu'
        q = path['items'][0][1]
        columns.append([points(map(metres, [q.ul, q.ur, q.lr, q.ll]))])
    edge = drawings[1010]
    assert edge['layer'] == '0'
    a, b = map(metres, edge['items'][0][1:])
    # 图示柱位与右侧入口外缘约束平面；未提供雨篷立面/构造详图。
    left = min(p[0] for p in columns[0][0]) - .18
    canopy = encode(box(left, 29.675, a[0], max(a[1], b[1])))[0]
    return [{
        'id': 'inpatient-entry', 'name': '住院部入口门廊',
        'polygon': canopy, 'deck': canopy, 'columns': columns,
        'underside': 6.73, 'top': 7.03, 'ceiling': 6.70,
        'reference': [points([a, b]), *[[p, ring[(i + 1) % len(ring)]]
                      for column in columns for ring in column for i, p in enumerate(ring)]],
        'evidence': ['建筑14', 'COLUMN1345/1347；0:1010入口右外缘', '建筑15：室内门厅上空'],
        'preview': '原门廊柱位；按用户实景约1.5层恢复6.70m天花，雨篷厚度、标高和灯具为外观预览',
    }]


def build_floor(page, number):
    shell = Polygon(list(map(metres, OUTLINE[number])))
    # 建筑14 LT2's north-east bay extends past the coarse main facade outline.
    # Include the measured stair enclosure before pairing/clipping CAD walls,
    # otherwise WALL1554/1555 are cut off east of x=15.55 despite being drawn.
    shell = shell.union(union_all([Polygon(s['enclosures'][number - 1]) for s in STAIRWELLS])
                        .buffer(.12, join_style=2))
    lines, door_records, fills = read_paths(page, shell, number)
    lightwell = Polygon(list(map(metres, COURTYARD)))
    atrium = Polygon(list(map(metres, ATRIUM)))
    wall, columns, faces = make_walls(lines, fills, shell)
    wall = wall.difference(lightwell.buffer(-.075))
    doors, used_leaves = determine_doors(door_records, lines, wall, columns, number)
    open_passages = OPEN_PASSAGES.get(number, [])
    merged_openings = [span_box(p['a'], p['b'], p['depth'])
                       for p in open_passages if p.get('connectRooms')]
    if merged_openings:
        approved_opening = union_all(merged_openings)
        doors = [d for d in doors if not approved_opening.covers(LineString([d['a'], d['b']]))]
        columns = columns.difference(approved_opening)
    wall = retain_wall_returns(wall, columns, doors + open_passages, faces, lines)
    wall = union_all([wall, jamb_returns(lines, doors), *[box(*r) for r in WALL_RETURNS.get(number, [])]])
    lifts = load_lifts(lines, page)
    door_patches = [span_box(d['a'], d['b'], max(d['depth'] + .025, d.get('thresholdDepth', 0)))
                    for d in doors + open_passages]
    lift_patches = []
    for lift in lifts:
        x, z, X, Z = lift['bounds']
        p, n = lift['front'], lift['normal']
        offset = lift['width'] / 2
        t = normal(n)
        a, b = [(p[0] + s * t[0] * offset, p[1] + s * t[1] * offset) for s in (-1, 1)]
        lift_patches.append(span_box(a, b, .67))
    reviewed = reviewed_windows(number)
    service_windows = [w for w in reviewed if w['type'] == 'pharmacy']
    openings_override = [w for w in reviewed if w['type'] != 'pharmacy']
    reviewed_cutouts = [span_box(w['a'], w['b'], w.get('cutoutDepth', w['depth'] + .065)) for w in openings_override]
    passages = union_all(door_patches + lift_patches + reviewed_cutouts)
    wall = wall.difference(passages.union(columns)).simplify(.005, preserve_topology=True)
    glass_region = wall.intersection(union_all([box(*bounds) for bounds in GLASS_BANDS.get(number, [])]))
    wall = wall.difference(glass_region)
    partitions = washroom_partitions(lines, number).difference(wall.union(passages))
    glazing = dict(lines)
    glazing['WINDOW'] = [s for s in lines['WINDOW'] if s not in used_leaves]
    for layer in GLAZING_LAYERS:
        glazing.setdefault(layer, [])
    windows, opaque, discarded_glazing = review_glazing(make_windows(glazing, wall.union(glass_region), columns, passages, shell, lightwell),
                                     number, doors, columns)
    windows += openings_override
    courtyard_fire_windows(windows, lines, number)
    # WINDOW carries FHM1523 leaves 128 mm behind the threshold. Their opaque
    # conversion used to rebuild a wall behind the CT/DR sliding door. Recut
    # every passage AFTER glazing classification, including lift thresholds.
    shielded_cutouts = [span_box(d['a'], d['b'], max(.56, d['depth'] + .30))
                       for d in doors if d['type'] == 'slide']
    final_passages = union_all([passages, *shielded_cutouts])
    wall = wall.union(opaque).difference(union_all([*reviewed_cutouts, final_passages]))
    wall = close_assembly_joints(wall, columns, glass_region, partitions, windows, final_passages, doors)
    # LT1/LT2 centre lines belong to the stair guard, not a storey-high wall.
    # Retain all surrounding CAD walls, columns and the DT5 lift jambs.
    stair_guards = union_all([box(*s['separator']) for s in STAIRWELLS if 'separator' in s])
    wall = wall.difference(stair_guards)
    # Drop the precision model after snapping: other CAD assemblies retain
    # their measured precision and must not inherit this wall-only grid.
    wall = from_wkb(set_precision(wall, .002).wkb).simplify(.002, preserve_topology=True)
    # Simplifying separate touching rings can create a self-intersection at a
    # snapped column corner. Repair that topology before subsequent cutouts;
    # retain only the polygonal masonry, never line remnants from make_valid.
    if not wall.is_valid:
        wall = union_all(list(polies(make_valid(wall))))
    window_patches = [span_box(w['a'], w['b'], max(w['depth'], .09)) for w in windows]
    dividers = [span_box(d['a'], d['b'], d['depth']) for d in doors + open_passages
                if not d.get('connectRooms')]
    # Small closure is used to classify room cells only. Rendered walls retain
    # the vectors and openings above; the player uses that same wall geometry.
    blocked = union_all([wall, columns, glass_region, partitions,
                         *window_patches, *dividers, *lift_patches])
    basins = washbasins(page, number, shell, blocked)
    basin_banks = []
    for kind, (x, z, X, Z), angle, taps, name in BASIN_BANKS.get(number, []):
        width, depth = (X - x, Z - z) if angle % 180 == 0 else (Z - z, X - x)
        basin_banks.append({'kind': kind, 'at': [round((x + X) / 2, 3), round((z + Z) / 2, 3)],
                            'width': round(width - .064, 3), 'depth': round(depth - .016, 3),
                            'yaw': round(math.radians(angle), 5), 'taps': taps, 'name': name,
                            'evidence': [f'建筑{number + 13}', 'PM-洁具、配件外轮廓', [x, z, X, Z]]})
    sealed = blocked.buffer(.14, join_style=2).buffer(-.10, join_style=2)
    floorplate = shell.difference(lightwell)
    if number == 2:
        floorplate = floorplate.difference(atrium)
    stair_shafts = union_all([Polygon(s['enclosures'][number - 1]) for s in STAIRWELLS])
    stair_voids = union_all([Polygon(s['enclosures'][number - 1]).intersection(box(s['start'], -10, 80, 60))
                             for s in STAIRWELLS if number > s.get('firstFloor', 0)])
    soffit = (floorplate.difference(atrium) if number == 1 else floorplate).difference(stair_shafts)
    floorplate = floorplate.difference(stair_voids)
    cells = sorted(polies(floorplate.difference(sealed)), key=lambda p: -p.area)
    rooms = [p.simplify(.045, preserve_topology=True) for p in cells if p.area >= 1.1]
    labels = [[text, points([at])[0]] for text, at in room_text(page)]

    # 建筑14发药台保留地面层的实体隔挡，房间分区仍按原封闭墙线。
    # 在全局缓冲、精度处理与房间简化完成后局部切出服务窗，避免一个
    # 新窗改变GEOS环起点，从而让无关墙边/房间产生毫米级简化差异。
    if service_windows:
        # 未核对的A-WINDOW候选会在轴东侧生成偏移60mm的假实墙带；
        # 同窗长范围内一并切除该带，立面仍使用原图182mm墙厚。
        service_cutouts = union_all([span_box(w['a'], w['b'], w['depth'] + .18) for w in service_windows])
        wall = wall.difference(service_cutouts)
        windows += service_windows

    # Recut the verified FC甲1–5 / FC乙1 double-window assemblies after precision,
    # room-cell extraction and simplification. This avoids changing unrelated
    # CAD polygons through GEOS ring reordering. The added frame/glass and its
    # sill/head are rendered explicitly, rather than as storey-high masonry.
    fire_cutouts = []
    for window in windows:
        inner = window.get('innerFireWindow')
        if not inner:
            continue
        # Remove false bridges too: the north FC甲3 has an 80 mm cavity
        # between the two drawn assemblies, previously closed as a high wall.
        fire_cutouts.append(union_all([
            span_box(window['a'], window['b'], window['depth'] + .012),
            span_box(inner['a'], inner['b'], inner['depth'] + .012),
        ]).convex_hull.buffer(.002, join_style=2))
    open_leaf_cutout = courtyard_open_leaf_cutout(lines, number)
    wall = wall.difference(union_all([*fire_cutouts, open_leaf_cutout]))

    # Recover original short outlines after the global room/precision passes.
    # Actual door, lift, glass and fire-window apertures take precedence. Do
    # not extend their faces, move columns, or fill arbitrary model voids.
    short_returns = union_all(fills['short-wall-returns']).intersection(shell.buffer(.12))
    short_returns = short_returns.difference(union_all([
        columns, glass_region, partitions, final_passages, *window_patches,
        *fire_cutouts, open_leaf_cutout,
        *[span_box(w['a'], w['b'], w['depth'] + .18) for w in service_windows],
        stair_guards,
    ]))
    wall = union_all([wall, short_returns], grid_size=.001)
    # A 102 mm original assembly joint beside 建筑14 WALL2989 must also
    # close at its newly recovered end. Only pair original short returns with
    # a column, and preserve every physical aperture as in the first pass.
    return_joints = []
    for piece in polies(short_returns):
        x, z, X, Z = piece.bounds
        for column in polies(columns):
            a, b, A, B = column.bounds
            if min(X, A) - max(x, a) > .10 and .006 < max(z, b) - min(Z, B) < .12:
                return_joints.append(box(max(x, a), min(Z, B), min(X, A), max(z, b)))
            if min(Z, B) - max(z, b) > .10 and .006 < max(x, a) - min(X, A) < .12:
                return_joints.append(box(min(X, A), max(z, b), max(x, a), min(Z, B)))
    joints = union_all(return_joints).difference(union_all([
        columns, glass_region, partitions, final_passages, *window_patches, *fire_cutouts,
    ]))
    wall = union_all([wall, joints], grid_size=.001)
    # Keep model fragments below .015 m² only when a short WALL outline
    # supports them. Lowering the global area filter would also restore stair
    # guard symbols as masonry (建筑14 LT1), which are not full-height walls.
    wall = union_all([piece for piece in polies(wall)
                      if piece.area >= .015 or piece.intersection(short_returns).area >= .004])

    # 建筑16治疗室：按原始四线框恢复完整玻璃总成，包括此前遗漏的转角。
    # 保留窗台/碰撞；只在最终结构完成后转换，避免将库房侧误作玻璃，
    # 或让玻璃开口被精度处理、墙垛恢复和接缝封闭重新填成白墙。
    measured_glass = [box(*bounds) for bounds in EICU_TREATMENT_GLASS + EICU_ISOLATION_GLASS] if number == 3 else []
    if measured_glass:
        # Masonry has been snapped to a 2 mm grid; clear that rounding margin
        # too, rather than retaining an opaque sliver beside the measured pane.
        wall = wall.difference(union_all(measured_glass).buffer(.004, join_style=2))

    screens = [dict(w, type='glass', outside=False) for w in FINAL_GLASS_SCREENS.get(number, [])]
    if screens:
        replace = union_all([span_box(w['a'], w['b'], w['depth'] + .15) for w in screens])
        windows = [w for w in windows if not (w['type'] == 'glass'
                   and replace.buffer(.07).covers(LineString([w['a'], w['b']])))]
        # Clear the complete measured thickness, including rounding, only
        # after wall joints/returns. Square ends retain the adjoining cross wall.
        wall = wall.difference(union_all([span_box(w['a'], w['b'], w['depth'] + .008) for w in screens]))
        windows += screens

    # Parallel-face boxes stop at the shorter face. At a turn that omits the
    # full outer corner (e.g. 建筑14 WALL1902/1994/1995 and 建筑16 WALL5751).
    # Recover the same geometry throughout all three CAD sheets after cutouts.
    wall_supports = union_all([columns, glass_region, partitions])
    corner_cutouts = union_all([
        wall_supports, final_passages, stair_guards, open_leaf_cutout, *fire_cutouts,
        *[span_box(w['a'], w['b'], max(w['depth'], .09)) for w in windows],
        *[span_box(w['a'], w['b'], w['depth'] + .18) for w in service_windows],
        *[span_box(w['a'], w['b'], w['depth'] + .008) for w in screens],
        union_all(measured_glass).buffer(.004, join_style=2),
    ])
    strokes = [edge for layer in sorted(WALL_LAYERS) for edge in lines[layer]]
    wall = restore_wall_junctions(wall, strokes, wall_supports, shell.buffer(.12), corner_cutouts)

    # 建筑15's clean-room inner contours are on 0 / PM-完成面. They
    # form the real thick walls, including the measured 400/300 mm corners.
    # Recover them after generic precision/room passes to keep other rooms
    # and all original opening axes/column polygons unchanged.
    wall, rooms, soffit, clinical = restore_clinical_rooms(
        page, number, wall, columns, doors, windows, rooms, soffit, metres, encode)

    if number == 2:
        # Recover the three existing inner windows after global wall/room
        # passes. The old curtain-layer conversion left an off-centre opaque
        # strip; clear that strip too, preserving the separate 3h fire wall.
        # Late local corrections keep unrelated CAD rooms and wall corners
        # independent of GEOS's global ring simplification order.
        cutouts = union_all([span_box(w['a'], w['b'], w['cutoutDepth']) for w in LOBBY_WINDOWS])
        wall = wall.difference(cutouts).union(box(48.7382, 29.7899, 48.9795, 30.0608))
        windows += LOBBY_WINDOWS

    def openings(items):
        return [{**i, 'a': points([i['a']])[0], 'b': points([i['b']])[0]}
                for i in items]

    reference = {}
    for name, layers in [('walls', WALL_LAYERS), ('glass', GLAZING_LAYERS), ('doors', {'DOOR', 'DOOR_FIRE'})]:
        reference[name] = [points([a, b]) for layer in sorted(layers) for a, b in lines[layer]
                           if math.dist(a, b) > .17]
    for room in clinical:
        for path in room['source']:
            for kind, *control in path['items']:
                if kind == 'l':
                    reference['walls'].append(points(control))
                elif kind == 'c':
                    curve = [tuple(sum(math.comb(3, i) * (1 - t) ** (3 - i) * t ** i * control[i][axis]
                                       for i in range(4)) for axis in (0, 1)) for t in [j / 24 for j in range(25)]]
                    reference['walls'].extend(points([a, b]) for a, b in zip(curve, curve[1:]))
    result = {
        'id': number, '_discardedGlazing': discarded_glazing,
        'outline': encode(shell), 'slab': encode(floorplate), 'soffit': encode(soffit),
        'court': points(lightwell.exterior.coords[:-1]), 'atrium': points(atrium.exterior.coords[:-1]),
        'walls': encode(wall, .004), 'columns': encode(columns, .03), 'partitions': encode(partitions, .015),
        'glassPartitions': [*(encode(glass_region, .015) if number != 3 else []),
                             *[p for panel in measured_glass for p in encode(panel)]],
        'windows': openings(windows), 'doors': openings(doors), 'passages': openings(open_passages), 'lifts': lifts,
        'washbasins': basins,
        'basinBanks': basin_banks,
        'exteriorAccess': exterior_access(page, number),
        'exteriorCanopies': exterior_canopies(page, number),
        'rooms': [encode(room)[0] for room in rooms], 'labels': labels, 'reference': reference,
        **({'clinicalRooms': clinical} if clinical else {}),
    }
    result = complete_interior_window_frames(result, glazing)
    result = courtyard_glazing_end_finish(result, page)
    result = restore_ward_ante_glazing(result, page, metres)
    if number == 1:
        # A-CURTWALL21547–21555 stops the two fixed screens 97 mm apart.
        # The crossing floor-opening strokes are not masonry. Close this
        # non-walkable joint with the screen's own narrow metal connection.
        result['glazingJoints'] = [{'a': [1.4055, 14.4907], 'b': [1.4055, 14.588],
                                    'depth': .0339,
                                    'evidence': ['建筑14', 'A-CURTWALL21547–21555固定玻璃框接头']}]
    if number == 2:
        sampling_frontage(result)
        # CURTWALL17918–17922 ends 30 mm before the M1023 threshold.
        # Its sill and the band above the door transom also need a sealed
        # frame connection; the original opening and leaf stay unchanged.
        result['glazingJoints'] = [{'a': [15.649, 17.517], 'b': [15.68, 17.547],
                                    'depth': .0635,
                                    'evidence': ['建筑15', '注射间CURTWALL17918–17922至M1023框接头']}]
    if number == 3:
        # Finish the WINDOW-layer frame before setting the low sill. Otherwise
        # the CURTWALL detector mistakes its first two strokes for a thin wall.
        balcony_light, = [w for w in result['windows'] if w['type'] == 'vision'
                          and 'MLC1 阳台门联固定玻璃' in w.get('evidence', [])]
        balcony_light.update(BALCONY_LIGHT)
        balcony_light['evidence'].append('WINDOW4636–4641')
        # The 12.8 mm column-to-frame junction is covered by the end post at
        # glass height. Continue its narrow closure above the fixed head too.
        result['glazingJoints'] = [{'a': [27.9992, 22.724], 'b': [28.012, 22.724],
                                    'depth': .0339,
                                    'evidence': ['建筑16', 'COLUMN2119至WALL-增加32023–32027框接头']}]
    return result


def facade_envelope(floor, *, seal_core=True):
    """Material boundary only: follow the actual wall/window/column skin.

    The traced slab/lightwell edge is not the finish line at projecting
    columns and diagonal returns. Fill the interior core, then seal the skin
    using existing CAD solids and closed opening assemblies. A 650 mm band
    keeps room cells out of this classification; 3 mm closes vector joints.
    None of these buffers change rendered solids, openings or collisions.
    """
    nominal = Polygon(floor['slab'][0][0], [floor['court']])
    court = Polygon(floor['court'])
    solids = [nominal.buffer(-.65, join_style=2)]
    if seal_core:
        # Finished room cells are indoor evidence too. A stepped facade,
        # imperfectly detected door or 650 mm core inset must never classify
        # a room-facing wall as exterior stone. This changes materials only.
        solids += [Polygon(p[0], p[1:]) for p in floor['rooms']]
    solids += [Polygon(p[0], p[1:]) for key in ('walls', 'columns') for p in floor[key]]
    for w in floor['windows'] + floor['doors'] + floor['passages']:
        body = span_box(w['a'], w['b'], w.get('depth', .18))
        solids.append(body)
    skin = union_all(solids).buffer(.003, join_style=2).buffer(-.003, join_style=2)
    # The inset core stops 17 mm short of 建筑14's east COLUMN at
    # x=52.629–52.646. That artificial seam opens the entire perimeter band
    # to the exterior, misclassifying even the emergency hall's inner face.
    # Seal <=24 mm classification seams inside the nominal slab only; retain
    # the measured exterior/lightwell skin and all rendered CAD solids.
    if seal_core:
        sealed = skin.buffer(.012, join_style=2).buffer(-.012, join_style=2)
        skin = skin.union(sealed.intersection(nominal))
    main = max(polies(skin), key=lambda p: p.area)
    outdoor = [ring for ring in main.interiors if Polygon(ring).intersection(court).area > court.area / 2]
    assert len(outdoor) == 1, (floor['id'], 'Missing material-only lightwell boundary')
    boundary = Polygon(main.exterior, outdoor).simplify(.001, preserve_topology=True)
    return encode(set_precision(boundary, .001))[0]


def exterior_structure(floors):
    """Close the measured skin at slabs and setbacks without filling CAD voids."""
    for floor in floors:
        original = union_all([Polygon(p[0], p[1:]) for p in floor['slab']])
        # Material-only core closure must not change slab/roof vertices through
        # the envelope's later simplification and millimetre rounding.
        measured = facade_envelope(floor, seal_core=False)
        skin = Polygon(measured[0], measured[1:])
        plate = original.union(skin)
        # The measured skin includes wall/column projections into the nominal
        # lightwell. Re-cutting that nominal hole would remove their slab edge
        # and expose the wall feet from below. Keep the actual lightwell empty;
        # lobby and stair openings retain their exact original boundaries.
        court = Polygon(floor['court'])
        voids = union_all([Polygon(hole).difference(skin)
                           if Polygon(hole).intersection(court).area > court.area / 2 else Polygon(hole)
                           for p in floor['slab'] for hole in p[1:]])
        floor['structureSlab'] = encode(plate.difference(voids))
    for i, floor in enumerate(floors):
        plate = union_all([Polygon(p[0], p[1:]) for p in floor['structureSlab']])
        if floor['id'] == 2:
            # 建筑15 门厅上空 is a void in the 2F walking slab, but its
            # enclosing roof at +9.000 is solid when seen from 3F windows.
            plate = plate.union(Polygon(floor['atrium']))
        if i + 1 < len(floors):
            above = union_all([Polygon(p[0]) for p in floors[i + 1]['structureSlab']])
            plate = plate.difference(above)
        floor['terraceRoofs'] = encode(plate)


def inpatient_plaza(floors):
    floor = floors[0]
    canopy = floor['exteriorCanopies'][0]
    # 建筑14: 急救平台与住院入口连成整片无障碍平台，入口-.015，
    # 11920长方向落至-.050（图中约0.3%）。总平场地边界未提供，南缘为预览。
    apron = box(27.135, 29.675, 48.980, 29.936 + 11.920)
    indoor = union_all([Polygon(p[0], p[1:]) for p in floor['slab']])
    floor['exteriorPlazas'] = [{
        'id': 'emergency-inpatient', 'name': '急救与住院入口无障碍平台', 'kind': 'inpatient',
        'polygon': p, 'y': -.015, 'origin': [27.599, 29.936], 'grade': [0, -.035 / 11.920],
        'evidence': ['建筑14', '急救平台、住院部入口、无障碍平坡入口；-.015/-.050、11920、约0.3%'],
        'preview': '补齐两处原入口之间的连续平台；南侧场地边界为预览',
    } for p in encode(apron.difference(indoor))]
    columns = [Polygon(p[0]) for p in canopy['columns']]
    for f in floors:
        f['canopyColumnIndices'] = [i for i, p in enumerate(f['columns'])
                                    if any(c.buffer(.003).covers(Polygon(p[0]).centroid) for c in columns)]


def facade_approach(floors):
    # A short preview forecourt joins the CAD apron to the existing site, so
    # the exterior can be viewed at walking height rather than by a debug camera.
    floors[0]['exteriorPlazas'] += [
        {'id': 'facade-approach', 'name': '住院楼外观步道', 'kind': 'inpatient',
         'polygon': encode(box(38, 41.856, 46, 47.856))[0], 'y': -.050,
         'origin': [38, 41.856], 'grade': [0, -.3 / 6], 'preview': '室外场地与缓坡为外观预览'},
        {'id': 'facade-view', 'name': '住院楼外观观察区', 'kind': 'inpatient',
         'polygon': encode(box(30, 47.856, 49, 52.5))[0], 'y': -.350,
         'ground': True, 'preview': '复用现有场地地面，外观观察区为场地预览'},
        {'id': 'courtyard-view', 'name': '内庭院 · 天井侧外观', 'kind': 'inpatient',
         'polygon': [floors[0]['court']], 'y': -.023, 'ground': True,
         'evidence': ['建筑14现状内庭院', '1F 露天内庭院地面']},
    ]


def southwest_colonnade(floors):
    """建筑16 roof outline/columns plus the user's open third-floor pergola."""
    floor = floors[2]
    # Original roof: 5280 + 5100 + 6600-ish structural bays. The three front
    # columns are COLUMN2232, 2107 and 2208. Never duplicate their CAD solids.
    roof = box(5.831, 39.762, 21.15, 43.904)
    floor['openColonnade'] = {
        'floor': 3, 'deck': encode(roof)[0], 'base': 9,
        'posts': [[8.809, 43.715], [14.399, 43.719], [21.189, 43.719]],
        'intermediatePosts': [[11.60, 43.719], [17.794, 43.719]],
        'columnIndices': [i for i, p in enumerate(floor['columns'])
                          if 43.4 < Polygon(p[0]).centroid.y < 44.0
                          and 8.4 < Polygon(p[0]).centroid.x < 20.5],
        'front': [[5.89, 43.719], [21.189, 43.719]],
        'return': [[5.89, 39.521], [5.89, 43.719]],
        'rear': [[5.89, 39.521], [21.189, 39.521]],
        'crossBeams': [5.89, 8.809, 11.60, 14.399, 17.794, 21.189],
        'parapet': 1.10, 'beamBottom': 3.43, 'beamTop': 4.50,
        'beamDepth': .46, 'postWidth': .402,
        'evidence': ['建筑16西南屋面标注、原柱COLUMN2232/2107/2208及屋面边线',
                     '用户实景第2/3/4/5张：矮墙上开敞柱廊、上部连续框梁与露天梁隙'],
        'preview': '主柱位及屋面范围参考原CAD；梁高、截面、两根补充细柱、横梁和侧墙为实景参照预览',
    }
    # Continuous L profiles have one top face at the corner, rather than two
    # coplanar overlapping boxes. The east end meets the original room column.
    corner = LineString([(5.89, 39.521), (5.89, 43.719), (21.39, 43.719)])
    floor['openColonnade']['profiles'] = [
        {'polygons': encode(corner.buffer(depth / 2, cap_style=2, join_style=2)),
         'low': low, 'high': high, 'cap': cap}
        for depth, low, high, cap in [(.24, 0, 1.10, False), (.32, 1.10, 1.18, True),
                                      (.46, 3.43, 4.50, False), (.54, 4.32, 4.40, True),
                                      (.60, 4.44, 4.525, True)]
    ]


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    default_pdf_dir = ROOT / 'blueprints'
    cli.add_argument('--pdf-dir', type=Path, default=default_pdf_dir if default_pdf_dir.is_dir() else ROOT,
                     help='directory containing the three original PDFs (default: %(default)s)')
    cli.add_argument('--output', type=Path, default=ROOT / 'src' / 'plan-data.json')
    args = cli.parse_args()
    files = []
    for sheet in (14, 15, 16):
        pattern = f'建筑_{sheet}_*.pdf'
        matches = sorted(args.pdf_dir.glob(pattern))
        if len(matches) != 1:
            cli.error(f'expected one {pattern} in {args.pdf_dir}, found {len(matches)}')
        files.append(matches[0])
    floors = []
    for i, file in enumerate(files, 1):
        with fitz.open(file) as doc:
            floor = build_floor(doc[0], i)
            # The coarse court clearance at build_floor's start is not a
            # measured facade. Restore original WALL faces that project into
            # it, after room/opening extraction, without restoring note glyphs.
            restore_courtyard_wall_faces(floor, doc[0], metres)
            floor = restore_exterior_windows(floor, doc[0], metres, encode)
        floor['facade'] = facade_envelope(floor)
        # The source keeps the short end caps at 建筑14 WALL2967 and
        # 建筑16 WALL4192 beside FC甲5. Continue the preview's stone finish
        # to the existing column as a mitre, matching the continuous 2F return.
        # This happens after room extraction and keeps the original PDF/CAD
        # reference, all columns, window axes and opening widths unchanged.
        if finish_exterior_returns(floor):
            floor['facade'] = facade_envelope(floor)
        floors.append(floor)
        print(f'{i}F: {len(floor["walls"])} wall polygons, {len(floor["windows"])} glazed spans, '
              f'{len(floor["doors"])} doors, {len(floor["lifts"])} lift symbols, {len(floor["rooms"])} cells', flush=True)
    exterior_structure(floors)
    inpatient_plaza(floors)
    facade_approach(floors)
    southwest_colonnade(floors)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps({'gridSpan': 65.1, 'scale': METRES_PER_POINT, 'floors': floors},
                                      ensure_ascii=False, separators=(',', ':')), encoding='utf-8')


if __name__ == '__main__':
    main()
