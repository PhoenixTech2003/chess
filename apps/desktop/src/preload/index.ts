import type { AskUpdate } from "@chess/game"
import { contextBridge, type IpcRendererEvent, ipcRenderer } from "electron"
import type { DesktopApi, Progress } from "../shared/api"

// Each streamed line or long job gets a number so its events reach the right listener.
let lines = 0

async function withProgress<T>(
  start: (id: number) => Promise<T>,
  onProgress: (progress: Progress) => void,
): Promise<T> {
  const id = ++lines
  const listener = (_ipc: IpcRendererEvent, from: number, progress: Progress) => {
    if (from === id) onProgress(progress)
  }
  ipcRenderer.on("games:progress", listener)
  try {
    return await start(id)
  } finally {
    ipcRenderer.off("games:progress", listener)
  }
}

const api: DesktopApi = {
  settings: {
    get: () => ipcRenderer.invoke("settings:get"),
    set: (patch) => ipcRenderer.invoke("settings:set", patch),
  },
  engine: {
    status: () => ipcRenderer.invoke("engine:status"),
    newGame: (elo) => ipcRenderer.invoke("engine:new-game", elo),
    bestMove: (request) => ipcRenderer.invoke("engine:best-move", request),
    stop: () => ipcRenderer.invoke("engine:stop"),
    chooseBinary: () => ipcRenderer.invoke("engine:choose-binary"),
  },
  coach: {
    status: () => ipcRenderer.invoke("coach:status"),
    analyse: (moves) => ipcRenderer.invoke("coach:analyse", moves),
    speak: async (event, onText) => {
      const id = ++lines
      const listener = (_ipc: IpcRendererEvent, from: number, text: string) => {
        if (from === id) onText(text)
      }
      ipcRenderer.on("coach:text", listener)
      try {
        return await ipcRenderer.invoke("coach:speak", id, event)
      } finally {
        ipcRenderer.off("coach:text", listener)
      }
    },
    ask: async (input, onUpdate) => {
      const id = ++lines
      const listener = (_ipc: IpcRendererEvent, from: number, update: AskUpdate) => {
        if (from === id) onUpdate(update)
      }
      ipcRenderer.on("coach:ask-update", listener)
      try {
        return await ipcRenderer.invoke("coach:ask", id, input)
      } finally {
        ipcRenderer.off("coach:ask-update", listener)
      }
    },
    deepseekKey: () => ipcRenderer.invoke("coach:deepseek-key"),
    setDeepseekKey: (key) => ipcRenderer.invoke("coach:set-deepseek-key", key),
  },
  games: {
    parsePgn: (text) => ipcRenderer.invoke("games:parse-pgn", text),
    pickPgnFiles: () => ipcRenderer.invoke("games:pick-pgn-files"),
    fromChessCom: (username, months, onProgress) =>
      withProgress(
        (id) => ipcRenderer.invoke("games:from-chesscom", id, username, months),
        onProgress,
      ),
    review: (pgn, mode, onProgress) =>
      withProgress((id) => ipcRenderer.invoke("games:review", id, pgn, mode), onProgress),
    stopReview: () => ipcRenderer.send("games:stop-review"),
    legacy: () => ipcRenderer.invoke("games:legacy"),
  },
  puzzles: {
    next: (theme, difficulty) => ipcRenderer.invoke("puzzles:next", theme, difficulty),
  },
  session: {
    load: () => ipcRenderer.invoke("session:load"),
    save: (json) => ipcRenderer.invoke("session:save", json),
  },
  files: {
    savePgn: (pgn, suggestedName) => ipcRenderer.invoke("files:save-pgn", pgn, suggestedName),
  },
}

contextBridge.exposeInMainWorld("api", api)
