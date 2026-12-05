import type { OpenTransport } from "@chess/engine"
import { Asset } from "expo-asset"
import { File } from "expo-file-system"
import { type ComponentType, type Ref, useEffect, useRef, useState } from "react"
import { View } from "react-native"
import WebViewClass, { type WebViewMessageEvent, type WebViewProps } from "react-native-webview"
import { ENGINE_PAGE } from "./page"

type Handlers = Parameters<OpenTransport>[0]
type WebViewHandle = { postMessage(message: string): void }

// react-native-webview 14 declares WebView as a class that React 19.3's JSX types reject; this is
// the same component, typed by what's used here.
const WebView = WebViewClass as unknown as ComponentType<
  WebViewProps & { ref?: Ref<WebViewHandle> }
>
type Outgoing =
  | { type: "load"; js: string; wasm: string }
  | { type: "open"; id: number }
  | { type: "cmd"; id: number; line: string }
  | { type: "close"; id: number }

const channels = new Map<number, Handlers>()
const queue: Outgoing[] = []
let view: WebViewHandle | null = null
let loaded = false
let nextId = 1

function send(message: Outgoing) {
  if (view && (loaded || message.type === "load")) view.postMessage(JSON.stringify(message))
  else queue.push(message)
}

/** Stockfish on the phone: a Worker in the hidden WebView that `EngineHost` renders. */
export const webTransport: OpenTransport = (handlers) => {
  const id = nextId++
  channels.set(id, handlers)
  send({ type: "open", id })
  return {
    write: (line) => send({ type: "cmd", id, line }),
    close: () => {
      channels.delete(id)
      send({ type: "close", id })
    },
  }
}

async function engineSource() {
  const [js, wasm] = await Asset.loadAsync([
    require("../../assets/engine/stockfish-js.txt"),
    require("../../assets/engine/stockfish.wasm"),
  ])
  if (!js?.localUri || !wasm?.localUri) throw new Error("Stockfish's files are missing")
  return { js: await new File(js.localUri).text(), wasm: await new File(wasm.localUri).base64() }
}

/** Every engine dies with the WebView; the games' code starts a new one on its next move. */
function lost(reason: string) {
  loaded = false
  for (const [id, handlers] of channels) {
    channels.delete(id)
    handlers.onExit(new Error(reason))
  }
}

/** Renders the WebView Stockfish runs in. Mount it once, near the root. */
export function EngineHost() {
  const ref = useRef<WebViewHandle>(null)
  const [generation, setGeneration] = useState(0)

  useEffect(
    () => () => {
      view = null
    },
    [],
  )

  async function start() {
    view = ref.current
    try {
      const source = await engineSource()
      send({ type: "load", ...source })
      loaded = true
      for (const message of queue.splice(0)) send(message)
    } catch (error) {
      lost(error instanceof Error ? error.message : String(error))
    }
  }

  function onMessage(event: WebViewMessageEvent) {
    const message = JSON.parse(event.nativeEvent.data) as {
      ready?: boolean
      id?: number
      line?: string
      exit?: string
      error?: string
    }
    if (message.ready) return void start()
    if (message.error) return console.warn("Engine page:", message.error)
    const handlers = message.id === undefined ? undefined : channels.get(message.id)
    if (!handlers || message.id === undefined) return
    if (message.line !== undefined)
      for (const line of message.line.split("\n")) handlers.onLine(line)
    if (message.exit) {
      channels.delete(message.id)
      handlers.onExit(new Error(message.exit))
    }
  }

  function crashed() {
    lost("Stockfish stopped. It will restart on the next move.")
    setGeneration((value) => value + 1)
  }

  return (
    <View pointerEvents="none" style={{ position: "absolute", width: 1, height: 1, opacity: 0 }}>
      <WebView
        key={generation}
        ref={ref}
        source={{ html: ENGINE_PAGE, baseUrl: "https://engine.chess.local/" }}
        originWhitelist={["*"]}
        javaScriptEnabled
        onMessage={onMessage}
        onRenderProcessGone={crashed}
        onContentProcessDidTerminate={crashed}
      />
    </View>
  )
}
