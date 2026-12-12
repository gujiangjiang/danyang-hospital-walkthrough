from shapely.geometry import LineString, Point
from scripts.cad.rules.review import PEDIATRIC_DUTY_SCREEN
from scripts.cad.extract.podium.calibration import METRES_PER_POINT, metres
from scripts.cad.extract.podium.reference import (
    BALCONY_LIGHT,
    CASHIER_WINDOW,
    DIRECTIONS,
    PHARMACY_DESKS,
    PHARMACY_WINDOW,
    WAITING_WINDOW,
)
from scripts.cad.extract.podium.walls import axis_runs, paired_faces
from scripts.cad.geometry import dot, points, unproject


def review_triage_curtain_opening(floor):
    # 建筑14 WINDOW1903–1908、建筑15 WINDOW2308–2313、建筑16
    # WINDOW2287–2292定位斜面开口；2000mm平面尺寸不规定窗台高度。
    # 2026-12-11用户明确：室内由地面开至吊顶，外幕墙内仅设落地栏杆。
    window, = [w for w in floor['windows'] if w['outside']
               and abs((w['a'][0] + w['b'][0]) / 2 - 26.27) < .04
               and abs((w['a'][1] + w['b'][1]) / 2 - 42.43) < .04]
    window.update(low=0, curtainOpening=True)
    window['evidence'] += ['用户实拍及构造说明：地面至吊顶全高开口，内侧落地栏杆；高度为预览方案']


def review_pharmacy_north_window(floor, page):
    if floor['id'] != 1:
        return
    # 建筑14 WINDOW1952–1957: four parallel faces and two end closures.
    # The west end directly joins M1523 (DOOR1947–1951), without a wall pier.
    strokes = page.get_drawings()[1952:1958]
    assert all(path['layer'] == 'WINDOW' for path in strokes)
    faces = [path['rect'] for path in strokes[:4]]
    left = metres((faces[0].x0, faces[0].y0))[0]
    right = metres((faces[0].x1, faces[0].y0))[0]
    offsets = sorted(metres((rect.x0, rect.y0))[1] for rect in faces)
    window, = [w for w in floor['windows'] if w['outside']
               and abs(w['a'][0] - left) < .002 and abs(w['b'][0] - right) < .002
               and abs(w['a'][1] - sum(offsets) / 4) < .003]
    door, = [d for d in floor['doors'] if abs(d['b'][0] - left) < .002
             and abs(d['b'][1] - window['a'][1]) < .003]
    window.update(a=door['b'], b=[window['b'][0], door['b'][1]],
                  depth=round(offsets[-1] - offsets[0], 4),
                  frameDepth=round(offsets[2] - offsets[1], 4), sharedJamb='a')
    window['evidence'] = ['建筑14', '药房北窗WINDOW1952–1957；西端与M1523共用止口']
    door['sharedJamb'] = 'b'


def reviewed_windows(number):
    if number == 1:
        x, z, X, Z = CASHIER_WINDOW
        px, pz, pX, pZ = PHARMACY_WINDOW
        return [{'a': metres((x, z)), 'b': metres((X, Z)), 'depth': 5.04 * METRES_PER_POINT,
                 'type': 'cashier', 'code': 'C2815', 'height': 1.50, 'outside': False},
                {'a': metres((px, pz)), 'b': metres((pX, pZ)), 'depth': 5.16 * METRES_PER_POINT,
                 'type': 'pharmacy', 'outside': False,
                 'worktops': [[*points([metres((a, b))])[0], *points([metres((c, d))])[0]]
                              for a, b, c, d in PHARMACY_DESKS],
                 'evidence': ['建筑14', '急诊摆药东墙：发药窗口，详装修设计；标注2200',
                              'A-WINDOW矢量1936–1941；PDF窗轴x=851.82，y=709.04–771.32',
                              'FF-活动家具18004/18019：窗内两个原图桌面；高度及半幅玻璃为装修预览']},
                {'a': WAITING_WINDOW[0], 'b': WAITING_WINDOW[1], 'depth': .24,
                 'type': 'window', 'outside': True, 'evidence': ['建筑14候诊区外墙',
                 '用户要求的室内预览优化；沿原墙轴线开窗，不改变房间轮廓']},
                *[{'a': (a, 43.799), 'b': (b, 43.799), 'depth': .24, 'type': 'glass',
                   'outside': True, 'low': .065, 'high': 2.60,
                   'evidence': ['建筑14 M2421', '入口优化：固定侧玻璃，中央双扇保持2400净宽']}
                  for a, b in ((15.155, 15.955), (18.359, 19.159))]]
    if number == 2:
        # The east changing-room facade has the same diagonal run of windows
        # on all three drawings. The inner partition masks part of its symbol.
        screen = PEDIATRIC_DUTY_SCREEN
        # 儿科沿原图两段框轴；装修预览采用创伤科值班隔间的到顶玻璃做法。
        return [{'a': (56.5868, 19.0119), 'b': (59.8042, 15.7946), 'depth': .24,
                 'frameDepth': .078, 'cutoutDepth': .252,
                 'type': 'window', 'outside': True,
                 'evidence': ['建筑15', 'WINDOW2320–2325四线框；斜外窗240mm完整总成']},
                *[{'a': a, 'b': b, 'depth': .102, 'type': 'glass', 'outside': False,
                   'evidence': ['建筑15', '儿科圈注：玻璃隔断 1800 高，耐火极限不低于 0.75 h',
                                'A-CURTWALL 17437–17442']}
                  for a, b in (screen[:2], screen[2:])]]
    if number == 3:
        # The south fixed light is continuous with the MLC1 balcony jamb.
        return [dict(a=(53.949, 19.200), b=(55.533, 19.200), depth=.097, frameDepth=.0296,
                     outside=False, evidence=['建筑16', 'MLC1 阳台门联固定玻璃', 'WINDOW4763–4768'],
                     **BALCONY_LIGHT)]
    return []

def make_windows(lines, wall, columns, doors, slab, lightwell):
    pieces, result = [], []
    for layers, kind in [(['WINDOW', 'A-WINDOW', 'WIN', '_WIN'], 'window'),
                         (['CURTWALL', 'A-CURTWALL'], 'glass')]:
        stroke = [edge for layer in layers for edge in lines[layer]]
        minimum = .16 if kind == 'glass' else .36
        runs = axis_runs(stroke, .075)
        candidates = list(paired_faces(runs, .015, .23, minimum, 2.25))
        # WINDOW draws four parallel faces at a typical 240 mm facade:
        # two outer masonry/jamb faces and the inner ~80 mm frame faces.
        # Keep the existing symbol/door classification, then recover the
        # complete measured assembly for sills and heads. Otherwise
        # picking the first 80 mm pair shifts the axis by 80 mm and leaves
        # the courtyard sill disconnected from the slab on every storey.
        # Some east bays have a measured 199mm envelope. Recover that full
        # assembly too, instead of accepting an off-centre 72mm frame pair.
        # The 1F 500mm north bay is still a full 237mm wall assembly;
        # a frame-pair aspect ratio must not discard its outer faces.
        envelopes = sorted(paired_faces(runs, .14, .27, minimum, 1.25), key=lambda v: v[4], reverse=True)
        end_tolerance = .03
        if kind == 'glass':
            # 建筑14 CURTWALL3502–3505 / 1913, 建筑15 CURTWALL4358–4361 /
            # 4493–4496 and 建筑16 CURTWALL4809–4823: the outer strokes
            # meet the columns. The two frame strokes straddle the midplane;
            # allow short staggered ends where the jambs or returns differ.
            end_tolerance = .15
            framed = []
            for direction, centre, start, end, depth in envelopes:
                inner = [off for off, a, b in runs[direction]
                         if abs(a - start) < end_tolerance and abs(b - end) < end_tolerance
                         and .024 < abs(off - centre) < min(.060, depth / 2 - .008)]
                if len(inner) == 2 and abs(sum(inner) / 2 - centre) < .009:
                    framed.append((direction, centre, start, end, depth))
            envelopes = framed
        candidates.sort(key=lambda v: v[3] - v[2], reverse=True)
        for k, off, a, b, thick in candidates:
            u = DIRECTIONS[k]
            p, q = unproject(a, off, u), unproject(b, off, u)
            guide = LineString([p, q])
            if not slab.buffer(.23).covers(guide):
                continue
            # Ignore hinge/sash strokes perpendicular to an already selected opening.
            if any(k == k0 and abs(off - o) <= .255 and min(q1, b) - max(p1, a) >= .8 * (b - a)
                   for k0, o, p1, q1 in pieces):
                continue
            hit = guide.intersection(wall.union(columns).buffer(.028)).length
            if hit > (b - a) * .37:
                continue
            # True cutouts are attached to the wall at either jamb. Internal
            # curtain walls can terminate at the adjoining door frame instead.
            near_wall = min(wall.distance(Point(p)), wall.distance(Point(q)),
                            columns.distance(Point(p)), columns.distance(Point(q))) < .40
            if not near_wall and kind != 'glass':
                continue
            clipped = guide.difference(doors.union(columns))
            segments = [clipped] if clipped.geom_type == 'LineString' else getattr(clipped, 'geoms', [])
            for seg in segments:
                if seg.geom_type != 'LineString' or seg.length < minimum:
                    continue
                start, end = seg.coords[0], seg.coords[-1]
                mid = seg.centroid
                outside = min(slab.boundary.distance(mid), lightwell.boundary.distance(mid)) < .47
                window = {'a': start, 'b': end, 'depth': round(thick, 3),
                          'type': kind if kind == 'glass' or outside else 'vision', 'outside': outside}
                envelope = next((assembly for assembly in envelopes
                                 if outside and assembly[0] == k and abs(assembly[1] - off) < .125
                                 and abs(assembly[2] - a) < end_tolerance
                                 and abs(assembly[3] - b) < end_tolerance), None)
                if envelope:
                    _, centre, _, _, depth = envelope
                    frame = min((t for direction, o, c, d, t in candidates
                                 if direction == k and abs(o - centre) < .009
                                  and abs(c - a) < end_tolerance and abs(d - b) < end_tolerance), default=thick)
                    window.update(a=unproject(dot(start, u), centre, u),
                                  b=unproject(dot(end, u), centre, u), depth=round(depth, 3),
                                  frameDepth=round(frame, 3))
                result.append(window)
            pieces.append((k, off, a, b))
    return result
