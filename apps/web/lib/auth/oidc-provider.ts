import type { OAuthConfig } from "next-auth/providers/oauth";

type OidcProfile = {
  sub?: unknown;
  email?: unknown;
  email_verified?: unknown;
  name?: unknown;
  preferred_username?: unknown;
  picture?: unknown;
};

const issuerValue = process.env.OIDC_ISSUER?.trim();
const clientId = process.env.OIDC_CLIENT_ID?.trim();
const clientSecret = process.env.OIDC_CLIENT_SECRET?.trim();
const configuredValues = [issuerValue, clientId, clientSecret].filter(Boolean);

export const oidcOnly = process.env.OIDC_ONLY === "true";
export const oidcEnabled = configuredValues.length === 3;

if (configuredValues.length > 0 && configuredValues.length < 3) {
  throw new Error(
    "OIDC_ISSUER, OIDC_CLIENT_ID, and OIDC_CLIENT_SECRET must be configured together.",
  );
}

if (oidcOnly && configuredValues.length !== 3) {
  throw new Error("OIDC_ONLY requires a complete OIDC configuration.");
}

const normalizeIssuer = (value: string) => {
  const issuer = new URL(value);
  const localDevelopmentIssuer =
    process.env.NODE_ENV !== "production" &&
    ["localhost", "127.0.0.1", "::1"].includes(issuer.hostname);

  if (issuer.protocol !== "https:" && !localDevelopmentIssuer) {
    throw new Error("OIDC_ISSUER must use HTTPS.");
  }
  if (issuer.username || issuer.password || issuer.search || issuer.hash) {
    throw new Error(
      "OIDC_ISSUER must not contain credentials, query, or fragment data.",
    );
  }

  return issuer.toString().replace(/\/$/, "");
};

export const oidcProvider = oidcEnabled
  ? ({
      id: "oidc",
      name: "Single Sign-On",
      type: "oauth",
      idToken: true,
      issuer: normalizeIssuer(issuerValue!),
      wellKnown: `${normalizeIssuer(issuerValue!)}/.well-known/openid-configuration`,
      checks: ["pkce", "state", "nonce"],
      authorization: { params: { scope: "openid email profile" } },
      clientId: clientId!,
      clientSecret: clientSecret!,
      profile(profile: OidcProfile) {
        if (
          typeof profile.sub !== "string" ||
          typeof profile.email !== "string" ||
          profile.email_verified !== true
        ) {
          throw new Error(
            "The OIDC provider did not return a verified identity.",
          );
        }

        return {
          id: profile.sub,
          email: profile.email,
          name:
            typeof profile.name === "string"
              ? profile.name
              : typeof profile.preferred_username === "string"
                ? profile.preferred_username
                : null,
          image: typeof profile.picture === "string" ? profile.picture : null,
        };
      },
    } satisfies OAuthConfig<OidcProfile>)
  : null;
