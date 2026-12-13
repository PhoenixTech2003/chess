import type { Move } from "chess.js"
import boardUrl from "../assets/board/board.wav?inline"

let context: AudioContext | undefined
let bank: Promise<AudioBuffer> | undefined

// One inline recording keeps the first move available offline under Electron's file:// URL.
function audio() {
  context ??= new AudioContext({ latencyHint: "interactive" })
  if (context.state === "suspended") void context.resume()
  return context
}

function samples(ctx: AudioContext) {
  if (!bank) {
    const bytes = atob(boardUrl.slice(boardUrl.indexOf(",") + 1))
    bank = ctx.decodeAudioData(Uint8Array.from(bytes, (c) => c.charCodeAt(0)).buffer)
  }
  return bank
}

// Offsets in the recording, measured in 200 ms slots. Avoid repeating a take
// even when several pawns move in succession.
const landing = { p: 0, n: 3, b: 3, r: 6, q: 6, k: 6 }
const contact = 9
const previous = new Map<number, number>()

function take(first: number) {
  const count = first === contact ? 2 : 3
  const last = previous.get(first)
  let slot = first + Math.floor(Math.random() * (last === undefined ? count : count - 1))
  if (last !== undefined && slot >= last) slot++
  previous.set(first, slot)
  return slot
}

function tap(ctx: AudioContext, buffer: AudioBuffer, at: number, first: number, level: number) {
  const source = ctx.createBufferSource()
  source.buffer = buffer
  source.playbackRate.value = 0.97 + Math.random() * 0.06
  const gain = ctx.createGain()
  gain.gain.value = level
  source.connect(gain).connect(ctx.destination)
  source.start(at, take(first) * 0.2, 0.2)
}

// A soft mallet with a short-lived overtone leaves the piece impact audible.
function note(ctx: AudioContext, at: number, hz: number, level: number, decay: number) {
  for (const harmonic of [1, 3]) {
    const tone = ctx.createOscillator()
    tone.frequency.value = hz * harmonic
    const gain = ctx.createGain()
    const end = at + decay / harmonic
    gain.gain.setValueAtTime(0, at)
    gain.gain.linearRampToValueAtTime(level / harmonic ** 2, at + 0.006)
    gain.gain.exponentialRampToValueAtTime(0.0001, end)
    tone.connect(gain).connect(ctx.destination)
    tone.start(at)
    tone.stop(end)
  }
}

function play(ctx: AudioContext, buffer: AudioBuffer, move: MoveSound) {
  const now = ctx.currentTime
  const at = now + (move.captured ? 0.064 : 0)
  if (move.captured) tap(ctx, buffer, now, contact, 0.62)
  const piece = move.promotion ?? move.piece
  tap(ctx, buffer, at, landing[piece], move.captured ? 1.08 : piece === "p" ? 0.72 : 0.88)
  if (move.san.startsWith("O-O")) tap(ctx, buffer, at + 0.145, landing.r, 0.8)
  if (move.promotion) {
    note(ctx, at + 0.08, 523, 0.05, 0.46)
    note(ctx, at + 0.17, 784, 0.042, 0.55)
  } else if (move.san.endsWith("+")) {
    note(ctx, at + 0.075, 880, 0.034, 0.27)
  }
}

type MoveSound = Pick<Move, "piece" | "san" | "captured" | "promotion">

export function playMoveSound(move: MoveSound): void {
  const ctx = audio()
  void samples(ctx).then((buffer) => play(ctx, buffer, move))
}

export function playEndSound(result: "win" | "loss" | "draw"): void {
  const ctx = audio()
  const notes = { win: [392, 494, 587, 784], loss: [392, 330, 247], draw: [392, 440, 392] }
  const start = ctx.currentTime + 0.25
  notes[result].forEach((hz, i) => {
    note(ctx, start + i * 0.115, hz, 0.058, 1.05)
  })
}
