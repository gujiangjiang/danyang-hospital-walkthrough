#!/usr/bin/env python3
"""Align the 2019 ward plans with the newer podium CAD and build shell data."""

import argparse
import hashlib
import json
import math
from pathlib import Path

import fitz
from shapely import set_precision, union_all
from shapely.geometry import LineString, MultiPoint, Polygon, box
from shapely.geometry.polygon import orient

from scripts.cad.extract.floor_plans import ROOT, encode, points, polies, span_box

# Metres per PDF point and PDF origin, fitted to shared COLUMN centres on
# the 7.2 m by 8.7 m bays of 建筑14–16. The old sheets are not dimensioned.
REGISTRATION = {
    '-1F': (.03725997, 369.117, 524.251),
    '4F': (.03760731, 376.641, 266.535),
    '5F-14F': (.03726485, 369.145, 443.325),
    '15F': (.03726485, 369.145, 443.325),
    '16F': (.03726485, 369.145, 443.325),
}

# Newer 2–3F outline and measured wall faces around the surviving east end.
# The two old northeast elevator shafts were farther north of this outline.
EAST_END = [
    (63.122, 5.19), (65.132, 5.19), (65.132, 6.354), (66.102, 6.354),
    (66.102, 14.52), (65.22, 14.52), (65.22, 15.72), (60.046, 15.72),
]
WEST_WALL = 5.878
WEST_CORNER = [(16.387, 22.602), (9.446, 15.688), (WEST_WALL, 15.688)]
SOUTH = 24.72
SLOT = (31.202, 22.74, 38.401, SOUTH)
WALL = .24
BASEMENT_STOPS = {'DT3', 'DT5', 'JZ1', 'JZ2'}

# The shaft beside the west stair is drawn through 16F on the 2019 plans.
# Use the registered north return for its outside faces and keep the shared
# south wall to z=.116. The inner faces come from the 16F WALL vectors.
NORTHWEST_FLUE = box(15.567, -1.308, 16.919, .116)
NORTHWEST_FLUE_OPENING = box(15.819, -1.081, 16.677, -.124)

# The west tower wall has three separate lights toward its north end.
# Around the southwest corner, the short face has one narrow window, and the
# long chamfer has two wide openings separated by a solid pier.
WEST_PHOTO_WINDOWS = [
    ('west-north', (WEST_WALL, 2.85), (WEST_WALL, 4.45), 2),
    ('west-middle', (WEST_WALL, 5.85), (WEST_WALL, 7.45), 2),
    ('west-south', (WEST_WALL, 8.85), (WEST_WALL, 10.45), 2),
    ('southwest-short', (6.78, 15.688), (8.58, 15.688), 2),
    ('southwest-diagonal-west', (10.899, 16.957), (13.140, 19.171), 3),
    ('southwest-diagonal-east', (13.730, 19.755), (16.077, 22.074), 3),
]


def shape(polygons):
    return union_all([Polygon(ring, holes) for ring, *holes in polygons])


def contours(court):
    def ward(north):
        # The old west lift annex is omitted at the straight 4F wall.
        return Polygon([(WEST_WALL, -.124), *north, *EAST_END,
                        (53.31, 22.458), (53.31, SOUTH), (16.387, SOUTH),
                        *WEST_CORNER])

    # The photo shows six window bays east of the shallow north-facing step.
    # Its corner lies between the 40.1975 and 43.8 m window axes.
    flue_west, flue_north, flue_east, _ = NORTHWEST_FLUE.bounds
    flue_return = [(flue_west, -.124), (flue_west, flue_north)]
    typical = ward([*flue_return, (42.091, flue_north),
                    (42.091, -.475), (63.122, -.475)])
    # The photo shows the 15F rear wall inboard of the standard wards.
    # Keep the shaft on the original line when the main wall sets back.
    fifteen = ward([*flue_return, (flue_east, flue_north), (flue_east, .475), (63.122, .475)])
    west16 = Polygon([(flue_east, flue_north), (flue_east, 5.88), (WEST_WALL, 5.88),
                      (WEST_WALL, -.124), *flue_return])
    east16 = Polygon([(33.84, 1.55), (63.122, 1.55), *EAST_END,
                      (60.046, 14.517), (33.84, 14.517)])
    # Align the basement's west wall and shoulder with the wards; the old
    # shaft/lobby outline does not extend the revised basement westwards.
    basement = Polygon([(WEST_WALL, -.124), (16.81, -.124),
                        (16.81, .516), (63.122, .516), *EAST_END,
                        (53.324, 23.561), (16.387, 23.561), *WEST_CORNER])
    x, z, right, south = SLOT
    slot = box(x, z, right, south + .05)
    return [('-1F', [0], basement),
            ('4F', [4], typical.difference(court)),
            ('5F-14F', [5, 6], typical.difference(court)),
            ('5F-14F', list(range(7, 15)), typical.difference(slot.union(court))),
            ('15F', [15], fifteen.difference(slot.union(court))),
            ('16F', [16], west16.union(east16))]


def columns(page, sheet, footprint, podium_columns):
    scale, origin_x, origin_z = REGISTRATION[sheet]
    fills = []
    for drawing in page.get_drawings():
        if drawing['layer'] != 'COLUMN' or not drawing.get('fill'):
            continue
        points = {((p.x - origin_x) * scale, (p.y - origin_z) * scale)
                  for item in drawing['items'] if item[0] == 'l' for p in item[1:]}
        column = MultiPoint(sorted(points)).convex_hull
        if column.geom_type != 'Polygon' or not .035 < column.area < 2.5:
            continue
        # Snap matching axes to the newer survey. Keep the outline on the
        # old sheet where the column section actually differs.
        centre = column.centroid
        match = min(podium_columns, key=lambda p: p.centroid.distance(centre))
        if centre.distance(match.centroid) < .1 and column.symmetric_difference(match).area < .12:
            column = match
        if footprint.buffer(.12).covers(column.centroid):
            fills.append(column.intersection(footprint))
    return set_precision(union_all(fills), .001)


def ward_windows(footprint, columns, podium, top):
    standard = [w for w in podium[2]['windows'] if w.get('outside') and w['type'] == 'window']
    north = [w for w in standard if w['a'][1] < -1 and w['b'][1] < -1]
    south = [w for w in standard if 24.5 < w['a'][1] == w['b'][1] < 24.7 and math.dist(w['a'], w['b']) < 3]
    # Where the lower podium extends farther south, use the same opposite bay
    # on the column grid. The 3F double-wide south opening spans two such bays.
    south += [w for w in north if w['a'][0] < 38 and not any(abs(w['a'][0] - s['a'][0]) < .02 for s in south)]
    openings = []

    for polygon in polies(footprint):
        polygon = orient(polygon, sign=-1)
        for ring in [polygon.exterior, *polygon.interiors]:
            for a, b in zip(ring.coords, ring.coords[1:]):
                edge = LineString([a, b])
                if edge.length < .9:
                    continue
                x, z = a
                # Do not project the podium's continuous west window or its
                # small courtyard apertures onto these photographed tall faces.
                if a[0] == b[0] == WEST_WALL or (max(x, b[0]) <= 16.45 and min(z, b[1]) >= 15.6):
                    continue
                if a[1] == b[1] and z in (-1.308, -.475, .475, 1.55):
                    candidates = north
                elif a[1] == b[1] and z in (SOUTH, SLOT[1]):
                    candidates = south
                else:
                    candidates = [w for w in standard if edge.distance(LineString([w['a'], w['b']])) < .4]

                narrowed = top and a[1] == b[1] == 1.55
                southeast = a == (53.31, 22.458) and b == EAST_END[-1]
                for w in candidates:
                    ax, az = w['a']
                    bx, bz = w['b']
                    width = math.dist(w['a'], w['b'])
                    if abs((bx - ax) * (b[1] - z) - (bz - az) * (b[0] - x)) > width * edge.length * .015:
                        continue
                    at = ((ax + bx - 2 * x) * (b[0] - x) + (az + bz - 2 * z) * (b[1] - z)) / (2 * edge.length)
                    projected_width = min(width, 1.26) if narrowed else width
                    if southeast:
                        # Keep the two surveyed axes. The photo shows three
                        # lights per opening and masonry between the groups.
                        projected_width = 3.80 if width < 4.30 else 4.10
                    left, right = at - projected_width / 2, at + projected_width / 2
                    if not .10 < left < right < edge.length - .10:
                        continue
                    p, q = [edge.interpolate(distance).coords[0] for distance in (left, right)]
                    solid = span_box(p, q, .55).intersection(columns)
                    if solid.area > .025:
                        continue
                    p, q = points([p, q])
                    opening = {'a': p, 'b': q, 'panes': 2 if narrowed else math.ceil(width / 1.30),
                               'sill': 1.19 if narrowed else .86, 'head': 2.52,
                               'source': w['evidence'][0], 'axis': [w['a'], w['b']]}
                    if southeast:
                        bay = 'west' if width < 4.30 else 'east'
                        opening.update(id=f'southeast-diagonal-{bay}', panes=3, source='建筑16窗轴及东南实拍')
                    openings.append(opening)
    perimeter = footprint.boundary.buffer(.002)
    for name, a, b, panes in WEST_PHOTO_WINDOWS:
        if not perimeter.covers(LineString([a, b])):
            continue  # The partial 16F outline only contains the northern light.
        assert span_box(a, b, .62).intersection(columns).area < .005, name
        openings.append({'a': list(a), 'b': list(b), 'panes': panes, 'sill': .86, 'head': 2.52,
                         'source': '西南及西北实拍', 'id': name})
    if not top:
        # The photo shows blank folds adjoining the wide east window. The
        # narrow light is on the next north wall, set back to z=5.19. Its east
        # jamb stops short of the column by the x=65.132 return.
        openings.append({'a': [64.58, 5.19], 'b': [63.58, 5.19], 'panes': 2,
                         'sill': .86, 'head': 2.52, 'source': '东北实拍', 'id': 'northeast-small'})
    return openings


def wall_band_data(wall, openings):
    heights = sorted({0, *[w[h] for w in openings for h in ('sill', 'head')]})
    bands = []
    for low, high in zip(heights, heights[1:] + [None]):
        cuts = union_all([span_box(w['a'], w['b'], .62) for w in openings if w['sill'] <= low < w['head']])
        bands.append({'low': low, 'high': high, 'polygons': encode(set_precision(wall.difference(cuts), .001))})
    return bands


def shaft(lift):
    # The opening clears the moving cabin and matches Car.buildLanding.
    x, z = lift['front']
    nx, nz = lift['normal']
    left, north, right, south = lift['bounds']
    depth = (right - left if nx else south - north) + .31
    width = max(lift['width'] + .23, (south - north if nx else right - left) + .10)
    opening = span_box((x + nx * .05, z + nz * .05), (x - nx * (depth + .055), z - nz * (depth + .055)), width + .14)
    half = lift['width'] / 2 + .035
    door = span_box((x - nz * half, z + nx * half), (x + nz * half, z - nx * half), .62)
    return opening, door


def spare_rooms():
    # Former DT1/DT2 and DT4 positions next to the patient lobby on -1F.pdf.
    return [
        ('西侧备用房间', box(35.18, 9.78, 38.07, 13.85), [(38.07, 11.15), (38.07, 12.4)]),
        ('东南备用房间', box(43.42, 12.53, 45.18, 14.14), [(43.42, 12.74), (43.42, 13.93)]),
    ]


def stair_opening(stair):
    return Polygon(stair['enclosures'][2]).intersection(box(stair['start'], -8, 70, 45))


def stair_core(stair):
    inner = Polygon(stair['enclosures'][2])
    x, north, _, south = stair['bounds']
    z = (north + south) / 2
    door = [(x, z - .535), (x, z + .535)]
    return inner.buffer(.14, join_style=2).difference(inner), door


def basement_roof(podium, basement):
    above = union_all([Polygon(p[0]) for p in podium[0]['structureSlab']])
    return encode(set_precision(basement.difference(above), .001), .005)


def podium_connections(podium, fourth_floor, shafts, stairs):
    all_wells = union_all([opening for opening, _ in shafts.values()])
    basement_wells = union_all([shafts[key][0] for key in sorted(BASEMENT_STOPS)])
    cuts = []
    for floor in podium:
        lower = basement_wells if floor['id'] == 1 else all_wells
        cuts.append({key: encode(set_precision(shape(floor[key]).difference(wells), .001))
                     for key, wells in [('structureSlab', lower), ('soffit', all_wells)]})
    terrain = union_all([*[Polygon(p['groundCut']) for p in podium[0]['exteriorAccess']],
                         *[stair_opening(s) for s in stairs if s.get('firstFloor', 0) == 0], basement_wells])
    roof = shape(podium[2]['terraceRoofs']).difference(fourth_floor)
    return {'podiumCuts': cuts, 'terrainCuts': encode(set_precision(terrain, .001)),
            'podiumRoof': encode(set_precision(roof, .001), .005)}


def align_stair_end_walls(data, stairs):
    """Give B1/4F shared wall thickness to one measured stair enclosure.

    The old frame's 300 mm north wall reaches z=.176 inside LT2's .120
    clear face; DT5's north shaft wall also overlaps its south enclosure.
    Keep the rest of those walls behind the new 140 mm lining, including
    their external faces. Save the registered source for repeatable updates.
    """
    for profile in data['profiles']:
        if profile['floors'] not in ([0], [4]):
            continue
        index = 0 if profile['floors'] == [0] else 2
        ends = [s for s in stairs if s['id'] in data['towerStairs']]
        inner = union_all([Polygon(s['enclosures'][index]) for s in ends])
        outer = inner.buffer(.14, join_style=2)
        source = profile.setdefault('endStairReference',
                                    {key: profile[key] for key in ('bands', 'cores', 'columns')})
        for key in ('bands', 'cores'):
            profile[key] = [{**band, 'polygons': encode(set_precision(shape(band['polygons']).difference(outer), .001), .004)}
                            for band in source[key]]
        profile['columns'] = encode(set_precision(shape(source['columns']).difference(outer), .001), .004)
        doorways = []
        for stair in ends:
            x, north, _, south = stair['bounds']
            z = (north + south) / 2
            doorways.append(span_box((x, z - .525), (x, z + .525), .55))
        profile['endStairWalls'] = encode(set_precision(outer.difference(inner).difference(union_all(doorways)), .001))
    return data


def extract(pdf_dir, podium):
    court = Polygon(podium[0]['court'])
    refs, profiles, roofs = {}, [], {}
    podium_columns = [Polygon(ring, holes) for ring, *holes in podium[2]['columns']]
    stairs = json.loads((ROOT / 'src/data/config/stairs.json').read_text())
    tower_stairs = [s for s in stairs if s['id'] != 'LT3']
    stair_cuts = union_all([stair_opening(s) for s in tower_stairs])
    stair_walls, stair_doors = zip(*(stair_core(s) for s in tower_stairs))
    lifts = podium[0]['lifts']
    shafts = {lift['id']: shaft(lift) for lift in lifts}
    stops = {key: ([0] if key in BASEMENT_STOPS else []) + list(range(1, 16 if key.startswith('JZ') else 17))
             for key in shafts}
    traced = contours(court)
    by_floor = {n: profile for _, floors, profile in traced for n in floors}
    x, z, right, south = SLOT
    slot = box(x, z, right, south + .05)
    for sheet, floors, profile in traced:
        basement = floors == [0]
        file = pdf_dir / f'{sheet}.pdf'
        if sheet not in refs:
            refs[sheet] = {'sha256': hashlib.sha256(file.read_bytes()).hexdigest(),
                           'registration': REGISTRATION[sheet]}
        assert profile.is_valid and (basement or profile.intersection(court).area < .001), floors
        with fitz.open(file) as pdf:
            fills = columns(pdf[0], sheet, profile, podium_columns)
        wall = profile.difference(profile.buffer(-(.30 if basement else WALL), join_style=2))
        lift_ids = [key for key in shafts if floors[0] in stops[key]]
        wells, lift_portals = zip(*(shafts[key] for key in lift_ids))
        portals = list(lift_portals)
        assert all(profile.buffer(.01).covers(well) for well in wells), floors
        cuts = union_all(wells)
        if not basement:
            assert profile.covers(NORTHWEST_FLUE), floors
            wall = wall.union(NORTHWEST_FLUE).difference(NORTHWEST_FLUE_OPENING)
            cuts = cuts.union(NORTHWEST_FLUE_OPENING)
        shaft_walls = union_all([well.buffer(.16, join_style=2).difference(well) for well in wells]).difference(cuts)
        spare, room_walls = [], []
        if basement:
            for name, room, door in spare_rooms():
                room_walls.append(room.buffer(.15, join_style=2).difference(room))
                portals.append(span_box(*door, .55))
                spare.append({'name': name, 'polygon': encode(room)[0]})
        reserve = union_all(room_walls)
        if floors[0] >= 5:
            reserve = reserve.union(union_all(stair_walls))
            portals += [span_box(*door, .55) for door in stair_doors]
        core = shaft_walls.union(reserve).intersection(profile).difference(wall).difference(cuts)
        core_low = core.difference(union_all(portals))
        exposed_columns = fills.difference(wall.union(core).union(cuts))
        slab = profile if basement else profile.difference(cuts.union(stair_cuts))
        windows = [] if basement else ward_windows(profile, exposed_columns, podium, floors == [16])
        profiles.append({'floors': floors, 'reference': sheet,
                         'footprint': encode(set_precision(profile, .001)),
                         'slab': encode(set_precision(slab, .001)),
                         'columns': encode(set_precision(exposed_columns, .001), .015),
                         'windows': windows, 'bands': wall_band_data(wall, windows),
                         'cores': [{'low': 0, 'high': 2.42, 'polygons': encode(set_precision(core_low, .001), .004)},
                                   {'low': 2.42, 'high': None, 'polygons': encode(set_precision(core, .001), .004)}],
                         'lifts': lift_ids, 'spareRooms': spare})
        for n in floors:
            if n == 0:
                roofs[n] = basement_roof(podium, profile)
                continue
            elif n == 16:
                above = Polygon()
            else:
                above = by_floor[n + 1]
            roof = profile.difference(above)
            if n == 6:
                roof = roof.difference(slot)
            elif n == 16:
                roof = roof.difference(NORTHWEST_FLUE_OPENING)
            roofs[n] = encode(set_precision(roof, .001), .005)
    return {'sources': refs, 'profiles': profiles, 'roofs': roofs,
            'liftStops': stops, 'towerStairs': [s['id'] for s in tower_stairs], 'stairDoors': stair_doors,
            **podium_connections(podium, by_floor[4], shafts, stairs),
            'slotHead': encode(set_precision(by_floor[6].difference(by_floor[6].buffer(-WALL, join_style=2))
                                            .intersection(slot), .001)),
            'southRecess': {'a': [SLOT[0], SOUTH], 'b': [SLOT[2], SOUTH], 'back': SLOT[1], 'floors': [7, 15]}}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument('--pdf-dir', type=Path, help='Folder containing the 2019 reference drawings')
    mode.add_argument('--podium-only', action='store_true', help='Refresh the lower slab, roof and shaft cuts from the current plan')
    parser.add_argument('--plan', type=Path, default=ROOT / 'src/data/generated/plan-data.json')
    parser.add_argument('--output', type=Path, default=ROOT / 'src/data/generated/ward-structure.json')
    args = parser.parse_args()
    podium = json.loads(args.plan.read_text())['floors']
    if args.podium_only:
        data = json.loads((ROOT / 'src/data/generated/ward-structure.json').read_text())
        stairs = json.loads((ROOT / 'src/data/config/stairs.json').read_text())
        shafts = {lift['id']: shaft(lift) for lift in podium[0]['lifts']}
        by_floor = {id: profile for _, ids, profile in contours(Polygon(podium[0]['court'])) for id in ids}
        data.update(podium_connections(podium, by_floor[4], shafts, stairs))
        data['roofs']['0'] = basement_roof(podium, by_floor[0])
    else:
        data = extract(args.pdf_dir, podium)
    data = align_stair_end_walls(data, json.loads((ROOT / 'src/data/config/stairs.json').read_text()))
    args.output.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')
    for profile in data['profiles']:
        print(f'{profile["floors"]}: {shape(profile["footprint"]).area:.1f} m² · {len(profile["columns"])}柱')


if __name__ == '__main__':
    main()
