import { MarketplaceRouter } from "@/ui/program-marketplace/marketplace-router";
import { generateMarketplaceProgramStaticParams } from "@/ui/program-marketplace/pages/marketplace-program-page";

export const revalidate = 3600;

export async function generateStaticParams() {
  if (process.env.SKIP_PARTNER_PROGRAM_STATIC_PARAMS === "true") {
    return [];
  }

  return generateMarketplaceProgramStaticParams();
}

export default async function MarketplacePage(props: {
  params: Promise<{ segments?: string[] }>;
}) {
  const { segments } = await props.params;

  return <MarketplaceRouter segments={segments} />;
}
