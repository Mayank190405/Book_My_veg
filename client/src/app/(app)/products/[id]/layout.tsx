import type { Metadata } from "next";

const internalApi = (process.env.INTERNAL_SERVER_URL || "http://localhost:5000").replace(/\/+$/, "");

export async function generateMetadata({
    params,
}: {
    params: Promise<{ id: string }>;
}): Promise<Metadata> {
    const { id } = await params;

    try {
        const res = await fetch(`${internalApi}/api/v1/products/${id}`, {
            next: { revalidate: 300 },
        });
        if (!res.ok) throw new Error("Not found");
        const product = await res.json();
        const name = product?.name || "Fresh Produce";
        const categoryName = product?.category?.name || "Fresh Groceries";
        const description =
            product?.description?.trim() ||
            `Buy fresh ${name} (${categoryName}) online at Book My Veg. Express doorstep delivery and store pickup at Best Market Value.`;
        const image = product?.images?.[0] || "/images/hero_banner.png";

        return {
            title: `${name} — Buy Online`,
            description,
            alternates: { canonical: `/products/${id}` },
            openGraph: {
                title: `${name} | Book My Veg`,
                description,
                url: `/products/${id}`,
                images: [{ url: image, alt: name }],
            },
            twitter: {
                card: "summary_large_image",
                title: `${name} | Book My Veg`,
                description,
                images: [image],
            },
        };
    } catch {
        return {
            title: "Fresh Produce",
            description: "Order farm-fresh vegetables and fruits online from Book My Veg.",
            alternates: { canonical: `/products/${id}` },
        };
    }
}

export default function ProductDetailLayout({ children }: { children: React.ReactNode }) {
    return children;
}
