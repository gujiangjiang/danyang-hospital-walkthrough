#!/usr/bin/env python3
"""Check the published CAD geometry for opening and circulation regressions."""

from collections import Counter
from itertools import combinations
import json
from math import cos, dist, pi, sin

from shapely import affinity, union_all
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import nearest_points

from scripts.cad.rules.openings import overlap
from scripts.cad.extract.podium.reference import CLINIC_DUTY_ROOMS
from scripts.shared.paths import ROOT
from scripts.cad.geometry import span_box


# These 400 mm structural column fills flank the west emergency corridor on
# the original 建筑14–16 vectors. Keep each floor's measured row offset; the
# 2F west column at z=29.498 is not snapped to the adjacent-storey position.
CORRIDOR_COLUMN_BOUNDS = {
    1: [(5.69, 18.5, 6.092, 18.902), (8.61, 18.5, 9.008, 18.902),
        (5.69, 22.602, 6.092, 23.0), (8.61, 22.602, 9.008, 23.0),
        (5.69, 29.392, 6.092, 29.79), (8.61, 29.392, 9.008, 29.79),
        (5.69, 35.31, 6.092, 35.708), (8.61, 35.31, 9.008, 35.708)],
    2: [(5.69, 18.5, 6.092, 18.902), (8.61, 18.5, 9.008, 18.902),
        (5.69, 22.602, 6.092, 23.0), (8.61, 22.602, 9.008, 23.0),
        (5.69, 29.498, 6.092, 29.9), (8.61, 29.384, 9.008, 29.786),
        (5.69, 35.31, 6.092, 35.708), (8.61, 35.31, 9.008, 35.708)],
    3: [(5.69, 18.5, 6.092, 18.902), (8.61, 18.5, 9.008, 18.902),
        (5.69, 22.602, 6.092, 23.0), (8.61, 22.602, 9.008, 23.0),
        (5.69, 29.392, 6.092, 29.79), (8.61, 29.384, 9.008, 29.786),
        (5.69, 35.31, 6.092, 35.708), (8.61, 35.31, 9.008, 35.708)],
}


def polygons(floor, key):
    return [Polygon(outer, holes) for outer, *holes in floor[key]]


def check(floor):
    number = floor['id']
    corridor_columns = [p for p in polygons(floor, 'columns')
                        if 5.5 <= p.bounds[0] and p.bounds[2] <= 9.1
                        and 18.4 <= p.bounds[1] and p.bounds[3] <= 36]
    measured_bounds = sorted(tuple(round(value, 3) for value in p.bounds)
                             for p in corridor_columns)
    expected_bounds = sorted(CORRIDOR_COLUMN_BOUNDS[number])
    assert measured_bounds == expected_bounds, (
        number, 'The original CAD corridor column fills must remain at their measured positions',
        measured_bounds,
    )
    # The west emergency circulation strip appears on 建筑14–16. Keep the
    # unobstructed, 2.18 m CAD walk band distinct from its real column ends,
    # especially the 建筑15 paediatrics approach; do not "square up" the
    # corridor by discarding those original column footprints.
    corridor_walk_band = box(6.32, 23.8, 8.50, 29.3)
    corridor_obstacles = union_all([
        *[p for key in ('walls', 'columns', 'partitions', 'glassPartitions')
          for p in polygons(floor, key)],
        *[span_box(window['a'], window['b'], max(window.get('depth', .1), .055))
          for window in floor['windows']],
    ])
    assert corridor_walk_band.intersection(corridor_obstacles).area < .00001, (
        number, 'The 建筑14–16 CAD corridor walk band must remain unobstructed',
    )
    assert all(corridor_obstacles.distance(Point(7.41, z)) > .95
               for z in [23.85 + i * .05 for i in range(109)]), (
        number, 'The corridor centre line must retain a clear, walkable route',
    )
    # 建筑15的防火窗装修注记曾被配对成两条实体墙，最远伸到 x=7.062。
    # Check the whole wall-side strip at the paediatrics entrance, rather than
    # only the corridor centre or the unchanged column fill rectangles.
    assert not union_all(polygons(floor, 'walls')).intersects(box(6.096, 18.91, 8.49, 21.09)), (
        number, '儿科门边原图齐平墙面外不得生成文字或引线形成的突出墙体',
    )
    print(f'{number}F: CAD 走道净空带、中线及8个结构柱位通过检查')
    material_envelope = Polygon(floor['facade'][0], floor['facade'][1:])
    assert material_envelope.is_valid and len(material_envelope.interiors) == 1
    assert material_envelope.covers(corridor_walk_band), (
        number, '室内走廊不可被归类为室外大理石区域',
    )
    assert not any(material_envelope.contains(Point(x, z)) for x, z in
                   [(12, 24), (9.02, 22.8), (16.25, 22.55)]), (
        number, '采光井、柱外侧和斜向转角须按实际外露面判定饰面',
    )
    assert material_envelope.contains(Point(8.58, 22.8)), (
        number, '同根外墙柱朝向走廊一侧须保留室内护面',
    )
    if number == 1:
        assert material_envelope.covers(box(9.1, 39.9, 24.5, 43.59)), (
            number, '急救大厅南侧室内带不可因远处填充缝隙被误判为室外',
        )
        assert material_envelope.contains(Point(52.637, 22.7)), (
            number, '材质判定核心与东侧柱之间的17毫米假缝必须封闭',
        )
        assert not material_envelope.contains(Point(13.1, 43.935)), (
            number, '修复室内材质不可将南侧真实外墙归类为室内',
        )
    # 建筑14–16 WINDOW outer faces x=8.61057/8.85187 enclose the
    # courtyard sill; the inner ~80 mm frame must not replace that body.
    courtyard_sill, = [w for w in floor['windows']
                       if 8.6 < w['a'][0] < 8.9 and w['a'][1] > 22.9 and w['b'][1] > 29.3]
    assert abs(courtyard_sill['a'][0] - 8.731) < .003
    assert abs(courtyard_sill['depth'] - .241) < .003
    assert .07 < courtyard_sill['frameDepth'] < .09
    slab = union_all(polygons(floor, 'slab'))
    sill_body = span_box(courtyard_sill['a'], courtyard_sill['b'], courtyard_sill['depth'])
    assert sill_body.intersection(slab).area > .06 * dist(courtyard_sill['a'], courtyard_sill['b']), (
        number, '采光井窗下实体墙须与本层楼板连续相接，不能只沿窗框厚度生成',
    )
    # The west lightwell WINDOW/F-CAD line sits beside a narrow sill return.
    # Keep the measured full-depth window body and the masonry below it joined
    # on every storey; an 84 mm assembly void there exposes the floor behind it.
    lightwell_window, = [w for w in floor['windows']
                         if abs(w['a'][0] - 8.852) < .003 and abs(w['b'][0] - 10.05) < .003
                         and abs(w['a'][1] - 16.8) < .003 and abs(w['b'][1] - 16.8) < .003]
    assert lightwell_window['outside'] and abs(lightwell_window['depth'] - .24) < .003
    inner = lightwell_window['innerFireWindow']
    window_body = span_box(lightwell_window['a'], lightwell_window['b'], lightwell_window['depth']).union(
        span_box(inner['a'], inner['b'], inner['depth'])).convex_hull
    facade = union_all([*polygons(floor, 'walls'), *polygons(floor, 'columns'),
                        *polygons(floor, 'partitions'), *polygons(floor, 'glassPartitions'), window_body])
    sill_return = box(9.00, 16.61, 9.90, 16.67)
    assert facade.covers(sill_return), (
        number, '北侧FC甲3两套窗之间须由窗台连续封闭，不能依赖整高墙填缝',
    )
    assert len(floor['washbasins']) == {1: 22, 2: 16, 3: 29}[number], 'Missing or duplicated CAD basin symbols'
    # Window apertures are absent from the storey-high wall polygons. A
    # retained exterior sill can still support a basin below its 860 mm top.
    basin_sills = [span_box(w['a'], w['b'], w['depth']) for w in floor['windows']
                   if w.get('low', .09 if w['type'] == 'glass' else .86) >= .84]
    basin_solids = union_all([p for key in ('walls', 'columns', 'partitions', 'glassPartitions')
                              for p in polygons(floor, key)] + basin_sills)
    basins = []
    for index, basin in enumerate(floor['washbasins']):
        # 建筑14 / 一层第 15 个圆盆偏离墙面，改装到最近结构柱的东面。
        column_mount = number == 1 and index == 14
        at = [21.13, 13.95] if column_mount else basin['at']
        yaw = pi / 2 if column_mount else basin['yaw']
        installed = affinity.translate(affinity.rotate(box(-.28, -.225, .28, .225),
                                                       -yaw * 180 / pi,
                                                       origin=(0, 0)), xoff=at[0], yoff=at[1])
        basins.append(installed)

        # Every circular basin has an actual wall/column behind its backsplash;
        # the centre-to-support offset follows the fixture's local -Z axis.
        centre = Point(at)
        support = nearest_points(centre, basin_solids)[1]
        dx, dz = support.x - at[0], support.y - at[1]
        support_distance = centre.distance(support)
        rear_x, rear_z = -sin(yaw), -cos(yaw)
        alignment = (dx * rear_x + dz * rear_z) / max(support_distance, 1e-9)
        assert .19 <= support_distance <= .40 and alignment >= .85, (
            number, 'basin must be fixed to the wall or column behind it', basin, at, yaw,
            support_distance, alignment,
        )
    assert len(floor['basinBanks']) == {1: 0, 2: 6, 3: 2}[number], 'Missing wash trough or vanity bank'
    basins += [affinity.translate(affinity.rotate(box(-b['width'] / 2, -b['depth'] / 2, b['width'] / 2, b['depth'] / 2),
                                                -b['yaw'] * 180 / 3.141592653589793, origin=(0, 0)),
                                 xoff=b['at'][0], yoff=b['at'][1]) for b in floor['basinBanks']]
    solids = union_all([p for key in ('walls', 'columns', 'partitions', 'glassPartitions')
                         for p in polygons(floor, key)] +
                       [span_box(w['a'], w['b'], max(w['depth'], .055)) for w in floor['windows']])
    assert all(b.intersection(solids).area < .001 for b in basins), 'Basin intersects masonry or glazing'
    solids = solids.union(union_all(basins))
    doors = floor['doors']
    axes = [LineString([door['a'], door['b']]) for door in doors]
    ends = Counter(tuple(p) for door in doors for p in (door['a'], door['b']))
    for i, axis in enumerate(axes):
        assert axis.intersection(solids).length < .14, (number, 'blocked door', doors[i])
        if doors[i]['type'] == 'slide':
            threshold = axis.buffer(.265, cap_style=2)
            assert threshold.intersection(union_all(polygons(floor, 'walls'))).area < .005, (number, 'wall behind sliding door', doors[i])
        for end in axis.coords:
            assert ends[end] > 1 or solids.distance(Point(end)) < .20, (number, 'detached jamb', doors[i])
    for a, b in combinations(axes, 2):
        assert not overlap(a, b), (number, 'overlapping doors', a.wkt, b.wkt)

    walls_only = union_all(polygons(floor, 'walls'))
    staff_rooms = CLINIC_DUTY_ROOMS.get(str(number), [])
    staff_doors = {d['room']: d for d in doors if d.get('room', '').endswith('科值班室')}
    assert set(staff_doors) == {r['name'] for r in staff_rooms}, '每间诊室值班室须对应唯一的一樘门'
    for room in staff_rooms:
        door = staff_doors[room['name']]
        assert door['glazed'] and door['height'] == 2.30 and not door.get('pair')
        if 'doorPath' in room:
            assert door['evidence'] == ['DOOR', 'leaf+jambs', room['doorPath']]
        assert any(p.covers(Point(room['anchor'])) for p in polygons(floor, 'rooms')), room['name']
    for lift in floor['lifts']:
        x, z = lift['front']
        nx, nz = lift['normal']
        axis = LineString([(x - nz * lift['width'] / 2, z + nx * lift['width'] / 2),
                           (x + nz * lift['width'] / 2, z - nx * lift['width'] / 2)])
        assert walls_only.intersection(axis.buffer(.32, cap_style=2)).area < .005, (number, 'wall blocks lift door', lift['id'])

    if number == 1:
        walls = union_all(polygons(floor, 'walls'))
        pharmacy, = [w for w in floor['windows'] if w['type'] == 'pharmacy']
        assert dist(pharmacy['a'], (6.001, 5.791)) < .002
        assert dist(pharmacy['b'], (6.001, 7.988)) < .002
        assert abs(dist(pharmacy['a'], pharmacy['b']) - 2.197) < .002
        assert len(pharmacy['worktops']) == 2 and not pharmacy['outside']
        assert walls.intersection(LineString([pharmacy['a'], pharmacy['b']]).buffer(.16, cap_style=2)).area < .00001, '原图发药窗口不可保留偏移的假实墙层'
        for at in [(6.001, 5.45), (6.001, 8.30), (3.0, 8.60)]:
            assert basin_solids.covers(Point(at)), ('药房窗两端墙柱及妇科分隔墙必须保留', at)
        assert any(room.covers(Point(2.951, 5.665)) and not room.covers(Point(7.2, 6.9))
                   for room in polygons(floor, 'rooms')), '药房与患者走廊必须保持独立房间'
        assert any(dist(d['a'], (.334, 3.302)) < .002 and dist(d['b'], (1.837, 3.302)) < .002
                   for d in doors), '药房北侧原工作人员入口必须保留'
        lobby = LineString([(39.12, 14.4), (42.77, 14.4)])
        assert not lobby.buffer(.10, cap_style=2).intersects(solids), '一层两厅之间不得保留门或中间分隔'
        assert not any(lobby.distance(axis) < .10 for axis in axes), '一层两厅之间不得生成活动门'
        assert any(room.covers(Point(40, 13.8)) and room.covers(Point(40, 15.0))
                   for room in polygons(floor, 'rooms')), '两厅必须归属同一连续空间'
        for at in [(5.99, 14.54), (5.80, 15.06), (11.70, 29.68), (-.10, 14.54)]:
            assert solids.covers(Point(at)), ('Open assembly joint', at)
        for at in [(2.5, 32.7)]:
            assert walls.covers(Point(at)), ('Unannotated partition must be masonry', at)
        for at in [(3.0, 39.519), (11.2, 43.719), (13.0, 43.719)]:
            assert not walls.covers(Point(at)), ('原图CURTWALL四线外窗不可误作未标注实墙', at)
        waiting_window, = [w for w in floor['windows'] if dist(w['a'], (9.0085, 43.8000)) < .002]
        assert abs(dist(waiting_window['a'], waiting_window['b']) - 5.1901) < .003, '候诊窗须覆盖原图整跨，不能只保留2.4米预览窗'
        assert any(w.get('low') == .065 and dist(w['a'], (15.155, 43.799)) < .002
                   for w in floor['windows']), '保留四联玻璃入口左侧既有低位固定玻璃'
        assert not floor['glassPartitions'], 'The wound/trauma divider is a solid wall'
        assert any(w['type'] == 'glass' and abs(w['a'][0] - 1.44) < .05 for w in floor['windows'])
        for at in [(.908, 39.237), (2.682, 32.959), (21.22, 25.33), (27.451, 25.33)]:
            assert any(dist(b['symbol'], at) < .015 for b in floor['washbasins']), ('Missing clinical basin', at)
        corridor = LineString([(7.37, 32.43), (7.37, 39.19)]).buffer(.235)
        assert not corridor.intersects(solids), 'A wall or column obstructs the clinic corridor'
        for name in ('急诊创伤科', '急诊综合科'):
            entry, = [door for door in doors if door.get('room') == name]
            assert entry['pair'] and abs(dist(entry['a'], entry['b']) - 1.50) < .015, name
        rest = staff_doors['创伤科值班室']
        assert rest['glazed'] and abs(dist(rest['a'], rest['b']) - 1) < .015
        rooms = polygons(floor, 'rooms')
        cells = [next(i for i, room in enumerate(rooms) if room.covers(Point(at)))
                 for at in [(3.036, 34.007), (2.892, 37.986), (.84, 33.71), (8.315, 34.185)]]
        assert len(set(cells)) == len(cells), 'Clinic, duty room and corridor must enclose separate cells'
    elif number == 2:
        # 建筑15: retain the two A-CURTWALL runs beside M1023, with the
        # same default full-height glazing as the trauma staff room.
        screen = sorted((w for w in floor['windows'] if 'A-CURTWALL 17437–17442' in w.get('evidence', [])),
                        key=lambda w: w['a'][1])
        assert [(w['a'], w['b']) for w in screen] == [
            ([.0804, 18.902], [.0804, 19.448]), ([.0804, 20.451], [.0804, 22.602]),
        ], '儿科玻璃固定段须紧接原柱和 M1023 门框'
        assert all(w['depth'] == .1016 and w['frameDepth'] == .0339 for w in screen), '儿科须使用原始完整四线框'
        assert all(w['type'] == 'glass' and not w['outside'] and 'high' not in w and 'low' not in w for w in screen)
        assert walls_only.intersection(box(-.01, 18.902, .22, 22.602)).area < .0001, '儿科隔断旁不得残留实墙'
        duty_door = staff_doors['儿科值班室']
        assert dist(duty_door['a'], screen[0]['b']) < .001 and dist(duty_door['b'], screen[1]['a']) < .001
        assert duty_door['glazed'] and duty_door['height'] == 2.30
        assert duty_door['swing'] == -1 and not duty_door.get('pair'), 'M1023 门扇须向诊室开启'
        rooms = polygons(floor, 'rooms')
        cells = [next(i for i, room in enumerate(rooms) if room.covers(Point(at)))
                 for at in [(-.78, 21.34), (2.286, 20.41), (7.4, 21.85)]]
        assert len(set(cells)) == len(cells), '儿科值班隔间、诊室及走廊须归属独立平面单元'
        for x in (24.999, 46.999):
            approach = LineString([(x, 6.22), (x, 4.57)]).buffer(.235)
            assert not approach.intersects(solids), 'Lab door must be clear on both sides of its threshold'
        reviewed = [d for d in doors if d.get('thresholdDepth')]
        assert len(reviewed) == 4, '建筑15：三处下2步门前及新增污物门洞必须逐一复核'
        for door in reviewed:
            x, z = LineString([door['a'], door['b']]).centroid.coords[0]
            approach = LineString([(x, z - .50), (x, z + .50)]).buffer(.235)
            assert not approach.intersects(solids), ('False wall blocks reviewed threshold', door)
    if number in (2, 3):
        lobby_doors = [d for d in doors if abs(d['a'][1] - 14.37) < .01
                       and 39 < d['a'][0] < 43 and 39 < d['b'][0] < 43]
        assert len(lobby_doors) == 2 and all(d.get('pair') for d in lobby_doors), '二、三层电梯厅双门必须保留'
    assert all(w.get('evidence') or w.get('code') or 'low' in w or number == 2 and w['outside']
               for w in floor['windows']), 'Glazing requires a reviewed symbol or construction note'
    print(f'{number}F: {len(doors)} 个门洞与 {len(floor["rooms"])} 个平面单元通过检查')


if __name__ == '__main__':
    for floor in json.loads((ROOT / 'src/data/generated/plan-data.json').read_text(encoding='utf-8'))['floors']:
        check(floor)
