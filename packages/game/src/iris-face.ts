import type { IrisMood } from "./review"

/** How Iris looks in each mood; the desktop and phone apps draw her from this. */
export type IrisFace = {
  ring: string
  pupil: number
  /** Where she looks: the eyes' offset. */
  look: [number, number]
  /** Midpoints of the upper and lower lid edges; 108 is the eye's centre line. */
  top: number
  bottom: number
  tilt: number
  brows: [string, string]
  mouth: string
  lips: "filled" | "open" | "line"
  blush: number
  extra?: "sparkle" | "sweat" | "zz"
}

export const IRIS_FACES: Record<IrisMood, IrisFace> = {
  neutral: {
    ring: "#d4a84b",
    pupil: 3.4,
    look: [0, 0],
    top: 98,
    bottom: 117,
    tilt: 0,
    brows: ["M62 86 Q76 75 92 81", "M108 81 Q124 75 138 86"],
    mouth: "M86 139 Q93 135 100 137.5 Q107 135 114 139 Q108 149.5 100 149.5 Q92 149.5 86 139 Z",
    lips: "filled",
    blush: 0.15,
  },
  thinking: {
    ring: "#6f9bd1",
    pupil: 3.4,
    look: [4, -4],
    top: 98,
    bottom: 117,
    tilt: -5,
    brows: ["M64 88 Q76 84 92 87", "M108 82 Q124 70 136 80"],
    mouth: "M91 142 Q96 138.5 101 140.5 Q106 138.5 110 142 Q105 147.5 100 147.5 Q95 147.5 91 142 Z",
    lips: "filled",
    blush: 0.1,
  },
  impressed: {
    ring: "#e3bc66",
    pupil: 3.8,
    look: [0, 0],
    top: 96,
    bottom: 118,
    tilt: 3,
    brows: ["M64 84 Q76 74 92 79", "M108 79 Q124 74 136 84"],
    mouth: "M86 137 Q100 158 114 137 Z",
    lips: "open",
    blush: 0.4,
    extra: "sparkle",
  },
  smug: {
    ring: "#d4a84b",
    pupil: 3.4,
    look: [-4, 1],
    top: 102,
    bottom: 115,
    tilt: 5,
    brows: ["M64 89 Q76 86 92 88", "M108 83 Q124 72 136 82"],
    mouth: "M88 142 Q94 137.5 100 139.5 Q107 135.5 115 135 Q110 147 100 148 Q93 148 88 142 Z",
    lips: "filled",
    blush: 0.2,
  },
  unimpressed: {
    ring: "#7f8ba2",
    pupil: 3.4,
    look: [5, 2],
    top: 104,
    bottom: 115,
    tilt: -3,
    brows: ["M64 90 Q76 88 92 89", "M108 89 Q124 88 136 90"],
    mouth: "M90 144 Q100 144 110 144",
    lips: "line",
    blush: 0,
  },
  disappointed: {
    ring: "#b0965a",
    pupil: 3.4,
    look: [0, 4],
    top: 101,
    bottom: 117,
    tilt: 7,
    brows: ["M64 88 Q76 85 92 80", "M108 80 Q124 85 136 88"],
    mouth: "M89 147 Q100 139 111 147",
    lips: "line",
    blush: 0.05,
  },
  alarmed: {
    ring: "#e36a5c",
    pupil: 2.2,
    look: [0, 0],
    top: 94,
    bottom: 120,
    tilt: 0,
    brows: ["M64 86 Q76 77 92 73", "M108 73 Q124 77 136 86"],
    mouth: "M93 145 C93 136 107 136 107 145 C107 154 93 154 93 145 Z",
    lips: "open",
    blush: 0,
    extra: "sweat",
  },
  asleep: {
    ring: "#34405a",
    pupil: 3.4,
    look: [0, 3],
    top: 112,
    bottom: 112,
    tilt: 9,
    brows: ["M64 90 Q76 86 92 89", "M108 89 Q124 86 136 90"],
    mouth: "M94 143 Q100 147 106 143",
    lips: "line",
    blush: 0.15,
    extra: "zz",
  },
}

export const IRIS_LABELS: Record<IrisMood, string> = {
  neutral: "Iris, watching",
  thinking: "Iris, thinking",
  impressed: "Iris, impressed",
  smug: "Iris, looking smug",
  unimpressed: "Iris, unimpressed",
  disappointed: "Iris, disappointed",
  alarmed: "Iris, alarmed",
  asleep: "Iris, asleep",
}

export const IRIS_SKIN = "#8b5a3c"
export const IRIS_HAIR = "#1a110c"

/** Lip styles; the numbers suit both SVG attributes and CSS. */
export const IRIS_LIPS: Record<
  IrisFace["lips"],
  {
    fill: string
    stroke: string
    strokeWidth: number
    strokeLinejoin: "round"
    strokeLinecap?: "round"
  }
> = {
  filled: { fill: "#9a4a52", stroke: "#6e2f36", strokeWidth: 1.4, strokeLinejoin: "round" },
  open: { fill: "#3a1a18", stroke: "#7a3036", strokeWidth: 3, strokeLinejoin: "round" },
  line: {
    fill: "none",
    stroke: "#8a3c45",
    strokeWidth: 4,
    strokeLinecap: "round",
    strokeLinejoin: "round",
  },
}
