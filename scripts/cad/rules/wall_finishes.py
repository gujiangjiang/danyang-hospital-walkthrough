"""Recover measured courtyard faces and finish short exterior window returns.

Keep the CAD column, window and original wall strokes. A short masonry end
cap can stop before its diagonal face meets the neighbouring column face;
the preview finish closes only that small recess, without widening a bay.
"""

import math

from shapely import union_all
from shapely.geometry import LineString, Point, Polygon, box
from scripts.cad.geometry import encode


def hot_water_joint(paths, metres):
    # 建筑16 WALL4062/41565 share a straight corridor face beside 开水 M10.
    # Pairing the shorter rear edges left a triangular void under the T-wall
    # (WALL4102/4103). Trace the whole door-side band from the actual faces.
    wall, jamb = (paths[i] for i in (4062, 41565))
    assert wall['layer'] == jamb['layer'] == 'WALL'
    left, back = metres(wall['items'][0][2])
    cross_left, _ = metres(wall['items'][0][1])
    _, front = metres(wall['items'][2][2])
    right, _ = metres(jamb['items'][0][2])
    cross_right, _ = metres(jamb['items'][2][2])
    assert math.dist(metres(wall['items'][2][2]), metres(jamb['items'][0][1])) < .002
    return box(left, back, right, front).union(box(cross_left, back - .004, cross_right, back + .004))


def restore_interior_wall_joints(floor, page, metres):
    # Short profiles traced from the original faces; some overlap the adjoining
    # extracted runs by a few millimetres to give the rendered wall one outline.
    # The DT2 cut is deeper than the installed doors. Its outside edge nicks
    # the pier cap (建筑14 WALL1628 / 建筑15–16 WALL2506) beyond the lift trim.
    patches = [box(38.382, 12.150, 38.468, 12.184)]
    if floor['id'] == 1:
        patches += [
            box(1.354, 11.709, 1.456, 11.812),  # 建筑14 DOOR19841至WALL-增加19790，妇产科值班室
            box(59.875, 3.204, 60.118, 3.387),  # WALL1778/1779、2855、2870，M1523北门垛
            box(-.360, 3.179, -.118, 3.425),  # WALL1944/1959，摆药室西北窗墙接柱
            # WALL-增加15701/52328/52329: north jamb of the staff rest room.
            box(29.508, 9.004, 29.688, 9.246),
        ]
    elif floor['id'] == 2:
        patches += [
            box(23.946, 3.996, 24.048, 4.111),  # 建筑15 WALL-增加6945/7183，M9123门垛
            box(61.705, 11.007, 61.887, 11.189),  # WALL3942/3943、4267–4269，检验科值班M1023
            # WALL4270/4289 and WALL3806/3912/4256: unequal jamb faces end
            # in a cross wall. Closing the U strokes diagonally left wedges.
            box(62.890, 11.010, 63.140, 11.190),
            box(61.709, 5.609, 61.887, 5.791),
            # WALL-增加4778/4858: 330 mm solid jamb between two clinical doors.
            box(3.810, 32.982, 3.992, 33.312),
            # The open-leaf strip was removed by the courtyard glazing pass.
            # WALL-增加17903 and WALL23293 still form a solid FC甲1 end return.
            box(16.398, 26.589, 16.844, 26.691),
            # UPS: WALL17081 cap at FM甲1023 joins WALL3930 and WALL-增加16930/31.
            Polygon([(56.240, 10.969), (56.417, 10.969), (56.417, 11.062), (56.527, 11.172),
                     (56.460, 11.358), (56.350, 11.248), (56.240, 11.358), (56.130, 11.129), (56.240, 11.019)]),
            # 注射间：WALL3710至WALL-增加4516/31453/31454的折回，止于外窗前。
            Polygon([(10.820, 16.706), (11.134, 16.706), (11.134, 16.891), (11.015, 16.891),
                     (11.087, 16.963), (10.890, 16.963)]),
        ]
    else:
        patches += [
            hot_water_joint(page.get_drawings(), metres),
            # 建筑16 WALL4690/4717/4744–4747，M6南门垛与原斜墙相接。
            Polygon([(56.087, 11.235), (56.489, 11.235), (56.489, 11.418), (56.162, 11.418)]),
            # WALL4750/4751/4753 meet the continuous diagonal enclosure
            # between WINDOW2282 and WINDOW4805, as on 建筑14 WALL2839.
            Polygon([(56.307, 18.929), (56.497, 18.929), (56.502, 18.923), (56.671, 19.093),
                     (56.257, 19.507), (56.087, 19.338), (56.176, 19.249), (56.176, 19.150),
                     (56.307, 19.152)]),
            # WALL2747/4333 share a face just 8 mm past COLUMN2192.
            box(27.712, 35.493, 27.720, 35.718),
            # WALL35927/35928 span the gap between WALL33451 and WALL3979.
            Polygon([(10.522, 16.678), (10.808, 16.679), (10.894, 16.765),
                     (10.792, 17.007), (10.706, 16.921), (10.522, 16.921)]),
            box(54.252, 14.320, 54.262, 14.418),  # WALL4702/4703，卫生间墙角
        ]
    for patch in patches:
        join_wall_patch(floor, patch)
    align_lobby_wall_feet(floor)
    if floor['id'] == 2:
        # WALL4254/4255 reach the COLUMN2072/73 north face at different
        # stations. Continue both measured lines, removing the false step
        # inside the changing room as well as closing the corridor-side notch.
        join_wall_patch(floor, Polygon([(53.208, 14.050), (53.548, 14.050), (53.696, 13.902), (53.516, 13.742)]),
                        trim=Polygon([(53.548, 14.050), (53.722, 13.876), (53.789, 13.943), (53.682, 14.050)]))
        # WALL4255 and WALL3931 share the corridor face up to the west
        # M1023 jamb of 东侧急诊值班. Remove the millimetre jog where the
        # column patch meets that wall, stopping on the original jamb return.
        a, b = (53.208, 14.050), (53.992, 13.267)
        join_wall_patch(floor, Polygon([a, b, (54.004, 13.279), (53.238, 14.050)]),
                        trim=Polygon([a, b, (53.980, 13.255), (53.178, 14.050)]))
    elif floor['id'] == 3:
        # At the corresponding east corridor in 建筑16, WALL4676/4710
        # continue on the same plane beside the shaft. The paired runs left
        # a 4 mm jog at their joint; keep the actual setback at COLUMN2254.
        join_wall_patch(floor, Polygon([(53.213, 14.114), (54.822, 12.505),
                                        (54.842, 12.505), (53.233, 14.114)]))


def align_lobby_wall_feet(floor):
    # 建筑14 COLUMN1278/1334 and WALL3258/3259/3337/3762; 建筑15
    # COLUMN2010/2060 and WALL22532/23206: the common west face is x=34.70899.
    # The east side likewise shares x=48.97951 (WALL1550 / 2314, 31766).
    # Wall pairing and column rings were rounded separately. Bring the wall
    # edge onto the retained column plane; the east/west opening axes stay put.
    if floor['id'] == 1:
        runs = [(34.708, 23.190, 34.719, 23.389), (34.708, 24.388, 34.719, 24.808),
                (34.708, 25.210, 34.719, 26.010), (34.708, 26.192, 34.719, 29.422),
                (48.969, 25.210, 48.980, 29.422)]
    elif floor['id'] == 2:
        runs = [(34.708, 23.190, 34.719, 24.870), (34.708, 25.268, 34.719, 29.392),
                (48.969, 22.392, 48.980, 24.672), (48.969, 25.268, 48.980, 29.392)]
    else:
        return
    for bounds in runs:
        join_wall_patch(floor, box(*bounds))


def restore_courtyard_column_jamb(floor, page, metres):
    # FC甲5: the oblique masonry end is on WALL, its glass/secondary steel
    # frame is on WINDOW/WALL-增加. Wall pairing left an unsupported thin
    # blade following the secondary frame, while rounding opened the contact
    # to the existing column. Rebuild just the jamb on the measured column face.
    path_id = {1: 2967, 2: 17943, 3: 4192}[floor['id']]
    path = page.get_drawings()[path_id]
    assert path['layer'] == 'WALL' and all(op == 'l' for op, *_ in path['items'])
    inner, jamb_in, jamb_out, outer, *cap = [metres(path['items'][0][1]),
                                            *[metres(item[2]) for item in path['items']]]
    column, = [Polygon(rings[0], rings[1:]) for rings in floor['columns']
               if Polygon(rings[0], rings[1:]).distance(Point(inner)) < .002]
    face = column.bounds[0]
    # 建筑16's short outer cap is interrupted at the same 45° turn as 建筑14.
    cap_start = cap[0] if cap else outer
    outline = [(face, inner[1] + (face - inner[0])), jamb_in, jamb_out, outer,
               (face, cap_start[1] - abs(face - cap_start[0]))]
    profile = Polygon(outline)
    probe = Point(16.26, 22.34)
    jamb, = [index for index, rings in enumerate(floor['walls'])
             if Polygon(rings[0], rings[1:]).covers(probe)]
    assert profile.covers(probe)
    floor['walls'][jamb], = encode(profile)


def join_wall_patch(floor, patch, trim=None):
    affected, unchanged = [], []
    for rings in floor['walls']:
        wall = Polygon(rings[0], rings[1:])
        if wall.intersects(patch):
            affected.append(wall)
        else:
            unchanged.append(rings)
    solid = union_all([patch, *affected], grid_size=.001)
    joined = encode(solid.difference(trim, grid_size=.001) if trim is not None else solid)
    assert affected and len(joined) == 1, (floor['id'], patch.bounds)
    floor['walls'] = unchanged + joined


def restore_courtyard_wall_faces(floor, page, metres):
    """Recover original faces clipped by the nominal lightwell clearance.

    The early 75 mm inset clips real piers where the coarse court outline
    crosses their measured faces. Later paired-face/end repairs recover only
    part of those piers, leaving different recesses on each storey. Read the
    original WALL strokes independently of that clipped/snapped extract.
    Require existing masonry behind a face and the courtyard in front of it;
    window/door symbols on WALL-增加 are deliberately not masonry evidence.
    Only add missing material behind a drawn face, within its exact endpoints.
    Keep unrelated polygon rings/order, openings and all columns unchanged.
    """
    court = Polygon(floor['court'])
    walls = [Polygon(p[0], p[1:]) for p in floor['walls']]
    columns = [Polygon(p[0], p[1:]) for p in floor['columns']]
    masonry = union_all([*walls, *columns])
    protected = union_all([*columns, *[
        LineString([w['a'], w['b']]).buffer(w.get('depth', .18) / 2 + .003, cap_style=2)
        for w in [*floor['windows'], *floor['doors'], *floor['passages']]]])
    repairs = []
    for index, path in enumerate(page.get_drawings()):
        if path.get('layer') != 'WALL':
            continue
        for item in path['items']:
            if item[0] != 'l':
                continue
            a, b = metres(item[1]), metres(item[2])
            line = LineString([a, b])
            length = line.length
            if not .04 < length < 10 or line.distance(court) > .30:
                continue
            axis = [(b[j] - a[j]) / length for j in (0, 1)]
            for side in [-1, 1]:
                outward = [-axis[1] * side, axis[0] * side]
                samples = [[a[j] + (b[j] - a[j]) * t for j in (0, 1)]
                           for t in [.11, .29, .51, .73, .89]]
                valid = [at for at in samples if not protected.covers(Point(at))
                         and court.contains(Point([at[j] + outward[j] * .18 for j in (0, 1)]))
                         and masonry.covers(Point([at[j] - outward[j] * .16 for j in (0, 1)]))
                         and not masonry.covers(Point([at[j] + outward[j] * .006 for j in (0, 1)]))]
                if len(valid) < 3 or max(masonry.distance(Point(at)) for at in valid) < .004:
                    continue
                strip = Polygon([a, b, *[[p[j] - outward[j] * .16 for j in (0, 1)] for p in (b, a)]])
                patch = strip.difference(protected).difference(masonry)
                if patch.area < .0004:
                    continue
                owners = [i for i, wall in enumerate(walls)
                          if strip.intersection(wall).area > .0001]
                if len(owners) != 1:
                    # Join only the original members touched by this strip,
                    # removing internal faces at their recovered connection.
                    joined = union_all([*(walls[i] for i in owners), patch])
                    if not owners or joined.geom_type != 'Polygon' or not joined.is_valid:
                        continue
                    owner, *merged = owners
                    floor['walls'][owner] = [[list(p) for p in joined.exterior.coords[:-1]],
                                             *[[list(p) for p in ring.coords[:-1]] for ring in joined.interiors]]
                    for i in merged:
                        floor['walls'][i] = None
                else:
                    owner = owners[0]
                    joined = walls[owner].union(patch)
                    if joined.geom_type != 'Polygon' or not joined.is_valid:
                        continue
                    floor['walls'][owner] = [[list(p) for p in joined.exterior.coords[:-1]],
                                             *[[list(p) for p in ring.coords[:-1]] for ring in joined.interiors]]
                repairs.append({'source': f'WALL{index}', 'face': [a, b],
                                'addedArea': patch.area, 'maxRecess': max(masonry.distance(Point(at)) for at in valid)})
                walls = [Polygon(p[0], p[1:]) if p else Polygon() for p in floor['walls']]
                masonry = union_all([*walls, *columns])
    floor['walls'] = [p for p in floor['walls'] if p]
    if repairs:
        floor['courtyardWallRepairs'] = repairs
    return repairs


def cross(a, b):
    return a[0] * b[1] - a[1] * b[0]


def delta(a, b):
    return a[0] - b[0], a[1] - b[1]


def finish_exterior_returns(floor):
    facade = Polygon(floor['facade'][0], floor['facade'][1:])
    columns = [Polygon(p[0], p[1:]) for p in floor['columns']]
    walls = [Polygon(p[0], p[1:]) for p in floor['walls']]
    solids = union_all([*walls, *columns])
    windows = [w for w in floor['windows'] if w.get('outside') and w['type'] == 'window']
    openings = union_all([LineString([w['a'], w['b']]).buffer(w.get('depth', .18) / 2 + .004, cap_style=2)
                          for w in [*windows, *floor['doors'], *floor['passages']]])
    joints, seen = [], set()
    for window in windows:
        a, b = window['a'], window['b']
        length = math.dist(a, b)
        axis = tuple(v / length for v in delta(b, a))
        for sign in [-1, 1]:
            normal = -axis[1] * sign, axis[0] * sign
            outside = [(a[i] + b[i]) / 2 + normal[i] * (window['depth'] / 2 + .02) for i in (0, 1)]
            if facade.contains(Point(outside)):
                continue
            for end, direction in [(a, tuple(-v for v in axis)), (b, axis)]:
                jamb = [end[i] + normal[i] * window['depth'] / 2 for i in (0, 1)]
                for wall_index, polygon in enumerate(floor['walls']):
                    ring = polygon[0]
                    for i, p in enumerate(ring):
                        for step in [-1, 1]:
                            start, q = ring[(i - step) % len(ring)], ring[(i + step) % len(ring)]
                            if math.dist(start, jamb) > .008 or not .03 < math.dist(start, p) < .45:
                                continue
                            face = delta(p, start)
                            face_length = math.hypot(*face)
                            unit = tuple(v / face_length for v in face)
                            if sum(unit[j] * direction[j] for j in (0, 1)) < .9998:
                                continue
                            cap = delta(q, p)
                            if not .02 < math.hypot(*cap) < .14 or abs(sum(cap[j] * unit[j] for j in (0, 1))) > .004:
                                continue
                            if sum(cap[j] * normal[j] for j in (0, 1)) > -.015:
                                continue
                            key = wall_index, tuple(p), tuple(q)
                            if key in seen:
                                continue
                            for column_index, column in enumerate(columns):
                                if column.boundary.distance(Point(q)) > .003:
                                    continue
                                points = list(column.exterior.coords)
                                for c, d in zip(points, points[1:]):
                                    edge = delta(d, c)
                                    denominator = cross(unit, edge)
                                    if abs(denominator) < .01 or LineString([c, d]).distance(Point(q)) > .003:
                                        continue
                                    distance = cross(delta(c, p), edge) / denominator
                                    along = cross(delta(c, p), unit) / denominator
                                    if not .005 < distance < .14 or not 0 < along < 1:
                                        continue
                                    corner = [round(p[j] + unit[j] * distance, 3) for j in (0, 1)]
                                    patch = Polygon([p, corner, q])
                                    if not .0008 < patch.area < .012 or patch.intersection(solids).area > .0001:
                                        continue
                                    if patch.intersection(openings).area > 1e-7:
                                        continue
                                    # Insert into the existing ring rather than unioning the
                                    # whole floor and changing unrelated CAD rounding/order.
                                    insert = i if step == 1 else (i - 1) % len(ring)
                                    polygon[0] = ring[:insert + 1] + [corner] + ring[insert + 1:]
                                    assert Polygon(polygon[0], polygon[1:]).is_valid
                                    joints.append({'wall': wall_index, 'column': column_index,
                                                   'window': floor['windows'].index(window),
                                                   'face': [start, corner], 'return': [p, q],
                                                   'patch': [[p, corner, q]],
                                                   'evidence': [f'建筑{floor["id"] + 13}',
                                                                '外墙石材完成面拼角；原柱与窗洞保留']})
                                    seen.add(key)
                                    break
                                if key in seen:
                                    break
    if joints:
        floor['exteriorFinishJoints'] = joints
    return joints
