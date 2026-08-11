import { useAnalyticsFilterOption } from "@/ui/analytics/utils";
import { Globe } from "@dub/ui/icons";
import { useState } from "react";
import { AnalyticsCard } from "./analytics-card";
import { AnalyticsLoadingSpinner } from "./analytics-loading-spinner";

const tabs = [
  { id: "networks", label: "Networks", icon: Globe },
  { id: "asns", label: "ASNs", icon: Globe },
  { id: "isps", label: "ISPs", icon: Globe },
  { id: "proxy_types", label: "Proxy", icon: Globe },
  { id: "threats", label: "Threats", icon: Globe },
  { id: "fraud_scores", label: "Risk Score", icon: Globe },
] as const;

type Tab = (typeof tabs)[number]["id"];

export function NetworkSection() {
  const [tab, setTab] = useState<Tab>("networks");
  const { data } = useAnalyticsFilterOption(tab);
  const field = {
    networks: "asName",
    asns: "asn",
    isps: "isp",
    proxy_types: "proxyType",
    threats: "threat",
    fraud_scores: "fraudScore",
  }[tab];

  return (
    <AnalyticsCard
      tabs={[...tabs]}
      selectedTabId={tab}
      onSelectTab={setTab}
      expandLimit={8}
      dataLength={data?.length}
    >
      {({ limit }) =>
        data ? (
          data.length ? (
            <div className="px-4">
              <div className="divide-y divide-neutral-100">
                {data.slice(0, limit).map((row) => (
                  <div
                    key={row[field]}
                    className="flex items-center justify-between gap-4 py-3 text-sm"
                  >
                    <span className="truncate" title={row[field]}>
                      {row[field]}
                    </span>
                    <span className="font-medium tabular-nums">
                      {row.clicks}
                    </span>
                  </div>
                ))}
              </div>
              <p className="pt-3 text-xs text-neutral-500">
                IP enrichment by{" "}
                <a
                  className="underline"
                  href="https://www.ip2location.com"
                  target="_blank"
                  rel="noreferrer"
                >
                  IP2Location
                </a>
                {" and "}
                <a
                  className="underline"
                  href="https://www.ip2location.com/database/ip2proxy"
                  target="_blank"
                  rel="noreferrer"
                >
                  IP2Proxy
                </a>
                .
              </p>
            </div>
          ) : (
            <div className="flex h-[300px] items-center justify-center text-sm text-neutral-600">
              No data available
            </div>
          )
        ) : (
          <div className="absolute inset-0 flex items-center justify-center bg-white/50">
            <AnalyticsLoadingSpinner />
          </div>
        )
      }
    </AnalyticsCard>
  );
}
