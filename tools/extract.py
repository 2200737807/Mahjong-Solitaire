from PIL import Image
import numpy as np
from scipy import ndimage

SRC = '/Users/yefeng/.workbuddy/clipboard-images/clipboard-2026-12-19T15-27-36-429Z-b849020a.png'
img = Image.open(SRC).convert('RGB')
a = np.array(img).astype(int)
BG = np.array([187, 201, 184])

# 第一张排面图：牌起点 x=16/66/...，行 y=49/130/212/308
cols = [16, 66, 116, 167, 217, 267, 318, 368, 418]
plan = []
def add(prefix, y, n, xs):
    for k in range(n):
        plan.append((prefix + str(k+1), xs[k], y))
add('t', 49, 9, cols)   # 筒
add('s', 130, 9, cols)  # 条
add('w', 212, 9, cols)  # 万
for name, x in zip(['E','S','W','N'], cols[:4]):
    plan.append((name, x, 308))
for name, x in zip(['C','F','B'], [267, 316, 367]):
    plan.append((name, x, 308))

# 保留每张牌自带的立体边框：牌实际占 x+[-1,+43]、y+[-1,+53]（约 44x54）
X0, Y0, W, H = -1, -1, 44, 54

for name, x, y in plan:
    L, T = x + X0, y + Y0
    crop = a[T:T+H, L:L+W].copy()
    hh, ww = crop.shape[:2]
    # 背景浅绿 -> 透明（只处理贴边连通区域，保留牌内被包围的绿色图案）
    dist = np.sqrt(((crop - BG)**2).sum(axis=2))
    bgmask = dist < 40
    lab, n = ndimage.label(bgmask)
    border = set(np.unique(np.concatenate([lab[0,:], lab[-1,:], lab[:,0], lab[:,-1]])))
    alpha = np.ones((hh, ww), dtype=np.uint8) * 255
    for bid in border:
        if bid == 0:
            continue
        alpha[lab == bid] = 0
    rgba = np.dstack([crop.astype(np.uint8), alpha])
    im = Image.fromarray(rgba, 'RGBA')
    # 裁掉四周全透明边，让牌紧贴边界
    bbox = im.getbbox()
    if bbox:
        im = im.crop(bbox)
    # 统一放大到 2x 便于高分屏
    im = im.resize((im.width*2, im.height*2), Image.LANCZOS)
    im.save('tiles/%s.png' % name)

print('extracted', len(plan), 'tiles (with built-in border, transparent outside)')
