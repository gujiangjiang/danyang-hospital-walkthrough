"""Finish measured stair landing/exit walls after room/precision extraction."""

from shapely import union_all
from shapely.geometry import Polygon, box

from scripts.cad.geometry import encode


def restore_stair_landing_walls(floor):
    # 建筑14 WALL1579/1642/32391、建筑15 WALL2556/2595、建筑16
    # WALL2551/2590：西内墙一直位于x=10.2912。楼梯导航井口x=10.25
    # 比实墙内面保守41mm，不能把该余量当作中央栏杆的去墙范围。
    # Match the installed 2 mm wall grid, including the final door jamb face.
    patches = [box(10.250, 1.240, 10.290, 1.450),
               box(10.110, 2.600, 10.290, 2.790),
               # LT1西出口FMZ1423：建筑14 WALL1355/1476、建筑15
               # WALL2383/2461、建筑16 WALL4134/2437。内墙面x=45.7199
               # 从门垛连续到z=11.7094；内外线端点相差118.5mm，按较短
               # 平行线截墙会在z=9.8213–9.9398留下整高假豁口。
               box(45.479, 9.699, 45.720, 11.712)]
    if floor['id'] == 1:
        # 建筑14 WALL3486：西墙与北外墙的237mm厚转角。
        patches.append(box(10.110, -.120, 10.290, .120))
    patch = union_all(patches)
    affected = [index for index, encoded in enumerate(floor['walls'])
                if Polygon(encoded[0], encoded[1:]).intersects(patch)]
    revised = [Polygon(floor['walls'][index][0], floor['walls'][index][1:]) for index in affected]
    merged = union_all([*revised, patch], grid_size=.001)
    floor['walls'] = [polygon for index, encoded in enumerate(floor['walls'])
                      for polygon in (encode(merged) if index == affected[0]
                                      else [] if index in affected else [encoded])]
    # The old north-door review began at10.302, leaving a12mm full-height slit.
    # The south door shared a3mm endpoint offset on all three floors. Refit
    # these jambs only after room extraction; their original axes/far ends stay.
    for door in floor['doors']:
        if abs(door['a'][0] - 10.287) < .002 and abs(door['a'][1] - 2.701) < .002:
            door['a'][0] = 10.290
            door['evidence'] += ['西止口接原CAD西内墙；WALL1581/2558/2553']
        if floor['id'] == 1 and abs(door['a'][0] - 10.302) < .002 and abs(door['a'][1]) < .002:
            door['a'][0] = 10.290
            door['evidence'] += ['西止口接原CAD西内墙；WALL3486', '东止口与窄窗共线；WINDOW3476']
            door['sharedJamb'] = 'b'
            # WINDOW3471–3476：四线框外缘和两端收口完整，无独立墙垛。
            light, = [w for w in floor['windows'] if w['outside'] and abs(w['a'][1]) < .002
                      and abs(w['a'][0] - door['b'][0]) < .002 and abs(w['b'][0] - 12.090) < .002]
            light.update(a=door['b'], frameDepth=.0762, sharedJamb='a')
            light['evidence'] = ['建筑14', 'LT2北门东侧外窗；WINDOW3471–3476，与FMZ1323共用止口']
