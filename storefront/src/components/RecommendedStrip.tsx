"use client";

import { StoreProduct } from "@/lib/api";
import { useCartStore } from "@/store/useCartStore";
import ProductCard from "@/components/ProductCard";

export default function RecommendedStrip({
    products,
    title = "Pair with your basket",
    distanceLabel,
}: {
    products: StoreProduct[];
    title?: string;
    distanceLabel?: string;
}) {
    const items = useCartStore((s) => s.items);

    const suggestions = products
        .filter((p) => !items.some((i) => i.productId === p.id))
        .slice(0, 8);

    if (suggestions.length === 0) return null;

    return (
        <section>
            <h2 className="mb-3 font-display text-[15px] font-bold text-[#181D18]">{title}</h2>
            <div className="-mx-4 px-4 flex items-stretch gap-2.5 overflow-x-auto no-scrollbar pb-1">
                {suggestions.map((p) => (
                    <div key={p.id} className="w-[124px] sm:w-[144px] shrink-0">
                        <ProductCard product={p} distanceLabel={distanceLabel} />
                    </div>
                ))}
            </div>
        </section>
    );
}
