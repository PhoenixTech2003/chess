import {
  Archivo_400Regular,
  Archivo_500Medium,
  Archivo_600SemiBold,
  Archivo_700Bold,
  Archivo_800ExtraBold,
} from "@expo-google-fonts/archivo"
import { NotoSansSymbols2_400Regular } from "@expo-google-fonts/noto-sans-symbols-2"
import { useFonts } from "expo-font"
import { DarkTheme, type ErrorBoundaryProps, Stack, ThemeProvider } from "expo-router"
import * as SplashScreen from "expo-splash-screen"
import { StatusBar } from "expo-status-bar"
import * as SystemUI from "expo-system-ui"
import { useEffect } from "react"
import { View } from "react-native"
import { GestureHandlerRootView } from "react-native-gesture-handler"
import { UpdateBanner } from "@/components/UpdateBanner"
import { Button, Text } from "@/components/ui"
import { useAuth } from "@/data/hooks"
import { auth } from "@/data/library"
import { EngineHost } from "@/engine/host"
import { colors } from "@/theme"

SplashScreen.preventAutoHideAsync().catch(() => {})
SystemUI.setBackgroundColorAsync(colors.ground).catch(() => {})

const theme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: colors.ground,
    card: colors.ground,
    primary: colors.brass,
    text: colors.ink,
    border: colors.line,
  },
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Archivo_400Regular,
    Archivo_500Medium,
    Archivo_600SemiBold,
    Archivo_700Bold,
    Archivo_800ExtraBold,
    NotoSansSymbols2_400Regular,
  })
  const { status } = useAuth()
  const ready = (fontsLoaded || !!fontError) && status !== "loading"

  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {})
  }, [ready])
  if (!ready) return null

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.ground }}>
      <ThemeProvider value={theme}>
        <StatusBar style="light" />
        <Stack
          screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.ground } }}
        >
          <Stack.Screen name="(tabs)" />
          <Stack.Screen
            name="new-game"
            options={{
              presentation: "formSheet",
              sheetAllowedDetents: [0.85],
              sheetGrabberVisible: true,
            }}
          />
          <Stack.Screen name="game" options={{ gestureEnabled: false }} />
          <Stack.Screen name="games/[id]" />
          <Stack.Screen name="puzzles/[kind]" />
          <Stack.Protected guard={!!auth && status === "signedOut"}>
            <Stack.Screen name="sign-in" options={{ presentation: "modal" }} />
          </Stack.Protected>
        </Stack>
        <EngineHost />
        <UpdateBanner />
      </ThemeProvider>
    </GestureHandlerRootView>
  )
}

/** Anything that throws while rendering shows this instead of closing the app. */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  useEffect(() => {
    SplashScreen.hideAsync().catch(() => {})
  }, [])
  return (
    <View
      style={{
        flex: 1,
        backgroundColor: colors.ground,
        justifyContent: "center",
        padding: 24,
        gap: 16,
      }}
    >
      <Text variant="title">Something went wrong</Text>
      <Text soft>{error.message}</Text>
      <Button title="Try again" onPress={() => void retry()} />
    </View>
  )
}
