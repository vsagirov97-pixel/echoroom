import type { MetadataRoute } from "next";
import { siteSettings } from "@/content/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/admin", "/api"] }],
    sitemap: new URL("/sitemap.xml", siteSettings.siteUrl).toString(),
  };
}
