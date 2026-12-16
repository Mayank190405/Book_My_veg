import type { Metadata } from "next";
import { fetchLocationsSSR, fetchProductsSSR } from "@/lib/api";
import SavedClient from "@/components/SavedClient";

export const revalidate = 120;

export const metadata: Metadata = {
    title: "Saved Items",
    description: "Your favourite fresh vegetables, fruits, and daily essentials on Book My Veg.",
    alternates: { canonical: "/saved" },
};

export default async function SavedPage() {
    const [products, locations] = await Promise.all([
        fetchProductsSSR({ limit: 12 }),
        fetchLocationsSSR(),
    ]);

    return <SavedClient suggestions={products} locations={locations} />;
}
