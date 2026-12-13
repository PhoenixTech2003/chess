export const primaryButton =
  "inline-flex min-h-14 items-center justify-center rounded-[10px] bg-brass px-9 text-lg font-[750] text-on-brass no-underline [font-stretch:112%] hover:bg-brass-hi disabled:opacity-50"

export const secondaryButton =
  "inline-flex min-h-12 items-center justify-center gap-2 whitespace-nowrap rounded-[10px] border border-line-strong px-3 text-[15px] font-semibold text-ink-soft no-underline hover:bg-hover hover:text-ink disabled:opacity-40 disabled:hover:bg-transparent"

export const segmented = "relative flex gap-1.5 rounded-[10px] bg-panel p-1"

export const segmentedItem =
  "relative z-1 min-h-11 flex-1 rounded-[7px] px-2.5 text-[15px] font-semibold text-ink-soft tabular-nums data-checked:text-on-brass"

export const segmentedIndicator =
  "absolute top-(--segmented-control-indicator-top) left-(--segmented-control-indicator-left) h-(--segmented-control-indicator-height) w-(--segmented-control-indicator-width) rounded-[7px] bg-brass opacity-0 transition-[left,width,opacity] duration-200 data-visible:opacity-100 motion-reduce:transition-none"
