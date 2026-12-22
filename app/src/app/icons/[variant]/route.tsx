import { iconImage } from "@/lib/icon-image";

const VARIANTS = { "192": [192, 0.2], "512": [512, 0.2], maskable: [512, 0.28] } as const;

export function generateStaticParams() {
  return Object.keys(VARIANTS).map((variant) => ({ variant }));
}

export async function GET(_: Request, { params }: { params: Promise<{ variant: string }> }) {
  const { variant } = await params;
  const [size, pad] = VARIANTS[variant as keyof typeof VARIANTS] ?? VARIANTS["512"];
  return iconImage(size, pad);
}
