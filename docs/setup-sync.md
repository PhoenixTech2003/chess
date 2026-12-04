# Setting up sync (Convex + WorkOS) and the phone app

Both apps work without any of this: everything is saved on the device. These steps turn on
signing in and syncing between the desktop app and the phone.

## 1. Convex

```sh
cd packages/backend
bun run dev        # runs `convex dev`: log in, create a project, keep it running
```

The first run asks you to log in and creates a dev deployment. It writes `CONVEX_DEPLOYMENT`
and `CONVEX_URL` to `packages/backend/.env.local`. Note the URL; it looks like
`https://happy-otter-123.convex.cloud`. The deploy fails until step 3 sets the WorkOS variables;
that's expected.

## 2. WorkOS

1. Sign up at https://dashboard.workos.com and open the **Staging** environment.
2. **Authentication → AuthKit**: set it up (this turns on User Management).
3. **Authentication → Methods**: turn on **Magic Auth** (email codes). The apps have their own
   sign-in screens and never show the hosted AuthKit page, so the other methods can stay off.
4. **API Keys**: copy the **API key** (`sk_test_…`) and the **Client ID** (`client_…`).
5. **Webhooks → Create endpoint**:
   - URL: `https://<your-deployment>.convex.site/workos/webhook` (note **.site**, not .cloud)
   - Events: `user.created`, `user.updated`, `user.deleted`
   - Copy the endpoint's **signing secret**.

## 3. Give Convex the WorkOS keys

```sh
cd packages/backend
bunx convex env set WORKOS_CLIENT_ID client_...
bunx convex env set WORKOS_API_KEY sk_test_...
bunx convex env set WORKOS_WEBHOOK_SECRET ...
```

`convex dev` picks these up and deploys.

## 4. Point the apps at Convex

Desktop: create `apps/desktop/.env`:

```sh
VITE_CONVEX_URL=https://<your-deployment>.convex.cloud
```

Phone: create `apps/mobile/.env`:

```sh
EXPO_PUBLIC_CONVEX_URL=https://<your-deployment>.convex.cloud
```

Restart the apps after changing these. On desktop, sign in from **Settings → Account and sync**.
On the phone, it's the **You** tab. Enter your email, then the six-digit code WorkOS sends you.

## 5. Running the phone app

```sh
cd apps/mobile
bun run start              # then scan the QR code with Expo Go
```

Every native module the app uses ships in Expo Go. To install it as its own app, make a build once:
`bunx expo run:android` (or `bunx expo run:ios` on a Mac with Xcode), or build in the cloud with
`bunx eas-cli build --profile development`.

For a phone on the same Wi-Fi, use the LAN address `expo start` prints. A local Convex backend
(`127.0.0.1`) isn't reachable from a phone; use the cloud deployment from step 1.

## Going to production

Repeat steps 2–3 in WorkOS's **Production** environment against a production deployment
(`bunx convex deploy`), and use that deployment's URL in the apps' env files.

## How sync works

- Each app keeps its own copy: IndexedDB on desktop, SQLite on the phone (Legend-State persistence).
- Signed in, changes go up through Convex mutations, and each device watches a tiny `sync.version`
  query, pulling only rows changed since its last sync. Offline changes wait and retry.
- Deletes are soft (`deleted: true`), so they reach every device.
- Reviews load per game, on demand. Games carry their mistakes, so puzzles from your own games work
  without downloading every review.
- Deleting your account removes the synced copy and the WorkOS user. Each device keeps its local
  copy.

## Releasing

### Phone (EAS)

The project is `@retr0265/chess` on Expo. Builds and updates read `EXPO_PUBLIC_CONVEX_URL` from
the EAS environment of the same name (`preview` and `production` point at production Convex,
`development` at dev). The repo has no git commits yet, so run EAS from `apps/mobile` with:

```sh
export EAS_NO_VCS=1 EAS_PROJECT_ROOT="$(git rev-parse --show-toplevel)"
```

- New build (needed when native code or `app.json` changes):
  `bunx eas-cli build --platform android --profile preview`
- JavaScript-only change, sent over the air to installed preview builds:
  `bunx eas-cli update --channel preview --environment preview --message "What changed"`

`runtimeVersion` uses the `fingerprint` policy: an update only reaches builds whose native code
matches. If `eas update` prints a runtime version no build has, make a new build. Installed apps
download updates at launch and when reopened, then offer to restart into them.

### Desktop

```sh
cd apps/desktop && bun run package     # reads .env.production
cp release/Chess-*.AppImage ~/Applications/Chess.AppImage
```

### Token issuer (`WORKOS_JWT_ISSUER`)

WorkOS access tokens name an issuer that can carry a different client ID than your app's (it's the
environment's own ID). Convex rejects tokens whose issuer it doesn't expect, and the app then stays
"Offline". Look the issuer up from your client ID and set it on each deployment:

```sh
curl -s https://api.workos.com/user_management/<WORKOS_CLIENT_ID>/.well-known/openid-configuration | grep -o '"issuer":"[^"]*"'
bunx convex env set [--prod] WORKOS_JWT_ISSUER <that issuer>
```
