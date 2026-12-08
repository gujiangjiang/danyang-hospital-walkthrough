ORIGIN = (681.72, 544.88)  # ① / P grid intersection, common to all sheets

METRES_PER_POINT = 65.100 / (2527.08 - ORIGIN[0])  # dimension ①–⑮

def metres(point):
    return tuple((v - o) * METRES_PER_POINT for v, o in zip(point, ORIGIN))

def inside_sheet(rect):
    return (616 <= rect.x0 and rect.x1 <= 2561 and 491 <= rect.y0 and rect.y1 <= 1796
            and not (rect.x1 > 2285 and rect.y1 > 1135))
