"""Generate the reflected ceiling plans from the finished CAD room cells.

    python3 scripts/layout_ceilings.py [--check]
"""

import argparse
import json
import math
import re
from pathlib import Path

from shapely import make_valid, union_all
from shapely.affinity import affine_transform
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import polylabel
from shapely.prepared import prep


SRC = Path(__file__).resolve().parents[1] / 'src'
PRECISION = .001
TILE_CLEARANCE = .08
SERVICE_GAP = .16

# Endpoints follow the clear aisle in 建筑14–16. Widths are clipping bands:
# the room cell supplies the actual edges, including recesses and wall returns.
WEST_CLINICS = ('西侧诊疗走廊', (7.35, 14.32), (7.35, 29.70), 3.2)
EAST_DIAGONAL = ('东侧斜走廊', (51.15, 15.24), (55.04, 11.35), 3.7)
RUNS = {
    1: [
        ('医技北走廊', (6.10, 6.98), (38.15, 6.98), 3.6),
        ('住院北走廊', (38.16, 6.99), (59.86, 6.99), 3.6),
        ('急诊电梯与药房通道', (7.98, 8.10), (7.98, 14.32), 4.2),
        WEST_CLINICS,
        ('急救大厅西侧通道', (7.41, 29.70), (7.41, 39.52), 3.1),
        ('挂号后侧走廊', (8.82, 34.18), (14.39, 34.18), 3.3),
        ('抢救外侧北通道', (28.42, 8.72), (28.42, 15.53), 2.6),
        ('抢救外侧东通道', (28.42, 15.54), (34.78, 15.54), 2.7),
        ('住院门厅东通道', (46.55, 15.53), (51.80, 15.53), 3.0),
        EAST_DIAGONAL,
        ('住院东侧通道', (55.04, 7.91), (55.04, 11.35), 3.6),
    ],
    2: [
        ('检验北走廊', (9.80, 6.98), (61.76, 6.98), 3.1),
        ('采样入口走廊', (18.47, -.97), (18.47, 6.10), 3.5),
        ('儿科及急诊电梯走廊', (7.98, 2.73), (7.98, 14.32), 4.4),
        WEST_CLINICS,
        ('手术准备走廊', (7.35, 29.70), (7.35, 34.00), 3.2),
        ('DSA及控制室通道', (6.29, 34.00), (14.29, 34.00), 2.9),
        ('输液分区通道', (10.64, 15.52), (31.09, 15.52), 2.3),
        ('输液区东走廊', (32.48, 8.04), (32.48, 22.95), 3.3),
        ('会议与更衣外走廊', (32.53, 15.54), (51.20, 15.54), 2.9),
        ('成人输液南走廊', (33.65, 22.88), (33.65, 28.64), 2.4),
        ('成人输液南侧横通道', (21.39, 28.56), (33.81, 28.56), 3.0),
        ('DSA东侧后勤通道', (22.40, 29.92), (22.40, 37.45), 2.2),
        EAST_DIAGONAL,
        ('东区连接走廊', (55.04, 7.91), (55.04, 11.35), 3.7),
    ],
    3: [
        ('急诊留观北走廊', (6.10, 6.98), (56.33, 6.98), 3.2),
        ('急诊电梯走廊', (7.98, 8.05), (7.98, 14.33), 4.3),
        ('EICU西侧走廊', (7.35, 14.31), (7.35, 33.02), 3.2),
        ('EICU及医生办公室南走廊', (6.10, 34.00), (23.88, 34.00), 2.9),
        ('医生办公室与病房之间走廊', (22.64, 8.07), (22.64, 33.04), 2.9),
        ('留观与病房连接走廊', (29.28, 8.06), (29.28, 15.53), 3.4),
        ('急诊病房主走廊', (10.05, 15.54), (51.23, 15.54), 2.9),
        EAST_DIAGONAL,
        ('东端留观连接走廊', (55.04, 7.91), (55.04, 11.35), 3.7),
        ('东端北侧前室', (55.05, 3.33), (55.05, 6.10), 3.7),
    ],
}


def polygons(geometry):
    if geometry.is_empty:
        return
    if geometry.geom_type == 'Polygon':
        yield geometry
    elif hasattr(geometry, 'geoms'):
        for part in geometry.geoms:
            yield from polygons(part)


def polygon(rings):
    return union_all(list(polygons(make_valid(Polygon(rings[0], rings[1:])))))


def encode(geometry):
    return [[[[round(x, 6), round(z, 6)] for x, z in ring.coords[:-1]] for ring in [p.exterior, *p.interiors]]
            for p in polygons(geometry)]


def opening(item):
    return LineString([item['a'], item['b']]).buffer(max(item.get('depth', .18), .09) / 2, cap_style=2)


def envelope(x, z, width, depth, margin=0):
    return box(x - width / 2 - margin, z - depth / 2 - margin,
               x + width / 2 + margin, z + depth / 2 + margin)


class Space:
    def __init__(self, name, kind, shape, blocked, grid=None, angle=0):
        self.name, self.kind, self.shape, self.grid, self.angle = name, kind, shape, grid, angle
        self.cos, self.sin = math.cos(angle), math.sin(angle)
        self.usable = shape.buffer(-TILE_CLEARANCE, join_style=2).difference(blocked)
        self.clear = prep(self.usable)
        self.fixtures, self.occupied = [], []

    def fits(self, x, z, w, d):
        footprint = envelope(x, z, w, d)
        return self.clear.covers(footprint) and not any(footprint.intersects(p) for p in self.occupied)

    def add(self, kind, x, z, w, d, *, required=False):
        if not self.fits(x, z, w, d):
            if required:
                raise ValueError(f'{self.name}: {kind} at {(x, z)} crosses a ceiling clearance')
            return False
        self.occupied.append(envelope(x, z, w, d, SERVICE_GAP))
        self.fixtures.append([kind, round(x, 6), round(z, 6), w, d])
        return True

    def sites(self, w, d):
        x, z, X, Z = self.usable.bounds
        ox, oz, module = self.grid
        for i in range(math.ceil((x - ox) / module), math.floor((X - ox - w) / module) + 1):
            for j in range(math.ceil((z - oz) / module), math.floor((Z - oz - d) / module) + 1):
                yield ox + i * module + w / 2, oz + j * module + d / 2

    def nearest(self, kind, target, w, d):
        candidates = sorted(self.sites(w, d), key=lambda p: math.dist(p, target))
        return any(self.add(kind, *p, w, d) for p in candidates)

    def pair(self, kind, x, z, du, dv, w, d):
        if not all(self.fits(x + side * du, z + side * dv, w, d) for side in [-1, 1]):
            return False
        return all(self.add(kind, x + side * du, z + side * dv, w, d) for side in [-1, 1])

    def encode(self):
        c, s = self.cos, self.sin
        shape = self.shape if not self.angle else affine_transform(self.shape, [c, -s, s, c, 0, 0])
        return dict(name=self.name, kind=self.kind, polygons=encode(shape), fixtures=self.fixtures,
                    **({'grid': [round(n, 6) for n in self.grid]} if self.grid else {}),
                    **({'angle': self.angle} if self.angle else {}))


def dimensions(kind, shape):
    x, z, X, Z = shape.bounds
    if kind == 'wet' or shape.area <= 8 or min(X - x, Z - z) < 1.55:
        return .30, .30, .30, 2.4
    if shape.area >= 26 and min(X - x, Z - z) >= 3.6:
        return .60, .60, .60, 2.75
    w, d = (.60, .30) if X - x >= Z - z else (.30, .60)
    return w, d, .30, 2.55


def row(low, high, size, module, pitch):
    span = high - low
    count = max(1, math.floor(span / pitch + .5))
    gap = min(round(pitch / module), math.floor((span - size - .40) / max(1, count - 1) / module)) * module
    return [(low + high) / 2 + (i - (count - 1) / 2) * gap for i in range(count)]


def fill_room(space):
    if space.usable.is_empty:
        return
    w, d, module, pitch = dimensions(space.kind, space.shape)
    x, z, X, Z = space.usable.bounds
    columns, rows = row(x, X, w, module, pitch), row(z, Z, d, module, pitch)
    centre = ((x + X) / 2, (z + Z) / 2)
    if space.kind == 'wet' and space.shape.area < 4:
        # Two 300 mm modules on opposite sides of the room centre give the
        # WC a light and an exhaust even when neither will fit beside a centred light.
        for du, dv in sorted([(.30, 0), (0, .30)], key=lambda p: -p[0] * (X - x) - p[1] * (Z - z)):
            a, b = centre
            if space.fits(a - du, b - dv, .30, .30) and space.fits(a + du, b + dv, .30, .30):
                space.grid = [a - du - .15, b - dv - .15, .30]
                space.add('panel', a - du, b - dv, .30, .30)
                space.add('exhaust', a + du, b + dv, .30, .30)
                return
    pattern = [(a, b) for a in columns for b in rows]
    # Optimise the phase for the entire room; shifted fittings still share
    # the same rows. This handles diagonal walls without rotating one panel.
    phases = [(a * module / 2, b * module / 2) for a in [0, -1, 1, -2, 2] for b in [0, -1, 1, -2, 2]]
    dx, dz = max(phases, key=lambda shift: (
        sum(space.fits(a + shift[0], b + shift[1], w, d) for a, b in pattern), -math.hypot(*shift)))
    space.grid = [columns[0] + dx - w / 2, rows[0] + dz - d / 2, module]
    for a, b in pattern:
        space.add('panel', a + dx, b + dz, w, d)

    if not space.fixtures:
        # Narrow or irregular cells can take a small tile or a round
        # source where a full panel and its perimeter cannot physically fit.
        target = polylabel(max(polygons(space.usable), key=lambda p: p.area), tolerance=.03)
        size = .30 if module == .30 else .60
        if not space.nearest('panel', (target.x, target.y), size, size):
            space.add('downlight', target.x, target.y, .12, .12)

    # Light deep returns in L-shaped rooms, keeping the same grid and spacing.
    if space.fixtures and space.shape.area > 10:
        candidates = [(a, b) for a, b in space.sites(w, d) if space.clear.covers(envelope(a, b, w, d))]
        while candidates:
            farthest = max(candidates, key=lambda p: min(math.dist(p, f[1:3]) for f in space.fixtures))
            if min(math.dist(farthest, f[1:3]) for f in space.fixtures) <= pitch * .97:
                break
            candidates.remove(farthest)
            space.add('panel', *farthest, w, d)

    if space.kind in ('wet', 'utility'):
        space.nearest('exhaust', (centre[0], z + (Z - z) * .25), module, module)
    elif space.shape.area >= 3.0:
        # Supply and return/fresh air sit in separate bands, inset from the
        # walls. Large rooms repeat that pattern rather than pairing vents
        # blindly with individual lights.
        long_x = X - x >= Z - z
        count = max(1, math.ceil(space.shape.area / 43))
        for i in range(count):
            along = (i + .5) / count
            for kind, across in [('supply', .24), ('return', .76)]:
                if kind == 'return' and space.shape.area < 9:
                    continue
                a, b = (along, across) if long_x else (across, along)
                space.nearest(kind, (x + a * (X - x), z + b * (Z - z)), module, module)
        if space.shape.area >= 15 and space.kind != 'corridor':
            space.nearest('fresh', centre, module, module)


def fill_corridor(space, start, end, middle):
    module = .30
    centres = row(start, end, .60, module, 2.35)
    space.grid = [centres[0] - .30, middle - .15, module]
    for x in centres:
        for offset in [0, -.30, .30, -.60, .60]:
            if space.add('panel', x + offset, middle, .60, .30):
                break
    for i, (a, b) in enumerate(zip(centres, centres[1:])):
        if i % 2:
            continue
        first_tile_centre = space.grid[0] + .15
        x = first_tile_centre + round(((a + b) / 2 - first_tile_centre) / module) * module
        kind = 'return' if i % 4 else 'supply'
        for offset in [.30, -.30, 0]:
            if space.add(kind, x, middle + offset, .30, .30):
                break


def blocked_at_ceiling(floor, mounts):
    items = [polygon(p) for key in ('walls', 'columns', 'glassPartitions') for p in floor[key]]
    items += [opening(item) for key in ('doors', 'windows', 'passages') for item in floor[key]
              if not item.get('connectRooms')]
    for lift in floor['lifts']:
        x, z = lift['front']
        nx, _ = lift['normal']
        length = lift['width'] + .37
        size = (.23, length) if nx else (length, .23)
        items.append(envelope(x, z, *size))
    # Exact placed mount seats/rods include relocated beds. Their geometry is
    # captured before batching by scripts/collect_ceiling_mounts.mjs.
    items += [box(*bounds).buffer(.001, join_style=2) for mount in mounts for bounds in mount['bounds']]
    return union_all(items).buffer(.13, join_style=2)


def room_kind(names):
    if any(re.fullmatch(r'(?:LT|DT|JZ)\d|设井|井|电井|弱电|阳台', n) for n in names):
        return 'unfitted'
    if any(re.search(r'卫生间|残厕|^W\d$|盥洗|卫浴|倒便|洁具|污物|污洗|洗消', n) for n in names):
        return 'wet'
    if any(re.search(r'机房|配电室|^UPS$|弱电间|设备间|汇流排', n) for n in names):
        return 'utility'
    if any(re.search(r'前室|走廊|电梯厅', n) for n in names):
        return 'corridor'
    return 'room'


def clinical_plan(space):
    if space.kind == 'or':
        air = [(x, z, .84, .90) for x in [2.13, 3.27] for z in [27.63, 28.71]]
        panels = [(x, 28.17, .30, 2.10) for x in [1.22, 4.18]]
        panels += [(x, z, .60, .60) for x in [1.44, 3.96] for z in [25.64, 29.98]]
        returns = [(x, 29.10, .30, .60) for x in [.67, 4.96]]
    else:
        air = [(x, z, .54, .80) for x in [17.93, 18.65] for z in [38.18, 39.17, 40.16]]
        panels = [(x, 39.48, .24, 2.72) for x in [15.78, 20.42]]
        panels += [(x, z, .60, .60) for x in [16.08, 19.95] for z in [36.59, 42.35]]
        returns = [(x, 41.48, .60, .30) for x in [16.60, 19.65]]
    for entry in air:
        space.add('hepa', *entry, required=True)
    for i, entry in enumerate(panels):
        space.add('task' if space.kind == 'dsa' and i < 2 else 'panel', *entry, required=True)
    for entry in returns:
        space.add('return', *entry, required=True)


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
        register(hall)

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
        for dx in [-4.8, -2.4, 0, 2.4, 4.8]:
            for z in [18.03, 19.83, 21.63]:
                lobby.add('panel', axis + dx, z, .60, .60)
        for dx in [-3.6, -1.2, 1.2, 3.6]:
            for kind, z in [('supply', 19.23), ('return', 21.03)]:
                lobby.add(kind, axis + dx, z, .60, .60)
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
    args = parser.parse_args()
    floors = json.loads((SRC / 'data/generated/plan-data.json').read_text())['floors']
    cuts = json.loads((SRC / 'data/generated/ward-structure.json').read_text())['podiumCuts']
    restrooms = json.loads((SRC / 'spaces/restrooms/private-layouts.json').read_text())
    mounts = json.loads((SRC.parent / 'scripts/ceiling-mounts.json').read_text())
    layouts = [make_floor(floor, cut, [r['anchor'] for r in restrooms if r['floor'] == floor['id']],
                          mounts[floor['id'] - 1])
               for floor, cut in zip(floors, cuts)]
    output = SRC / 'data/generated/ceiling-plans.json'
    def compact(value):
        return json.dumps(value, ensure_ascii=False, separators=(',', ':'))

    floor_text = ['  {"zones":[\n' + ',\n'.join('    ' + compact(zone) for zone in plan['zones'])
                  + '\n  ],"infill":' + compact(plan['infill']) + '}' for plan in layouts]
    data = '[\n' + ',\n'.join(floor_text) + '\n]\n'
    if args.check:
        if output.read_text() != data:
            raise SystemExit(f'{output.name} is out of date; run scripts/layout_ceilings.py')
    else:
        output.write_text(data)
    for i, layout in enumerate(layouts, 1):
        print(f'{i}F: {len(layout["zones"])} ceiling zones, {sum(len(s["fixtures"]) for s in layout["zones"])} fittings')


if __name__ == '__main__':
    main()
