from collections import defaultdict
import math
from shapely import union_all
from shapely.geometry import LineString, Point, Polygon, box
from scripts.cad.rules.review import GLASS_SPANS, SAMPLING_COLUMN_CASE, SAMPLING_WINDOWS, VISION_SPANS
from scripts.cad.extract.podium.reference import DIRECTIONS
from scripts.cad.extract.podium.walls import merge_intervals
from scripts.cad.geometry import dot, encode, normal, polies, span_box, unproject

def complete_interior_window_frames(floor, lines):
    """Recover four-line interior frames after global cell/precision passes.

    A 34/66 mm inner pair is glazing-frame geometry, not the complete screen
    or wall opening. Correct only measured opening strips here, so changing
    their width never reorders and resimplifies unrelated CAD rooms/walls.
    """
    runs = {}
    for kind, layers in [('glass', ['CURTWALL', 'A-CURTWALL']),
                         ('vision', ['WINDOW', 'A-WINDOW', 'WIN', '_WIN'])]:
        # The global extractor uses a 6 mm grouping grid. Here retain the
        # measured faces: the 102 mm screen must align with its door jamb.
        grouped = defaultdict(list)
        for a, b in [edge for layer in layers for edge in lines[layer]]:
            if math.dist(a, b) < .08:
                continue
            for direction, u in enumerate(DIRECTIONS):
                p, q = dot(a, normal(u)), dot(b, normal(u))
                if abs(p - q) < .001:
                    grouped[direction, round((p + q) / 2, 6)].append(tuple(sorted((dot(a, u), dot(b, u)))))
                    break
        runs[kind] = defaultdict(list)
        for (direction, offset), intervals in grouped.items():
            runs[kind][direction].extend((offset, a, b) for a, b in merge_intervals(intervals, .075))
    cutouts, extra = [], []
    for window in floor['windows']:
        if window['outside'] or window['type'] not in runs:
            continue
        a, b = window['a'], window['b']
        u = max(DIRECTIONS, key=lambda u: abs(dot((b[0] - a[0], b[1] - a[1]), u)))
        direction = DIRECTIONS.index(u)
        start, end = sorted((dot(a, u), dot(b, u)))
        offset = dot(a, normal(u))
        offsets = sorted(o for o, c, d in runs[window['type']][direction]
                         if abs(c - start) < .03 and abs(d - end) < .03 and abs(o - offset) < .22)
        offsets = list(dict.fromkeys(offsets))
        if len(offsets) != 4 or not .06 < offsets[-1] - offsets[0] < .27:
            continue
        centre, depth = (offsets[0] + offsets[-1]) / 2, offsets[-1] - offsets[0]
        frame_depth = offsets[2] - offsets[1]
        if window.get('frameDepth') is not None:
            continue  # explicitly reviewed final screens already use exact source faces
        old_body = span_box(a, b, window['depth'])
        window.update(a=[round(v, 4) for v in unproject(dot(a, u), centre, u)],
                      b=[round(v, 4) for v in unproject(dot(b, u), centre, u)],
                      depth=round(depth, 4), frameDepth=round(frame_depth, 4))
        body = span_box(window['a'], window['b'], window['depth'])
        cutouts.append(body.buffer(.004, join_style=2))
        extra.append(body.difference(old_body))
    if cutouts:
        def recut(items, cutout):
            result = []
            for item in items:
                polygon = Polygon(item[0], item[1:])
                if polygon.intersection(cutout).area < 1e-12:
                    result.append(item)
                    continue
                # Keep new intersections precise. Rounding an intersection
                # on a slightly sloped cross-wall to 1 mm bends the complete
                # wall edge far beyond this opening.
                result.extend([[list(p) for p in list(ring.coords)[:-1]]
                               for ring in [part.exterior, *part.interiors]]
                              for part in polies(polygon.difference(cutout)))
            return result
        floor['walls'] = recut(floor['walls'], union_all(cutouts))
        floor['rooms'] = recut(floor['rooms'], union_all(extra))
    return floor

def sampling_frontage(floor):
    # Preserve the original vectors in reference.glass and the structural
    # casing between bays 01 and 02. Replace the two extracted frame rows by
    # one service line after the global wall and room simplifications.
    floor['windows'] = [w for w in floor['windows'] if w.get('evidence', [])[1:2] != ['采样窗原图线迹']]
    floor['windows'] += [dict(w, a=list(w['a']), b=list(w['b'])) for w in SAMPLING_WINDOWS]
    west = SAMPLING_WINDOWS[0]['a'][0] + SAMPLING_WINDOWS[0]['depth'] / 2 + .04
    room = next(p for p in floor['rooms'] if Polygon(p[0], p[1:]).covers(Point(22.56, 1.461)))
    old = Polygon(room[0], room[1:])
    x, z, _, Z = old.bounds
    extension = box(west, z, x + .001, Z).difference(box(*SAMPLING_COLUMN_CASE).buffer(.04, join_style=2))
    combined = old.union(extension)
    covered = combined.buffer(.003)
    floor['rooms'] = [encode(combined)[0] if p is room else p for p in floor['rooms']
                      if p is room or not covered.covers(Polygon(p[0], p[1:]))]

def review_glazing(candidates, number, doors, columns):
    """Require a plan note/window symbol; all other spans become masonry."""
    windows, masonry, discarded = [], [], []
    for window in candidates:
        axis = LineString([window['a'], window['b']])
        # WINDOW includes the sampling column's closed casing rectangle.
        # Keep the column and its measured finish solid, without false panes
        # or metal window frames on either face. The window candidates beside
        # it establish the original clearance for the final service fit-out.
        if number == 2 and box(*SAMPLING_COLUMN_CASE).buffer(.003).covers(axis):
            continue
        # WINDOW also carries the open leaf parallel to the threshold, 128 mm
        # behind the CT/DR/DSA jambs. It is neither a pane nor another wall.
        if any(axis.buffer(.16, cap_style=2).covers(LineString([d['a'], d['b']]))
               and abs(axis.length - math.dist(d['a'], d['b'])) < .05 for d in doors):
            continue
        if window['type'] == 'window' and window['outside']:
            window['evidence'] = [f'建筑{number + 13}', '外窗符号']
            windows.append(window)
            continue
        specifications = GLASS_SPANS.get(number, []) if window['type'] == 'glass' else VISION_SPANS.get(number, [])
        match = next((note for a, b, note in specifications
                      if (box(*a, *b).buffer(.09) if a[0] != b[0] and a[1] != b[1]
                          else LineString([a, b]).buffer(.12)).covers(axis)), None)
        if match:
            window['evidence'] = [f'建筑{number + 13}', match]
            if number == 2 and window['type'] == 'glass':
                window['low'] = .90
            windows.append(window)
        else:
            # Interior curtain-layer runs need a construction note. Exterior
            # four-line frames are reviewed independently and recovered late;
            # the interior-note rule must not be their final classification.
            depth = window['depth'] if window.get('frameDepth') else .24
            depth = depth if window['outside'] else .18
            masonry.append(span_box(window['a'], window['b'], depth))
            discarded.append(dict(a=window['a'], b=window['b'], depth=depth))
    if number == 2:
        masonry.append(box(*SAMPLING_COLUMN_CASE))
    cutouts = union_all([span_box(d['a'], d['b'], d['depth'] + .035) for d in doors])
    return windows, union_all(masonry).difference(cutouts.union(columns)), discarded
