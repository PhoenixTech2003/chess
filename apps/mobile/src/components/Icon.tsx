import Svg, { Path } from "react-native-svg"
import { colors } from "@/theme"

const PATHS = {
  knight: "M4 20h16v2H4zM5 17c1-4 6-5 7-9l-5 4-4-2 5-6 1-3 4 2c6 2 6 9 6 14H5ZM9 6h.1",
  clock: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 6v6l4 2",
  book: "M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14",
  sound: "M3 9h4l5-4v14l-5-4H3zM16 8q4 4 0 8M19 5q7 7 0 14",
  mute: "M3 9h4l5-4v14l-5-4H3zM16 9l6 6m0-6-6 6",
  minus: "M5 12h14",
  history: "M3 11a9 9 0 1 1 2 7M3 5v6h6M12 7v5l4 2",

  puzzle:
    "M10 3h4v3a2 2 0 1 0 4 0V3h3v7h-3a2 2 0 1 0 0 4h3v7h-7v-3a2 2 0 1 0-4 0v3H3v-7h3a2 2 0 1 0 0-4H3V3z",
  user: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm-8 9a8 8 0 0 1 16 0",
  plus: "M12 5v14M5 12h14",
  back: "m15 18-6-6 6-6",
  forward: "m9 18 6-6-6-6",
  play: "M8 5.5v13a.5.5 0 0 0 .77.42l10-6.5a.5.5 0 0 0 0-.84l-10-6.5A.5.5 0 0 0 8 5.5z",
  up: "m18 15-6-6-6 6",
  down: "m6 9 6 6 6-6",
  close: "M6 6l12 12M18 6 6 18",
  flip: "M7 4v16m0 0-3-3m3 3 3-3M17 20V4m0 0-3 3m3-3 3 3",
  undo: "M9 14 4 9l5-5M4 9h11a5 5 0 0 1 0 10h-3",
  flag: "M5 21V4m0 0h11l-2 4 2 4H5",
  bulb: "M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z",
  eye: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zm10 3a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
  cloud: "M7 18h10a4 4 0 0 0 .6-8A6 6 0 0 0 6 9.5 4.3 4.3 0 0 0 7 18z",
  download: "M12 4v11m0 0-4-4m4 4 4-4M5 20h14",
  trash: "M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3",
  info: "M12 8h.01M11 12h1v5h1M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z",
  mail: "M4 6h16v12H4zM4 7l8 6 8-6",
  check: "m5 12 5 5 9-10",
  stepBack: "m14 18-6-6 6-6M6 6v12",
  stepForward: "m10 18 6-6-6-6M18 6v12",
  menu: "M4 6h16M4 12h16M4 18h16",
  chart: "M4 20h16M5 16l5-6 3 3 6-8",
  search: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zm9 2-4-4",
} as const

export type IconName = keyof typeof PATHS

export function Icon({
  name,
  size = 22,
  color = colors.ink,
  filled = false,
}: {
  name: IconName
  size?: number
  color?: string
  /** Fills the shape too, for solid icons like play. */
  filled?: boolean
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d={PATHS[name]}
        fill={filled ? color : "none"}
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  )
}
