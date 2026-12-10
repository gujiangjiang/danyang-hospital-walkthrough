"""Check repeated circulation interiors against the reviewed 3F CAD data."""
import json
from copy import deepcopy

from shapely.geometry import LineString, box

from scripts.cad.extract.transport import extract_templates, shape
from scripts.cad.extract.tower.circulation import align_stair_end_walls, shaft
from scripts.shared.paths import ROOT

read = lambda path: json.loads((ROOT / path).read_text())
data = read('src/data/generated/transport-templates.json')
plan = read('src/data/generated/plan-data.json')['floors'][2]
ward = read('src/data/generated/ward-structure.json')
stairs = read('src/data/config/stairs.json')
assert data == extract_templates(), '交通区模板没有同步CAD提取数据'
assert ward == align_stair_end_walls(deepcopy(ward), stairs), '框架裁切不能重复生成'
patient = next(area for area in data['areas'] if area['id'] == 'inpatient')
assert len(patient['doors']) == 4
assert sorted(round(LineString([d['a'], d['b']]).length, 3) for d in patient['doors']) == [1.498, 1.499, 1.5, 1.5]
assert {d['evidence'][1] for d in patient['doors'] if d['evidence'][0] == '建筑16'} == {'FM1521', 'FMZ1623'}
assert {h['id'] for area in data['areas'] for h in area['hydrants']} == {'F3-H02', 'F3-H05'}
for area in data['areas']:
    region = box(*area['bounds'])
    expected = shape(plan['walls']).intersection(region)
    if area['id'] != 'emergency':
        assert shape(area['walls']).symmetric_difference(expected).area < .001, (area['id'], '原墙线改变')
    assert shape(area['columns']).symmetric_difference(shape(plan['columns']).intersection(region)).area < .001
    for lift in plan['lifts']:
        assert shape(area['surface']).intersection(shaft(lift)[0]).area < .001, (area['id'], lift['id'], '梯厅地面伸入井道')
    for door in area['doors']:
        if door['evidence'][0] == '交通区预览封闭':
            continue
        source = next(d for d in plan['doors'] if d['a'] == door['a'] and d['b'] == door['b'])
        assert all(door.get(key) == source.get(key) for key in ['depth', 'height', 'pair', 'split', 'swing'])
        assert not LineString([door['a'], door['b']]).intersection(shape(area['walls'])).length > .005
for profile in ward['profiles']:
    assert 'endStairWalls' not in profile, '旧的西侧虚构楼梯出口仍在生成'
print('6种交通区模板、住院梯厅南北4门、2处原图消火栓、原门尺寸和框架重复生成检查通过。')
