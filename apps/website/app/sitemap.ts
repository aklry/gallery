import type { MetadataRoute } from "next";
import { getSiteUrl } from "@/lib/site";

export const dynamic = "force-static";

const publicRoutes = ["/", "/features/", "/guides/"] as const;

export default function sitemap(): MetadataRoute.Sitemap {
    const siteUrl = getSiteUrl();

    return publicRoutes.map((route) => ({
        url: siteUrl + route,
        lastModified: new Date("2026-07-25T00:00:00.000Z"),
        changeFrequency: route === "/" ? "weekly" : "monthly",
        priority: route === "/" ? 1 : 0.8,
    }));
}
