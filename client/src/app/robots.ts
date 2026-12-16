import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
    const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://bookmyveg.co.in").replace(/\/+$/, "");

    return {
        rules: [
            {
                userAgent: "*",
                allow: [
                    "/",
                    "/products",
                    "/products/",
                    "/categories",
                    "/category/",
                    "/contact",
                    "/privacy",
                    "/terms",
                    "/returns",
                    "/exchange-policy",
                    "/pages/",
                ],
                disallow: [
                    "/admin",
                    "/admin/",
                    "/pos",
                    "/pos/",
                    "/packer",
                    "/packer/",
                    "/driver",
                    "/driver/",
                    "/checkout",
                    "/cart",
                    "/account",
                    "/orders",
                    "/pay",
                    "/pay/",
                    "/payment",
                    "/login",
                    "/api/",
                ],
            },
        ],
        sitemap: `${siteUrl}/sitemap.xml`,
        host: siteUrl,
    };
}
