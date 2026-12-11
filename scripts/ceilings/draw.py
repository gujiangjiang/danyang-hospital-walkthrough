"""Export the reviewed ceiling plans as standalone, zoomable SVGs."""

import json
import math
from xml.sax.saxutils import escape


from scripts.shared.paths import ROOT
target = ROOT / 'docs/building/ceilings/ceiling-layout'
target.mkdir(parents=True, exist_ok=True)
plans = json.loads((ROOT / 'src/data/generated/ceiling-plans.json').read_text())
floors = json.loads((ROOT / 'src/data/generated/plan-data.json').read_text())['floors']
colors = {'panel': '#ffeaa2', 'task': '#ffeaa2', 'downlight': '#e2ab47', 'chandelier': '#d3a24f',
          'wash-front': '#d6ab60', 'wash-rear': '#d6ab60',
          'supply': '#83c1be', 'return': '#aebcc6', 'fresh': '#abd29e', 'exhaust': '#c6b1c5', 'hepa': '#96c6d2'}
names = {'panel': '灯板', 'downlight': '筒灯', 'chandelier': '水晶吊灯', 'supply': '送风',
         'wash-front': '玻璃正面洗墙灯', 'wash-rear': '玻璃背面洗墙灯',
         'return': '回风', 'fresh': '新风', 'exhaust': '排风', 'hepa': '洁净送风', 'task': '可调术野照明'}


def path(polygons):
    return ' '.join('M' + 'L'.join(f'{x:.5f},{z:.5f}' for x, z in ring) + 'Z' for polygon in polygons for ring in polygon)


for floor, plan in zip(floors, plans):
    parts = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1500 1120" role="img">',
             f'<title>{floor["id"]}F 吊顶、灯具与风口布置</title>',
             '<rect width="1500" height="1120" fill="#f8faf8"/>',
             '<g font-family="PingFang SC,Microsoft YaHei,sans-serif" fill="#264b43">',
             f'<text x="48" y="44" font-size="26" font-weight="600">{floor["id"]}F · 房间与空间吊顶方案</text>',
             '<text x="48" y="75" font-size="16">单位：米　｜　300 / 600 mm 整格排布　｜　鼠标停留可查看空间及部件名称</text>',
             '<text x="48" y="1086" font-size="15">预览装修方案；墙柱、门窗与挑空范围沿用原建筑数据。洁净区采用专用无缝吊顶。</text>',
             '<text x="1385" y="44" font-size="18">北 ↑</text>', '</g>', '<defs>']
    for i, zone in enumerate(plan['zones']):
        if 'grid' not in zone:
            continue
        u, v, m = zone['grid']
        angle = math.degrees(zone.get('angle', 0))
        parts.append(f'<pattern id="grid-{i}" x="{u}" y="{v}" width="{m}" height="{m}" '
                     f'patternUnits="userSpaceOnUse" patternTransform="rotate({angle})">'
                     f'<rect width="{m}" height="{m}" fill="#f7f7f1" stroke="#d6ddd7" stroke-width=".009"/></pattern>')
    parts += ['</defs>', '<g transform="translate(78,135) scale(19.5)">']
    for i, zone in enumerate(plan['zones']):
        title = escape(zone['name'])
        fill = f'url(#grid-{i})' if 'grid' in zone else '#e8ede9'
        parts.append(f'<g><title>{title} · {len(zone["fixtures"])} 个部件</title>'
                     f'<path d="{path(zone["polygons"])}" fill="{fill}" fill-rule="evenodd" stroke="#bdc9c1" stroke-width=".025"/>')
        angle = math.degrees(zone.get('angle', 0))
        parts.append(f'<g transform="rotate({angle})">')
        for kind, x, z, w, d in zone['fixtures']:
            parts.append(f'<g><title>{title} · {names[kind]} · {w:g} × {d:g} m</title>')
            if kind == 'chandelier':
                for r in [1.03, .79, .54, .29]:
                    parts.append(f'<circle cx="{x}" cy="{z}" r="{r}" fill="#ffe8b9" fill-opacity=".24" stroke="#b78a34" stroke-width=".035"/>')
            elif kind == 'downlight' or kind.startswith('wash-'):
                parts.append(f'<circle cx="{x}" cy="{z}" r="{w / 2}" fill="{colors[kind]}"/>')
            else:
                parts.append(f'<rect x="{x - w / 2}" y="{z - d / 2}" width="{w}" height="{d}" '
                             f'fill="{colors[kind]}" stroke="#60796f" stroke-width=".012"/>')
            parts.append('</g>')
        if zone.get('reveal'):
            parts.append('</g>')
            for edge in zone['reveal']:
                points = ' '.join(f'{x},{z}' for x, z in edge)
                parts.append(f'<polyline points="{points}" fill="none" stroke="#607b68" stroke-width=".025"/>')
            parts.append('</g>')
        else:
            parts.append('</g></g>')
    for key in ['walls', 'columns', 'glassPartitions']:
        fill = '#697d72' if key != 'glassPartitions' else '#94b8c1'
        parts.append(f'<path d="{path(floor[key])}" fill="{fill}" fill-rule="evenodd"/>')
    for door in floor['doors']:
        parts.append(f'<path d="M{door["a"][0]},{door["a"][1]}L{door["b"][0]},{door["b"][1]}" stroke="#926b49" stroke-width=".04"/>')
    parts.append('</g><g font-family="PingFang SC,Microsoft YaHei,sans-serif" font-size="16" fill="#36564a">')
    for i, kind in enumerate(['panel', 'downlight', 'chandelier', 'supply', 'return', 'fresh', 'exhaust', 'hepa']):
        x = 56 + i * 172
        parts.append(f'<rect x="{x}" y="1028" width="24" height="17" rx="2" fill="{colors[kind]}" stroke="#60796f"/>'
                     f'<text x="{x + 34}" y="1043">{names[kind]}</text>')
    parts.append('</g></svg>')
    output = target / f'plan-{floor["id"]}.svg'
    output.write_text('\n'.join(parts) + '\n')
    print(output.relative_to(ROOT))
