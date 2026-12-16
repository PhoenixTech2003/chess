import { expect, spyOn, test } from "bun:test"
import { createCoach } from "./coach"

test("DeepSeek failures use E4B for chat and reactions while local-only play respects the selection", async () => {
  const requests: string[] = []
  const respond = async (url: string | Request | URL, init?: RequestInit) => {
    if (String(url).endsWith("/models")) return Response.json({ data: [] })
    const body = JSON.parse(String(init?.body))
    requests.push(body.model)
    if (String(url).startsWith("https://")) return new Response("Unavailable", { status: 503 })
    const chunk = {
      choices: [{ index: 0, delta: { content: "White is to move." }, finish_reason: "stop" }],
    }
    return new Response(`data: ${JSON.stringify(chunk)}\n\ndata: [DONE]\n\n`, {
      headers: { "Content-Type": "text/event-stream" },
    })
  }
  const fetchMock = spyOn(globalThis, "fetch").mockImplementation(
    Object.assign(respond, { preconnect: fetch.preconnect }),
  )
  const errors = spyOn(console, "error").mockImplementation(() => {})
  const settings = { enginePath: "stockfish", coachModel: "gemma4-e2b", deepseekApiKey: "test" }
  const coach = createCoach({ dataDir: ".", settings: async () => settings })
  const input = {
    mode: "review",
    fen: "8/5pk1/6p1/8/3K4/8/5PPP/8 w - - 0 1",
    question: "Whose turn is it?",
  }
  try {
    const answer = await coach.ask(input, () => {})
    expect(answer.parts).toEqual([{ text: "White is to move." }])
    expect(requests).toEqual(["deepseek-flash", "gemma4-e4b"])
    requests.length = 0
    await coach.speak(
      {
        mover: "player",
        rating: "good",
        standing: "equal",
        arrow: false,
        mark: false,
        streak: 0,
        phase: "opening",
      },
      () => {},
    )
    expect(requests).toEqual(["deepseek-flash", "gemma4-e4b"])
    requests.length = 0
    settings.deepseekApiKey = ""
    await coach.ask(input, () => {})
    expect(requests).toEqual(["gemma4-e2b"])
  } finally {
    coach.shutdown()
    errors.mockRestore()
    fetchMock.mockRestore()
  }
})
