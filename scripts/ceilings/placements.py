import math
from shapely.affinity import affine_transform
from shapely.prepared import prep
from scripts.ceilings.geometry import encode, envelope

TILE_CLEARANCE = .08

SERVICE_GAP = .16

class Space:
    def __init__(self, name, kind, shape, blocked, grid=None, angle=0):
        self.name, self.kind, self.shape, self.grid, self.angle = name, kind, shape, grid, angle
        self.cos, self.sin = math.cos(angle), math.sin(angle)
        self.usable = shape.buffer(-TILE_CLEARANCE, join_style=2).difference(blocked)
        self.clear = prep(self.usable)
        self.fixtures, self.occupied = [], []

    def fits(self, x, z, w, d):
        footprint = envelope(x, z, w, d)
        return self.clear.covers(footprint) and not any(footprint.intersects(p) for p in self.occupied)

    def add(self, kind, x, z, w, d, *, required=False):
        if not self.fits(x, z, w, d):
            if required:
                raise ValueError(f'{self.name}: {kind} at {(x, z)} crosses a ceiling clearance')
            return False
        self.occupied.append(envelope(x, z, w, d, SERVICE_GAP))
        self.fixtures.append([kind, round(x, 6), round(z, 6), w, d])
        return True

    def sites(self, w, d):
        x, z, X, Z = self.usable.bounds
        ox, oz, module = self.grid
        for i in range(math.ceil((x - ox) / module), math.floor((X - ox - w) / module) + 1):
            for j in range(math.ceil((z - oz) / module), math.floor((Z - oz - d) / module) + 1):
                yield ox + i * module + w / 2, oz + j * module + d / 2

    def nearest(self, kind, target, w, d):
        candidates = sorted(self.sites(w, d), key=lambda p: math.dist(p, target))
        return any(self.add(kind, *p, w, d) for p in candidates)

    def pair(self, kind, x, z, du, dv, w, d):
        if not all(self.fits(x + side * du, z + side * dv, w, d) for side in [-1, 1]):
            return False
        return all(self.add(kind, x + side * du, z + side * dv, w, d) for side in [-1, 1])

    def encode(self):
        c, s = self.cos, self.sin
        shape = self.shape if not self.angle else affine_transform(self.shape, [c, -s, s, c, 0, 0])
        return dict(name=self.name, kind=self.kind, polygons=encode(shape), fixtures=self.fixtures,
                    **({'grid': [round(n, 6) for n in self.grid]} if self.grid else {}),
                    **({'angle': self.angle} if self.angle else {}))

def dimensions(kind, shape):
    x, z, X, Z = shape.bounds
    if kind == 'wet' or shape.area <= 8 or min(X - x, Z - z) < 1.55:
        return .30, .30, .30, 2.4
    if shape.area >= 26 and min(X - x, Z - z) >= 3.6:
        return .60, .60, .60, 2.75
    w, d = (.60, .30) if X - x >= Z - z else (.30, .60)
    return w, d, .30, 2.55

def row(low, high, size, module, pitch):
    span = high - low
    count = max(1, math.floor(span / pitch + .5))
    gap = min(round(pitch / module), math.floor((span - size - .40) / max(1, count - 1) / module)) * module
    return [(low + high) / 2 + (i - (count - 1) / 2) * gap for i in range(count)]
