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
