import type { ReactNode } from "react";
import type { KidsScene, KidsSpeaker } from "@/lib/kids";

/**
 * Pictures for the children's storybooks: places and things only. The
 * Prophet ﷺ and his Companions are never drawn. Decorative (the text tells
 * the story), so hidden from screen readers.
 *
 * Paintings and faces come from the «أروقة» booklet, with its owner's
 * permission (public/kids/); the scenes it has no painting for are drawn here.
 */

const Palm = ({ x, y, s = 1 }: { x: number; y: number; s?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path d="M-4 0 C-6 -30 0 -52 6 -72 L12 -70 C6 -50 3 -28 5 0 Z" fill="#a9743f" />
    <path d="M-3 -14 l8 2 M-2 -28 l8 2 M0 -42 l8 2 M3 -56 l8 2" stroke="#7d5229" strokeWidth="1.5" />
    <g fill="#2f6b4a">
      <path d="M9 -72 C-10 -92 -32 -88 -40 -70 C-26 -76 -8 -76 9 -70 Z" />
      <path d="M9 -72 C28 -92 50 -88 58 -70 C44 -76 26 -76 9 -70 Z" />
      <path d="M9 -72 C-8 -74 -26 -60 -28 -42 C-16 -54 -4 -64 9 -70 Z" fill="#3f8560" />
      <path d="M9 -72 C26 -74 44 -60 46 -42 C34 -54 22 -64 9 -70 Z" fill="#3f8560" />
      <path d="M9 -72 C-4 -94 0 -108 8 -114 C16 -106 20 -92 9 -72 Z" />
    </g>
    <circle cx="5" cy="-67" r="3.5" fill="#8a4b22" />
    <circle cx="13" cy="-67" r="3.5" fill="#8a4b22" />
  </g>
);

const Dunes = ({ a = "#ecc98d", b = "#dfb271" }: { a?: string; b?: string }) => (
  <>
    <path d="M0 150 Q60 118 120 142 T240 134 V240 H0 Z" fill={a} />
    <path d="M0 186 Q70 160 140 182 T240 176 V240 H0 Z" fill={b} />
  </>
);

const Sun = () => <circle cx="178" cy="62" r="20" fill="#f6cf6b" />;

const Mosque = ({ x = 0, y = 0 }: { x?: number; y?: number }) => (
  <g transform={`translate(${x} ${y})`}>
    <rect x="62" y="116" width="116" height="62" fill="#f8efdd" stroke="#c49a58" strokeWidth="2" />
    <path d="M92 116 Q92 84 120 76 Q148 84 148 116 Z" fill="#f8efdd" stroke="#c49a58" strokeWidth="2" />
    <path d="M120 76 v-10" stroke="#c8a24b" strokeWidth="3" />
    <path d="M108 178 v-28 q0 -12 12 -20 q12 8 12 20 v28 Z" fill="#1f5c3d" />
    <path d="M74 158 v-14 q0 -7 8 -12 q8 5 8 12 v14 Z M150 158 v-14 q0 -7 8 -12 q8 5 8 12 v14 Z" fill="#c8a24b" opacity=".65" />
  </g>
);

const PAINTED = new Set<KidsScene>(["tent", "palms", "garden", "camel", "night", "town", "wind", "lantern"]);

const SCENES: Partial<Record<KidsScene, ReactNode>> = {
  mosque: (
    <>
      <Sun />
      <Dunes />
      <Palm x={42} y={182} s={0.85} />
      <Mosque />
      <Palm x={196} y={186} s={0.75} />
    </>
  ),
  well: (
    <>
      <Sun />
      <Dunes />
      <Palm x={48} y={174} s={0.95} />
      <path d="M92 116 v66 M164 116 v66 M84 116 h88" stroke="#7d5229" strokeWidth="6" strokeLinecap="round" />
      <path d="M128 118 v28" stroke="#5e4022" strokeWidth="2" />
      <path d="M118 146 h20 l-3 16 h-14 Z" fill="#b5653a" />
      <path d="M86 172 h84 v30 q-42 14 -84 0 Z" fill="#cda672" stroke="#a9743f" strokeWidth="2" />
      <ellipse cx="128" cy="172" rx="42" ry="10" fill="#4f93a6" stroke="#a9743f" strokeWidth="3" />
      <path d="M100 188 h16 M124 194 h18 M146 186 h14" stroke="#a9743f" strokeWidth="2" />
    </>
  ),
  mountain: (
    <>
      <Sun />
      <path d="M0 164 L44 96 L74 126 L116 62 L156 118 L186 88 L240 160 V240 H0 Z" fill="#b8765a" />
      <path d="M116 62 L156 118 L132 112 L122 134 L104 108 Z M44 96 L74 126 L52 122 Z" fill="#9c5f46" />
      <path d="M0 186 Q70 160 140 182 T240 176 V240 H0 Z" fill="#dfb271" />
      <Palm x={196} y={198} s={0.6} />
    </>
  ),
  trench: (
    <>
      <Sun />
      <path d="M0 150 L50 98 L92 140 L150 92 L240 150 V240 H0 Z" fill="#b8765a" />
      <path d="M0 164 Q120 148 240 164 V240 H0 Z" fill="#dfb271" />
      <path d="M0 196 L120 176 L240 194 V218 L120 196 L0 220 Z" fill="#7a4e2c" />
      <g stroke="#7d5229" strokeWidth="5" strokeLinecap="round">
        <path d="M70 182 L88 136" />
        <path d="M168 184 L152 138" />
      </g>
      <path d="M78 134 l20 6 l-6 -16 Z M162 136 l-20 6 l5 -16 Z" fill="#6c6f73" />
      <ellipse cx="120" cy="172" rx="16" ry="9" fill="#c69a63" />
    </>
  ),
  "open-ground": (
    <>
      <Sun />
      <path d="M0 146 Q120 130 240 146 V240 H0 Z" fill="#ecc98d" />
      <g fill="#1f5c3d" stroke="#c8a24b" strokeWidth="2">
        <path d="M52 176 l34 -6 l10 20 l-36 7 Z" />
        <path d="M102 168 l34 -2 l6 20 l-36 3 Z" opacity=".85" />
        <path d="M152 166 l34 3 l2 20 l-35 -3 Z" opacity=".7" />
      </g>
      <Palm x={208} y={160} s={0.7} />
      <Palm x={30} y={158} s={0.7} />
    </>
  ),
};

/** A scene in the booklet's round, gold-ringed frame. */
export function Scene({ name, className = "" }: { name: KidsScene; className?: string }) {
  if (PAINTED.has(name)) {
    // eslint-disable-next-line @next/next/no-img-element -- small fixed files, no optimizer on this site
    return <img src={`/kids/${name}.webp`} alt="" width={400} height={400} loading="lazy" className={className} />;
  }
  const id = `kids-clip-${name}`;
  return (
    <svg viewBox="-8 -8 256 256" className={className} aria-hidden="true" focusable="false">
      <defs>
        <clipPath id={id}>
          <circle cx="120" cy="120" r="112" />
        </clipPath>
      </defs>
      <circle cx="120" cy="120" r="120" fill="#fff" stroke="#c49a58" strokeWidth="2" />
      <g clipPath={`url(#${id})`}>
        <rect width="240" height="240" fill="#fbebcb" />
        {SCENES[name]}
      </g>
    </svg>
  );
}

/** The small palm beside a page title. */
export const TitlePalm = () => (
  <svg viewBox="-46 -118 110 124" className="h-12 w-10 shrink-0" aria-hidden="true" focusable="false">
    <Palm x={0} y={0} />
  </svg>
);

/** The storyteller's or a child's face (all fictional characters). */
export function Avatar({ who, className = "h-12 w-12" }: { who: KidsSpeaker; className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={`/kids/face-${who}.webp`} alt="" width={160} height={160} loading="lazy" className={`shrink-0 rounded-full ${className}`} />;
}
