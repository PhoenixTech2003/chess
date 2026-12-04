import type { PuzzleDifficulty, PuzzleTheme } from "@chess/game"

/** What the person picks to play: a Lichess theme, or the mistakes from their own games. */
export type PuzzleKind = PuzzleTheme | "mine"

type Kind = { value: PuzzleTheme; name: string; about: string }

/** Every Lichess theme, in the sections the picker shows them in. */
export const PUZZLE_SECTIONS: { title: string; kinds: Kind[] }[] = [
  {
    title: "Popular",
    kinds: [
      { value: "mix", name: "A bit of everything", about: "Any theme, any phase. The classic." },
      { value: "mateIn1", name: "Mate in 1", about: "One move ends it. Quick warm-ups." },
      { value: "mateIn2", name: "Mate in 2", about: "A move to set it up, one to finish." },
      { value: "fork", name: "Forks", about: "One piece hitting two at once." },
    ],
  },
  {
    title: "Checkmates",
    kinds: [
      { value: "mateIn3", name: "Mate in 3", about: "Longer mating attacks to see through." },
      { value: "mateIn4", name: "Mate in 4", about: "Four moves, every one forcing." },
      { value: "mateIn5", name: "Mate in 5 or more", about: "Long forced mates. Take your time." },
      {
        value: "backRankMate",
        name: "Back-rank mate",
        about: "A king stuck behind its own pawns.",
      },
      { value: "smotheredMate", name: "Smothered mate", about: "A knight mates a boxed-in king." },
      {
        value: "anastasiaMate",
        name: "Anastasia’s mate",
        about: "Knight and rook trap the king on the edge.",
      },
      { value: "arabianMate", name: "Arabian mate", about: "Knight and rook in the corner." },
      { value: "bodenMate", name: "Boden’s mate", about: "Two bishops on crossing diagonals." },
      { value: "hookMate", name: "Hook mate", about: "Rook, knight and pawn working together." },
      {
        value: "dovetailMate",
        name: "Dovetail mate",
        about: "A queen mates a king hemmed in diagonally.",
      },
      { value: "doubleBishopMate", name: "Double-bishop mate", about: "Two bishops side by side." },
    ],
  },
  {
    title: "Tactics",
    kinds: [
      { value: "pin", name: "Pins", about: "A piece that can’t move without losing more." },
      { value: "skewer", name: "Skewers", about: "Attack the big piece, take the one behind it." },
      {
        value: "discoveredAttack",
        name: "Discovered attacks",
        about: "Move one piece, unleash another.",
      },
      {
        value: "doubleCheck",
        name: "Double check",
        about: "Two checks at once. Only the king can move.",
      },
      { value: "sacrifice", name: "Sacrifices", about: "Give something up to get more back." },
      { value: "hangingPiece", name: "Free pieces", about: "Something’s undefended. Spot it." },
      { value: "trappedPiece", name: "Trapped pieces", about: "A piece with nowhere left to go." },
      {
        value: "capturingDefender",
        name: "Remove the defender",
        about: "Take the piece that guards another.",
      },
      { value: "deflection", name: "Deflection", about: "Pull a defender away from its job." },
      { value: "attraction", name: "Attraction", about: "Lure a piece onto a fatal square." },
      { value: "clearance", name: "Clearance", about: "Get your own piece out of the way." },
      {
        value: "interference",
        name: "Interference",
        about: "Cut the line between two of their pieces.",
      },
      {
        value: "intermezzo",
        name: "In-between moves",
        about: "A surprise move before the expected one.",
      },
      { value: "xRayAttack", name: "X-ray attacks", about: "Attacking through another piece." },
      { value: "quietMove", name: "Quiet moves", about: "No check, no capture, still crushing." },
      { value: "defensiveMove", name: "Defending", about: "Find the only move that holds." },
      { value: "zugzwang", name: "Zugzwang", about: "Any move they make loses." },
    ],
  },
  {
    title: "Attacking the king",
    kinds: [
      { value: "kingsideAttack", name: "Kingside attack", about: "Go after a castled king." },
      {
        value: "queensideAttack",
        name: "Queenside attack",
        about: "Go after a king castled long.",
      },
      { value: "exposedKing", name: "Exposed king", about: "A king with no shelter left." },
      {
        value: "attackingF2F7",
        name: "Attacking f2/f7",
        about: "The weak square next to the king.",
      },
      { value: "advancedPawn", name: "Advanced pawns", about: "A pawn deep in their half." },
    ],
  },
  {
    title: "Endgames",
    kinds: [
      { value: "endgame", name: "Any endgame", about: "Few pieces, exact moves." },
      { value: "rookEndgame", name: "Rook endgames", about: "The most common endgame there is." },
      { value: "pawnEndgame", name: "Pawn endgames", about: "Kings and pawns. Counting matters." },
      { value: "bishopEndgame", name: "Bishop endgames", about: "Bishops and pawns." },
      { value: "knightEndgame", name: "Knight endgames", about: "Knights and pawns." },
      { value: "queenEndgame", name: "Queen endgames", about: "Queens and pawns." },
      { value: "queenRookEndgame", name: "Queen and rook", about: "Queens and rooks, few else." },
    ],
  },
  {
    title: "Special moves",
    kinds: [
      { value: "promotion", name: "Promotion", about: "Push a pawn all the way." },
      {
        value: "underPromotion",
        name: "Underpromotion",
        about: "When a queen is the wrong choice.",
      },
      { value: "castling", name: "Castling", about: "Castle at exactly the right moment." },
      { value: "enPassant", name: "En passant", about: "The pawn capture people forget." },
    ],
  },
  {
    title: "By phase and length",
    kinds: [
      { value: "opening", name: "Opening", about: "Tricks in the first moves." },
      { value: "middlegame", name: "Middlegame", about: "Everything still on the board." },
      { value: "oneMove", name: "One move", about: "A single move to find." },
      { value: "short", name: "Short", about: "Two moves to find." },
      { value: "long", name: "Long", about: "Three moves to find." },
      { value: "veryLong", name: "Very long", about: "Four moves or more." },
    ],
  },
  {
    title: "From strong players",
    kinds: [
      { value: "master", name: "Master games", about: "From games of titled players." },
      { value: "masterVsMaster", name: "Master vs master", about: "Both players titled." },
      { value: "superGM", name: "Super-GM games", about: "From the world’s best." },
    ],
  },
]

export const PUZZLE_KINDS: Kind[] = PUZZLE_SECTIONS.flatMap((section) => section.kinds)

export const DIFFICULTIES: { value: PuzzleDifficulty; name: string }[] = [
  { value: "easier", name: "Easier" },
  { value: "normal", name: "Normal" },
  { value: "harder", name: "Harder" },
]

export const kindName = (kind: PuzzleKind) =>
  kind === "mine"
    ? "Your mistakes"
    : (PUZZLE_KINDS.find((item) => item.value === kind)?.name ?? "Puzzles")

// Lichess tags each puzzle with many themes; these describe one puzzle, so they're singular.
export const THEME_WORDS: Record<string, string> = {
  ...Object.fromEntries(
    PUZZLE_KINDS.map((kind) => [kind.value, kind.name.toLowerCase().replace(/s$/, "")]),
  ),
  mateIn5: "long mate",
  endgame: "endgame",
  blunder: "you blundered here",
  mistake: "you went wrong here",
}

/** A theme's name and one-line explanation, for the "About this puzzle" dialog. */
export function themeInfo(theme: string): { name: string; about: string } | null {
  if (theme === "mistake") return { name: "Your mistake", about: "You went wrong here in a game." }
  if (theme === "blunder") return { name: "Your blunder", about: "You blundered here in a game." }
  const kind = PUZZLE_KINDS.find((item) => item.value === theme)
  return kind ? { name: kind.name, about: kind.about } : null
}
