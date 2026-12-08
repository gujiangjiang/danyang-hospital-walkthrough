from shapely import union_all
from shapely.geometry import box
from scripts.ceilings.geometry import envelope, opening, polygon

def blocked_at_ceiling(floor, mounts):
    items = [polygon(p) for key in ('walls', 'columns', 'glassPartitions') for p in floor[key]]
    items += [opening(item) for key in ('doors', 'windows', 'passages') for item in floor[key]
              if not item.get('connectRooms')]
    for lift in floor['lifts']:
        x, z = lift['front']
        nx, _ = lift['normal']
        length = lift['width'] + .37
        size = (.23, length) if nx else (length, .23)
        items.append(envelope(x, z, *size))
    # Exact placed mount seats/rods include relocated beds. Their geometry is
    # captured before batching by scripts/collect_ceiling_mounts.mjs.
    items += [box(*bounds).buffer(.001, join_style=2) for mount in mounts for bounds in mount['bounds']]
    return union_all(items).buffer(.13, join_style=2)
