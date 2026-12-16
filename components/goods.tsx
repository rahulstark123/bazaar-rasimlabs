import type { CSSProperties, ReactNode } from "react";

/** Flat drawings of shop goods. All stand on the bottom edge of an 80 x 96 box, so they line up on a shelf. */
const DRAWINGS = {
  rice: (
    <>
      <path d="M14 24c6 4 46 4 52 0l4 66c0 4-2 6-6 6H16c-4 0-6-2-6-6z" className="fill-sand-200" />
      <path d="M16 14h48l2 10c-6 5-46 5-52 0z" className="fill-sand-400" />
      <rect x="22" y="44" width="36" height="28" rx="3" className="fill-cobalt-700" />
      <path d="M30 60c0-8 6-11 10-12 4 1 10 4 10 12-6 4-14 4-20 0z" className="fill-sand-50" />
    </>
  ),
  oil: (
    <>
      <rect x="32" y="6" width="16" height="10" rx="2" className="fill-cobalt-950" />
      <path d="M34 16h12v8c0 6 14 10 14 22v44c0 4-2 6-6 6H26c-4 0-6-2-6-6V46c0-12 14-16 14-22z" className="fill-sand-400" />
      <rect x="20" y="52" width="40" height="26" className="fill-sand-50" />
      <path d="M40 56c5 6 7 9 7 12a7 7 0 0 1-14 0c0-3 2-6 7-12z" className="fill-sand-400" />
    </>
  ),
  soap: (
    <>
      <path d="M10 52l10-12h52l-8 12z" className="fill-cobalt-200" />
      <rect x="10" y="52" width="54" height="44" rx="2" className="fill-cobalt-400" />
      <path d="M64 52l8-12v42l-8 14z" className="fill-cobalt-900" />
      <ellipse cx="37" cy="74" rx="18" ry="11" className="fill-cobalt-50" />
    </>
  ),
  jar: (
    <>
      <rect x="20" y="22" width="40" height="12" rx="3" className="fill-cobalt-950" />
      <path d="M22 34h36c6 4 8 8 8 14v42c0 4-2 6-6 6H20c-4 0-6-2-6-6V48c0-6 2-10 8-14z" className="fill-sand-300" />
      <rect x="14" y="54" width="52" height="24" className="fill-sand-50" />
      <circle cx="40" cy="66" r="7" className="fill-sand-700" />
    </>
  ),
  notebook: (
    <>
      <rect x="14" y="20" width="54" height="76" rx="4" className="fill-cobalt-700" />
      <rect x="14" y="20" width="11" height="76" rx="3" className="fill-cobalt-950" />
      <rect x="34" y="36" width="26" height="18" rx="2" className="fill-cobalt-50" />
      <path d="M38 42h18M38 48h12" className="stroke-cobalt-700" strokeWidth="2" />
    </>
  ),
  bottle: (
    <>
      <rect x="30" y="4" width="20" height="13" rx="3" className="fill-cobalt-950" />
      <path d="M30 19h20c6 5 8 9 8 15v54c0 5-3 8-8 8H30c-5 0-8-3-8-8V34c0-6 2-10 8-15z" className="fill-cobalt-300" />
      <path d="M29 36v50" className="stroke-cobalt-50" strokeWidth="4" strokeLinecap="round" />
      <rect x="22" y="58" width="36" height="8" className="fill-cobalt-700" />
    </>
  ),
  bulb: (
    <>
      <path d="M40 18c16 0 26 11 26 25 0 12-10 17-12 29H26c-2-12-12-17-12-29 0-14 10-25 26-25z" className="fill-sand-200" />
      <path d="M26 72h28v6H26z" className="fill-cobalt-900" />
      <path d="M29 80h22v6H29zM33 88h14v8H33z" className="fill-cobalt-950" />
    </>
  ),
  shirt: (
    <>
      <path d="M28 14l12 8 12-8 22 12-7 20-9-4v54H22V42l-9 4-7-20z" className="fill-cobalt-700" />
      <path d="M28 14l12 8 12-8-12 18z" className="fill-cobalt-950" />
      <g className="fill-sand-300">
        {[44, 58, 72, 86].flatMap((y, row) => [30, 40, 50].map((x) => <circle key={`${x}-${y}`} cx={x + (row % 2 ? 3 : -2)} cy={y} r="2.2" />))}
      </g>
    </>
  ),
  kurta: (
    <>
      <path d="M29 4h22l20 12-5 34-10-2 4 48H20l4-48-10 2-5-34z" className="fill-sand-400" />
      <path d="M36 4h8v32h-8z" className="fill-sand-50" />
      <path d="M40 12v20" className="stroke-sand-700" strokeWidth="2" strokeDasharray="1 5" strokeLinecap="round" />
    </>
  ),
  headphones: (
    <>
      <path d="M14 66V50a26 28 0 0 1 52 0v16" fill="none" className="stroke-cobalt-950" strokeWidth="6" />
      <rect x="6" y="58" width="18" height="36" rx="8" className="fill-cobalt-700" />
      <rect x="56" y="58" width="18" height="36" rx="8" className="fill-cobalt-700" />
    </>
  ),
  headphonesWired: (
    <>
      <path d="M16 62V50a24 24 0 0 1 48 0v12" fill="none" className="stroke-sand-400" strokeWidth="4" />
      <circle cx="17" cy="70" r="11" className="fill-cobalt-950" />
      <circle cx="63" cy="70" r="11" className="fill-cobalt-950" />
      <path d="M17 81c0 18 24 4 24 15" fill="none" className="stroke-cobalt-950" strokeWidth="2" />
    </>
  ),
  mug: (
    <>
      <path d="M56 46h8c14 0 14 32-6 32h-4" fill="none" className="stroke-sand-400" strokeWidth="6" />
      <path d="M10 36h48v46c0 9-5 14-14 14H24c-9 0-14-5-14-14z" className="fill-sand-400" />
      <path d="M10 56c8-8 16 8 24 0s16 8 24 0v12c-8 8-16-8-24 0s-16-8-24 0z" className="fill-cobalt-700" />
    </>
  ),
  gift: (
    <>
      <rect x="12" y="50" width="56" height="46" rx="3" className="fill-cobalt-700" />
      <rect x="8" y="38" width="64" height="14" rx="3" className="fill-cobalt-900" />
      <rect x="34" y="38" width="12" height="58" className="fill-sand-300" />
      <path d="M40 38c-6-18-24-18-22-7 1 6 12 7 22 7zm0 0c6-18 24-18 22-7-1 6-12 7-22 7z" className="fill-sand-400" />
    </>
  ),
  pencils: (
    <>
      <path d="M24 12l6-10 6 10v50H24z" className="fill-sand-400" />
      <path d="M40 20l6-10 6 10v42H40z" className="fill-cobalt-400" />
      <path d="M27 7l3-5 3 5zM43 15l3-5 3 5z" className="fill-cobalt-950" />
      <path d="M14 48h50l-5 44c0 3-2 4-4 4H23c-2 0-4-1-4-4z" className="fill-sand-200" />
      <path d="M16 62h46l-1 10H17z" className="fill-cobalt-700" />
    </>
  ),
  paint: (
    <>
      <path d="M16 44a24 26 0 0 1 48 0" fill="none" className="stroke-cobalt-200" strokeWidth="3" />
      <rect x="10" y="40" width="60" height="56" rx="3" className="fill-cobalt-200" />
      <rect x="8" y="36" width="64" height="9" rx="3" className="fill-cobalt-400" />
      <rect x="10" y="56" width="60" height="26" className="fill-sand-50" />
      <path d="M10 45h24v14a5 5 0 0 1-10 0v-4a4 4 0 0 0-8 0v10a3 3 0 0 1-6 0z" className="fill-sand-400" />
    </>
  ),
  hammer: (
    <>
      <path d="M36 30h10l3 66H33z" className="fill-sand-400" />
      <path d="M20 12h34c8 0 14 6 16 14-6-4-10-4-16-4v10H20z" className="fill-cobalt-300" />
      <rect x="12" y="10" width="12" height="24" rx="3" className="fill-cobalt-400" />
    </>
  ),
} satisfies Record<string, ReactNode>;

export type Good = keyof typeof DRAWINGS;

/** Decorative: the product name is always written next to it. */
export function Goods({ name, className, style }: { name: Good; className?: string; style?: CSSProperties }) {
  return (
    <svg viewBox="0 0 80 96" aria-hidden="true" className={className} style={style}>
      {DRAWINGS[name]}
    </svg>
  );
}
