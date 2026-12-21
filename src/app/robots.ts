import type { MetadataRoute } from "next";

export const dynamic = "force-static";

export default function robots(): MetadataRoute.Robots {
  // Artefato privado de fundação: nenhum URL deve ser rastreado ainda.
  return { rules: { userAgent: "*", disallow: "/" } };
}
