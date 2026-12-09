#!/usr/bin/env python3
"""Extract fire-safety fixtures, exits and evacuation arrows from sheets 14–16.

The small fire-plan inset is a 1:4 vector copy of the main plan. Its registration
is recovered from the duplicate EQUIP_消火栓 symbols, then checked against the
CAD-derived floor slab and openings before the application data is written.
"""

import json
import math
from collections import Counter
from pathlib import Path

import fitz
from shapely import get_parts, union_all
from shapely.geometry import LineString, Point, Polygon

from scripts.cad.extract.podium.calibration import METRES_PER_POINT, metres
from scripts.shared.paths import ROOT

BLUEPRINTS = ROOT / 'docs/cad/source'
PLAN_DATA = ROOT / 'src/data/generated/plan-data.json'
STAIRS_CONFIG = ROOT / 'src/data/config/stairs.json'
OUTPUT = ROOT / 'src/data/generated/fire-safety-data.json'
INSET_SCALE = .25


def drawing_points(drawing):
    return [point for item in drawing['items'] if item[0] == 'l' for point in item[1:3]]


def unique_points(points):
    return {(round(point.x, 3), round(point.y, 3)) for point in points}


def symbol_centres(page, predicate):
    result = []
    for index, drawing in enumerate(page.get_drawings()):
        if drawing.get('layer') != 'EQUIP_消火栓' or drawing['type'] != 'fs':
            continue
        rect = drawing['rect']
        if predicate(rect.width, rect.height):
            result.append((index, ((rect.x0 + rect.x1) / 2, (rect.y0 + rect.y1) / 2)))
    return result


def hydrant_symbols(page, floor):
    symbols = []
    for index, drawing in enumerate(page.get_drawings()):
        rect = drawing['rect']
        width, height = rect.width, rect.height
        is_symbol_size = (18 <= max(width, height) <= 21 and 5 <= min(width, height) <= 6.2)
        if drawing.get('layer') != 'EQUIP_消火栓' or drawing['type'] != 'fs' or not is_symbol_size:
            continue

        vertices = unique_points(drawing_points(drawing))
        if len(vertices) != 3:
            raise ValueError(f'建筑{floor + 13} 消火栓符号 {index} 不是可识别的三角形')
        vertices = list(vertices)
        long_side = max(max(width, height), 0)
        base = None
        for i, a in enumerate(vertices):
            for b in vertices[i + 1:]:
                length = math.dist(a, b)
                if abs(length - long_side) < .08:
                    base = (a, b)
                    break
            if base:
                break
        if not base:
            raise ValueError(f'建筑{floor + 13} 消火栓符号 {index} 缺少靠墙底边')

        a, b = base
        midpoint = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
        tip = next(point for point in vertices if point not in base)
        if abs(b[0] - a[0]) > abs(b[1] - a[1]):
            normal = [0, math.copysign(1, tip[1] - midpoint[1])]
        else:
            normal = [math.copysign(1, tip[0] - midpoint[0]), 0]
        at = metres(midpoint)
        symbols.append({
            'at': [round(at[0], 3), round(at[1], 3)],
            'normal': normal,
            'yaw': round(math.atan2(normal[0], normal[1]), 5),
            'width': round(math.dist(a, b) * METRES_PER_POINT, 3),
            'evidence': {
                'sheet': f'建筑{floor + 13}', 'layer': 'EQUIP_消火栓',
                'drawingIndex': index, 'symbolBasePdf': [round(midpoint[0], 2), round(midpoint[1], 2)],
                'triangleDepthMetres': round(math.dist(at, metres(tip)), 3),
            },
        })
    return sorted(symbols, key=lambda item: (item['at'][1], item['at'][0]))


def mount_hydrants(floor, symbols):
    masonry = union_all([Polygon(outer, holes) for outer, *holes in floor['walls'] + floor['columns']])
    backing = masonry.buffer(.002)
    slab = union_all([Polygon(outer, holes) for outer, *holes in floor['slab']])
    faces = []
    for ring in get_parts(masonry.boundary.simplify(.001)):
        points = list(ring.coords)
        faces.extend(zip(points, points[1:]))
    for serial, item in enumerate(symbols, 1):
        x, z = item['at']
        nx, nz = item['normal']
        # The symbol can straddle the masonry. Retain its station and face
        # direction, but seat the cabinet on the exposed, supported face.
        width = round(item['width'] - .05, 3)
        limit = item['evidence']['triangleDepthMetres'] + .12
        best = None
        for a, b in faces:
            length = math.dist(a, b)
            if length < .075:
                continue
            dx, dz = ((b[axis] - a[axis]) / length for axis in (0, 1))
            alignment = dx * nz - dz * nx
            if abs(alignment) < .999:
                continue
            if alignment < 0:
                a, dx, dz = b, -dx, -dz
            along = (x - a[0]) * dx + (z - a[1]) * dz
            if not -.003 < along < length + .003:
                continue
            px, pz = a[0] + along * dx, a[1] + along * dz
            depth = (px - x) * nx + (pz - z) * nz
            if not -.085 < depth < limit or best and abs(depth) >= best[0]:
                continue

            def strip(near, far):
                return Polygon([(px + u * dx - d * dz, pz + u * dz + d * dx)
                                for u, d in [(-width / 2, near), (width / 2, near),
                                             (width / 2, far), (-width / 2, far)]])

            front = strip(.003, .12)
            # The 120 mm recessed cabinet and its rear liner must both fit
            # within the wall, keeping the finish on the far side intact.
            if (not backing.covers(strip(-.132, -.002)) or not slab.covers(front)
                    or masonry.intersection(front).area > .00001):
                continue
            best = abs(depth), {'at': [round(px, 4), round(pz, 4)],
                                'yaw': round(math.atan2(-dz, dx), 5), 'width': width}
        identifier = f'F{floor["id"]}-H{serial:02}'
        if best is None:
            raise ValueError(f'{identifier} 缺少朝向正确且全宽承托的墙面')
        yield {**item, 'id': identifier, 'mount': best[1]}


def inset_registration(page, floor):
    major = symbol_centres(page, lambda w, h: 18 <= max(w, h) <= 21 and 5 <= min(w, h) <= 6.2)
    inset = symbol_centres(page, lambda w, h: 4.5 <= max(w, h) <= 5.5 and 1.1 <= min(w, h) <= 1.7)
    if len(major) < 8 or len(inset) < 8:
        raise ValueError(f'建筑{floor + 13} 缺少用于校准消防图缩略图的重复消火栓符号')

    major_points = [point for _, point in major]
    inset_points = [point for _, point in inset]
    best = None
    for x, y in major_points:
        for ix, iy in inset_points:
            offset = (ix - INSET_SCALE * x, iy - INSET_SCALE * y)
            residuals = []
            for mx, my in major_points:
                projected = (INSET_SCALE * mx + offset[0], INSET_SCALE * my + offset[1])
                residuals.append(min(math.dist(projected, point) for point in inset_points))
            matches = [error for error in residuals if error <= .18]
            score = (len(matches), -sum(matches) / max(1, len(matches)))
            if best is None or score > best[0]:
                best = (score, offset)
    offset = best[1]
    matched_offsets = []
    residuals = []
    for mx, my in major_points:
        projected = (INSET_SCALE * mx + offset[0], INSET_SCALE * my + offset[1])
        nearest = min(inset_points, key=lambda point: math.dist(projected, point))
        error = math.dist(projected, nearest)
        if error <= .18:
            residuals.append(error)
            matched_offsets.append((nearest[0] - INSET_SCALE * mx, nearest[1] - INSET_SCALE * my))
    if len(residuals) < math.ceil(len(major_points) * .75):
        raise ValueError(f'建筑{floor + 13} 消火栓重复符号只能校准 {len(residuals)}/{len(major_points)} 个')

    offset = [sum(pair[axis] for pair in matched_offsets) / len(matched_offsets) for axis in (0, 1)]
    residuals = []
    for mx, my in major_points:
        projected = (INSET_SCALE * mx + offset[0], INSET_SCALE * my + offset[1])
        residuals.append(min(math.dist(projected, point) for point in inset_points))
    matches = sum(error <= .18 for error in residuals)
    return {
        'scale': INSET_SCALE,
        'offsetPdf': [round(value, 3) for value in offset],
        'matchedSymbols': matches,
        'sourceSymbols': len(major_points),
        'medianResidualPoints': round(sorted(error for error in residuals if error <= .18)[matches // 2], 3),
    }


def map_to_floor(point, registration):
    main = [(point[axis] - registration['offsetPdf'][axis]) / registration['scale']
            for axis in (0, 1)]
    return metres(main)


def inset_plan_bounds(page):
    drawings = [drawing for drawing in page.get_drawings()
                if drawing.get('layer') == 'WALL' and drawing['rect'].x0 > 2300
                and drawing['rect'].intersects(fitz.Rect(2280, 1300, 2850, 1900))
                and drawing['rect'].x1 < 2850 and drawing['rect'].y0 > 1300]
    if not drawings:
        raise ValueError('消防疏散图右下角未找到缩略图墙线')
    return (
        min(d['rect'].x0 for d in drawings), min(d['rect'].y0 for d in drawings),
        max(d['rect'].x1 for d in drawings), max(d['rect'].y1 for d in drawings),
    )


def safety_exit_labels(page, bounds):
    x0, y0, x1, y1 = bounds
    labels = []
    for word in page.get_text('words'):
        if word[4] != '安全出口':
            continue
        center = ((word[0] + word[2]) / 2, (word[1] + word[3]) / 2)
        if x0 - 45 <= center[0] <= x1 + 45 and y0 - 38 <= center[1] <= y1 + 38:
            labels.append({'atInsetPdf': [round(center[0], 2), round(center[1], 2)]})
    return sorted(labels, key=lambda item: (item['atInsetPdf'][1], item['atInsetPdf'][0]))


def route_arrows(page, floor_data, registration, floor):
    slab = [Polygon(poly[0], poly[1:]) for poly in floor_data['slab']]
    arrows = []
    for index, drawing in enumerate(page.get_drawings()):
        rect = drawing['rect']
        width, height = rect.width, rect.height
        if drawing.get('layer') != '疏散指示' or drawing['type'] not in ('fs', 'f'):
            continue
        if not (2300 < rect.x0 < 2825 and 1380 < rect.y0 < 1880):
            continue
        if not (3.7 <= width <= 8.5 and 3.7 <= height <= 8.5
                and max(width, height) / min(width, height) >= 1.18
                and 6 <= len(drawing['items']) <= 14):
            continue

        endpoints = drawing_points(drawing)
        if not endpoints:
            continue
        counts = Counter((round(point.x, 2), round(point.y, 2)) for point in endpoints)
        tip = max(counts, key=counts.get)
        center_pdf = ((rect.x0 + rect.x1) / 2, (rect.y0 + rect.y1) / 2)
        vector = (tip[0] - center_pdf[0], tip[1] - center_pdf[1])
        magnitude = math.hypot(*vector)
        if magnitude < .8:
            continue
        at = map_to_floor(center_pdf, registration)
        point = Point(at)
        if not any(poly.buffer(.18).covers(point) for poly in slab):
            continue

        arrows.append({
            'at': [round(at[0], 3), round(at[1], 3)],
            'direction': [round(vector[0] / magnitude, 4), round(vector[1] / magnitude, 4)],
            'evidence': {
                'sheet': f'建筑{floor + 13}', 'layer': '疏散指示',
                'drawingIndex': index, 'insetPdf': [round(center_pdf[0], 2), round(center_pdf[1], 2)],
            },
        })
    arrows.sort(key=lambda item: (item['at'][1], item['at'][0], item['evidence']['drawingIndex']))
    for serial, arrow in enumerate(arrows, 1):
        arrow['id'] = f'F{floor}-R{serial:02}'
    return arrows


def opening_groups(floor_data):
    groups = {}
    for door in floor_data['doors']:
        evidence = json.dumps(door.get('evidence', []), ensure_ascii=False)
        groups.setdefault(evidence, []).append(door)

    result = []
    for evidence, records in groups.items():
        pending = list(records)
        while pending:
            cluster = [pending.pop(0)]
            changed = True
            while changed:
                changed = False
                joined = []
                for door in pending:
                    segment = LineString([door['a'], door['b']])
                    if any(segment.distance(LineString([item['a'], item['b']])) <= .02
                           for item in cluster):
                        cluster.append(door)
                        changed = True
                    else:
                        joined.append(door)
                pending = joined

            points = [tuple(point) for door in cluster for point in (door['a'], door['b'])]
            a, b = max(((a, b) for index, a in enumerate(points) for b in points[index + 1:]),
                       key=lambda pair: math.dist(*pair))
            line = LineString([a, b])
            center = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
            representative = max(cluster, key=lambda door: math.dist(door['a'], door['b']))
            result.append({
                'line': line, 'at': center, 'a': [round(a[0], 3), round(a[1], 3)],
                'b': [round(b[0], 3), round(b[1], 3)],
                'width': round(line.length, 3), 'depth': representative.get('depth', .18),
                'height': max(door.get('height', 2.3) for door in cluster),
                'type': representative.get('type', 'swing'),
                'evidence': representative.get('evidence', []), 'key': evidence,
            })
    return result


def safety_exits(page, floor_data, registration, arrows, floor):
    labels = safety_exit_labels(page, inset_plan_bounds(page))
    expected = {1: 6, 2: 3, 3: 3}[floor]
    if len(labels) != expected:
        raise ValueError(f'建筑{floor + 13} 消防小图应提取 {expected} 个安全出口标注，实际 {len(labels)} 个')
    openings = opening_groups(floor_data)
    if floor > 1:
        stairs = json.loads(STAIRS_CONFIG.read_text())
        stair_openings = []
        for stair in stairs:
            if stair.get('firstFloor', 0) > floor:
                continue
            bounds = stair.get('exitBounds') or [
                stair['bounds'][0] - .36, stair['bounds'][1] - .20,
                stair['start'], stair['bounds'][3] + .20,
            ]
            for opening in openings:
                x, z = opening['at']
                if opening['type'] == 'fire' and bounds[0] < x < bounds[2] and bounds[1] < z < bounds[3]:
                    stair_openings.append({**opening, 'stair': stair['id']})
        openings = stair_openings
    pairs = []
    for label_index, label in enumerate(labels):
        label_at = map_to_floor(label['atInsetPdf'], registration)
        for opening_index, opening in enumerate(openings):
            distance = opening['line'].distance(Point(label_at))
            pairs.append((distance, label_index, opening_index, label_at))

    chosen = {}
    used_openings = set()
    for distance, label_index, opening_index, label_at in sorted(pairs):
        if label_index in chosen or opening_index in used_openings:
            continue
        if distance > 7:
            continue
        chosen[label_index] = (opening_index, label_at, distance)
        used_openings.add(opening_index)
    if len(chosen) != expected:
        raise ValueError(f'建筑{floor + 13} 只能将 {len(chosen)}/{expected} 个出口标注匹配到建筑门洞')

    exits = []
    for serial, label_index in enumerate(sorted(chosen), 1):
        opening_index, label_at, distance = chosen[label_index]
        opening = openings[opening_index]
        routes = arrows
        if opening.get('stair') == 'LT2':
            # 建筑15/16: R01 is already inside the stair. Use the northward
            # route on the south side of FMZ1321 at the corridor approach.
            routes = [arrow for arrow in arrows if arrow['at'][1] > opening['at'][1] and arrow['direction'][1] < -.9]
        nearest_route = min(routes, key=lambda arrow: math.dist(arrow['at'], opening['at']))
        approach = (nearest_route['at'][0] - opening['at'][0], nearest_route['at'][1] - opening['at'][1])
        length = math.hypot(*approach)
        if length < .25:
            raise ValueError(f"{opening['evidence']} 安全出口附近缺少可用于判定朝向的疏散路线箭头")
        approach = [round(approach[0] / length, 4), round(approach[1] / length, 4)]
        exits.append({
            'id': f'F{floor}-E{serial:02}', 'at': [round(opening['at'][0], 3), round(opening['at'][1], 3)],
            'a': opening['a'], 'b': opening['b'], 'width': opening['width'],
            'depth': round(opening['depth'], 3), 'height': round(opening['height'], 3),
            'approach': approach, 'doorType': opening['type'], 'doorEvidence': opening['evidence'],
            'labelAt': [round(label_at[0], 3), round(label_at[1], 3)],
            'labelDoorDistance': round(distance, 3),
            'evidence': {'sheet': f'建筑{floor + 13}', 'layer': '疏散指示',
                         'insetLabelPdf': labels[label_index]['atInsetPdf']},
        })
    return exits


def main():
    plans = json.loads(PLAN_DATA.read_text())
    floors = []
    for floor_id in (1, 2, 3):
        blueprint = next(BLUEPRINTS.glob(f'建筑_{floor_id + 13}_*.pdf'))
        page = fitz.open(blueprint)[0]
        floor_data = plans['floors'][floor_id - 1]
        hydrants = hydrant_symbols(page, floor_id)
        registration = inset_registration(page, floor_id)
        arrows = route_arrows(page, floor_data, registration, floor_id)
        expected_hydrants = {1: 10, 2: 10, 3: 11}[floor_id]
        if len(hydrants) != expected_hydrants:
            raise ValueError(f'建筑{floor_id + 13} 应提取 {expected_hydrants} 处消火栓/灭火器，实际 {len(hydrants)} 处')
        exits = safety_exits(page, floor_data, registration, arrows, floor_id)
        floors.append({
            'id': floor_id,
            'evidence': {'sheet': f'建筑{floor_id + 13}', 'plan': '消防疏散图',
                         'insetRegistration': registration},
            'hydrants': list(mount_hydrants(floor_data, hydrants)),
            'exits': exits,
            'routeArrows': arrows,
        })

    result = {
        'coordinateSystem': '建筑14–16主平面校准坐标；单位米；与 plan-data.json 一致',
        'sources': [
            'docs/cad/source/建筑_14_一层平面图_A0(2).pdf · 一层消防疏散图',
            'docs/cad/source/建筑_15_二层平面图_A0(2).pdf · 二层消防疏散图',
            'docs/cad/source/建筑_16_三层平面图_A0(2).pdf · 三层消防疏散图',
        ],
        'legend': {'hydrant': 'EQUIP_消火栓：保留主图底边及朝向，mount为同侧实际墙面上的预览安装位',
                   'exit': '疏散指示层“安全出口”文字，与校准后的主平面门洞逐一匹配',
                   'route': '疏散指示层的填充箭头；仅保留落在楼层板面范围内的箭头'},
        'floors': floors,
    }
    OUTPUT.write_text(json.dumps(result, ensure_ascii=False, indent=2) + '\n')
    counts = ', '.join(f"{floor['id']}F: {len(floor['exits'])}个出口 / {len(floor['routeArrows'])}个路线箭头 / {len(floor['hydrants'])}处设备"
                       for floor in floors)
    print(f'写入 {OUTPUT.relative_to(ROOT)} · {counts}')


if __name__ == '__main__':
    main()
