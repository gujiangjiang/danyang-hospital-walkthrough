#!/usr/bin/env python3
"""Annotate the original 建筑16 duty-corridor column and outer handrail lines."""

import math

import fitz
from PIL import Image, ImageDraw, ImageFont

from scripts.shared.paths import ROOT
from scripts.cad.extract.podium.calibration import ORIGIN, METRES_PER_POINT


def main():
    pdf = next((ROOT / 'docs/cad/source').glob('建筑_16_*.pdf'))
    with fitz.open(pdf) as document:
        page = document[0]
        paths = page.get_drawings()
        assert paths[2246]['layer'] == 'COLUMN'
        assert paths[4368]['layer'] == 'WALL'
        assert all(paths[index]['layer'] == 'A-HANDRAIL' for index in (46230, 46233, 46231, 46234, 46236))
        left, north, right, south = 20.86, 28.98, 21.62, 30.22
        clip = fitz.Rect(left / METRES_PER_POINT + ORIGIN[0], north / METRES_PER_POINT + ORIGIN[1],
                         right / METRES_PER_POINT + ORIGIN[0], south / METRES_PER_POINT + ORIGIN[1])
        pix = page.get_pixmap(matrix=fitz.Matrix(30, 30), clip=clip, alpha=False)
        crop = Image.frombytes('RGB', (pix.width, pix.height), pix.samples)

    image = Image.new('RGB', (1520, 1300), '#f7f9f7')
    image.paste(crop, (36, 130))
    draw = ImageDraw.Draw(image)
    font_path = '/System/Library/Fonts/STHeiti Medium.ttc'
    title = ImageFont.truetype(font_path, 37)
    heading = ImageFont.truetype(font_path, 29)
    body = ImageFont.truetype(font_path, 25)
    small = ImageFont.truetype(font_path, 21)
    draw.text((36, 25), '值班房对面：柱、墙线与扶手轮廓', font=title, fill='#20382e')
    draw.text((36, 82), '建筑16原始PDF同一局部；彩色引线用于标识，没有重画或移动原线。', font=body, fill='#4d5d55')
    scale = 30 / METRES_PER_POINT

    def at(x, z):
        return 36 + (x - left) * scale, 130 + (z - north) * scale

    def arrow(label_y, target, color):
        tx, ty = at(*target)
        start = (755, label_y + 18)
        mid = (718, label_y + 18)
        draw.line([start, mid, (tx, ty)], fill=color, width=4)
        angle = math.atan2(mid[1] - ty, mid[0] - tx)
        draw.polygon([(tx, ty),
                      (tx + 15 * math.cos(angle + .4), ty + 15 * math.sin(angle + .4)),
                      (tx + 15 * math.cos(angle - .4), ty + 15 * math.sin(angle - .4))], fill=color)
        draw.ellipse((tx - 5, ty - 5, tx + 5, ty + 5), fill=color)

    arrow(245, (21.39097, 29.16), '#c44b34')
    draw.text((780, 245), '① 相邻墙线 WALL', font=heading, fill='#c44b34')
    draw.text((780, 290), '路径4368 / 2612', font=body, fill='#24392e')
    draw.text((780, 328), 'x = 21.39097 m', font=body, fill='#24392e')

    arrow(555, (21.41213, 29.61), '#9569ac')
    draw.text((780, 555), '② 灰色结构柱 COLUMN', font=heading, fill='#9569ac')
    draw.text((780, 600), '填充路径2246；黑色轮廓2247', font=body, fill='#24392e')
    draw.text((780, 638), '填充东边 x = 21.41213 m', font=body, fill='#24392e')
    draw.text((780, 685), '与①的线差约21.17 mm。', font=body, fill='#24392e')

    arrow(895, (21.47140, 29.99), '#178183')
    draw.text((780, 860), '③ 更外侧两条线 A-HANDRAIL', font=heading, fill='#178183')
    draw.text((780, 908), '路径46233 / 46230', font=body, fill='#24392e')
    draw.text((780, 948), 'x = 21.42906 / 21.47140 m', font=body, fill='#24392e')
    draw.text((780, 988), '间距约42.34 mm；有转角圆弧和封端。', font=body, fill='#24392e')
    draw.text((780, 1035), '这是扶手的平面轮廓，不能当整高墙面。', font=body, fill='#24392e')

    draw.rounded_rectangle((30, 1210, 1490, 1280), radius=12, fill='#e5eee8')
    draw.text((50, 1231), '21 mm只是柱填充与WALL线的差值，不能据此断言装修完成面凸出21 mm。',
              font=body, fill='#20382e')
    output = ROOT / 'docs' / 'media' / 'images' / 'column-duty-line-types.webp'
    image.save(output, quality=92)
    print(output)


if __name__ == '__main__':
    main()
