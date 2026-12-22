"""Cut bistro-sized scenes (one to four crates) out of wider photos, for the accuracy test.
Source photos and crops live in evals/photos/ (git-ignored)."""

from pathlib import Path

from PIL import Image, ImageOps

PHOTOS = Path(__file__).resolve().parent / "photos"
CROPS: dict[str, tuple[str, tuple[int, int, int, int]]] = {
    "water_one_crate.jpg": ("f318b44e_567c.jpg", (625, 1660, 1340, 2510)),
    "water_two_stack.jpg": ("f318b44e_567c.jpg", (85, 1270, 665, 2560)),
    "mix_top_two.jpg": ("0f1e1145_a3bf.jpg", (750, 365, 1210, 550)),
    "mix_fanta_top.jpg": ("0f1e1145_a3bf.jpg", (1210, 372, 1520, 575)),
    "mix_mezzo_two.jpg": ("0f1e1145_a3bf.jpg", (895, 550, 1195, 945)),
    "mix_front.jpg": ("0f1e1145_a3bf.jpg", (1255, 800, 1600, 1060)),
}

if __name__ == "__main__":
    out = PHOTOS / "set"
    out.mkdir(parents=True, exist_ok=True)
    for name, (source, box) in CROPS.items():
        image = ImageOps.exif_transpose(Image.open(PHOTOS / source)).convert("RGB").crop(box)
        scale = max(1.0, 1400 / max(image.size))
        image = image.resize((round(image.width * scale), round(image.height * scale)), Image.Resampling.LANCZOS)
        image.save(out / name, quality=92)
        print(name, image.size)
