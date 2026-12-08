import json
from scripts.shared.paths import ROOT

STAIRWELLS = json.loads((ROOT / 'src/data/config/stairs.json').read_text(encoding='utf-8'))

CLINIC_DUTY_ROOMS = json.loads((ROOT / 'src/spaces/clinics/duty-layouts.json').read_text(encoding='utf-8'))

DIRECTIONS = [(1, 0), (0, 1), (2 ** -.5, 2 ** -.5), (2 ** -.5, -2 ** -.5)]

WALL_LAYERS = {'WALL', 'WALL-增加', 'WALL-MOVE', 'PM-成品隔断'}

GLAZING_LAYERS = {'WINDOW', 'A-WINDOW', 'A-CURTWALL', 'CURTWALL', 'WIN', '_WIN'}

DOOR_LAYERS = {'DOOR', 'DOOR_FIRE', 'WINDOW', 'WALL-增加'}

# Slab edges at the traced outer wall faces, in PDF points. Open decks and
# the existing light well are recorded separately so they are never infilled.
OUTLINE = {
    1: [(671, 635), (847, 635), (847, 545), (1122, 545), (1122, 559.52),
        (2467.56, 559.52), (2467.56, 692), (2528, 692), (2528, 725), (2556, 725),
        (2556, 955), (2531, 955), (2531, 990.8), (2382.48, 990.8), (2192, 1184),
        (2192, 1253.5), (2069.5, 1253.5), (2069.5, 1398), (1467, 1398),
        (1467, 1711.4), (1384, 1789.4), (925, 1789.4), (925, 1672), (671, 1672)],
    2: [(627.24, 634.64), (762, 634.64), (762, 542), (1123, 542), (1123, 507.8),
        (2471, 507.8), (2471, 692), (2528, 692), (2528, 725), (2556, 725),
        (2556, 955), (2531, 955), (2531, 990.8), (2382.48, 990.8), (2192, 1184),
        (2192, 1253.5), (2069.5, 1253.5), (2069.5, 1398), (1467, 1398),
        (1467, 1711.4), (1384, 1789.4), (847, 1789.4), (847, 1672), (627.24, 1672)],
    3: [(627.24, 634.64), (847, 634.64), (847, 542), (1123, 542), (1123, 507.8),
        (2471, 507.8), (2471, 692), (2528, 692), (2528, 725), (2556, 725),
        (2556, 955), (2531, 955), (2531, 990.8), (2382.48, 990.8), (2192, 1184),
        (2192, 1245), (1467, 1245), (1467, 1711.4), (1384, 1789.4), (1276, 1789.4),
        (1276, 1672), (627.24, 1672)],
}

COURTYARD = [(928, 1017), (982, 1017), (1148, 1181), (1148, 1384), (928, 1384)]

ATRIUM = [(1670, 1202), (2064, 1202), (2064, 1390), (1670, 1390)]

CASHIER_WINDOW = (1115.40, 1548.32, 1194.84, 1548.32)  # C2815, between the jambs of the 2800 mm opening

PHARMACY_WINDOW = (851.82, 709.04, 851.82, 771.32)  # 建筑14 A-WINDOW paths 1936–1941, 发药窗口 / 详装修设计 / 2200

PHARMACY_DESKS = [(836.52, 710.12, 849.24, 740.72), (836.52, 740.72, 849.24, 771.32)]  # FF-活动家具 paths 18004 / 18019

# 建筑14 CURTWALL3504/3505: z=43.6794/43.9207, flush with COLUMN1280/1304.
# Retain the preview opening width, centred on the complete facade assembly.
WAITING_WINDOW = ((10.00, 43.800), (12.40, 43.800))

# 建筑16 MLC1 门与固定玻璃同高；低槛沿用南侧装修做法。
BALCONY_LIGHT = {'type': 'glass', 'low': .065, 'high': 2.22}
