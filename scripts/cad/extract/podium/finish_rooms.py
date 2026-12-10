from shapely import make_valid, set_precision, union_all
from shapely.geometry import Polygon

from scripts.cad.geometry import encode, polies, span_box


def finish_rooms(floor):
    """Refit lookup cells to the actual masonry, jambs and window bodies."""
    def polygons(key):
        return [make_valid(Polygon(outer, holes)) for outer, *holes in floor[key]]

    openings = [span_box(item['a'], item['b'], item['depth'])
                for key in ('windows', 'doors', 'passages') for item in floor[key]]
    blockers = union_all([*polygons('walls'), *polygons('columns'),
                          *polygons('glassPartitions'), *openings], grid_size=.001)
    # Close stray drafting gaps only. The larger room-lookup buffer deliberately
    # shrinks each room by 40 mm and treats cubicle dividers as solid walls.
    # Removable partitions do not interrupt the finished floor underneath.
    sealed = blockers.buffer(.014, join_style=2).buffer(-.014, join_style=2)
    open_floor = union_all(polygons('slab')).difference(sealed)
    result = []
    for room in polygons('rooms'):
        search = room.buffer(.16, join_style=2, mitre_limit=2)
        parts = [part for part in polies(open_floor.intersection(search))
                 if part.intersection(room).area >= .04]
        precise = set_precision(union_all(parts).simplify(.001, preserve_topology=True), .001)
        result.append(encode(precise, .01))
    return result
