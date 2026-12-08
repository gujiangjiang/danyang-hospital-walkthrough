from shapely import set_precision, union_all
from shapely.geometry import Polygon, box
from scripts.cad.geometry import encode, span_box
from scripts.cad.extract.tower.reference import EAST_END, NORTHWEST_FLUE, SLOT, SOUTH, WEST_CORNER, WEST_WALL

def shape(polygons):
    return union_all([Polygon(ring, holes) for ring, *holes in polygons])

def contours(court):
    def ward(north):
        # The old west lift annex is omitted at the straight 4F wall.
        return Polygon([(WEST_WALL, -.124), *north, *EAST_END,
                        (53.31, 22.458), (53.31, SOUTH), (16.387, SOUTH),
                        *WEST_CORNER])

    # The photo shows six window bays east of the shallow north-facing step.
    # Its corner lies between the 40.1975 and 43.8 m window axes.
    flue_west, flue_north, flue_east, _ = NORTHWEST_FLUE.bounds
    flue_return = [(flue_west, -.124), (flue_west, flue_north)]
    typical = ward([*flue_return, (42.091, flue_north),
                    (42.091, -.475), (63.122, -.475)])
    # The photo shows the 15F rear wall inboard of the standard wards.
    # Keep the shaft on the original line when the main wall sets back.
    fifteen = ward([*flue_return, (flue_east, flue_north), (flue_east, .475), (63.122, .475)])
    west16 = Polygon([(flue_east, flue_north), (flue_east, 5.88), (WEST_WALL, 5.88),
                      (WEST_WALL, -.124), *flue_return])
    east16 = Polygon([(33.84, 1.55), (63.122, 1.55), *EAST_END,
                      (60.046, 14.517), (33.84, 14.517)])
    # Align the basement's west wall and shoulder with the wards; the old
    # shaft/lobby outline does not extend the revised basement westwards.
    basement = Polygon([(WEST_WALL, -.124), (16.81, -.124),
                        (16.81, .516), (63.122, .516), *EAST_END,
                        (53.324, 23.561), (16.387, 23.561), *WEST_CORNER])
    x, z, right, south = SLOT
    slot = box(x, z, right, south + .05)
    return [('-1F', [0], basement),
            ('4F', [4], typical.difference(court)),
            ('5F-14F', [5, 6], typical.difference(court)),
            ('5F-14F', list(range(7, 15)), typical.difference(slot.union(court))),
            ('15F', [15], fifteen.difference(slot.union(court))),
            ('16F', [16], west16.union(east16))]

def wall_band_data(wall, openings):
    heights = sorted({0, *[w[h] for w in openings for h in ('sill', 'head')]})
    bands = []
    for low, high in zip(heights, heights[1:] + [None]):
        cuts = union_all([span_box(w['a'], w['b'], .62) for w in openings if w['sill'] <= low < w['head']])
        bands.append({'low': low, 'high': high, 'polygons': encode(set_precision(wall.difference(cuts), .001))})
    return bands
