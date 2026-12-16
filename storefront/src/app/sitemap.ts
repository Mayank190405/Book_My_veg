import type { MetadataRoute } from "next";
import { fetchCategoriesSSR, fetchProductsSSR } from "@/lib/api";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
    const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://bookmyveg.co.in").replace(/\/+$/, "");
    const now = new Date();

    const [categories, products] = await Promise.all([
        fetchCategoriesSSR(),
        fetchProductsSSR({ limit: 500 }),
    ]);

    return [
        { url: `${siteUrl}/`, lastModified: now, changeFrequency: "daily", priority: 1.0 },
        { url: `${siteUrl}/products`, lastModified: now, changeFrequency: "daily", priority: 0.9 },
        { url: `${siteUrl}/categories`, lastModified: now, changeFrequency: "weekly", priority: 0.8 },
        ...categories.map((c) => ({
            url: `${siteUrl}/category/${c.id}`,
            lastModified: c.updatedAt ? new Date(c.updatedAt) : now,
            changeFrequency: "daily" as const,
            priority: 0.8,
        })),
        ...products.map((p) => ({
            url: `${siteUrl}/products/${p.id}`,
            lastModified: p.updatedAt ? new Date(p.updatedAt) : now,
            changeFrequency: "daily" as const,
            priority: 0.7,
        })),
    ];
}
