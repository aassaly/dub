import { COUNTRIES_TO_CONTINENTS } from "@dub/utils";
import { IP2Location } from "ip2location-nodejs";
import { IP2Proxy } from "ip2proxy-nodejs";
import "server-only";

type LookupResult = Record<string, string | number>;

let locationReader: IP2Location | null = null;
let asnReader: IP2Location | null = null;
let proxyReader: IP2Proxy | null = null;

const clean = (value: unknown) =>
  value === undefined || value === null || value === "-" ? "" : String(value);

function getLocationReader() {
  if (!locationReader && process.env.IP2LOCATION_DB11_PATH) {
    const reader = new IP2Location();
    reader.open(process.env.IP2LOCATION_DB11_PATH);
    locationReader = reader;
  }
  return locationReader;
}

function getAsnReader() {
  if (!asnReader && process.env.IP2LOCATION_ASN_PATH) {
    const reader = new IP2Location();
    reader.open(process.env.IP2LOCATION_ASN_PATH);
    asnReader = reader;
  }
  return asnReader;
}

function getProxyReader() {
  if (!proxyReader && process.env.IP2PROXY_PX12_PATH) {
    const reader = new IP2Proxy();
    if (reader.open(process.env.IP2PROXY_PX12_PATH) !== 0) {
      throw new Error("Unable to open the configured IP2Proxy database.");
    }
    proxyReader = reader;
  }
  return proxyReader;
}

export function enrichIpAddress(ip: string) {
  try {
    const location = (getLocationReader()?.getAll(ip) ?? {}) as LookupResult;
    const asn = (getAsnReader()?.getAll(ip) ?? {}) as LookupResult;
    const proxy = (getProxyReader()?.getAll(ip) ?? {}) as LookupResult;
    const country = clean(location.countryShort);

    return {
      continent: COUNTRIES_TO_CONTINENTS[country] || "",
      country,
      region: clean(location.region),
      city: clean(location.city),
      latitude: clean(location.latitude),
      longitude: clean(location.longitude),
      postal_code: clean(location.zipCode),
      time_zone: clean(location.timeZone),
      asn: clean(asn.asn),
      as_name: clean(asn.as),
      as_cidr: clean(asn.asCidr),
      is_proxy: Number(proxy.isProxy) || 0,
      proxy_type: clean(proxy.proxyType),
      isp: clean(proxy.isp),
      ip_domain: clean(proxy.domain),
      usage_type: clean(proxy.usageType),
      proxy_last_seen: Number(proxy.lastSeen) || 0,
      threat: clean(proxy.threat),
      proxy_provider: clean(proxy.provider),
      fraud_score: Number(proxy.fraudScore) || 0,
    };
  } catch (error) {
    console.error("[IP2Location] Passive IP enrichment failed.", error);
    return null;
  }
}
