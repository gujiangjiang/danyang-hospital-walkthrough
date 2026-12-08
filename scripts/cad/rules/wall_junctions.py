"""Recover mitred masonry from the inner and outer bends of CAD wall faces."""

from collections import defaultdict
from itertools import combinations
from math import dist

from shapely import STRtree, get_parts, union_all
from shapely.geometry import LineString, Point, Polygon

from scripts.cad.rules.openings import direction, dot, minus, normal


def wall_bends(strokes):
    rays = defaultdict(dict)
    for a, b in strokes:
        length = dist(a, b)
        axis = direction(a, b)
        if length < .065 or axis is None or abs(dot(minus(b, a), normal(axis))) > .009:
            continue
        for start, end, u in [(a, b, axis), (b, a, (-axis[0], -axis[1]))]:
            previous = rays[start].get(u, start)
            if length > dist(start, previous):
                rays[start][u] = end

    bends = defaultdict(list)
    for point, ends in sorted(rays.items()):
        for u, v in combinations(sorted(ends), 2):
            if dot(u, v) > -.999:
                bends[u, v].append((point, ends[u], ends[v]))
    return bends


def wall_junctions(strokes):
    """Trace both faces of a corner, with a short overlap onto each arm."""
    source = STRtree([LineString(stroke) for stroke in strokes])
    for (u, v), bends in wall_bends(strokes).items():
        vertices = [Point(at) for at, *_ in bends]
        pairs = STRtree(vertices).query(vertices, predicate='dwithin', distance=.64).T
        for i, j in pairs:
            if i >= j:
                continue
            a, *a_ends = bends[i]
            b, *b_ends = bends[j]
            first, second = [dot(minus(b, a), normal(axis)) for axis in (u, v)]
            # A real inner/outer pair must enclose masonry on both arms.
            if first * second >= 0 or not all(.065 <= abs(width) <= .435 for width in (first, second)):
                continue
            ends = []
            drawn = []
            for axis, c, d in zip((u, v), a_ends, b_ends):
                start = max(dot(a, axis), dot(b, axis))
                near, far = sorted((dot(c, axis), dot(d, axis)))
                if near - start < .045:
                    break
                cap = LineString([c, d])
                has_cross_wall = far - start < .95 and cap.length < .62 and any(
                    source.geometries[index].buffer(.002).covers(cap)
                    for index in source.query(cap, predicate='dwithin', distance=.002))
                drawn.append(has_cross_wall)
                if has_cross_wall or (far - start <= .17 and far - near <= .006):
                    # A short return reaches its drawn jamb/cross wall. In
                    # LT1 the 45° faces end on the same vertical CAD line,
                    # so a square cut would leave the far end cracked too.
                    ends.append(cap)
                    continue
                station = min(start + .13, near) - .001
                # Use the measured strokes, including their plot rounding,
                # rather than replacing the actual corner with a 45° box.
                ends.append(LineString([at_station(a, c, axis, station), at_station(b, d, axis, station)]))
            if len(ends) != 2:
                continue
            (a0, b0), (a1, b1) = (end.coords for end in ends)
            corner = Polygon([a0, a, a1, b1, b, b0])
            if corner.is_valid:
                yield corner, ends, drawn


def at_station(a, b, axis, station):
    delta = minus(b, a)
    fraction = (station - dot(a, axis)) / dot(delta, axis)
    return a[0] + delta[0] * fraction, a[1] + delta[1] * fraction


def intersect_lines(a, b, c, d):
    u, v = minus(b, a), normal(minus(d, c))
    t = dot(minus(c, a), v) / dot(u, v)
    return a[0] + t * u[0], a[1] + t * u[1]


def fitted_face(vertex, end, faces):
    # Continue the installed straight face within CAD rounding precision.
    # Otherwise the end of a recovered corner becomes a new 1–2 mm step.
    arm = minus(end, vertex)
    arm_length = dist(vertex, end)
    probe = LineString([vertex, end])
    best, fit = .004, (vertex, end)
    for index in faces.query(probe, predicate='dwithin', distance=.004):
        face = faces.geometries[index]
        a, b = face.coords
        n = normal(minus(b, a))
        length = face.length
        if abs(dot(arm, n)) > .014 * arm_length * length:
            continue
        start, stop = sorted(dot(minus(p, vertex), arm) / arm_length for p in (a, b))
        if min(arm_length, stop) - max(0, start) < .03:
            continue
        error = max(abs(dot(minus(p, a), n)) for p in (vertex, end)) / length
        if error < best:
            best, fit = error, (a, b)
    return fit


def fit_corner(corner, faces):
    a0, a, a1, b1, b, b0, _ = corner.exterior.coords

    def fit_side(vertex, start, finish, across0, across1):
        left = fitted_face(vertex, start, faces)
        right = fitted_face(vertex, finish, faces)
        corner_point = intersect_lines(*left, *right)
        if dist(corner_point, vertex) > .005:
            return [start, vertex, finish]
        return [intersect_lines(*left, start, across0), corner_point,
                intersect_lines(*right, finish, across1)]

    first = fit_side(a, a0, a1, b0, b1)
    second = fit_side(b, b1, b0, a1, a0)
    result = Polygon(first + second)
    return result if result.is_valid else corner


def missing_wall_junctions(strokes, assembly, domain, cutouts, faces=None):
    # A pair needs existing masonry at one end; the other can end on an
    # existing member, a drawn cross-wall/jamb or an actual opening cut.
    # Door and window openings, stair guards and partitions stay clear.
    backing = assembly.buffer(.003)
    joined = backing.union(cutouts.buffer(.003))
    for corner, ends, drawn in wall_junctions(strokes):
        if all(end.intersection(backing).length < .60 * end.length for end in ends):
            continue
        if any(not cap and end.intersection(joined).length < .60 * end.length for end, cap in zip(ends, drawn)):
            continue
        patch = corner.intersection(domain).difference(cutouts)
        if patch.difference(backing).area >= .0004:
            yield patch if faces is None else fit_corner(corner, faces).intersection(domain).difference(cutouts)


def restore_wall_junctions(wall, strokes, supports, domain, cutouts):
    faces = STRtree([LineString([a, b]) for ring in get_parts(wall.boundary)
                     for a, b in zip(ring.coords, list(ring.coords)[1:]) if dist(a, b) >= .065])
    corners = list(missing_wall_junctions(strokes, union_all([wall, supports]), domain, cutouts, faces))
    if not corners:
        return wall
    # Overlay the original mitres on the same millimetre grid used by the
    # published walls. The connecting polygon becomes one collision/mesh
    # footprint with each wall arm, including on a short door return.
    return union_all([wall, *corners], grid_size=.001)
