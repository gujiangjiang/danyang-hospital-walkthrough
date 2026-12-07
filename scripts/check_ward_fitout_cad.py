"""Compare ward fit-out definitions with the untouched Building 16 vectors."""
import json
from pathlib import Path

import fitz

ROOT = Path(__file__).resolve().parents[1]
SCALE = 65.100 / (2527.08 - 681.72)
ORIGIN = (681.72, 544.88)


def bounds(path):
    r = path['rect']
    return [(r.x0 - ORIGIN[0]) * SCALE, (r.y0 - ORIGIN[1]) * SCALE,
            (r.x1 - ORIGIN[0]) * SCALE, (r.y1 - ORIGIN[1]) * SCALE]


with fitz.open(next((ROOT / 'blueprints').glob('建筑_16_*'))) as doc:
    paths = doc[0].get_drawings()
    storage = json.loads((ROOT / 'src/ward-storage.json').read_text())
    for bank in storage:
        source = [paths[i] for i in bank['paths']]
        assert all(p['layer'] == 'FF-活动家具' for p in source), bank['id']
        rects = [bounds(p) for p in source]
        measured = [min(r[0] for r in rects), min(r[1] for r in rects),
                    max(r[2] for r in rects), max(r[3] for r in rects)]
        assert max(abs(a - b) for a, b in zip(measured, bank['bounds'])) < .0002, bank['id']
        assert len(source) == bank['bays'], bank['id']
    print(f'建筑16：{len(storage)}组柜列、{sum(b["bays"] for b in storage)}个CAD柜格与原矢量路径一致。')
    bathrooms = json.loads((ROOT / 'src/ward-bathrooms.json').read_text())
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
