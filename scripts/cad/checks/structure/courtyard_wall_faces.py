#!/usr/bin/env python3
"""Measure the courtyard masonry directly against the original WALL strokes."""

import argparse
import json
import math
from pathlib import Path

import fitz
from shapely import union_all
from shapely.geometry import LineString, Point, Polygon

from scripts.shared.paths import ROOT
from scripts.cad.extract.podium.calibration import ORIGIN, METRES_PER_POINT


REQUIRED = {1: {2987}, 2: {3711, 3730}, 3: {3999, 4191, 35928}}


def metres(point):
    return tuple((value - origin) * METRES_PER_POINT for value, origin in zip(point, ORIGIN))


def check(floor, page):
    solids = union_all([Polygon(p[0], p[1:]) for p in floor['walls'] + floor['columns']])
    plate = union_all([Polygon(p[0], p[1:]) for p in floor['structureSlab']])
    court = Polygon(floor['court'])
    openings = union_all([LineString([w['a'], w['b']]).buffer(w.get('depth', .18) / 2 + .006, cap_style=2)
                          for w in floor['windows'] + floor['doors'] + floor['passages']])
    faces, failures, covered = [], [], set()
    for index, path in enumerate(page.get_drawings()):
        if path.get('layer') != 'WALL':
            continue
        for item in path['items']:
            if item[0] != 'l':
                continue
            a, b = metres(item[1]), metres(item[2])
            line = LineString([a, b])
            if not .04 < line.length < 10 or line.distance(court) > .30:
                continue
            axis = [(b[i] - a[i]) / line.length for i in (0, 1)]
            for side in [-1, 1]:
                normal = [-axis[1] * side, axis[0] * side]
                samples = []
                for t in [.11, .29, .51, .73, .89]:
                    at = [a[i] + (b[i] - a[i]) * t for i in (0, 1)]
                    if openings.covers(Point(at)):
                        continue
                    outside = Point([at[i] + normal[i] * .18 for i in (0, 1)])
                    behind = Point([at[i] - normal[i] * .16 for i in (0, 1)])
                    if not court.contains(outside) or not solids.covers(behind):
                        continue
                    # A line inside a real column/return is not an exposed face.
                    if solids.covers(Point([at[i] + normal[i] * .006 for i in (0, 1)])):
                        continue
                    section = LineString([outside, behind]).intersection(solids)
                    if section.is_empty:
                        error = .34
                    else:
                        error = abs(outside.distance(section) - .18)
                    slab_error = plate.distance(Point(at))
                    samples.append({'at': at, 'error': error, 'slabError': slab_error})
                    if error > .004 or slab_error > .004:
                        failures.append({'floor': floor['id'], 'path': index, 'at': at,
                                         'errorMm': error * 1000, 'slabErrorMm': slab_error * 1000})
                if samples:
                    covered.add(index)
                    faces.append({'floor': floor['id'], 'source': f'WALL{index}', 'a': a, 'b': b,
                                  'normal': normal, 'samples': samples})
    assert REQUIRED[floor['id']] <= covered, (floor['id'], 'CAD regression did not cover required original faces')
    assert len(faces) >= 15, (floor['id'], 'Courtyard survey is incomplete')
    return faces, failures


if __name__ == '__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--plan', type=Path, default=ROOT / 'src/data/generated/plan-data.json')
    cli.add_argument('--output', type=Path)
    args = cli.parse_args()
    faces, failures = [], []
    for floor in json.loads(args.plan.read_text())['floors']:
        with fitz.open(next((ROOT / 'docs/cad/source').glob(f'建筑_{floor["id"] + 13}_*.pdf'))) as doc:
            measured, errors = check(floor, doc[0])
        faces.extend(measured)
        failures.extend(errors)
    report = {'faces': faces, 'samples': sum(len(f['samples']) for f in faces),
              'maxErrorMm': max(s['error'] for f in faces for s in f['samples']) * 1000,
              'failures': failures}
    if args.output:
        args.output.write_text(json.dumps(report, ensure_ascii=False, indent=2) + '\n')
    print(json.dumps({k: (len(v) if k == 'faces' else v) for k, v in report.items() if k != 'failures'}, ensure_ascii=False))
    assert not failures, json.dumps(failures[:12], ensure_ascii=False)
