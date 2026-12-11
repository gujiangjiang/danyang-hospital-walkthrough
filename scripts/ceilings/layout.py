"""Generate the reflected ceiling plans from the finished CAD room cells.

    python3 -m scripts.ceilings.layout [--check]
"""

import argparse
import json
import math
from shapely import union_all
from shapely.affinity import affine_transform
from shapely.geometry import LineString, Point, Polygon, box
from scripts.shared.paths import SRC
from scripts.ceilings.corridor_layout import fill_corridor
from scripts.ceilings.geometry import PRECISION, encode, polygon, polygons
from scripts.ceilings.placements import Space
from scripts.ceilings.reference import RUNS
from scripts.ceilings.reservations import blocked_at_ceiling
from scripts.ceilings.room_layout import clinical_plan, fill_room, room_kind
from scripts.ceilings.triage_layout import split_triage

def make_floor(floor, cut, restrooms, mounts):
    number = floor['id']
    soffit = union_all([polygon(p) for p in cut['soffit']], grid_size=PRECISION)
    available = soffit
    blocked = blocked_at_ceiling(floor, mounts)
    rooms = [polygon(p) for p in floor['rooms']]
    zones = []

    def cell(at):
        return next(room for room in rooms if room.covers(Point(at)))

    def claim(name, kind, shape):
        nonlocal available
        area = available.intersection(shape, grid_size=PRECISION)
        area = union_all([p for p in polygons(area) if p.area > .16], grid_size=PRECISION)
        available = available.difference(area, grid_size=PRECISION)
        return Space(name, kind, area, blocked)

    def register(space):
        if not space.shape.is_empty:
            zones.append(space.encode())

    if number == 1:
        entrance = [d for d in floor['doors'] if d['type'] == 'entrance']
        main = max(entrance, key=lambda d: d['a'][1])
        axis = (main['a'][0] + main['b'][0]) / 2
        hall = claim('急救大厅', 'hall', cell((axis, 41.0)))
        hall.grid = [axis - .30, 40.50 - .30, .60]
        for z in [38.70, 40.50, 42.30]:
            hall.add('panel', axis, z, .60, .60, required=True)
            for dx in [2.4, 4.8, 7.2]:
                hall.pair('panel', axis, z, dx, 0, .60, .60)
        for dx in [3.6, 6.0]:
            for kind, z in [('supply', 39.30), ('return', 41.70)]:
                hall.pair(kind, axis, z, dx, 0, .60, .60)
        for dx in [1.2, 7.2]:
            hall.pair('downlight', axis, 41.70, dx, 0, .16, .16)
        hall.pair('fresh', axis, 42.90, 3.6, 0, .60, .60)
        zones.extend(split_triage(hall.encode()))

        doors = [d for d in entrance if 29 < d['a'][1] < 31]
        axis = (min(d['a'][0] for d in doors) + max(d['b'][0] for d in doors)) / 2
        high = Space('住院部门厅 · 挑空', 'atrium', Polygon(floor['atrium']), blocked)
        high.add('chandelier', axis, 26.55, .42, .42, required=True)
        for dx in [-5.4, -3.3, -1.2, 1.2, 3.3, 5.4]:
            for z in [24.35, 28.58]:
                high.add('downlight', axis + dx, z, .19, .19, required=True)
        for dx in [-3.95, 3.95]:
            high.add('return', axis + dx, 26.55, .60, .60, required=True)
        register(high)
        lobby = claim('住院部门厅 · 接待与电梯入口', 'hall', cell((axis, 20)).intersection(box(34.75, 16.7, 49, 23.182)))
        lobby.grid = [axis - .30, 19.83 - .30, .60]
        blocked_panels = []
        for dx in [-4.8, -2.4, 0, 2.4, 4.8]:
            for z in [18.03, 19.83, 21.63]:
                if not lobby.add('panel', axis + dx, z, .60, .60):
                    blocked_panels.append((axis + dx, z))
        for dx in [-3.6, -1.2, 1.2, 3.6]:
            for kind, z in [('supply', 19.23), ('return', 21.03)]:
                lobby.add(kind, axis + dx, z, .60, .60)
        # Keep the light count when sign mounts occupy a planned panel bay.
        for target in blocked_panels:
            lobby.nearest('panel', target, .60, .60)
        register(lobby)

    if number == 3:
        office = claim('医生办公室', 'room', cell((18.10, 19.65)))
        office.grid = [17.80, 19.35, .60]
        for x in [16.30, 18.10, 19.90]:
            for z in [18.45, 20.85]:
                office.add('panel', x, z, .60, .60, required=True)
        for kind, x, z in [('supply', 16.90, 19.65), ('return', 19.30, 19.65), ('fresh', 18.10, 19.65)]:
            office.add(kind, x, z, .60, .60, required=True)
        register(office)

    for name, a, b, width in RUNS[number]:
        x, z = ((a[i] + b[i]) / 2 for i in range(2))
        length = math.dist(a, b)
        band = LineString([a, b]).buffer(width / 2, cap_style=2)
        # Some aligned runs cross the old line separating a vestibule and a
        # corridor. Include only cells reached by the spine itself.
        axis = LineString([a, b]).buffer(.10, cap_style=2)
        touched = union_all([p for p in rooms if p.intersection(axis).area > .12])
        area = claim(name, 'corridor', band.intersection(touched)).shape
        angle = math.atan2(b[1] - a[1], b[0] - a[0])
        c, s = math.cos(angle), math.sin(angle)
        local = [c, s, -s, c, 0, 0]
        along, across = x * c + z * s, z * c - x * s
        aisle = Space(name, 'corridor', affine_transform(area, local), affine_transform(blocked, local), angle=angle)
        fill_corridor(aisle, along - length / 2, along + length / 2, across)
        register(aisle)

    clinical = floor.get('clinicalRooms', [])
    clinical_bounds = union_all([polygon(r['inner']) for r in clinical])
    for room in clinical:
        outline = polygon(room['inner'])
        # The flat area ends at the start of the actual rounded cove.
        boundary = outline.difference(outline.buffer(-room['ceilingCove'], join_style=2))
        space = Space(room['name'], room['id'], outline, blocked.union(boundary))
        clinical_plan(space)
        register(space)

    for room in rooms:
        name_list = [name for name, at in floor['labels'] if room.covers(Point(at))]
        if any(room.covers(Point(at)) for at in restrooms):
            name_list.insert(0, '卫生间')
        for p in polygons(room.difference(clinical_bounds)):
            kind = room_kind(name_list)
            area = p.intersection(available, grid_size=PRECISION)
            for part in polygons(area):
                if part.area < 1.0 or part.buffer(-.24).is_empty or kind == 'unfitted':
                    continue
                name = ' · '.join(name_list[:2]) if name_list else '室内空间'
                space = claim(name, kind, part)
                fill_room(space)
                register(space)

    return {'zones': zones, 'infill': encode(available)}

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true', help='Verify the committed layout matches the source')
    parser.add_argument('--triage-only', action='store_true', help='Update/check only the emergency hall and triage fit-out')
    args = parser.parse_args()
    floors = json.loads((SRC / 'data/generated/plan-data.json').read_text())['floors']
    cuts = json.loads((SRC / 'data/generated/ward-structure.json').read_text())['podiumCuts']
    restrooms = json.loads((SRC / 'spaces/restrooms/private-layouts.json').read_text())
    mounts = json.loads((SRC.parent / 'scripts/ceilings/mounts.json').read_text())
    output = SRC / 'data/generated/ceiling-plans.json'
    if args.triage_only:
        layouts = json.loads(output.read_text())
        updated = make_floor(floors[0], cuts[0], [r['anchor'] for r in restrooms if r['floor'] == 1], mounts[0])['zones'][:2]
        layouts[0]['zones'] = updated + [zone for zone in layouts[0]['zones']
                                        if zone['name'] != '急救大厅' and zone['kind'] != 'triage']
    else:
        layouts = [make_floor(floor, cut, [r['anchor'] for r in restrooms if r['floor'] == floor['id']],
                              mounts[floor['id'] - 1])
                   for floor, cut in zip(floors, cuts)]
    def compact(value):
        return json.dumps(value, ensure_ascii=False, separators=(',', ':'))

    floor_text = ['  {"zones":[\n' + ',\n'.join('    ' + compact(zone) for zone in plan['zones'])
                  + '\n  ],"infill":' + compact(plan['infill']) + '}' for plan in layouts]
    data = '[\n' + ',\n'.join(floor_text) + '\n]\n'
    if args.check:
        if output.read_text() != data:
            raise SystemExit(f'{output.name} is out of date; run python3 -m scripts.ceilings.layout')
    else:
        output.write_text(data)
    for i, layout in enumerate(layouts, 1):
        print(f'{i}F: {len(layout["zones"])} ceiling zones, {sum(len(s["fixtures"]) for s in layout["zones"])} fittings')

if __name__ == '__main__':
    main()
