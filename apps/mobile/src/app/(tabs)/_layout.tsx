import { Tabs } from "expo-router"
import { Pressable, View } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { Icon, type IconName } from "@/components/Icon"
import { Text } from "@/components/ui"
import { colors } from "@/theme"

const TABS: { name: string; label: string; icon: IconName }[] = [
  { name: "index", label: "Play", icon: "knight" },
  { name: "puzzles", label: "Puzzles", icon: "puzzle" },
  { name: "games", label: "Games", icon: "history" },
  { name: "you", label: "Profile", icon: "user" },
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
          flex: 1,
          minHeight: 54,
          justifyContent: "center",
        }}
      >
        <Icon name={item.icon} color={on ? colors.brassHi : colors.inkFaint} />
        <Text
          variant="label"
          color={on ? colors.brassHi : colors.inkFaint}
          style={{ fontSize: 12 }}
        >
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
        backgroundColor: colors.sunk,
        borderTopWidth: 1,
        borderColor: colors.lineStrong,
        paddingTop: 4,
        paddingBottom: Math.max(insets.bottom, 10),
        paddingHorizontal: 8,
      }}
    >
      {TABS.map(tab)}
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
