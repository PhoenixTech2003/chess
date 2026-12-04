import { createInterface } from "node:readline"

const log: string[] = []
const reply = (line: string) => process.stdout.write(`${line}\n`)

createInterface({ input: process.stdin }).on("line", (line) => {
  log.push(line)
  if (line === "uci") {
    reply("id name FakeFish 1")
    reply("uciok")
  } else if (line === "isready") {
    reply("readyok")
  } else if (line.startsWith("go")) {
    reply("info depth 1 score cp 20 pv e2e4")
    reply(log.some((entry) => entry.includes("moves")) ? "bestmove e7e5" : "bestmove e2e4")
  } else if (line === "dump") {
    reply(`log ${JSON.stringify(log)}`)
  } else if (line === "quit") {
    process.exit(0)
  }
})
