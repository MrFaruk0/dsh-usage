"""Build an optimized animated GIF from PNG frames using Pillow."""
import argparse
import json
from pathlib import Path
from PIL import Image


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--frames', required=True, help='Directory containing PNG frames')
    parser.add_argument('--manifest', default=None, help='Optional JSON manifest with file and durationMs')
    parser.add_argument('--out', required=True, help='Output GIF path')
    parser.add_argument('--duration', type=int, default=1400, help='Default duration per frame in ms')
    args = parser.parse_args()

    frames_dir = Path(args.frames)
    if args.manifest:
        entries = json.loads(Path(args.manifest).read_text(encoding='utf-8'))
        paths = [frames_dir / e['file'] for e in entries]
        durations = [int(e.get('durationMs', args.duration)) for e in entries]
    else:
        paths = sorted(frames_dir.glob('*.png'))
        durations = [args.duration] * len(paths)

    if not paths:
        raise SystemExit(f'No PNG frames found in {frames_dir}')

    images = []
    for p in paths:
        img = Image.open(p).convert('RGB')
        quantized = img.quantize(colors=128, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
        images.append(quantized)

    out_path = Path(args.out)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    images[0].save(
        out_path,
        save_all=True,
        append_images=images[1:],
        duration=durations,
        loop=0,
        optimize=True,
        disposal=2,
    )
    print(f'[build-gif] wrote {out_path} ({len(images)} frames, {out_path.stat().st_size} bytes)')


if __name__ == '__main__':
    main()
