const requiredVariables = [
  "CRON_SECRET",
  "DATABASE_URL",
  "ENCRYPTION_KEY",
  "NEXTAUTH_SECRET",
  "NEXTAUTH_URL",
  "NEXT_PUBLIC_APP_DOMAIN",
  "NEXT_PUBLIC_APP_SHORT_DOMAIN",
  "OIDC_CLIENT_ID",
  "OIDC_CLIENT_SECRET",
  "OIDC_ISSUER",
  "OIDC_ONLY",
  "PLANETSCALE_DATABASE_URL",
  "QSTASH_CURRENT_SIGNING_KEY",
  "QSTASH_NEXT_SIGNING_KEY",
  "QSTASH_TOKEN",
  "QSTASH_URL",
  "STORAGE_ACCESS_KEY_ID",
  "STORAGE_BASE_URL",
  "STORAGE_ENDPOINT",
  "STORAGE_PRIVATE_BUCKET",
  "STORAGE_PUBLIC_BUCKET",
  "STORAGE_SECRET_ACCESS_KEY",
  "TEAM_ID_VERCEL",
  "TINYBIRD_API_KEY",
  "TINYBIRD_API_URL",
  "UPSTASH_REDIS_REST_TOKEN",
  "UPSTASH_REDIS_REST_URL",
  "VERCEL_API_KEY",
  "VERCEL_PROJECT_ID",
];

const httpsVariables = [
  "NEXTAUTH_URL",
  "OIDC_ISSUER",
  "PLANETSCALE_DATABASE_URL",
  "QSTASH_URL",
  "STORAGE_BASE_URL",
  "STORAGE_ENDPOINT",
  "TINYBIRD_API_URL",
  "UPSTASH_REDIS_REST_URL",
];

const missing = requiredVariables.filter((name) => !process.env[name]?.trim());
const invalid = httpsVariables.filter((name) => {
  const value = process.env[name];
  if (!value) return false;

  try {
    return new URL(value).protocol !== "https:";
  } catch {
    return true;
  }
});

if (process.env.OIDC_ONLY && process.env.OIDC_ONLY !== "true") {
  invalid.push("OIDC_ONLY");
}
if (
  process.env.VERCEL_PROJECT_ID &&
  !process.env.VERCEL_PROJECT_ID.startsWith("prj_")
) {
  invalid.push("VERCEL_PROJECT_ID");
}

if (missing.length || invalid.length) {
  if (missing.length) {
    console.error(`Missing required environment variables: ${missing.join(", ")}`);
  }
  if (invalid.length) {
    console.error(
      `Invalid required environment variables: ${[...new Set(invalid)].join(", ")}`,
    );
  }
  process.exit(1);
}

console.log(
  `Self-host environment preflight passed (${requiredVariables.length} variables present; values not logged).`,
);
