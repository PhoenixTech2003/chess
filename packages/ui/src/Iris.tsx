import {
  IRIS_FACES as FACES,
  IRIS_HAIR as HAIR,
  type IrisMood,
  IRIS_LABELS as LABELS,
  IRIS_LIPS as LIPS,
  IRIS_SKIN as SKIN,
} from "@chess/game"
import { type CSSProperties, useId } from "react"

const EASE = "560ms cubic-bezier(.3,.7,.3,1)"

// Shapes animate by transitioning their CSS `d`, so every version of a shape must use the same
// path commands; the lids, lash lines and creases below are built from one template each.
const shape = (d: string): CSSProperties => ({ d: `path("${d}")`, transition: `d ${EASE}` })
const moving = (property: string): string => `${property} ${EASE}`

export type IrisProps = {
  mood: IrisMood
  /** Rendered width and height in pixels. */
  size?: number
  className?: string
}

/** Iris, the coach. Her face eases from one mood to the next; she breathes, blinks and her hair
 * sways while she waits, unless reduced motion is on. */
export function Iris({ mood, size = 104, className }: IrisProps) {
  const f = FACES[mood]
  const up = 2 * f.top - 108
  const down = 2 * f.bottom - 108
  const lid = (x: number) =>
    `M${x - 19} 86 H${x + 19} V108 L${x + 15} 108 Q${x} ${up} ${x - 15} 108 L${x - 19} 108 Z`
  const low = (x: number) =>
    `M${x - 19} 108 L${x - 15} 108 Q${x} ${down} ${x + 15} 108 L${x + 19} 108 V128 H${x - 19} Z`
  const fold = (x: number) => `M${x - 11} ${f.top - 1} Q${x} ${up - 4} ${x + 11} ${f.top - 1}`
  const liner = (x: number, side: number) =>
    `M${x - 15 * side} 108 Q${x} ${up} ${x + 15 * side} 108 L${x + 22 * side} 103`
  const tilt: CSSProperties = {
    transform: `rotate(${f.tilt}deg)`,
    transformOrigin: "100px 175px",
    transition: moving("transform"),
  }
  const blinking = mood !== "asleep"
  const clip = `iris-${useId().replace(/:/g, "")}`

  return (
    <svg
      viewBox="0 0 200 200"
      width={size}
      height={size}
      role="img"
      aria-label={LABELS[mood]}
      data-slot="iris"
      className={className}
    >
      <defs>
        <clipPath id={clip}>
          <circle cx="100" cy="100" r="92" />
        </clipPath>
      </defs>
      <circle
        cx="100"
        cy="100"
        r="95"
        fill="#222b3d"
        strokeWidth="6"
        style={{ stroke: f.ring, transition: moving("stroke") }}
      />
      <g clipPath={`url(#${clip})`}>
        <g data-iris="breathe">
          <g style={tilt}>
            <g data-iris="sway">
              <path
                d="M100 18 C40 16 16 70 22 140 C26 190 12 232 24 272 C16 304 28 342 44 362 C58 376 76 370 88 358 L112 358 C124 370 142 376 156 362 C172 342 184 304 176 272 C188 232 174 190 178 140 C184 70 160 16 100 18 Z"
                fill={HAIR}
              />
              <g
                fill="none"
                stroke="#8a5530"
                strokeWidth="2.2"
                strokeLinecap="round"
                opacity="0.35"
              >
                <path d="M36 120 C26 170 44 212 32 262 C26 294 38 324 52 344" />
                <path d="M164 120 C174 170 156 212 168 262 C174 294 162 324 148 344" />
              </g>
            </g>
          </g>

          {/* School uniform: blazer, shirt collar and tie. */}
          <path
            d="M24 214 C28 188 60 180 86 178 L114 178 C140 180 172 188 176 214 Z"
            fill="#6b2737"
          />
          <path d="M84 178 L116 178 L100 214 Z" fill="#f5f3ee" />
          <path d="M90 176 L110 176 L100 190 Z" fill="#74482f" />
          <path d="M97 188 L103 188 L106 214 L94 214 Z" fill="#d4a84b" />
          <path d="M95 200 L105 196 M94 208 L106 204" stroke="#6b2737" strokeWidth="2" />
          <path d="M88 176 L100 190 L84 194 Z" fill="#ffffff" />
          <path d="M112 176 L100 190 L116 194 Z" fill="#ffffff" />
          <path d="M84 178 L96 214 L74 214 L76 186 Z" fill="#5a1f2d" />
          <path d="M116 178 L104 214 L126 214 L124 186 Z" fill="#5a1f2d" />

          <g style={tilt}>
            <rect x="89" y="146" width="22" height="44" fill="#74482f" />
            <path
              d="M50 94 C50 70 72 54 100 54 C128 54 150 70 150 94 C150 124 140 146 124 160 C115 168 107 170 100 170 C93 170 85 168 76 160 C60 146 50 124 50 94 Z"
              fill={SKIN}
            />
            {[66, 134].map((cx) => (
              <ellipse
                key={cx}
                cx={cx}
                cy="128"
                rx="10"
                ry="6"
                fill="#c8605a"
                style={{ opacity: f.blush, transition: moving("opacity") }}
              />
            ))}

            <ellipse cx="78" cy="108" rx="16" ry="12" fill="#fbf8f3" />
            <ellipse cx="122" cy="108" rx="16" ry="12" fill="#fbf8f3" />
            <g
              style={{
                transform: `translate(${f.look[0]}px, ${f.look[1]}px)`,
                transition: moving("transform"),
              }}
            >
              {[78, 122].map((cx) => (
                <g key={cx}>
                  <circle cx={cx} cy="108" r="7.6" fill="#4a2716" />
                  <circle
                    cx={cx}
                    cy="108"
                    fill="#0f0906"
                    style={{ r: `${f.pupil}px`, transition: moving("r") }}
                  />
                  <circle cx={cx + 3} cy="105" r="2.4" fill="#fff" />
                  <circle cx={cx - 2.5} cy="111" r="1.1" fill="#fff" opacity="0.8" />
                </g>
              ))}
            </g>
            {[78, 122].map((x) => (
              <g key={x}>
                <path fill={SKIN} style={shape(lid(x))} />
                <path fill={SKIN} style={shape(low(x))} />
                {blinking && (
                  <rect data-iris="blink" x={x - 17} y="94" width="34" height="26" fill={SKIN} />
                )}
                <path
                  fill="none"
                  stroke="#140d09"
                  strokeWidth="3.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  style={shape(liner(x, x < 100 ? -1 : 1))}
                />
                <path
                  fill="none"
                  stroke="#5a3420"
                  strokeWidth="1.3"
                  strokeLinecap="round"
                  opacity="0.45"
                  style={shape(fold(x))}
                />
              </g>
            ))}

            <path
              d="M44 114 C36 58 66 18 114 20 C154 22 170 64 158 114 C152 92 144 74 130 64 C122 58 118 50 118 38 C108 60 84 72 62 86 C54 94 48 104 44 114 Z"
              fill={HAIR}
            />
            <g fill="none" stroke="#8a5530" strokeWidth="2" strokeLinecap="round" opacity="0.35">
              <path d="M116 32 C102 56 82 70 58 88" />
              <path d="M126 30 C142 44 150 64 154 92" />
              <path d="M100 24 C80 30 62 46 52 70" />
            </g>

            {f.brows.map((brow) => (
              <path
                key={brow.slice(0, 4)}
                fill="none"
                stroke="#140d09"
                strokeWidth="3.2"
                strokeLinecap="round"
                style={shape(brow)}
              />
            ))}
            <path
              d="M94.5 127 Q97 130.5 100 129.5 Q103 130.5 105.5 127"
              fill="none"
              stroke="#5e3823"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <ellipse cx="100" cy="123" rx="2.2" ry="3.5" fill="#a46b47" opacity="0.6" />
            <path d={f.mouth} style={LIPS[f.lips]} />
            {mood === "neutral" && (
              <>
                <path
                  d="M87 139.5 Q100 143.5 113 139.5"
                  fill="none"
                  stroke="#6e2f36"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
                <path
                  d="M95 145 Q100 146.5 104 145"
                  fill="none"
                  stroke="#c97f86"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  opacity="0.8"
                />
              </>
            )}
            <circle cx="48" cy="140" r="10" fill="none" stroke="#d9b25a" strokeWidth="3" />
            <circle cx="152" cy="140" r="10" fill="none" stroke="#d9b25a" strokeWidth="3" />

            {f.extra === "sweat" && (
              <path d="M162 72 C168 84 170 90 164 94 C158 96 154 90 156 84 Z" fill="#9cc8e8" />
            )}
            {f.extra === "sparkle" && (
              <g fill="#e3bc66">
                <path d="M174 44 L177 52 L185 55 L177 58 L174 66 L171 58 L163 55 L171 52 Z" />
                <path d="M22 62 L24 67 L29 69 L24 71 L22 76 L20 71 L15 69 L20 67 Z" />
              </g>
            )}
            {f.extra === "zz" && (
              <g fill="none" stroke="#e8ebf1" strokeLinecap="round" strokeLinejoin="round">
                <path strokeWidth="4.5" d="M150 34 H164 L150 48 H164" />
                <path strokeWidth="3.5" d="M168 16 H178 L168 26 H178" />
              </g>
            )}
          </g>
        </g>
      </g>
    </svg>
  )
}
