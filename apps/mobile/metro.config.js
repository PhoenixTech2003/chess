// Expo configures Metro for the bun workspace itself. Stockfish's WebAssembly build ships as
// assets (.wasm, and its JS as .txt) for the engine's WebView.
const { getDefaultConfig } = require("expo/metro-config")

const config = getDefaultConfig(__dirname)
config.resolver.assetExts.push("wasm", "txt")

module.exports = config
