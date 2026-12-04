export type UciMove = { from: string; to: string; promotion?: string }

/** Turns Stockfish's "e7e8q" into the shape chess.js's move() takes. */
export function parseUciMove(uci: string): UciMove {
  const match = /^([a-h][1-8])([a-h][1-8])([qrbn])?$/.exec(uci)
  if (!match?.[1] || !match[2]) throw new Error(`Not a UCI move: ${uci}`)
  return match[3]
    ? { from: match[1], to: match[2], promotion: match[3] }
    : { from: match[1], to: match[2] }
}
