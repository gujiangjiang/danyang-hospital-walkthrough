from collections import defaultdict
import math
from shapely import union_all
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import nearest_points, polygonize
from scripts.cad.rules.annotations import annotation_paths
from scripts.cad.rules.review import WALL_NOTES
from scripts.cad.extract.podium.calibration import inside_sheet, metres
from scripts.cad.extract.podium.reference import DOOR_LAYERS, GLAZING_LAYERS, WALL_LAYERS

def short_wall_outline(path, columns):
    """Keep a short WALL return's drawn outline, including its end face.

    建筑14/15/16 WALL 2967/17943/4192 at FC甲5 meet the original
    column with faces shorter than paired_faces' minimum. 建筑14 WALL
    2989 is the neighbouring 267 mm window return. These are outlined
    masonry, not gaps to be inferred by buffering the finished model.
    """
    vertices = []
    for op in path['items']:
        if op[0] == 'l':
            a, b = map(metres, op[1:])
            if vertices and math.dist(vertices[-1], a) > .002:
                return None
            if not vertices:
                vertices.append(a)
            vertices.append(b)
        elif op[0] in ('qu', 're') and len(path['items']) == 1:
            q = op[1]
            vertices = list(map(metres, [q.ul, q.ur, q.lr, q.ll] if op[0] == 'qu'
                                else [q.tl, q.tr, q.br, q.bl]))
        else:
            return None
    if len(vertices) < 4:
        return None
    # Some U outlines stop at a separately drawn column. 建筑16 WALL4192
    # omits the final 120 mm end-face stroke present in 建筑14 WALL2967.
    # Continue that measured end-face direction to the original column face.
    if len(vertices) == 4 and columns.distance(Point(vertices[0])) < .003:
        a, b = vertices[1:3]
        dx, dz = a[0] - b[0], a[1] - b[1]
        length = math.hypot(dx, dz)
        if abs(dx) > .01 and abs(dz) > .01:
            end = vertices[-1]
            cap = LineString([end, (end[0] + dx / length * .15, end[1] + dz / length * .15)])
            hit = cap.intersection(columns)
            if not hit.is_empty:
                vertices.append(nearest_points(Point(end), hit)[1].coords[0])
    polygon = Polygon(vertices)
    if not polygon.is_valid or not .008 <= polygon.area <= .25:
        return None
    x, z, X, Z = polygon.bounds
    return polygon if max(X - x, Z - z) <= 1.35 else None

def read_paths(page, shell, number):
    lines, records, fills = defaultdict(list), {}, defaultdict(list)
    short_returns = []
    outline = shell.buffer(.55)
    notes = [box(*bounds) for bounds in WALL_NOTES.get(number, [])]
    drawings = page.get_drawings()
    excluded = annotation_paths(drawings, number)
    for index, path in enumerate(drawings):
        if index in excluded:
            continue
        layer = path.get('layer', '')
        if layer not in WALL_LAYERS | GLAZING_LAYERS | DOOR_LAYERS | {'COLUMN', 'A-COLUMN', 'EVTR'}:
            continue
        rect = path['rect']
        at_inset_edge = not inside_sheet(rect)
        if at_inset_edge:
            a, b = metres(rect.tl), metres(rect.br)
            if not outline.intersects(box(*a, *b).buffer(.006)):
                continue
        if layer == 'WALL' and not at_inset_edge:
            short_returns.append(path)
        filled_edges, segments_in_path, arcs_in_path = [], [], []
        for op in path['items']:
            kind = op[0]
            if kind == 'c' and layer in DOOR_LAYERS:
                arc = tuple(metres(p) for p in op[1:])
                if not at_inset_edge or outline.covers(LineString(arc)):
                    arcs_in_path.append(arc)
            if kind == 'l':
                edge = [metres(p) for p in op[1:]]
            elif kind == 're':
                r = op[1]
                edge = list(map(metres, [r.tl, r.tr, r.br, r.bl, r.tl]))
            elif kind == 'qu':
                r = op[1]
                edge = list(map(metres, [r.ul, r.ur, r.lr, r.ll, r.ul]))
            else:
                continue
            segments = [(a, b) for a, b in zip(edge, edge[1:]) if math.dist(a, b) > .008]
            if at_inset_edge:
                segments = [(a, b) for a, b in segments if outline.covers(LineString([a, b]))]
            if layer == 'WALL-增加' and notes:
                segments = [(a, b) for a, b in segments if not any(note.covers(LineString([a, b])) for note in notes)]
            if path['type'] == 's' or layer in GLAZING_LAYERS:
                lines[layer].extend(segments)
                segments_in_path.extend(segments)
            elif path.get('fill'):
                filled_edges.extend(LineString([a, b]) for a, b in segments)
        if filled_edges:
            fills[layer].extend(polygonize(union_all(filled_edges)))
        if layer in DOOR_LAYERS and (segments_in_path or arcs_in_path):
            records[index] = layer, segments_in_path, arcs_in_path
    original_columns = union_all(fills['COLUMN'] + fills['A-COLUMN'])
    fills['short-wall-returns'] = [polygon for path in short_returns
                                  if (polygon := short_wall_outline(path, original_columns)) is not None]
    return lines, records, fills
