import { AUTO_NEXT_CHOICES, AUTO_NEXT_SECONDS } from "@chess/core"
import { errorText } from "@chess/sync"
import { useValue } from "@legendapp/state/react"
import { router } from "expo-router"
import { useState } from "react"
import { Alert, Switch, TextInput, View } from "react-native"
import { Iris } from "@/components/Iris"
import { Skeleton } from "@/components/Skeleton"
import { TabScreen } from "@/components/TabScreen"
import { ThemeMenu } from "@/components/ThemeMenu"
import { Button, Card, Chip, SyncBadge, Text } from "@/components/ui"
import { deepseekKeySaved$, setDeepseekKey } from "@/data/coach"
import { resultFor } from "@/data/games"
import { useAuth, useGames, useStreaks, useSyncStatus } from "@/data/hooks"
import { auth } from "@/data/library"
import { settings$ } from "@/data/settings"
import { colors, fonts } from "@/theme"

export default function You() {
  const state = useAuth()
  const status = useSyncStatus()
  const pace = useValue(settings$.pace)
  const haptics = useValue(settings$.haptics)
  const showTargets = useValue(settings$.showTargets)
  const autoNext = useValue(settings$.puzzleAutoNext) ?? AUTO_NEXT_SECONDS
  const coach = useValue(settings$.coach) !== false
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
    <TabScreen title="Profile" actions={<ThemeMenu />}>
      <Profile />

      <Card>
        <Text variant="heading">Account and sync</Text>
        <Text soft>Games, reviews and puzzles are saved here. Sign in to sync with desktop.</Text>
        {!auth ? (
          <Text variant="small" soft>
            Sync is unavailable in this version.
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
        <Text variant="heading">Iris</Text>
        <Toggle
          label="Watch my games and react"
          value={coach}
          onChange={(value) => settings$.coach.set(value)}
        />
        <DeepseekKey />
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

      <Card>
        <Text variant="heading">Puzzles</Text>
        <Text variant="smallStrong" soft>
          Next puzzle after solving
        </Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {AUTO_NEXT_CHOICES.map((choice) => (
            <Chip
              key={choice.seconds}
              label={choice.seconds ? `${choice.seconds}s` : choice.name}
              selected={autoNext === choice.seconds}
              onPress={() => settings$.puzzleAutoNext.set(choice.seconds)}
            />
          ))}
        </View>
        <Text variant="small" soft>
          How long a solved puzzle stays before the next one comes in. Off waits for you.
        </Text>
      </Card>

      <View style={{ alignItems: "center", gap: 6, paddingTop: 8 }}>
        <Iris mood="asleep" size={72} />
        <Text variant="small" soft style={{ textAlign: "center" }}>
          Stockfish 19 (lite), running on this phone. GPL v3.
        </Text>
      </View>
    </TabScreen>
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

/** The DeepSeek key: typed once, kept in the phone's keychain, never shown again. */
function DeepseekKey() {
  const saved = useValue(deepseekKeySaved$)
  const [draft, setDraft] = useState("")
  const save = () => {
    if (draft.trim()) void setDeepseekKey(draft).then(() => setDraft(""))
  }
  return (
    <View style={{ gap: 8 }}>
      <Text variant="smallStrong" soft>
        DeepSeek key
      </Text>
      {saved ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <Text style={{ flex: 1 }} color={colors.ok}>
            Saved in your phone’s keychain
          </Text>
          <Button title="Remove" kind="secondary" onPress={() => void setDeepseekKey(null)} />
        </View>
      ) : (
        <View style={{ flexDirection: "row", gap: 8 }}>
          <TextInput
            value={draft}
            onChangeText={setDraft}
            placeholder="sk-…"
            placeholderTextColor={colors.inkDim}
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="done"
            onSubmitEditing={save}
            accessibilityLabel="DeepSeek key"
            style={{
              flex: 1,
              minHeight: 48,
              borderRadius: 12,
              borderWidth: 1,
              borderColor: colors.lineStrong,
              backgroundColor: colors.sunk,
              color: colors.ink,
              paddingHorizontal: 14,
              fontFamily: fonts.regular,
              fontSize: 16,
            }}
          />
          <Button title="Save" kind="secondary" disabled={!draft.trim()} onPress={save} />
        </View>
      )}
      <Text variant="small" soft>
        With a key, Iris talks through DeepSeek: she sees the actual moves and says more. It’s only
        sent to DeepSeek. Without one, or offline, she uses her own lines.
      </Text>
    </View>
  )
}

/** Who's signed in, and their play in three numbers. */
function Profile() {
  const state = useAuth()
  const loaded = useGames()
  const games = loaded ?? []
  const streaks = useStreaks()
  const user = state.status === "signedIn" ? state.user : null
  const name = user?.name ?? user?.email ?? "Local player"
  const initial = name.trim().charAt(0).toUpperCase()
  const decided = games.filter((game) => game.player !== null)
  const won = decided.filter((game) => resultFor(game) === "won").length
  const stats = [
    { value: String(games.length), label: games.length === 1 ? "game" : "games" },
    { value: decided.length ? `${Math.round((won / decided.length) * 100)}%` : "–", label: "won" },
    { value: String(streaks.games.best), label: "best streak" },
  ]
  return (
    <View style={{ gap: 18 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
        <View
          style={{
            width: 56,
            height: 56,
            borderRadius: 28,
            backgroundColor: colors.brass,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Text style={{ fontFamily: fonts.heavy, fontSize: 24 }} color={colors.onBrass}>
            {initial}
          </Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text variant="heading" numberOfLines={1}>
            {name}
          </Text>
          <Text variant="small" soft>
            {user ? "Synced with your computer" : "Saved on this phone"}
          </Text>
        </View>
      </View>
      <View
        style={{
          flexDirection: "row",
          backgroundColor: colors.panel,
          paddingVertical: 16,
          borderRadius: 16,
        }}
      >
        {stats.map((stat) => (
          <View
            key={stat.label}
            style={{
              flex: 1,
              alignItems: "center",
              borderColor: colors.lineStrong,
              borderLeftWidth: stat === stats[0] ? 0 : 1,
            }}
          >
            {loaded ? (
              <Text style={{ fontFamily: fonts.heavy, fontSize: 26, lineHeight: 30 }}>
                {stat.value}
              </Text>
            ) : (
              <View style={{ height: 30, justifyContent: "center" }}>
                <Skeleton width={48} height={22} />
              </View>
            )}
            <Text variant="small" soft>
              {stat.label}
            </Text>
          </View>
        ))}
      </View>
      <View style={{ gap: 10 }}>
        <Text variant="heading">Last 7 days</Text>
        {(["games", "puzzles"] as const).map((key) => {
          const streak = streaks[key]
          return (
            <View key={key} style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
              <View style={{ flex: 1 }}>
                <Text variant="smallStrong">{key === "games" ? "Games" : "Puzzles"}</Text>
                <Text variant="label" soft>
                  {streak.current
                    ? `${streak.current} ${streak.current === 1 ? "day" : "days"} in a row`
                    : "No streak"}
                </Text>
              </View>
              {streak.week.map((day, i) => (
                <View
                  key={String(i - 6)}
                  accessible
                  accessibilityLabel={day.label + (day.done ? ", complete" : ", no activity")}
                  style={{ width: 22, alignItems: "center", gap: 3 }}
                >
                  <Text variant="label" color={day.today ? colors.brassHi : colors.inkFaint}>
                    {day.label}
                  </Text>
                  <View
                    style={{
                      width: 18,
                      height: 18,
                      borderRadius: 5,
                      borderWidth: 1,
                      backgroundColor: day.done ? colors.brass : colors.panel,
                      borderColor: day.done || day.today ? colors.brass : colors.lineStrong,
                    }}
                  />
                </View>
              ))}
            </View>
          )
        })}
      </View>
    </View>
  )
}
