import { readFile, writeFile } from "node:fs/promises"
import { setDefaultAutoSelectFamilyAttemptTimeout } from "node:net"
import { join } from "node:path"
import { processTransport } from "@chess/engine/node"
import { REVIEW_MODES, type ReviewMode } from "@chess/game"
import { createReviewer } from "@chess/node"
import { app, BrowserWindow, dialog, ipcMain } from "electron"
import icon from "../../build/icon.png?asset"
import type {
  BestMoveRequest,
  CoachEvent,
  PuzzleDifficulty,
  PuzzleTheme,
  Settings,
} from "../shared/api"
import {
  analysePosition,
  askCoach,
  coachStatus,
  deepseekKeyStatus,
  setDeepseekKey,
  shutdownCoach,
  speak,
} from "./coach"
import { bestMove, engineStatus, newGame, shutdownEngine, stopSearch } from "./engine"
import { gamesFromChessCom, gamesFromPgnText, legacyLibrary } from "./games"
import { nextPuzzle } from "./puzzles"
import { loadSession, saveSession } from "./session"
import { loadSettings, saveSettings } from "./settings"

// Node gives each of a host's addresses 250 ms to connect before trying the next; on slower
// networks that fails most requests to Lichess and chess.com with "fetch failed" (ETIMEDOUT).
setDefaultAutoSelectFamilyAttemptTimeout(2000)

function createWindow(): BrowserWindow {
  const window = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 960,
    minHeight: 640,
    show: false,
    backgroundColor: "#1a2130",
    title: "Chess",
    icon,
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(import.meta.dirname, "../preload/index.cjs"),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
    },
  })
  window.once("ready-to-show", () => window.show())
  window.webContents.setWindowOpenHandler(() => ({ action: "deny" }))

  const devUrl = process.env.ELECTRON_RENDERER_URL
  if (devUrl) window.loadURL(devUrl)
  else window.loadFile(join(import.meta.dirname, "../renderer/index.html"))
  return window
}

ipcMain.handle("settings:get", () => loadSettings())
ipcMain.handle("settings:set", async (_event, patch: Partial<Settings>) => {
  const next = await saveSettings(patch)
  return next
})
ipcMain.handle("engine:status", () => engineStatus())
ipcMain.handle("engine:new-game", (_event, elo: number | null) => newGame(elo))
ipcMain.handle("engine:best-move", (_event, request: BestMoveRequest) => bestMove(request))
ipcMain.handle("engine:stop", () => stopSearch())
ipcMain.handle("engine:choose-binary", async (event) => {
  const window = BrowserWindow.fromWebContents(event.sender)
  const options = { title: "Choose the Stockfish program", properties: ["openFile" as const] }
  const result = window
    ? await dialog.showOpenDialog(window, options)
    : await dialog.showOpenDialog(options)
  return result.canceled ? null : (result.filePaths[0] ?? null)
})
ipcMain.handle("coach:status", () => coachStatus())
ipcMain.handle("coach:deepseek-key", () => deepseekKeyStatus())
ipcMain.handle("coach:set-deepseek-key", async (_event, key: unknown) => {
  await setDeepseekKey(typeof key === "string" ? key : null)
  return deepseekKeyStatus()
})
ipcMain.handle("coach:analyse", (_event, moves: string[]) => analysePosition(moves))
ipcMain.handle("coach:ask", (ipc, id: number, input: unknown) =>
  askCoach(input, (update) => {
    if (!ipc.sender.isDestroyed()) ipc.sender.send("coach:ask-update", id, update)
  }),
)
ipcMain.handle("coach:speak", (ipc, id: number, event: CoachEvent) =>
  speak(event, (text) => {
    if (!ipc.sender.isDestroyed()) ipc.sender.send("coach:text", id, text)
  }),
)
ipcMain.handle("games:parse-pgn", async (_event, text: unknown) => {
  if (typeof text !== "string") return { games: [], skipped: 0 }
  return gamesFromPgnText(text, (await loadSettings()).chessComUser)
})
ipcMain.handle("games:pick-pgn-files", async (event) => {
  const window = BrowserWindow.fromWebContents(event.sender)
  const options = {
    title: "Import games",
    properties: ["openFile" as const, "multiSelections" as const],
    filters: [{ name: "PGN", extensions: ["pgn"] }],
  }
  const picked = window
    ? await dialog.showOpenDialog(window, options)
    : await dialog.showOpenDialog(options)
  if (picked.canceled) return null
  const texts = await Promise.all(picked.filePaths.map((path) => readFile(path, "utf8")))
  return gamesFromPgnText(texts.join("\n\n"), (await loadSettings()).chessComUser)
})
ipcMain.handle(
  "games:from-chesscom",
  async (ipc, job: number, username: unknown, months: unknown) => {
    if (typeof username !== "string") throw new Error("Enter a chess.com username.")
    return gamesFromChessCom(
      username,
      typeof months === "number" ? months : null,
      (done, total, label) => {
        if (!ipc.sender.isDestroyed())
          ipc.sender.send("games:progress", job, { done, total, label })
      },
    )
  },
)
const reviewer = createReviewer(processTransport)
ipcMain.handle("games:review", async (ipc, job: number, pgn: unknown, reviewMode: ReviewMode) => {
  if (typeof pgn !== "string" || !REVIEW_MODES.includes(reviewMode))
    throw new Error("Invalid review request.")
  const settings = await loadSettings()
  if (ipc.sender.isDestroyed()) return null
  return reviewer.review(pgn, { ...settings, reviewMode }, (progress) => {
    if (!ipc.sender.isDestroyed()) ipc.sender.send("games:progress", job, progress)
  })
})
ipcMain.on("games:stop-review", () => reviewer.stop())
ipcMain.handle("games:legacy", () => legacyLibrary())
ipcMain.handle("puzzles:next", (_event, theme: PuzzleTheme, difficulty: PuzzleDifficulty) =>
  nextPuzzle(theme, difficulty),
)
ipcMain.handle("session:load", () => loadSession())
ipcMain.handle("session:save", (_event, json: unknown) =>
  saveSession(typeof json === "string" ? json : null),
)
ipcMain.handle("files:save-pgn", async (event, pgn: string, suggestedName: string) => {
  const window = BrowserWindow.fromWebContents(event.sender)
  const options = {
    title: "Save game",
    defaultPath: suggestedName,
    filters: [{ name: "PGN", extensions: ["pgn"] }],
  }
  const result = window
    ? await dialog.showSaveDialog(window, options)
    : await dialog.showSaveDialog(options)
  if (result.canceled || !result.filePath) return false
  await writeFile(result.filePath, pgn)
  return true
})

app.whenReady().then(() => {
  createWindow()
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on("window-all-closed", () => {
  reviewer.stop()
  shutdownEngine()
  shutdownCoach()
  if (process.platform !== "darwin") app.quit()
})

app.on("before-quit", () => {
  reviewer.stop()
  shutdownEngine()
  shutdownCoach()
})
