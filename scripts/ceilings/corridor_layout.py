from scripts.ceilings.placements import row

def fill_corridor(space, start, end, middle):
    module = .30
    centres = row(start, end, .60, module, 2.35)
    space.grid = [centres[0] - .30, middle - .15, module]
    for x in centres:
        for offset in [0, -.30, .30, -.60, .60]:
            if space.add('panel', x + offset, middle, .60, .30):
                break
    for i, (a, b) in enumerate(zip(centres, centres[1:])):
        if i % 2:
            continue
        first_tile_centre = space.grid[0] + .15
        x = first_tile_centre + round(((a + b) / 2 - first_tile_centre) / module) * module
        kind = 'return' if i % 4 else 'supply'
        for offset in [.30, -.30, 0]:
            if space.add(kind, x, middle + offset, .30, .30):
                break
