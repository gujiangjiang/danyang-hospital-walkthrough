#!/usr/bin/env python3
"""Compare EVERY column with the original PDF fills; report adjoining wall faces.

This reads the unmodified drawing independently of the wall extraction. Run with
--write-report to refresh docs/cad/audits/columns-cad.md after a reviewed geometry change.
"""

import argparse
import json

import fitz
from shapely import union_all
from shapely.geometry import LineString, Polygon, box
from shapely.ops import polygonize

from scripts.cad.rules.review import OPEN_PASSAGES, WALL_NOTES
from scripts.cad.rules.annotations import annotation_paths
from scripts.cad.extract.podium.calibration import METRES_PER_POINT, ORIGIN
from scripts.shared.paths import ROOT


def calibrated(point):
    return tuple((value - origin) * METRES_PER_POINT for value, origin in zip(point, ORIGIN))


def parts(geometry):
    if geometry.geom_type == 'Polygon':
        return [geometry] if not geometry.is_empty else []
    return [p for g in getattr(geometry, 'geoms', []) for p in parts(g)]


def source_geometry(page, floor):
    fills, walls = [], []
    outline = union_all([Polygon(p[0], p[1:]) for p in floor['outline']]).buffer(.55)
    notes = [box(*bounds) for bounds in WALL_NOTES.get(floor['id'], [])]
    drawings = page.get_drawings()
    excluded = annotation_paths(drawings, floor['id'])
    for index, path in enumerate(drawings):
        if index in excluded:
            continue
        layer = path.get('layer', '')
        column = layer in ('COLUMN', 'A-COLUMN') and path.get('fill') is not None
        if not column and layer not in ('WALL', 'WALL-增加', 'WALL-MOVE', 'PM-成品隔断'):
            continue
        rect = path['rect']
        main_plan = (616 <= rect.x0 and rect.x1 <= 2561 and 491 <= rect.y0 and rect.y1 <= 1796
                     and not (rect.x1 > 2285 and rect.y1 > 1135))
        edges = []
        for op in path['items']:
            if op[0] == 'l':
                vertices = list(map(calibrated, op[1:]))
            elif op[0] == 're':
                r = op[1]
                vertices = list(map(calibrated, (r.tl, r.tr, r.br, r.bl, r.tl)))
            elif op[0] == 'qu':
                r = op[1]
                vertices = list(map(calibrated, (r.ul, r.ur, r.lr, r.ll, r.ul)))
            else:
                continue
            for a, b in zip(vertices, vertices[1:]):
                edge = LineString([a, b])
                if edge.length <= .008 or (not main_plan and not outline.covers(edge)):
                    continue
                if column:
                    edges.append(edge)
                elif not (layer == 'WALL-增加' and any(note.covers(edge) for note in notes)):
                    # Face comparisons use a continuous original stroke, so a
                    # series of text glyphs cannot become an adjoining wall.
                    if edge.length >= .55:
                        walls.append((a, b, index))
        if edges:
            fills.extend((p, index) for p in polygonize(union_all(edges)))
    original = union_all([p for p, _ in fills])
    original = union_all([p for p in parts(original) if p.area > .032])
    # 建筑14: previously approved removal of the small separator between the
    # two lobby doors is the sole intentional difference from the column fill.
    for opening in OPEN_PASSAGES.get(floor['id'], []):
        if opening.get('connectRooms'):
            a, b = opening['a'], opening['b']
            original = original.difference(LineString([a, b]).buffer(opening['depth'] / 2, cap_style=2))
    return parts(original), fills, walls


def projection(value):
    mm = round(value * 1000)
    if abs(mm) <= 4:
        return '齐平'
    return f'凸出{mm}' if mm > 0 else f'内缩{-mm}'


def adjoining_faces(column, walls):
    bounds = column.bounds
    connections = []
    for axis, side, name in ((1, 0, '北'), (1, 1, '南'), (0, 0, '西'), (0, 1, '东')):
        across = 1 - axis
        edge = bounds[axis + side * 2]
        probe = edge + (-.12 if side == 0 else .12)
        centre = (bounds[across] + bounds[across + 2]) / 2
        faces = []
        for a, b, index in walls:
            low, high = sorted((a[axis], b[axis]))
            offset = (a[across] + b[across]) / 2
            if (abs(a[across] - b[across]) < .003 and low <= probe <= high
                    and low - .035 <= edge <= high + .035 and abs(offset - centre) < .55):
                faces.append((offset, index))
        pairs = [(abs((a + b) / 2 - centre), a, b, i, j)
                 for a, i in faces for b, j in faces if .068 <= b - a <= .43
                 and a <= bounds[across + 2] + .02 and b >= bounds[across] - .02]
        if not pairs:
            continue
        _, low, high, i, j = min(pairs)
        if axis == 1:
            offsets = f'西{projection(low - bounds[0])} / 东{projection(bounds[2] - high)}'
        else:
            offsets = f'北{projection(low - bounds[1])} / 南{projection(bounds[3] - high)}'
        connections.append(f'{name}接墙：{offsets}（{i}/{j}）')
    return '；'.join(connections) or '无连续实墙对接（门窗连接或独立构件）'


def review(floor):
    pdf = next((ROOT / 'docs/cad/source').glob(f'建筑_{floor["id"] + 13}_*.pdf'))
    with fitz.open(pdf) as document:
        original, fills, walls = source_geometry(document[0], floor)
        if floor['id'] == 3:
            paths = document[0].get_drawings()
            column = paths[2246]
            assert column['layer'] == 'COLUMN' and column['fill'] is not None
            east = calibrated(column['rect'].br)[0]
            for index in (4368, 2612):
                wall = paths[index]
                assert wall['layer'] == 'WALL'
                wall_east = calibrated(wall['rect'].br)[0]
                assert .0210 < east - wall_east < .0213, '原柱填充与WALL线的平面差值应约21mm，不代表装修完成面'
            source = Polygon([calibrated(column['rect'].tl), calibrated(column['rect'].tr),
                              calibrated(column['rect'].br), calibrated(column['rect'].bl)])
            model = min((Polygon(p[0], p[1:]) for p in floor['columns']), key=source.hausdorff_distance)
            assert abs(model.bounds[2] - east) < .001, '不得为消除视觉错台移动原承重柱'
            # The lines outside the column in the user's crop are a closed
            # handrail outline, not another full-height wall/finish boundary.
            rails = [paths[index] for index in (46230, 46233)]
            assert all(rail['layer'] == 'A-HANDRAIL' for rail in rails)
            rail_x = [calibrated(rail['items'][0][1])[0] for rail in rails]
            assert .042 < abs(rail_x[0] - rail_x[1]) < .043
            assert all(x > east for x in rail_x)
            assert all(paths[index]['layer'] == 'A-HANDRAIL'
                       and any(item[0] == 'c' for item in paths[index]['items']) for index in (46231, 46234))
            assert paths[46236]['layer'] == 'A-HANDRAIL'
            cap = paths[46236]['items'][0]
            assert cap[0] == 'l' and .042 < LineString([calibrated(p) for p in cap[1:]]).length < .043
            print(f'3F值班室对面：柱填充与WALL线差 {(east - wall_east) * 1000:.2f} mm；'
                  f'外侧两线为A-HANDRAIL扶手轮廓，宽 {abs(rail_x[0] - rail_x[1]) * 1000:.2f} mm，含圆弧及封端')
    measured = [Polygon(p[0], p[1:]) for p in floor['columns']]
    assert len(original) == len(measured), (floor['id'], '原图与模型柱数量不一致', len(original), len(measured))
    rows, matched = [], set()
    for index, source in enumerate(sorted(original, key=lambda p: (round(p.centroid.y, 2), p.centroid.x)), 1):
        model_index, model = min(enumerate(measured), key=lambda item: source.hausdorff_distance(item[1]))
        error = source.hausdorff_distance(model)
        assert error < .003, (floor['id'], index, '柱轮廓偏离原始填充', source.bounds, model.bounds, error)
        assert model_index not in matched, (floor['id'], '重复匹配结构柱', model_index)
        matched.add(model_index)
        evidence = sorted({i for p, i in fills if p.intersection(source).area > .001})
        rows.append((f'{floor["id"]}F-{index:02}', ', '.join(f'{v:.3f}' for v in source.bounds),
                     adjoining_faces(source, walls), '/'.join(map(str, evidence)), f'{error * 1000:.2f}'))
    assert len(matched) == len(measured)
    print(f'{floor["id"]}F: 全部 {len(measured)} 个柱填充与原始矢量逐一匹配，轮廓误差 < 3 mm')
    return rows


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--write-report', action='store_true')
    args = parser.parse_args()
    floors = json.loads((ROOT / 'src/data/generated/plan-data.json').read_text(encoding='utf-8'))['floors']
    sections = []
    for floor in floors:
        rows = review(floor)
        sections.append(f'## {floor["id"]}F / 建筑{floor["id"] + 13}：{len(rows)} 个柱填充\n\n'
                        '| 编号 | 原图边界 x₀, z₀, x₁, z₁（m） | 相接墙面的实测关系（mm；括号为墙路径号） | 柱填充路径号 | 最大轮廓误差（mm） |\n'
                        '| --- | --- | --- | --- | --- |\n'
                        + '\n'.join('| ' + ' | '.join(row) + ' |' for row in rows))
    if args.write_report:
        report = ('# 三层全部墙柱矢量复核\n\n'
                  '复核日期：2026-12-04。由 `python3 -m scripts.cad.checks.structure.columns --write-report` '
                  '直接读取三张未改写的主平面原始 `COLUMN` / `A-COLUMN` 填充生成；'
                  '逐个比较完整多边形轮廓，容差为提取数据的 3 mm。路径号从 0 起计。\n\n'
                  '“北/南/西/东接墙”是柱四个方向相接、连续长度至少550 mm的原始墙线；'
                  '“凸出”表示柱超出该墙面，“内缩”表示墙面超过柱面，4 mm 内记作齐平。'
                  '一根柱可在不同侧面分别齐平、局部凸出或整体外露，因此保留逐侧尺寸，不将全柱强行拉齐。'
                  '未接连续实墙的构件保留原填充；短门垛、门窗接头和非矩形边角仍以对应原图及完整轮廓为准。'
                  '括号中的路径号可回查相接墙的原始矢量。\n\n'
                  '一层探视门厅按既有用户确认的开放合并方案移除小分隔，其余柱轮廓均直接对照原图。'
                  '儿科门口假墙、窗下收口与截图见 [通道复核记录](../room-layouts/corridor-cad.md)。\n\n'
                  + '\n\n'.join(sections) + '\n')
        (ROOT / 'docs/cad/audits/columns-cad.md').write_text(report, encoding='utf-8')


if __name__ == '__main__':
    main()
