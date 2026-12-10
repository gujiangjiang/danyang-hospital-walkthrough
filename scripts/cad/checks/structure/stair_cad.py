#!/usr/bin/env python3
"""Independently check measured half-landing edges against original PDF lines."""
import json

import fitz
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

from scripts.shared.paths import ROOT
stairs = json.loads((ROOT / 'src/data/config/stairs.json').read_text())
floors = json.loads((ROOT / 'src/data/generated/plan-data.json').read_text())['floors']
scale = 65.1 / (2527.08 - 681.72)
samples = 0
for index, pdf in enumerate(sorted((ROOT / 'docs/cad/source').glob('*.pdf'))):
    page = fitz.open(pdf)[0]
    lines = []
    drawings = page.get_drawings()
    for path in drawings:
        if path.get('layer') not in ('WALL', 'WALL-增加', 'COLUMN'):
            continue
        for op in path['items']:
            if op[0] == 'l':
                lines.append(LineString([((p.x - 681.72) * scale, (p.y - 544.88) * scale) for p in op[1:]]))
    source = unary_union(lines)
    floor = floors[index]
    # LT2 east half landing: the original COLUMN projects 59.3 mm beyond
    # WALL1556 / WALL2534 / WALL4959+5034+5037, ending at z=.7789.
    # Retain this real return instead of flattening the structural column.
    for x, z in [(16.5099, .30), (16.5099, .65), (16.5395, .7789),
                 (16.5692, 1.05), (16.5692, 1.80), (16.5692, 2.40)]:
        assert source.distance(Point(x, z)) < .002, (floor['id'], 'LT2 column return differs from PDF', x, z)
    shape = lambda key: unary_union([Polygon(p[0], p[1:]) for p in floor[key]])
    # LT2 western landing face is continuous in the PDF, including where the
    # horizontal guard strokes meet it. The navigation enclosure starts 41 mm
    # inside this wall; it must not define the guard removal's masonry cut.
    wall = shape('walls')
    # LT1 FMZ1423 exit: the long inner CAD face starts 118.5 mm before
    # the outer face's T junction. Both the short jamb and long wall are flush.
    for z in [9.70 + i * .025 for i in range(81)]:
        assert source.distance(Point(45.7199, z)) < .002, (floor['id'], 'LT1 exit CAD face missing', z)
        assert wall.covers(Point(45.714, z)), (floor['id'], 'LT1 exit wall has a false notch', z)
    west_exit = next(d for d in floor['doors'] if 'FMZ1423' in d.get('evidence', [])
                     and abs(d['a'][0] - 45.599) < .003)
    assert wall.intersection(LineString([west_exit['a'], west_exit['b']]).buffer(.001)).area < .0001, (
        floor['id'], 'LT1 exit opening must remain clear')
    # Compare the same doorway-wall family at LT3; retain its actual floor
    # offsets and the narrow southern jamb rather than imposing an LT1 repair.
    lt3_face = 14.4905 if floor['id'] == 1 else 14.300
    for z in [29.90 + i * .025 for i in range(21)] + [32.50 if floor['id'] == 1 else 32.548]:
        assert source.distance(Point(lt3_face, z)) < .003, (floor['id'], 'LT3 exit CAD face missing', z)
        assert wall.covers(Point(lt3_face - .006, z)), (floor['id'], 'LT3 exit wall has a notch', z)
    for z in [.20 + i * .025 for i in range(93)]:
        original = Point(10.2912, z)
        # 建筑14内面在栏杆符号接点留100mm线迹间断，外侧墙线连续；
        # 这里只延续同一直线的已测墙厚，不把栏杆横线作为凹槽边界。
        assert source.distance(original) < .002 or (1.278 <= z <= 1.381
               and source.distance(Point(10.1092, z)) < .002), (
            floor['id'], 'LT2 west wall CAD evidence missing', z)
        assert wall.covers(Point(10.285, z)), (floor['id'], 'LT2 west wall recessed or cracked', z)
    door = next(d for d in floor['doors'] if abs(d['a'][1] - 2.701) < .002
                 and abs(d['a'][0] - 10.29) < .02)
    assert abs(door['a'][0] - 10.290) < .0005, (floor['id'], 'LT2 south head must join west wall')
    first_path = (3471, 2604, 2599)[index]
    strokes = drawings[first_path:first_path + 6]
    assert all(path['layer'] == 'WINDOW' for path in strokes), 'LT2 north window lost its original symbol'
    light = next(w for w in floor['windows'] if abs(w['b'][0] - 12.0904) < .002 and abs(w['b'][1]) < .002)
    x = lambda value: (value - 681.72) * scale
    assert all(abs(light['a'][0] - x(path['rect'].x0)) < .002
               and abs(light['b'][0] - x(path['rect'].x1)) < .002 for path in strokes[:4]), 'LT2 north window jambs differ from CAD'
    if floor['id'] == 1:
        north = next(d for d in floor['doors'] if abs(d['a'][1]) < .002
                     and abs(d['a'][0] - 10.29) < .02)
        assert wall.covers(box(10.115, -.110, 10.285, .110)), 'LT2 north-west corner is not closed'
        assert abs(north['a'][0] - 10.290) < .0005, 'LT2 north head leaves an exterior light slit'
        assert north['b'] == light['a'] and north.get('sharedJamb') == 'b' and light.get('sharedJamb') == 'a', \
            'LT2 north door and fixed light must meet at the CAD jamb'
    else:
        assert not any(abs(d['a'][1]) < .002 and 10.28 < d['a'][0] < 12.1 for d in floor['doors']), \
            'LT2 upper north opening is a continuous window'
    for stair in stairs:
        ring = stair['enclosures'][index]
        shaft = Polygon(ring)
        assert shaft.is_valid
        assert shape('outline').covers(shaft), (floor['id'], stair['id'], 'outline clips stair enclosure')
        for a, b in zip(ring, ring[1:] + ring[:1]):
            edge = LineString([a, b])
            for i in range(max(1, round(edge.length / .18))):
                point = edge.interpolate((i + .5) / max(1, round(edge.length / .18)), normalized=True)
                if point.x <= stair['end'] + .025:
                    continue
                assert source.distance(point) < .008, (floor['id'], stair['id'], point, 'not an original wall face')
                samples += 1
        void = shaft.intersection(box(stair['start'], -10, 80, 60)).buffer(-.004)
        for key in ('slab', 'structureSlab'):
            if floor['id'] == stair.get('firstFloor'):
                assert void.difference(shape(key)).area < .0001, (floor['id'], stair['id'], key, 'missing landing slab')
            else:
                assert shape(key).intersection(void).area < .0001, (floor['id'], stair['id'], key, 'stair opening was infilled')
        assert shape('soffit').intersection(shaft.buffer(-.004)).area < .0001
    print(f"建筑{14 + index}: LT1–LT3真实内墙线、半平台及楼板/吊顶井口通过原PDF复核")
assert samples > 200
wall = unary_union([Polygon(p[0], p[1:]) for p in floors[0]['walls']])
assert wall.covers(box(15.60, -.11, 16.45, .11)), '建筑14 WALL1554/1555北侧原墙仍被主轮廓裁掉'
print(f'{samples}处原始PDF墙线采样通过，1F LT2北侧原墙厚度完整。')
