import type { ReactNode } from "react"
import {
  FlatList,
  type FlatListProps,
  Image,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"
import { colors, fonts } from "@/theme"
import { Icon } from "./Icon"
import { IconButton, Text } from "./ui"

type ListProps<T> = Pick<
  FlatListProps<T>,
  "data" | "renderItem" | "keyExtractor" | "ListEmptyComponent"
>

export function TabScreen<T>({
  title,
  actions,
  toolbar,
  list,
  children,
}: {
  title: string
  actions?: ReactNode
  toolbar?: ReactNode
  list?: ListProps<T>
  children?: ReactNode
}) {
  const scrollProps = {
    keyboardShouldPersistTaps: "handled" as const,
    keyboardDismissMode: "on-drag" as const,
    showsVerticalScrollIndicator: false,
    contentContainerStyle: {
      paddingVertical: 16,
      paddingHorizontal: 20,
      gap: list ? 10 : 18,
    },
    style: { flex: 1 },
  }

  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: colors.ground }}>
      <View style={styles.header}>
        <View style={styles.row}>
          <Text accessibilityRole="header" variant="display" style={{ flex: 1, letterSpacing: -1 }}>
            {title}
          </Text>
          {actions}
        </View>
        {toolbar}
      </View>
      {list ? (
        <FlatList {...list} {...scrollProps} />
      ) : (
        <ScrollView {...scrollProps}>{children}</ScrollView>
      )}
    </SafeAreaView>
  )
}

export function Logo({ size = 30 }: { size?: number }) {
  return <Image source={require("../../assets/knight.png")} style={{ width: size, height: size }} />
}

/** A search box, with a button to clear it. */
export function SearchField({
  value,
  onChange,
  placeholder,
  onSubmit,
}: {
  value: string
  onChange: (value: string) => void
  placeholder: string
  onSubmit?: () => void
}) {
  return (
    <View style={styles.search}>
      <Icon name="search" size={18} color={colors.inkDim} />
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={colors.inkDim}
        accessibilityLabel={placeholder}
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="search"
        onSubmitEditing={onSubmit}
        style={styles.searchInput}
      />
      {value ? (
        <IconButton
          name="close"
          label="Clear search"
          size={36}
          plain
          onPress={() => onChange("")}
        />
      ) : null}
    </View>
  )
}

/** A row of chips that scrolls sideways, edge to edge, when it doesn't fit. */
export function ChipRow({ children }: { children: ReactNode }) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      style={{ flexGrow: 0, marginHorizontal: -20 }}
      contentContainerStyle={{ gap: 8, paddingHorizontal: 20 }}
    >
      {children}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 14,
    gap: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: colors.lineStrong,
  },
  row: { minHeight: 46, flexDirection: "row", alignItems: "center", gap: 8 },
  search: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minHeight: 46,
    paddingLeft: 14,
    paddingRight: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    backgroundColor: colors.sunk,
  },
  searchInput: {
    flex: 1,
    minHeight: 44,
    color: colors.ink,
    fontFamily: fonts.regular,
    fontSize: 16,
  },
})
