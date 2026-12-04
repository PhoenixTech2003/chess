import { lichessPuzzle, type Puzzle, type PuzzleDifficulty, type PuzzleTheme } from "@chess/game"

/** A puzzle from Lichess, fetched here so the renderer needn't reach other sites. */
export const nextPuzzle = (theme: PuzzleTheme, difficulty: PuzzleDifficulty): Promise<Puzzle> =>
  lichessPuzzle(theme, difficulty, { "user-agent": "Chess desktop app" })
