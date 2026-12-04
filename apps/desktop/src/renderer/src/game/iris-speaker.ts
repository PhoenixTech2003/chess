import type { IrisMood } from "@chess/game"
import type { IrisVoice } from "../../../shared/api"

// Short reactions (a gasp, a sigh, a laugh) recorded ahead of time with Chatterbox, in three
// voices. They play the moment a move is rated.
const CLIPS = import.meta.glob<string>("../assets/iris/*/*.ogg", {
  eager: true,
  query: "?url",
  import: "default",
})

function clipsFor(voice: IrisVoice, mood: IrisMood): string[] {
  return Object.entries(CLIPS)
    .filter(([path]) => path.includes(`/${voice}/${mood}-`))
    .map(([, url]) => url)
}

/** Plays Iris's recorded reactions, one at a time. */
export class IrisSpeaker {
  private playing: HTMLAudioElement | null = null
  private lastClip = ""

  react(voice: IrisVoice, mood: IrisMood): void {
    const clips = clipsFor(voice, mood).filter((clip) => clip !== this.lastClip)
    const clip = clips[Math.floor(Math.random() * clips.length)]
    if (!clip) return
    this.hush()
    this.lastClip = clip
    this.start(new Audio(clip))
  }

  hush(): void {
    this.playing?.pause()
    this.playing = null
  }

  private start(audio: HTMLAudioElement): void {
    this.playing = audio
    void audio.play().catch(() => undefined)
  }
}
