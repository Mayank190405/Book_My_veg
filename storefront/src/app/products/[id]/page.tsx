import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { fetchLocationsSSR, fetchProductSSR, fetchProductsSSR, resolveProductPrice } from "@/lib/api";
import ProductDetailClient from "@/components/ProductDetailClient";

export async function generateMetadata({
    params,
}: {
    params: Promise<{ id: string }>;
}): Promise<Metadata> {
    const { id } = await params;
    const product = await fetchProductSSR(id);
    if (!product) {
        return { title: "Product Not Found" };
    }

    const description =
        product.description?.trim() ||
        `Buy fresh ${product.name} online at Book My Veg. Express doorstep delivery and store pickup in Nashik.`;
    const image = product.images?.[0];

    return {
        title: `${product.name} — Buy Online`,
        description,
        alternates: { canonical: `/products/${id}` },
        openGraph: {
            title: `${product.name} | Book My Veg`,
            description,
            url: `/products/${id}`,
            ...(image ? { images: [{ url: image, alt: product.name }] } : {}),
        },
    };
}

export default async function ProductDetailPage({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    const { id } = await params;
    const [product, allProducts, locations] = await Promise.all([
        fetchProductSSR(id),
        fetchProductsSSR({ limit: 16 }),
        fetchLocationsSSR(),
    ]);
    if (!product) notFound();

    const relatedProducts = allProducts.filter((p) => p.id !== product.id).slice(0, 3);

    const price = resolveProductPrice(product, 0);
    const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://bookmyveg.co.in").replace(/\/+$/, "");

    const jsonLd = {
        "@context": "https://schema.org",
        "@graph": [
            {
                "@type": "Product",
                name: product.name,
                image: product.images || [],
                description: product.description || `Fresh ${product.name} delivered from Book My Veg.`,
                sku: product.sku || product.id,
                offers: {
                    "@type": "Offer",
                    priceCurrency: "INR",
                    price: price.toFixed(2),
                    availability: "https://schema.org/InStock",
                },
            },
            {
                "@type": "BreadcrumbList",
                itemListElement: [
                    { "@type": "ListItem", position: 1, name: "Home", item: `${siteUrl}/` },
                    { "@type": "ListItem", position: 2, name: "Products", item: `${siteUrl}/products` },
                    { "@type": "ListItem", position: 3, name: product.name, item: `${siteUrl}/products/${product.id}` },
                ],
            },
        ],
    };

    return (
        <>
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
            />
            <ProductDetailClient
                product={product}
                relatedProducts={relatedProducts}
                locations={locations}
            />
        </>
    );
}
