from shapely.geometry import box

# Metres per PDF point and PDF origin, fitted to shared COLUMN centres on
# the 7.2 m by 8.7 m bays of 建筑14–16. The old sheets are not dimensioned.
REGISTRATION = {
    '-1F': (.03725997, 369.117, 524.251),
    '4F': (.03760731, 376.641, 266.535),
    '5F-14F': (.03726485, 369.145, 443.325),
    '15F': (.03726485, 369.145, 443.325),
    '16F': (.03726485, 369.145, 443.325),
}

# Newer 2–3F outline and measured wall faces around the surviving east end.
# The two old northeast elevator shafts were farther north of this outline.
EAST_END = [
    (63.122, 5.19), (65.132, 5.19), (65.132, 6.354), (66.102, 6.354),
    (66.102, 14.52), (65.22, 14.52), (65.22, 15.72), (60.046, 15.72),
]

WEST_WALL = 5.878

WEST_CORNER = [(16.387, 22.602), (9.446, 15.688), (WEST_WALL, 15.688)]

SOUTH = 24.72

SLOT = (31.202, 22.74, 38.401, SOUTH)

WALL = .24

BASEMENT_STOPS = {'DT3', 'DT5', 'JZ1', 'JZ2'}

# The shaft beside the west stair is drawn through 16F on the 2019 plans.
# Use the registered north return for its outside faces and keep the shared
# south wall to z=.116. The inner faces come from the 16F WALL vectors.
NORTHWEST_FLUE = box(15.567, -1.308, 16.919, .116)

NORTHWEST_FLUE_OPENING = box(15.819, -1.081, 16.677, -.124)

# The west tower wall has three separate lights toward its north end.
# Around the southwest corner, the short face has one narrow window, and the
# long chamfer has two wide openings separated by a solid pier.
WEST_PHOTO_WINDOWS = [
    ('west-north', (WEST_WALL, 2.85), (WEST_WALL, 4.45), 2),
    ('west-middle', (WEST_WALL, 5.85), (WEST_WALL, 7.45), 2),
    ('west-south', (WEST_WALL, 8.85), (WEST_WALL, 10.45), 2),
    ('southwest-short', (6.78, 15.688), (8.58, 15.688), 2),
    ('southwest-diagonal-west', (10.899, 16.957), (13.140, 19.171), 3),
    ('southwest-diagonal-east', (13.730, 19.755), (16.077, 22.074), 3),
]
