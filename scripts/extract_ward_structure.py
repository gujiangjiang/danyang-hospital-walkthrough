#!/usr/bin/env python3
"""Align the 2019 ward plans with the newer podium CAD and build shell data."""

import argparse
import hashlib
import json
from pathlib import Path

import fitz
from shapely import set_precision, union_all
from shapely.geometry import MultiPoint, Polygon, box

from extract_plans import ROOT, encode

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
        if centre.distance(match.centroid) < .1:
            if column.symmetric_difference(match).area < .12:
                column = match
        if footprint.buffer(.12).covers(column.centroid):
            fills.append(column.intersection(footprint))
    return set_precision(union_all(fills), .001)


def extract(pdf_dir, podium):
    court = Polygon(podium[0]['court'])
    refs, profiles = {}, []
    podium_columns = [Polygon(ring, holes) for ring, *holes in podium[2]['columns']]
    for sheet, floors, profile in contours(court):
        file = pdf_dir / f'{sheet}.pdf'
        if sheet not in refs:
            refs[sheet] = {'sha256': hashlib.sha256(file.read_bytes()).hexdigest(),
                           'registration': REGISTRATION[sheet]}
        assert profile.is_valid and profile.intersection(court).area < .001, floors
        with fitz.open(file) as pdf:
            fills = columns(pdf[0], sheet, profile, podium_columns)
        profiles.append({'floors': floors, 'reference': sheet, 'footprint': encode(set_precision(profile, .001)),
                         'columns': encode(fills, .015)})
    return {'sources': refs, 'profiles': profiles,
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
