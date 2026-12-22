import { iconImage } from "@/lib/icon-image";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

// iOS rounds the corners itself; keep the mark clear of them.
export default function AppleIcon() {
  return iconImage(180, 0.2);
}
