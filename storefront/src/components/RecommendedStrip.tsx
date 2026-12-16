"use client";

import Link from "next/link";
import { Plus, Leaf } from "lucide-react";
import { StoreProduct, resolveProductPrice } from "@/lib/api";
import { useCartStore } from "@/store/useCartStore";
import { toast } from "sonner";

export default function RecommendedStrip({
    products,
    title = "Pair with your basket",
}: {
    products: StoreProduct[];
    title?: string;
}) {
    const { items, addItem } = useCartStore();

    const suggestions = products
        .filter((p) => !items.some((i) => i.productId === p.id))
        .slice(0, 8);

    if (suggestions.length === 0) return null;

    return (
        <section>
            <h2 className="mb-2.5 font-display text-[14px] font-bold text-[#181D18]">{title}</h2>
            <div className="-mx-4 px-4 flex items-center gap-2.5 overflow-x-auto no-scrollbar">
                {suggestions.map((p) => {
                    const firstVariant = p.variants?.[0];
                    const price = resolveProductPrice(p, 0);
                    const unitLabel = firstVariant?.name || p.weightUnit || "1 pack";
                    const image = p.images?.[0];

                    return (
                        <div
                            key={p.id}
                            className="flex w-[190px] shrink-0 items-center justify-between gap-2 rounded-2xl border border-[#E5EAE1] bg-white p-2 shadow-2xs"
                        >
                            <Link
                                href={`/products/${p.id}`}
                                className="flex items-center gap-2 min-w-0 flex-1"
                            >
                                <div className="h-11 w-11 shrink-0 overflow-hidden rounded-xl bg-[#E7F3EA] flex items-center justify-center">
                                    {image ? (
                                        <img
                                            src={image}
                                            alt={p.name}
                                            loading="lazy"
                                            decoding="async"
                                            className="h-full w-full object-cover"
                                        />
                                    ) : (
                                        <Leaf className="h-4 w-4 text-[#005123]/40" />
                                    )}
                                </div>
                                <div className="min-w-0">
                                    <p className="font-display text-[12px] font-bold text-[#181D18] truncate">
                                        {p.name}
                                    </p>
                                    <p className="text-[11px] font-semibold text-[#005123] tabular-nums">
                                        ₹{price.toFixed(0)} · {unitLabel}
                                    </p>
                                </div>
                            </Link>

                            <button
                                type="button"
                                aria-label={`Add ${p.name}`}
                                onClick={() => {
                                    addItem({
                                        productId: p.id,
                                        variantId: firstVariant?.id,
                                        name: p.name,
                                        variantName: unitLabel,
                                        price,
                                        image,
                                        quantity: 1,
                                    });
                                    toast.success(`${p.name} added`);
                                }}
                                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#005123] text-[#005123] hover:bg-[#005123] hover:text-white active:scale-90 transition-all"
                            >
                                <Plus className="h-3.5 w-3.5" />
                            </button>
                        </div>
                    );
                })}
            </div>
        </section>
    );
}
