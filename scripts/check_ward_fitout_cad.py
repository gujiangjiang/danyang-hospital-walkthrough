"""Compare ward fit-out definitions with the untouched Building 16 vectors."""
import json
from pathlib import Path

import fitz
from shapely import union_all
from shapely.geometry import LineString, Polygon

ROOT = Path(__file__).resolve().parents[1]
SCALE = 65.100 / (2527.08 - 681.72)
ORIGIN = (681.72, 544.88)


def bounds(path):
    r = path['rect']
    return [(r.x0 - ORIGIN[0]) * SCALE, (r.y0 - ORIGIN[1]) * SCALE,
            (r.x1 - ORIGIN[0]) * SCALE, (r.y1 - ORIGIN[1]) * SCALE]


with fitz.open(next((ROOT / 'blueprints').glob('建筑_16_*'))) as doc:
    paths = doc[0].get_drawings()
    storage = json.loads((ROOT / 'src/spaces/ward/storage/layouts.json').read_text())
    for bank in storage:
        source = [paths[i] for i in bank['paths']]
        assert all(p['layer'] == 'FF-活动家具' for p in source), bank['id']
        rects = [bounds(p) for p in source]
        measured = [min(r[0] for r in rects), min(r[1] for r in rects),
                    max(r[2] for r in rects), max(r[3] for r in rects)]
        assert max(abs(a - b) for a, b in zip(measured, bank['bounds'])) < .0002, bank['id']
        assert len(source) == bank['bays'], bank['id']
    print(f'建筑16：{len(storage)}组柜列、{sum(b["bays"] for b in storage)}个CAD柜格与原矢量路径一致。')
    bathrooms = json.loads((ROOT / 'src/spaces/ward/patient-bathroom/layout.json').read_text())
    for room in bathrooms:
        shower = room['shower']
        p = paths[shower['path']]
        assert p['layer'] == 'LVTRY' and len(p['items']) == 4, room['id']
        b = bounds(p)
        assert max(abs(a - v) for a, v in zip(shower['drain'], [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2])) < .001, room['id']
        if 'toilet' in room:
            x, z, degrees, index = room['toilet']
            p = paths[index]
            assert p['layer'] == '0' and len(p['items']) == 1, room['id']
            b = bounds(p)
            assert .40 < max(b[2] - b[0], b[3] - b[1]) < .43, room['id']
            along = abs(z - (b[1] + b[3]) / 2) if abs(degrees) == 90 else abs(x - (b[0] + b[2]) / 2)
            normal = abs(x - (b[0] + b[2]) / 2) if abs(degrees) == 90 else abs(z - (b[1] + b[3]) / 2)
            assert along < .002 and .38 < normal < .45, room['id']
        basin = room['basin']
        if basin.get('new'):
            oval = paths[basin['path']:basin['path'] + 16]
            assert all(p['layer'] == '0' and len(p['items']) == 1 and p['items'][0][0] == 'c' for p in oval), room['id']
            rects = [bounds(p) for p in oval]
            centre = [(min(r[0] for r in rects) + max(r[2] for r in rects)) / 2,
                      (min(r[1] for r in rects) + max(r[3] for r in rects)) / 2]
            assert max(abs(a - b) for a, b in zip(centre, basin['at'])) < .002, room['id']
    print('建筑16：17处新增坐便器、18处淋浴/地漏、10处原识别遗漏的分段椭圆洗手盆与原图一致。')

    floor = json.loads((ROOT / 'src/data/generated/plan-data.json').read_text())['floors'][2]
    balconies = [w for w in floor['windows'] if 'MLC1 阳台门联固定玻璃' in w.get('evidence', [])]
    doors = [d for d in floor['doors'] if d.get('evidence') == ['建筑16', 'MLC1']]
    assert len(balconies) == len(doors) == 2
    for start in (4636, 4763):
        frame = paths[start:start + 6]
        assert all(p['layer'] == 'WINDOW' for p in frame)
        left, near, right, _ = bounds(frame[0])
        _, far, _, _ = bounds(frame[1])
        match, = [w for w in balconies if abs(w['a'][0] - left) < .006]
        assert match['type'] == 'glass' and match['low'] == .065 and match['high'] == 2.22
        assert abs(match['b'][0] - right) < .002 and abs(match['a'][1] - (near + far) / 2) < .002
        assert abs(match['depth'] - (far - near)) < .002
        door, = [d for d in doors if abs(d['b'][0] - left) < .006]
        assert door['glazed'] and abs(door['b'][1] - match['a'][1]) < .005
    print('建筑16：南北两处MLC1门联玻璃与WINDOW4636–4641/4763–4768原框、门垛及窗宽一致。')

    # Independently find the outer U/quad frames from their original drawing
    # layer, measured thickness and row, rather than enumerating model panes.
    frames = []
    for index, drawing in enumerate(paths):
        x, z, X, Z = bounds(drawing)
        if (drawing['layer'] == 'WALL-增加' and 16 < x < X < 53
                and .20 < X - x < 2 and abs(Z - z - .1016) < .0002
                and min(abs(z - 1.27), abs(z - 22.67366)) < .0002):
            frames.append((index, x, z, X, Z))
    panes = [w for w in floor['windows'] if w.get('wardAnteGlazing')]
    assert len(frames) == len(panes) == 24, (len(frames), len(panes))
    walls = union_all([Polygon(p[0], p[1:]) for p in floor['walls']])
    columns = union_all([Polygon(p[0], p[1:]) for p in floor['columns']])
    for index, x, z, X, Z in frames:
        pane, = [w for w in panes if abs(w['a'][0] - x) < .001 and abs(w['b'][0] - X) < .001
                 and abs(w['a'][1] - (z + Z) / 2) < .001]
        assert pane['type'] == 'glass' and index in pane['wardAnteGlazing']['paths'], index
        assert abs(pane['depth'] - (Z - z)) < .0002, index
        for t in [.1, .3, .5, .7, .9]:
            a = x + (X - x) * t
            section = LineString([(a, z - .02), (a, Z + .02)])
            assert walls.intersection(section).length < .001, (index, '玻璃后仍有实墙')
            assert columns.intersection(section).length < .001, (index, '误切结构柱')
    print('建筑16：独立反查24个门侧四线框，固定玻璃全厚洞口与原图一致，120条截面无实墙遮挡。')
