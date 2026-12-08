from shapely import set_precision, union_all
from shapely.geometry import MultiPoint
from scripts.cad.extract.tower.reference import REGISTRATION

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
