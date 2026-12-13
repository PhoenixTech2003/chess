/** The board's colour schemes; the desktop's CSS (packages/ui/src/components.css) matches. */
export type BoardTheme = "twilight" | "steel" | "walnut" | "moss" | "graphite"

export type BoardColors = {
  light: string
  dark: string
  lightLast: string
  darkLast: string
  coordOnLight: string
  coordOnDark: string
}

export const BOARD_THEMES: Record<BoardTheme, BoardColors> = {
  twilight: {
    light: "#e5e0f1",
    dark: "#9283b4",
    lightLast: "#f8e4a0",
    darkLast: "#d5b96d",
    coordOnLight: "#63547f",
    coordOnDark: "#302842",
  },
  steel: {
    light: "#c9d0db",
    dark: "#6b7b98",
    lightLast: "#e2cb8b",
    darkLast: "#b0965a",
    coordOnLight: "#3a4763",
    coordOnDark: "#e6eaf1",
  },
  walnut: {
    light: "#e6cfa6",
    dark: "#9a6b45",
    lightLast: "#f0d77e",
    darkLast: "#b98d3f",
    coordOnLight: "#5c3d22",
    coordOnDark: "#fbf1df",
  },
  moss: {
    light: "#d8ddc4",
    dark: "#6f8560",
    lightLast: "#e6d88a",
    darkLast: "#a39a4e",
    coordOnLight: "#3c4a33",
    coordOnDark: "#f0f3e6",
  },
  graphite: {
    light: "#c3c6cb",
    dark: "#575c66",
    lightLast: "#ddca8d",
    darkLast: "#9e8a52",
    coordOnLight: "#33363d",
    coordOnDark: "#eceef1",
  },
}

export const BOARD_THEME_NAMES: Record<BoardTheme, string> = {
  twilight: "Twilight",
  steel: "Steel",
  walnut: "Walnut",
  moss: "Moss",
  graphite: "Graphite",
}

/** Highlights every theme shares. */
export const BOARD_HIGHLIGHTS = {
  lightSelected: "#eac766",
  darkSelected: "#c9a443",
  check: "#e36a5c",
  focus: "#d4a84b",
  hint: "#141a24",
} as const
