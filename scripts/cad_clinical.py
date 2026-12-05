"""建筑15: measured clean-room faces omitted by the general masonry pairing.

The surgical outline is on layer 0, and the DSA outline on PM-完成面.
Keep the original structural faces, openings and columns. Fill only the
space between their centre lines and these room-side finished faces.
"""
import math

from shapely import set_precision

from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union


ROOMS = [
    dict(id='or', name='急诊手术室', layer='0', curves=[5194, 22959, 22957, 22954],
         faces=[5193, 5195, 22958, 22956], paths=[5193, 5194, 5195, *range(22950, 22961)],
         axes=[-.030, 24.691, 6.000, 31.001]),
    dict(id='dsa', name='DSA', layer='PM-完成面', curves=[23197, 23200, 7218, 7220],
         faces=[23199, 23196, 7217, 7219], paths=[*range(7217, 7222), *range(23196, 23202)],
         axes=[14.402, 35.399, 21.300, 43.720]),
]


def restore_clinical_rooms(page, number, wall, columns, doors, windows, rooms, soffit, metres, encode):
    if number != 2:
        return wall, rooms, soffit, []
    drawings = page.get_drawings()
    result = []
    for definition in ROOMS:
        paths = {i: drawings[i] for i in definition['paths']}
        for i in definition['curves']:
            assert paths[i]['layer'] == definition['layer'] and paths[i]['items'][0][0] == 'c', i
        north, west, east, south = [paths[i]['items'][-1] for i in definition['faces']]
        left, right = metres(west[1])[0], metres(east[1])[0]
        top, bottom = metres(north[1])[1], metres(south[-1])[1]
        curve = drawings[definition['curves'][0]]['items'][0]
        raw = [metres(p) for p in curve[1:]]
        radius = abs(raw[0][0] - raw[-1][0])
        # The CAD's straight/cubic endpoints differ by up to 6 mm. Weld
        # them onto the measured straight faces while retaining the radius.
        ring = []
        for cx, cz, start in [(left + radius, top + radius, math.pi),
                              (right - radius, top + radius, -math.pi / 2),
                              (right - radius, bottom - radius, 0),
                              (left + radius, bottom - radius, math.pi / 2)]:
            ring += [(cx + radius * math.cos(start + j * math.pi / 64),
                      cz + radius * math.sin(start + j * math.pi / 64)) for j in range(33)]
        inner = Polygon(ring)
        assert inner.is_valid and inner.area > 25
        axis_box = box(*definition['axes'])
        raw_fill = axis_box.difference(inner)
        portal_data, cuts = [], []
        for kind, items in [('door', doors), ('window', windows)]:
            for item in items:
                a, b = item['a'], item['b']
                x, z = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2
                dx, dz = b[0] - a[0], b[1] - a[1]
                length = math.hypot(dx, dz)
                if abs(dx) > length * .999 and left < x < right:
                    side = 'north' if abs(z - top) < .60 else 'south' if abs(z - bottom) < .60 else None
                    face = top if side == 'north' else bottom
                    offset = (face - z) * dx / length
                elif abs(dz) > length * .999 and top < z < bottom:
                    side = 'west' if abs(x - left) < .60 else 'east' if abs(x - right) < .60 else None
                    face = left if side == 'west' else right
                    offset = -(face - x) * dz / length
                else:
                    continue
                if side is None:
                    continue
                strip = LineString([a, b]).buffer(.65, cap_style=2)
                cuts.append(strip)
                lining = unary_union([LineString([a, b]).buffer(item['depth'] / 2, cap_style=2),
                                      raw_fill.intersection(strip)]).difference(columns)
                portal_data.append(dict(kind=kind, a=list(a), b=list(b), wall=side,
                                        finishOffset=round(offset, 5), depth=item['depth'], lining=encode(lining)))
        fill = raw_fill.difference(unary_union([columns, *cuts]))
        wall = wall.union(fill)
        # Update only the room cells touching this recovered inner layer.
        rooms = [room.difference(fill).simplify(.0005, preserve_topology=True)
                 if room.intersects(fill) else room for room in rooms]
        soffit = soffit.difference(inner)
        evidence = []
        for i, path in paths.items():
            items = [[item[0], *[[round(v, 5) for v in metres(p)] for p in item[1:]]]
                     for item in path['items'] if item[0] in ('l', 'c')]
            evidence.append(dict(path=i, layer=path['layer'], items=items))
        samples = []
        for side, a, b in [('north', (right - 1, top - .65), (right - 1, top + .01)),
                            ('east', (right - .01, top + 2), (right + .65, top + 2)),
                            ('south', (right - 1, bottom - .01), (right - 1, bottom + .65)),
                            ('west', (left - .65, bottom - 1.5), (left + .01, bottom - 1.5))]:
            section = wall.intersection(LineString([a, b]))
            samples.append(dict(wall=side, a=list(a), b=list(b), thickness=round(section.length, 5)))
        result.append(dict(id=definition['id'], name=definition['name'],
                           bounds=[round(v, 5) for v in (left, top, right, bottom)],
                           radius=round(radius, 5), inner=encode(inner)[0], addedWalls=encode(fill),
                           openings=portal_data, wallSamples=samples, source=evidence,
                           evidence=['建筑15', '原洁净完成面直线及圆弧；原门窗、结构柱保留'],
                           endpointWeldTolerance=.006, ceilingCove=.16, floorCove=.075,
                           verticalCovePreview='墙顶/墙地圆弧按用户要求补全，平面图未提供竖向剖面半径'))
    # Finished faces can coincide with original column edges after the
    # model's 1 mm encoding. Snap as valid topology before serializing, so
    # a sub-millimetre notch does not become a self-touching polygon ring.
    wall = set_precision(wall, .001)
    return wall, rooms, soffit, result
