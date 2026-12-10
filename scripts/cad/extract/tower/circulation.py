from shapely import set_precision, union_all
from shapely.geometry import Polygon, box
from scripts.cad.geometry import encode, span_box
from scripts.cad.extract.tower.footprints import shape
from scripts.cad.extract.tower.reference import BASEMENT_STOPS

def shaft(lift):
    # The opening clears the moving cabin and matches Car.buildLanding.
    x, z = lift['front']
    nx, nz = lift['normal']
    left, north, right, south = lift['bounds']
    depth = (right - left if nx else south - north) + .31
    width = max(lift['width'] + .23, (south - north if nx else right - left) + .10)
    opening = span_box((x + nx * .05, z + nz * .05), (x - nx * (depth + .055), z - nz * (depth + .055)), width + .14)
    half = lift['width'] / 2 + .035
    door = span_box((x - nz * half, z + nx * half), (x + nz * half, z - nx * half), .62)
    return opening, door

def spare_rooms():
    # Former DT1/DT2 and DT4 positions next to the patient lobby on -1F.pdf.
    return [
        ('西侧备用房间', box(35.18, 9.78, 38.07, 13.85), [(38.07, 11.15), (38.07, 12.4)]),
        ('东南备用房间', box(43.42, 12.53, 45.18, 14.14), [(43.42, 12.74), (43.42, 13.93)]),
    ]

def stair_opening(stair):
    return Polygon(stair['enclosures'][2]).intersection(box(stair['start'], -8, 70, 45))

def stair_core(stair):
    inner = Polygon(stair['enclosures'][2])
    x, north, _, south = stair['bounds']
    z = (north + south) / 2
    door = [(x, z - .535), (x, z + .535)]
    return inner.buffer(.14, join_style=2).difference(inner), door

def basement_roof(podium, basement):
    above = union_all([Polygon(p[0]) for p in podium[0]['structureSlab']])
    return encode(set_precision(basement.difference(above), .001), .005)

def podium_connections(podium, fourth_floor, shafts, stairs):
    all_wells = union_all([opening for opening, _ in shafts.values()])
    basement_wells = union_all([shafts[key][0] for key in sorted(BASEMENT_STOPS)])
    cuts = []
    for floor in podium:
        lower = basement_wells if floor['id'] == 1 else all_wells
        cuts.append({key: encode(set_precision(shape(floor[key]).difference(wells), .001))
                     for key, wells in [('structureSlab', lower), ('soffit', all_wells)]})
    terrain = union_all([*[Polygon(p['groundCut']) for p in podium[0]['exteriorAccess']],
                         *[stair_opening(s) for s in stairs if s.get('firstFloor', 0) == 0], basement_wells])
    roof = shape(podium[2]['terraceRoofs']).difference(fourth_floor)
    return {'podiumCuts': cuts, 'terrainCuts': encode(set_precision(terrain, .001)),
            'podiumRoof': encode(set_precision(roof, .001), .005)}

def align_stair_end_walls(data, stairs):
    """Give shared circulation walls to the reusable 建筑16 interiors.

    Keep the registered structural source for repeatable updates. The copied
    CAD walls own the interior, including LT1's west approach and LT2/DT5's
    shared wall; the original frame remains beyond the replacement regions.
    """
    from scripts.cad.extract.transport import transport_regions
    regions = transport_regions()
    for profile in data['profiles']:
        banks = {'emergency': ['JZ1', 'JZ2'], 'service': ['DT5'], 'inpatient': ['DT1', 'DT2', 'DT3', 'DT4']}
        selected = [id for id in regions if id in data['towerStairs']
                    or id == 'LT3' and profile['floors'] == [4]
                    or id in banks and any(lift in profile['lifts'] for lift in banks[id])]
        replacement = union_all([box(*regions[id]) for id in selected])
        source = profile.setdefault('endStairReference',
                                    {key: profile[key] for key in ('bands', 'cores', 'columns')})
        for key in ('bands', 'cores'):
            profile[key] = [{**band, 'polygons': encode(set_precision(shape(band['polygons']).difference(replacement), .001), .004)}
                            for band in source[key]]
        profile['columns'] = encode(set_precision(shape(source['columns']).difference(replacement), .001), .004)
        profile.pop('endStairWalls', None)
    return data
