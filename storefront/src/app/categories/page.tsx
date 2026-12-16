import type { Metadata } from "next";
import { fetchCategoriesSSR, fetchLocationsSSR, fetchProductsSSR } from "@/lib/api";
import CategoriesClient from "@/components/CategoriesClient";

export const revalidate = 120;

export const metadata: Metadata = {
    title: "All Categories",
    description: "Browse fresh vegetables, fruits, leafy greens, exotic produce, and dairy aisles on Book My Veg.",
    alternates: { canonical: "/categories" },
};

export default async function CategoriesPage() {
    const [categories, products, locations] = await Promise.all([
        fetchCategoriesSSR(),
        fetchProductsSSR({ limit: 500 }),
        fetchLocationsSSR(),
    ]);

    return <CategoriesClient categories={categories} products={products} locations={locations} />;
}
