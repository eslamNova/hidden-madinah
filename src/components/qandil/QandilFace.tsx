import type { Mood } from "@/lib/guide/prompt";

/**
 * قنديل: a small brass lantern with a face and two hands. Pure SVG, so it is
 * crisp at any size and costs nothing to load. The mood picks the eyes,
 * mouth, arms and how strongly the flame glows; `talking` moves the mouth
 * while an answer streams in. Animations are CSS (globals.css, "qandil-*")
 * and stop under prefers-reduced-motion.
 */

type Props = {
  mood?: Mood;
  talking?: boolean;
  /** Brighter flame: while dragged over something, or just dropped. */
  lit?: boolean;
  className?: string;
};

const BRASS = "#b8923a";
const BRASS_DARK = "#7d5f1f";
const INK = "#3b2a10";

// Arm angles in degrees: left arm (+ = up), right arm (− = up).
const ARMS: Record<Mood, [number, number]> = {
  neutral: [0, 0],
  happy: [10, -125],
  explain: [5, -70],
  wow: [125, -125],
  sad: [-18, 18],
  shy: [105, -105],
  careful: [0, -95],
};

const GLOW: Record<Mood, number> = {
  neutral: 0.35,
  happy: 0.45,
  explain: 0.4,
  wow: 0.6,
  sad: 0.18,
  shy: 0.4,
  careful: 0.28,
};

function Eyes({ mood }: { mood: Mood }) {
  switch (mood) {
    case "happy":
      return (
        <g fill="none" stroke={INK} strokeWidth="2.6" strokeLinecap="round">
          <path d="M45 80 q4 -6 8 0" />
          <path d="M67 80 q4 -6 8 0" />
        </g>
      );
    case "shy":
      return (
        <g fill="none" stroke={INK} strokeWidth="2.4" strokeLinecap="round">
          <path d="M45 78 q4 4 8 0" />
          <path d="M67 78 q4 4 8 0" />
        </g>
      );
    case "wow":
      return (
        <g>
          <circle cx="49" cy="78" r="5" fill={INK} />
          <circle cx="71" cy="78" r="5" fill={INK} />
          <circle cx="50.8" cy="76.2" r="1.6" fill="#fff8e1" />
          <circle cx="72.8" cy="76.2" r="1.6" fill="#fff8e1" />
        </g>
      );
    case "sad":
      return (
        <g>
          <circle cx="49" cy="80" r="3.2" fill={INK} />
          <circle cx="71" cy="80" r="3.2" fill={INK} />
          <g stroke={INK} strokeWidth="2" strokeLinecap="round">
            <path d="M43 73 L53 70" />
            <path d="M77 73 L67 70" />
          </g>
        </g>
      );
    case "careful":
      return (
        <g>
          <circle cx="51" cy="79" r="3.4" fill={INK} />
          <circle cx="73" cy="79" r="3.4" fill={INK} />
          <g stroke={INK} strokeWidth="2" strokeLinecap="round">
            <path d="M44 72 L54 72" />
            <path d="M66 71 L76 73" />
          </g>
        </g>
      );
    case "explain":
      return (
        <g>
          <circle cx="49" cy="79" r="3.2" fill={INK} />
          <circle cx="71" cy="79" r="3.2" fill={INK} />
          {/* Reading glasses for explaining. */}
          <g fill="none" stroke={BRASS_DARK} strokeWidth="1.8">
            <circle cx="49" cy="79" r="7.5" />
            <circle cx="71" cy="79" r="7.5" />
            <path d="M56.5 79 q3.5 -3 7 0" />
          </g>
        </g>
      );
    default:
      return (
        <g>
          <circle cx="49" cy="79" r="3.6" fill={INK} />
          <circle cx="71" cy="79" r="3.6" fill={INK} />
        </g>
      );
  }
}

function Mouth({ mood, talking }: { mood: Mood; talking: boolean }) {
  if (talking) {
    return <ellipse className="qandil-talk" cx="60" cy="95" rx="5" ry="4.5" fill={INK} />;
  }
  switch (mood) {
    case "happy":
      return <path d="M50 91 q10 12 20 0 z" fill={INK} />;
    case "wow":
      return <ellipse cx="60" cy="96" rx="4.2" ry="5.4" fill={INK} />;
    case "sad":
      return <path d="M53 98 q7 -6 14 0" fill="none" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />;
    case "shy":
      return <path d="M56 94 q4 3 8 0" fill="none" stroke={INK} strokeWidth="2.2" strokeLinecap="round" />;
    case "careful":
      return <path d="M54 96 h12" fill="none" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />;
    default:
      return <path d="M53 93 q7 5 14 0" fill="none" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />;
  }
}

function Arm({ side, angle, wave }: { side: "l" | "r"; angle: number; wave: boolean }) {
  const shoulder = side === "l" ? [33, 88] : [87, 88];
  const d = side === "l" ? "M33 88 q-12 4 -17 15" : "M87 88 q12 4 17 15";
  const hand = side === "l" ? [16, 103] : [104, 103];
  return (
    <g transform={`rotate(${angle} ${shoulder[0]} ${shoulder[1]})`}>
      <g
        className={wave ? "qandil-wave" : undefined}
        style={{ transformOrigin: `${shoulder[0]}px ${shoulder[1]}px` }}
      >
        <path d={d} fill="none" stroke={BRASS_DARK} strokeWidth="4" strokeLinecap="round" />
        <circle cx={hand[0]} cy={hand[1]} r="4.6" fill={BRASS} stroke={BRASS_DARK} strokeWidth="1.5" />
      </g>
    </g>
  );
}

export function QandilFace({ mood = "neutral", talking = false, lit = false, className }: Props) {
  const [left, right] = ARMS[mood];
  const glow = lit ? 0.75 : GLOW[mood];
  return (
    <svg viewBox="0 0 120 150" className={className} aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id="qandil-aura" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#ffd36b" stopOpacity="0.95" />
          <stop offset="60%" stopColor="#f2b544" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#f2b544" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="qandil-glass" cx="50%" cy="58%" r="62%">
          <stop offset="0%" stopColor="#fff7d6" />
          <stop offset="45%" stopColor="#ffd86e" />
          <stop offset="100%" stopColor="#e39a2f" />
        </radialGradient>
        <linearGradient id="qandil-brass" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#dcb860" />
          <stop offset="100%" stopColor={BRASS_DARK} />
        </linearGradient>
      </defs>

      {/* Light around the lantern. */}
      <circle
        className="qandil-flicker"
        cx="60"
        cy="84"
        r="58"
        fill="url(#qandil-aura)"
        style={{ opacity: glow, transition: "opacity 400ms ease" }}
      />

      {/* Hanging ring and finial. */}
      <circle cx="60" cy="10" r="6" fill="none" stroke={BRASS_DARK} strokeWidth="3" />
      <rect x="57" y="15" width="6" height="9" rx="2" fill="url(#qandil-brass)" />

      {/* Arms sit behind the body. */}
      <Arm side="l" angle={left} wave={false} />
      <Arm side="r" angle={right} wave={mood === "happy"} />

      {/* Dome cap and brim. */}
      <path d="M31 46 Q60 14 89 46 Z" fill="url(#qandil-brass)" />
      <path d="M44 38 Q60 26 76 38" fill="none" stroke="#f3dc95" strokeWidth="1.6" opacity="0.7" />
      <rect x="26" y="43" width="68" height="9" rx="4.5" fill="url(#qandil-brass)" />

      {/* Glass with the flame's light: the face lives here. */}
      <rect x="32" y="52" width="56" height="60" rx="15" fill="url(#qandil-glass)" />
      <rect className="qandil-flicker" x="32" y="52" width="56" height="60" rx="15" fill="#fff3c4" opacity="0.25" />
      <rect x="32" y="52" width="56" height="60" rx="15" fill="none" stroke={BRASS_DARK} strokeWidth="3.5" />
      <path d="M40 60 q-3 18 0 40" fill="none" stroke="#fffbe8" strokeWidth="2.4" strokeLinecap="round" opacity="0.6" />

      {(mood === "shy" || mood === "happy") && (
        <g fill="#f08a6a" opacity={mood === "shy" ? 0.7 : 0.4}>
          <ellipse cx="42.5" cy="89" rx="4.5" ry="2.8" />
          <ellipse cx="77.5" cy="89" rx="4.5" ry="2.8" />
        </g>
      )}
      <Eyes mood={mood} />
      <Mouth mood={mood} talking={talking} />

      {/* Base. */}
      <path d="M34 112 L86 112 L79 125 L41 125 Z" fill="url(#qandil-brass)" />
      <ellipse cx="60" cy="129" rx="11" ry="4" fill={BRASS_DARK} />
    </svg>
  );
}
