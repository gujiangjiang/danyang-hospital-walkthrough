#!/usr/bin/env python3
"""Independently compare the thick clinical walls/insets with 建筑15 vectors."""
import json
import math
from pathlib import Path
import subprocess

import fitz
from shapely.geometry import LineString, Point, Polygon
from shapely.ops import unary_union

ROOT = Path(__file__).resolve().parents[1]
source = json.loads((ROOT / 'src/data/generated/plan-data.json').read_text())
floor = source['floors'][1]
wall = unary_union([Polygon(p[0], p[1:]) for p in floor['walls']])
columns = unary_union([Polygon(p[0], p[1:]) for p in floor['columns']])
pdf = fitz.open(ROOT / 'blueprints/建筑_15_二层平面图_A0(2).pdf')
drawings = pdf[0].get_drawings()
scale = 65.1 / (2527.08 - 681.72)
metres = lambda p: ((p.x - 681.72) * scale, (p.y - 544.88) * scale)
layouts = json.loads(subprocess.check_output(['node', '--input-type=module', '-e',
    "import fs from 'node:fs';import {clinicalLayout} from './src/building/clinical/layout.js';"
    "const f=JSON.parse(fs.readFileSync('src/data/generated/plan-data.json')).floors[1];"
    "console.log(JSON.stringify(['or','dsa'].flatMap(id=>clinicalLayout(f,id))));"], cwd=ROOT, text=True))
assert len(floor['clinicalRooms']) == 2
curves = samples = 0
for room in floor['clinicalRooms']:
    inner = Polygon(room['inner'][0])
    assert abs(room['radius'] - (.40005 if room['id'] == 'or' else .29845)) < .001
    assert len([o for o in room['openings'] if o['kind'] == 'door']) == 3
    for path in room['source']:
        actual = drawings[path['path']]
        assert actual['layer'] == path['layer']
        for item in actual['items']:
            if item[0] != 'c':
                continue
            control = [metres(p) for p in item[1:]]
            for j in range(41):
                t = j / 40
                p = tuple(sum(math.comb(3, i) * (1 - t) ** (3 - i) * t ** i * control[i][axis]
                              for i in range(4)) for axis in (0, 1))
                assert inner.boundary.distance(Point(p)) < .007, (room['name'], path['path'], p)
                samples += 1
            curves += 1
    for section in room['wallSamples']:
        thickness = wall.intersection(LineString([section['a'], section['b']])).length
        assert abs(thickness - section['thickness']) < .002
        assert .37 < thickness < .52, (room['name'], section['wall'], thickness)
    fixtures = [s for s in layouts if s['room'] == room['id']]
    assert len({s['wall'] for s in fixtures}) == 3, '内嵌设备须分散至三面墙'
    for spec in fixtures:
        normal = spec['normal']; tangent = [normal[1], -normal[0]]
        for along in [-spec['width'] / 2 + .025, 0, spec['width'] / 2 - .025]:
            x, z = spec['x'] + tangent[0] * along, spec['z'] + tangent[1] * along
            assert inner.boundary.distance(Point(x, z)) < .002, spec['id']
            for depth in [.012, spec['depth'], spec['depth'] + .06]:
                point = Point(x - normal[0] * depth, z - normal[1] * depth)
                assert wall.buffer(.001).covers(point), ('内嵌深度越过真实墙体', spec['id'], depth)
                assert columns.distance(point) > .008, ('内嵌设备侵入结构柱', spec['id'])
    print(f"{room['name']}：原R{room['radius']:.3f}m圆弧、四侧加厚围护及{len(fixtures)}处三面墙内嵌深度通过。")
assert curves == 8
print(f'建筑15原图8条圆弧、{samples}个曲线采样、6处原门洞、{len(layouts)}处内嵌及至少60mm连续背层通过。')
