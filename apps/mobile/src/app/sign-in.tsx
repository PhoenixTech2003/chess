import { errorText } from "@chess/sync"
import { router } from "expo-router"
import { type ComponentRef, useEffect, useRef, useState } from "react"
import { KeyboardAvoidingView, Pressable, TextInput, View } from "react-native"
import { Iris } from "@/components/Iris"
import { Button, IconButton, Screen, Text } from "@/components/ui"
import { auth } from "@/data/library"
import { colors, fonts } from "@/theme"

/** Seconds before another code can be sent. */
const RESEND_AFTER = 30
const LENGTH = 6

const input = {
  minHeight: 54,
  borderRadius: 12,
  borderWidth: 1,
  borderColor: colors.lineStrong,
  backgroundColor: colors.sunk,
  paddingHorizontal: 14,
  color: colors.ink,
  fontFamily: fonts.regular,
  fontSize: 17,
} as const

/** Signing in with an emailed six-digit code: no password to make or forget. */
export default function SignIn() {
  const [step, setStep] = useState<"email" | "code">("email")
  const [email, setEmail] = useState("")
  const [code, setCode] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [wait, setWait] = useState(0)

  useEffect(() => {
    if (wait <= 0) return
    const timer = setTimeout(() => setWait(wait - 1), 1000)
    return () => clearTimeout(timer)
  }, [wait])

  if (!auth) return null
  const session = auth

  async function sendCode() {
    setBusy(true)
    setError(null)
    try {
      await session.sendCode(email)
      setStep("code")
      setCode("")
      setWait(RESEND_AFTER)
    } catch (failure) {
      setError(errorText(failure))
    } finally {
      setBusy(false)
    }
  }

  async function verify(value: string) {
    if (value.length < LENGTH || busy) return
    setBusy(true)
    setError(null)
    try {
      // Signed in, this screen's route closes by itself (it's only there while signed out).
      await session.verifyCode(email, value)
    } catch (failure) {
      setError(errorText(failure))
      setCode("")
    } finally {
      setBusy(false)
    }
  }

  return (
    <Screen edges={["top", "bottom"]}>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1, gap: 18 }}>
        <View style={{ flexDirection: "row", justifyContent: "flex-end" }}>
          <IconButton name="close" label="Close" onPress={() => router.back()} plain />
        </View>
        <Iris mood={error ? "disappointed" : step === "code" ? "thinking" : "neutral"} size={88} />
        <Text variant="title">{step === "email" ? "Sync your games" : "Check your email"}</Text>
        {step === "email" ? (
          <>
            <Text soft>
              Sign in to keep your games, reviews and puzzles on your phone and computer. We’ll
              email you a six-digit code, no password needed.
            </Text>
            <TextInput
              value={email}
              onChangeText={(value) => {
                setEmail(value)
                setError(null)
              }}
              placeholder="you@example.com"
              placeholderTextColor={colors.inkDim}
              keyboardType="email-address"
              textContentType="emailAddress"
              autoComplete="email"
              autoCapitalize="none"
              autoCorrect={false}
              autoFocus
              editable={!busy}
              returnKeyType="send"
              onSubmitEditing={() => email.trim() && void sendCode()}
              accessibilityLabel="Email"
              style={[input, error ? { borderColor: colors.danger } : null]}
            />
            {error ? <Text color={colors.danger}>{error}</Text> : null}
            <Button
              title={busy ? "Sending…" : "Email me a code"}
              loading={busy}
              disabled={!email.trim()}
              onPress={() => void sendCode()}
            />
          </>
        ) : (
          <>
            <Text soft>
              We sent a code to <Text variant="bodyStrong">{email.trim()}</Text>. It works for 10
              minutes.
            </Text>
            <CodeInput
              value={code}
              disabled={busy}
              invalid={!!error}
              onChange={(value) => {
                setCode(value)
                setError(null)
                if (value.length === LENGTH) void verify(value)
              }}
            />
            {error ? <Text color={colors.danger}>{error}</Text> : null}
            <Button
              title={busy ? "Signing in…" : "Sign in"}
              loading={busy}
              disabled={code.length < LENGTH}
              onPress={() => void verify(code)}
            />
            <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
              <Button
                small
                kind="ghost"
                title="Different email"
                disabled={busy}
                onPress={() => setStep("email")}
              />
              <Button
                small
                kind="ghost"
                title={wait > 0 ? `New code in ${wait}s` : "Send a new code"}
                disabled={busy || wait > 0}
                onPress={() => void sendCode()}
              />
            </View>
          </>
        )}
      </KeyboardAvoidingView>
    </Screen>
  )
}

/** Six boxes over one hidden field, so the phone can fill the code in from the email or SMS bar. */
function CodeInput({
  value,
  disabled,
  invalid,
  onChange,
}: {
  value: string
  disabled: boolean
  invalid: boolean
  onChange: (value: string) => void
}) {
  const ref = useRef<ComponentRef<typeof TextInput>>(null)
  const [focused, setFocused] = useState(true)
  return (
    <Pressable accessibilityLabel="Code" onPress={() => ref.current?.focus()}>
      <View style={{ flexDirection: "row", gap: 8 }}>
        {Array.from({ length: LENGTH }, (_, index) => {
          const active = focused && index === Math.min(value.length, LENGTH - 1)
          return (
            <View
              // biome-ignore lint/suspicious/noArrayIndexKey: the boxes are fixed
              key={index}
              style={{
                flex: 1,
                height: 60,
                borderRadius: 12,
                borderWidth: active ? 2 : 1,
                borderColor: invalid ? colors.danger : active ? colors.brass : colors.lineStrong,
                backgroundColor: colors.sunk,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Text style={{ fontFamily: fonts.bold, fontSize: 26 }}>{value[index] ?? ""}</Text>
            </View>
          )
        })}
      </View>
      <TextInput
        ref={ref}
        value={value}
        onChangeText={(text) => onChange(text.replace(/\D/g, "").slice(0, LENGTH))}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="one-time-code"
        maxLength={LENGTH}
        autoFocus
        editable={!disabled}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        caretHidden
        style={{ position: "absolute", inset: 0, opacity: 0.01, color: "transparent" }}
      />
    </Pressable>
  )
}
