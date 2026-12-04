import { errorText } from "@chess/sync"
import { useValue } from "@legendapp/state/react"
import { router } from "expo-router"
import { useState } from "react"
import { Alert, ScrollView, Switch, View } from "react-native"
import { Iris } from "@/components/Iris"
import { Button, Card, Chip, Screen, SyncBadge, Text } from "@/components/ui"
import { useAuth, useSyncStatus } from "@/data/hooks"
import { auth } from "@/data/library"
import { settings$ } from "@/data/settings"
import { colors } from "@/theme"

export default function You() {
  const state = useAuth()
  const status = useSyncStatus()
  const pace = useValue(settings$.pace)
  const haptics = useValue(settings$.haptics)
  const showTargets = useValue(settings$.showTargets)
  const [deleting, setDeleting] = useState(false)

  function deleteAccount() {
    Alert.alert(
      "Delete your account?",
      "The synced copy of your games, reviews and puzzles is deleted, and so is your sign-in. Each device keeps what it already has.",
      [
        { text: "Keep it", style: "cancel" },
        {
          text: "Delete account",
          style: "destructive",
          onPress: () => {
            setDeleting(true)
            auth
              ?.deleteAccount()
              .then(() => Alert.alert("Account deleted", "Your games stay on this phone."))
              .catch((failure: unknown) =>
                Alert.alert("Couldn’t delete the account", errorText(failure)),
              )
              .finally(() => setDeleting(false))
          },
        },
      ],
    )
  }

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={{ gap: 18, paddingBottom: 24 }}
        showsVerticalScrollIndicator={false}
      >
        <Text variant="title">You</Text>

        <Card>
          <Text variant="heading">Account and sync</Text>
          <Text soft>
            Your games, reviews and puzzle history are always saved on this phone. Signed in, they
            also sync with the desktop app.
          </Text>
          {!auth ? (
            <Text variant="small" soft>
              Sync isn’t set up in this build. Set EXPO_PUBLIC_CONVEX_URL to your Convex deployment
              to turn it on.
            </Text>
          ) : state.status === "signedIn" && state.user ? (
            <>
              <View style={{ gap: 2 }}>
                <Text variant="bodyStrong">{state.user.name ?? state.user.email}</Text>
                {state.user.name ? (
                  <Text variant="small" soft>
                    {state.user.email}
                  </Text>
                ) : null}
              </View>
              <SyncBadge status={status} />
              <View style={{ flexDirection: "row", gap: 8 }}>
                <Button
                  small
                  kind="secondary"
                  title="Sign out"
                  style={{ flex: 1 }}
                  onPress={() => void auth?.signOut()}
                />
                <Button
                  small
                  kind="danger"
                  title={deleting ? "Deleting…" : "Delete account"}
                  loading={deleting}
                  style={{ flex: 1 }}
                  onPress={deleteAccount}
                />
              </View>
            </>
          ) : (
            <Button title="Sign in to sync" icon="cloud" onPress={() => router.push("/sign-in")} />
          )}
        </Card>

        <Card>
          <Text variant="heading">Playing</Text>
          <Text variant="smallStrong" soft>
            Stockfish answers
          </Text>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <Chip
              label="Like a person"
              selected={pace === "natural"}
              onPress={() => settings$.pace.set("natural")}
            />
            <Chip
              label="At once"
              selected={pace === "instant"}
              onPress={() => settings$.pace.set("instant")}
            />
          </View>
          <Toggle
            label="Show where a piece can go"
            value={showTargets}
            onChange={(value) => settings$.showTargets.set(value)}
          />
          <Toggle
            label="Vibrate on moves"
            value={haptics}
            onChange={(value) => settings$.haptics.set(value)}
          />
        </Card>

        <View style={{ alignItems: "center", gap: 6, paddingTop: 8 }}>
          <Iris mood="asleep" size={72} />
          <Text variant="small" soft style={{ textAlign: "center" }}>
            Stockfish 19 (lite), running on this phone. GPL v3.
          </Text>
        </View>
      </ScrollView>
    </Screen>
  )
}

function Toggle({
  label,
  value,
  onChange,
}: {
  label: string
  value: boolean
  onChange: (value: boolean) => void
}) {
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        minHeight: 44,
      }}
    >
      <Text style={{ flex: 1 }}>{label}</Text>
      <Switch
        value={value}
        onValueChange={onChange}
        accessibilityLabel={label}
        trackColor={{ true: colors.brass, false: colors.lineStrong }}
        thumbColor={colors.ink}
      />
    </View>
  )
}
