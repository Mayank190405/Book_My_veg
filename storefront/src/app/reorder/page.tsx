import type { Metadata } from "next";
import { fetchCategoriesSSR, fetchLocationsSSR, fetchProductsSSR } from "@/lib/api";
import ReorderClient from "@/components/ReorderClient";

export const revalidate = 120;

export const metadata: Metadata = {
    title: "Reorder Again",
    description: "Quickly reorder your previously purchased fresh vegetables, fruits, and dairy on Book My Veg.",
    alternates: { canonical: "/reorder" },
};

export default async function ReorderPage() {
    const [products, categories, locations] = await Promise.all([
        fetchProductsSSR({ limit: 500 }),
        fetchCategoriesSSR(),
        fetchLocationsSSR(),
    ]);

    return (
        <ReorderClient
            catalogProducts={products}
            categories={categories}
            locations={locations}
        />
    );
}
