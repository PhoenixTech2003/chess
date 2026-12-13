import type { Move } from "chess.js"
import { useAudioPlayer } from "expo-audio"
import { useCallback, useRef } from "react"
import { settings$ } from "@/data/settings"

const taps = [
  require("../../assets/board/tap0.wav"),
  require("../../assets/board/tap1.wav"),
  require("../../assets/board/tap2.wav"),
  require("../../assets/board/tap3.wav"),
  require("../../assets/board/tap4.wav"),
  require("../../assets/board/tap5.wav"),
  require("../../assets/board/tap6.wav"),
  require("../../assets/board/tap7.wav"),
  require("../../assets/board/tap8.wav"),
  require("../../assets/board/capture0.wav"),
  require("../../assets/board/capture1.wav"),
]
const endings = {
  win: require("../../assets/board/win.wav"),
  loss: require("../../assets/board/loss.wav"),
  draw: require("../../assets/board/draw.wav"),
}
const landing = { p: 0, n: 3, b: 3, r: 6, q: 6, k: 6 }

export function useBoardSounds() {
  const sound = useAudioPlayer(null)
  const chime = useAudioPlayer(null)
  const last = useRef(new Map<number, number>())
  const playMove = useCallback(
    (move: Move) => {
      if (!settings$.boardSounds.peek()) return
      const first = move.captured ? 9 : landing[move.promotion ?? move.piece]
      const previous = last.current.get(first)
      const count = first === 9 ? 2 : 3
      let index = first + Math.floor(Math.random() * (previous === undefined ? count : count - 1))
      if (previous !== undefined && index >= previous) index++
      last.current.set(first, index)
      sound.replace(
        move.san.startsWith("O-O") ? require("../../assets/board/castle.wav") : taps[index],
      )
      sound.play()
      if (move.promotion || move.san.endsWith("+")) {
        chime.replace(
          move.promotion
            ? require("../../assets/board/promote.wav")
            : require("../../assets/board/check.wav"),
        )
        chime.play()
      }
    },
    [sound, chime],
  )
  const playEnd = useCallback(
    (result: keyof typeof endings) => {
      if (!settings$.boardSounds.peek()) return
      chime.replace(endings[result])
      chime.play()
    },
    [chime],
  )
  return { playMove, playEnd }
}
