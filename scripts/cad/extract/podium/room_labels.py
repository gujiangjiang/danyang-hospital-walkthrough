import fitz
from scripts.cad.extract.podium.calibration import inside_sheet, metres

def room_text(page):
    labels = []
    for block in page.get_text('dict')['blocks']:
        for line in block.get('lines', []):
            for sp in line['spans']:
                x, z, X, Z = sp['bbox']
                text = sp['text'].strip()
                if 7 < sp['size'] < 22 and text and inside_sheet(fitz.Rect(x, z, X, Z)):
                    labels.append((text, metres(((x + X) / 2, (z + Z) / 2))))
    return labels
