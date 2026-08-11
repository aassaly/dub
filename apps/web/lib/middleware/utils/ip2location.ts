export type IpEnrichment = {
  continent: string;
  country: string;
  region: string;
  city: string;
  latitude: string;
  longitude: string;
  postal_code: string;
  time_zone: string;
  asn: string;
  as_name: string;
  as_cidr: string;
  is_proxy: number;
  proxy_type: string;
  isp: string;
  ip_domain: string;
  usage_type: string;
  proxy_last_seen: number;
  threat: string;
  proxy_provider: string;
  fraud_score: number;
};

export async function enrichIpAddress(ip: string) {
  try {
    if (!process.env.CRON_SECRET) return null;
    const response = await fetch(
      `http://127.0.0.1:${process.env.PORT || "3200"}/api/internal/ip-enrichment`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${process.env.CRON_SECRET}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ ip }),
        signal: AbortSignal.timeout(500),
        cache: "no-store",
      },
    );
    return response.ok ? ((await response.json()) as IpEnrichment) : null;
  } catch (error) {
    console.error("[IP2Location] Local enrichment request failed.", error);
    return null;
  }
}
