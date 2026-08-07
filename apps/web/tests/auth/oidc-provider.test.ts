import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const configureOidc = () => {
  vi.stubEnv(
    "OIDC_ISSUER",
    "https://identity.example.com/application/provider",
  );
  vi.stubEnv("OIDC_CLIENT_ID", "client-id");
  vi.stubEnv("OIDC_CLIENT_SECRET", "client-secret");
};

describe("generic OIDC provider", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("OIDC_ISSUER", "");
    vi.stubEnv("OIDC_CLIENT_ID", "");
    vi.stubEnv("OIDC_CLIENT_SECRET", "");
    vi.stubEnv("OIDC_ONLY", "");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("fails closed when configuration is incomplete", async () => {
    vi.stubEnv("OIDC_ISSUER", "https://identity.example.com");

    await expect(import("@/lib/auth/oidc-provider")).rejects.toThrow(
      "must be configured together",
    );
  });

  it("requires HTTPS in production", async () => {
    configureOidc();
    vi.stubEnv("OIDC_ISSUER", "http://identity.example.com");

    await expect(import("@/lib/auth/oidc-provider")).rejects.toThrow(
      "must use HTTPS",
    );
  });

  it("enables PKCE, state, and nonce checks", async () => {
    configureOidc();

    const { oidcProvider } = await import("@/lib/auth/oidc-provider");

    expect(oidcProvider).toMatchObject({
      id: "oidc",
      idToken: true,
      checks: ["pkce", "state", "nonce"],
      issuer: "https://identity.example.com/application/provider",
    });
  });

  it("rejects identities without a verified email claim", async () => {
    configureOidc();
    const { oidcProvider } = await import("@/lib/auth/oidc-provider");
    const profile = oidcProvider?.profile;

    expect(profile).toBeTypeOf("function");
    expect(() =>
      profile?.({
        sub: "subject",
        email: "person@example.com",
        email_verified: false,
      }),
    ).toThrow("verified identity");
  });
});
