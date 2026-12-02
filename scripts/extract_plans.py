#!/usr/bin/env python3
"""Build navigable metre coordinates from the three AutoCAD PDF sheets.

The source is the large 1:100 plan on each sheet, not its fire-egress inset.
Walls and glazing use the parallel CAD faces, doorways use the swing curves,
and columns use their fill paths. All calculations take place in vector space.
"""

import argparse
from collections import Counter, defaultdict
from itertools import combinations
import json
import math
from pathlib import Path

import fitz
from shapely import union_all
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import polygonize


ROOT = Path(__file__).resolve().parents[1]
ORIGIN = (681.72, 544.88)  # ① / P grid intersection, common to all sheets
METRES_PER_POINT = 65.100 / (2527.08 - ORIGIN[0])  # dimension ①–⑮
DIRECTIONS = [(1, 0), (0, 1), (2 ** -.5, 2 ** -.5), (2 ** -.5, -2 ** -.5)]
WALL_LAYERS = {'WALL', 'WALL-增加', 'PM-成品隔断'}
GLAZING_LAYERS = {'WINDOW', 'A-WINDOW', 'A-CURTWALL', 'CURTWALL', 'WIN', '_WIN'}
DOOR_LAYERS = {'DOOR', 'DOOR_FIRE', 'WINDOW'}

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

# Controls for openings for which the symbol isn't a conventional swing arc.
# The coordinates reference the door jambs and wall axes on the same PDF sheet.
ENTRANCES = [(1138.8, 1785.8, 1206.8, 1785.8), (1808.52, 1394.3, 1936.08, 1394.3)]
WEST_ENTRY = (871.32, 1667.36, 922.32, 1667.36)  # M1822, paired leaves to the south
LAB_DOORS = [(1369.08, 700.7, 1411.68, 700.7), (1992.72, 700.7, 2035.32, 700.7)]
CASHIER_WINDOW = (1115.40, 1548.32, 1194.84, 1548.32)  # C2815, between the jambs of the 2800 mm opening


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


def read_paths(page, shell):
    lines, curves, fills = defaultdict(list), defaultdict(list), defaultdict(list)
    outline = shell.buffer(.55)
    for path in page.get_drawings():
        layer = path.get('layer', '')
        if layer not in WALL_LAYERS | GLAZING_LAYERS | DOOR_LAYERS | {'COLUMN', 'A-COLUMN', 'EVTR'}:
            continue
        rect = path['rect']
        at_inset_edge = not inside_sheet(rect)
        if at_inset_edge:
            a, b = metres(rect.tl), metres(rect.br)
            if not outline.intersects(box(*a, *b).buffer(.006)):
                continue
        filled_edges = []
        for op in path['items']:
            kind = op[0]
            if kind == 'c' and layer in DOOR_LAYERS:
                arc = tuple(metres(p) for p in op[1:])
                if not at_inset_edge or outline.covers(LineString(arc)):
                    curves[layer].append(arc)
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
            if path['type'] == 's' or layer in GLAZING_LAYERS:
                lines[layer].extend(segments)
            elif path.get('fill'):
                filled_edges.extend(LineString([a, b]) for a, b in segments)
        if filled_edges:
            fills[layer].extend(polygonize(union_all(filled_edges)))
    return lines, curves, fills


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
            if b - a >= .17:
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
    pairs = list(paired_faces(runs, .068, .39, .209, .68))
    # Longer 400 mm masonry runs, e.g. the east return to stair LT1.
    pairs.extend(paired_faces(runs, .391, .417, 1.55, 3.0))
    pieces = [span_box(unproject(a, offset, DIRECTIONS[k]), unproject(b, offset, DIRECTIONS[k]), depth)
              for k, offset, a, b, depth in pairs]
    pieces.extend(p for layer in sorted(WALL_LAYERS) for p in fills[layer] if p.area > .022)
    wall = union_all(pieces, grid_size=.002)
    wall = wall.buffer(.077, join_style=2).buffer(-.077, join_style=2).intersection(slab.buffer(.12))
    wall = union_all([p for p in polies(wall) if p.area >= .097 or p.length > 2.25])
    columns = union_all(fills['COLUMN'] + fills['A-COLUMN'], grid_size=.002)
    columns = union_all([p for p in polies(columns) if p.area > .052], grid_size=.002)
    return wall, columns


def washroom_partitions(lines, number):
    if number not in (2, 3):
        return union_all([])
    # The west washrooms are drawn as thin cubicle panels instead of masonry.
    stalls = box(-1.65, 7.2, 1.28, 13.18)
    stroke = [edge for layer in sorted(WALL_LAYERS) for edge in lines[layer]]
    runs = axis_runs([edge for edge in stroke if stalls.covers(LineString(edge))], .16)
    pieces = []
    for direction, off, a, b, thickness in paired_faces(runs, .020, .063, .72, 5.0):
        u = DIRECTIONS[direction]
        pieces.append(span_box(unproject(a, off, u), unproject(b, off, u), thickness))
    return union_all(pieces, grid_size=.002)


def bezier_arc(controls):
    a, b, c, d = controls
    n = (b[1] - a[1], a[0] - b[0])
    m = (c[1] - d[1], d[0] - c[0])
    det = n[0] * m[1] - n[1] * m[0]
    if abs(det) < .005:
        return None
    t = ((d[0] - a[0]) * m[1] - (d[1] - a[1]) * m[0]) / det
    hinge = a[0] + t * n[0], a[1] + t * n[1]
    r = math.dist(a, hinge)
    if not .51 < r < 1.76 or abs(math.dist(d, hinge) - r) > .045:
        return None
    return hinge, r, (a, d)


def determine_doors(curves, wall, floor):
    doors, arc_groups = [], {}
    for layer, items in curves.items():
        for controls in items:
            arc = bezier_arc(controls)
            if not arc:
                continue
            h, r, ends = arc
            key = (round(h[0] * 16), round(h[1] * 16), round(r * 18))
            arc_groups.setdefault(key, (h, r, layer, []))[3].extend(ends)

    outline = wall.boundary
    for h, radius, layer, ends in arc_groups.values():
        best = None
        for end in ends:
            ray = ((end[0] - h[0]) / radius, (end[1] - h[1]) / radius)
            u = max((u for d in DIRECTIONS for u in (d, (-d[0], -d[1]))), key=lambda u: dot(u, ray))
            if dot(u, ray) < .985:
                continue
            p, t = dot(h, normal(u)), dot(h, u)

            def gap(sample, off):
                return wall.distance(Point(unproject(t + sample, p + off, u)))

            # The closed leaf points along the wall toward the opposite jamb.
            for off in (-.12, -.07, -.025, .025, .07, .12):
                near = min(gap(-d, off) for d in (.075, .15, .27))
                far = min(gap(radius + d, off) for d in (.085, .17, .28))
                block = sum(gap(radius * s, off) < .045 for s in (.29, .53, .77))
                score = 1.34 * max(0, 1 - near / .18) + max(0, 1 - far / .22) - .64 * block - abs(off) * .5
                if best is None or score > best[0]:
                    a = unproject(t - .028, p + off, u)
                    b = unproject(t + radius + .027, p + off, u)
                    best = (score, a, b, u)
        if best is None or best[0] < (1.03 if layer == 'WINDOW' else .99):
            continue
        _, a, b, u = best
        mid = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
        if outline.distance(Point(mid)) > 1.09:
            continue
        open_end = max(ends, key=lambda p: abs(dot((p[0] - h[0], p[1] - h[1]), normal(u))))
        sign = 1 if dot((open_end[0] - h[0], open_end[1] - h[1]), normal(u)) > 0 else -1
        doors.append({'a': a, 'b': b, 'type': 'fire' if layer == 'DOOR_FIRE' else 'swing', 'swing': sign})

    merged, used = [], set()
    for i, door in enumerate(doors):
        if i in used:
            continue
        a, b = door['a'], door['b']
        length = math.dist(a, b)
        u = ((b[0] - a[0]) / length, (b[1] - a[1]) / length)
        for j, other in enumerate(doors[i + 1:], i + 1):
            if j in used or other['type'] != door['type'] or math.dist(b, other['b']) > .20:
                continue
            if dot((other['a'][0] - b[0], other['a'][1] - b[1]), u) < .45:
                continue
            if abs(dot((other['a'][0] - a[0], other['a'][1] - a[1]), normal(u))) > .19:
                continue
            used.add(j)
            door = {**door, 'b': other['a'], 'pair': True, 'split': length / math.dist(a, other['a'])}
            break
        merged.append(door)

    if floor == 1:
        for x, z, X, Z in ENTRANCES:
            a, b = metres((x, z)), metres((X, Z))
            portal = LineString([a, b])
            merged = [d for d in merged if portal.distance(LineString([d['a'], d['b']]).centroid) > .42]
            merged.append({'a': a, 'b': b, 'type': 'auto', 'swing': 1, 'pair': True})
        x, z, X, Z = WEST_ENTRY
        a, b = metres((x, z)), metres((X, Z))
        portal = LineString([a, b])
        # The original M1822 is one double doorway, not two perpendicular leaves.
        merged = [d for d in merged if portal.distance(LineString([d['a'], d['b']]).centroid) > .58]
        merged.append({'a': a, 'b': b, 'type': 'entrance', 'swing': 1, 'pair': True})
    if floor == 2:
        for x, z, X, Z in LAB_DOORS:
            a, b = metres((x, z)), metres((X, Z))
            portal = LineString([a, b])
            merged = [d for d in merged if portal.distance(LineString([d['a'], d['b']]).centroid) > .68]
            merged.append({'a': a, 'b': b, 'type': 'swing', 'swing': -1, 'pair': True, 'isLab': True})
    return merged


def reviewed_windows(number):
    if number == 1:
        x, z, X, Z = CASHIER_WINDOW
        return [{'a': metres((x, z)), 'b': metres((X, Z)), 'depth': 5.04 * METRES_PER_POINT,
                 'type': 'cashier', 'code': 'C2815', 'height': 1.50, 'outside': False}]
    if number == 2:
        # The east changing-room facade has the same diagonal run of windows
        # on all three drawings. The inner partition masks part of its symbol.
        return [{'a': (56.561, 18.982), 'b': (59.774, 15.769), 'depth': .162,
                 'type': 'window', 'outside': True}]
    return []


def make_windows(lines, wall, columns, doors, slab, lightwell):
    pieces, result = [], []
    for layers, kind in [(['WINDOW', 'A-WINDOW', 'WIN', '_WIN'], 'window'),
                         (['CURTWALL', 'A-CURTWALL'], 'glass')]:
        stroke = [edge for layer in layers for edge in lines[layer]]
        candidates = list(paired_faces(axis_runs(stroke, .10), .015, .23, .42, 3.4))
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
            clipped = guide.difference(doors) if not doors.is_empty else guide
            segments = [clipped] if clipped.geom_type == 'LineString' else getattr(clipped, 'geoms', [])
            for seg in segments:
                if seg.geom_type != 'LineString' or seg.length < .40:
                    continue
                start, end = seg.coords[0], seg.coords[-1]
                mid = seg.centroid
                outside = min(slab.boundary.distance(mid), lightwell.boundary.distance(mid)) < .47
                result.append({'a': start, 'b': end, 'depth': round(thick, 3),
                               'type': kind if kind == 'glass' or outside else 'vision', 'outside': outside})
            pieces.append((k, off, a, b))
    return result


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


def build_floor(page, number):
    shell = Polygon(list(map(metres, OUTLINE[number])))
    lines, curves, fills = read_paths(page, shell)
    lightwell = Polygon(list(map(metres, COURTYARD)))
    atrium = Polygon(list(map(metres, ATRIUM)))
    wall, columns = make_walls(lines, fills, shell)
    wall = wall.difference(lightwell.buffer(-.075))
    doors = determine_doors(curves, wall.union(columns), number)
    lifts = load_lifts(lines, page)
    # The boxed FM labels over the two lab symbols are drawn on WALL-增加.
    # Clear their overlapping linework within the two measured jambs.
    door_patches = [span_box(d['a'], d['b'], 1.76 if d.get('isLab') else .51) for d in doors]
    lift_patches = []
    for lift in lifts:
        x, z, X, Z = lift['bounds']
        p, n = lift['front'], lift['normal']
        offset = lift['width'] / 2
        t = normal(n)
        a, b = [(p[0] + s * t[0] * offset, p[1] + s * t[1] * offset) for s in (-1, 1)]
        lift_patches.append(span_box(a, b, .67))
    openings_override = reviewed_windows(number)
    reviewed_cutouts = [span_box(w['a'], w['b'], w['depth'] + .065) for w in openings_override]
    passages = union_all(door_patches + lift_patches + reviewed_cutouts)
    wall = wall.difference(passages).simplify(.007, preserve_topology=True)
    glass_region = union_all([])
    if number == 2:
        # Interior finish variant: use the actual corridor-facing partition
        # footprint as the sill; keep its jambs, columns and openings intact.
        band = union_all([box(23.6, 5.49, 42.7, 6.0), box(44.9, 5.49, 51.2, 6.0)])
        glass_region = union_all([p for p in polies(wall.intersection(band)) if p.area >= .06])
    if number == 3:
        # EICU isolation separation: CAD annotation specifies a 900 mm sill
        # and glazing up to the suspended ceiling.
        band = box(-1.81, 18.49, 1.84, 18.91)
        glass_region = union_all([p for p in polies(wall.intersection(band)) if p.area >= .046])
    wall = wall.difference(glass_region)
    partitions = washroom_partitions(lines, number).difference(wall.union(passages))
    windows = make_windows(lines, wall.union(glass_region), columns, passages, shell, lightwell) + openings_override
    window_patches = [span_box(w['a'], w['b'], .09) for w in windows]
    dividers = [span_box(d['a'], d['b'], .12) for d in doors]
    # Small closure is used to classify room cells only. Rendered walls retain
    # the vectors and openings above; the player uses that same wall geometry.
    blocked = union_all([wall, columns, glass_region,
                         *window_patches, *dividers, *lift_patches])
    sealed = blocked.buffer(.14, join_style=2).buffer(-.10, join_style=2)
    floorplate = shell.difference(lightwell)
    if number == 2:
        floorplate = floorplate.difference(atrium)
    soffit = floorplate.difference(atrium) if number == 1 else floorplate
    cells = sorted(polies(floorplate.difference(sealed)), key=lambda p: -p.area)
    rooms = [p.simplify(.045, preserve_topology=True) for p in cells if p.area >= 1.1]
    labels = [[text, points([at])[0]] for text, at in room_text(page)]

    def openings(items):
        return [{**i, 'a': points([i['a']])[0], 'b': points([i['b']])[0]}
                for i in items]

    reference = {}
    for name, layers in [('walls', WALL_LAYERS), ('glass', GLAZING_LAYERS), ('doors', {'DOOR', 'DOOR_FIRE'})]:
        reference[name] = [points([a, b]) for layer in sorted(layers) for a, b in lines[layer]
                           if math.dist(a, b) > .17]
    return {
        'id': number, 'outline': encode(shell), 'slab': encode(floorplate), 'soffit': encode(soffit),
        'court': points(lightwell.exterior.coords[:-1]), 'atrium': points(atrium.exterior.coords[:-1]),
        'walls': encode(wall, .015), 'columns': encode(columns, .03), 'partitions': encode(partitions, .015),
        'glassPartitions': encode(glass_region),
        'windows': openings(windows), 'doors': openings(doors), 'lifts': lifts,
        'rooms': [encode(room)[0] for room in rooms], 'labels': labels, 'reference': reference,
    }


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
        floors.append(floor)
        print(f'{i}F: {len(floor["walls"])} wall polygons, {len(floor["windows"])} glazed spans, '
              f'{len(floor["doors"])} doors, {len(floor["lifts"])} lift symbols, {len(floor["rooms"])} cells', flush=True)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps({'gridSpan': 65.1, 'scale': METRES_PER_POINT, 'floors': floors},
                                      ensure_ascii=False, separators=(',', ':')), encoding='utf-8')


if __name__ == '__main__':
    main()
