import { router, Tabs } from "expo-router"
import { Pressable, View } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { Icon, type IconName } from "@/components/Icon"
import { Text } from "@/components/ui"
import { colors } from "@/theme"

const TABS: { name: string; label: string; icon: IconName }[] = [
  { name: "index", label: "Home", icon: "home" },
  { name: "games", label: "Games", icon: "games" },
  { name: "puzzles", label: "Puzzles", icon: "puzzle" },
  { name: "you", label: "You", icon: "user" },
]

function TabBar({
  state,
  navigateToTab,
}: {
  state: { index: number; routes: { name: string; key: string }[] }
  navigateToTab: (routeKey: string) => void
}) {
  const insets = useSafeAreaInsets()
  const active = state.routes[state.index]?.name

  const tab = (item: (typeof TABS)[number]) => {
    const on = active === item.name
    return (
      <Pressable
        key={item.name}
        accessibilityRole="tab"
        accessibilityState={{ selected: on }}
        accessibilityLabel={item.label}
        onPress={() => {
          const route = state.routes.find((r) => r.name === item.name)
          if (route) navigateToTab(route.key)
        }}
        style={{
          alignItems: "center",
          gap: 3,
          minWidth: 60,
          minHeight: 48,
          justifyContent: "center",
        }}
      >
        <Icon name={item.icon} color={on ? colors.brass : colors.inkDim} />
        <Text variant="label" color={on ? colors.ink : colors.inkDim} style={{ fontSize: 12 }}>
          {item.label}
        </Text>
      </Pressable>
    )
  }

  return (
    <View
      style={{
        flexDirection: "row",
        justifyContent: "space-around",
        alignItems: "center",
        backgroundColor: colors.panel,
        borderTopWidth: 1,
        borderColor: colors.line,
        paddingTop: 8,
        paddingBottom: Math.max(insets.bottom, 10),
        paddingHorizontal: 8,
      }}
    >
      {TABS.slice(0, 2).map(tab)}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Play a game"
        onPress={() => router.push("/new-game")}
        style={({ pressed }) => ({
          width: 58,
          height: 58,
          borderRadius: 29,
          backgroundColor: pressed ? colors.brassHi : colors.brass,
          alignItems: "center",
          justifyContent: "center",
          marginTop: -22,
          borderWidth: 4,
          borderColor: colors.ground,
        })}
      >
        <Icon name="play" size={26} color={colors.onBrass} filled />
      </Pressable>
      {TABS.slice(2).map(tab)}
    </View>
  )
}

export default function TabsLayout() {
  return (
    <Tabs screenOptions={{ headerShown: false }} tabBar={(props) => <TabBar {...props} />}>
      {TABS.map((item) => (
        <Tabs.Screen key={item.name} name={item.name} options={{ title: item.label }} />
      ))}
    </Tabs>
  )
}
