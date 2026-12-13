import Svg, { Circle, Path, Rect } from "react-native-svg"
import { colors } from "@/theme"

/** A mechanical fish with a crown of dorsal fins. */
export function Stockfish({ size = 48 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 52 52">
      <Rect width="52" height="52" rx="15" fill={colors.lineStrong} />
      <Path d="M0 36L52 12V37Q52 52 37 52H15Q0 52 0 37Z" fill={colors.sunk} />
      <Path d="M16 20 13 9l8 5 5-8 5 8 8-5-4 11Z" fill={colors.brassHi} />
      <Path d="M15 30Q24 13 39 24l6-5-2 10 2 10-8-6Q28 45 14 34l6-3Z" fill={colors.inkSoft} />
      <Path d="M7 30Q16 15 30 21Q23 25 26 38Q16 39 9 34l9-3Z" fill={colors.ink} />
      <Path
        d="M26 38Q22 26 30 21M30 29l8-2M30 33l5-1"
        stroke={colors.lineStrong}
        strokeWidth={2}
        fill="none"
      />
      <Circle cx="18" cy="26" r="2.5" fill={colors.ground} />
      <Circle cx="18.6" cy="25.5" r="1" fill={colors.brassHi} />
    </Svg>
  )
}
