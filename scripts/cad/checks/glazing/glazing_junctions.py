#!/usr/bin/env python3
"""Validate reviewed opaque junctions directly against original CAD paths."""

import argparse
import json

import fitz

from scripts.cad.extract.podium.calibration import METRES_PER_POINT, ORIGIN
from scripts.shared.paths import ROOT


# Reviewed masonry/columns, never the WINDOW or curtain-wall frame lines.
# The 1F southeast return encloses the SLF shaft shown on the original plan.
# The unhatched west assembly-end strips (49773/62462/60393) are retained as
# CAD references; they no longer authorize full-height walls behind glazing.
SOURCES = {
    1: [
        ('西侧妇科横墙端部', 'WALL-增加', [3374, 3385]),
        ('西侧耳鼻喉科横墙', 'WALL', [3166]),
        ('西侧创伤科横墙', 'WALL-增加', [19729]),
        ('东南斜窗内SLF送风井围墙', 'WALL-增加', [17954, 17955, 17956]),
        ('天井南窗端横墙', 'WALL-增加', [3466]),
        ('西侧真实结构柱', 'COLUMN', [1270, 1272, 1276, 1288]),
    ],
    2: [
        ('西侧洗消及手术横墙', 'WALL-增加', [4888, 5083]),
        ('西侧窗边102mm短墙', 'WALL-增加', [31464, 31479]),
        ('南外窗内横墙回折', 'WALL-增加', [31437]),
        ('天井南窗端横墙', 'WALL-增加', [3762]),
        ('天井南侧600×102mm短墙', 'WALL-增加', [23274]),
        ('东南斜窗内真实横墙', 'WALL', [3965, 3966]),
        ('南侧排烟长窗内真实结构柱', 'COLUMN', [2064, 2066]),
        ('更衣卫浴斜窗内原图成品隔板', 'PM-成品隔断', [9380, 9381]),
        ('男更衣室斜窗内原图成品隔板', 'PM-成品隔断', [9539, 9540]),
    ],
    3: [
        ('西侧病房横墙', 'WALL', [4419]),
        ('南侧病房分隔墙', 'WALL', [4585]),
        ('东南斜窗内横墙及端部回折', 'WALL', [4750, 4626]),
        ('东侧病房分隔墙', 'WALL', [2964]),
        ('北侧病房卫生间侧墙', 'WALL', [4992, 5010, 5181, 5222]),
        ('天井南窗端横墙', 'WALL-增加', [4474, 4484]),
        ('天井南侧600×102mm短墙', 'WALL-增加', [43064]),
        ('EICU卫生间南窗内横墙端', 'WALL-增加', [5562, 5570]),
    ],
}
FIXTURE = ROOT / 'docs/building/openings/glazing/glazing-audit/retained-junctions.json'


def calibrated(point):
    return [round((v - o) * METRES_PER_POINT, 4) for v, o in zip(point, ORIGIN)]


def path_vertices(path):
    vertices = []
    for op in path['items']:
        if op[0] in ('l', 'c'):
            vertices += [calibrated(point) for point in op[1:]]
        elif op[0] in ('qu', 're'):
            q = op[1]
            vertices += [calibrated(point) for point in
                         ([q.ul, q.ur, q.lr, q.ll] if op[0] == 'qu' else [q.tl, q.tr, q.br, q.bl])]
    return vertices


def source_inventory():
    records = []
    for floor, groups in SOURCES.items():
        with fitz.open(next((ROOT / 'docs/cad/source').glob(f'建筑_{floor + 13}_*.pdf'))) as doc:
            drawings = doc[0].get_drawings()
            for label, layer, indices in groups:
                edges = []
                for index in indices:
                    path = drawings[index]
                    assert path.get('layer') == layer, (floor, index, 'Original source layer changed')
                    for op in path['items']:
                        if op[0] == 'l':
                            points = op[1:]
                        elif op[0] == 'qu':
                            q = op[1]
                            points = [q.ul, q.ur, q.lr, q.ll, q.ul]
                        elif op[0] == 're':
                            q = op[1]
                            points = [q.tl, q.tr, q.br, q.bl, q.tl]
                        else:
                            raise AssertionError((floor, index, 'Unexpected source operator', op[0]))
                        edges += [[calibrated(a), calibrated(b)] for a, b in zip(points, points[1:])]
                records.append(dict(floor=floor, label=label, layer=layer, paths=indices, edges=edges))
    # 建筑14圈注32459–32764 explicitly requires radiation-protection closure.
    # These four measured solids sit behind the original external windows.
    closures = [dict(floor=1, label='影像外窗射线防护封堵', notes=[32459, 32764],
                     bounds=[x, .72, X, .84])
                for x, X in [(21.001, 23.398), (24.6, 27), (31.801, 34.201), (35.399, 37.799)]]
    # 建筑15 explicitly calls for 六面射线防护 / 铅防护. The separate
    # continuous PM-完成面 south line and its curved ends remain behind the
    # outer four-line frame. Limit this exception to that measured south strip.
    with fitz.open(next((ROOT / 'docs/cad/source').glob('建筑_15_*.pdf'))) as doc:
        drawings = doc[0].get_drawings()
        inner_paths = [7218, 7219, 7220]
        assert all(drawings[i]['layer'] == 'PM-完成面' for i in inner_paths)
        inner = [point for i in inner_paths for point in path_vertices(drawings[i])]
        outer = [point for i in range(4358, 4362) for point in path_vertices(drawings[i])]
        closures.append(dict(floor=2, label='DSA原连续防护内衬；外层窗框保留',
                             paths=inner_paths, framePaths=list(range(4358, 4362)),
                             evidence='建筑15：六面射线防护、铅防护；PM-完成面连续南墙及圆角',
                             bounds=[min(p[0] for p in outer), min(p[1] for p in inner),
                                     max(p[0] for p in outer), max(p[1] for p in outer)]))

    # The established double-height lobby preview uses one continuous pier
    # around the union of the original 1F/2F column outlines (lobby-enclosure.js).
    # Derive its actual edges from both source columns, never from a loose box
    # around a failed sightline or from a WINDOW-layer stroke.
    vertices, references = [], []
    for floor, index in [(1, 1175), (2, 2062)]:
        with fitz.open(next((ROOT / 'docs/cad/source').glob(f'建筑_{floor + 13}_*.pdf'))) as doc:
            path = doc[0].get_drawings()[index]
            assert path['layer'] == 'COLUMN'
            vertices += path_vertices(path)
            references.append(dict(floor=floor, layer='COLUMN', path=index))
    x, z = (min(p[i] for p in vertices) for i in range(2))
    X, Z = (max(p[i] for p in vertices) for i in range(2))
    ring = [[x, z], [X, z], [X, Z], [x, Z]]
    piers = [dict(floor=floor, label='门厅东南跨层柱连续饰面', sources=references,
                  edges=[[a, b] for a, b in zip(ring, ring[1:] + ring[:1])]) for floor in (1, 2)]
    return dict(junctions=records, radiationClosures=closures, continuousPiers=piers)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--write', action='store_true', help='regenerate the reviewed source fixture')
    args = parser.parse_args()
    source = source_inventory()
    if args.write:
        FIXTURE.write_text(json.dumps(source, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')
    assert json.loads(FIXTURE.read_text(encoding='utf-8')) == source, 'Junction fixture differs from original CAD'
    print(f'{len(source["junctions"])}组合法墙柱交接、'
          f'{sum(len(r["paths"]) for r in source["junctions"])}条原始路径、'
          f'{len(source["radiationClosures"])}处防护内衬及跨层柱依据通过')
