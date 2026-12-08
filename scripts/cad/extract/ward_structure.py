#!/usr/bin/env python3
"""Align the 2019 ward plans with the newer podium CAD and build shell data."""

import argparse
import hashlib
import json
from pathlib import Path
import fitz
from shapely import set_precision, union_all
from shapely.geometry import Polygon, box
from scripts.shared.paths import ROOT
from scripts.cad.geometry import encode, span_box
from scripts.cad.extract.tower.circulation import (
    align_stair_end_walls,
    basement_roof,
    podium_connections,
    shaft,
    spare_rooms,
    stair_core,
    stair_opening,
)
from scripts.cad.extract.tower.columns import columns
from scripts.cad.extract.tower.footprints import contours, shape, wall_band_data
from scripts.cad.extract.tower.reference import (
    BASEMENT_STOPS,
    NORTHWEST_FLUE,
    NORTHWEST_FLUE_OPENING,
    REGISTRATION,
    SLOT,
    SOUTH,
    WALL,
)
from scripts.cad.extract.tower.windows import ward_windows

def extract(pdf_dir, podium):
    court = Polygon(podium[0]['court'])
    refs, profiles, roofs = {}, [], {}
    podium_columns = [Polygon(ring, holes) for ring, *holes in podium[2]['columns']]
    stairs = json.loads((ROOT / 'src/data/config/stairs.json').read_text())
    tower_stairs = [s for s in stairs if s['id'] != 'LT3']
    stair_cuts = union_all([stair_opening(s) for s in tower_stairs])
    stair_walls, stair_doors = zip(*(stair_core(s) for s in tower_stairs))
    lifts = podium[0]['lifts']
    shafts = {lift['id']: shaft(lift) for lift in lifts}
    stops = {key: ([0] if key in BASEMENT_STOPS else []) + list(range(1, 16 if key.startswith('JZ') else 17))
             for key in shafts}
    traced = contours(court)
    by_floor = {n: profile for _, floors, profile in traced for n in floors}
    x, z, right, south = SLOT
    slot = box(x, z, right, south + .05)
    for sheet, floors, profile in traced:
        basement = floors == [0]
        file = pdf_dir / f'{sheet}.pdf'
        if sheet not in refs:
            refs[sheet] = {'sha256': hashlib.sha256(file.read_bytes()).hexdigest(),
                           'registration': REGISTRATION[sheet]}
        assert profile.is_valid and (basement or profile.intersection(court).area < .001), floors
        with fitz.open(file) as pdf:
            fills = columns(pdf[0], sheet, profile, podium_columns)
        wall = profile.difference(profile.buffer(-(.30 if basement else WALL), join_style=2))
        lift_ids = [key for key in shafts if floors[0] in stops[key]]
        wells, lift_portals = zip(*(shafts[key] for key in lift_ids))
        portals = list(lift_portals)
        assert all(profile.buffer(.01).covers(well) for well in wells), floors
        cuts = union_all(wells)
        if not basement:
            assert profile.covers(NORTHWEST_FLUE), floors
            wall = wall.union(NORTHWEST_FLUE).difference(NORTHWEST_FLUE_OPENING)
            cuts = cuts.union(NORTHWEST_FLUE_OPENING)
        shaft_walls = union_all([well.buffer(.16, join_style=2).difference(well) for well in wells]).difference(cuts)
        spare, room_walls = [], []
        if basement:
            for name, room, door in spare_rooms():
                room_walls.append(room.buffer(.15, join_style=2).difference(room))
                portals.append(span_box(*door, .55))
                spare.append({'name': name, 'polygon': encode(room)[0]})
        reserve = union_all(room_walls)
        if floors[0] >= 5:
            reserve = reserve.union(union_all(stair_walls))
            portals += [span_box(*door, .55) for door in stair_doors]
        core = shaft_walls.union(reserve).intersection(profile).difference(wall).difference(cuts)
        core_low = core.difference(union_all(portals))
        exposed_columns = fills.difference(wall.union(core).union(cuts))
        slab = profile if basement else profile.difference(cuts.union(stair_cuts))
        windows = [] if basement else ward_windows(profile, exposed_columns, podium, floors == [16])
        profiles.append({'floors': floors, 'reference': sheet,
                         'footprint': encode(set_precision(profile, .001)),
                         'slab': encode(set_precision(slab, .001)),
                         'columns': encode(set_precision(exposed_columns, .001), .015),
                         'windows': windows, 'bands': wall_band_data(wall, windows),
                         'cores': [{'low': 0, 'high': 2.42, 'polygons': encode(set_precision(core_low, .001), .004)},
                                   {'low': 2.42, 'high': None, 'polygons': encode(set_precision(core, .001), .004)}],
                         'lifts': lift_ids, 'spareRooms': spare})
        for n in floors:
            if n == 0:
                roofs[n] = basement_roof(podium, profile)
                continue
            elif n == 16:
                above = Polygon()
            else:
                above = by_floor[n + 1]
            roof = profile.difference(above)
            if n == 6:
                roof = roof.difference(slot)
            elif n == 16:
                roof = roof.difference(NORTHWEST_FLUE_OPENING)
            roofs[n] = encode(set_precision(roof, .001), .005)
    return {'sources': refs, 'profiles': profiles, 'roofs': roofs,
            'liftStops': stops, 'towerStairs': [s['id'] for s in tower_stairs], 'stairDoors': stair_doors,
            **podium_connections(podium, by_floor[4], shafts, stairs),
            'slotHead': encode(set_precision(by_floor[6].difference(by_floor[6].buffer(-WALL, join_style=2))
                                            .intersection(slot), .001)),
            'southRecess': {'a': [SLOT[0], SOUTH], 'b': [SLOT[2], SOUTH], 'back': SLOT[1], 'floors': [7, 15]}}

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument('--pdf-dir', type=Path, help='Folder containing the 2019 reference drawings')
    mode.add_argument('--podium-only', action='store_true', help='Refresh the lower slab, roof and shaft cuts from the current plan')
    parser.add_argument('--plan', type=Path, default=ROOT / 'src/data/generated/plan-data.json')
    parser.add_argument('--output', type=Path, default=ROOT / 'src/data/generated/ward-structure.json')
    args = parser.parse_args()
    podium = json.loads(args.plan.read_text())['floors']
    if args.podium_only:
        data = json.loads((ROOT / 'src/data/generated/ward-structure.json').read_text())
        stairs = json.loads((ROOT / 'src/data/config/stairs.json').read_text())
        shafts = {lift['id']: shaft(lift) for lift in podium[0]['lifts']}
        by_floor = {id: profile for _, ids, profile in contours(Polygon(podium[0]['court'])) for id in ids}
        data.update(podium_connections(podium, by_floor[4], shafts, stairs))
        data['roofs']['0'] = basement_roof(podium, by_floor[0])
    else:
        data = extract(args.pdf_dir, podium)
    data = align_stair_end_walls(data, json.loads((ROOT / 'src/data/config/stairs.json').read_text()))
    args.output.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')
    for profile in data['profiles']:
        print(f'{profile["floors"]}: {shape(profile["footprint"]).area:.1f} m² · {len(profile["columns"])}柱')

if __name__ == '__main__':
    main()
