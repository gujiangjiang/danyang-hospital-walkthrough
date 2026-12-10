#!/usr/bin/env python3
"""Check the actual short masonry faces, independently of wall-face pairing."""

import argparse
import json
import math

import fitz
from shapely import union_all
from shapely.geometry import Point, Polygon, box

from scripts.cad.extract.podium.calibration import METRES_PER_POINT, ORIGIN
from scripts.shared.paths import ROOT


# Raw WALL outlines on 建筑14–16, including the FC甲5 column return,
# FC甲4/5 pier, north corner, east short jamb and south window returns.
OUTLINES = {
    1: [2966, 2967, 2968, 2989, 3181, 3467, 3468, 3687],
    2: [2634, 2635, 3732, 3733, 3769, 4535, 17942, 17943, 17944],
    3: [3979, 3980, 4001, 4002, 4192, 4389, 4390, 4499, 4500, 33451, 61137, 61138],
}


def check(floor, page):
    walls, columns = (union_all([Polygon(p[0], p[1:]) for p in floor[key]]) for key in ('walls', 'columns'))
    solids = walls.union(columns)
    # Window ends and real passages are allowed to interrupt a drawn outline.
    openings = []
    from shapely.geometry import LineString
    for w in floor['windows']:
        if not w.get('outside'):
            continue
        for assembly in (w, w.get('innerFireWindow')):
            if assembly:
                openings.append(LineString([assembly['a'], assembly['b']]).buffer(assembly['depth'] / 2 + .004, cap_style=2))
    for door in [*floor['doors'], *floor['passages']]:
        openings.append(LineString([door['a'], door['b']]).buffer(door.get('depth', .24) / 2 + .005, cap_style=2))
    openings = union_all(openings)
    paths = page.get_drawings()
    samples = 0
    for index in OUTLINES[floor['id']]:
        path = paths[index]
        assert path['layer'] == 'WALL', (floor['id'], index, 'Original path changed')
        for item in path['items']:
            if item[0] == 'l':
                edges = [item[1:]]
            elif item[0] == 'qu':
                q = item[1]
                corners = [q.ul, q.ur, q.lr, q.ll]
                edges = list(zip(corners, corners[1:] + corners[:1]))
            else:
                raise AssertionError((floor['id'], index, item[0]))
            for a, b in edges:
                a, b = [tuple((v - o) * METRES_PER_POINT for v, o in zip(p, ORIGIN)) for p in (a, b)]
                steps = max(2, math.ceil(math.dist(a, b) / .01))
                for i in range(1, steps):
                    p = Point(a[0] + (b[0] - a[0]) * i / steps, a[1] + (b[1] - a[1]) * i / steps)
                    if openings.covers(p):
                        continue
                    # 3 mm allows the documented model precision, while the
                    # missing returns are tens to hundreds of millimetres wide.
                    assert solids.distance(p) <= .003, (floor['id'], index, 'Missing drawn masonry face', p.wkt)
                    samples += 1
    # Probe the complete interior of the FC甲5 end return too. Checking only
    # long courtyard edges missed this narrow column-side opening previously.
    cap = Polygon([(16.391416, 22.263035), (16.260184, 22.131798), (16.090849, 22.301133),
                   (16.306749, 22.517032), (16.391416, 22.432365)]).buffer(-.006)
    assert cap.difference(solids).area < .000002, (floor['id'], 'FC甲5 column return is still open')
    # The old wall was 1 mm shy of the column and contained a thin full-height
    # remnant along the secondary fire-frame outline. A broad coverage buffer
    # cannot catch either; check exact contact and empty space independently.
    section = box(16.388, 22.268, 16.394, 22.591)
    assert solids.covers(section), (floor['id'], 'FC甲5 墙垛与结构柱之间仍有透缝')
    frame_only = Polygon([(16.266, 22.125), (16.342, 22.049), (16.350, 22.060), (16.274, 22.136)])
    assert walls.intersection(frame_only).area < 1e-8, (floor['id'], 'FC甲5 附框区域有虚假整高墙边')
    print(f'{floor["id"]}F: {len(OUTLINES[floor["id"]])} 个原图短墙轮廓、{samples} 个10 mm面线采样及FC甲5整块端墙通过')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--plan', type=str, default=str(ROOT / 'src/data/generated/plan-data.json'))
    args = parser.parse_args()
    for floor in json.loads(open(args.plan, encoding='utf-8').read())['floors']:
        with fitz.open(next((ROOT / 'docs/cad/source').glob(f'建筑_{floor["id"] + 13}_*.pdf'))) as document:
            check(floor, document[0])
