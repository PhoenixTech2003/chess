/** A running engine: lines go in with `write`, and come back through `open`'s handlers. */
export type UciTransport = { write(line: string): void; close(): void }

/**
 * Starts an engine. Desktop runs the Stockfish binary (`processTransport` in
 * `@chess/engine/node`); phones run Stockfish compiled to WebAssembly in a WebView.
 */
export type OpenTransport = (handlers: {
  onLine: (line: string) => void
  onExit: (error: Error) => void
}) => UciTransport

export type EngineOptions = {
  /** Rating Stockfish limits itself to, or null for full strength. */
  elo: number | null
  threads: number
  hashMb: number
}

export type SearchRequest = {
  /** FEN of the starting position, or "startpos". */
  start: string
  /** Moves since the start, in UCI notation like "e2e4". */
  moves: readonly string[]
  /** Fixed thinking time when the game is untimed. */
  movetimeMs?: number
  /** Search to this depth instead of for a fixed time (analysis only). */
  depth?: number
  nodes?: number
  clock?: { wtime: number; btime: number; winc: number; binc: number }
}

/** Stockfish's score for the side to move: centipawns, or moves to mate (negative when it's
 * the side to move that gets mated). */
export type EngineScore = { cp: number } | { mate: number }

export type Analysis = {
  /** The best move in UCI notation, or null when the side to move has none. */
  bestMove: string | null
  score: EngineScore
  /** The line Stockfish expects from here, best move first, in UCI notation. */
  pv: string[]
}

type Waiter = {
  match: (line: string) => boolean
  resolve: (line: string) => void
  reject: (error: Error) => void
}

export class UciEngine {
  private transport: UciTransport | null = null
  private waiters: Waiter[] = []
  private lastError: Error | null = null
  name = "Stockfish"

  constructor(
    private readonly open: OpenTransport,
    private readonly timeoutMs = 10_000,
  ) {}

  get running(): boolean {
    return this.transport !== null
  }

  async start(): Promise<void> {
    if (this.transport) return
    this.lastError = null
    this.transport = this.open({
      onExit: (error) => this.fail(error),
      onLine: (raw) => {
        const line = raw.trim()
        if (line.startsWith("id name ")) this.name = line.slice("id name ".length)
        const index = this.waiters.findIndex((waiter) => waiter.match(line))
        if (index === -1) return
        const [waiter] = this.waiters.splice(index, 1)
        waiter?.resolve(line)
      },
    })

    const ready = this.waitFor((line) => line === "uciok")
    this.send("uci")
    await ready
  }

  async configure(options: EngineOptions): Promise<void> {
    this.send(`setoption name Threads value ${options.threads}`)
    this.send(`setoption name Hash value ${options.hashMb}`)
    if (options.elo === null) {
      this.send("setoption name UCI_LimitStrength value false")
    } else {
      this.send("setoption name UCI_LimitStrength value true")
      this.send(`setoption name UCI_Elo value ${options.elo}`)
    }
    await this.isReady()
  }

  async newGame(): Promise<void> {
    this.send("ucinewgame")
    await this.isReady()
  }

  /** Resolves with the best move in UCI notation, like "e7e8q". */
  async bestMove(request: SearchRequest): Promise<string> {
    this.setPosition(request)

    const limits = request.clock
      ? `wtime ${Math.max(0, Math.round(request.clock.wtime))} btime ${Math.max(0, Math.round(request.clock.btime))} winc ${request.clock.winc} binc ${request.clock.binc}`
      : `movetime ${request.movetimeMs ?? 1000}`

    const done = this.waitFor((line) => line.startsWith("bestmove"), null)
    this.send(`go ${limits}`)
    const line = await done
    const move = line.split(/\s+/)[1]
    if (!move || move === "(none)") throw new Error("The engine has no legal move.")
    return move
  }

  /** Returns the best move and the score of the last full line. */
  async analyse(request: SearchRequest): Promise<Analysis> {
    this.setPosition(request)
    let score: EngineScore = { cp: 0 }
    let pv: string[] = []
    const done = this.waitFor((line) => {
      const found = line.startsWith("info ") ? /\bscore (cp|mate) (-?\d+)/.exec(line) : null
      if (found && !/\b(lower|upper)bound\b/.test(line)) {
        score = found[1] === "cp" ? { cp: Number(found[2]) } : { mate: Number(found[2]) }
        const moves = / pv (.+)$/.exec(line)
        if (moves?.[1]) pv = moves[1].trim().split(/\s+/)
      }
      return line.startsWith("bestmove")
    }, null)
    if (request.nodes) this.send(`go nodes ${request.nodes}`)
    else if (request.depth) this.send(`go depth ${request.depth}`)
    else this.send(`go movetime ${request.movetimeMs ?? 300}`)
    const move = (await done).split(/\s+/)[1]
    const bestMove = move && move !== "(none)" ? move : null
    return { bestMove, score, pv: bestMove && pv[0] !== bestMove ? [bestMove] : pv }
  }

  /** Stockfish's best `count` lines, best first, each with its score for the side to move. */
  async analyseLines(
    request: SearchRequest,
    count: number,
  ): Promise<{ score: EngineScore; pv: string[] }[]> {
    this.send(`setoption name MultiPV value ${count}`)
    this.setPosition(request)
    const lines: { score: EngineScore; pv: string[] }[] = []
    const done = this.waitFor((line) => {
      const found = line.startsWith("info ")
        ? /\bmultipv (\d+)\b.*\bscore (cp|mate) (-?\d+)\b.*? pv (.+)$/.exec(line)
        : null
      if (found && !/\b(lower|upper)bound\b/.test(line)) {
        const score = found[2] === "cp" ? { cp: Number(found[3]) } : { mate: Number(found[3]) }
        lines[Number(found[1]) - 1] = { score, pv: (found[4] ?? "").trim().split(/\s+/) }
      }
      return line.startsWith("bestmove")
    }, null)
    if (request.depth) this.send(`go depth ${request.depth}`)
    else this.send(`go movetime ${request.movetimeMs ?? 1000}`)
    try {
      await done
    } finally {
      if (this.transport) this.send("setoption name MultiPV value 1")
    }
    return lines.filter(Boolean)
  }

  stopSearch(): void {
    if (this.transport) this.send("stop")
  }

  quit(): void {
    if (!this.transport) return
    const transport = this.transport
    this.send("quit")
    this.transport = null
    setTimeout(() => transport.close(), 500)
  }

  private setPosition(request: SearchRequest): void {
    const position = request.start === "startpos" ? "startpos" : `fen ${request.start}`
    const moves = request.moves.length ? ` moves ${request.moves.join(" ")}` : ""
    this.send(`position ${position}${moves}`)
  }

  private async isReady(): Promise<void> {
    const ready = this.waitFor((line) => line === "readyok")
    this.send("isready")
    await ready
  }

  private send(command: string): void {
    if (!this.transport) throw this.lastError ?? new Error("The engine isn't running.")
    this.transport.write(command)
  }

  private waitFor(
    match: (line: string) => boolean,
    timeoutMs: number | null = this.timeoutMs,
  ): Promise<string> {
    return new Promise((resolve, reject) => {
      const timer =
        timeoutMs === null
          ? undefined
          : setTimeout(() => {
              this.waiters = this.waiters.filter((waiter) => waiter !== entry)
              reject(new Error("The engine didn't answer in time."))
            }, timeoutMs)
      const entry: Waiter = {
        match,
        resolve: (line) => {
          clearTimeout(timer)
          resolve(line)
        },
        reject: (error) => {
          clearTimeout(timer)
          reject(error)
        },
      }
      this.waiters.push(entry)
    })
  }

  private fail(error: Error): void {
    this.lastError = error
    this.transport = null
    const waiters = this.waiters
    this.waiters = []
    for (const waiter of waiters) waiter.reject(error)
  }
}
