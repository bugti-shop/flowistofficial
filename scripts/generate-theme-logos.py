"""Deterministic color-only logo assets; run with the original supplied PNG path.

Native icons must be bundled, not downloaded at runtime. Geometry and all
non-red source pixels stay unchanged. Palette comes from accentThemes.ts.
"""
import sys, re, json, base64
from pathlib import Path
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]

def save_runtime_logo(image, destination):
    # Header artwork never needs the 1024px native master. Keep it lossless,
    # with enough pixels for high-density app headers, and inline at runtime.
    # Unmatte the source white instead of redrawing: keep exact artwork geometry,
    # including transparent inner cutouts and antialiased contour coverage.
    rgb = np.asarray(image.convert('RGB')).astype(float)
    original = np.asarray(Image.open(sys.argv[1]).convert('RGB')).astype(float)
    alpha = np.clip((255 - original.min(axis=2)) / 200, 0, 1)
    unmatte = np.divide(rgb - 255 * (1 - alpha[..., None]), alpha[..., None],
                        out=np.zeros_like(rgb), where=alpha[..., None] > 0)
    rgba = np.dstack((np.clip(unmatte, 0, 255), alpha * 255)).round().astype('uint8')
    compact = Image.fromarray(rgba, 'RGBA')
    compact.thumbnail((192, 192), Image.Resampling.LANCZOS)
    destination.parent.mkdir(parents=True, exist_ok=True)
    compact.save(destination, lossless=True, method=6)

def write_runtime_module(web):
    logos = {path.stem: 'data:image/webp;base64,' + base64.b64encode(path.read_bytes()).decode('ascii')
             for path in sorted((web/'runtime').glob('*.webp'))}
    (web/'runtimeLogos.ts').write_text(
        '// Generated compact lossless logos. Regenerate with scripts/generate-theme-logos.py.\n'
        'export const runtimeLogos: Record<string, string> = ' + json.dumps(logos, separators=(',', ':')) + ';\n')

def recolor(source, color):
    pixels = np.asarray(source.convert('RGB')).copy()
    values = pixels.astype(float)
    red = (values[..., 0] > values[..., 1] + 25) & (values[..., 0] > values[..., 2] + 25)
    # Recover edge coverage against white; retain the source's subtle red shading.
    coverage = np.clip((255 - np.minimum(values[..., 1], values[..., 2])) / 235, 0, 1)
    target = np.array([int(color[i:i+2], 16) for i in (1, 3, 5)], dtype=float)
    luminance = np.clip(values[..., 0] / 235, .75, 1.05)
    tinted = 255 * (1 - coverage[..., None]) + target * luminance[..., None] * coverage[..., None]
    pixels[red] = np.clip(np.rint(tinted[red]), 0, 255).astype('uint8')
    return Image.fromarray(pixels), red

def launcher_artwork(image, canvas_size, occupancy):
    # Crop only source whitespace, then fit identical visible bounds for every accent.
    # Bounds come from the canonical source, not tint brightness (Cream/Black).
    rgb = np.asarray(Image.open(sys.argv[1]).convert('RGB'))
    ys, xs = np.where(rgb.min(axis=2) < 220)
    artwork = image.crop((int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1))
    target = round(canvas_size * occupancy)
    artwork.thumbnail((target, target), Image.Resampling.LANCZOS)
    canvas = Image.new('RGB', (canvas_size, canvas_size), 'white')
    canvas.paste(artwork, ((canvas_size - artwork.width)//2, (canvas_size - artwork.height)//2))
    return canvas

def main(source_path):
    source = Image.open(source_path).convert('RGB')
    themes = re.findall(r"\['([^']+)', '[^']+', '(#[A-Fa-f0-9]{6})', '(#[A-Fa-f0-9]{6})'\]", (ROOT/'src/utils/accentThemes.ts').read_text())
    assert themes and len({theme[0] for theme in themes}) == len(themes)
    # Retired IDs remain bundled for installed launcher aliases during upgrades.
    catalog = dict((theme, (light, dark)) for theme, light, dark in themes)
    aliases = re.search(r'LEGACY_ACCENTS[^=]*=\s*(\{.*?\});', (ROOT/'src/utils/accentThemes.ts').read_text(), re.S)
    legacy = json.loads(aliases.group(1)) if aliases else {}
    themes += [(old, *catalog[new]) for old, new in legacy.items()]
    selected = next((arg.split('=', 1)[1] for arg in sys.argv if arg.startswith('--theme=')), None)
    if selected:
        themes = [theme for theme in themes if theme[0] == selected]
        assert themes, f'Unknown theme: {selected}'
    web = ROOT/'src/assets/theme-logos'; web.mkdir(parents=True, exist_ok=True)
    crown = Image.open(ROOT/'src/assets/paywall-hero-original-logo-crown.webp').convert('RGB')
    runtime_only = '--runtime-only' in sys.argv
    native_only = '--native-only' in sys.argv
    for theme, light, dark in themes:
        for mode, color in [('light', light), ('dark', dark)]:
            image, mask = recolor(source, color)
            assert image.size == source.size
            assert np.array_equal(np.asarray(image)[~mask], np.asarray(source)[~mask])
            if native_only:
                continue
            save_runtime_logo(image, web/'runtime'/f'{theme}-{mode}.webp')
            if runtime_only:
                continue
            image.save(web/f'{theme}-{mode}.webp', lossless=True)
            # Only the logo printed on the crown artwork, never the red throne/gems.
            crop = crown.crop((600, 290, 815, 465))
            colored, _ = recolor(crop, color)
            crown_variant = crown.copy()
            crown_variant.paste(colored, (600, 290))
            crown_variant.thumbnail((800, 800), Image.Resampling.LANCZOS)
            crown_variant.save(web/f'crown-{theme}-{mode}.webp', quality=85, method=6)
        if runtime_only:
            continue
        image, _ = recolor(source, light)
        widget = ROOT/'android/app/src/main/res/drawable-nodpi'/f'flowist_widget_logo_{theme.replace("-", "_")}.webp'
        if not native_only:
            widget.write_bytes((web/'runtime'/f'{theme}-light.webp').read_bytes())
        resource = 'flowist_theme_' + theme.replace('-', '_')
        for density, size, foreground in [('mdpi',48,108),('hdpi',72,162),('xhdpi',96,216),('xxhdpi',144,324),('xxxhdpi',192,432)]:
            folder = ROOT/f'android/app/src/main/res/mipmap-{density}'
            launcher_artwork(image, size, .75).save(folder/f'{resource}.webp',lossless=True)
            # Android mask viewport is 72/108: 50% foreground = 75% visible occupancy.
            canvas = launcher_artwork(image, foreground, .50)
            canvas.save(folder/f'{resource}_foreground.webp',lossless=True)
            if theme == 'crimson':
                launcher_artwork(image, size, .75).save(folder/'flowist_launcher_2028.webp', lossless=True)
                launcher_artwork(image, size, .75).save(folder/'flowist_launcher_round_2028.webp', lossless=True)
                canvas.save(folder/'flowist_launcher_foreground_2028.webp', lossless=True)
        adaptive = ROOT/'android/app/src/main/res/mipmap-anydpi-v26'/f'{resource}.xml'
        adaptive.write_text(f'<?xml version="1.0" encoding="utf-8"?>\n<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android"><background android:drawable="@drawable/ic_launcher_background"/><foreground android:drawable="@mipmap/{resource}_foreground"/></adaptive-icon>\n')
        name = 'AppIcon' if theme == 'crimson' else 'Flowist_' + theme.replace('-','_')
        catalog = ROOT/'ios/App/App/Assets.xcassets'/f'{name}.appiconset'; catalog.mkdir(exist_ok=True)
        launcher_artwork(image, 1024, .75).save(catalog/'theme-icon.png', optimize=True)
        (catalog/'Contents.json').write_text(json.dumps({'images':[{'filename':'theme-icon.png','idiom':'universal','platform':'ios','size':'1024x1024'}],'info':{'author':'xcode','version':1}},indent=2))
    if native_only:
        print(f'Regenerated {len(themes)} native themes (including upgrade aliases) with equal 75% visible launcher occupancy.')
        return
    write_runtime_module(web)
    # Favicon follows the same transparent web artwork; native icons stay opaque.
    Image.open(web/'runtime/crimson-light.webp').resize((64,64),Image.Resampling.LANCZOS).save(ROOT/'public/favicon.png')
    print(f'Verified {len(themes)} light/dark logo pairs: identical dimensions and untouched non-red pixels; native icons bundled.')

if __name__ == '__main__': main(sys.argv[1])