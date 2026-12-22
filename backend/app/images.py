"""Open photos (JPEG/PNG/HEIC), fix EXIF rotation, and make resized copies."""

import base64
import io
from pathlib import Path

from PIL import Image, ImageOps, UnidentifiedImageError

try:
    import pillow_heif

    pillow_heif.register_heif_opener()
    HEIC_SUPPORTED = True
except ImportError:  # e.g. Windows Smart App Control blocks its DLL; Modal (Linux) is fine
    HEIC_SUPPORTED = False


def open_image(source: str | Path | bytes) -> Image.Image:
    """Open a photo upright and in RGB, whatever format or orientation it arrived in."""
    try:
        raw = Image.open(io.BytesIO(source) if isinstance(source, bytes) else source)
    except UnidentifiedImageError as err:
        if not HEIC_SUPPORTED:
            raise ValueError(
                "Can't open this image. If it's HEIC, HEIC support isn't available on this machine: "
                "export it as JPEG, or run on Modal."
            ) from err
        raise
    upright = ImageOps.exif_transpose(raw)
    return upright.convert("RGB")


def resized(image: Image.Image, long_edge: int) -> tuple[Image.Image, float]:
    """Shrink so the long edge is at most `long_edge`. Returns the copy and the factor to scale
    coordinates on the copy back up to the original (1.0 when no resize was needed)."""
    longest = max(image.size)
    if longest <= long_edge:
        return image, 1.0
    ratio = long_edge / longest
    small = image.resize((round(image.width * ratio), round(image.height * ratio)), Image.Resampling.LANCZOS)
    return small, longest / long_edge


def jpeg_b64(image: Image.Image, quality: int = 90) -> str:
    buf = io.BytesIO()
    image.save(buf, format="JPEG", quality=quality)
    return base64.b64encode(buf.getvalue()).decode("ascii")
