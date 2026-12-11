import type { CoachRemark } from "@chess/core"
import {
  type CoachTag,
  IRIS_HAIR as HAIR,
  IRIS_FACES,
  IRIS_LABELS,
  IRIS_LIPS,
  type IrisMood,
  IRIS_SKIN as SKIN,
} from "@chess/game"
import { type ReactNode, useEffect, useId } from "react"
import { Pressable, ScrollView, type TextStyle, View } from "react-native"
import Animated, {
  Easing,
  FadeIn,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  ZoomIn,
  ZoomOut,
} from "react-native-reanimated"
import Svg, { Circle, ClipPath, Defs, Ellipse, G, Path, Rect } from "react-native-svg"
import { colors, fonts, TONE_COLOR } from "@/theme"
import { Icon } from "./Icon"
import { Text } from "./ui"

/** Iris, drawn from the same face data as on desktop. */
export function Iris({ mood, size = 64 }: { mood: IrisMood; size?: number }) {
  const f = IRIS_FACES[mood]
  const up = 2 * f.top - 108
  const down = 2 * f.bottom - 108
  const lid = (x: number) =>
    `M${x - 19} 86 H${x + 19} V108 L${x + 15} 108 Q${x} ${up} ${x - 15} 108 L${x - 19} 108 Z`
  const low = (x: number) =>
    `M${x - 19} 108 L${x - 15} 108 Q${x} ${down} ${x + 15} 108 L${x + 19} 108 V128 H${x - 19} Z`
  const fold = (x: number) => `M${x - 11} ${f.top - 1} Q${x} ${up - 4} ${x + 11} ${f.top - 1}`
  const liner = (x: number, side: number) =>
    `M${x - 15 * side} 108 Q${x} ${up} ${x + 15 * side} 108 L${x + 22 * side} 103`
  const tilt = `rotate(${f.tilt} 100 175)`
  const clip = `iris${useId().replace(/[^a-zA-Z0-9]/g, "")}`

  return (
    <Svg
      viewBox="0 0 200 200"
      width={size}
      height={size}
      accessibilityRole="image"
      accessibilityLabel={IRIS_LABELS[mood]}
    >
      <Defs>
        <ClipPath id={clip}>
          <Circle cx="100" cy="100" r="92" />
        </ClipPath>
      </Defs>
      <Circle cx="100" cy="100" r="95" fill="#222b3d" stroke={f.ring} strokeWidth="6" />
      <G clipPath={`url(#${clip})`}>
        <G transform={tilt}>
          <Path
            d="M100 18 C40 16 16 70 22 140 C26 190 12 232 24 272 C16 304 28 342 44 362 C58 376 76 370 88 358 L112 358 C124 370 142 376 156 362 C172 342 184 304 176 272 C188 232 174 190 178 140 C184 70 160 16 100 18 Z"
            fill={HAIR}
          />
        </G>
        <Path
          d="M24 214 C28 188 60 180 86 178 L114 178 C140 180 172 188 176 214 Z"
          fill="#6b2737"
        />
        <Path d="M84 178 L116 178 L100 214 Z" fill="#f5f3ee" />
        <Path d="M97 188 L103 188 L106 214 L94 214 Z" fill="#d4a84b" />
        <Path d="M88 176 L100 190 L84 194 Z" fill="#ffffff" />
        <Path d="M112 176 L100 190 L116 194 Z" fill="#ffffff" />
        <Path d="M84 178 L96 214 L74 214 L76 186 Z" fill="#5a1f2d" />
        <Path d="M116 178 L104 214 L126 214 L124 186 Z" fill="#5a1f2d" />

        <G transform={tilt}>
          <Rect x="89" y="146" width="22" height="44" fill="#74482f" />
          <Path
            d="M50 94 C50 70 72 54 100 54 C128 54 150 70 150 94 C150 124 140 146 124 160 C115 168 107 170 100 170 C93 170 85 168 76 160 C60 146 50 124 50 94 Z"
            fill={SKIN}
          />
          {[66, 134].map((cx) => (
            <Ellipse key={cx} cx={cx} cy="128" rx="10" ry="6" fill="#c8605a" opacity={f.blush} />
          ))}
          <Ellipse cx="78" cy="108" rx="16" ry="12" fill="#fbf8f3" />
          <Ellipse cx="122" cy="108" rx="16" ry="12" fill="#fbf8f3" />
          <G transform={`translate(${f.look[0]} ${f.look[1]})`}>
            {[78, 122].map((cx) => (
              <G key={cx}>
                <Circle cx={cx} cy="108" r="7.6" fill="#4a2716" />
                <Circle cx={cx} cy="108" r={f.pupil} fill="#0f0906" />
                <Circle cx={cx + 3} cy="105" r="2.4" fill="#fff" />
              </G>
            ))}
          </G>
          {[78, 122].map((x) => (
            <G key={x}>
              <Path d={lid(x)} fill={SKIN} />
              <Path d={low(x)} fill={SKIN} />
              <Path
                d={liner(x, x < 100 ? -1 : 1)}
                fill="none"
                stroke="#140d09"
                strokeWidth="3.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <Path
                d={fold(x)}
                fill="none"
                stroke="#5a3420"
                strokeWidth="1.3"
                strokeLinecap="round"
                opacity={0.45}
              />
            </G>
          ))}
          <Path
            d="M44 114 C36 58 66 18 114 20 C154 22 170 64 158 114 C152 92 144 74 130 64 C122 58 118 50 118 38 C108 60 84 72 62 86 C54 94 48 104 44 114 Z"
            fill={HAIR}
          />
          {f.brows.map((brow) => (
            <Path
              key={brow.slice(0, 4)}
              d={brow}
              fill="none"
              stroke="#140d09"
              strokeWidth="3.2"
              strokeLinecap="round"
            />
          ))}
          <Path
            d="M94.5 127 Q97 130.5 100 129.5 Q103 130.5 105.5 127"
            fill="none"
            stroke="#5e3823"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <Path d={f.mouth} {...IRIS_LIPS[f.lips]} />
          <Circle cx="48" cy="140" r="10" fill="none" stroke="#d9b25a" strokeWidth="3" />
          <Circle cx="152" cy="140" r="10" fill="none" stroke="#d9b25a" strokeWidth="3" />
          {f.extra === "sweat" && (
            <Path d="M162 72 C168 84 170 90 164 94 C158 96 154 90 156 84 Z" fill="#9cc8e8" />
          )}
          {f.extra === "sparkle" && (
            <G fill="#e3bc66">
              <Path d="M174 44 L177 52 L185 55 L177 58 L174 66 L171 58 L163 55 L171 52 Z" />
              <Path d="M22 62 L24 67 L29 69 L24 71 L22 76 L20 71 L15 69 L20 67 Z" />
            </G>
          )}
          {f.extra === "zz" && (
            <G fill="none" stroke="#e8ebf1" strokeLinecap="round" strokeLinejoin="round">
              <Path strokeWidth="4.5" d="M150 34 H164 L150 48 H164" />
              <Path strokeWidth="3.5" d="M168 16 H178 L168 26 H178" />
            </G>
          )}
        </G>
      </G>
    </Svg>
  )
}

const TEXT_BODY = { fontFamily: fonts.regular, fontSize: 16, lineHeight: 23 }

/** Iris talking: her face, and what she says in a speech bubble pointing at her. */
export function IrisSays({
  mood,
  line,
  tag,
  size = 52,
  fixed,
}: {
  mood: IrisMood
  line: string
  tag?: CoachTag | null
  /** Her face's size; the bubble takes the rest of the row. */
  size?: number
  /**
   * Keep the bubble one size whatever she says, so nothing around it moves: room for a tag and
   * three lines, a long line shrinks to fit, and each new line fades in.
   */
  fixed?: boolean
}) {
  return (
    <View style={{ flexDirection: "row", gap: 14, alignItems: "flex-start" }}>
      <Iris mood={mood} size={size} />
      <View style={{ flex: 1, minHeight: size, justifyContent: "center" }}>
        {/* The tail: a turned square under the bubble's edge, pointing at her mouth. */}
        <View
          style={{
            position: "absolute",
            left: -6,
            top: size / 2 - 6,
            width: 12,
            height: 12,
            backgroundColor: colors.panel,
            borderLeftWidth: 1,
            borderBottomWidth: 1,
            borderColor: colors.lineStrong,
            transform: [{ rotate: "45deg" }],
            zIndex: 1,
          }}
        />
        <View
          accessibilityLiveRegion="polite"
          style={{
            backgroundColor: colors.panel,
            borderRadius: 16,
            paddingHorizontal: 14,
            paddingVertical: 9,
            gap: 2,
            borderWidth: 1,
            borderColor: colors.lineStrong,
            ...(fixed ? { height: 112, justifyContent: "center" } : null),
          }}
        >
          {tag ? (
            <Text variant="label" color={TONE_COLOR[tag.tone]}>
              {tag.text}
            </Text>
          ) : null}
          <Animated.Text
            key={fixed ? line : undefined}
            entering={fixed ? FadeIn.duration(200) : undefined}
            numberOfLines={fixed ? (tag ? 3 : 4) : undefined}
            adjustsFontSizeToFit={fixed}
            minimumFontScale={0.7}
            style={[TEXT_BODY, { color: colors.ink }]}
          >
            {emphasis(line)}
          </Animated.Text>
        </View>
      </View>
    </View>
  )
}

/** Her lines may carry *emphasis*; the phone shows it as bold. */
function emphasis(line: string, strong?: TextStyle): ReactNode[] {
  return line.split(/\*([^*]+)\*/).map((part, index) =>
    index % 2 ? (
      // biome-ignore lint/suspicious/noArrayIndexKey: the parts of one fixed line
      <Text key={index} variant="bodyStrong" style={strong}>
        {part}
      </Text>
    ) : (
      part
    ),
  )
}

/** How long a finished line stays: long enough to read it. */
function readingTime(line: string): number {
  return Math.min(14_000, 5_000 + line.length * 50)
}

const PAPER = "#fbf6e9"
const INK = "#141a24"
const COMIC_TEXT = {
  fontFamily: fonts.bold,
  fontSize: 15,
  lineHeight: 19,
  letterSpacing: 0.4,
  textTransform: "uppercase" as const,
  color: INK,
}

/**
 * What Iris just said, as an old comic-book speech bubble: paper, an inked outline with a hard
 * shadow, capital lettering and a tail pointing down at her in the bar. It pops in, has a close
 * button, and a bar that runs down once her line is complete and closes it when it empties.
 * Give it a key per line.
 */
export function IrisMessage({
  line,
  tag,
  done,
  onDismiss,
}: {
  line: string
  tag: CoachTag | null
  /** Her line has finished arriving, so the bar can start. */
  done: boolean
  onDismiss: () => void
}) {
  const left = useSharedValue(1)
  const bar = useAnimatedStyle(() => ({ width: `${left.value * 100}%` }))
  useEffect(() => {
    if (!done) return
    const duration = readingTime(line)
    left.value = withTiming(0, { duration, easing: Easing.linear })
    const timer = setTimeout(onDismiss, duration)
    return () => clearTimeout(timer)
  }, [done, line, left, onDismiss])

  return (
    <Animated.View
      entering={ZoomIn.springify().damping(12).stiffness(220)}
      exiting={ZoomOut.duration(140)}
      accessibilityLiveRegion="polite"
      style={{ marginBottom: 14, marginRight: 4 }}
    >
      <View style={{ transform: [{ rotate: "-1deg" }] }}>
        {/* The hard shadow, printed slightly off the bubble. */}
        <View
          style={{
            position: "absolute",
            top: 4,
            left: 4,
            right: -4,
            bottom: -4,
            borderRadius: 26,
            backgroundColor: INK,
          }}
        />
        <View
          style={{
            minHeight: 84,
            backgroundColor: PAPER,
            borderRadius: 26,
            borderWidth: 2.5,
            borderColor: INK,
            paddingLeft: 18,
            paddingRight: 6,
            paddingTop: tag ? 14 : 10,
            paddingBottom: 10,
            gap: 6,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "flex-start" }}>
            <Text
              numberOfLines={3}
              adjustsFontSizeToFit
              minimumFontScale={0.7}
              style={[COMIC_TEXT, { flex: 1 }]}
            >
              {emphasis(line, { ...COMIC_TEXT, fontFamily: fonts.heavy })}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Dismiss"
              onPress={onDismiss}
              hitSlop={10}
              style={{ width: 30, alignItems: "center" }}
            >
              <Icon name="close" size={16} color={INK} />
            </Pressable>
          </View>
          <View style={{ height: 4, marginRight: 12, borderRadius: 2, backgroundColor: "#e6dcc4" }}>
            <Animated.View style={[{ height: 4, borderRadius: 2, backgroundColor: INK }, bar]} />
          </View>
        </View>
        {/* The tail, down to Iris in the middle of the bar. Its fill covers the bubble's outline. */}
        <Svg
          width={30}
          height={18}
          viewBox="0 0 30 18"
          style={{ position: "absolute", bottom: -15, left: "50%", marginLeft: -15 }}
        >
          <Path d="M0 0 L30 0 L15 17 Z" fill={PAPER} />
          <Path
            d="M1 1 L15 17 L29 1"
            fill="none"
            stroke={INK}
            strokeWidth={2.5}
            strokeLinejoin="round"
          />
        </Svg>
        {tag ? (
          // A caption box stuck on the corner, as comics label a panel.
          <View
            style={{
              position: "absolute",
              top: -11,
              left: 16,
              transform: [{ rotate: "-4deg" }],
              backgroundColor: tag.tone === "muted" ? colors.inkSoft : TONE_COLOR[tag.tone],
              borderWidth: 2,
              borderColor: INK,
              paddingHorizontal: 8,
              paddingVertical: 1,
            }}
          >
            <Text style={[COMIC_TEXT, { fontFamily: fonts.heavy, fontSize: 12, lineHeight: 16 }]}>
              {tag.text}!
            </Text>
          </View>
        ) : null}
      </View>
    </Animated.View>
  )
}

/** "12. Nf3" for White's move, "12… Nf6" for Black's. */
function moveLabel({ ply, san, color }: CoachRemark): string {
  const number = Math.ceil(ply / 2)
  return color === "w" ? `${number}. ${san}` : `${number}… ${san}`
}

/** Everything Iris has said this game, each with its move; picking one shows that position. */
export function IrisTimeline({
  history,
  current,
  onPick,
}: {
  history: readonly CoachRemark[]
  /** The ply on the board now, to mark the line about it. */
  current: number
  onPick: (ply: number) => void
}) {
  if (!history.length)
    return (
      <Text soft style={{ paddingVertical: 12 }}>
        Iris hasn’t said anything yet. She speaks up when a move matters.
      </Text>
    )
  return (
    <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 8 }}>
      {history.map((remark) => {
        const here = remark.ply === current
        return (
          <Pressable
            key={`${remark.ply}-${remark.line}`}
            accessibilityRole="button"
            accessibilityHint="Shows the board after this move"
            onPress={() => onPick(remark.ply)}
            style={({ pressed }) => ({
              flexDirection: "row",
              gap: 12,
              padding: 12,
              borderRadius: 14,
              borderWidth: 1,
              borderColor: here ? colors.brass : colors.line,
              backgroundColor: pressed ? colors.hover : colors.well,
            })}
          >
            <Iris mood={remark.mood} size={36} />
            <View style={{ flex: 1, gap: 2 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <Text variant="smallStrong">{moveLabel(remark)}</Text>
                {remark.tag ? (
                  <Text variant="label" color={TONE_COLOR[remark.tag.tone]}>
                    {remark.tag.text}
                  </Text>
                ) : null}
              </View>
              <Text variant="small" color={colors.inkSoft}>
                {emphasis(remark.line)}
              </Text>
            </View>
          </Pressable>
        )
      })}
    </ScrollView>
  )
}
