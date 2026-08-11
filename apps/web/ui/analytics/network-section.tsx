"use client";

import { editQueryString } from "@/lib/analytics/utils";
import { ClickEvent } from "@/lib/types";
import { TimestampTooltip } from "@dub/ui";
import { fetcher, formatDateTimeSmart } from "@dub/utils";
import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import { useContext, useDeferredValue, useMemo, useState } from "react";
import useSWR from "swr";
import { AnalyticsContext } from "./analytics-provider";

const PAGE_SIZE = 50;

const value = (input: string | number | null | undefined) =>
  input === "" || input === null || input === undefined ? "-" : String(input);

const detected = (proxyType: string, kind: "proxy" | "vpn" | "tor") => {
  const type = proxyType.toUpperCase();
  if (kind === "vpn") return type === "VPN";
  if (kind === "tor") return type === "TOR";
  return ["PUB", "WEB", "RES"].includes(type);
};

const classification = (proxyType: string, kind: "proxy" | "vpn" | "tor") =>
  detected(proxyType, kind) ? "Yes" : proxyType ? "No" : "Unknown";

export function NetworkSection() {
  const { eventsApiPath, queryString, dashboardProps } =
    useContext(AnalyticsContext);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [privacyClass, setPrivacyClass] = useState("all");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
  const deferredSearch = useDeferredValue(search.trim());

  const requestUrl = useMemo(
    () =>
      `${eventsApiPath}?${editQueryString(queryString, {
        event: "clicks",
        page: String(page),
        limit: String(PAGE_SIZE),
        sortBy: "timestamp",
        sortOrder,
        ...(deferredSearch ? { networkSearch: deferredSearch } : {}),
        ...(privacyClass !== "all" ? { privacyClass } : {}),
      })}`,
    [deferredSearch, eventsApiPath, page, privacyClass, queryString, sortOrder],
  );
  const { data, isLoading, error } = useSWR<ClickEvent[]>(
    eventsApiPath && !dashboardProps ? requestUrl : null,
    fetcher,
    { keepPreviousData: true },
  );

  // Never expose event-level IP data through public shared dashboards.
  if (!eventsApiPath || dashboardProps) return null;

  return (
    <section className="col-span-full overflow-hidden rounded-xl border border-neutral-200 bg-white">
      <div className="flex flex-col gap-3 border-b border-neutral-200 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-semibold text-neutral-900">Click intelligence</h2>
          <p className="text-xs text-neutral-500">
            One immutable classification snapshot per click. EU IP redaction is
            preserved.
          </p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <label className="relative">
            <Search className="absolute left-2.5 top-2.5 size-4 text-neutral-400" />
            <input
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              placeholder="Search click intelligence"
              className="h-9 w-full rounded-md border border-neutral-200 pl-9 pr-3 text-sm outline-none focus:border-neutral-400 sm:w-64"
            />
          </label>
          <select
            aria-label="Filter by privacy network type"
            value={privacyClass}
            onChange={(event) => {
              setPrivacyClass(event.target.value);
              setPage(1);
            }}
            className="h-9 rounded-md border border-neutral-200 bg-white px-3 text-sm"
          >
            <option value="all">All traffic</option>
            <option value="vpn">VPN</option>
            <option value="proxy">Proxy</option>
            <option value="tor">Tor</option>
            <option value="hosting">Hosting</option>
            <option value="residential">Residential proxy</option>
            <option value="threat">Threat detected</option>
          </select>
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[1600px] text-left text-sm">
          <thead className="border-b border-neutral-200 bg-neutral-50 text-xs font-medium uppercase tracking-wide text-neutral-500">
            <tr>
              <th className="px-4 py-3">
                <button
                  type="button"
                  onClick={() =>
                    setSortOrder(sortOrder === "desc" ? "asc" : "desc")
                  }
                  className="font-medium"
                >
                  Time {sortOrder === "desc" ? "↓" : "↑"}
                </button>
              </th>
              {[
                "IP Address",
                "ISP",
                "ASN",
                "VPN",
                "Proxy",
                "Tor",
                "City",
                "Region",
                "Country",
                "Continent",
                "Threats",
                "Risk Score",
                "Device",
                "Browser",
                "OS",
                "Trigger",
              ].map((heading) => (
                <th key={heading} className="px-4 py-3">
                  {heading}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100">
            {data?.map((event) => (
              <tr key={event.click.id} className="hover:bg-neutral-50">
                <td className="whitespace-nowrap px-4 py-3">
                  <TimestampTooltip
                    timestamp={new Date(event.timestamp)}
                    rows={["local", "utc", "unix"]}
                  >
                    <span>
                      {formatDateTimeSmart(new Date(event.timestamp))}
                    </span>
                  </TimestampTooltip>
                </td>
                <td className="px-4 py-3 font-mono">{value(event.click.ip)}</td>
                <td className="px-4 py-3">
                  {value(event.click.isp || event.click.asName)}
                </td>
                <td className="px-4 py-3">{value(event.click.asn)}</td>
                <td className="px-4 py-3">
                  {classification(event.click.proxyType, "vpn")}
                </td>
                <td className="px-4 py-3">
                  {classification(event.click.proxyType, "proxy")}
                </td>
                <td className="px-4 py-3">
                  {classification(event.click.proxyType, "tor")}
                </td>
                <td className="px-4 py-3">{value(event.click.city)}</td>
                <td className="px-4 py-3">{value(event.click.region)}</td>
                <td className="px-4 py-3">{value(event.click.country)}</td>
                <td className="px-4 py-3">{value(event.click.continent)}</td>
                <td className="px-4 py-3">{value(event.click.threat)}</td>
                <td className="px-4 py-3">
                  {event.click.proxyType ? value(event.click.fraudScore) : "-"}
                </td>
                <td className="px-4 py-3">{value(event.click.device)}</td>
                <td className="px-4 py-3">{value(event.click.browser)}</td>
                <td className="px-4 py-3">{value(event.click.os)}</td>
                <td className="px-4 py-3">
                  {value(event.click.trigger || "link")}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {isLoading && (
          <p className="p-8 text-center text-sm text-neutral-500">
            Loading clicks…
          </p>
        )}
        {error && (
          <p className="p-8 text-center text-sm text-red-600">
            Failed to load click intelligence.
          </p>
        )}
        {!isLoading && !error && data?.length === 0 && (
          <p className="p-8 text-center text-sm text-neutral-500">
            No matching clicks.
          </p>
        )}
      </div>
      <div className="flex items-center justify-between border-t border-neutral-200 px-4 py-3">
        <p className="text-xs text-neutral-500">
          Page {page} · {PAGE_SIZE} rows per page
        </p>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={page === 1}
            onClick={() => setPage((p) => p - 1)}
            className="rounded-md border border-neutral-200 p-2 disabled:opacity-40"
            aria-label="Previous page"
          >
            <ChevronLeft className="size-4" />
          </button>
          <button
            type="button"
            disabled={!data || data.length < PAGE_SIZE}
            onClick={() => setPage((p) => p + 1)}
            className="rounded-md border border-neutral-200 p-2 disabled:opacity-40"
            aria-label="Next page"
          >
            <ChevronRight className="size-4" />
          </button>
        </div>
      </div>
    </section>
  );
}
