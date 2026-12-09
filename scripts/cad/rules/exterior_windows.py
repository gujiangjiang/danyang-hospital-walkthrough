"""Recover reviewed exterior four-line assemblies from their original CAD paths.

Exterior CURTWALL frames do not need an interior glass-partition circle note.
Read their full frame envelope, retaining the original columns and cross walls.
Run this after room extraction so a local opening cannot reorder other rooms.
"""

import math

from shapely import make_valid, union_all
from shapely.geometry import LineString, Point, Polygon, box
from scripts.cad.geometry import encode, polies


# Zero-based get_drawings() paths, independently reviewed against 建筑14–16.
# Four strokes can share a single path (e.g. 建筑16 CURTWALL4823).
EXTERIOR_FRAMES = {
    1: [(1909, 1911, 1913), (3502, 3503, 3504, 3505), (4028, 4029, 4030, 4031)],
    2: [(3655, 3656, 3657, 3658), (4246, 4247, 4248, 4249),
        (4358, 4359, 4360, 4361), (4493, 4494, 4495, 4496), (4967, 4968, 4969, 4970)],
    3: [(3941, 3942, 3943, 3944), (4809, 4810, 4811, 4812),
        (4813, 4814, 4815, 4816), (4817, 4818, 4819, 4820), (4821, 4822, 4823),
        (5481, 5482, 5483, 5484), (5620, 5621, 5622, 5623)],
}


def encode_cut_walls(wall):
    for rings in encode(wall):
        rounded = Polygon(rings[0], rings[1:])
        if rounded.is_valid:
            yield rings
            continue
        # The final millimetre rounding can collapse a jamb sliver or pinch
        # a ring. Keep its masonry parts, without rounding the repair again.
        for piece in polies(make_valid(rounded)):
            yield [[list(point) for point in ring.coords[:-1]]
                   for ring in (piece.exterior, *piece.interiors)]


def restore_exterior_windows(floor, page, metres):
    drawings = page.get_drawings()
    measured = []
    for ids in EXTERIOR_FRAMES[floor['id']]:
        strokes = [(metres(item[1]), metres(item[2])) for index in ids
                   for item in drawings[index]['items'] if item[0] == 'l'
                   and math.dist(item[1], item[2]) > 10]
        assert len(strokes) == 4, (floor['id'], ids, 'expected four CAD frame faces')
        a, b = strokes[0]
        length = math.dist(a, b)
        u = ((b[0] - a[0]) / length, (b[1] - a[1]) / length)
        if u[0] < -.001 or abs(u[0]) < .001 and u[1] < 0:
            u = (-u[0], -u[1])
        n = (-u[1], u[0])
        dot = lambda p, v: p[0] * v[0] + p[1] * v[1]
        along = [sorted((dot(a, u), dot(b, u))) for a, b in strokes]
        offsets = sorted((dot(a, n) + dot(b, n)) / 2 for a, b in strokes)
        assert .14 < offsets[-1] - offsets[0] < .27, (floor['id'], ids, offsets)
        start, end = max(v[0] for v in along), min(v[1] for v in along)
        offset = (offsets[0] + offsets[-1]) / 2
        at = lambda t: (u[0] * t + n[0] * offset, u[1] * t + n[1] * offset)
        # A curtain-layer plan symbol does not specify a floor-to-ceiling
        # partition. Use the existing exterior window sill/head preview;
        # measured axes, jambs and frame thickness remain authoritative.
        kind = 'window'
        measured.append(dict(a=at(start), b=at(end), depth=round(offsets[-1] - offsets[0], 4),
                             frameDepth=round(offsets[2] - offsets[1], 4), type=kind, outside=True,
                             evidence=[f'建筑{floor["id"] + 13}',
                                        f'{drawings[ids[0]]["layer"]}原始四线外窗框；路径' + ','.join(map(str, ids))]))
        if floor['id'] == 2 and ids[0] == 4358:
            # The DSA south frame is backed by the continuous PM-完成面7219
            # and its rounded ends. The same room explicitly requires 六面射线
            # 防护 / 铅防护; retain that full existing protective wall thickness.
            measured[-1]['radiationProtection'] = True
            measured[-1]['evidence'].append('六面射线防护、铅防护；PM-完成面7218–7220连续内衬保留')

    # 建筑16卫生间分隔线两侧的框线在同一点相接，不生成重叠的双竖框。
    merged = []
    for window in measured:
        previous = next((w for w in merged if math.dist(w['b'], window['a']) < .002
                         and w['type'] == window['type'] and abs(w['depth'] - window['depth']) < .002), None)
        if previous:
            previous['b'] = window['b']
            previous['evidence'] += window['evidence'][1:]
        else:
            merged.append(window)

    if floor['id'] == 2:
        # 建筑15 CURTWALL17938–17941: the four sloping faces join the
        # already recovered 900 mm-sill injection-room screen at its west end.
        merged.append(dict(a=(11.3538, 17.2254), b=(11.8448, 16.7386), depth=.1814,
                            frameDepth=.0605, low=.9, type='glass', outside=True,
                            frameCorners={'b': 'injection-west'},
                            evidence=['建筑15', '注射间900mm窗台玻璃连续斜回折；CURTWALL17938–17941']))

    open_windows = [w for w in merged if not w.get('radiationProtection')]
    patches = [LineString([w['a'], w['b']]).buffer(w['depth'] / 2 + .004, cap_style=2) for w in open_windows]
    # Retain the explicitly requested low fixed glass beside the 1F entrance.
    # Extend its neighbouring missing bay without replacing that entry design
    # with a normal raised sill or overlaying two glass/frame assemblies.
    protected = [w for w in floor['windows'] if w['outside'] and w.get('low', 1) < .1]
    separated = []
    for window in merged:
        axis = LineString([window['a'], window['b']])
        intervals = [(0, axis.length)]
        for fixed in protected:
            fixed_axis = LineString([fixed['a'], fixed['b']])
            if not axis.buffer(.012, cap_style=2).covers(fixed_axis):
                continue
            a, b = sorted(axis.project(Point(p)) for p in (fixed['a'], fixed['b']))
            intervals = [(x, y) for start, end in intervals for x, y in
                         [(start, min(end, a)), (max(start, b), end)] if y - x > .05]
        separated += [dict(window, a=tuple(axis.interpolate(a).coords[0]),
                           b=tuple(axis.interpolate(b).coords[0])) for a, b in intervals]
    merged = separated
    axes = union_all([LineString([w['a'], w['b']]).buffer(.012, cap_style=2) for w in merged])
    floor['windows'] = [w for w in floor['windows']
                        if not axes.covers(LineString([w['a'], w['b']]))]
    floor['windows'] += [{**w, 'a': [round(v, 4) for v in w['a']],
                         'b': [round(v, 4) for v in w['b']]} for w in merged]

    # The old first-pair detector displaced the injection return toward its
    # inner frame, then expanded that 60 mm symbol into 180 mm masonry.
    # Clear that exact synthetic footprint too; a symmetric enlargement of
    # every window would incorrectly cut neighbouring source cross walls.
    discarded = floor.pop('_discardedGlazing', [])
    restored_axes = union_all([LineString([w['a'], w['b']]).buffer(.13, cap_style=2).buffer(.02, join_style=2)
                               for w in open_windows])
    legacy_cuts = [LineString([w['a'], w['b']]).buffer(w['depth'] / 2 + .004, cap_style=2)
                   for w in discarded if restored_axes.covers(LineString([w['a'], w['b']]))]
    cutout = union_all([*patches, *legacy_cuts])
    if floor['id'] == 2:
        # The join of CURTWALL17938–17941 / 17945–17948 is all frame, with
        # no WALL or COLUMN path at the bend. Remove the isolated wedge of
        # synthetic wall left outside the two square-ended opening cuts.
        cutout = cutout.union(box(11.745, 16.620, 11.836, 16.713))
    walls = []
    for polygon in floor['walls']:
        shape = Polygon(polygon[0], polygon[1:])
        walls += encode_cut_walls(shape.difference(cutout)) if shape.intersects(cutout) else [polygon]
    floor['walls'] = walls
    return floor
