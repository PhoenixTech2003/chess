import { lichessPuzzle, type Puzzle, type PuzzleDifficulty } from "@chess/game"
import type { PuzzleKind } from "./puzzle-themes"

/** Where the next puzzle comes from. Lichess puzzles are fetched one at a time, two ahead. */
export function puzzleSource(
  kind: PuzzleKind,
  difficulty: PuzzleDifficulty,
  options: {
    /** The person's library: their own mistakes, and the puzzles they've solved. */
    library: { ownPuzzles(): Puzzle[]; puzzleStats(): { solvedIds: string[] } }
    userAgent: string
  },
) {
  const { library, userAgent } = options
  if (kind === "mine") {
    let list: Puzzle[] | null = null
    let at = 0
    return async () => {
      if (!list) {
        const solved = new Set(library.puzzleStats().solvedIds)
        const shuffled = library.ownPuzzles().sort(() => Math.random() - 0.5)
        list = [
          ...shuffled.filter((p) => !solved.has(p.id)),
          ...shuffled.filter((p) => solved.has(p.id)),
        ]
      }
      const next = list[at++ % Math.max(1, list.length)]
      if (!next)
        throw new Error("No mistakes to practise yet. Review a game first, then come back.")
      return next
    }
  }
  let chain: Promise<unknown> = Promise.resolve()
  const queue: Promise<Puzzle>[] = []
  const request = () => {
    const puzzle = chain.then(() => lichessPuzzle(kind, difficulty, { "user-agent": userAgent }))
    chain = puzzle.catch(() => undefined)
    puzzle.catch(() => undefined)
    return puzzle
  }
  return () => {
    const next = queue.shift() ?? request()
    while (queue.length < 2) queue.push(request())
    return next
  }
}
