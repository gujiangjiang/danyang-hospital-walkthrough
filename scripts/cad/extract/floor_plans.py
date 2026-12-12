#!/usr/bin/env python3
"""Build navigable metre coordinates from the three AutoCAD PDF sheets.

The source is the large 1:100 plan on each sheet. Walls and glazing use the
CAD faces, doors use the jambs of complete opening symbols, and columns use
their original fill paths. All calculations take place in vector space.
"""

import argparse
import json
import math
from pathlib import Path
import fitz
from shapely import from_wkb, make_valid, set_precision, union_all
from shapely.geometry import LineString, Polygon, box
from scripts.cad.rules.clinical import restore_clinical_rooms
from scripts.cad.rules.wall_junctions import restore_wall_junctions
from scripts.cad.rules.stair_walls import restore_stair_landing_walls
from scripts.cad.rules.wall_finishes import (
    finish_exterior_returns, restore_courtyard_column_jamb, restore_courtyard_wall_faces, restore_interior_wall_joints,
)
from scripts.cad.rules.exterior_windows import restore_exterior_windows
from scripts.cad.rules.ward_glazing import restore_ward_ante_glazing
from scripts.cad.rules.review import (
    BASIN_BANKS,
    EICU_ISOLATION_GLASS,
    EICU_TREATMENT_FRAMES,
    EICU_TREATMENT_GLASS,
    FINAL_GLASS_SCREENS,
    GLASS_BANDS,
    INFUSION_STORE_DOOR,
    INFUSION_STORE_WALL_CUTOUTS,
    LOBBY_WINDOWS,
    OPEN_PASSAGES,
    WALL_RETURNS,
)
from scripts.shared.paths import ROOT
from scripts.cad.extract.podium.calibration import METRES_PER_POINT, metres
from scripts.cad.extract.podium.courtyard import (
    courtyard_fire_windows,
    courtyard_glazing_end_finish,
    courtyard_open_leaf_cutout,
)
from scripts.cad.extract.podium.doors import determine_doors
from scripts.cad.extract.podium.facade import (
    exterior_structure,
    facade_approach,
    facade_envelope,
    inpatient_plaza,
    southwest_colonnade,
)
from scripts.cad.extract.podium.glazing import complete_interior_window_frames, review_glazing, sampling_frontage
from scripts.cad.extract.podium.lifts import load_lifts
from scripts.cad.extract.podium.opening_joints import close_assembly_joints
from scripts.cad.extract.podium.outside_access import exterior_access, exterior_canopies
from scripts.cad.extract.podium.reference import (
    ATRIUM,
    BALCONY_LIGHT,
    COURTYARD,
    GLAZING_LAYERS,
    OUTLINE,
    STAIRWELLS,
    WALL_LAYERS,
)
from scripts.cad.extract.podium.room_labels import room_text
from scripts.cad.extract.podium.vectors import read_paths
from scripts.cad.extract.podium.walls import jamb_returns, make_walls, retain_wall_returns, washroom_partitions
from scripts.cad.extract.podium.finish_rooms import finish_rooms
from scripts.cad.extract.podium.washbasins import washbasins
from scripts.cad.extract.podium.windows import (
    make_windows, reviewed_windows, review_pharmacy_north_window, review_triage_curtain_opening,
)
from scripts.cad.geometry import encode, normal, points, polies, span_box

def build_floor(page, number):
    shell = Polygon(list(map(metres, OUTLINE[number])))
    # 建筑14 LT2's north-east bay extends past the coarse main facade outline.
    # Include the measured stair enclosure before pairing/clipping CAD walls,
    # otherwise WALL1554/1555 are cut off east of x=15.55 despite being drawn.
    shell = shell.union(union_all([Polygon(s['enclosures'][number - 1]) for s in STAIRWELLS])
                        .buffer(.12, join_style=2))
    lines, door_records, fills = read_paths(page, shell, number)
    lightwell = Polygon(list(map(metres, COURTYARD)))
    atrium = Polygon(list(map(metres, ATRIUM)))
    wall, columns, faces = make_walls(lines, fills, shell)
    wall = wall.difference(lightwell.buffer(-.075))
    doors, used_leaves = determine_doors(door_records, lines, wall, columns, number)
    open_passages = OPEN_PASSAGES.get(number, [])
    merged_openings = [span_box(p['a'], p['b'], p['depth'])
                       for p in open_passages if p.get('connectRooms')]
    if merged_openings:
        approved_opening = union_all(merged_openings)
        doors = [d for d in doors if not approved_opening.covers(LineString([d['a'], d['b']]))]
        columns = columns.difference(approved_opening)
    wall = retain_wall_returns(wall, columns, doors + open_passages, faces, lines)
    wall = union_all([wall, jamb_returns(lines, doors), *[box(*r) for r in WALL_RETURNS.get(number, [])]])
    lifts = load_lifts(lines, page)
    door_patches = [span_box(d['a'], d['b'], max(d['depth'] + .025, d.get('thresholdDepth', 0)))
                    for d in doors + open_passages]
    lift_patches = []
    for lift in lifts:
        x, z, X, Z = lift['bounds']
        p, n = lift['front'], lift['normal']
        offset = lift['width'] / 2
        t = normal(n)
        a, b = [(p[0] + s * t[0] * offset, p[1] + s * t[1] * offset) for s in (-1, 1)]
        lift_patches.append(span_box(a, b, .67))
    reviewed = reviewed_windows(number)
    service_windows = [w for w in reviewed if w['type'] == 'pharmacy']
    openings_override = [w for w in reviewed if w['type'] != 'pharmacy']
    reviewed_cutouts = [span_box(w['a'], w['b'], w.get('cutoutDepth', w['depth'] + .065)) for w in openings_override]
    passages = union_all(door_patches + lift_patches + reviewed_cutouts)
    wall = wall.difference(passages.union(columns)).simplify(.005, preserve_topology=True)
    glass_region = wall.intersection(union_all([box(*bounds) for bounds in GLASS_BANDS.get(number, [])]))
    wall = wall.difference(glass_region)
    partitions = washroom_partitions(lines, number).difference(wall.union(passages))
    glazing = dict(lines)
    glazing['WINDOW'] = [s for s in lines['WINDOW'] if s not in used_leaves]
    for layer in GLAZING_LAYERS:
        glazing.setdefault(layer, [])
    windows, opaque, discarded_glazing = review_glazing(make_windows(glazing, wall.union(glass_region), columns, passages, shell, lightwell),
                                     number, doors, columns)
    windows += openings_override
    courtyard_fire_windows(windows, lines, number)
    # WINDOW carries FHM1523 leaves 128 mm behind the threshold. Their opaque
    # conversion used to rebuild a wall behind the CT/DR sliding door. Recut
    # every passage AFTER glazing classification, including lift thresholds.
    shielded_cutouts = [span_box(d['a'], d['b'], max(.56, d['depth'] + .30))
                       for d in doors if d['type'] == 'slide']
    final_passages = union_all([passages, *shielded_cutouts])
    wall = wall.union(opaque).difference(union_all([*reviewed_cutouts, final_passages]))
    wall = close_assembly_joints(wall, columns, glass_region, partitions, windows, final_passages, doors)
    # LT1/LT2 centre lines belong to the stair guard, not a storey-high wall.
    # Retain all surrounding CAD walls, columns and the DT5 lift jambs.
    # Keep room classification on the original conservative navigation extent.
    # Its overlap with the LT2 west masonry is restored from the CAD face after
    # all global precision/room passes, so unrelated rooms keep their geometry.
    stair_guards = union_all([box(min(s['bounds'][0], s['separator'][0]), *s['separator'][1:])
                             for s in STAIRWELLS if 'separator' in s])
    wall = wall.difference(stair_guards)
    # Drop the precision model after snapping: other CAD assemblies retain
    # their measured precision and must not inherit this wall-only grid.
    wall = from_wkb(set_precision(wall, .002).wkb).simplify(.002, preserve_topology=True)
    # Simplifying separate touching rings can create a self-intersection at a
    # snapped column corner. Repair that topology before subsequent cutouts;
    # retain only the polygonal masonry, never line remnants from make_valid.
    if not wall.is_valid:
        wall = union_all(list(polies(make_valid(wall))))
    window_patches = [span_box(w['a'], w['b'], max(w['depth'], .09)) for w in windows]
    dividers = [span_box(d['a'], d['b'], d['depth']) for d in doors + open_passages
                if not d.get('connectRooms')]
    # Small closure is used to classify room cells only. Rendered walls retain
    # the vectors and openings above; the player uses that same wall geometry.
    blocked = union_all([wall, columns, glass_region, partitions,
                         *window_patches, *dividers, *lift_patches])
    basins = washbasins(page, number, shell, blocked)
    basin_banks = []
    for kind, (x, z, X, Z), angle, taps, name in BASIN_BANKS.get(number, []):
        width, depth = (X - x, Z - z) if angle % 180 == 0 else (Z - z, X - x)
        basin_banks.append({'kind': kind, 'at': [round((x + X) / 2, 3), round((z + Z) / 2, 3)],
                            'width': round(width - .064, 3), 'depth': round(depth - .016, 3),
                            'yaw': round(math.radians(angle), 5), 'taps': taps, 'name': name,
                            'evidence': [f'建筑{number + 13}', 'PM-洁具、配件外轮廓', [x, z, X, Z]]})
    sealed = blocked.buffer(.14, join_style=2).buffer(-.10, join_style=2)
    floorplate = shell.difference(lightwell)
    if number == 2:
        floorplate = floorplate.difference(atrium)
    stair_shafts = union_all([Polygon(s['enclosures'][number - 1]) for s in STAIRWELLS])
    stair_voids = union_all([Polygon(s['enclosures'][number - 1]).intersection(box(s['start'], -10, 80, 60))
                             for s in STAIRWELLS if number > s.get('firstFloor', 0)])
    soffit = (floorplate.difference(atrium) if number == 1 else floorplate).difference(stair_shafts)
    floorplate = floorplate.difference(stair_voids)
    cells = sorted(polies(floorplate.difference(sealed)), key=lambda p: -p.area)
    rooms = [p.simplify(.045, preserve_topology=True) for p in cells if p.area >= 1.1]
    labels = [[text, points([at])[0]] for text, at in room_text(page)]

    # 建筑14发药台保留地面层的实体隔挡，房间分区仍按原封闭墙线。
    # 在全局缓冲、精度处理与房间简化完成后局部切出服务窗，避免一个
    # 新窗改变GEOS环起点，从而让无关墙边/房间产生毫米级简化差异。
    if service_windows:
        # 未核对的A-WINDOW候选会在轴东侧生成偏移60mm的假实墙带；
        # 同窗长范围内一并切除该带，立面仍使用原图182mm墙厚。
        service_cutouts = union_all([span_box(w['a'], w['b'], w['depth'] + .18) for w in service_windows])
        wall = wall.difference(service_cutouts)
        windows += service_windows

    # Recut the verified FC甲1–5 / FC乙1 double-window assemblies after precision,
    # room-cell extraction and simplification. This avoids changing unrelated
    # CAD polygons through GEOS ring reordering. The added frame/glass and its
    # sill/head are rendered explicitly, rather than as storey-high masonry.
    fire_cutouts = []
    for window in windows:
        inner = window.get('innerFireWindow')
        if not inner:
            continue
        # Remove false bridges too: the north FC甲3 has an 80 mm cavity
        # between the two drawn assemblies, previously closed as a high wall.
        fire_cutouts.append(union_all([
            span_box(window['a'], window['b'], window['depth'] + .012),
            span_box(inner['a'], inner['b'], inner['depth'] + .012),
        ]).convex_hull.buffer(.002, join_style=2))
    open_leaf_cutout = courtyard_open_leaf_cutout(lines, number)
    wall = wall.difference(union_all([*fire_cutouts, open_leaf_cutout]))

    # Recover original short outlines after the global room/precision passes.
    # Actual door, lift, glass and fire-window apertures take precedence. Do
    # not extend their faces, move columns, or fill arbitrary model voids.
    short_returns = union_all(fills['short-wall-returns']).intersection(shell.buffer(.12))
    short_returns = short_returns.difference(union_all([
        columns, glass_region, partitions, final_passages, *window_patches,
        *fire_cutouts, open_leaf_cutout,
        *[span_box(w['a'], w['b'], w['depth'] + .18) for w in service_windows],
        stair_guards,
    ]))
    wall = union_all([wall, short_returns], grid_size=.001)
    # A 102 mm original assembly joint beside 建筑14 WALL2989 must also
    # close at its newly recovered end. Only pair original short returns with
    # a column, and preserve every physical aperture as in the first pass.
    return_joints = []
    for piece in polies(short_returns):
        x, z, X, Z = piece.bounds
        for column in polies(columns):
            a, b, A, B = column.bounds
            if min(X, A) - max(x, a) > .10 and .006 < max(z, b) - min(Z, B) < .12:
                return_joints.append(box(max(x, a), min(Z, B), min(X, A), max(z, b)))
            if min(Z, B) - max(z, b) > .10 and .006 < max(x, a) - min(X, A) < .12:
                return_joints.append(box(min(X, A), max(z, b), max(x, a), min(Z, B)))
    joints = union_all(return_joints).difference(union_all([
        columns, glass_region, partitions, final_passages, *window_patches, *fire_cutouts,
    ]))
    wall = union_all([wall, joints], grid_size=.001)
    # Keep model fragments below .015 m² only when a short WALL outline
    # supports them. Lowering the global area filter would also restore stair
    # guard symbols as masonry (建筑14 LT1), which are not full-height walls.
    wall = union_all([piece for piece in polies(wall)
                      if piece.area >= .015 or piece.intersection(short_returns).area >= .004])

    # 建筑16治疗室：按原始四线框恢复完整玻璃总成，包括此前遗漏的转角。
    # 保留窗台/碰撞；只在最终结构完成后转换，避免将库房侧误作玻璃，
    # 或让玻璃开口被精度处理、墙垛恢复和接缝封闭重新填成白墙。
    measured_glass = [box(*bounds) for bounds in EICU_TREATMENT_GLASS + EICU_ISOLATION_GLASS] if number == 3 else []
    if measured_glass:
        # Masonry has been snapped to a 2 mm grid; clear that rounding margin
        # too, rather than retaining an opaque sliver beside the measured pane.
        wall = wall.difference(union_all(measured_glass).buffer(.004, join_style=2))

    screens = [dict(w, type='glass', outside=False) for w in FINAL_GLASS_SCREENS.get(number, [])]
    screen_cutouts = [span_box(w['a'], w['b'], w['depth'] + .008) for w in screens]
    if number == 2:
        screen_cutouts += [box(*bounds) for bounds in INFUSION_STORE_WALL_CUTOUTS]
    if screens:
        replace = union_all([span_box(w['a'], w['b'], w['depth'] + .15) for w in screens])
        windows = [w for w in windows if not (w['type'] == 'glass'
                   and replace.buffer(.07).covers(LineString([w['a'], w['b']])))]
        # Clear the complete measured thickness, including rounding, only
        # after wall joints/returns. Square ends retain the adjoining cross wall.
        wall = wall.difference(union_all(screen_cutouts))
        windows += screens

    # Parallel-face boxes stop at the shorter face. At a turn that omits the
    # full outer corner (e.g. 建筑14 WALL1902/1994/1995 and 建筑16 WALL5751).
    # Recover the same geometry throughout all three CAD sheets after cutouts.
    wall_supports = union_all([columns, glass_region, partitions])
    corner_cutouts = union_all([
        wall_supports, final_passages, stair_guards, open_leaf_cutout, *fire_cutouts,
        *[span_box(w['a'], w['b'], max(w['depth'], .09)) for w in windows],
        *[span_box(w['a'], w['b'], w['depth'] + .18) for w in service_windows],
        *screen_cutouts,
        union_all(measured_glass).buffer(.004, join_style=2),
    ])
    strokes = [edge for layer in sorted(WALL_LAYERS) for edge in lines[layer]]
    wall = restore_wall_junctions(wall, strokes, wall_supports, shell.buffer(.12), corner_cutouts)

    # 建筑15's clean-room inner contours are on 0 / PM-完成面. They
    # form the real thick walls, including the measured 400/300 mm corners.
    # Recover them after generic precision/room passes to keep other rooms
    # and all original opening axes/column polygons unchanged.
    wall, rooms, soffit, clinical = restore_clinical_rooms(
        page, number, wall, columns, doors, windows, rooms, soffit, metres, encode)

    if number == 2:
        # Recover the three existing inner windows after global wall/room
        # passes. The old curtain-layer conversion left an off-centre opaque
        # strip; clear that strip too, preserving the separate 3h fire wall.
        # Late local corrections keep unrelated CAD rooms and wall corners
        # independent of GEOS's global ring simplification order.
        cutouts = union_all([span_box(w['a'], w['b'], w['cutoutDepth']) for w in LOBBY_WINDOWS])
        wall = wall.difference(cutouts).union(box(48.7382, 29.7899, 48.9795, 30.0608))
        windows += LOBBY_WINDOWS
        # The fixed screens clear the actual M1023 threshold. Widen the
        # detected leaf to its CAD jambs here, without reordering room cells.
        store_door, = [d for d in doors if d.get('evidence') == ['WALL-增加', 'leaf+jambs', 17839]]
        store_door.update(INFUSION_STORE_DOOR)
        store_door['evidence'] += ['建筑15', 'M1023；CURTWALL17832–17833 两端止口']

    def openings(items):
        return [{**i, 'a': points([i['a']])[0], 'b': points([i['b']])[0]}
                for i in items]

    reference = {}
    for name, layers in [('walls', WALL_LAYERS), ('glass', GLAZING_LAYERS), ('doors', {'DOOR', 'DOOR_FIRE'})]:
        reference[name] = [points([a, b]) for layer in sorted(layers) for a, b in lines[layer]
                           if math.dist(a, b) > .17]
    for room in clinical:
        for path in room['source']:
            for kind, *control in path['items']:
                if kind == 'l':
                    reference['walls'].append(points(control))
                elif kind == 'c':
                    curve = [tuple(sum(math.comb(3, i) * (1 - t) ** (3 - i) * t ** i * control[i][axis]
                                       for i in range(4)) for axis in (0, 1)) for t in [j / 24 for j in range(25)]]
                    reference['walls'].extend(points([a, b]) for a, b in zip(curve, curve[1:]))
    result = {
        'id': number, '_discardedGlazing': discarded_glazing,
        'outline': encode(shell), 'slab': encode(floorplate), 'soffit': encode(soffit),
        'court': points(lightwell.exterior.coords[:-1]), 'atrium': points(atrium.exterior.coords[:-1]),
        'walls': encode(wall, .004), 'columns': encode(columns, .03), 'partitions': encode(partitions, .015),
        'glassPartitions': [*(encode(glass_region, .015) if number != 3 else []),
                             *[p for panel in measured_glass for p in encode(panel)]],
        'windows': openings(windows), 'doors': openings(doors), 'passages': openings(open_passages), 'lifts': lifts,
        'washbasins': basins,
        'basinBanks': basin_banks,
        'exteriorAccess': exterior_access(page, number),
        'exteriorCanopies': exterior_canopies(page, number),
        'rooms': [encode(room)[0] for room in rooms], 'labels': labels, 'reference': reference,
        **({'clinicalRooms': clinical} if clinical else {}),
    }
    result = complete_interior_window_frames(result, glazing)
    result = courtyard_glazing_end_finish(result, page)
    result = restore_ward_ante_glazing(result, page, metres)
    if number == 1:
        # A-CURTWALL21547–21555 stops the two fixed screens 97 mm apart.
        # The crossing floor-opening strokes are not masonry. Close this
        # non-walkable joint with the screen's own narrow metal connection.
        result['glazingJoints'] = [{'a': [1.4055, 14.4907], 'b': [1.4055, 14.588],
                                    'depth': .0339,
                                    'evidence': ['建筑14', 'A-CURTWALL21547–21555固定玻璃框接头']}]
    if number == 2:
        sampling_frontage(result)
        # CURTWALL17918–17922 ends 30 mm before the M1023 threshold.
        # Its sill and the band above the door transom also need a sealed
        # frame connection; the original opening and leaf stay unchanged.
        result['glazingJoints'] = [
            {'a': [15.649, 17.517], 'b': [15.68, 17.547], 'depth': .0635,
             'evidence': ['建筑15', '注射间CURTWALL17918–17922至M1023框接头']},
            {'a': [18.5, 23.19], 'b': [18.5, 23.292], 'depth': .0593,
             'evidence': ['建筑15', '大型输液库东侧玻璃变形缝接头；CURTWALL17833–17836']},
        ]
    if number == 3:
        result['glassPartitionFrames'] = EICU_TREATMENT_FRAMES
        # Finish the WINDOW-layer frame before setting the low sill. Otherwise
        # the CURTWALL detector mistakes its first two strokes for a thin wall.
        balcony_light, = [w for w in result['windows'] if w['type'] == 'vision'
                          and 'MLC1 阳台门联固定玻璃' in w.get('evidence', [])]
        balcony_light.update(BALCONY_LIGHT)
        balcony_light['evidence'].append('WINDOW4636–4641')
        # The 12.8 mm column-to-frame junction is covered by the end post at
        # glass height. Continue its narrow closure above the fixed head too.
        result['glazingJoints'] = [{'a': [27.9992, 22.724], 'b': [28.012, 22.724],
                                    'depth': .0339,
                                    'evidence': ['建筑16', 'COLUMN2119至WALL-增加32023–32027框接头']}]
    restore_stair_landing_walls(result)
    review_pharmacy_north_window(result, page)
    return result

def main():
    cli = argparse.ArgumentParser(description=__doc__)
    default_pdf_dir = ROOT / 'docs/cad/source'
    cli.add_argument('--pdf-dir', type=Path, default=default_pdf_dir if default_pdf_dir.is_dir() else ROOT,
                     help='directory containing the three original PDFs (default: %(default)s)')
    cli.add_argument('--output', type=Path, default=ROOT / 'src/data/generated/plan-data.json')
    args = cli.parse_args()
    files = []
    for sheet in (14, 15, 16):
        pattern = f'建筑_{sheet}_*.pdf'
        matches = sorted(args.pdf_dir.glob(pattern))
        if len(matches) != 1:
            cli.error(f'expected one {pattern} in {args.pdf_dir}, found {len(matches)}')
        files.append(matches[0])
    floors = []
    for i, file in enumerate(files, 1):
        with fitz.open(file) as doc:
            floor = build_floor(doc[0], i)
            # The coarse court clearance at build_floor's start is not a
            # measured facade. Restore original WALL faces that project into
            # it, after room/opening extraction, without restoring note glyphs.
            restore_courtyard_wall_faces(floor, doc[0], metres)
            floor = restore_exterior_windows(floor, doc[0], metres)
            restore_interior_wall_joints(floor, doc[0], metres)
            restore_courtyard_column_jamb(floor, doc[0], metres)
            review_triage_curtain_opening(floor)
        floor['facade'] = facade_envelope(floor)
        # The source keeps the short end caps at 建筑14 WALL2967 and
        # 建筑16 WALL4192 beside FC甲5. Continue the preview's stone finish
        # to the existing column as a mitre, matching the continuous 2F return.
        # This happens after room extraction and keeps the original PDF/CAD
        # reference, all columns, window axes and opening widths unchanged.
        if finish_exterior_returns(floor):
            floor['facade'] = facade_envelope(floor)
        floors.append(floor)
        print(f'{i}F: {len(floor["walls"])} wall polygons, {len(floor["windows"])} glazed spans, '
              f'{len(floor["doors"])} doors, {len(floor["lifts"])} lift symbols, {len(floor["rooms"])} cells', flush=True)
    exterior_structure(floors)
    inpatient_plaza(floors)
    facade_approach(floors)
    southwest_colonnade(floors)
    for floor in floors:
        floor['finishRooms'] = finish_rooms(floor)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps({'gridSpan': 65.1, 'scale': METRES_PER_POINT, 'floors': floors},
                                      ensure_ascii=False, separators=(',', ':')), encoding='utf-8')

if __name__ == '__main__':
    main()
