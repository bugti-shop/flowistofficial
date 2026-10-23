"""Reduce bundled imagery without removing themes or offline functionality.

Crown previews use an 800px display master; launcher icons retain exact pixels.
Android splash WebP encoding is lossless and keeps every density/dimension.
"""
from pathlib import Path
from io import BytesIO
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]

def main():
    saved = 0
    groups = [
        list((ROOT/'src/assets/theme-logos').glob('crown-*.webp')),
        list((ROOT/'android/app/src/main/res').glob('drawable*/splash.png')),
        list((ROOT/'ios/App/App/Assets.xcassets').glob('*.appiconset/theme-icon.png')),
    ]
    for paths in groups:
        before = sum(p.stat().st_size for p in paths)
        after = 0
        for path in paths:
            image = Image.open(path)
            buffer = BytesIO()
            destination = path
            if path.name == 'splash.png':
                image.save(buffer, format='WEBP', lossless=True, method=6)
                destination = path.with_suffix('.webp')
            elif path.suffix == '.png':
                image.save(buffer, format='PNG', optimize=True)
            else:
                image.thumbnail((800, 800), Image.Resampling.LANCZOS)
                image.save(buffer, format='WEBP', quality=85, method=6)
            data = buffer.getvalue()
            if len(data) < path.stat().st_size:
                destination.write_bytes(data)
                if destination != path:
                    path.unlink()
            else:
                data = path.read_bytes()
            after += len(data)
        saved += before - after
        print(f'{len(paths)} assets: {before:,} -> {after:,} bytes')
    print(f'Total bundled source reduction: {saved:,} bytes')

if __name__ == '__main__':
    main()