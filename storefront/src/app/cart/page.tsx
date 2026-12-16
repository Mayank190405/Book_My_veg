import type { Metadata } from "next";
import { fetchLocationsSSR, fetchProductsSSR } from "@/lib/api";
import CartClient from "@/components/CartClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
    title: "Shopping Cart",
    description: "Review your fresh vegetables, fruits, and dairy basket on Book My Veg.",
    alternates: { canonical: "/cart" },
};

export default async function CartPage() {
    const [locations, products] = await Promise.all([
        fetchLocationsSSR(),
        fetchProductsSSR({ limit: 16 }),
    ]);
    return <CartClient locations={locations} recommendedProducts={products} />;
}
