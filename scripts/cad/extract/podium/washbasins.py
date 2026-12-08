import math
from shapely import affinity
from shapely.geometry import Point, box
from scripts.cad.extract.podium.calibration import METRES_PER_POINT, inside_sheet, metres
from scripts.cad.geometry import points

def washbasins(page, number, shell, solids):
    """Recognize the round basin symbol by its drain and two tap holes.

    A small concentric drain pair alone is insufficient (chairs and equipment
    also contain circles). Both tap holes must be present and paired behind it.
    """
    circles = []
    for index, path in enumerate(page.get_drawings()):
        rect = path['rect']
        diameter = rect.width * METRES_PER_POINT
        if (len(path['items']) == 4 and all(op[0] == 'c' for op in path['items'])
                and abs(rect.width - rect.height) < .06 and .018 < diameter < .09 and inside_sheet(rect)):
            circles.append((index, metres(rect.tl + (rect.br - rect.tl) / 2), diameter))
    result = []
    for index, at, diameter in circles:
        if not .05 < diameter < .077 or not shell.covers(Point(at)):
            continue
        inner = any(i != index and math.dist(at, p) < .0036 and .65 < d / diameter < .80 for i, p, d in circles)
        taps = [p for _, p, d in circles if .021 < d < .039 and .06 < math.dist(at, p) < .20]
        taps = sorted(set((round(p[0], 3), round(p[1], 3)) for p in taps))
        if not inner or len(taps) != 2 or math.dist(*taps) < .12:
            continue
        if any(math.dist(at, b['symbol']) < .02 for b in result):
            continue
        rear = tuple((taps[0][i] + taps[1][i]) / 2 - at[i] for i in (0, 1))
        length = math.hypot(*rear)
        front = tuple(-v / length for v in rear)
        yaw = math.atan2(front[0], front[1])
        aligned = round(yaw / (math.pi / 4)) * math.pi / 4
        if abs(yaw - aligned) < .05:
            yaw = aligned
            front = math.sin(yaw), math.cos(yaw)
        # The CAD mark is the drain, close to the rear edge. Offset the basin
        # body into the room, then check its whole footprint against masonry.
        pose = None
        for offset in (.10, .14, .18, .22, .26, .30, .34, .38):
            x, z = [at[i] + front[i] * offset for i in (0, 1)]
            footprint = affinity.rotate(box(-.28, -.225, .28, .225), -math.degrees(yaw), origin=(0, 0))
            footprint = affinity.translate(footprint, xoff=x, yoff=z)
            if shell.covers(footprint) and footprint.intersection(solids).area < .0002:
                pose = [round(x, 3), round(z, 3)]
                break
        if pose is None:
            raise ValueError(f'建筑{number + 13}: basin at {at} needs a wall clearance review')
        result.append({'at': pose, 'yaw': round(yaw, 5), 'symbol': points([at])[0],
                       'evidence': [f'建筑{number + 13}', '圆形洗手盆：同心排水孔与成对龙头孔', index]})
    return result
