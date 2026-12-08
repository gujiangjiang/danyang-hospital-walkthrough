import math
from shapely import union_all
from shapely.geometry import LineString, Point
from scripts.cad.rules.openings import detect_doors, overlap, swings
from scripts.cad.rules.review import THRESHOLD_APPROACHES, reviewed_doors
from scripts.cad.extract.podium.reference import CLINIC_DUTY_ROOMS, WALL_LAYERS
from scripts.cad.geometry import polies, span_box

# 靠护士站的治疗室及输液配套用房，门牌按原门扇对应的房间安装。
ROOM_ENTRANCES = {
    1: {('WINDOW', 3700): '治疗室'},
    2: {('WALL-增加', 17716): '治疗室', ('WALL-增加', 17839): '大型输液库', ('WALL-增加', 17926): '注射室'},
    3: {('WINDOW', 4153): '治疗室', ('WINDOW', 5433): '治疗室'},
}


def determine_doors(records, lines, wall, columns, floor):
    curtain = lines['CURTWALL'] + lines['A-CURTWALL']
    outlines = [edge for layer in sorted(WALL_LAYERS) for edge in lines[layer]] + curtain
    for polygon in polies(columns):
        edge = list(polygon.exterior.coords)
        outlines.extend(zip(edge, edge[1:]))
    support = union_all([wall, columns, *[span_box(a, b, .041) for a, b in curtain]]).buffer(.009)
    doors, consumed = detect_doors(records, outlines, support)

    reviewed = reviewed_doors(floor)
    measured = [LineString([d['a'], d['b']]) for d in reviewed]
    doors = [d for d in doors if not any(overlap(m, LineString([d['a'], d['b']])) for m in measured)]
    doors.extend(reviewed)
    axes = [LineString([d['a'], d['b']]) for d in doors]
    used_segments = {s for i in consumed if records[i][0] == 'WINDOW' for s in records[i][1]}
    for leaf in swings(records):
        if leaf.layer != 'WINDOW':
            continue
        for axis in axes:
            if axis.distance(Point(leaf.hinge)) > .10 or min(axis.distance(Point(p)) for p in leaf.ends) > .10:
                continue
            end = max(leaf.ends, key=lambda p: axis.distance(Point(p)))
            wing = LineString([leaf.hinge, end]).buffer(.067, cap_style=3)
            for index in range(leaf.record - 5, leaf.record + 7):
                layer, segments, _ = records.get(index, ('', (), ()))
                if layer == 'WINDOW':
                    used_segments.update((a, b) for a, b in segments if wing.covers(LineString([a, b])))
            break

    curtain_edges = [LineString(edge) for edge in curtain]
    # 建筑14：各诊室后侧 M1023，复用此前已从原弧线识别的门位及开启方向。
    staff_doors = {room['doorPath']: room['name'] for room in CLINIC_DUTY_ROOMS['1']} if floor == 1 else {}
    for door in doors:
        axis = LineString([door['a'], door['b']])
        if all(any(edge.distance(Point(p)) < .085 for edge in curtain_edges) for p in (door['a'], door['b'])):
            door['glazed'] = True
        x, z = axis.centroid.coords[0]
        for cx, cz, evidence in THRESHOLD_APPROACHES.get(floor, []):
            if math.dist((x, z), (cx, cz)) < .02:
                door['thresholdDepth'] = 1.60
                door['evidence'] = [*door.get('evidence', []), f'建筑{floor + 13}', evidence]
        if floor == 1 and abs(x - 6) < .08:
            if 33.6 < z < 35.1:
                door.update(room='急诊创伤科', height=2.30)
            if 37.6 < z < 39.1:
                door.update(room='急诊综合科', height=2.30)
        if floor == 1 and abs(z - 32.7) < .04 and 3.8 < x < 4.5:
            door.update(height=2.30, glazed=True)
        evidence = door.get('evidence', [])
        if evidence[:2] == ['DOOR', 'leaf+jambs'] and evidence[2] in staff_doors:
            door.update(room=staff_doors[evidence[2]], height=2.30, glazed=True)
        if evidence[1:2] == ['leaf+jambs']:
            room = ROOM_ENTRANCES[floor].get((evidence[0], evidence[2]))
            if room:
                door['room'] = room
    return doors, used_segments
