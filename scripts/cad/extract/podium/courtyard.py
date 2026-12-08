import math
from shapely import union_all
from shapely.geometry import LineString, Polygon, box
from scripts.cad.rules.review import COURTYARD_GLAZING_ENDS
from scripts.cad.extract.podium.calibration import metres
from scripts.cad.extract.podium.reference import DIRECTIONS
from scripts.cad.geometry import dot, normal, points, polies, unproject

def courtyard_glazing_end_finish(floor, page):
    """Remove the obsolete full-height overlay beside the compact west window.

    Keep the source strip in reference.walls. Its unhatched outline adjoins an
    A-HANDRAIL run; the original COLUMN and WINDOW share the corridor face.
    Apply this local correction after cell/precision passes, so changing that
    assembly never resimplifies unrelated walls, rooms or structural slabs.
    """
    drawings = page.get_drawings()
    source, handrail = (drawings[i] for i in COURTYARD_GLAZING_ENDS[floor['id']])
    assert source['layer'] == 'WALL-增加' and not source.get('fill')
    assert handrail['layer'] == 'A-HANDRAIL'
    assert len(source['items']) == 1 and source['items'][0][0] == 'qu'
    quad = source['items'][0][1]
    strip = Polygon([metres(p) for p in [quad.ul, quad.ur, quad.lr, quad.ll]])
    x, z, X, Z = strip.bounds
    assert abs(X - x - .1016) < .001 and abs(Z - z - 1.0371) < .001
    column, = [Polygon(p[0], p[1:]) for p in floor['columns']
               if Polygon(p[0], p[1:]).distance(strip) < .003
               and abs(Polygon(p[0], p[1:]).bounds[0] - X) < .003]
    cx, cz, cX, cZ = column.bounds
    assert abs(cz - 22.602) < .003 and abs(cZ - 23.0) < .003
    window, = [w for w in floor['windows'] if w['outside']
               and math.dist(w['a'], (8.73, cZ)) < .003
               and math.dist(w['b'], (8.73, 29.39)) < .02]
    assert abs(window['a'][0] - window['depth'] / 2 - cx) < .003
    cutout = box(x - .002, cz - .010, cx + .002, Z + .002)
    result = []
    for item in floor['walls']:
        polygon = Polygon(item[0], item[1:])
        if polygon.intersection(cutout).area < 1e-12:
            result.append(item)
        else:
            result.extend([[list(p) for p in list(ring.coords)[:-1]]
                           for ring in [part.exterior, *part.interiors]]
                          for part in polies(polygon.difference(cutout)))
    floor['walls'] = result
    return floor

def courtyard_fire_windows(windows, lines, number):
    """建筑14–16 FC甲1–5 and 建筑16 FC乙1: drawn on WALL-增加.

    Require four complete, parallel source strokes at each reviewed bay.
    Read their actual offsets and jambs, including the 1F west 9 mm shift and
    each floor's different east short window. Layer names alone do not make
    these assemblies masonry. The north FC甲3 is 250 mm behind its outer
    window; the other five are about 170 mm behind theirs.
    """
    bays = [((9.45, 16.8), 'FC甲3'), ((8.73, 20.75), 'FC甲2'),
             ((12.296, 18.337), 'FC甲4'), ((15.009, 21.051), 'FC甲5'),
             ((16.521, 24.0), 'FC甲3'), ((16.521, 27.89), 'FC甲1')]
    if number == 3:
        # 建筑16 46379–46384 / 46391–46396，圈注33927–34121。
        # 北侧两组FC乙1比天井窗内退更深，最内框面距外窗轴379mm。
        bays += [((36.599, -1.2), 'FC乙1'), ((40.197, -1.2), 'FC乙1')]
    for at, code in bays:
        window, = [w for w in windows if math.dist(LineString([w['a'], w['b']]).centroid.coords[0], at) < .25]
        axis = LineString([window['a'], window['b']])
        direction = (window['b'][0] - window['a'][0], window['b'][1] - window['a'][1])
        u = max(DIRECTIONS, key=lambda u: abs(dot(direction, u)))
        start, end = sorted((dot(window['a'], u), dot(window['b'], u)))
        outside = dot(window['a'], normal(u))
        strokes = []
        for a, b in lines['WALL-增加']:
            c, d = sorted((dot(a, u), dot(b, u)))
            p, q = dot(a, normal(u)), dot(b, normal(u))
            offset = (p + q) / 2
            if (abs(p - q) < .008 and .10 < abs(offset - outside) < (.40 if code == 'FC乙1' else .32)
                    and abs(start - c) < .02 and abs(end - d) < .02
                    and abs(math.dist(a, b) - axis.length) < .02):
                strokes.append((offset, c, d))
        strokes.sort()
        assert len(strokes) == 4, (number, code, at, 'Expected four drawn inner fire-window faces', strokes)
        centre = (strokes[0][0] + strokes[-1][0]) / 2
        depth = strokes[-1][0] - strokes[0][0]
        frame_depth = strokes[2][0] - strokes[1][0]
        assert .09 < depth < .11 and .025 < frame_depth < .045, (number, code, strokes)
        c, d = max(s[1] for s in strokes), min(s[2] for s in strokes)
        window['innerFireWindow'] = {
            'a': points([unproject(c, centre, u)])[0], 'b': points([unproject(d, centre, u)])[0],
            'depth': round(depth, 3), 'frameDepth': round(frame_depth, 3),
            'evidence': [f'建筑{number + 13}', code, f'内侧增加{code[2]}级防火窗；钢附框固定，详装修',
                         'WALL-增加四条连续窗总成线；不是实体墙'],
        }

def courtyard_open_leaf_cutout(lines, number):
    """建筑15 WALL-增加 16856/16857: rest-room open leaf beside FC甲1.

    Its 51 mm faces were paired with the fire-window frame as 156 mm masonry.
    Keep the separately detected moving door (arc 16855), clearing only the
    source leaf's false backing and the small bridge back to the inner window.
    """
    if number != 2:
        return union_all([])
    leaves = [(a, b) for a, b in lines['WALL-增加']
              if abs(a[0] - b[0]) < .003 and 16.84 < a[0] < 16.90
              and abs(min(a[1], b[1]) - 26.598) < .003
              and abs(max(a[1], b[1]) - 27.576) < .003]
    assert len(leaves) == 2 and abs(leaves[0][0][0] - leaves[1][0][0]) < .055
    end = max(p[0] for leaf in leaves for p in leaf)
    start, stop = min(p[1] for leaf in leaves for p in leaf), max(p[1] for leaf in leaves for p in leaf)
    return box(16.637, start - .004, end + .004, stop + .004)
