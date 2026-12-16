import type { MetadataRoute } from "next";

export const revalidate = 3600; // Re-generate sitemap every hour

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
    const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://bookmyveg.co.in").replace(/\/+$/, "");
    const internalApi = (process.env.INTERNAL_SERVER_URL || "http://localhost:5000").replace(/\/+$/, "");
    const now = new Date();

    const staticRoutes: MetadataRoute.Sitemap = [
        { url: `${siteUrl}/`, lastModified: now, changeFrequency: "daily", priority: 1.0 },
        { url: `${siteUrl}/products`, lastModified: now, changeFrequency: "daily", priority: 0.9 },
        { url: `${siteUrl}/categories`, lastModified: now, changeFrequency: "weekly", priority: 0.8 },
        { url: `${siteUrl}/contact`, lastModified: now, changeFrequency: "monthly", priority: 0.5 },
        { url: `${siteUrl}/returns`, lastModified: now, changeFrequency: "monthly", priority: 0.4 },
        { url: `${siteUrl}/exchange-policy`, lastModified: now, changeFrequency: "monthly", priority: 0.4 },
        { url: `${siteUrl}/privacy`, lastModified: now, changeFrequency: "yearly", priority: 0.3 },
        { url: `${siteUrl}/terms`, lastModified: now, changeFrequency: "yearly", priority: 0.3 },
    ];

    try {
        const [catRes, prodRes] = await Promise.all([
            fetch(`${internalApi}/api/v1/categories`, { next: { revalidate: 3600 } }).catch(() => null),
            fetch(`${internalApi}/api/v1/products?limit=500`, { next: { revalidate: 3600 } }).catch(() => null),
        ]);

        const categoryRoutes: MetadataRoute.Sitemap = [];
        if (catRes && catRes.ok) {
            const catJson = await catRes.json();
            const categories = Array.isArray(catJson) ? catJson : (catJson?.data || []);
            for (const cat of categories) {
                if (!cat?.id) continue;
                categoryRoutes.push({
                    url: `${siteUrl}/category/${cat.id}`,
                    lastModified: cat.updatedAt ? new Date(cat.updatedAt) : now,
                    changeFrequency: "daily",
                    priority: 0.8,
                });
            }
        }

        const productRoutes: MetadataRoute.Sitemap = [];
        if (prodRes && prodRes.ok) {
            const prodJson = await prodRes.json();
            const products = Array.isArray(prodJson) ? prodJson : (prodJson?.data || []);
            for (const prod of products) {
                if (!prod?.id) continue;
                productRoutes.push({
                    url: `${siteUrl}/products/${prod.id}`,
                    lastModified: prod.updatedAt ? new Date(prod.updatedAt) : now,
                    changeFrequency: "daily",
                    priority: 0.7,
                });
            }
        }

        return [...staticRoutes, ...categoryRoutes, ...productRoutes];
    } catch {
        return staticRoutes;
    }
}
