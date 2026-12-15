import type {
  AskInput,
  AskUpdate,
  BoardTheme,
  GameInfo,
  GameReview,
  IrisEvent,
  Puzzle,
  PuzzleDifficulty,
  PuzzleTheme,
  ReviewMode,
  Score,
} from "@chess/game"

export type {
  BoardTheme,
  GameSource,
  Puzzle,
  PuzzleDifficulty,
  PuzzleStats,
  PuzzleTheme,
} from "@chess/game"
export { PUZZLE_THEMES } from "@chess/game"

export type Pace = "natural" | "instant"

export type Settings = {
  /** The Stockfish binary: a path, or a command found on PATH. */
  enginePath: string
  threads: number
  hashMb: number
  reviewMode: ReviewMode
  pace: Pace
  board3D: boolean
  medievalPieces: boolean
  boardTheme: BoardTheme
  showCoordinates: boolean
  highlightLastMove: boolean
  showLegalMoves: boolean
  confirmResign: boolean
  /** Iris, the coach: on or off. */
  coach: boolean
  /** The person's chess.com username, for importing and telling which side they played. */
  chessComUser: string
  /** Sounds for moves, captures, checks and the end of a game. */
  boardSounds: boolean
  /** The Gemma model litert-lm serves for Iris's lines. */
  coachModel: CoachModel
  /** Iris reacts out loud to moves with short recorded sounds. */
  coachVoice: boolean
  coachVoiceName: IrisVoice
  /** Seconds a solved puzzle stays before the next one comes in; 0 waits for the person. */
  puzzleAutoNext: number
}

export type CoachModel = "gemma4-e2b" | "gemma4-e4b"

/** The voices her recorded reactions come in. */
export type IrisVoice = "af_heart" | "af_bella" | "af_sarah"
export const IRIS_VOICES: readonly IrisVoice[] = ["af_heart", "af_bella", "af_sarah"]

export const DEFAULT_SETTINGS: Settings = {
  enginePath: "stockfish",
  threads: 2,
  hashMb: 128,
  reviewMode: "balanced",
  pace: "natural",
  board3D: false,
  medievalPieces: true,
  boardTheme: "steel",
  showCoordinates: true,
  highlightLastMove: true,
  showLegalMoves: true,
  confirmResign: true,
  chessComUser: "",
  boardSounds: true,
  coach: true,
  coachModel: "gemma4-e2b",
  coachVoice: false,
  coachVoiceName: "af_heart",
  puzzleAutoNext: 3,
}

/** The key itself never reaches the renderer: only whether there is one. */
export type DeepseekKeyStatus = { saved: boolean; encrypted: boolean }

export type EngineStatus = { ok: true; name: string } | { ok: false; message: string }

export type BestMoveRequest = {
  moves: readonly string[]
  movetimeMs?: number
  clock?: { wtime: number; btime: number; winc: number; binc: number }
}

/** Stockfish's verdict on one position. */
export type CoachAnalysis = {
  bestMove: string | null
  score: Score
  /** Stockfish's expected line from here, best move first, in UCI notation. */
  pv: string[]
}

/**
 * Everything Iris is told about a move. Only these fixed values, and moves chess.js wrote, reach
 * the language model, so nothing the person types can end up in its prompt.
 */
export type CoachEvent = IrisEvent

/** Games read from PGN or chess.com, ready for the library, and how many couldn't be read. */
export type ImportedGames = { games: GameInfo[]; skipped: number }
export type ImportResult = { added: number; skipped: number }
export type Progress = { done: number; total: number; label?: string; preview?: GameReview }

/** What earlier versions kept in games.db, moved into the synced library once. */
export type LegacyLibrary = {
  games: { game: GameInfo; review: GameReview | null }[]
  attempts: { puzzle: string; source: string; solved: boolean; rating: number | null; at: number }[]
}

export type DesktopApi = {
  settings: {
    get(): Promise<Settings>
    set(patch: Partial<Settings>): Promise<Settings>
  }
  engine: {
    status(): Promise<EngineStatus>
    newGame(elo: number | null): Promise<void>
    bestMove(request: BestMoveRequest): Promise<string>
    stop(): Promise<void>
    chooseBinary(): Promise<string | null>
  }
  coach: {
    /** Starts litert-lm if needed and reports whether Gemma (her fallback) answers. */
    status(): Promise<boolean>
    analyse(moves: readonly string[]): Promise<CoachAnalysis>
    /** Streams a line: `onText` gets what may be shown so far; resolves with the final line. */
    speak(event: CoachEvent, onText: (text: string) => void): Promise<string>
    /** Answers a question about a position from Stockfish's lines: `onUpdate` gets the lines
     * first, then the checked answer as it grows. */
    ask(input: AskInput, onUpdate: (update: AskUpdate) => void): Promise<AskUpdate>
    /** Whether a DeepSeek key is saved, and whether the OS keychain encrypts it. */
    deepseekKey(): Promise<DeepseekKeyStatus>
    /** Saves the DeepSeek key (encrypted), or removes it with null. */
    setDeepseekKey(key: string | null): Promise<DeepseekKeyStatus>
  }
  games: {
    /** Reads pasted PGN text. */
    parsePgn(text: string): Promise<ImportedGames>
    /** Opens .pgn files and reads their games; null when the person cancels. */
    pickPgnFiles(): Promise<ImportedGames | null>
    fromChessCom(
      username: string,
      months: number | null,
      onProgress: (progress: Progress) => void,
    ): Promise<ImportedGames>
    /** Stockfish reviews every move of a game. */
    review(
      pgn: string,
      mode: ReviewMode,
      onProgress: (progress: Progress) => void,
    ): Promise<GameReview | null>
    stopReview(): void
    /** The games.db from earlier versions, read once to move into the synced library. */
    legacy(): Promise<LegacyLibrary>
  }
  puzzles: {
    /** A puzzle from Lichess; rejects with a readable message when it can't get one. */
    next(theme: PuzzleTheme, difficulty: PuzzleDifficulty): Promise<Puzzle>
  }
  session: {
    /** The saved sign-in, as JSON, kept encrypted with the OS keychain. */
    load(): Promise<string | null>
    save(json: string | null): Promise<void>
  }
  files: {
    /** Returns false when the person cancels the save dialog. */
    savePgn(pgn: string, suggestedName: string): Promise<boolean>
  }
}
