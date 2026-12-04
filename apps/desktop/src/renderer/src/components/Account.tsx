import { errorText, type SyncStatus } from "@chess/sync"
import {
  AlertDialog,
  AlertDialogBackdrop,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@ui-sdk/react/alert-dialog"
import { Button } from "@ui-sdk/react/button"
import {
  Dialog,
  DialogBackdrop,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@ui-sdk/react/dialog"
import { Field, FieldError, FieldLabel } from "@ui-sdk/react/field"
import { Input } from "@ui-sdk/react/input"
import { OTPInput, OTPInputGroup, OTPInputSlot } from "@ui-sdk/react/otp-input"
import { toast } from "@ui-sdk/react/toast"
import { type FormEvent, useEffect, useState } from "react"
import { useAuth, useSyncStatus } from "../data/hooks"
import { auth } from "../data/library"
import { secondaryButton } from "./styles"

const brassButton =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-[10px] bg-brass px-5 text-[15px] font-bold text-on-brass hover:bg-brass-hi disabled:opacity-50"
const linkButton =
  "min-h-11 rounded-lg px-2 text-[15px] font-semibold text-ink-muted hover:bg-hover hover:text-ink disabled:opacity-50"

/** Seconds before another code can be sent. */
const RESEND_AFTER = 30

/**
 * Signing in with an emailed six-digit code: no password to make or forget. The trigger is the
 * button that opens it.
 */
export function SignInDialog({ label = "Sign in to sync", quiet = false }) {
  const [open, setOpen] = useState(false)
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

  function reset(next: boolean) {
    setOpen(next)
    if (next) return
    setStep("email")
    setCode("")
    setError(null)
  }

  async function sendCode(event?: FormEvent) {
    event?.preventDefault()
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

  async function verify(value = code) {
    if (value.length < 6 || busy) return
    setBusy(true)
    setError(null)
    try {
      await session.verifyCode(email, value)
      reset(false)
      toast("You’re signed in", { description: "Your games now sync between your devices." })
    } catch (failure) {
      setError(errorText(failure))
      setCode("")
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !busy && reset(next)}>
      <DialogTrigger className={quiet ? secondaryButton : brassButton}>{label}</DialogTrigger>
      <DialogBackdrop className="popup fixed inset-0 bg-[rgb(10_13_20/0.72)]" />
      <DialogContent className="popup fixed top-1/2 left-1/2 m-0 flex w-[440px] max-w-[calc(100vw-48px)] -translate-1/2 flex-col gap-5 rounded-2xl border border-line-strong bg-panel p-7 text-ink shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div className="flex flex-col gap-1.5">
            <DialogTitle className="m-0 text-[22px] font-[750]">
              {step === "email" ? "Sync your games" : "Check your email"}
            </DialogTitle>
            <DialogDescription className="m-0 text-[15px] leading-normal text-ink-soft">
              {step === "email" ? (
                "Sign in to keep your games, reviews and puzzles on all your devices. We’ll email you a six-digit code, no password needed."
              ) : (
                <>
                  We sent a code to <span className="font-semibold text-ink">{email.trim()}</span>.
                  It works for 10 minutes.
                </>
              )}
            </DialogDescription>
          </div>
          <DialogClose
            aria-label="Close"
            disabled={busy}
            className="flex size-11 shrink-0 items-center justify-center rounded-[10px] text-ink-muted hover:bg-hover"
          >
            <svg
              aria-hidden="true"
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            >
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </DialogClose>
        </div>

        {step === "email" ? (
          <form onSubmit={sendCode} className="flex flex-col gap-4">
            <Field invalid={!!error} className="flex flex-col gap-2">
              <FieldLabel className="text-[15px] font-semibold">Email</FieldLabel>
              <Input
                type="email"
                value={email}
                onChange={(event) => setEmail(event.currentTarget.value)}
                autoComplete="email"
                autoFocus
                required
                spellCheck={false}
                placeholder="you@example.com"
                className="min-h-12 rounded-[10px] border border-line-strong bg-sunk px-3.5 text-base text-ink placeholder:text-ink-dim data-invalid:border-[#f0a097]"
              />
              <FieldError match className="text-sm text-[#f0a097]">
                {error}
              </FieldError>
            </Field>
            <Button type="submit" className={brassButton} disabled={busy || !email.trim()}>
              {busy ? "Sending…" : "Email me a code"}
            </Button>
          </form>
        ) : (
          <form
            onSubmit={(event) => {
              event.preventDefault()
              void verify()
            }}
            className="flex flex-col gap-4"
          >
            <Field invalid={!!error} className="flex flex-col gap-2">
              <FieldLabel className="text-[15px] font-semibold">Code</FieldLabel>
              <OTPInput
                value={code}
                onValueChange={(value) => {
                  setCode(value)
                  setError(null)
                }}
                onValueCommit={(value) => void verify(value)}
                maxLength={6}
                autoFocus
                disabled={busy}
              >
                <OTPInputGroup className="grid grid-cols-6 gap-2">
                  {[0, 1, 2, 3, 4, 5].map((index) => (
                    <OTPInputSlot
                      key={index}
                      index={index}
                      className="relative flex h-14 items-center justify-center rounded-[10px] border border-line-strong bg-sunk text-2xl font-bold tabular-nums data-active:border-brass data-fake-caret:after:h-6 data-fake-caret:after:w-0.5 data-fake-caret:after:animate-pulse data-fake-caret:after:bg-ink data-fake-caret:after:content-['']"
                    />
                  ))}
                </OTPInputGroup>
              </OTPInput>
              <FieldError match className="text-sm text-[#f0a097]">
                {error}
              </FieldError>
            </Field>
            <Button type="submit" className={brassButton} disabled={busy || code.length < 6}>
              {busy ? "Signing in…" : "Sign in"}
            </Button>
            <div className="flex items-center justify-between gap-2">
              <Button
                className={linkButton}
                disabled={busy}
                onClick={() => {
                  setStep("email")
                  setError(null)
                }}
              >
                Use a different email
              </Button>
              <Button
                className={linkButton}
                disabled={busy || wait > 0}
                onClick={() => void sendCode()}
              >
                {wait > 0 ? `Send a new code in ${wait}s` : "Send a new code"}
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}

/** The Settings section: who's signed in, whether syncing is live, and the way out. */
export function AccountSection() {
  const state = useAuth()
  const status = useSyncStatus()
  return (
    <section aria-labelledby="account-title" className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h2 id="account-title" className="m-0 text-xl font-bold">
          Account and sync
        </h2>
        <p className="m-0 text-[15px] text-ink-faint">
          Your games, reviews and puzzle history are always saved on this computer. Signed in, they
          also sync to your other devices.
        </p>
      </div>
      {!auth ? (
        <p className="m-0 rounded-xl border border-dashed border-line-strong p-4 text-[15px] text-ink-soft">
          Sync isn’t set up in this copy of the app. Set VITE_CONVEX_URL to your Convex deployment
          to turn it on.
        </p>
      ) : state.status === "signedIn" && state.user ? (
        <div className="flex flex-col gap-4 rounded-xl border border-line bg-well p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-col gap-0.5">
              <span className="text-[15px] font-semibold">
                {state.user.name ?? state.user.email}
              </span>
              {state.user.name && (
                <span className="text-sm text-ink-faint">{state.user.email}</span>
              )}
            </div>
            <SyncBadge status={status} />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button className={secondaryButton} onClick={() => void auth?.signOut()}>
              Sign out
            </Button>
            <DeleteAccount />
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-line bg-well p-4">
          <p className="m-0 max-w-[48ch] text-[15px] text-ink-soft">
            Sign in with your email to back up your library and pick up on your phone.
          </p>
          <SignInDialog label="Sign in" />
        </div>
      )}
    </section>
  )
}

const BADGE: Record<SyncStatus, { text: string; tone: string; dot: string }> = {
  synced: { text: "Synced", tone: "bg-[#2e4a3b] text-[#9ed3b4]", dot: "bg-[#9ed3b4]" },
  syncing: { text: "Syncing…", tone: "bg-[#3b3524] text-brass-hi", dot: "bg-brass animate-pulse" },
  offline: {
    text: "Offline, will sync later",
    tone: "bg-line-strong text-ink-soft",
    dot: "bg-ink-faint",
  },
}

export function SyncBadge({ status }: { status: SyncStatus }) {
  const badge = BADGE[status]
  return (
    <span
      role="status"
      className={`inline-flex min-h-7 items-center gap-2 rounded-full px-3 text-[13px] font-semibold ${badge.tone}`}
    >
      <span aria-hidden="true" className={`size-2 rounded-full ${badge.dot}`} />
      {badge.text}
    </span>
  )
}

function DeleteAccount() {
  const [busy, setBusy] = useState(false)
  return (
    <AlertDialog
      onOpenChange={(open, details) => {
        if (open || details.returnValue !== "delete" || !auth) return
        setBusy(true)
        auth
          .deleteAccount()
          .then(() =>
            toast("Account deleted", { description: "Your games stay on this computer." }),
          )
          .catch((failure: unknown) =>
            toast("Couldn’t delete the account", { description: errorText(failure) }),
          )
          .finally(() => setBusy(false))
      }}
    >
      <AlertDialogTrigger className={secondaryButton} disabled={busy}>
        {busy ? "Deleting…" : "Delete account"}
      </AlertDialogTrigger>
      <AlertDialogBackdrop className="popup fixed inset-0 bg-[rgb(10_14_22/0.6)]" />
      <AlertDialogContent className="popup fixed top-1/2 left-1/2 m-0 w-[420px] -translate-1/2 rounded-2xl border border-line-strong bg-panel p-6 text-ink shadow-2xl">
        <AlertDialogTitle className="m-0 text-xl font-bold">Delete your account?</AlertDialogTitle>
        <AlertDialogDescription className="mt-2 mb-6 text-[15px] leading-normal text-ink-muted">
          The synced copy of your games, reviews and puzzles is deleted, and so is your sign-in.
          Each device keeps what it already has.
        </AlertDialogDescription>
        <div className="flex justify-end gap-2">
          <AlertDialogClose className={secondaryButton}>Keep it</AlertDialogClose>
          <AlertDialogClose
            value="delete"
            className="inline-flex min-h-12 items-center rounded-[10px] bg-danger px-4 text-[15px] font-bold text-ink hover:opacity-90"
          >
            Delete account
          </AlertDialogClose>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  )
}
