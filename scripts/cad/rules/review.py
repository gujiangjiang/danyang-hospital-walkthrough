"""Jambs and fixed partitions verified on the main plans (建筑14–16).

Coordinates here are calibrated plan metres. These exceptions are the symbols
with a shared jamb, a corner return, a stepped threshold or no swing arc.
"""

import re


# 建筑15：儿科值班隔断沿 A-CURTWALL 17437–17442 的 102 mm 框轴，
# 中段为 DOOR 17443–17447 的 M1023 门洞，铰链在北端、门扇向诊室开启。
PEDIATRIC_DUTY_SCREEN = [(0.080, z) for z in (18.902, 19.448, 20.451, 22.602)]

# Traced end strips beside the courtyard's A-HANDRAIL/window assembly.
# These unhatched 102 mm outlines do not establish a storey-high masonry wall.
# The compact glazing preview retains their CAD strokes, while its finished
# jamb follows the original COLUMN and WINDOW corridor face without an overlay.
COURTYARD_GLAZING_ENDS = {1: (49773, 49774), 2: (62462, 62463), 3: (60393, 60394)}

# 建筑15 CURTWALL2808–2814 / 2863–2866, note22542–22584「现状内窗」.
# Keep these three original assemblies in front of the separately drawn
# 150 mm AAC fire wall (finished source faces z=22.6483 / 22.8303).
# The plan fixes their horizontal extents only; sill/head are preview heights.
LOBBY_WINDOWS = [
    dict(a=(a, 23.0991), b=(b, 23.0991), depth=.182, frameDepth=.0593,
         cutoutDepth=.34, type='window', outside=False, low=.90, high=2.52, lobbyWindow=True,
         evidence=['建筑15', '现状内窗', source,
                   '防火墙另在室内侧；框架梁上、下连续；窗台900/窗顶2520为预览高度'])
    for a, b, source in [(35.2001, 37.9983, 'CURTWALL2863–2866；急诊示教会议室西跨'),
                         (38.7984, 45.1992, 'CURTWALL2811–2814；急诊示教会议室东跨'),
                         (45.9993, 48.7382, 'CURTWALL2808–2810；急诊值班室')]
]


def reviewed_doors(number):
    def opening(code, a, b, depth, swing=1, split=None, *, kind=None, glazed=False, room=None):
        door = {'a': a, 'b': b, 'depth': depth, 'swing': swing,
                'type': kind or ('fire' if code.startswith('FM') else 'swing'),
                'evidence': [f'建筑{number + 13}', code]}
        size = re.search(r'(\d{2})(21|22|23)(?:-K)?$', code)
        if size:
            door['height'] = int(size[2]) / 10
        if split is not None:
            door.update(pair=True, split=split)
        if glazed:
            door['glazed'] = True
        if room:
            door['room'] = room
        return door

    if number == 1:
        doors = [
            opening('M2421', (15.955, 43.799), (18.359, 43.799), .241, 1, .5, kind='entrance', glazed=True),
            *[opening('住院部入口', (a, 29.936), (b, 29.936), .241, 1, .5, kind='entrance', glazed=True)
              for a, b in ((39.751, 41.249), (41.249, 42.748), (42.748, 44.251))],
            opening('M1822', (6.689, 39.598), (8.488, 39.598), .241, 1, .5, kind='entrance', glazed=True),
            opening('M1523', (.334, 3.302), (1.837, 3.302), .241, -1, .5),  # 急诊摆药外门
            opening('FMZ1823-K', (6.532, 8.600), (8.331, 8.600), .182, -1, .5),
            opening('FMZ1321', (10.287, 2.701), (11.591, 2.701), .178, 1, .25),  # LT2；最终止口见stair_walls.py
            # LT2北门：东止口与WINDOW3476共线；沿用现有装修预览门高。
            dict(opening('FMZ1323', (10.302, 0), (11.591, 0), .241, -1), height=2.10),
            opening('FHM1523', (21.298, 5.689), (22.801, 5.689), .203, kind='slide', room='CT'),
            opening('FHM1523', (32.520, 5.689), (34.019, 5.689), .203, kind='slide', room='DR'),
            opening('M1023', (31.301, 5.490), (31.301, 4.508), .199, -1, room='控制室'),
            opening('M1023', (27.298, 8.100), (26.297, 8.100), .182, -1, room='处置'),
            opening('M1023', (29.599, 9.246), (29.599, 10.245), .178, -1, room='医务人员休息室'),
            # 建筑14 W2西侧：WALL-增加3040/3041为止口，WINDOW3044为原开启弧。
            # 明确为通缓冲间的M1023，不能按相邻超声科或公共卫生间分配门牌。
            opening('M1023', (15.8009, 12.5687), (15.8009, 13.5720), .1821, 1, room='抢救区内部卫生间'),
            opening('FM乙', (19.6489, 12.8143), (19.6489, 13.5128), .1821, 1, room='抢救区内部卫生间'),
            opening('FM甲1023', (29.599, 14.047), (29.599, 13.047), .178, 1, room='UPS'),
            opening('FMZ1523', (34.798, 14.690), (34.798, 16.189), .182, -1, .5),
            opening('FMZ1323', (27.241, 15.409), (27.241, 16.711), .182, -1, .5),
            opening('FMZ1823-K', (39.048, 14.400), (40.847, 14.400), .182, -1, .5),
            opening('FMZ1823-K', (41.051, 14.400), (42.850, 14.400), .182, -1, .5),
            opening('FMZ1323', (47.612, 8.130), (48.916, 8.130), .242, -1, .5),
            opening('FMZ1423', (45.599, 9.650), (45.599, 8.251), .241, -1),
            opening('M1523', (59.999, 3.387), (59.999, 4.889), .241, -1, .5),
            opening('FMZ1023', (55.073, 13.669), (55.780, 12.962), .182, -1),
        ]
        # User-requested entrance fit-out: a taller central double glass door,
        # flanked by two fixed lights (reviewed_windows); original clear width.
        doors[0].update(height=2.60, design='四联玻璃入口；仅中间双扇开启')
        return doors

    # Two neighbouring double doors at the patient lift lobby (FM1521 / FM15乙).
    x = 39.294 if number == 2 else 39.264
    doors = [opening('FM1521', (x, 14.370), (x + 1.50, 14.370), .241, -1, .5),
             opening('FM1521', (x + 1.50, 14.370), (x + 3, 14.370), .241, -1, .5),
             opening('FMZ1321', (10.287, 2.701), (11.591, 2.701), .178, -1),
             opening('FMZ1423', (45.599, 8.276), (45.599, 9.675), .241, -1),
             opening('FMZ1623', (41.664, 8.130), (43.163, 8.130), .242, 1, .5)]
    if number == 2:
        return doors + [
            opening('M1023', PEDIATRIC_DUTY_SCREEN[1], PEDIATRIC_DUTY_SCREEN[2], .102, -1,
                    glazed=True, room='儿科值班室'),
            opening('M1023', (6.001, 3.730), (6.001, 4.729), .182, 1, room='处置间'),
            opening('M1023', (6.001, 9.009), (6.001, 8.009), .182, -1, room='盥洗间'),
            opening('FMZ1523', (11.043, 14.834), (11.043, 16.332), .182, 1, .5),
            opening('FMZ1523', (24.248, 5.499), (25.751, 5.499), .178, 1, .5),
            opening('FMZ1523', (46.249, 5.499), (47.748, 5.499), .178, 1, .5, room='急诊检验'),
            opening('FM甲1223', (52.798, -.902), (52.798, .299), .118, 1, .5, room='试剂库'),
            opening('FM甲1223', (60.448, 5.698), (61.654, 5.698), .182, 1, .5, room='新风机房'),
            opening('M1523', (61.798, 6.148), (61.798, 7.650), .178, -1, .5, room='检验科办公'),
            opening('FMZ1023', (56.511, 8.100), (57.510, 8.100), .182, -1),
            opening('FM甲1023', (56.329, 9.969), (56.329, 10.969), .178, 1, room='UPS'),
            opening('M1023', (62.890, 11.100), (61.891, 11.100), .178, -1, room='检验科值班'),
            opening('M1023', (65.837, 11.100), (64.838, 11.100), .178, -1, room='检验科办公'),
            opening('M1023', (51.795, 15.634), (52.502, 14.927), .240, 1, room='男更衣室'),
            opening('M1023', (50.609, 19.549), (51.608, 19.549), .101, 1),
            opening('FMZ1523', (3.901, 31.483), (3.901, 32.982), .182, 1, .5, room='病员准备'),
            opening('M1023', (3.901, 33.312), (3.901, 34.311), .182, 1, room='谈话'),
            opening('M1023', (5.891, 39.074), (5.891, 38.074), .182, -1, room='恢复区'),
            opening('M1023', (14.402, 39.320), (14.402, 38.321), .402, -1),
            opening('ZDM15-Q4', (15.198, 35.399), (16.700, 35.399), .182, kind='slide', room='DSA'),
        ]

    return doors + [
        # 建筑16 WINDOW4829/4830: the 999 mm M1023 opening is centred
        # between the actual 241 mm wall faces. The detected swing envelope
        # was 402 mm deep and 30 mm short, opening a light slit at the jamb.
        opening('M1023', (14.6007, 39.6006), (15.5998, 39.6006), .2413, 1,
                room='EICU办公室'),
        opening('FMZ1023', (21.298, 10.871), (21.298, 11.870), .182, 1, room='被服'),
        opening('M6', (56.398, 6.029), (56.398, 7.341), .182, -1, .75),
        opening('M6', (56.398, 9.936), (56.398, 11.244), .182, -1, .75),
        opening('M6', (10.600, 14.834), (10.600, 16.159), .178, 1, .75, room='抢救'),
        opening('M10', (56.570, 3.302), (57.569, 3.302), .178, -1, room='开水'),
        opening('FM15甲', (57.700, 3.437), (57.700, 4.936), .182, -1, .5, room='新风机房'),
        opening('M5', (55.609, 14.370), (54.910, 14.370), .098, -1),
        opening('MLC1', (56.748, 15.598), (57.552, 15.598), .178, 1, glazed=True),
        opening('MLC1', (53.149, 19.198), (53.954, 19.198), .098, 1, glazed=True),
        *[opening('M5', (25.322, z), (24.621, z), .101, -1 if z == 26.596 else 1)
          for z in (26.596, 29.796, 33.598)],
        *[opening('M5', (x, 23.203), (x, 23.901), .097, side)
          for x, side in [(29.800, 1), (32.603, -1), (36.214, -1), (40.600, 1),
                          (43.402, -1), (47.801, 1), (50.603, -1)]],
        *[opening('M5', (x, .051), (x, -.652), .097, side)
          for x, side in [(33.403, -1), (43.402, 1), (47.801, -1), (50.603, 1)]],
    ]


# Building 14: dashed jamb-to-jamb rectangle marked DK1521 at LT3; no leaf.
OPEN_PASSAGES = {1: [
    {'a': (12.192, 32.700), 'b': (13.691, 32.700), 'depth': .182, 'height': 2.10},
    # 建筑14：用户确认的一层装修变更，合并两处 FMZ1823-K 门洞，
    # 移除两门之间被 CAD 填充识别为柱的小分隔。建筑15/16保持原门。
    {'a': (39.048, 14.400), 'b': (42.850, 14.400), 'depth': .30, 'height': 3.27,
     'connectRooms': True, 'evidence': ['建筑14', '用户确认：探视门厅与病员电梯厅合并为开放空间']},
]}

# 建筑15主平面：缓冲 FM乙1023、水处理 FM甲1223、清洗 M1023
# 的“下2步”线迹不是高墙；采样区污物出口旁明确标注“新增门洞”。
# 仅沿已核实的门垛净宽贯通门后线迹，不改变门位置、门宽或邻墙。
THRESHOLD_APPROACHES = {
    2: [(21.3995, 5.700, '采样区污物出口：新增门洞'),
        (54.4995, 5.700, '缓冲 FM乙1023：下2步'),
        (56.3980, 5.700, '水处理 FM甲1223：下2步'),
        (58.9805, 5.700, '清洗 M1023：下2步')],
}

# WALL-增加 includes stroked text and leaders as well as actual masonry.
# 建筑15 paths 15775–15959: “内侧增加甲级防火窗 / 钢附框固定，详装修”
# beside 急诊儿科. The two text baselines and underline must not pair with
# the real corridor wall at x=6.09. Keep the separate fire-window faces at
# x=8.509/8.611: they extend beyond this note rectangle.
# The other two rectangles contain the boxed FM甲1523 designations;
# their actual masonry jambs are on WALL.
WALL_NOTES = {
    # FC甲2 is a vertical window designation inside the corridor, not masonry.
    1: [(8.170, 20.320, 8.500, 21.200)],
    2: [(8.170, 20.320, 8.500, 21.200),
        (6.000, 18.990, 8.640, 20.360),
        (24.044, 4.881, 25.758, 5.448),
        (46.044, 4.881, 47.753, 5.448)],
    3: [(8.170, 20.320, 8.500, 21.200)],
}

# Only the circled construction notes authorize a glass partition. CURTWALL
# also contains ordinary walls in these PDFs; its layer name is not evidence.
GLASS_BANDS = {
    3: [(-1.810, 18.490, 1.840, 18.910)],  # EICU 隔离：窗台高900
}

# 建筑16：治疗室北/西两面 WALL-增加 5425/5427/5429、5441–5443。
# 四线框外缘 x=3.509–3.691、z=27.212–27.390；西框止于z=31.712。
# 圈注「窗台高900，玻璃隔断至吊顶底」仅指治疗室；库房侧为实墙。
# 在结构及房间提取后，按完整182mm框厚替换材质，不能留下30mm白墙。
# 两段框在原始东面相接，分别输出，避免把转角当成1.26m深的直玻璃框。
EICU_TREATMENT_GLASS = [(3.509, 27.212, 3.691, 31.712),
                        (3.691, 27.212, 4.767, 27.390)]
# The two wall footprints already meet. Their inset frame axes meet at the
# intersection of the original WALL-增加5425/5427/5429 and 5441–5443 runs.
EICU_TREATMENT_FRAMES = [
    dict(a=(3.600, 31.712), b=(3.600, 27.301), depth=.182, frameDepth=.08,
         type='glass', frameCorners={'b': 'eicu-treatment'}),
    dict(a=(3.600, 27.301), b=(4.767, 27.301), depth=.178, frameDepth=.08,
         type='glass', frameCorners={'a': 'eicu-treatment'}),
]

# 建筑16 WALL-增加5539–5546：隔离玻璃的完整框厚及门端。
# 原粗范围在东端少35mm，不能把该段留成白墙。
EICU_ISOLATION_GLASS = [(-1.6806, 18.6097, -.1185, 18.7917),
                         (.2794, 18.6097, 1.8754, 18.7917)]

# 建筑15大型输液库：北、东、南三面为四线玻璃框，西面原 FC甲3 及两端
# 柱垛保留。轴线止于原柱、M1023 门框和 z=23.1901–23.2917 变形缝。
INFUSION_STORE_DOOR = dict(a=(18.4996, 21.7127), b=(18.4996, 22.716), depth=.1778, height=2.30)
INFUSION_STORE_GLASS = [
    dict(a=(16.891, 21.4778), b=(18.4996, 21.4778), depth=.182, frameDepth=.0593,
         frameCorners={'b': 'infusion-store-north'},
         evidence=['建筑15', '大型输液库北侧四线玻璃；CURTWALL17910–17913']),
    dict(a=(18.4996, 21.4778), b=INFUSION_STORE_DOOR['a'], depth=.1778, frameDepth=.0593,
         frameCorners={'a': 'infusion-store-north'},
         evidence=['建筑15', '大型输液库门北侧四线玻璃；CURTWALL17828/17830/17832']),
    dict(a=INFUSION_STORE_DOOR['b'], b=(18.4996, 23.1901), depth=.1778, frameDepth=.0593,
         evidence=['建筑15', '大型输液库门南侧四线玻璃；CURTWALL17829/17831/17833']),
    dict(a=(18.4996, 23.2917), b=(18.4996, 25.1798), depth=.1778, frameDepth=.0593,
         frameCorners={'b': 'infusion-store-south'},
         evidence=['建筑15', '大型输液库东侧四线玻璃；CURTWALL17834–17836']),
    dict(a=(18.4996, 25.1798), b=(16.7978, 25.1798), depth=.1778, frameDepth=.0593,
         frameCorners={'a': 'infusion-store-south'},
         evidence=['建筑15', '大型输液库南侧四线玻璃；CURTWALL17914–17917']),
]
# 旧模型把向外偏约60 mm的玻璃轴线扩为整高墙。清除该背板及转角假墙，
# 清理范围以柱边和与治疗室外墙相邻的框角为界。
INFUSION_STORE_WALL_CUTOUTS = [(18.405, 21.4778, 18.655, 25.331),
                              (16.7978, 25.087, 18.655, 25.331)]

# 已由圈注及四线框逐段核定的隔断，在最终墙体处理后替换。
# 仅替换同处的玻璃候选，保留门洞、横墙与结构柱。
FINAL_GLASS_SCREENS = {
    1: [dict(a=(1.4055, 32.7913), b=(1.4055, 33.1892), depth=.1016,
             frameDepth=.0339, evidence=['建筑14', '创伤科北端短玻璃：A-CURTWALL19711/19713/19715；止于原横墙'])],
    2: [dict(a=(11.8448, 16.7386), b=(15.6485, 16.7386), depth=.1777, frameDepth=.0593, low=.9,
              frameCorners={'a': 'injection-west', 'b': 'injection-east'},
             evidence=['建筑15', '注射间窗台900玻璃；圈注23463–23621、31621–31743；CURTWALL17945–17948']),
         dict(a=(15.6485, 16.7386), b=(15.6485, 17.5175), depth=.182, frameDepth=.0635, low=.9,
              frameCorners={'a': 'injection-east'},
              evidence=['建筑15', '注射间连续玻璃回折；CURTWALL17918/17920/17922；止于M1023门垛']),
        *INFUSION_STORE_GLASS],
    3: [dict(a=(a, 22.7245), b=(b, 22.7245), depth=.1016, frameDepth=.0339,
             low=.065, privacy=True, evidence=['建筑16', '玻璃隔墙详内装设计；圈注31889–32004；WALL-增加32017–32028'])
        for a, b in [(28.0119, 28.2955), (29.2946, 29.7475),
                     (32.6474, 33.1046), (34.1036, 34.3873)]],
}

# 建筑14：西侧诊室后床/诊室之间的圈注玻璃，止于创伤科南墙；
# 清创室的圈注引线指向后床竖向隔断，并非清创室/创伤科横向实墙。
# 建筑15：儿童输液区南侧圈注「玻璃隔断，窗台900」。
GLASS_SPANS = {
    1: [((1.44, 8.60), (1.44, 35.42), '西侧诊室后床玻璃隔断；综合科除外')],
    2: [((11.31, 16.68), (15.74, 16.68), '儿童输液区圈注：窗台900玻璃隔断'),
        ((15.6485, 16.7386), (15.6485, 17.5175), '注射间同组玻璃回折；CURTWALL17918/17920/17922')],
}

# Real internal windows, including lead-protected observation windows and
# the sampling opening. Door-leaf strokes in WINDOW are excluded separately.
VISION_SPANS = {
    1: [((28.167, 2.739), (28.167, 4.242), 'CT 防护观察窗'),
        ((31.365, 2.121), (31.365, 3.619), 'DR 防护观察窗')],
    2: [((19.95, -1.12), (20.82, 4.10), '采样窗原图线迹'),
        ((14.46, 36.301), (14.46, 38.10), 'DSA 防护观察窗'),
        ((5.949, 35.911), (5.949, 37.71), '恢复区 C1812 观察窗')],
    3: [((57.552, 15.54), (59.127, 15.54), 'MLC1 阳台门联固定玻璃')],
}

# 建筑15：COLUMN1951外的WINDOW柱包边；不是采样玻璃。
# 原框z=.432–1.130，左右外缘x=19.952–20.798。
SAMPLING_COLUMN_CASE = (19.9516, .4318, 20.7983, 1.1303)

# 建筑15 WINDOW5223/6819/6822/6277及5258工位分隔；圈注22399–22492
# 「采样窗口，详装修设计」。只在候诊侧这条199 mm轴线设一道窗口。
# 内侧WINDOW5224/6276/6278/6820改作连在窗下的工作台范围。
SAMPLING_WINDOWS = [
    dict(a=(20.051, north), b=(20.051, south), depth=.198, outside=False,
         type='sampling', number=i, evidence=['建筑15', '采样窗口·详装修设计', paths])
    for i, (north, south, paths) in enumerate([
        (-1.028, .440, 'WINDOW5223/6819，FF-活动家具12306–12339'),
        (1.130, 2.555, 'WINDOW5223/6822/5258，FF-活动家具12354–12387'),
        (2.555, 3.980, 'WINDOW5223/6277/5258，FF-活动家具12402–12435'),
    ], 1)
]

# Measured outer rectangles on PM-洁具、配件, 建筑15/16. Unlike the round
# symbols these are shared troughs/vanity tops, so keep their full footprint.
BASIN_BANKS = {
    2: [
        ('trough', (-.825, 23.999, 1.516, 24.600), 180, 3, '刷手准备三位刷手池'),
        ('trough', (-1.681, 24.782, -.119, 25.379), 0, 1, '洗消池'),
        ('trough', (18.199, 34.709, 19.837, 35.310), 180, 2, 'DSA入口刷手池'),
        ('trough', (59.097, 1.761, 59.698, 3.378), -90, 2, '检验清洗池'),
        ('vanity', (3.306, 6.689, 5.110, 7.290), 0, 3, '北侧盥洗间洗手台'),
        ('vanity', (3.412, 13.712, 5.910, 14.309), 180, 3, '南侧盥洗间洗手台'),
    ],
    3: [
        ('vanity', (3.412, 6.689, 5.910, 7.290), 0, 3, '北侧盥洗间洗手台'),
        ('vanity', (3.412, 13.712, 5.910, 14.309), 180, 3, '南侧盥洗间洗手台'),
    ],
}

# The M5 partitions continue from the small leaf to the façade window.
# On the drawing their end returns are carried in the window assembly.
WALL_RETURNS = {
    1: [(18.359, 43.679, 18.500, 43.920)],  # M2421 jamb / original south wall end
    3: [
        *[(x - .05, 23.901, x + .05, 24.482)
          for x in (29.800, 32.603, 36.214, 40.600, 43.402, 47.801, 50.603)],
        *[(x - .05, -1.192, x + .05, -.652) for x in (33.403, 43.402, 47.801, 50.603)],
        *[(25.322, z - .05, 25.853, z + .05) for z in (26.596, 29.796, 33.598)],
    ],
}
