"""Run the detection pipeline on photos and show what it found.

    uv run python evals/run_one.py                      # every photo in evals/photos/
    uv run python evals/run_one.py path/to/photo.jpg    # one or more photos
    uv run python evals/run_one.py --model claude-opus-5-5 --effort medium

Prints each product with its count and confidence, and saves a copy of each
photo with the outlines drawn on it to evals/output/.
"""

import argparse
import colorsys
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.images import open_image, resized
from app.pipeline import count_photo
from app.schemas import PhotoResult

HERE = Path(__file__).resolve().parent
PHOTO_TYPES = {".jpg", ".jpeg", ".png", ".heic", ".heif", ".webp"}


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("photos", nargs="*", type=Path)
    parser.add_argument("--model", help="Claude model (default: COUNT_MODEL)")
    parser.add_argument("--effort", help="low, medium, high")
    args = parser.parse_args()

    photos = args.photos or sorted(p for p in (HERE / "photos").iterdir() if p.suffix.lower() in PHOTO_TYPES)
    if not photos:
        sys.exit("No photos found. Put some in backend/evals/photos/ or pass paths.")

    out_dir = HERE / "output"
    out_dir.mkdir(exist_ok=True)
    total_cost = 0.0
    for path in photos:
        image = open_image(path)
        result = count_photo(image, model=args.model, effort=args.effort)
        total_cost += result.claude.cost_usd
        print_result(path.name, result)
        saved = draw(image, result, out_dir / f"{path.stem}_outlines.jpg")
        print(f"  outlines saved: {saved}\n")
    print(f"Total Claude cost: ${total_cost:.4f} for {len(photos)} photo(s)")


def print_result(name: str, r: PhotoResult) -> None:
    print(f"\n=== {name}  ({r.width}x{r.height}, {r.seconds}s)")
    print(f"  Claude: {r.claude.model}, {r.claude.input_tokens} in / {r.claude.output_tokens} out, ${r.claude.cost_usd:.4f}")
    if not r.products:
        print("  No products found.")
        return
    width = max(len(p.name) for p in r.products)
    print(f"  {'':2}{'product':<{width}}  {'count':>5}  {'unit':<6}  {'items':>5}  {'conf':>5}  note")
    for p in r.products:
        mark = "!" if p.flagged else " "
        print(
            f"  {mark} {p.name:<{width}}  {p.count:>5}  {p.pack_type:<6}  {p.items:>5}  "
            f"{p.confidence:>5.2f}  {p.flag_reason or ''}"
        )


def draw(image: Image.Image, r: PhotoResult, out_path: Path) -> Path:
    canvas, scale_up = resized(image, 2000)
    shrink = 1 / scale_up
    overlay = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
    draw_ = ImageDraw.Draw(overlay)
    font = ImageFont.load_default(size=max(16, canvas.width // 70))

    for i, p in enumerate(r.products):
        rgb = tuple(int(c * 255) for c in colorsys.hsv_to_rgb((i * 0.618) % 1, 0.85, 1.0))
        for det in p.detections:
            for piece in det.polygons:
                pts = [(x * shrink, y * shrink) for x, y in piece]
                draw_.polygon(pts, fill=rgb + (70,), outline=rgb + (255,), width=3)
        if p.detections:
            x, y = p.detections[0].polygons[0][0]
            label = f"{p.name}: {p.count}" + (" (!)" if p.flagged else "")
            draw_.text((x * shrink, max(0, y * shrink - font.size - 4)), label, fill=rgb + (255,), font=font,
                       stroke_width=3, stroke_fill=(0, 0, 0, 255))

    Image.alpha_composite(canvas.convert("RGBA"), overlay).convert("RGB").save(out_path, quality=88)
    return out_path


if __name__ == "__main__":
    main()
