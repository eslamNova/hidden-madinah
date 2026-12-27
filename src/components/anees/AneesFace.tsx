import type { Mood } from "@/lib/guide/prompt";

/**
 * أنيس: the brand mark, alive. A pointed arch that is also a speech bubble;
 * inside it the letter ن of «أنيس», whose bowl is a smile and whose dot is a
 * gold diamond. The mood bends the smile and moves the dot; `talking` opens
 * the mouth while an answer streams in. Pure SVG. Animations are CSS
 * (globals.css, "anees-*") and stop under prefers-reduced-motion.
 */

type Props = {
  mood?: Mood;
  talking?: boolean;
  /** The dot shines: thinking, or dragged over something. */
  lit?: boolean;
  /** "badge": on the green disc (floating button, cards). "mark": the arch alone, for dark green headers. */
  variant?: "badge" | "mark";
  className?: string;
};

const GREEN = "#143d28";
const GOLD = "#c8a24b";
const CREAM = "#faf6ef";

/** The bowl of the ن. The neutral one is the logo's own. */
const BOWL: Record<Mood, string> = {
  neutral: "M46 120 a46.5 46.5 0 0 0 93 0",
  happy: "M42 114 a50.5 53 0 0 0 101 0",
  explain: "M46 120 a46.5 46.5 0 0 0 93 0",
  wow: "M52 124 a40.5 46 0 0 0 81 0",
  sad: "M50 140 q42.5 24 85 0",
  shy: "M56 126 a36.5 32 0 0 0 73 0",
  careful: "M50 134 q42.5 40 85 0",
};

/** Where the dot sits: dx, dy, and its size against the logo's. */
const DOT: Record<Mood, [number, number, number]> = {
  neutral: [0, 0, 1],
  happy: [0, -6, 1.1],
  explain: [0, -4, 1.05],
  wow: [0, -16, 1.3],
  sad: [0, 6, 0.9],
  shy: [9, 2, 0.9],
  careful: [-7, 0, 1],
};

export function AneesFace({ mood = "neutral", talking = false, lit = false, variant = "badge", className }: Props) {
  const [dx, dy, size] = DOT[mood];
  const mark = (
    <>
      <path d="M0 234 V125 C0 62 44 31 92.5 0 C141 31 185 62 185 125 V204 H45 Z" fill={CREAM} />
      {talking ? (
        <path className="anees-talk" d="M46 122 h93 a46.5 46.5 0 0 1 -93 0 z" fill={GREEN} stroke={GREEN} strokeWidth="14" strokeLinejoin="round" />
      ) : (
        <path d={BOWL[mood]} fill="none" stroke={GREEN} strokeWidth="18" strokeLinecap="round" style={{ transition: "d 300ms ease" }} />
      )}
      <g style={{ transform: `translate(${dx}px, ${talking ? dy - 14 : dy}px)`, transition: "transform 300ms ease" }}>
        <path
          className={lit ? "anees-shine" : undefined}
          d="M92.5 90 L109 107 L92.5 124 L76 107 Z"
          fill={GOLD}
          style={{ transformBox: "fill-box", transformOrigin: "center", scale: String(size) }}
        />
      </g>
    </>
  );
  if (variant === "mark") {
    return (
      <svg viewBox="-4 -4 193 242" width="48" height="56" className={className} aria-hidden="true" focusable="false">
        {mark}
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 400 400" width="68" height="68" className={className} aria-hidden="true" focusable="false">
      <circle cx="200" cy="200" r="194" fill={GREEN} stroke={GOLD} strokeWidth="8" />
      <g transform="translate(107.5 78)">{mark}</g>
    </svg>
  );
}
