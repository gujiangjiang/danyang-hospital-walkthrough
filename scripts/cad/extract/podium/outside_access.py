import math
from shapely import union_all
from shapely.geometry import box
from scripts.cad.extract.podium.calibration import metres
from scripts.cad.geometry import encode, points

def exterior_access(page, number):
    """建筑14药房北平台；尺寸和踏面线直接取原始矢量路径。"""
    if number != 1:
        return []
    drawings = page.get_drawings()
    edges = []
    for index in range(1929, 1934):
        path = drawings[index]
        assert path['layer'] == '0'
        op, a, b = max(path['items'], key=lambda item: math.dist(item[1], item[2]))
        assert op == 'l'
        edges.append(sorted([metres(a), metres(b)]))
    left, right = edges[0][0][0], edges[0][1][0]
    levels = [edge[0][1] for edge in edges]
    side = drawings[1934]
    assert side['layer'] == '0'
    east = metres(side['items'][0][1])[0]
    bypass = metres(side['items'][3][1])[0]
    south = metres(drawings[1946]['items'][0][1])[1]
    terrace = union_all([box(left, levels[-1], east, south), box(bypass, 0, east, levels[-1])])
    top, ground = .020, -.750  # 原图平台 +.020、室外 -.750；四等分踢面。
    steps = [{'polygon': encode(box(left, low, right, high))[0],
              'y': round(ground + (i + 1) * (top - ground) / 4, 4)}
             for i, (low, high) in enumerate(zip(levels, levels[1:]))]
    # 原图未限定场地边界：只补北侧2m可回转落地，明确为场景预览。
    landing = box(left, levels[0] - 2, right, levels[0])
    return [{
        'id': 'pharmacy-north', 'name': '急诊药房北门平台',
        'platform': encode(terrace), 'y': top, 'steps': steps,
        'landing': {'polygon': encode(landing)[0], 'y': ground, 'preview': True},
        'groundCut': encode(box(left, levels[0] - 2, right, levels[-1]))[0][0],
        'reference': [points(edge) for edge in edges],
        'evidence': ['建筑14', '0:1929–1934、1973；WALL1946；COLUMN1257',
                     '平台 +.020，室外 -.750；四级台阶，踢面192.5mm'],
    }]

def exterior_canopies(page, number):
    if number != 1:
        return []
    drawings = page.get_drawings()
    columns = []
    for index in (1345, 1347):
        path = drawings[index]
        assert path['layer'] == 'COLUMN' and path['items'][0][0] == 'qu'
        q = path['items'][0][1]
        columns.append([points(map(metres, [q.ul, q.ur, q.lr, q.ll]))])
    edge = drawings[1010]
    assert edge['layer'] == '0'
    a, b = map(metres, edge['items'][0][1:])
    # 图示柱位与右侧入口外缘约束平面；未提供雨篷立面/构造详图。
    left = min(p[0] for p in columns[0][0]) - .18
    canopy = encode(box(left, 29.675, a[0], max(a[1], b[1])))[0]
    return [{
        'id': 'inpatient-entry', 'name': '住院部入口门廊',
        'polygon': canopy, 'deck': canopy, 'columns': columns,
        'underside': 6.73, 'top': 7.03, 'ceiling': 6.70,
        'reference': [points([a, b]), *[[p, ring[(i + 1) % len(ring)]]
                      for column in columns for ring in column for i, p in enumerate(ring)]],
        'evidence': ['建筑14', 'COLUMN1345/1347；0:1010入口右外缘', '建筑15：室内门厅上空'],
        'preview': '原门廊柱位；按用户实景约1.5层恢复6.70m天花，雨篷厚度、标高和灯具为外观预览',
    }]
