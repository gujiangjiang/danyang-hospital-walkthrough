from shapely import make_valid, union_all
from shapely.geometry import LineString, Polygon, box

PRECISION = .001

def polygons(geometry):
    if geometry.is_empty:
        return
    if geometry.geom_type == 'Polygon':
        yield geometry
    elif hasattr(geometry, 'geoms'):
        for part in geometry.geoms:
            yield from polygons(part)

def polygon(rings):
    return union_all(list(polygons(make_valid(Polygon(rings[0], rings[1:])))))

def encode(geometry):
    return [[[[round(x, 6), round(z, 6)] for x, z in ring.coords[:-1]] for ring in [p.exterior, *p.interiors]]
            for p in polygons(geometry)]

def opening(item):
    return LineString([item['a'], item['b']]).buffer(max(item.get('depth', .18), .09) / 2, cap_style=2)

def envelope(x, z, width, depth, margin=0):
    return box(x - width / 2 - margin, z - depth / 2 - margin,
               x + width / 2 + margin, z + depth / 2 + margin)
