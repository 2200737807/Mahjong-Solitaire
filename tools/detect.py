from PIL import Image
import numpy as np
from scipy import ndimage

im = Image.open('/Users/yefeng/.workbuddy/clipboard-images/clipboard-2026-12-19T15-27-36-429Z-b849020a.png').convert('RGB')
a = np.array(im).astype(int)
# 牌面米白：R高、G高、B相对低且整体亮
mask = (a[:,:,0] > 228) & (a[:,:,1] > 222) & (a[:,:,2] > 195) & (a[:,:,0]-a[:,:,2] > 12)
lab, n = ndimage.label(mask)
objs = ndimage.find_objects(lab)
boxes = []
for i,sl in enumerate(objs):
    if sl is None: continue
    ys,xs = sl
    area = (lab[sl]==(i+1)).sum()
    w,h = xs.stop-xs.start, ys.stop-ys.start
    if area>200 and w>20 and h>25:
        boxes.append((xs.start,ys.start,xs.stop,ys.stop,area,w,h))
boxes.sort(key=lambda b:(b[1],b[0]))
print('count',len(boxes))
for b in boxes:
    print('x%3d y%3d w%3d h%3d area%5d'%(b[0],b[1],b[5],b[6],b[4]))
