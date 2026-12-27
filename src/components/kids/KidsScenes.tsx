import type { ReactNode } from "react";
import type { KidsScene, KidsSpeaker } from "@/lib/kids";

/**
 * Pictures for the children's storybooks: places and things only. The
 * Prophet ﷺ and his Companions are never drawn. Decorative (the text tells
 * the story), so hidden from screen readers.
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

const Houses = ({ fill = "#d9ae74", window = "#7d5229" }: { fill?: string; window?: string }) => (
  <g fill={fill} stroke="#a9743f" strokeWidth="1.5">
    <rect x="28" y="124" width="46" height="56" />
    <rect x="70" y="104" width="50" height="76" />
    <rect x="118" y="130" width="42" height="50" />
    <rect x="156" y="112" width="50" height="68" />
    <g fill={window} stroke="none">
      <rect x="42" y="138" width="9" height="12" rx="4" />
      <rect x="84" y="120" width="9" height="12" rx="4" />
      <rect x="102" y="120" width="9" height="12" rx="4" />
      <path d="M88 180 v-20 q7 -10 14 0 v20 Z" />
      <rect x="134" y="144" width="9" height="12" rx="4" />
      <rect x="170" y="128" width="9" height="12" rx="4" />
      <rect x="186" y="128" width="9" height="12" rx="4" />
    </g>
  </g>
);

const NightSky = () => (
  <>
    <rect width="240" height="240" fill="#23395b" />
    <path d="M168 44 a24 24 0 1 0 18 36 a19 19 0 1 1 -18 -36 Z" fill="#f6dfa0" />
    <g fill="#f6dfa0">
      {[[50, 50, 2], [84, 34, 1.6], [112, 66, 1.4], [40, 92, 1.4], [138, 30, 1.8], [206, 104, 1.6], [78, 82, 1.8]].map(([x, y, r]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r={r} />
      ))}
    </g>
  </>
);

const SCENES: Record<KidsScene, ReactNode> = {
  tent: (
    <>
      <Sun />
      <Dunes />
      <Palm x={48} y={168} s={0.9} />
      <path d="M78 178 L132 94 L200 178 Z" fill="#f3e6cb" stroke="#a9743f" strokeWidth="2" />
      <path d="M100 144 L132 94 L170 141 L160 150 L132 114 L108 152 Z" fill="#1f5c3d" opacity=".75" />
      <path d="M118 178 L132 122 L148 178 Z" fill="#8a5a30" />
      <path d="M74 194 q14 16 34 0 Z" fill="#b5653a" />
      <ellipse cx="91" cy="194" rx="17" ry="4" fill="#fffaf0" />
    </>
  ),
  palms: (
    <>
      <Sun />
      <Dunes />
      <Palm x={74} y={184} s={1.15} />
      <Palm x={128} y={178} s={0.85} />
      <Palm x={176} y={190} s={1} />
    </>
  ),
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
  garden: (
    <>
      <Sun />
      <path d="M0 146 Q60 124 120 140 T240 134 V240 H0 Z" fill="#a9c284" />
      <path d="M0 186 Q70 166 140 184 T240 178 V240 H0 Z" fill="#86a963" />
      <path d="M96 240 Q116 196 160 178 L174 182 Q142 204 136 240 Z" fill="#6fb0c0" />
      <Palm x={58} y={186} s={1.05} />
      <Palm x={186} y={176} s={0.85} />
      <g fill="#c8a24b">
        <circle cx="40" cy="208" r="4" />
        <circle cx="66" cy="216" r="4" />
        <circle cx="190" cy="212" r="4" />
      </g>
    </>
  ),
  camel: (
    <>
      <Sun />
      <Dunes />
      <Palm x={42} y={172} s={0.8} />
      <g fill="#b98048">
        <path d="M84 142 q8 -10 18 -8 q10 -26 24 -26 q16 0 22 26 q14 0 18 12 q10 -4 12 -22 q-2 -16 4 -22 q8 -6 20 0 l6 6 q-4 5 -14 4 q0 32 -14 46 q-8 8 -22 8 h-62 q-14 -6 -12 -24 Z" />
        <path d="M94 160 h9 l-2 40 h-6 Z M110 162 h8 l-1 38 h-6 Z M146 162 h8 l0 38 h-6 Z M160 158 h9 l0 42 h-6 Z" />
      </g>
      <path d="M106 134 q20 -34 42 0 l4 14 h-50 Z" fill="#1f5c3d" />
      <path d="M102 148 h50" stroke="#c8a24b" strokeWidth="4" />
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
  night: (
    <>
      <NightSky />
      <path d="M0 176 Q120 156 240 176 V240 H0 Z" fill="#1a2b45" />
      <Houses fill="#4d5874" window="#f6cf6b" />
    </>
  ),
  town: (
    <>
      <Sun />
      <Dunes />
      <Houses />
      <Palm x={22} y={190} s={0.8} />
      <Palm x={214} y={194} s={0.8} />
    </>
  ),
  lantern: (
    <>
      <NightSky />
      <circle cx="120" cy="132" r="74" fill="#f6cf6b" opacity=".22" />
      <circle cx="120" cy="60" r="8" fill="none" stroke="#c8a24b" strokeWidth="4" />
      <path d="M92 90 Q120 58 148 90 Z M90 170 h60 l-8 16 h-44 Z" fill="#c8a24b" />
      <rect x="94" y="90" width="52" height="80" rx="8" fill="#fbe6a4" stroke="#c8a24b" strokeWidth="5" />
      <path d="M120 112 q16 22 0 40 q-16 -18 0 -40 Z" fill="#e8873a" />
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

const LOOKS: Record<KidsSpeaker, { cloth: string; hair: string; scarf?: boolean; braids?: boolean }> = {
  teacher: { cloth: "#2f6b4a", hair: "#2f6b4a", scarf: true },
  khadijah: { cloth: "#c8a24b", hair: "#4a2d1a", braids: true },
  omar: { cloth: "#f3e6cb", hair: "#8a4b22" },
  ruqayyah: { cloth: "#b5653a", hair: "#5e3a20", braids: true },
  nour: { cloth: "#4f93a6", hair: "#2f1f14" },
  sufyan: { cloth: "#86a963", hair: "#3b2a1c" },
  juwayriyah: { cloth: "#d99a8a", hair: "#3b2314", braids: true },
};

/** The storyteller's or a child's face (all fictional characters). */
export function Avatar({ who, className = "h-12 w-12" }: { who: KidsSpeaker; className?: string }) {
  const l = LOOKS[who];
  return (
    <svg viewBox="0 0 64 64" className={`shrink-0 ${className}`} aria-hidden="true" focusable="false">
      <circle cx="32" cy="32" r="31" fill="#fbf4e4" stroke="#c8a24b" strokeWidth="1.5" />
      <path d="M12 58 q4 -16 20 -16 t20 16 q-20 10 -40 0 Z" fill={l.cloth} />
      {l.scarf && <path d="M14 34 q0 -24 18 -24 t18 24 q0 14 -8 20 h-20 q-8 -6 -8 -20 Z" fill={l.hair} />}
      {l.braids && <path d="M17 30 v20 M47 30 v20" stroke={l.hair} strokeWidth="6" strokeLinecap="round" />}
      <circle cx="32" cy="31" r="13" fill="#f0c49c" />
      {!l.scarf && <path d="M18 31 q-1 -18 14 -18 t14 18 q-6 -10 -14 -10 t-14 10 Z" fill={l.hair} />}
      <circle cx="27" cy="32" r="1.7" fill="#3b2a1c" />
      <circle cx="37" cy="32" r="1.7" fill="#3b2a1c" />
      <path d="M27 37 q5 4.5 10 0" fill="none" stroke="#a5573a" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}
