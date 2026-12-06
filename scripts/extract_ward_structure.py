#!/usr/bin/env python3
"""Align the 2019 ward plans with the newer podium CAD and build shell data."""

import argparse
import hashlib
import json
import math
from pathlib import Path

import fitz
from shapely import set_precision, union_all
from shapely.geometry import LineString, MultiPoint, Polygon, box
from shapely.geometry.polygon import orient

from extract_plans import ROOT, encode, points, polies, span_box

# Metres per PDF point and PDF origin, fitted to shared COLUMN centres on
# the 7.2 m by 8.7 m bays of 建筑14–16. The old sheets are not dimensioned.
REGISTRATION = {
    '-1F': (.03725997, 369.117, 524.251),
    '4F': (.03760731, 376.641, 266.535),
    '5F-14F': (.03726485, 369.145, 443.325),
    '15F': (.03726485, 369.145, 443.325),
    '16F': (.03726485, 369.145, 443.325),
}

# Newer 2–3F outline and measured wall faces around the surviving east end.
# The two old northeast elevator shafts were farther north of this outline.
EAST_END = [
    (63.122, 5.19), (65.132, 5.19), (65.132, 6.354), (66.102, 6.354),
    (66.102, 14.52), (65.22, 14.52), (65.22, 15.72), (60.046, 15.72),
]
SOUTH = 24.72
SLOT = (31.202, 22.74, 38.401, SOUTH)
WALL = .24


def shape(polygons):
    return union_all([Polygon(ring, holes) for ring, *holes in polygons])


def contours(court):
    def ward(north):
        # The old west lift annex is omitted at the straight 4F wall.
        return Polygon([(5.878, -.124), *north, *EAST_END,
                        (53.31, 22.458), (53.31, SOUTH), (16.387, SOUTH),
                        (16.387, 22.602), (9.446, 15.688), (5.878, 15.688)])

    typical = ward([(15.567, -.124), (15.567, -1.308), (63.122, -1.308)])
    # The photo shows the 15F rear wall inboard of the standard wards.
    # Keep the west stair head; do not copy the old 15F north expansion.
    fifteen = ward([(16.919, -.124), (16.919, .475), (63.122, .475)])
    west16 = box(5.878, -.124, 16.919, 5.88)
    east16 = Polygon([(33.84, 1.55), (63.122, 1.55), *EAST_END,
                      (60.046, 14.517), (33.84, 14.517)])
    basement = Polygon([(-.378, 3.179), (2.878, 3.179), (2.878, -.124), (16.81, -.124),
                        (16.81, .516), (63.122, .516), *EAST_END,
                        (53.324, 23.561), (16.386, 23.561), (16.386, 21.43),
                        (9.469, 14.513), (-.378, 14.513)])
    x, z, right, south = SLOT
    slot = box(x, z, right, south + .05)
    return [('-1F', [0], basement.difference(court)),
            ('4F', [4], typical.difference(court)),
            ('5F-14F', [5, 6], typical.difference(court)),
            ('5F-14F', list(range(7, 15)), typical.difference(slot.union(court))),
            ('15F', [15], fifteen.difference(slot.union(court))),
            ('16F', [16], west16.union(east16))]


def columns(page, sheet, footprint, podium_columns):
    scale, origin_x, origin_z = REGISTRATION[sheet]
    fills = []
    for drawing in page.get_drawings():
        if drawing['layer'] != 'COLUMN' or not drawing.get('fill'):
            continue
        points = {((p.x - origin_x) * scale, (p.y - origin_z) * scale)
                  for item in drawing['items'] if item[0] == 'l' for p in item[1:]}
        column = MultiPoint(sorted(points)).convex_hull
        if column.geom_type != 'Polygon' or not .035 < column.area < 2.5:
            continue
        # Snap matching axes to the newer survey. Keep the outline on the
        # old sheet where the column section actually differs.
        centre = column.centroid
        match = min(podium_columns, key=lambda p: p.centroid.distance(centre))
        if centre.distance(match.centroid) < .1 and column.symmetric_difference(match).area < .12:
            column = match
        if footprint.buffer(.12).covers(column.centroid):
            fills.append(column.intersection(footprint))
    return set_precision(union_all(fills), .001)


def ward_windows(footprint, columns, podium, top):
    standard = [w for w in podium[2]['windows'] if w.get('outside') and w['type'] == 'window']
    north = [w for w in standard if w['a'][1] < -1 and w['b'][1] < -1]
    south = [w for w in standard if 24.5 < w['a'][1] == w['b'][1] < 24.7 and math.dist(w['a'], w['b']) < 3]
    # Where the lower podium extends farther south, use the same opposite bay
    # on the column grid. The 3F double-wide south opening spans two such bays.
    south += [w for w in north if w['a'][0] < 38 and not any(abs(w['a'][0] - s['a'][0]) < .02 for s in south)]
    west = [w for w in standard if w['a'][0] == w['b'][0] == -1.8]
    openings = []

    for polygon in polies(footprint):
        for ring in [orient(polygon, sign=-1).exterior, *orient(polygon, sign=-1).interiors]:
            for a, b in zip(ring.coords, list(ring.coords)[1:]):
                edge = LineString([a, b])
                if edge.length < .9:
                    continue
                x, z = a
                if a[1] == b[1] and z in (-1.308, .475, 1.55):
                    candidates = north
                elif a[1] == b[1] and z in (SOUTH, SLOT[1]):
                    candidates = south
                elif a[0] == b[0] == 5.878:
                    candidates = west
                else:
                    candidates = [w for w in standard if edge.distance(LineString([w['a'], w['b']])) < .4]

                narrowed = top and a[1] == b[1] == 1.55
                for w in candidates:
                    ax, az = w['a']
                    bx, bz = w['b']
                    width = math.dist(w['a'], w['b'])
                    if abs((bx - ax) * (b[1] - z) - (bz - az) * (b[0] - x)) > width * edge.length * .015:
                        continue
                    at = ((ax + bx - 2 * x) * (b[0] - x) + (az + bz - 2 * z) * (b[1] - z)) / (2 * edge.length)
                    projected_width = min(width, 1.26) if narrowed else width
                    left, right = at - projected_width / 2, at + projected_width / 2
                    if not .10 < left < right < edge.length - .10:
                        continue
                    p, q = [edge.interpolate(distance).coords[0] for distance in (left, right)]
                    solid = span_box(p, q, .55).intersection(columns)
                    if solid.area > .025:
                        continue
                    p, q = points([p, q])
                    openings.append({'a': p, 'b': q, 'panes': 2 if narrowed else math.ceil(width / 1.30),
                                     'sill': 1.19 if narrowed else .86, 'head': 2.52,
                                     'source': w['evidence'][0], 'axis': [w['a'], w['b']]})
    if not top:
        # The additional small light is on the short north-facing neck at the
        # northeast corner; the broad east-facing return stays solid.
        openings.append({'a': [65.977, 6.354], 'b': [65.257, 6.354], 'panes': 2,
                         'sill': .86, 'head': 2.52, 'source': '东北实拍', 'id': 'northeast-small'})
    return openings


def wall_band_data(wall, openings):
    heights = sorted({0, *[w[h] for w in openings for h in ('sill', 'head')]})
    bands = []
    for low, high in zip(heights, heights[1:] + [None]):
        cuts = union_all([span_box(w['a'], w['b'], .62) for w in openings if w['sill'] <= low < w['head']])
        bands.append({'low': low, 'high': high, 'polygons': encode(set_precision(wall.difference(cuts), .001))})
    return bands


def extract(pdf_dir, podium):
    court = Polygon(podium[0]['court'])
    refs, profiles, roofs = {}, [], {}
    podium_columns = [Polygon(ring, holes) for ring, *holes in podium[2]['columns']]
    traced = contours(court)
    by_floor = {n: profile for _, floors, profile in traced for n in floors}
    x, z, right, south = SLOT
    slot = box(x, z, right, south + .05)
    for sheet, floors, profile in traced:
        file = pdf_dir / f'{sheet}.pdf'
        if sheet not in refs:
            refs[sheet] = {'sha256': hashlib.sha256(file.read_bytes()).hexdigest(),
                           'registration': REGISTRATION[sheet]}
        assert profile.is_valid and profile.intersection(court).area < .001, floors
        with fitz.open(file) as pdf:
            fills = columns(pdf[0], sheet, profile, podium_columns)
        basement = floors == [0]
        wall = profile.difference(profile.buffer(-(.30 if basement else WALL), join_style=2))
        exposed_columns = fills.difference(wall)
        windows = [] if basement else ward_windows(profile, exposed_columns, podium, floors == [16])
        profiles.append({'floors': floors, 'reference': sheet,
                         'footprint': encode(set_precision(profile, .001)),
                         'columns': encode(set_precision(exposed_columns, .001), .015),
                         'windows': windows, 'bands': wall_band_data(wall, windows)})
        for n in floors:
            if n == 0:
                above = union_all([Polygon(p[0]) for p in podium[0]['structureSlab']])
            elif n == 16:
                above = Polygon()
            else:
                above = by_floor[n + 1]
            roof = profile.difference(above)
            if n == 6:
                roof = roof.difference(slot)
            roofs[n] = encode(set_precision(roof, .001), .005)
    base_roof = shape(podium[2]['terraceRoofs'])
    return {'sources': refs, 'profiles': profiles, 'roofs': roofs,
            'podiumRoof': encode(set_precision(base_roof.difference(by_floor[4]), .001), .005),
            'slotHead': encode(set_precision(by_floor[6].difference(by_floor[6].buffer(-WALL, join_style=2))
                                            .intersection(slot), .001)),
            'courtWalls': encode(set_precision(court.buffer(.20, join_style=2).difference(court).difference(by_floor[0]), .001)),
            'southRecess': {'a': [SLOT[0], SOUTH], 'b': [SLOT[2], SOUTH], 'back': SLOT[1], 'floors': [7, 15]}}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--pdf-dir', type=Path, required=True, help='Folder containing the 2019 reference drawings')
    parser.add_argument('--plan', type=Path, default=ROOT / 'src/plan-data.json')
    parser.add_argument('--output', type=Path, default=ROOT / 'src/ward-structure.json')
    args = parser.parse_args()
    data = extract(args.pdf_dir, json.loads(args.plan.read_text())['floors'])
    args.output.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')
    for profile in data['profiles']:
        print(f'{profile["floors"]}: {shape(profile["footprint"]).area:.1f} m² · {len(profile["columns"])}柱')


if __name__ == '__main__':
    main()
