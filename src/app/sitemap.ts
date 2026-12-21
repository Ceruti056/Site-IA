import type { MetadataRoute } from "next";
import { indexableArticles, readArticles } from "@/lib/content/articles";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  return indexableArticles(readArticles()).map(({ metadata }) => ({
    url: `https://gavenx.com/artigos/${metadata.slug}/`,
    lastModified: metadata.updatedAt,
  }));
}
