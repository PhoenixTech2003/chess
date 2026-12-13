import { type ReactNode, useState } from "react"
import { useWindowDimensions, View } from "react-native"
import { colors } from "@/theme"

/** Use the window rather than the device type so split screen also fits. */
export function useBoardLayout() {
  const { width, height } = useWindowDimensions()
  const wide = width >= 740 && width > height
  return { width, height, wide }
}

/** Keep the board mounted as the header and controls move into the side panel. */
export function BoardLayout({
  before,
  board,
  children,
  gap = 6,
}: {
  before: ReactNode
  board: ReactNode
  children: ReactNode
  gap?: number
}) {
  const { wide, width, height } = useBoardLayout()
  const panel = Math.max(328, Math.min(420, width - height - 36))
  return (
    <View style={{ flex: 1, flexDirection: wide ? "row" : "column", gap: wide ? 16 : gap }}>
      {!wide && before}
      <View style={{ flex: 1, minWidth: 0, minHeight: 0, overflow: "hidden" }}>{board}</View>
      <View
        style={
          wide
            ? {
                width: panel,
                paddingHorizontal: 12,
                paddingTop: 8,
                gap: height < 620 ? 8 : 16,
                backgroundColor: colors.well,
                borderRadius: 18,
                overflow: "hidden",
              }
            : { gap }
        }
      >
        {wide && before}
        {children}
      </View>
    </View>
  )
}

/** Fit the board between its actual neighbours, including safe areas and scaled text. */
export function BoardSpace({ children }: { children: (size: number) => ReactNode }) {
  const [size, setSize] = useState(0)
  return (
    <View
      style={{ flex: 1, alignItems: "center", justifyContent: "center", minHeight: 0 }}
      onLayout={({ nativeEvent: { layout } }) =>
        setSize(Math.floor(Math.min(layout.width, layout.height)))
      }
    >
      {size > 0 ? children(size) : null}
    </View>
  )
}
