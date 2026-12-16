import type { Metadata } from "next";
import { fetchCategorySSR, fetchLocationsSSR, fetchProductsSSR } from "@/lib/api";
import CategoryDetailClient from "@/components/CategoryDetailClient";

export const revalidate = 120;

export async function generateMetadata({
    params,
}: {
    params: Promise<{ id: string }>;
}): Promise<Metadata> {
    const { id } = await params;
    const category = await fetchCategorySSR(id);
    const name = category?.name || "Fresh Category";
    return {
        title: `${name} — Buy Fresh Online`,
        description: `Shop fresh ${name} online at Book My Veg with fast delivery across Nashik.`,
        alternates: { canonical: `/category/${id}` },
    };
}

export default async function CategoryPage({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    const { id } = await params;
    const [category, products, locations] = await Promise.all([
        fetchCategorySSR(id),
        fetchProductsSSR({ categoryId: id, limit: 500 }),
        fetchLocationsSSR(),
    ]);

    return (
        <CategoryDetailClient
            category={category}
            products={products}
            locations={locations}
        />
    );
}
