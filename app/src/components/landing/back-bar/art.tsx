/** The products on the back bar, drawn as flat ink-and-paper illustrations: glossy dark glass, clear
 *  glass, brushed aluminium, white card and kraft paper. Each sits on its own canvas (w × h units)
 *  with its base on the bottom edge. Gradients come from <BackBarDefs/>, rendered once per page. */

export type ArtKind = "champagne" | "riesling" | "gin" | "tonic" | "water" | "pils" | "cola" | "milk" | "coffee";

export const ART_SIZE: Record<ArtKind, { w: number; h: number; tag: [number, number] }> = {
  champagne: { w: 80, h: 290, tag: [40, 88] },
  riesling: { w: 64, h: 300, tag: [32, 64] },
  gin: { w: 84, h: 230, tag: [42, 50] },
  tonic: { w: 46, h: 170, tag: [23, 60] },
  water: { w: 62, h: 232, tag: [31, 52] },
  pils: { w: 50, h: 212, tag: [25, 62] },
  cola: { w: 58, h: 112, tag: [29, 10] },
  milk: { w: 70, h: 170, tag: [35, 14] },
  coffee: { w: 90, h: 150, tag: [45, 18] },
};

const SANS = { fontFamily: "var(--font-inter), system-ui, sans-serif" };
const MONO = { fontFamily: "var(--font-geist-mono), ui-monospace, monospace" };

/** A vertical highlight: the bright streak light leaves on glass. */
function Shine({ x, y, h, w = 5, o = 0.4 }: { x: number; y: number; h: number; w?: number; o?: number }) {
  return <rect x={x} y={y} width={w} height={h} rx={w / 2} fill="url(#bb-shine)" opacity={o} />;
}

function Label({ x, y, w, h, fill = "url(#bb-paper)", children }: { x: number; y: number; w: number; h: number; fill?: string; children?: React.ReactNode }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} fill={fill} />
      {children}
      <rect x={x} y={y} width={w} height={h} fill="url(#bb-cyl)" />
    </g>
  );
}

export function Art({ kind }: { kind: ArtKind }) {
  const { w, h } = ART_SIZE[kind];
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="block size-full overflow-visible" aria-hidden>
      {ART[kind]}
    </svg>
  );
}

const ART: Record<ArtKind, React.ReactNode> = {
  champagne: (
    <>
      <path d="M12,290 Q6,290 6,282 L6,142 C6,112 30,100 31,72 L31,40 L49,40 L49,72 C50,100 74,112 74,142 L74,282 Q74,290 68,290 Z" fill="url(#bb-ink)" />
      <path d="M28,90 L28,20 Q28,7 40,7 Q52,7 52,20 L52,90 C46,96 34,96 28,90 Z" fill="url(#bb-foil)" />
      <path d="M28,74 L52,74" stroke="black" strokeOpacity="0.25" strokeWidth="1.2" />
      <path d="M14,182 L66,182 L66,236 Q40,246 14,236 Z" fill="url(#bb-paper)" />
      <path d="M14,182 L66,182 L66,236 Q40,246 14,236 Z" fill="url(#bb-cyl)" />
      <text x="40" y="211" textAnchor="middle" fontSize="15" fontStyle="italic" fill="#141414" style={SANS} letterSpacing="-0.5">
        Brut
      </text>
      <text x="40" y="225" textAnchor="middle" fontSize="5.6" fill="#141414" opacity="0.65" style={MONO} letterSpacing="0.6">
        CHAMPAGNE
      </text>
      <Shine x={13} y={146} h={130} w={6} o={0.45} />
      <Shine x={33} y={22} h={60} w={3} o={0.5} />
    </>
  ),
  riesling: (
    <>
      <path d="M11,300 Q6,300 6,292 L6,152 C6,128 22,114 26,94 L26,30 L24,26 L24,14 L40,14 L40,26 L38,30 L38,94 C42,114 58,128 58,152 L58,292 Q58,300 53,300 Z" fill="url(#bb-ink)" />
      <rect x="23" y="11" width="18" height="52" rx="3" fill="url(#bb-alu)" />
      <rect x="23" y="56" width="18" height="3" fill="black" opacity="0.2" />
      <Label x={6} y={192} w={52} h={58}>
        <text x="32" y="219" textAnchor="middle" fontSize="11.5" fontStyle="italic" fill="#141414" style={SANS} letterSpacing="-0.4">
          Riesling
        </text>
        <text x="32" y="232" textAnchor="middle" fontSize="5.4" fill="#141414" opacity="0.6" style={MONO} letterSpacing="0.6">
          MOSEL 2024
        </text>
      </Label>
      <Shine x={12} y={150} h={140} />
      <Shine x={28} y={66} h={40} w={2.6} o={0.45} />
    </>
  ),
  gin: (
    <>
      <path d="M8,230 Q4,230 4,224 L4,72 Q4,57 18,55 L32,53 L32,30 L52,30 L52,53 L66,55 Q80,57 80,72 L80,224 Q80,230 76,230 Z" fill="url(#bb-clear)" stroke="#aeb3b7" strokeWidth="1.2" />
      <path d="M7,86 L77,86 L77,222 Q77,227 73,227 L11,227 Q7,227 7,222 Z" fill="#dfe6ea" opacity="0.55" />
      <rect x="29" y="6" width="26" height="26" rx="4" fill="url(#bb-kraft)" />
      <rect x="29" y="27" width="26" height="4" fill="#141414" />
      <Label x={14} y={122} w={56} h={62} fill="#141414">
        <text x="42" y="152" textAnchor="middle" fontSize="16" fill="#f5f5f5" style={SANS} letterSpacing="3">
          GIN
        </text>
        <text x="42" y="167" textAnchor="middle" fontSize="5.2" fill="#f5f5f5" opacity="0.7" style={MONO} letterSpacing="0.6">
          LONDON DRY
        </text>
      </Label>
      <Shine x={10} y={74} h={140} w={6} o={0.85} />
      <Shine x={70} y={80} h={120} w={3} o={0.6} />
    </>
  ),
  tonic: (
    <>
      <path d="M8,170 Q4,170 4,164 L4,98 C4,82 15,74 17,58 L17,24 L29,24 L29,58 C31,74 42,82 42,98 L42,164 Q42,170 38,170 Z" fill="url(#bb-ink)" />
      <rect x="15" y="15" width="16" height="10" rx="1.5" fill="url(#bb-alu)" />
      <path d="M15,25 l2,-2 l2,2 l2,-2 l2,2 l2,-2 l2,2 l2,-2 l2,2" fill="none" stroke="black" strokeOpacity="0.25" strokeWidth="0.8" />
      <Label x={4} y={112} w={38} h={36}>
        <text x="23" y="131" textAnchor="middle" fontSize="9.5" fontStyle="italic" fill="#141414" style={SANS}>
          Tonic
        </text>
        <text x="23" y="141" textAnchor="middle" fontSize="4.4" fill="#141414" opacity="0.6" style={MONO} letterSpacing="0.4">
          INDIAN · 0.2 L
        </text>
      </Label>
      <Shine x={9} y={100} h={60} w={4} />
    </>
  ),
  water: (
    <>
      <path d="M10,232 Q4,232 4,224 L4,106 C4,84 20,72 22,50 L22,26 L40,26 L40,50 C42,72 58,84 58,106 L58,224 Q58,232 52,232 Z" fill="url(#bb-clear)" stroke="#aeb3b7" strokeWidth="1.2" />
      <path d="M7,96 C14,92 48,92 55,96 L55,222 Q55,229 50,229 L12,229 Q7,229 7,222 Z" fill="#d7e2e8" opacity="0.6" />
      <rect x="20" y="11" width="22" height="17" rx="2.5" fill="#141414" />
      <Label x={4} y={140} w={54} h={42} fill="#ffffff">
        <text x="31" y="162" textAnchor="middle" fontSize="11" fill="#141414" style={SANS} letterSpacing="-0.3">
          Still
        </text>
        <text x="31" y="173" textAnchor="middle" fontSize="4.8" fill="#141414" opacity="0.6" style={MONO} letterSpacing="0.5">
          MINERAL · 0.75 L
        </text>
      </Label>
      <Shine x={10} y={104} h={110} w={5} o={0.9} />
    </>
  ),
  pils: (
    <>
      <path d="M9,212 Q5,212 5,206 L5,112 C5,90 16,80 19,60 L19,22 L31,22 L31,60 C34,80 45,90 45,112 L45,206 Q45,212 41,212 Z" fill="url(#bb-ink)" />
      <rect x="17" y="13" width="16" height="10" rx="1.5" fill="url(#bb-alu)" />
      <rect x="19" y="66" width="12" height="12" fill="url(#bb-paper)" />
      <Label x={5} y={132} w={40} h={44}>
        <text x="25" y="157" textAnchor="middle" fontSize="11" fontStyle="italic" fill="#141414" style={SANS}>
          Pils
        </text>
        <text x="25" y="168" textAnchor="middle" fontSize="4.4" fill="#141414" opacity="0.6" style={MONO} letterSpacing="0.4">
          0.33 L
        </text>
      </Label>
      <Shine x={10} y={112} h={88} w={4} />
      <Shine x={21} y={26} h={34} w={2.2} o={0.45} />
    </>
  ),
  cola: (
    <>
      <path d="M8,8 L50,8 Q55,10 55,17 L55,98 Q55,106 48,109 L10,109 Q3,106 3,98 L3,17 Q3,10 8,8 Z" fill="url(#bb-alu)" />
      <rect x="9" y="3" width="40" height="7" rx="3" fill="url(#bb-alu)" stroke="black" strokeOpacity="0.15" strokeWidth="0.6" />
      <Label x={3} y={32} w={52} h={54} fill="#141414">
        <text x="29" y="62" textAnchor="middle" fontSize="13" fontStyle="italic" fill="#f5f5f5" style={SANS} letterSpacing="-0.4">
          Cola
        </text>
        <text x="29" y="74" textAnchor="middle" fontSize="4.6" fill="#f5f5f5" opacity="0.7" style={MONO} letterSpacing="0.4">
          ZERO · 0.33 L
        </text>
      </Label>
      <Shine x={9} y={14} h={88} w={5} o={0.7} />
    </>
  ),
  milk: (
    <>
      <rect x="12" y="4" width="46" height="11" rx="1.5" fill="#ececec" />
      <path d="M4,42 L14,14 L56,14 L66,42 Z" fill="url(#bb-carton)" />
      <path d="M35,14 L35,42" stroke="black" strokeOpacity="0.08" />
      <circle cx="50" cy="30" r="5" fill="#141414" />
      <rect x="4" y="42" width="62" height="128" fill="url(#bb-carton)" />
      <text x="11" y="84" fontSize="17" fill="#141414" style={SANS} letterSpacing="-0.8">
        Milk
      </text>
      <text x="12" y="96" fontSize="9" fontStyle="italic" fill="#141414" style={SANS}>
        fresh
      </text>
      <rect x="4" y="136" width="62" height="34" fill="#141414" />
      <text x="11" y="151" fontSize="4.6" fill="#f5f5f5" opacity="0.75" style={MONO} letterSpacing="0.4">
        BEST BEFORE
      </text>
      <text x="11" y="163" fontSize="9" fill="#f5f5f5" style={SANS}>
        04 · 12
      </text>
      <rect x="4" y="42" width="62" height="128" fill="url(#bb-cyl)" opacity="0.6" />
    </>
  ),
  coffee: (
    <>
      <rect x="14" y="6" width="62" height="16" rx="2" fill="#cfc5b1" />
      <path d="M6,150 L6,42 L14,20 L76,20 L84,42 L84,150 Z" fill="url(#bb-kraft)" />
      <path d="M14,20 L18,42 M76,20 L72,42" stroke="black" strokeOpacity="0.12" />
      <circle cx="45" cy="52" r="4.5" fill="#141414" opacity="0.8" />
      <rect x="20" y="70" width="50" height="50" rx="2" fill="#141414" />
      <text x="45" y="96" textAnchor="middle" fontSize="12" fontStyle="italic" fill="#f5f5f5" style={SANS} letterSpacing="-0.3">
        Coffee
      </text>
      <text x="45" y="108" textAnchor="middle" fontSize="4.6" fill="#f5f5f5" opacity="0.7" style={MONO} letterSpacing="0.4">
        ESPRESSO · 1 KG
      </text>
      <path d="M6,150 L6,42 L14,20 L76,20 L84,42 L84,150 Z" fill="url(#bb-cyl)" opacity="0.7" />
    </>
  ),
};

/** Shared gradients for all products. Rendered once, invisibly. */
export function BackBarDefs() {
  return (
    <svg width="0" height="0" className="absolute" aria-hidden focusable="false">
      <defs>
        <linearGradient id="bb-ink" x1="0" x2="1">
          <stop offset="0" stopColor="#2b2b2b" />
          <stop offset="0.3" stopColor="#0d0d0d" />
          <stop offset="0.62" stopColor="#030303" />
          <stop offset="0.86" stopColor="#1a1a1a" />
          <stop offset="1" stopColor="#3a3a3a" />
        </linearGradient>
        <linearGradient id="bb-shine" x1="0" x2="1">
          <stop offset="0" stopColor="white" stopOpacity="0" />
          <stop offset="0.5" stopColor="white" stopOpacity="1" />
          <stop offset="1" stopColor="white" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="bb-clear" x1="0" x2="1">
          <stop offset="0" stopColor="#e2e7ea" stopOpacity="0.95" />
          <stop offset="0.25" stopColor="#ffffff" stopOpacity="0.55" />
          <stop offset="0.75" stopColor="#ffffff" stopOpacity="0.45" />
          <stop offset="1" stopColor="#cfd6da" stopOpacity="0.95" />
        </linearGradient>
        <linearGradient id="bb-alu" x1="0" x2="1">
          <stop offset="0" stopColor="#8f8f8f" />
          <stop offset="0.28" stopColor="#f6f6f6" />
          <stop offset="0.55" stopColor="#c2c2c2" />
          <stop offset="0.85" stopColor="#7a7a7a" />
          <stop offset="1" stopColor="#b5b5b5" />
        </linearGradient>
        <linearGradient id="bb-foil" x1="0" x2="1">
          <stop offset="0" stopColor="#1c1c1c" />
          <stop offset="0.3" stopColor="#5e5e5e" />
          <stop offset="0.5" stopColor="#1a1a1a" />
          <stop offset="1" stopColor="#3b3b3b" />
        </linearGradient>
        <linearGradient id="bb-paper" x1="0" x2="1">
          <stop offset="0" stopColor="#f4f0e6" />
          <stop offset="1" stopColor="#ece6d8" />
        </linearGradient>
        <linearGradient id="bb-kraft" x1="0" x2="1">
          <stop offset="0" stopColor="#ded5c2" />
          <stop offset="0.4" stopColor="#ebe4d5" />
          <stop offset="1" stopColor="#d2c8b3" />
        </linearGradient>
        <linearGradient id="bb-carton" x1="0" x2="1">
          <stop offset="0" stopColor="#f2f2f2" />
          <stop offset="0.5" stopColor="#ffffff" />
          <stop offset="1" stopColor="#e6e6e6" />
        </linearGradient>
        <linearGradient id="bb-cyl" x1="0" x2="1">
          <stop offset="0" stopColor="black" stopOpacity="0.22" />
          <stop offset="0.28" stopColor="black" stopOpacity="0" />
          <stop offset="0.72" stopColor="black" stopOpacity="0" />
          <stop offset="1" stopColor="black" stopOpacity="0.26" />
        </linearGradient>
      </defs>
    </svg>
  );
}
