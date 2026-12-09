#!/usr/bin/env python3
"""Check reviewed CAD note artifacts and retain an auditable source inventory."""

import argparse
import hashlib
import json

import fitz
from shapely import union_all
from shapely.geometry import LineString, Polygon, box

from scripts.cad.rules.annotations import ANNOTATIONS, OPENING_CODES, annotation_paths, reviewed_annotations
from scripts.shared.paths import ROOT
from scripts.cad.extract.podium.calibration import metres


# Empty plan patches checked against the original drawing, independent of the
# extraction filter. The old model filled each with glyphs paired as masonry.
NOTE_CLEARANCES = {
    1: [(34.00, .86, 34.27, 1.28), (37.90, 3.97, 38.28, 4.25),
        (8.47, 41.48, 8.60, 42.19), (16.76, 27.55, 17.12, 27.72)],
    2: [(34.90, 22.02, 36.74, 22.32), (46.31, 22.02, 47.60, 22.31),
        (26.31, 5.80, 27.16, 6.22), (47.80, 21.49, 48.13, 22.31),
        (34.90, 21.49, 35.17, 21.77), (16.76, 27.55, 17.12, 27.72),
         (21.58, 36.97, 21.92, 37.27), (14.55, 39.15, 14.89, 39.44),
         (.18, 26.63, .50, 26.81), (16.82, 26.00, 17.14, 26.40)],
    3: [(17.80, 29.18, 18.63, 29.60), (41.59, .68, 41.90, .98),
        (16.76, 27.55, 17.12, 27.72)],
}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--write-report', action='store_true')
    args = parser.parse_args()
    floors = json.loads((ROOT / 'src/data/generated/plan-data.json').read_text())['floors']
    sections = []
    for floor in floors:
        number = floor['id']
        pdf = next((ROOT / 'docs/cad/source').glob(f'建筑_{number + 13}_*.pdf'))
        with fitz.open(pdf) as doc:
            drawings = doc[0].get_drawings()
        excluded = annotation_paths(drawings, number)
        reviewed = list(reviewed_annotations(number))
        assert len(excluded) == sum(hi - lo + 1 for lo, hi, _, _ in reviewed), '注记清单存在重叠路径'
        walls = union_all([Polygon(p[0], p[1:]) for p in floor['walls']])
        for bounds in NOTE_CLEARANCES[number]:
            patch = box(*bounds)
            if number == 2 and bounds == (14.55, 39.15, 14.89, 39.44):
                # M10-Q4 text overlaps the newly recovered west clean wall
                # below the control-room door. Permit only the measured
                # PM-完成面 body, whose source curves are checked separately.
                room = next(r for r in floor['clinicalRooms'] if r['id'] == 'dsa')
                allowed = union_all([Polygon(p[0], p[1:]) for p in room['addedWalls']])
                assert walls.intersection(patch).difference(allowed).area < .00001
                door = next(o for o in room['openings'] if o['wall'] == 'west' and o['kind'] == 'door')
                opening = LineString([door['a'], door['b']]).buffer(.65, cap_style=2)
                assert walls.intersection(patch).intersection(opening).area < .00001
                continue
            assert walls.intersection(patch).area < .00001, (number, '描述文字仍被误读为实体墙', bounds)
        rows = []
        for lo, hi, text, layer in reviewed:
            rects = [drawings[i]['rect'] for i in range(lo, hi + 1)]
            # fitz.Rect union ignores degenerate horizontal/vertical strokes;
            # use every endpoint so partial F/H glyphs are included as well.
            rect = fitz.Rect(min(r.x0 for r in rects), min(r.y0 for r in rects),
                             max(r.x1 for r in rects), max(r.y1 for r in rects))
            bounds = [*metres(rect.tl), *metres(rect.br)]
            rows.append(f'| {lo}–{hi} | {layer} | {text} | ' + ', '.join(f'{v:.3f}' for v in bounds) + ' |')
        digest = hashlib.sha256(pdf.read_bytes()).hexdigest()
        sections.append(f'## {number}F / 建筑{number + 13}\n\n'
                        f'{len(rows)}组、{len(excluded)}条注记路径；原PDF SHA-256：`{digest}`。\n\n'
                        '| 原图路径号 | 图层 | 已读说明 / 编号 | 注记及引线范围 x₀, z₀, x₁, z₁（m） |\n'
                        '| --- | --- | --- | --- |\n' + '\n'.join(rows))
        print(f'{number}F: {len(rows)}组/{len(excluded)}条原图注记已复核；{len(NOTE_CLEARANCES[number])}处文字范围无假墙，原图实墙保留')
    if args.write_report:
        text = ('# CAD 描述文字与实体构件复核\n\n'
                '复核日期：2026-12-05。检查三张未经改写的建筑14–16主平面，并分别隔离墙体图层、'
                 '放大阅读矢量字形、引线和端点。`WALL-增加`与`WINDOW`同时包含真实墙、门窗、说明文字和窗编号；'
                '图层名不能单独作为实体依据。下表路径号从0起计，含起止两端。\n\n'
                '修复在读取原图路径时排除已确认的字形、引线、箭头和文字下划线；'
                '不按整块注记外包框删除建筑几何。文字附近的封堵墙虚线框、真实门垛及天井防火窗'
                '四条连续框线与两端封口均保留。原图文字仍可在原PDF中阅读。'
                '提取后的墙体、行走碰撞和CAD地图参考线同步使用过滤后的建筑线迹。\n\n'
                '本次清除的误读包括一层CT/DR说明及入口净高注记、三层天井东侧FC甲1编号、'
                '二层检验通道“新增门洞”及门厅上空“防火墙 / 耐火极限不低于3.00h”等字形、'
                '三层主任办公室侧防火窗说明及避难区说明，以及二层DSA两处M10-Q4和手术区M1023门编号。'
                 'DSA小门与库房之间原假柱来自M10-Q4字形的配对，实际墙角和结构柱保留。'
                 '全图继续核对286组剩余WALL-增加路径，并逐项排除144组625条门窗编号路径；'
                 '确认二层休息室入口的M1023字形仍形成约0.209m²的假墙，已清除。'
                 '其余编号多数此前被面积、连续面或开口规则挡住，现从源输入明确排除，不能把144组等同于144处现存假墙。'
                 '17处误读范围设独立空净回归；完整图层与315条房间文字的处理见[全图复核](cad-full-audit.md)；'
                '结构柱、门洞和天井窗另由原始矢量检查验证。\n\n'
                '下图按同一原图裁区并列显示原CAD、修复前与修复后墙体覆盖；红色为模型墙体。'
                '“新增门洞”的字形曾在二层检验通道中形成额外墙块，真实北侧墙线仍保留。\n\n'
                 '![检验通道注记与修复前后墙体覆盖](../../media/images/cad-note-lab-review.webp)\n\n'
                '使用 `python3 -m scripts.cad.checks.annotations.annotations --write-report` 重新生成下表；'
                '源清单在 `scripts/cad/rules/annotations.py`，源路径若换图须重新核对。\n\n'
                + '\n\n'.join(sections) + '\n')
        (ROOT / 'docs/cad/audits/cad-notes.md').write_text(text, encoding='utf-8')


if __name__ == '__main__':
    main()
