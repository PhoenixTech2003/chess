import type { AuthConfig } from "convex/server"

// WorkOS signs the access tokens the apps get from `session.verifyCode` and `session.refresh`;
// Convex checks them against WorkOS's public keys for this client.
const clientId = process.env.WORKOS_CLIENT_ID
const jwks = `https://api.workos.com/sso/jwks/${clientId}`

// The tokens' `iss` names the WorkOS environment's first client, which can differ from
// WORKOS_CLIENT_ID. When it does, set WORKOS_JWT_ISSUER to the `iss` the tokens carry.
const issuer = process.env.WORKOS_JWT_ISSUER ?? `https://api.workos.com/user_management/${clientId}`

export default {
  providers: [
    {
      type: "customJwt",
      issuer: "https://api.workos.com/",
      algorithm: "RS256",
      jwks,
      applicationID: clientId,
    },
    { type: "customJwt", issuer, algorithm: "RS256", jwks },
  ],
} satisfies AuthConfig
