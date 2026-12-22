import { ImageResponse } from "next/og";
import { LOGO_PATHS } from "@/components/brand/logo";

// Ink tile with a white mark, like the black pill buttons: crisp on any home screen.
const BG = "#0a0a0a";
const ACCENT = "#ffffff";

/** The app icon: the white crown-on-bottle on ink. `pad` is the share of the edge left
 *  empty around the mark (maskable icons need a bigger safe zone). */
export function iconImage(size: number, pad = 0.2) {
  const mark = Math.round(size * (1 - pad * 2));
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: BG }}>
        <svg width={mark} height={mark} viewBox="0 0 32 32" fill={ACCENT}>
          {LOGO_PATHS}
        </svg>
      </div>
    ),
    { width: size, height: size },
  );
}
