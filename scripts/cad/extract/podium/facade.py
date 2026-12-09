from shapely import set_precision, union_all
from shapely.geometry import LineString, Polygon, box
from shapely.ops import snap
from scripts.cad.geometry import encode, polies, span_box

def facade_envelope(floor, *, seal_core=True):
    """Material boundary only: follow the actual wall/window/column skin.

    The traced slab/lightwell edge is not the finish line at projecting
    columns and diagonal returns. Fill the interior core, then seal the skin
    using existing CAD solids and closed opening assemblies. A 650 mm band
    keeps room cells out of this classification; 3 mm closes vector joints.
    None of these buffers change rendered solids, openings or collisions.
    """
    nominal = Polygon(floor['slab'][0][0], [floor['court']])
    court = Polygon(floor['court'])
    solids = [nominal.buffer(-.65, join_style=2)]
    if seal_core:
        # Finished room cells are indoor evidence too. A stepped facade,
        # imperfectly detected door or 650 mm core inset must never classify
        # a room-facing wall as exterior stone. This changes materials only.
        solids += [Polygon(p[0], p[1:]) for p in floor['rooms']]
    solids += [Polygon(p[0], p[1:]) for key in ('walls', 'columns') for p in floor[key]]
    for w in floor['windows'] + floor['doors'] + floor['passages']:
        body = span_box(w['a'], w['b'], w.get('depth', .18))
        solids.append(body)
    skin = union_all(solids).buffer(.003, join_style=2).buffer(-.003, join_style=2)
    # The inset core stops 17 mm short of 建筑14's east COLUMN at
    # x=52.629–52.646. That artificial seam opens the entire perimeter band
    # to the exterior, misclassifying even the emergency hall's inner face.
    # Seal <=24 mm classification seams inside the nominal slab only; retain
    # the measured exterior/lightwell skin and all rendered CAD solids.
    if seal_core:
        sealed = skin.buffer(.012, join_style=2).buffer(-.012, join_style=2)
        skin = skin.union(sealed.intersection(nominal))
    main = max(polies(skin), key=lambda p: p.area)
    outdoor = [ring for ring in main.interiors if Polygon(ring).intersection(court).area > court.area / 2]
    assert len(outdoor) == 1, (floor['id'], 'Missing material-only lightwell boundary')
    boundary = Polygon(main.exterior, outdoor).simplify(.001, preserve_topology=True)
    return encode(set_precision(boundary, .001))[0]

def exterior_structure(floors):
    """Close the measured skin at slabs and setbacks without filling CAD voids."""
    for floor in floors:
        original = union_all([Polygon(p[0], p[1:]) for p in floor['slab']])
        # Material-only core closure must not change slab/roof vertices through
        # the envelope's later simplification and millimetre rounding.
        measured = facade_envelope(floor, seal_core=False)
        skin = Polygon(measured[0], measured[1:])
        plate = original.union(skin)
        # The measured skin includes wall/column projections into the nominal
        # lightwell. Re-cutting that nominal hole would remove their slab edge
        # and expose the wall feet from below. Keep the actual lightwell empty;
        # lobby and stair openings retain their exact original boundaries.
        court = Polygon(floor['court'])
        voids = union_all([Polygon(hole).difference(skin)
                           if Polygon(hole).intersection(court).area > court.area / 2 else Polygon(hole)
                           for p in floor['slab'] for hole in p[1:]])
        floor['structureSlab'] = encode(plate.difference(voids))
    for i, floor in enumerate(floors):
        plate = union_all([Polygon(p[0], p[1:]) for p in floor['structureSlab']])
        if floor['id'] == 2:
            # 建筑15 门厅上空 is a void in the 2F walking slab, but its
            # enclosing roof at +9.000 is solid when seen from 3F windows.
            plate = plate.union(Polygon(floor['atrium']))
        if i + 1 < len(floors):
            above = union_all([Polygon(p[0]) for p in floors[i + 1]['structureSlab']])
            # Match coincident slab edges before subtracting the upper floor.
            # Independent millimetre rounding can leave a hairline strip with
            # its own fascia just in front of the slab's existing fascia.
            plate = snap(plate, above, .002).difference(above, grid_size=.001)
        floor['terraceRoofs'] = encode(plate)

def inpatient_plaza(floors):
    floor = floors[0]
    canopy = floor['exteriorCanopies'][0]
    # 建筑14: 急救平台与住院入口连成整片无障碍平台，入口-.015，
    # 11920长方向落至-.050（图中约0.3%）。总平场地边界未提供，南缘为预览。
    apron = box(27.135, 29.675, 48.980, 29.936 + 11.920)
    indoor = union_all([Polygon(p[0], p[1:]) for p in floor['slab']])
    floor['exteriorPlazas'] = [{
        'id': 'emergency-inpatient', 'name': '急救与住院入口无障碍平台', 'kind': 'inpatient',
        'polygon': p, 'y': -.015, 'origin': [27.599, 29.936], 'grade': [0, -.035 / 11.920],
        'evidence': ['建筑14', '急救平台、住院部入口、无障碍平坡入口；-.015/-.050、11920、约0.3%'],
        'preview': '补齐两处原入口之间的连续平台；南侧场地边界为预览',
    } for p in encode(apron.difference(indoor))]
    columns = [Polygon(p[0]) for p in canopy['columns']]
    for f in floors:
        f['canopyColumnIndices'] = [i for i, p in enumerate(f['columns'])
                                    if any(c.buffer(.003).covers(Polygon(p[0]).centroid) for c in columns)]

def facade_approach(floors):
    # A short preview forecourt joins the CAD apron to the existing site, so
    # the exterior can be viewed at walking height rather than by a debug camera.
    floors[0]['exteriorPlazas'] += [
        {'id': 'facade-approach', 'name': '住院楼外观步道', 'kind': 'inpatient',
         'polygon': encode(box(38, 41.856, 46, 47.856))[0], 'y': -.050,
         'origin': [38, 41.856], 'grade': [0, -.3 / 6], 'preview': '室外场地与缓坡为外观预览'},
        {'id': 'facade-view', 'name': '住院楼外观观察区', 'kind': 'inpatient',
         'polygon': encode(box(30, 47.856, 49, 52.5))[0], 'y': -.350,
         'ground': True, 'preview': '复用现有场地地面，外观观察区为场地预览'},
        {'id': 'courtyard-view', 'name': '内庭院 · 天井侧外观', 'kind': 'inpatient',
         'polygon': [floors[0]['court']], 'y': -.023, 'ground': True,
         'evidence': ['建筑14现状内庭院', '1F 露天内庭院地面']},
    ]

def southwest_colonnade(floors):
    """建筑16 roof outline/columns plus the user's open third-floor pergola."""
    floor = floors[2]
    # Original roof: 5280 + 5100 + 6600-ish structural bays. The three front
    # columns are COLUMN2232, 2107 and 2208. Never duplicate their CAD solids.
    roof = box(5.831, 39.762, 21.15, 43.904)
    floor['openColonnade'] = {
        'floor': 3, 'deck': encode(roof)[0], 'base': 9,
        'posts': [[8.809, 43.715], [14.399, 43.719], [21.189, 43.719]],
        'intermediatePosts': [[11.60, 43.719], [17.794, 43.719]],
        'columnIndices': [i for i, p in enumerate(floor['columns'])
                          if 43.4 < Polygon(p[0]).centroid.y < 44.0
                          and 8.4 < Polygon(p[0]).centroid.x < 20.5],
        # 建筑15西南墙：西面x=5.850，东面x=6.090，南面z=43.921。
        # 这根照片补柱并非COLUMN原柱，须沿下层240mm墙面收口。
        'cornerPost': encode(box(5.850, 43.519, 6.090, 43.921))[0],
        'front': [[5.97, 43.719], [21.189, 43.719]],
        'return': [[5.97, 39.521], [5.97, 43.719]],
        'rear': [[5.97, 39.521], [21.189, 39.521]],
        'crossBeams': [5.97, 8.809, 11.60, 14.399, 17.794, 21.189],
        'parapet': 1.10, 'beamBottom': 3.43, 'beamTop': 4.50,
        'beamDepth': .46, 'postWidth': .402,
        'evidence': ['建筑16西南屋面标注、原柱COLUMN2232/2107/2208及屋面边线',
                     '用户实景第2/3/4/5张：矮墙上开敞柱廊、上部连续框梁与露天梁隙'],
        'preview': '主柱位及屋面范围参考原CAD；梁高、截面、两根补充细柱、横梁和侧墙为实景参照预览',
    }
    # Continuous L profiles have one top face at the corner, rather than two
    # coplanar overlapping boxes. The east end meets the original room column.
    corner = LineString([(5.97, 39.521), (5.97, 43.719), (21.39, 43.719)])
    floor['openColonnade']['profiles'] = [
        {'polygons': encode(corner.buffer(depth / 2, cap_style=2, join_style=2)),
         'low': low, 'high': high, 'cap': cap}
        for depth, low, high, cap in [(.24, 0, 1.10, False), (.32, 1.10, 1.18, True),
                                      (.46, 3.43, 4.50, False)]
    ]
    # 建筑16: the roof returns into the EICU south wall and the wind-room
    # front/diagonal/east wall. The photo's cornice continues across both joins;
    # do not stop its stone fascia at the end of the open structural beam.
    # Centre-line offsets and moulding sections are photo-based finish preview.
    cornice = LineString([(-1.69, 35.50), (-1.69, 39.521), (5.97, 39.521),
                          (5.97, 43.719), (24.846, 43.719), (27.49, 41.053), (27.49, 35.50)])
    floor['openColonnade']['cornicePath'] = list(map(list, cornice.coords))
    floor['openColonnade']['corniceProfiles'] = [
        {'polygons': encode(cornice.buffer(.26, cap_style=2, join_style=2)),
         'low': 4.21, 'high': 4.50},
        *[{'polygons': encode(cornice.buffer(depth / 2, cap_style=2, join_style=2)),
           'low': low, 'high': high}
          for depth, low, high in [(.54, 4.32, 4.40), (.60, 4.44, 4.525)]],
    ]
    floor['openColonnade']['evidence'].append('2026-12-10实拍：石材横梁、顶部檐口与两侧外墙连续衔接')
