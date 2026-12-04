import type { Move } from "chess.js"

// Sounds are synthesized with Web Audio: a piece set down is a filtered burst of noise (the
// wood) over a short low thump (the board).
let context: AudioContext | null = null
let noise: AudioBuffer | null = null

function audio(): { ctx: AudioContext; noise: AudioBuffer } {
  context ??= new AudioContext()
  if (!noise) {
    noise = context.createBuffer(1, context.sampleRate * 0.25, context.sampleRate)
    const data = noise.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  }
  if (context.state === "suspended") void context.resume()
  return { ctx: context, noise }
}

function knock(at: number, { pitch = 1, volume = 0.5 } = {}) {
  const { ctx, noise } = audio()
  const start = ctx.currentTime + at

  const source = ctx.createBufferSource()
  source.buffer = noise
  const band = ctx.createBiquadFilter()
  band.type = "bandpass"
  band.frequency.value = 1900 * pitch
  band.Q.value = 2.5
  const click = ctx.createGain()
  click.gain.setValueAtTime(volume, start)
  click.gain.exponentialRampToValueAtTime(0.001, start + 0.05)
  source.connect(band).connect(click).connect(ctx.destination)
  source.start(start, Math.random() * 0.15, 0.06)

  const body = ctx.createOscillator()
  body.type = "sine"
  body.frequency.setValueAtTime(190 * pitch, start)
  body.frequency.exponentialRampToValueAtTime(90 * pitch, start + 0.08)
  const thump = ctx.createGain()
  thump.gain.setValueAtTime(volume * 0.9, start)
  thump.gain.exponentialRampToValueAtTime(0.001, start + 0.1)
  body.connect(thump).connect(ctx.destination)
  body.start(start)
  body.stop(start + 0.12)
}

function chime(at: number, notes: readonly number[], { volume = 0.12, length = 0.5 } = {}) {
  const { ctx } = audio()
  notes.forEach((frequency, i) => {
    const start = ctx.currentTime + at + i * 0.07
    const tone = ctx.createOscillator()
    tone.type = "triangle"
    tone.frequency.value = frequency
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0.0001, start)
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.015)
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length)
    tone.connect(gain).connect(ctx.destination)
    tone.start(start)
    tone.stop(start + length + 0.05)
  })
}

/** The sound of a move: a capture knocks harder, castling sets down two pieces, a promotion
 * chimes, and check adds a sharp ping. */
export function playMoveSound(move: Pick<Move, "san" | "captured" | "promotion">): void {
  if (move.san.startsWith("O-O")) {
    knock(0, { volume: 0.45 })
    knock(0.11, { pitch: 1.1, volume: 0.4 })
  } else if (move.captured) {
    knock(0, { pitch: 0.85, volume: 0.75 })
    knock(0.035, { pitch: 1.25, volume: 0.35 })
  } else {
    knock(0)
  }
  if (move.promotion) chime(0.08, [659, 880, 1319], { volume: 0.1, length: 0.45 })
  if (move.san.includes("+")) chime(0.05, [1568], { volume: 0.07, length: 0.25 })
}

/** The end of a game: a rising chord for a win, a falling one for a loss, level for a draw. */
export function playEndSound(result: "win" | "loss" | "draw"): void {
  const notes = { win: [523, 659, 784, 1047], loss: [494, 415, 330], draw: [523, 659, 523] }
  chime(0.15, notes[result], { volume: 0.11, length: 0.9 })
}
