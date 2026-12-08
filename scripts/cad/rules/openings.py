"""Resolve CAD door symbols against the jambs of a single wall opening."""

from collections import defaultdict
from dataclasses import dataclass
from itertools import combinations
from math import dist, hypot, sqrt

from shapely.geometry import LineString


AXES = ((1, 0), (0, 1), (1 / sqrt(2), 1 / sqrt(2)), (1 / sqrt(2), -1 / sqrt(2)))


def dot(a, b):
    return a[0] * b[0] + a[1] * b[1]


def minus(a, b):
    return a[0] - b[0], a[1] - b[1]


def normal(u):
    return -u[1], u[0]


def at(t, offset, u):
    n = normal(u)
    return t * u[0] + offset * n[0], t * u[1] + offset * n[1]


def direction(a, b):
    vector = minus(b, a)
    length = hypot(*vector)
    if length < .01:
        return None
    best = max(AXES, key=lambda axis: abs(dot(vector, axis)))
    signed = dot(vector, best)
    if abs(signed) / length < .994:
        return None
    return best if signed > 0 else (-best[0], -best[1])


@dataclass
class Swing:
    layer: str
    record: int
    hinge: tuple
    radius: float
    ends: list


def arc_geometry(points):
    a, b, c, d = points
    n = normal(minus(b, a))
    m = normal(minus(c, d))
    det = dot(n, (m[1], -m[0]))
    if abs(det) < .0025:
        return None
    t = dot(minus(d, a), (m[1], -m[0])) / det
    hinge = a[0] + t * n[0], a[1] + t * n[1]
    radius = dist(a, hinge)
    if not .27 < radius < 1.8 or abs(dist(d, hinge) - radius) > .041:
        return None
    angle = dot(minus(a, hinge), minus(d, hinge)) / radius ** 2
    if not -.15 < angle < .96:
        return None
    return hinge, radius, (a, d)


def swings(records):
    output = []
    for index, (layer, _, curves) in sorted(records.items()):
        for curve in curves:
            arc = arc_geometry(curve)
            if not arc:
                continue
            hinge, radius, ends = arc
            # A single leaf is sometimes plotted as two short cubic arcs.
            match = next((s for s in reversed(output[-5:]) if s.layer == layer and index - s.record <= 6
                          and dist(s.hinge, hinge) < .039 and abs(s.radius - radius) < .04), None)
            if match:
                match.ends.extend(ends)
            else:
                output.append(Swing(layer, index, hinge, radius, list(ends)))
    return output


def stroke_rectangle(swing, records):
    """Find the plotted open leaf. Its axis must not become the doorway."""
    nearby = []
    for index in range(swing.record - 4, swing.record + 6):
        layer, segments, _ = records.get(index, (None, (), ()))
        if layer == swing.layer:
            nearby.extend((index, a, b) for a, b in segments)
    long = [(i, a, b) for i, a, b in nearby if abs(dist(a, b) - swing.radius) < .065]
    short = [(i, a, b) for i, a, b in nearby if .025 <= dist(a, b) <= .075]
    for first, second in combinations(long, 2):
        _, a, b = first
        _, c, d = second
        if dist(a, c) > dist(a, d):
            c, d = d, c
        if not (.025 <= dist(a, c) <= .071 and .025 <= dist(b, d) <= .071):
            continue
        # Actual end strokes join the two sides of the rectangle.
        caps = [i for i, p, q in short if min(dist(a, p) + dist(c, q), dist(a, q) + dist(c, p)) < .034]
        ends = [i for i, p, q in short if min(dist(b, p) + dist(d, q), dist(b, q) + dist(d, p)) < .034]
        if not caps or not ends:
            continue
        A = (a[0] + c[0]) / 2, (a[1] + c[1]) / 2
        B = (b[0] + d[0]) / 2, (b[1] + d[1]) / 2
        if dist(swing.hinge, B) < dist(swing.hinge, A):
            A, B = B, A
        if dist(swing.hinge, A) > .10 or min(dist(B, e) for e in swing.ends) > .097:
            continue
        return A, B, direction(A, B), set(caps + ends + [first[0], second[0]])
    return None


def jamb_index(strokes):
    caps = defaultdict(list)
    for a, b in strokes:
        length = dist(a, b)
        if not .025 <= length <= .55:
            continue
        for u in AXES:
            ta, tb = dot(a, u), dot(b, u)
            if abs(ta - tb) > .013:
                continue
            lo, hi = sorted((dot(a, normal(u)), dot(b, normal(u))))
            caps[u].append(((ta + tb) / 2, lo, hi))
            caps[(-u[0], -u[1])].append((-(ta + tb) / 2, -hi, -lo))
    return caps


def jamb(t, p, side, u, caps, support):
    matches = []
    for end, lo, hi in caps[u]:
        if abs(end - t) > .13 or not lo - .085 < p < hi + .085:
            continue
        centre = (lo + hi) / 2
        backing = LineString([at(end + side * .021, centre, u), at(end + side * .19, centre, u)])
        if backing.intersection(support).length > .022:
            matches.append((abs(end - t) * 2 + abs(centre - p), end, lo, hi))
    if matches:
        _, end, lo, hi = min(matches)
        return end, lo, hi, 'cap'

    # At a T-junction the jamb can be the unbroken face of another wall or
    # a structural column, rather than a separate short end stroke.
    for step in (.033, .065, .13, .20):
        pos = t + side * step
        section = LineString([at(pos, p - .32, u), at(pos, p + .32, u)]).intersection(support)
        runs = [section] if section.geom_type == 'LineString' else getattr(section, 'geoms', ())
        intervals = []
        for run in runs:
            if run.geom_type != 'LineString' or run.length < .041 or run.is_empty:
                continue
            lo, hi = sorted((dot(run.coords[0], normal(u)), dot(run.coords[-1], normal(u))))
            if lo - .045 < p < hi + .045:
                intervals.append((abs((lo + hi) / 2 - p), lo, hi))
        if intervals:
            _, lo, hi = min(intervals)
            axis = min(hi - .016, max(lo + .016, p))
            ray = LineString([at(t - side * .14, axis, u), at(pos, axis, u)])
            face = ray.intersection(support)
            if not face.is_empty:
                ends = [dot(face.centroid.coords[0], u)]
                for interval in getattr(face, 'geoms', (face,)):
                    if interval.geom_type == 'LineString':
                        ends.extend(dot(c, u) for c in interval.coords)
                end = min(ends, key=lambda value: side * (value - t))
                if abs(end - t) < .16:
                    return end, max(lo, p - .23), min(hi, p + .23), 'junction'
    return None


def resolve(a, b, u, leaves, caps, support, stamp):
    ta, tb = dot(a, u), dot(b, u)
    p = (dot(a, normal(u)) + dot(b, normal(u))) / 2
    if tb - ta < .43:
        return None
    left = jamb(ta, p, -1, u, caps, support)
    right = jamb(tb, p, 1, u, caps, support)
    if not left or not right:
        return None
    l, lo, hi, ltag = left
    r, low, high, rtag = right
    overlap = min(hi, high) - max(lo, low)
    if overlap < -.024 or not .44 < r - l < 4.7 or abs(r - l - (tb - ta)) > .21:
        return None
    # The CAD reference plane is the common overlap of the two jamb depths.
    axis = (min(hi, high) + max(lo, low)) / 2
    measured = [width for width, tag in [(hi - lo, ltag), (high - low, rtag)] if tag == 'cap']
    depth = min(.46, max(.045, sum(measured) / len(measured) if measured else max(overlap, .09)))
    quality = 3 * len(measured) + (4 if stamp in ('leaf+jambs', 'paired') else 0)
    if stamp == 'jambs' and not measured:
        return None
    # A closed solid wall has no opening, even when there is a detail or note
    # drawn next to it. A centre stroke here is never used to cut another wall.
    centre = LineString([at(l + .14, axis, u), at(r - .14, axis, u)])
    obstruction = centre.intersection(support).length
    if obstruction > centre.length * (.43 if len(measured) == 2 and stamp == 'paired' else .29):
        return None
    first = leaves[0]
    off = max((dot(minus(end, first.hinge), normal(u)) for end in first.ends), key=abs)
    result = {'a': at(l, axis, u), 'b': at(r, axis, u),
              'type': 'fire' if first.layer == 'DOOR_FIRE' else 'swing', 'swing': 1 if off > 0 else -1,
              'depth': round(depth, 3), 'evidence': [first.layer, stamp, first.record]}
    if len(leaves) == 2:
        result.update(pair=True, split=round(leaves[0].radius / (leaves[0].radius + leaves[1].radius), 3))
    return result, quality - obstruction


def detect_doors(records, outlines, support):
    caps = jamb_index(outlines)
    leaves = swings(records)
    frames = [stroke_rectangle(leaf, records) for leaf in leaves]
    candidates = []
    for (i, first), (j, other) in combinations(enumerate(leaves), 2):
        if first.layer != other.layer or abs(dist(first.hinge, other.hinge) - first.radius - other.radius) > .09:
            continue
        u = direction(first.hinge, other.hinge)
        if u is None:
            continue
        a, b = dot(first.hinge, u), dot(other.hinge, u)
        p = (dot(first.hinge, normal(u)) + dot(other.hinge, normal(u))) / 2
        tips = at(a + first.radius, p, u), at(b - other.radius, p, u)
        if any(min(dist(tip, e) for e in leaf.ends) > .09 for tip, leaf in zip(tips, (first, other))):
            continue
        result = resolve(first.hinge, other.hinge, u, (first, other), caps, support, 'paired')
        if result:
            candidates.append((result, (i, j)))

    for i, leaf in enumerate(leaves):
        frame = frames[i]
        for end in leaf.ends:
            # The other extreme of the swing can locate the opposite jamb.
            # Never try the axis of the drawn open wing as a second opening.
            if frame and dist(end, frame[1]) < .093 and dist(leaf.hinge, frame[0]) < .085:
                continue
            u = direction(leaf.hinge, end)
            if u is None or (leaf.layer == 'WALL-增加' and not frame):
                continue
            result = resolve(leaf.hinge, end, u, (leaf,), caps, support, 'leaf+jambs' if frame else 'jambs')
            if result:
                candidates.append((result, (i,)))

    chosen, used, strokes = [], set(), set()
    candidates.sort(key=lambda row: (len(row[1]), row[0][1]), reverse=True)
    for (door, _), indices in candidates:
        if used.intersection(indices):
            continue
        axis = LineString([door['a'], door['b']])
        if any(overlap(axis, LineString((d['a'], d['b']))) for d in chosen):
            continue
        chosen.append(door)
        used.update(indices)
        for i in indices:
            if frame := frames[i]:
                strokes.update(frame[3])
    return chosen, strokes


def overlap(a, b):
    if a.distance(b) > .19:
        return False
    au = minus(a.coords[-1], a.coords[0])
    bu = minus(b.coords[-1], b.coords[0])
    if abs(dot(au, bu)) >= .98 * a.length * b.length:
        return a.intersection(b.buffer(.20, cap_style=2)).length > .22
    hit = a.intersection(b)
    return hit.geom_type == 'Point' and not hit.is_empty and min(a.boundary.distance(hit), b.boundary.distance(hit)) > .105
