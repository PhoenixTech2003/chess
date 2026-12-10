import { AUTO_NEXT_CHOICES } from "@chess/core"
import { Button } from "@ui-sdk/react/button"
import { Field, FieldDescription, FieldLabel } from "@ui-sdk/react/field"
import { Input } from "@ui-sdk/react/input"
import { Radio, RadioGroup, RadioIndicator } from "@ui-sdk/react/radio"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@ui-sdk/react/select"
import { Switch, SwitchThumb } from "@ui-sdk/react/switch"
import { useEffect, useState } from "react"
import type {
  BoardTheme,
  CoachModel,
  DeepseekKeyStatus,
  EngineStatus,
  IrisVoice,
  Settings,
} from "../../../shared/api"
import { AccountSection } from "../components/Account"
import { Rail } from "../components/AppHeader"
import { secondaryButton } from "../components/styles"
import { useSettings } from "../settings"

const THEMES: { value: BoardTheme; name: string; light: string; dark: string }[] = [
  { value: "steel", name: "Steel", light: "#c9d0db", dark: "#6b7b98" },
  { value: "walnut", name: "Walnut", light: "#e6cfa6", dark: "#9a6b45" },
  { value: "moss", name: "Moss", light: "#d8ddc4", dark: "#6f8560" },
  { value: "graphite", name: "Graphite", light: "#c3c6cb", dark: "#575c66" },
]

type Toggleable =
  | "showCoordinates"
  | "highlightLastMove"
  | "showLegalMoves"
  | "boardSounds"
  | "confirmResign"

const TOGGLES: { key: Toggleable; name: string; hint: string }[] = [
  {
    key: "showCoordinates",
    name: "Show coordinates",
    hint: "Letters and numbers along the edge of the board.",
  },
  {
    key: "highlightLastMove",
    name: "Highlight the last move",
    hint: "Tints the squares a piece moved from and to.",
  },
  {
    key: "showLegalMoves",
    name: "Show where a piece can go",
    hint: "Dots appear on legal squares when you pick up a piece.",
  },
  {
    key: "boardSounds",
    name: "Sounds",
    hint: "A knock for each move, harder for captures, a chime for promotions and the end.",
  },
  {
    key: "confirmResign",
    name: "Confirm before resigning",
    hint: "Asks once more so a stray click doesn’t end the game.",
  },
]

const fieldClass = "flex min-w-0 flex-col gap-2"
const labelClass = "text-[15px] font-semibold"
const controlClass =
  "min-h-12 w-full rounded-[10px] border border-[#3a4560] bg-sunk px-3.5 text-[15px] text-ink"

export function SettingsScreen() {
  const { settings, update } = useSettings()
  const [path, setPath] = useState(settings.enginePath)
  const [status, setStatus] = useState<EngineStatus | null>(null)

  // biome-ignore lint/correctness/useExhaustiveDependencies: a new path restarts the engine, so check it again
  useEffect(() => {
    let current = true
    setStatus(null)
    window.api.engine.status().then((next) => current && setStatus(next))
    return () => {
      current = false
    }
  }, [settings.enginePath])

  async function choose() {
    const chosen = await window.api.engine.chooseBinary()
    if (chosen) {
      setPath(chosen)
      await update({ enginePath: chosen })
    }
  }

  return (
    <div className="flex min-h-screen flex-col pl-22">
      <Rail current="settings" />

      <main className="mx-auto flex w-full max-w-[820px] flex-col gap-12 px-10 pt-9 pb-16">
        <h1 className="m-0 text-[32px] font-[750] [font-stretch:112%]">Settings</h1>
        <AccountSection />

        <section aria-labelledby="engine-title" className="flex flex-col gap-5">
          <div className="flex flex-col gap-1">
            <h2 id="engine-title" className="m-0 text-xl font-bold">
              Engine
            </h2>
            <p className="m-0 text-[15px] text-ink-faint">
              Chess runs the Stockfish program installed on this computer.
            </p>
          </div>

          <Field className={fieldClass}>
            <FieldLabel className={labelClass}>Stockfish location</FieldLabel>
            <div className="flex flex-wrap gap-2">
              <Input
                value={path}
                onChange={(event) => setPath(event.currentTarget.value)}
                onBlur={() =>
                  path.trim() && path !== settings.enginePath && update({ enginePath: path.trim() })
                }
                spellCheck={false}
                className={`${controlClass} flex-[1_1_320px] font-[inherit]`}
              />
              <Button className={secondaryButton} onClick={choose}>
                Choose file
              </Button>
            </div>
            <FieldDescription className="text-sm text-ink-faint">
              A full path, or a command on your PATH like stockfish. On Fedora, install it with sudo
              dnf install stockfish.
            </FieldDescription>
            <p role="status" className="m-0 flex items-center gap-2 text-sm">
              {status === null && <span className="text-ink-faint">Checking Stockfish…</span>}
              {status?.ok && (
                <span className="flex items-center gap-2 text-ok">
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M20 6 9 17l-5-5" />
                  </svg>
                  {status.name} is ready.
                </span>
              )}
              {status && !status.ok && <span className="text-danger">{status.message}</span>}
            </p>
          </Field>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <SettingSelect
              label="CPU threads"
              value={String(settings.threads)}
              items={["1", "2", "4", "8"].map((value) => ({ value, label: value }))}
              onChange={(value) => update({ threads: Number(value) })}
            />
            <SettingSelect
              label="Memory"
              value={String(settings.hashMb)}
              items={["64", "128", "256", "512"].map((value) => ({ value, label: `${value} MB` }))}
              onChange={(value) => update({ hashMb: Number(value) })}
            />
            <SettingSelect
              label="Stockfish replies"
              value={settings.pace}
              items={[
                { value: "natural", label: "At a natural pace" },
                { value: "instant", label: "Instantly" },
              ]}
              onChange={(value) => update({ pace: value as Settings["pace"] })}
            />
          </div>
          <p className="m-0 -mt-2 text-sm text-ink-faint">
            Threads and memory apply from the next game.
          </p>
        </section>

        <section aria-labelledby="board-title" className="flex flex-col gap-5">
          <h2 id="board-title" className="m-0 text-xl font-bold">
            Board
          </h2>

          <Field className={fieldClass}>
            <FieldLabel className={labelClass}>Colours</FieldLabel>
            <RadioGroup
              value={settings.boardTheme}
              onValueChange={(value) => value && update({ boardTheme: value as BoardTheme })}
              className="grid grid-cols-2 gap-3 sm:grid-cols-4"
            >
              {THEMES.map((theme) => (
                <label
                  key={theme.value}
                  className="flex cursor-pointer flex-col gap-2.5 rounded-xl border-2 border-line bg-well p-2.5 text-[15px] font-semibold has-data-checked:border-brass has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brass"
                >
                  <span
                    aria-hidden="true"
                    className="grid aspect-[2/1] w-full grid-cols-4 overflow-hidden rounded-md"
                  >
                    {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
                      <span
                        key={i}
                        style={{
                          background: (i + Math.floor(i / 4)) % 2 ? theme.dark : theme.light,
                        }}
                      />
                    ))}
                  </span>
                  <span className="flex items-center gap-2">
                    <Radio
                      value={theme.value}
                      className="flex size-[18px] items-center justify-center rounded-full border-2 border-ink-faint data-checked:border-brass focus-visible:outline-none"
                    >
                      <RadioIndicator className="size-2 rounded-full bg-brass" />
                    </Radio>
                    {theme.name}
                  </span>
                </label>
              ))}
            </RadioGroup>
          </Field>

          <div className="flex flex-col overflow-hidden rounded-xl border border-line">
            {TOGGLES.map((toggle) => (
              <label
                key={toggle.key}
                className="flex min-h-16 cursor-pointer items-center justify-between gap-6 border-b border-line bg-well px-[18px] py-2.5 last:border-b-0"
              >
                <span className="flex flex-col gap-0.5">
                  <span className="text-base font-semibold">{toggle.name}</span>
                  <span className="text-sm text-ink-faint">{toggle.hint}</span>
                </span>
                <Switch
                  checked={settings[toggle.key]}
                  onCheckedChange={(checked) => update({ [toggle.key]: checked })}
                  className="relative h-7 w-12 shrink-0 rounded-full bg-line-strong transition-colors data-checked:bg-brass motion-reduce:transition-none"
                >
                  <SwitchThumb className="absolute top-1 left-1 size-5 rounded-full bg-ink transition-transform data-checked:translate-x-5 data-checked:bg-on-brass motion-reduce:transition-none" />
                </Switch>
              </label>
            ))}
          </div>
        </section>

        <section aria-labelledby="puzzles-title" className="flex flex-col gap-5">
          <h2 id="puzzles-title" className="m-0 text-xl font-bold">
            Puzzles
          </h2>
          <div className="flex flex-col gap-2">
            <SettingSelect
              label="Next puzzle after solving"
              value={String(settings.puzzleAutoNext)}
              items={AUTO_NEXT_CHOICES.map((choice) => ({
                value: String(choice.seconds),
                label: choice.name,
              }))}
              onChange={(value) => update({ puzzleAutoNext: Number(value) })}
            />
            <p className="m-0 text-sm text-ink-faint">
              How long a solved puzzle stays on the board before the next one comes in. Off waits
              for you to press Next.
            </p>
          </div>
        </section>

        <section aria-labelledby="coach-title" className="flex flex-col gap-5">
          <h2 id="coach-title" className="m-0 text-xl font-bold">
            Coach
          </h2>
          <label className="flex min-h-16 cursor-pointer items-center justify-between gap-6 rounded-xl border border-line bg-well px-[18px] py-2.5">
            <span className="flex flex-col gap-0.5">
              <span className="text-base font-semibold">Play with Iris</span>
              <span className="text-sm text-ink-faint">
                She reacts to each move, and the board shows what Stockfish preferred.
              </span>
            </span>
            <Switch
              checked={settings.coach}
              onCheckedChange={(checked) => update({ coach: checked })}
              className="relative h-7 w-12 shrink-0 rounded-full bg-line-strong transition-colors data-checked:bg-brass motion-reduce:transition-none"
            >
              <SwitchThumb className="absolute top-1 left-1 size-5 rounded-full bg-ink transition-transform data-checked:translate-x-5 data-checked:bg-on-brass motion-reduce:transition-none" />
            </Switch>
          </label>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <SettingSelect
              label="Her brain"
              value={settings.coachModel}
              items={[
                { value: "gemma4-e2b", label: "Gemma 4 E2B, quicker" },
                { value: "gemma4-e4b", label: "Gemma 4 E4B, sharper" },
              ]}
              onChange={(value) => update({ coachModel: value as CoachModel })}
            />
            <SettingSelect
              label="Her voice"
              value={settings.coachVoiceName}
              items={[
                { value: "af_heart", label: "Heart, warm" },
                { value: "af_bella", label: "Bella, bright" },
                { value: "af_sarah", label: "Sarah, calm" },
              ]}
              onChange={(value) => update({ coachVoiceName: value as IrisVoice })}
            />
          </div>
          <DeepseekKeyField />
          <label className="flex min-h-16 cursor-pointer items-center justify-between gap-6 rounded-xl border border-line bg-well px-[18px] py-2.5">
            <span className="flex flex-col gap-0.5">
              <span className="text-base font-semibold">React out loud</span>
              <span className="text-sm text-ink-faint">
                Iris gasps, sighs and laughs at your moves. Her lines stay on screen.
              </span>
            </span>
            <Switch
              checked={settings.coachVoice}
              onCheckedChange={(checked) => update({ coachVoice: checked })}
              className="relative h-7 w-12 shrink-0 rounded-full bg-line-strong transition-colors data-checked:bg-brass motion-reduce:transition-none"
            >
              <SwitchThumb className="absolute top-1 left-1 size-5 rounded-full bg-ink transition-transform data-checked:translate-x-5 data-checked:bg-on-brass motion-reduce:transition-none" />
            </Switch>
          </label>
          <p className="m-0 -mt-2 text-sm text-ink-faint">
            Gemma runs on this computer through litert-lm. If it isn’t installed, Iris still reacts
            with her own lines.
          </p>
        </section>
      </main>
    </div>
  )
}

export function SettingSelect({
  label,
  value,
  items,
  onChange,
}: {
  label: string
  value: string
  items: { value: string; label: string }[]
  onChange: (value: string) => void
}) {
  return (
    <Field className={fieldClass}>
      <FieldLabel className={labelClass}>{label}</FieldLabel>
      <Select
        items={items}
        value={value}
        onValueChange={(next) => {
          if (typeof next === "string") onChange(next)
        }}
      >
        <SelectTrigger
          className={`${controlClass} flex items-center justify-between gap-2 text-left`}
        >
          <SelectValue />
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="m6 9 6 6 6-6" />
          </svg>
        </SelectTrigger>
        <SelectContent className="popup min-w-(--anchor-width) rounded-[10px] border border-line-strong bg-panel p-1 text-ink shadow-2xl">
          {items.map((item) => (
            <SelectItem
              key={item.value}
              value={item.value}
              className="flex min-h-10 cursor-pointer items-center rounded-md px-3 text-[15px] data-highlighted:bg-hover data-selected:text-brass"
            >
              {item.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  )
}

/** The DeepSeek key: typed once, saved encrypted, never shown again. */
function DeepseekKeyField() {
  const [status, setStatus] = useState<DeepseekKeyStatus | null>(null)
  const [draft, setDraft] = useState("")
  useEffect(() => {
    void window.api.coach.deepseekKey().then(setStatus)
  }, [])

  async function save(key: string | null) {
    setStatus(await window.api.coach.setDeepseekKey(key))
    setDraft("")
  }

  return (
    <Field className={fieldClass}>
      <FieldLabel className={labelClass}>DeepSeek API key</FieldLabel>
      {status?.saved ? (
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-[15px] text-ok">Key saved</span>
          <Button className={secondaryButton} onClick={() => save(null)}>
            Remove key
          </Button>
        </div>
      ) : (
        <form
          className="flex flex-wrap gap-2"
          onSubmit={(event) => {
            event.preventDefault()
            if (draft.trim()) void save(draft)
          }}
        >
          <Input
            type="password"
            value={draft}
            placeholder="sk-…"
            onChange={(event) => setDraft(event.currentTarget.value)}
            spellCheck={false}
            autoComplete="off"
            className={`${controlClass} flex-[1_1_320px] font-[inherit]`}
          />
          <Button type="submit" className={secondaryButton} disabled={!draft.trim()}>
            Save key
          </Button>
        </form>
      )}
      <FieldDescription className="text-sm text-ink-faint">
        With a key, Iris talks through DeepSeek: she sees the actual moves and says more. If it
        doesn’t answer, she falls back to Gemma.{" "}
        {status && !status.encrypted
          ? "No system keychain was found, so the key is saved unencrypted on this computer."
          : "The key is encrypted with your system keychain and only sent to DeepSeek."}
      </FieldDescription>
    </Field>
  )
}
