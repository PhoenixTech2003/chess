import { expect, test } from "bun:test"
import { askLine } from "@chess/game"
import { renderToStaticMarkup } from "react-dom/server"
import { AskAnswer } from "../src/AskAnswer"

test("the board opens at Iris's step with the marks oriented for Black", () => {
  const line = askLine({
    label: "A",
    kind: "best",
    fen: "r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4",
    uci: ["h5f7"],
    score: { mate: 1 },
  })
  const markup = renderToStaticMarkup(
    <AskAnswer
      parts={[
        { text: "Look at f7." },
        { line, step: 1, notes: [{ from: "f7", to: "f7" }] },
        { text: "That is mate." },
      ]}
      streaming={false}
      orientation="b"
    />,
  )
  expect(markup).toContain('aria-label="Line A, after 1 of 1 moves"')
  expect(markup).toContain('<circle cx="2.5" cy="6.5"')
  expect(markup).toContain('aria-label="Previous move in Line [A]"')
  expect(markup).toContain('aria-label="Expand Line [A] board"')
  expect(markup).toContain("Circled f7.")
  expect(markup).toContain("Look at f7.")
  expect(markup.indexOf("Look at f7.")).toBeLessThan(markup.indexOf("<figure"))
  expect(markup.indexOf("That is mate.")).toBeGreaterThan(markup.indexOf("</figure>"))
})
