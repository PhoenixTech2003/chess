import { REVIEW_MODES, type ReviewMode } from "@chess/game"
import {
  Menu,
  MenuContent,
  MenuGroupLabel,
  MenuItemIndicator,
  MenuRadioGroup,
  MenuRadioItem,
  MenuTrigger,
} from "@ui-sdk/react/menu"
import { Icon } from "./AppHeader"
import { secondaryButton } from "./styles"

const modes = {
  fast: { name: "Fast", hint: "A quick scan of every move." },
  balanced: { name: "Balanced", hint: "Spend more time on critical moves." },
  deep: { name: "Deep", hint: "Study every position in detail. Takes longest." },
}

export function ReviewModeMenu({
  scope,
  value,
  onChange,
}: {
  scope: "default" | "game"
  value: ReviewMode | null
  onChange: (mode: ReviewMode) => void
}) {
  const name = value ? modes[value].name : "Saved"
  const defaults = scope === "default"
  return (
    <Menu>
      <MenuTrigger
        className={`${secondaryButton} flex-1 data-open:bg-hover`}
        aria-label={`${defaults ? "Default review mode" : "Review mode"}, ${name}`}
      >
        Review
        <span className="text-brass">{name}</span>
        <Icon path="M6 9l6 6 6-6" size={16} />
      </MenuTrigger>
      <MenuContent
        align="start"
        sideOffset={6}
        className="popup w-72 max-h-(--available-height) overflow-y-auto rounded-xl border border-line-strong bg-panel p-1.5 text-ink shadow-2xl"
      >
        <MenuRadioGroup<ReviewMode> name="review-mode" value={value} onValueChange={onChange}>
          <MenuGroupLabel className="block px-3 py-2 text-sm font-semibold text-ink-muted">
            {defaults ? "Default for new reviews" : "Review this game again"}
          </MenuGroupLabel>
          {REVIEW_MODES.map((mode) => (
            <MenuRadioItem
              key={mode}
              value={mode}
              label={modes[mode].name}
              closeOnSelect
              className="flex items-center gap-2 rounded-lg px-3 py-2 text-ink data-checked:text-brass data-highlighted:bg-hover"
            >
              <span className="flex flex-1 flex-col gap-0.5">
                <span className="text-[15px] font-bold">{modes[mode].name}</span>
                <span className="text-[13px] leading-5 text-ink-soft">{modes[mode].hint}</span>
              </span>
              <MenuItemIndicator>
                <Icon path="M4 12l5 5L20 6" size={18} />
              </MenuItemIndicator>
            </MenuRadioItem>
          ))}
        </MenuRadioGroup>
      </MenuContent>
    </Menu>
  )
}
