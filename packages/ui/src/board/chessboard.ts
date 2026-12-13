import { byCell, createGridFocus, definePrimitive, type GridCell, selects } from "@ui-sdk/core"

export type ChessboardOptions = {
  onSquarePress?: (cell: GridCell) => void
}

const GRID_KEYS = [
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "Home",
  "End",
  "mod+Home",
  "mod+End",
  "PageUp",
  "PageDown",
] as const

export const chessboard = definePrimitive({
  name: "chessboard",
  agent: { actions: ["press"] },
  options: { onSquarePress: "callback" },
  state: (_options: ChessboardOptions) => ({ active: null as GridCell | null }),
  api: (context) => ({
    grid: createGridFocus(context, {
      key: "active",
      rows: () => 8,
      cols: () => 8,
      pageSize: () => 8,
    }),
    press(cell: GridCell) {
      context.options().onSquarePress?.(cell)
    },
  }),
  slots: (slot) => ({
    root: slot({
      role: "grid",
      keys: { none: "Focus stays on a square, whose keydown handles them." },
    }),
    row: slot({ role: "row" }),
    square: slot<{ id: string; row: number; col: number }>({
      props: { id: "string", row: "number", col: "number" },
      role: "gridcell",
      focus: "roving",
      selects: selects({ active: byCell }),
      keys: [...GRID_KEYS],
      press: ({ api, props }) => api.press(props),
      attrs: (state, { props, api }) => ({ tabindex: api.grid.tabIndex(state, props) }),
      on: {
        focus: (_event, { api, props }) => api.grid.focus(props),
        keydown: (event, { api }) => api.grid.keydown(event as KeyboardEvent),
        pointerdown: (event, { api, props }) =>
          api.grid.focus(props, { reason: "item-press", event }),
      },
      bind: (el, { api, props }) => api.grid.bind(el, props),
    }),
  }),
})
