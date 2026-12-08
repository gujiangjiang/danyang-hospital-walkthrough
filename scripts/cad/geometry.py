from shapely.geometry import LineString

def dot(a, b):
    return a[0] * b[0] + a[1] * b[1]

def normal(u):
    return -u[1], u[0]

def unproject(t, offset, u):
    n = normal(u)
    return u[0] * t + n[0] * offset, u[1] * t + n[1] * offset

def span_box(a, b, depth):
    return LineString([a, b]).buffer(depth / 2, cap_style=2)

def polies(geom):
    if geom.geom_type == 'Polygon':
        if not geom.is_empty:
            yield geom
    elif hasattr(geom, 'geoms'):
        for child in geom.geoms:
            yield from polies(child)

def points(points_):
    return [[round(x, 3), round(z, 3)] for x, z in points_]

def encode(geom, minimum=0):
    return [[points(list(p.exterior.coords)[:-1]),
             *[points(list(r.coords)[:-1]) for r in p.interiors]]
            for p in polies(geom) if p.area >= minimum]
