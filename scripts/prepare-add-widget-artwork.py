"""Extract selected illustrations for offline, theme-aware native widgets.

Usage: python3 scripts/prepare-add-widget-artwork.py NOTE TASK HABIT
Source images are references only; titles, plus buttons and backgrounds are native.
"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import binary_fill_holes, label

destination = Path('android/app/src/main/res/drawable-nodpi')
destination.mkdir(parents=True, exist_ok=True)
regions = [('notes', (400, 490, 925, 900)),
           ('tasks', (485, 455, 900, 885)),
           ('habits', (530, 485, 870, 845))]
for source, (kind, box) in zip(sys.argv[1:], regions):
    image = Image.open(source).convert('RGB').crop(box)
    pixels = np.asarray(image).astype(float)
    r, g, b = pixels[:, :, 0], pixels[:, :, 1], pixels[:, :, 2]
    background = (r > g * 1.3) & (r > b * 1.18) & ((r - g) > 45) & (b > g * .8)
    foreground = binary_fill_holes(~background)
    components, count = label(foreground)
    sizes = np.bincount(components.ravel()); sizes[0] = 0
    foreground = np.isin(components, np.flatnonzero(sizes > max(100, sizes.max() * .015)))
    rgba = np.dstack((pixels.astype('uint8'), foreground.astype('uint8') * 255))
    art = Image.fromarray(rgba, 'RGBA')
    bounds = art.getbbox()
    if bounds is None:
        raise ValueError(f'No artwork in {source}')
    art = art.crop(bounds)
    art.thumbnail((512, 512), Image.Resampling.LANCZOS)
    canvas = Image.new('RGBA', (512, 512))
    canvas.alpha_composite(art, ((512 - art.width) // 2, (512 - art.height) // 2))
    canvas.save(destination / f'widget_add_{kind}_art.png', optimize=True)