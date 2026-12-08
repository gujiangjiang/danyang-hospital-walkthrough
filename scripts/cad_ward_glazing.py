"""建筑16 M1023前区门两侧的四线固定玻璃，尺寸直接取原图。"""

from collections import defaultdict
import math

from shapely import union_all
from shapely.geometry import Polygon, box


# Each six-path symbol contains two inner frame strokes and one outer U on
# either side of the door. The same symbol also fronts 318's cabinet alcove.
FRAME_GROUPS = {
    '301': 35073, '302': 35067, '303': 35081, '304': 35087,
    '312': 32041, '313': 32035, '314': 32029, '315': 32005,
    '316': 32011, '317': 32017, '318': 32023, '318-storage': 61114,
}


def restore_ward_ante_glazing(floor, page, metres):
    """Restore the measured side frames and the M1023 glass doors between them."""
    if floor['id'] != 3:
        return floor
    drawings = page.get_drawings()
    columns = [Polygon(p[0], p[1:]) for p in floor['columns']]
    panels, cutouts = [], []
    for room, first in FRAME_GROUPS.items():
        frame_paths = f'WALL-增加{first}–{first + 5}'
        strokes = defaultdict(list)
        for index in range(first, first + 6):
            path = drawings[index]
            assert path['layer'] == 'WALL-增加', (room, index)
            for item in path['items']:
                if item[0] == 'l':
                    vertices = list(map(metres, item[1:]))
                elif item[0] == 'qu':
                    q = item[1]
                    vertices = list(map(metres, [q.ul, q.ur, q.lr, q.ll, q.ul]))
                else:
                    raise ValueError(f'病房前区玻璃框含非直线符号：{room}/{index}')
                for a, b in zip(vertices, vertices[1:]):
                    if abs(a[1] - b[1]) < .0001 and abs(a[0] - b[0]) > .20:
                        strokes[tuple(round(x, 4) for x in sorted((a[0], b[0])))].append((a[1], index))
        assert len(strokes) == 2, (room, strokes)
        for side, ((left, right), lines) in enumerate(sorted(strokes.items())):
            offsets = sorted(z for z, _ in lines)
            assert len(offsets) == 4 and .100 < offsets[-1] - offsets[0] < .103, (room, lines)
            z = (offsets[0] + offsets[-1]) / 2
            jamb = right if side == 0 else left
            door, = [door for door in floor['doors']
                     if any(math.dist(end, (jamb, z)) < .003 for end in (door['a'], door['b']))]
            if side == 0:
                # Match the 2.30 m M1023 leaf and transom in the annotated
                # south partitions. Keep the original hinge and swing.
                door.update(wardAntePartition=room, glazed=True, privacy=True, height=2.30)
                if room != '318-storage':
                    door['wardBathroomAnte'] = room
                door['evidence'].append('建筑16：31889–32004玻璃隔墙详内装设计' if room in ('317', '318')
                                        else f'建筑16：M1023与{frame_paths}组成玻璃隔断')
            door_at = [round((a + b) / 2, 4) for a, b in zip(door['a'], door['b'])]
            panel = dict(a=[left, round(z, 4)], b=[right, round(z, 4)],
                         depth=round(offsets[-1] - offsets[0], 4),
                         frameDepth=round(offsets[2] - offsets[1], 4),
                         type='glass', outside=False, low=.065, privacy=True,
                         wardAnteGlazing=dict(room=room, side=side, door=door_at,
                                              paths=sorted({i for _, i in lines})),
                         evidence=['建筑16', 'M1023门两侧四线固定玻璃；玻璃隔墙详内装设计', frame_paths])
            panels.append(panel)
            near = offsets[0] - .004
            # At the narrow north sidelights, the old wall-joint recovery
            # bridged the gap back to COLUMN2147 etc. The original WALL5024/
            # 5025 terminate at the side jamb, leaving the space in front of
            # that column open. Clear that inferred infill up to its actual
            # column face, without cutting the separate structural column.
            if z < 6 and right - left < .30:
                supports = [column.bounds[3] for column in columns
                            if .10 < z - column.bounds[3] < .32
                            and min(right, column.bounds[2]) - max(left, column.bounds[0]) > right - left - .003]
                if supports:
                    near = min(near, max(supports))
            cutouts.append(box(left, near, right, offsets[-1] + .004))

    # Replace the four previously reviewed panes as well, keeping one physical
    # assembly per original frame and consistent source metadata for the map.
    floor['windows'] = [window for window in floor['windows'] if not any(
        abs(window['a'][0] - panel['a'][0]) < .003
        and abs(window['b'][0] - panel['b'][0]) < .003
        and abs(window['a'][1] - panel['a'][1]) < .003 for panel in panels)] + panels
    cutout = union_all(cutouts)
    walls = []
    for item in floor['walls']:
        polygon = Polygon(item[0], item[1:])
        if polygon.intersection(cutout).area < 1e-12:
            walls.append(item)
            continue
        clipped = polygon.difference(cutout)
        parts = [clipped] if clipped.geom_type == 'Polygon' else clipped.geoms
        for part in parts:
            if part.is_empty or part.geom_type != 'Polygon':
                continue
            walls.append([[list(p) for p in list(ring.coords)[:-1]] for ring in [part.exterior, *part.interiors]])
    floor['walls'] = walls
    return floor
