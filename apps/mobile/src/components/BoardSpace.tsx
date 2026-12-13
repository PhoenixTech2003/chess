import { type ReactNode, useState } from "react"
import { View } from "react-native"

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
