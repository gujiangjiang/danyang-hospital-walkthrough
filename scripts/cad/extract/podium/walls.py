from collections import defaultdict
import math
from shapely import union_all
from shapely.geometry import LineString, Point, box
from scripts.cad.extract.podium.reference import DIRECTIONS, WALL_LAYERS
from scripts.cad.geometry import dot, normal, polies, span_box, unproject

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
