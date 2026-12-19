from PIL import Image
import numpy as np
from scipy import ndimage

SRC = '/Users/yefeng/.workbuddy/clipboard-images/clipboard-2026-12-19T15-27-36-429Z-b849020a.png'
img = Image.open(SRC).convert('RGB')
a = np.array(img).astype(int)
BG = np.array([187, 201, 184])

cols = [16, 66, 116, 167, 217, 267, 318, 368, 418]
plan = []
def add(prefix, y, n, xs):
    for k in range(n):
        plan.append((prefix + str(k+1), xs[k], y))
add('t', 49, 9, cols)   # 筒 dots
add('s', 130, 9, cols)  # 条 bamboo
add('w', 212, 9, cols)  # 万 symbols
for name,x in zip(['E','S','W','N'], cols[:4]):
    plan.append((name, x, 308))
for name,x in zip(['C','F','B'], [267,316,367]):
    plan.append((name, x, 308))

# 只取牌面内部图案区域：参考图每张牌约 38x51，米色立体边框约 4px，裁掉边框
INSET = 5
W, H = 38 - 2*INSET, 51 - 2*INSET   # 28x41 纯牌面图案
out_sizes=[]
for name, x, y in plan:
    L, T = x + INSET, y + INSET
    crop = a[T:T+H, L:L+W].copy()
    hh, ww = crop.shape[:2]
    dist = np.sqrt(((crop - BG)**2).sum(axis=2))
    bgmask = dist < 34            # 接近背景浅绿
    lab, n = ndimage.label(bgmask)
    # 只把接触裁切块边界的连通块设为透明（保留牌内被包围的绿色图案）
    border = set(np.unique(np.concatenate([
        lab[0,:], lab[-1,:], lab[:,0], lab[:,-1]
    ])))
    alpha = np.ones((hh, ww), dtype=np.uint8) * 255
    for bid in border:
        if bid == 0: continue
        alpha[lab == bid] = 0
    rgba = np.dstack([crop.astype(np.uint8), alpha])
    im = Image.fromarray(rgba, 'RGBA')
    # 放大 2x 便于高分屏显示
    im = im.resize((ww*2, hh*2), Image.LANCZOS)
    im.save('tiles/%s.png' % name)
    out_sizes.append((name, int((alpha==0).sum())))

print('extracted', len(out_sizes), 'tiles')
print('sample transparency px:', out_sizes[:3])
