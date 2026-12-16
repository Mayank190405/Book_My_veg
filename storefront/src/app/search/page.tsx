import type { Metadata } from "next";
import { Suspense } from "react";
import { fetchCategoriesSSR, fetchLocationsSSR, fetchProductsSSR } from "@/lib/api";
import SearchClient from "@/components/SearchClient";

export const revalidate = 120;

export const metadata: Metadata = {
    title: "Search Fresh Produce",
    description: "Search fresh vegetables, fruits, leafy greens, dairy, and exotic produce on Book My Veg.",
    alternates: { canonical: "/search" },
};

export default async function SearchPage() {
    const [categories, products, locations] = await Promise.all([
        fetchCategoriesSSR(),
        fetchProductsSSR({ limit: 500 }),
        fetchLocationsSSR(),
    ]);

    return (
        <Suspense fallback={<div className="min-h-screen bg-[#F6FBF2]" />}>
            <SearchClient
                categories={categories}
                products={products}
                locations={locations}
            />
        </Suspense>
    );
}
