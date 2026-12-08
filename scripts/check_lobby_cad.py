#!/usr/bin/env python3
"""Check the lobby's original window, fire-wall and void vectors independently."""
import json
from pathlib import Path

import fitz
from shapely import union_all
from shapely.geometry import LineString, Polygon, box

from cad_annotations import annotation_paths

ROOT = Path(__file__).resolve().parents[1]
floors = json.loads((ROOT / 'src/data/generated/plan-data.json').read_text())['floors']
scale = 65.1 / (2527.08 - 681.72)
metres = lambda p: ((p.x - 681.72) * scale, (p.y - 544.88) * scale)
shape = lambda floor, key: union_all([Polygon(ring, holes) for ring, *holes in floor[key]])
floor = floors[1]
windows = [w for w in floor['windows'] if w.get('lobbyWindow')]
assert len(windows) == 3, '建筑15三跨现状内窗缺失'
page = fitz.open(next((ROOT / 'blueprints').glob('建筑_15_*')))[0]
drawings = page.get_drawings()
wall = shape(floor, 'walls')
window_samples = 0
for w, ids in zip(windows, [(2863, 2864, 2865, 2866), (2811, 2812, 2813, 2814), (2808, 2809, 2810)]):
    original = []
    for index in ids:
        assert drawings[index]['layer'] == 'CURTWALL'
        for kind, *control in drawings[index]['items']:
            if kind == 'l':
                a, b = map(metres, control)
                if abs(a[1] - b[1]) < .001:
                    original.append((min(a[0], b[0]), max(a[0], b[0]), a[1]))
    assert len(original) == 4
    left, right = max(p[0] for p in original), min(p[1] for p in original)
    low, high = min(p[2] for p in original), max(p[2] for p in original)
    assert abs(w['a'][0] - left) < .001 and abs(w['b'][0] - right) < .001
    assert abs(w['a'][1] - (low + high) / 2) < .001
    assert abs(w['depth'] - (high - low)) < .001
    assert not w['outside'] and w['type'] == 'window'
    assert wall.intersection(box(left + .01, low + .005, right - .01, high - .005)).area < .0001, '内窗被实体墙遮挡'
    # The original AAC fire wall sits behind the existing window, rather than
    # being another glass layer or being removed to open up the room.
    for i in range(round((right - left) / .15)):
        x = left + (i + .5) * (right - left) / round((right - left) / .15)
        assert wall.buffer(.004).covers(LineString([(x, 22.65), (x, 22.83)])), '3h防火墙被误删'
        window_samples += 1

face_samples = 0
for floor, pdf in zip(floors[:2], sorted((ROOT / 'blueprints').glob('*.pdf'))):
    page = fitz.open(pdf)[0]
    drawings = page.get_drawings()
    excluded = annotation_paths(drawings, floor['id'])
    assembly = union_all([shape(floor, 'walls'), shape(floor, 'columns'),
        *[LineString([w['a'], w['b']]).buffer(w['depth'] / 2 + .004, cap_style=2) for w in floor['windows']],
        *[LineString([d['a'], d['b']]).buffer(d.get('depth', .18) / 2 + .03, cap_style=2) for d in floor['doors']]])
    area = box(34.3, 23.2, 49.1, 30.1)
    for index, drawing in enumerate(drawings):
        if index in excluded or drawing['layer'] != 'WALL':
            continue
        for kind, *control in drawing['items']:
            if kind != 'l':
                continue
            edge = LineString(list(map(metres, control))).intersection(area)
            if edge.is_empty or edge.length < .15:
                continue
            assert edge.difference(assembly.buffer(.012)).length < .016, (floor['id'], index, '门厅原墙线缺失')
            face_samples += 1
    void = Polygon(floor['atrium']).buffer(-.01)
    slab = shape(floor, 'structureSlab')
    assert (slab.intersection(void).area < .001 if floor['id'] == 2 else void.difference(slab).area < .001)
assert face_samples > 20
print(f'门厅原CAD复核通过：3跨四线内窗、{window_samples}处独立防火墙、{face_samples}段一二层原墙线及挑空。')
