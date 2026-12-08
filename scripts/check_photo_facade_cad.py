#!/usr/bin/env python3
"""Independently match the open roof's original columns to 建筑16 PDF fills."""
import json
from pathlib import Path

import fitz
from shapely import union_all
from shapely.geometry import Point, Polygon

root = Path(__file__).resolve().parents[1]
data = json.loads((root / 'src/data/generated/plan-data.json').read_text())
floor = data['floors'][2]
model = floor['openColonnade']
scale = 65.1 / (2527.08 - 681.72)


def metres(p):
    return ((p.x - 681.72) * scale, (p.y - 544.88) * scale)


with fitz.open(next((root / 'blueprints').glob('建筑_16_*.pdf'))) as doc:
    page = doc[0]
    drawings = page.get_drawings()
    for path_index, centre in zip([2232, 2107, 2208], model['posts']):
        path = drawings[path_index]
        assert path['layer'] == 'COLUMN' and path.get('fill'), path_index
        r = path['rect']
        source = Polygon([metres(p) for p in (r.tl, r.tr, r.br, r.bl)])
        match = [Polygon(p[0]) for p in floor['columns']
                 if Polygon(p[0]).buffer(.003).covers(Point(centre))]
        # Published polygons use the extractor's 2 mm precision grid; source
        # PDF bounds differ by <1 mm per face, including the 400 mm east post.
        assert len(match) == 1 and match[0].hausdorff_distance(source) < .0015 \
            and match[0].symmetric_difference(source).area < .002, path_index
    labels = [span['text'] for block in page.get_text('dict')['blocks']
              for line in block.get('lines', []) for span in line['spans']
              if fitz.Rect(span['bbox']).intersects(fitz.Rect(900, 1680, 1150, 1780))]
    assert any('屋面' in text for text in labels), labels

roof = Polygon(model['deck'][0], model['deck'][1:])
support = union_all([Polygon(p[0], p[1:]) for p in data['floors'][1]['terraceRoofs']])
slab = union_all([Polygon(p[0], p[1:]) for p in floor['slab']])
# The envelope runs to the wind-room wall face at x=21.150; the original slab
# steps outward at x=20.965. Its 185 mm edge strip is supported by that slab,
# not by the adjacent 2F terrace. Do not remove the original room's ceiling.
assert roof.difference(support.union(slab).buffer(.002)).area < .001, 'Roof deck left the original setback/slab'
soffit = union_all([Polygon(p[0], p[1:]) for p in floor['soffit']])
outdoor = roof.difference(slab)
assert outdoor.area > 62 and outdoor.intersection(soffit).area < .002, 'Outdoor roof cannot get a suspended ceiling'
assert model['columnIndices'] == [25, 49], 'Only the two free-standing original columns belong to the pergola'
assert model['base'] == 9 and model['beamTop'] + model['base'] == 13.5
print('建筑16：西南屋面、三处原柱填充、二层退台承托及三层露天范围通过独立PDF复核。')
