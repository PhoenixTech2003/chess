import type { DesktopApi } from "../../shared/api"

declare global {
  interface Window {
    api: DesktopApi
  }
  interface ImportMetaEnv {
    readonly VITE_CONVEX_URL?: string
  }
}
