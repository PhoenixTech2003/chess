/**
 * The page inside the engine's hidden WebView. The app sends it Stockfish's JS and WebAssembly
 * once, then each engine is a Worker: UCI lines go in and come back through postMessage.
 */
export const ENGINE_PAGE = `<!doctype html><meta charset="utf-8"><script>
const workers = new Map()
const waiting = []
let source = null
const post = (message) => window.ReactNativeWebView.postMessage(JSON.stringify(message))

function bytes(base64) {
  const text = atob(base64)
  const out = new Uint8Array(text.length)
  for (let i = 0; i < text.length; i++) out[i] = text.charCodeAt(i)
  return out
}

function open(id) {
  const worker = new Worker(source.js + "#" + encodeURIComponent(source.wasm))
  worker.onmessage = (event) => post({ id, line: String(event.data) })
  worker.onerror = (event) => post({ id, exit: event.message || "Stockfish stopped" })
  workers.set(id, worker)
}

function handle(message) {
  if (message.type === "load") {
    source = {
      js: URL.createObjectURL(new Blob([message.js], { type: "text/javascript" })),
      wasm: URL.createObjectURL(new Blob([bytes(message.wasm)], { type: "application/wasm" })),
    }
    waiting.splice(0).forEach(handle)
    return
  }
  if (!source) return void waiting.push(message)
  if (message.type === "open") open(message.id)
  if (message.type === "cmd") workers.get(message.id)?.postMessage(message.line)
  if (message.type === "close") {
    workers.get(message.id)?.terminate()
    workers.delete(message.id)
  }
}

const receive = (event) => {
  try { handle(JSON.parse(event.data)) } catch (error) { post({ error: String(error) }) }
}
window.addEventListener("message", receive)
document.addEventListener("message", receive)
post({ ready: true })
</script>`
