import type { MetadataRoute } from "next";
import { PRICES_CHECKED_DATE } from "@/lib/catalog";
import { getSiteUrl } from "@/lib/site";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = getSiteUrl();
  return [
    {
      url: `${base}/`,
      lastModified: PRICES_CHECKED_DATE,
      changeFrequency: "weekly",
      priority: 1,
    },
    {
      url: `${base}/methodology`,
      lastModified: PRICES_CHECKED_DATE,
      changeFrequency: "weekly",
      priority: 0.7,
    },
  ];
}
