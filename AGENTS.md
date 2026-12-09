# Chess

A chess app for desktop and phones: you play Stockfish at a chosen strength, review games and solve
puzzles. Signed in, the library syncs between devices (setup: `docs/setup-sync.md`).

## Layout

- `apps/desktop`: Electron app (electron-vite). `src/main` runs Stockfish and stores settings,
  `src/preload` exposes the typed `window.api` bridge, `src/renderer` is the React UI.
- `apps/mobile`: Expo (SDK 58, expo-router) app. Stockfish's WebAssembly build runs in a hidden
  WebView (`src/engine`). Read the versioned Expo docs before using an Expo API, and add packages
  with `bunx expo install`.
- `packages/backend`: Convex functions and schema; WorkOS AuthKit component for users.
- `packages/sync`: Legend-State library (games, reviews, puzzle attempts) synced with Convex, and
  the email-code sign-in the apps use.
- `packages/node`: what the desktop app runs on Node: the coach (Gemma through litert-lm),
  PGN and chess.com import, reviewing a game with Stockfish, the local sign-in server.
- `packages/core`: the game against Stockfish as a plain store (`createChessGame`), the React hooks
  over it (`useChessGame`, `usePuzzle`, `useCoach`), puzzle themes and where puzzles come from.
- `packages/engine`: UCI client over a transport: a process (`@chess/engine/node`) or a WebView.
- `packages/game`: chess.js helpers: strength presets, clocks, piece identity for animations,
  game outcomes, board themes, replaying and summarising reviewed games. Pure TypeScript, no DOM.
- `packages/ui`: React components and design tokens (`tokens.css`), built on ui-sdk and Motion.

## Commands

Package manager is **bun**, with the hoisted linker (`bunfig.toml`): isolated installs leave
duplicate Expo native modules. Don't run `dev` or `build` unless asked.

- `bun run typecheck`, `bun run lint`, `bun run test`

## ui-sdk (desktop)

Before using ui-sdk, follow the ui-sdk skill in `.claude/skills/ui-sdk` and read
`apps/desktop/node_modules/@ui-sdk/react/docs/llms.txt`. To build a new component (like the board),
also search `node_modules/@ui-sdk/react/docs/core.md` by heading, and read `rendering.md` next to it.

- Import components from their entries (`@ui-sdk/react/slider`), never a package root.
- Style from `data-slot` and state attributes (`data-pressed`, `data-checked`, `data-open`).
- `@layer ui-sdk;` stays at the top of the renderer's global stylesheet.

## Motion (desktop)

Motion (`motion/react`) is for the board and a few big moments only. ui-sdk popups animate with
CSS on `data-starting-style` / `data-ending-style`. The app wraps everything in
`<MotionConfig reducedMotion="user">`.
