import {
  LOCALHOST_GEO_DATA,
  LOCALHOST_IP,
  capitalize,
  fetchWithRetry,
  getDomainWithoutWWW,
} from "@dub/utils";
import { EU_COUNTRY_CODES } from "@dub/utils/src/constants/countries";
import { geolocation, ipAddress, waitUntil } from "@vercel/functions";
import { userAgent } from "next/server";
import { recordClickCache } from "../api/links/record-click-cache";
import { detectBot } from "../middleware/utils/detect-bot";
import { detectQr } from "../middleware/utils/detect-qr";
import { getIdentityHash } from "../middleware/utils/get-identity-hash";
import { enrichIpAddress } from "../middleware/utils/ip2location";
import { redis } from "../upstash";
import { publishLinkClickEvent } from "../upstash/redis-streams/link-click-events";
import { publishWorkspaceClickEvent } from "../upstash/redis-streams/workspace-click-events";

/**
 * Recording clicks with geo, ua, referer and timestamp data
 **/
export async function recordClick({
  req,
  clickId,
  workspaceId,
  linkId,
  domain,
  key,
  url,
  programId,
  partnerId,
  skipRatelimit,
  timestamp,
  referrer,
  trigger = "link",
  shouldCacheClickId,
}: {
  req: Request;
  clickId?: string;
  linkId: string;
  workspaceId?: string;
  domain: string;
  key: string;
  url?: string;
  programId?: string;
  partnerId?: string;
  skipRatelimit?: boolean;
  timestamp?: string;
  referrer?: string;
  trigger?: string;
  shouldCacheClickId?: boolean;
}) {
  if (!clickId) {
    return null;
  }

  const searchParams = new URL(req.url).searchParams;

  // only track the click when there is no `dub-no-track` header or query param
  if (req.headers.has("dub-no-track") || searchParams.has("dub-no-track")) {
    return null;
  }

  const ua = userAgent(req);

  // only do bot checks for non deep link requests (link clicks/qr code scans)
  if (trigger !== "deeplink") {
    const isBot = detectBot(req);

    // don't record clicks from bots
    if (isBot) {
      console.log(`Click not recorded ❌ – Bot detected.`, {
        ua,
        isBot,
      });
      return null;
    }
  }

  const identityHash = await getIdentityHash(req);

  // by default, we deduplicate clicks for a domain + key pair from the same IP address – only record 1 click per hour
  // we only need to do these if skipRatelimit is not true (we skip it in /api/track/:path endpoints)
  if (!skipRatelimit) {
    try {
      // here, we check if the clickId is cached in Redis within the last hour
      const cachedClickId = await recordClickCache.get({
        domain,
        key,
        identityHash,
      });
      if (cachedClickId) {
        return null;
      }
    } catch (error) {
      console.error(`[recordClickCache error]: ${error}`);
      // if redis fails, return null so we don't overwhelm TB/MySQL
      return null;
    }
  }

  const isQr = detectQr(req);
  if (isQr) {
    trigger = "qr";
  }

  const ip =
    process.env.VERCEL === "1"
      ? ipAddress(req)
      : req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
        req.headers.get("x-real-ip") ||
        LOCALHOST_IP;
  const localIpData =
    process.env.DUB_SELF_HOSTED === "1" && typeof ip === "string"
      ? await enrichIpAddress(ip)
      : null;

  // get continent, region & geolocation data
  // interesting, geolocation().region is Vercel's edge region – NOT the actual region
  // so we use the x-vercel-ip-country-region to get the actual region
  const { continent, region } = localIpData
    ? localIpData
    : process.env.VERCEL === "1"
      ? {
          continent: req.headers.get("x-vercel-ip-continent"),
          region: req.headers.get("x-vercel-ip-country-region"),
        }
      : LOCALHOST_GEO_DATA;

  const geo = localIpData
    ? {
        country: localIpData.country,
        city: localIpData.city,
        latitude: localIpData.latitude,
        longitude: localIpData.longitude,
        region: "",
      }
    : process.env.VERCEL === "1"
      ? geolocation(req)
      : LOCALHOST_GEO_DATA;

  const isEuCountry = geo.country && EU_COUNTRY_CODES.includes(geo.country);

  const referer = referrer || req.headers.get("referer");

  const clickData = {
    timestamp: timestamp || new Date(Date.now()).toISOString(),
    identity_hash: identityHash,
    click_id: clickId,
    workspace_id: workspaceId || "",
    link_id: linkId,
    domain,
    key,
    url: url || "",
    ip:
      // only record IP if it's a valid IP and not from a EU country
      typeof ip === "string" && ip.trim().length > 0 && !isEuCountry ? ip : "",
    continent: continent || "",
    country: geo.country || "Unknown",
    region: region || "Unknown",
    city: geo.city || "Unknown",
    latitude: geo.latitude || "Unknown",
    longitude: geo.longitude || "Unknown",
    postal_code: localIpData?.postal_code || "",
    time_zone: localIpData?.time_zone || "",
    asn: localIpData?.asn || "",
    as_name: localIpData?.as_name || "",
    as_cidr: localIpData?.as_cidr || "",
    is_proxy: localIpData?.is_proxy || 0,
    proxy_type: localIpData?.proxy_type || "",
    isp: localIpData?.isp || "",
    ip_domain: localIpData?.ip_domain || "",
    usage_type: localIpData?.usage_type || "",
    proxy_last_seen: localIpData?.proxy_last_seen || 0,
    threat: localIpData?.threat || "",
    proxy_provider: localIpData?.proxy_provider || "",
    fraud_score: localIpData?.fraud_score || 0,
    vercel_region: geo.region || "",
    device: capitalize(ua.device.type) || "Desktop",
    device_vendor: ua.device.vendor || "Unknown",
    device_model: ua.device.model || "Unknown",
    browser: ua.browser.name || "Unknown",
    browser_version: ua.browser.version || "Unknown",
    engine: ua.engine.name || "Unknown",
    engine_version: ua.engine.version || "Unknown",
    os: ua.os.name || "Unknown",
    os_version: ua.os.version || "Unknown",
    cpu_architecture: ua.cpu?.architecture || "Unknown",
    ua: ua.ua || "Unknown",
    bot: ua.isBot,
    qr: isQr,
    referer: referer ? getDomainWithoutWWW(referer) || "(direct)" : "(direct)",
    referer_url: referer || "(direct)",
    trigger,
  };

  if (shouldCacheClickId) {
    // cache the click ID and its corresponding click data in Redis for 5 minutes
    // we're doing this because ingested click events are not available immediately in Tinybird
    await redis.set(`clickIdCache:${clickId}`, clickData, { ex: 60 * 5 });
  }

  waitUntil(
    (async () => {
      const response = await Promise.allSettled([
        fetchWithRetry(
          `${process.env.TINYBIRD_API_URL}/v0/events?name=dub_click_events&wait=true`,
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${process.env.TINYBIRD_API_KEY}`,
            },
            body: JSON.stringify(clickData),
          },
        ).then((res) => res.json()),

        // cache the recorded click for the corresponding IP address in Redis for 1 hour
        recordClickCache.set({
          domain,
          key,
          identityHash,
          clickId,
        }),

        publishLinkClickEvent({
          linkId,
          timestamp: clickData.timestamp,
          ...(workspaceId && url && { workspaceId }),
          ...(programId && partnerId && { programId, partnerId }),
        }),

        // Publish the click event
        publishWorkspaceClickEvent(clickData),
      ]);

      // Find the rejected promises and log them
      if (response.some((result) => result.status === "rejected")) {
        const errors = response
          .map((result, index) => {
            if (result.status === "rejected") {
              const operations = [
                "Tinybird click event ingestion",
                "recordClickCache set",
                "Click stats stream publish",
                "Workspace click event publish",
              ];
              return {
                operation: operations[index] || `Operation ${index}`,
                error: result.reason,
                errorString: JSON.stringify(result.reason, null, 2),
              };
            }
            return null;
          })
          .filter((err): err is NonNullable<typeof err> => err !== null);

        console.error("[Record click] - Rejected promises:", {
          totalErrors: errors.length,
          errors: errors.map((err) => ({
            operation: err.operation,
            error: err.error,
            errorString: err.errorString,
          })),
        });
      }
    })(),
  );

  return clickData;
}
