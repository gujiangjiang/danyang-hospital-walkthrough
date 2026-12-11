"""Verify whole-space coverage, full fitting footprints and ceiling modules."""

import json
import math
from collections import Counter

from shapely import union_all
from shapely.affinity import rotate
from shapely.geometry import LineString, Polygon, box


from scripts.shared.paths import ROOT
source = json.loads((ROOT / 'src/data/generated/plan-data.json').read_text())['floors']
cuts = json.loads((ROOT / 'src/data/generated/ward-structure.json').read_text())['podiumCuts']
plans = json.loads((ROOT / 'src/data/generated/ceiling-plans.json').read_text())
mounts = json.loads((ROOT / 'scripts/ceilings/mounts.json').read_text())


def shape(polygons):
    return union_all([Polygon(p[0], p[1:]) for p in polygons])


for floor, cut, plan, attachments in zip(source, cuts, plans, mounts):
    number = floor['id']
    slab = shape(cut['soffit'])
    solids = union_all([shape(floor[key]) for key in ('walls', 'columns', 'glassPartitions')])
    fixed = union_all([box(*b).buffer(.001) for item in attachments for b in item['bounds']])
    surfaces = [shape([p]) for p in plan['infill']]
    fitted = []
    counts, sizes = Counter(), Counter()
    for zone in plan['zones']:
        ceiling = shape(zone['polygons'])
        # A same-height decorative reveal is not a wall or a ceiling edge.
        perimeter = union_all([ceiling, *[shape(z['polygons']) for z in plan['zones']
                                        if z['kind'] == 'triage']]) if zone['name'] == '急救大厅' else ceiling
        clinical = zone['kind'] in ('or', 'dsa')
        high = zone['kind'] == 'atrium'
        if not clinical and not high:
            surfaces.append(ceiling)
        label = f'{number}F / {zone["name"]}'
        assert any(f[0] in ('panel', 'task', 'downlight', 'chandelier') for f in zone['fixtures']), f'{label}: no lighting'
        if zone['kind'] == 'wet':
            assert any(f[0] == 'exhaust' for f in zone['fixtures']), f'{label}: no exhaust'
        angle = zone.get('angle', 0)
        for kind, u, v, w, d in zone['fixtures']:
            footprint = rotate(box(u - w / 2, v - d / 2, u + w / 2, v + d / 2), angle, origin=(0, 0), use_radians=True)
            assert ceiling.buffer(.000003).covers(footprint), f'{label}: {kind} is outside its whole ceiling space'
            assert footprint.distance(perimeter.boundary) >= .079, f'{label}: {kind} lacks perimeter clearance'
            assert footprint.distance(solids) >= .129, f'{label}: {kind} is embedded in a wall/column'
            assert footprint.distance(fixed) >= .128, f'{label}: {kind} crosses a suspension/mount'
            for previous, level in fitted:
                if high == level:
                    assert footprint.distance(previous) >= .159, f'{label}: {kind} overlaps or lacks a separation gap'
            fitted.append((footprint, high))
            if zone.get('grid') and kind != 'downlight':
                x, z, module = zone['grid']
                for step in [(u - w / 2 - x) / module, (v - d / 2 - z) / module, w / module, d / module]:
                    assert abs(step - round(step)) < .00001, f'{label}: {kind} cuts through a tile'
            if kind == 'panel' and not clinical:
                assert (w, d) in ((.30, .30), (.30, .60), (.60, .30), (.60, .60)), f'{label}: unsupported ordinary panel size'
                sizes[tuple(sorted((w, d)))] += 1
            counts[kind] += 1
    coverage = union_all(surfaces)
    assert slab.buffer(.002).covers(coverage) and coverage.buffer(.002).covers(slab), f'{number}F: ceiling has a gap'
    assert abs(sum(s.area for s in surfaces) - coverage.area) < .0001, f'{number}F: duplicate ceiling surfaces'

    # Long public aisles need a continuous light run. Query the union of all
    # ceiling zones so lamps shared by adjoining runs count at intersections.
    corridor_lights = []
    for zone in plan['zones']:
        if zone['kind'] != 'corridor':
            continue
        a = zone.get('angle', 0)
        corridor_lights += [(u * math.cos(a) - v * math.sin(a), u * math.sin(a) + v * math.cos(a))
                            for k, u, v, *_ in zone['fixtures'] if k == 'panel']
    main_aisles = [((7.35, 19), (7.35, 29)), ((11.5, 6.98), (51.0, 6.98))]
    if number == 3:
        main_aisles += [((22.64, 17), (22.64, 32)), ((31.4, 15.54), (48, 15.54))]
    for a, b in main_aisles:
        line = LineString([a, b])
        for i in range(math.ceil(line.length / .20) + 1):
            p = line.interpolate(i * .20)
            assert min(math.dist(p.coords[0], q) for q in corridor_lights) < 1.8, f'{number}F: unlit corridor {p}'
    print(f'{number}F: {len(plan["zones"])} spaces, {dict(counts)}, panel sizes {dict(sizes)}; clearances, modules and ceiling coverage passed')
