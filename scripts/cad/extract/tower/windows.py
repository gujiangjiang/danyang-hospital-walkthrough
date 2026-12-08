import math
from shapely.geometry import LineString
from shapely.geometry.polygon import orient
from scripts.cad.geometry import points, polies, span_box
from scripts.cad.extract.tower.reference import EAST_END, SLOT, SOUTH, WEST_PHOTO_WINDOWS, WEST_WALL

def ward_windows(footprint, columns, podium, top):
    standard = [w for w in podium[2]['windows'] if w.get('outside') and w['type'] == 'window']
    north = [w for w in standard if w['a'][1] < -1 and w['b'][1] < -1]
    south = [w for w in standard if 24.5 < w['a'][1] == w['b'][1] < 24.7 and math.dist(w['a'], w['b']) < 3]
    # Where the lower podium extends farther south, use the same opposite bay
    # on the column grid. The 3F double-wide south opening spans two such bays.
    south += [w for w in north if w['a'][0] < 38 and not any(abs(w['a'][0] - s['a'][0]) < .02 for s in south)]
    openings = []

    for polygon in polies(footprint):
        polygon = orient(polygon, sign=-1)
        for ring in [polygon.exterior, *polygon.interiors]:
            for a, b in zip(ring.coords, ring.coords[1:]):
                edge = LineString([a, b])
                if edge.length < .9:
                    continue
                x, z = a
                # Do not project the podium's continuous west window or its
                # small courtyard apertures onto these photographed tall faces.
                if a[0] == b[0] == WEST_WALL or (max(x, b[0]) <= 16.45 and min(z, b[1]) >= 15.6):
                    continue
                if a[1] == b[1] and z in (-1.308, -.475, .475, 1.55):
                    candidates = north
                elif a[1] == b[1] and z in (SOUTH, SLOT[1]):
                    candidates = south
                else:
                    candidates = [w for w in standard if edge.distance(LineString([w['a'], w['b']])) < .4]

                narrowed = top and a[1] == b[1] == 1.55
                southeast = a == (53.31, 22.458) and b == EAST_END[-1]
                for w in candidates:
                    ax, az = w['a']
                    bx, bz = w['b']
                    width = math.dist(w['a'], w['b'])
                    if abs((bx - ax) * (b[1] - z) - (bz - az) * (b[0] - x)) > width * edge.length * .015:
                        continue
                    at = ((ax + bx - 2 * x) * (b[0] - x) + (az + bz - 2 * z) * (b[1] - z)) / (2 * edge.length)
                    projected_width = min(width, 1.26) if narrowed else width
                    if southeast:
                        # Keep the two surveyed axes. The photo shows three
                        # lights per opening and masonry between the groups.
                        projected_width = 3.80 if width < 4.30 else 4.10
                    left, right = at - projected_width / 2, at + projected_width / 2
                    if not .10 < left < right < edge.length - .10:
                        continue
                    p, q = [edge.interpolate(distance).coords[0] for distance in (left, right)]
                    solid = span_box(p, q, .55).intersection(columns)
                    if solid.area > .025:
                        continue
                    p, q = points([p, q])
                    opening = {'a': p, 'b': q, 'panes': 2 if narrowed else math.ceil(width / 1.30),
                               'sill': 1.19 if narrowed else .86, 'head': 2.52,
                               'source': w['evidence'][0], 'axis': [w['a'], w['b']]}
                    if southeast:
                        bay = 'west' if width < 4.30 else 'east'
                        opening.update(id=f'southeast-diagonal-{bay}', panes=3, source='建筑16窗轴及东南实拍')
                    openings.append(opening)
    perimeter = footprint.boundary.buffer(.002)
    for name, a, b, panes in WEST_PHOTO_WINDOWS:
        if not perimeter.covers(LineString([a, b])):
            continue  # The partial 16F outline only contains the northern light.
        assert span_box(a, b, .62).intersection(columns).area < .005, name
        openings.append({'a': list(a), 'b': list(b), 'panes': panes, 'sill': .86, 'head': 2.52,
                         'source': '西南及西北实拍', 'id': name})
    if not top:
        # The photo shows blank folds adjoining the wide east window. The
        # narrow light is on the next north wall, set back to z=5.19. Its east
        # jamb stops short of the column by the x=65.132 return.
        openings.append({'a': [64.58, 5.19], 'b': [63.58, 5.19], 'panes': 2,
                         'sill': .86, 'head': 2.52, 'source': '东北实拍', 'id': 'northeast-small'})
    return openings
