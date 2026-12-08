import math
import re
from shapely.ops import polylabel
from scripts.ceilings.geometry import envelope, polygons
from scripts.ceilings.placements import dimensions, row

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
