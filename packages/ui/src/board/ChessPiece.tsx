import type { Color, PieceSymbol } from "chess.js"

export function ChessPiece({
  type,
  color,
  className,
}: {
  type: PieceSymbol
  color: Color
  className?: string
}) {
  const white = color === "w"
  const ink = "#101621"
  const fill = white ? "#fffdf5" : "#202938"
  const detail = white ? ink : "#e8ebf1"
  const shade = white ? "#c9d0db" : "#141a24"
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 64 64"
      className={className}
      fill={fill}
      stroke={ink}
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {type === "p" ? (
        <>
          <path d="M15 53c0-7 9-8 10-19l-3-2v-4l4-2a10 10 0 1 1 12 0l4 2v4l-3 2c1 11 10 12 10 19Z" />
          <path d="M36 34c0 9 6 14 9 15H31c7-2 6-10 5-15" stroke="none" fill={shade} />
          <path d="M23 32h18" stroke={detail} strokeWidth="2" />
          <path d="M16 48h32l3 4v4H13v-4Z" />
          <path d="M18 49.5h28" stroke={detail} strokeWidth="1.8" />
        </>
      ) : (
        <>
          {type === "r" && (
            <>
              <path d="M12 11h9v7h6v-7h10v7h6v-7h9v14l-7 5 1 13 4 4v4H14v-4l4-4 1-13-7-5Z" />
              <path d="M35 31h9l1 12h-6Z" stroke="none" fill={shade} />
              <path d="M14 24h36M20 30h24M20 43h24" stroke={detail} strokeWidth="2" />
            </>
          )}
          {type === "n" && (
            <>
              <path d="M16 49c1-10 15-11 16-23l-6 3-6 7-8-1-3-6 11-13 2-9 6 5 6-5 1 6c16 4 20 17 17 36Z" />
              <path d="M35 16q16 7 15 30H36c10-7 10-22-1-30" fill={shade} stroke="none" />
              <path
                d="M36 17q13 8 10 25M16 33l3-2M23 21l3-1"
                stroke={detail}
                fill="none"
                strokeWidth="2.2"
              />
              <path d="M30 28l3-4" stroke={detail} strokeWidth="2" />
            </>
          )}
          {type === "b" && (
            <>
              <circle cx="32" cy="10" r="4" />
              <path d="M22 38c-11-10-2-18 10-26 12 8 21 16 10 26l7 11H15Z" />
              <path d="M34 16q9 14 1 20h6q9-9-7-20" fill={shade} stroke="none" />
              <path d="M41 19 31 30" stroke={detail} strokeWidth="3.5" />
              <rect x="19" y="36" width="26" height="6" rx="3" />
              <path d="M22 38h20" stroke={detail} strokeWidth="1.8" />
            </>
          )}
          {type === "q" && (
            <>
              <path d="M10 23 23 34l-3-17 9 13 3-16 4 16 8-13-2 17 12-11-7 17 2 10H15l2-10Z" />
              <path
                d="M16 40q16-5 32 0M19 45q13-4 26 0"
                stroke={detail}
                strokeWidth="2"
                fill="none"
              />
              {[
                [9, 22],
                [20, 16],
                [32, 12],
                [44, 16],
                [55, 22],
              ].map(([cx, cy]) => (
                <circle key={cx} cx={cx} cy={cy} r="3.4" strokeWidth="2.1" />
              ))}
            </>
          )}
          {type === "k" && (
            <>
              <path d="M32 6v12m-5-7h10" strokeWidth="3.5" />
              <path d="M27 25q-2-8 5-9 7 1 5 9l-5 10Z" />
              <path d="M17 40C-1 23 18 12 32 28 46 12 65 23 47 40l2 10H15Z" />
              <path
                d="M32 29v6M17 40q15-5 30 0M19 45q13-4 26 0"
                stroke={detail}
                fill="none"
                strokeWidth="2.2"
              />
            </>
          )}
          <path d="M15 48h34l4 5v4H11v-4Z" />
          <path d="M14 54h36" stroke={shade} strokeWidth="3" />
          <path d="M16 49h32" stroke={detail} strokeWidth="2" />
        </>
      )}
    </svg>
  )
}
