"""Apply the approved A2 fit-out within the original emergency hall ceiling.

Building 14 supplies the existing wall/column boundary. The 4.37 m front
reveal returns beside the 4.03 m desk; the outside hall keeps its fittings.
Design basis: docs/design/triage-lighting-options/README.md.
"""

import json
import math
from shapely import set_precision
from shapely.geometry import LineString, Point, Polygon
from scripts.ceilings.geometry import encode, polygon
from scripts.shared.paths import SRC


def split_triage(hall):
    config = json.loads((SRC / 'data/config/triage-ceiling.json').read_text())
    x, z = config['origin']
    yaw = config['yaw']
    c, s = math.cos(yaw), math.sin(yaw)

    def world(u, v):
        return x + c * u + s * v, z - s * u + c * v

    left, back, right, front = config['bounds']
    # Lift the source's 1 mm precision before intersecting the diagonal edge.
    # The original CAD boundary stays exact while the new edge keeps its angle.
    original = set_precision(polygon(hall['polygons'][0]), 0)
    mask = Polygon([world(left, back), world(right, back),
                    world(right, front), world(left, front)])
    triage = original.intersection(mask)
    remaining = original.difference(triage)
    fixtures = []
    for kind, u, v, w, d in config['fixtures']:
        X, Z = world(u, v)
        # Fixture coordinates follow the existing zone-angle convention.
        fixtures.append([kind, round(c * X - s * Z, 6), round(s * X + c * Z, 6), w, d])
    reveal = LineString([world(left, back), world(left, front),
                         world(right, front), world(right, back)]).intersection(original)
    edges = [reveal] if reveal.geom_type == 'LineString' else list(reveal.geoms)
    return [
        {**hall, 'polygons': encode(remaining),
         'fixtures': [item for item in hall['fixtures'] if not triage.covers(Point(item[1:3]))]},
        {'name': '预检分诊 · 同高柔光', 'kind': 'triage', 'polygons': encode(triage),
         'angle': -yaw, 'fixtures': fixtures,
         'reveal': [[[round(a, 6), round(b, 6)] for a, b in edge.coords] for edge in edges]},
    ]
