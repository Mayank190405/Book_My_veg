import type { Metadata } from "next";
import { Suspense } from "react";
import { fetchLocationsSSR, fetchProductsSSR } from "@/lib/api";
import CheckoutClient from "@/components/CheckoutClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
    title: "Checkout",
    description: "Complete your fresh produce order with UPI or Cash on Delivery on Book My Veg.",
    alternates: { canonical: "/checkout" },
};

export default async function CheckoutPage() {
    const [locations, products] = await Promise.all([
        fetchLocationsSSR(),
        fetchProductsSSR({ limit: 16 }),
    ]);
    return (
        <Suspense fallback={<div className="min-h-screen bg-[#F6FBF2]" />}>
            <CheckoutClient locations={locations} recommendedProducts={products} />
        </Suspense>
    );
}
