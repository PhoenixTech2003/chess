import { AuthKit } from "@convex-dev/workos-authkit"
import { components } from "./_generated/api"
import type { DataModel } from "./_generated/dataModel"

/** Keeps WorkOS users in the component's table (by webhook) and holds the WorkOS client. */
export const authKit = new AuthKit<DataModel>(components.workOSAuthKit)
