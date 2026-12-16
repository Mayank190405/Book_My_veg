import { fetchCategoriesSSR, fetchLocationsSSR, fetchProductsSSR } from "@/lib/api";
import HomeClient from "@/components/HomeClient";

export const revalidate = 120;

export default async function HomePage() {
    const [categories, products, locations] = await Promise.all([
        fetchCategoriesSSR(),
        fetchProductsSSR({ limit: 500 }),
        fetchLocationsSSR(),
    ]);

    return <HomeClient categories={categories} products={products} locations={locations} />;
}
