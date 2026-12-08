from shapely import union_all
from shapely.geometry import LineString, box
from scripts.cad.geometry import polies, span_box

def close_assembly_joints(wall, columns, glass, partitions, windows, passages, doors):
    """Seal short CAD assembly joints without filling real openings.

    建筑14: the separate column fills at the ECG / dental boundary and C2''
    talk-room window returns stop 98–180 mm short of adjoining faces. Review
    all three sheets using the final wall/column/window assembly, rather than
    closing masonry alone. Long parallel wall cavities are intentionally kept.
    """
    window_bodies = union_all([span_box(w['a'], w['b'], max(w['depth'], .09)) for w in windows])
    assembly = union_all([wall, columns, glass, partitions, window_bodies])
    seams = assembly.buffer(.16, join_style=2).buffer(-.16, join_style=2).difference(assembly)
    short_joints = []
    for piece in polies(seams):
        x, z, X, Z = piece.bounds
        if max(X - x, Z - z) < 1.0 and piece.area < .17:
            short_joints.append(piece)
    # A wider, correctly measured sill can connect a 98–180 mm column joint
    # to a long parallel cavity in the seam geometry. Recover that local joint
    # independently; the long cavity itself must still remain unfilled.
    # A short, narrow void directly beside a measured exterior window is an
    # interrupted sill return, not the long parallel wall cavity above. The
    # CAD window body is intentionally the full 240 mm wall assembly, so keep
    # the masonry return joined to that body while preserving actual openings.
    window_returns = []
    for window in windows:
        axis = LineString([window['a'], window['b']])
        # Masonry is snapped to a 2 mm grid below; allow that same tolerance
        # at the window ends instead of rejecting a 0.1 mm endpoint sliver.
        near_window = axis.buffer(.22, cap_style=2).buffer(.002)
        for piece in polies(seams):
            x, z, X, Z = piece.bounds
            size = max(X - x, Z - z)
            if size < 1.0 or size >= 1.5 or piece.area >= .17:
                continue
            if near_window.covers(piece):
                window_returns.append(piece)

    members = list(polies(columns))
    for i, first in enumerate(members):
        x, z, X, Z = first.bounds
        for second in members[i + 1:]:
            a, b, A, B = second.bounds
            if min(X, A) - max(x, a) > .10 and .006 < max(z, b) - min(Z, B) < .20:
                short_joints.append(seams.intersection(box(max(x, a), min(Z, B), min(X, A), max(z, b))))
            if min(Z, B) - max(z, b) > .10 and .006 < max(x, a) - min(X, A) < .20:
                short_joints.append(seams.intersection(box(min(X, A), max(z, b), max(x, a), min(Z, B))))
    door_bodies = union_all([span_box(d['a'], d['b'], d['depth'] + .035) for d in doors])
    return union_all([wall, *short_joints, *window_returns]).difference(union_all([
        columns, glass, partitions, window_bodies, passages, door_bodies,
    ]))
