"""Extract reusable circulation interiors from 建筑16, without editing source CAD.

Only the interiors are repeated above/below the reviewed 1–3F plans. The two
open ends of the JZ corridor need preview gates to close unfinished floors.
"""

import json
import math
from copy import deepcopy

from shapely import union_all
from shapely.geometry import LineString, Point, Polygon, box

from scripts.cad.geometry import encode, span_box
from scripts.cad.extract.tower.circulation import shaft
from scripts.shared.paths import ROOT


def transport_regions():
    # Boundaries fall in the masonry, not on the finished face. Shared walls
    # belong to one component: LT2/DT5 at z=2.790, LT1/patient at x=45.478.
    return {
        # The tower's west facade replaces the podium rooms west of this hall.
        # Keep its existing 300 mm exterior/window band and omit side-room doors.
        'emergency': [6.178, 8.10, 10.18, 14.40],
        'service': [9.297, 2.790, 13.60, 5.792],
        'inpatient': [38.07, 8.009, 45.478, 14.491],
        'LT1': [45.478, 8.010, 53.08, 11.952],
        'LT2': [10.11, -.02, 16.71, 2.790],
        'LT3': [11.55, 29.45, 21.45, 32.85],
    }


def shape(polygons):
    return union_all([Polygon(p[0], p[1:]) for p in polygons])


def extract_templates():
    plan = json.loads((ROOT / 'src/data/generated/plan-data.json').read_text())['floors'][2]
    ceilings = json.loads((ROOT / 'src/data/generated/ceiling-plans.json').read_text())[2]
    fire = json.loads((ROOT / 'src/data/generated/fire-safety-data.json').read_text())['floors'][2]
    stairs = json.loads((ROOT / 'src/data/config/stairs.json').read_text())
    regions = transport_regions()
    anchors = {'emergency': [[8, 11]], 'service': [[11.46, 3.819]], 'inpatient': [[40.91, 10.5]],
               'LT1': [[47, 9]], 'LT2': [[11, 1.5]], 'LT3': [[15, 31], [13, 31]]}
    names = {'emergency': '急诊电梯厅', 'service': '污物电梯厅', 'inpatient': '病员电梯厅'}
    banks = {'emergency': ['JZ1', 'JZ2'], 'service': ['DT5'], 'inpatient': ['DT1', 'DT2', 'DT3', 'DT4']}
    areas = []
    for id, bounds in regions.items():
        region = box(*bounds)
        stair = next((s for s in stairs if s['id'] == id), None)
        rooms = [Polygon(p[0], p[1:]) for p in plan['rooms']
                 if any(Polygon(p[0], p[1:]).covers(Point(at)) for at in anchors[id])]
        # Extracted room polygons have a 40 mm inset. Recover the wall plane;
        # collision still uses the actual CAD walls and columns below.
        floor = union_all(rooms).buffer(.04, join_style=2).intersection(region)
        footprint = floor.union(Polygon(stair['enclosures'][2])) if stair else floor
        walls = shape(plan['walls']).intersection(region)
        columns = shape(plan['columns']).intersection(region)
        doors = []
        for index, item in enumerate(plan['doors']):
            line = LineString([item['a'], item['b']])
            if not region.covers(line.centroid):
                continue
            door = deepcopy(item)
            door.update(id=f'{id}-{index}', area=id)
            # These three doors connect accessible circulation areas. The
            # remaining source doors lead to unfinished rooms/corridors.
            door['internal'] = (id == 'LT1' or id == 'LT2'
                                or id == 'LT3' and abs(line.centroid.x - 14.211) < .01)
            doors.append(door)
            footprint = footprint.union(span_box(item['a'], item['b'], item['depth'] + .06))
            floor = floor.union(span_box(item['a'], item['b'], item['depth'] + .06))
        if id == 'emergency':
            for z, name in [(8.10, '北'), (14.40, '南')]:
                # The 3F corridor is open at both ends. Keep its width, adding
                # only a 1.50 m paired gate to the unfinished area.
                a, b = [6.178, z], [9.87, z]
                door = {'a': [7.06, z], 'b': [8.56, z], 'depth': .18, 'height': 2.3,
                        'type': 'fire', 'pair': True, 'split': .5, 'swing': -1,
                        'id': f'{id}-{name}', 'area': id, 'internal': False,
                        'evidence': ['交通区预览封闭', f'建筑16急诊电梯走廊{name}端']}
                closure = span_box(a, b, .18).difference(walls.union(columns))
                walls = walls.union(closure.difference(span_box(door['a'], door['b'], .20)))
                doors.append(door)
        lifts = [lift for lift in plan['lifts'] if lift['id'] in banks.get(id, [])]
        thresholds = []
        for lift in lifts:
            x, z = lift['front']
            nx, nz = lift['normal']
            half = lift['width'] / 2 + .02
            threshold = span_box([x - nz * half, z + nx * half], [x + nz * half, z - nx * half], .85)
            thresholds.append(threshold)
        floor = floor.union(union_all(thresholds))
        footprint = footprint.union(union_all(thresholds))
        zones = []
        for zone in ceilings['zones']:
            clipped = shape(zone['polygons']).intersection(region)
            if stair:
                clipped = clipped.difference(Polygon(stair['enclosures'][2]))
            if clipped.area > .01:
                angle = zone.get('angle', 0)
                c, s = math.cos(angle), math.sin(angle)
                fixtures = [item for item in zone['fixtures'] if clipped.covers(Point(
                    item[1] * c - item[2] * s, item[1] * s + item[2] * c))]
                zones.append({**zone, 'polygons': encode(clipped, .001), 'fixtures': fixtures})
        hydrants = [item for item in fire['hydrants'] if floor.distance(Point(item['mount']['at'])) < .025]
        infill = shape(ceilings['infill']).intersection(region)
        if stair:
            infill = infill.difference(Polygon(stair['enclosures'][2]))
        # Navigation reaches the moving car across the threshold. Its physical
        # floor stays in the shaft; do not repeat the hall finish inside it.
        surface = floor.difference(union_all([shaft(lift)[0] for lift in lifts]))
        areas.append({'id': id, 'name': names.get(id, f'{id} 楼梯间'), 'bounds': bounds,
                      **({'stair': id} if stair else {'lifts': banks[id]}),
                      'walls': encode(walls), 'columns': encode(columns), 'doors': doors,
                      'surface': encode(surface), 'walkable': encode(footprint),
                      # The standalone 4F LT3 has no tower facade to supply
                      # its two original north windows and sill/head returns.
                      'windows': [w for w in plan['windows'] if id == 'LT3'
                                  and region.covers(LineString([w['a'], w['b']]).centroid)],
                      'ceilings': zones, 'infill': encode(infill, .00001), 'hydrants': hydrants})
    return {'source': '建筑16 三层主平面；B1、4–16F按相同交通区复制为预览方案',
            'lifts': plan['lifts'], 'areas': areas}


def main():
    from scripts.cad.extract.tower.circulation import align_stair_end_walls
    templates = extract_templates()
    output = ROOT / 'src/data/generated/transport-templates.json'
    output.write_text(json.dumps(templates, ensure_ascii=False, separators=(',', ':')) + '\n')
    ward_path = ROOT / 'src/data/generated/ward-structure.json'
    ward = json.loads(ward_path.read_text())
    stairs = json.loads((ROOT / 'src/data/config/stairs.json').read_text())
    ward = align_stair_end_walls(ward, stairs)
    ward_path.write_text(json.dumps(ward, ensure_ascii=False, separators=(',', ':')) + '\n')
    print(f'已提取{len(templates["areas"])}种共用交通区，更新框架接头。')


if __name__ == '__main__':
    main()
