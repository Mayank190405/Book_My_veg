"use client";

import Link from "next/link";
import { useState } from "react";
import { Leaf, Plus, Minus, MapPin } from "lucide-react";
import { StoreProduct, resolveProductPrice } from "@/lib/api";
import { useCartStore } from "@/store/useCartStore";
import { toast } from "sonner";

export default function ProductCard({
    product,
    distanceLabel,
    badge,
}: {
    product: StoreProduct;
    distanceLabel?: string;
    badge?: string;
}) {
    const [imgError, setImgError] = useState(false);
    const [rippleKey, setRippleKey] = useState(0);
    const { items, addItem, updateQuantity } = useCartStore();

    const firstVariant = product.variants?.[0];
    const price = resolveProductPrice(product, 0);
    const unitLabel = firstVariant?.name || product.weightUnit || "1 pack";
    const image = product.images?.[0];

    const cartEntry = items.find(
        (i) => i.productId === product.id && i.variantId === firstVariant?.id
    );
    const qty = cartEntry?.quantity || 0;

    return (
        <article className="flex h-full flex-col min-w-0 [contain:layout_style]">
            <Link
                href={`/products/${product.id}`}
                className="group relative aspect-square w-full overflow-hidden rounded-2xl bg-[#EBEFE7] flex items-center justify-center active:scale-[0.96] transition-transform duration-150"
            >
                {image && !imgError ? (
                    <img
                        src={image}
                        alt={product.name}
                        loading="lazy"
                        decoding="async"
                        onError={() => setImgError(true)}
                        className="h-full w-full object-cover group-hover:scale-[1.04] transition-transform duration-200"
                    />
                ) : (
                    <Leaf className="h-7 w-7 text-emerald-500/50" />
                )}

                {badge && (
                    <span className="absolute left-1.5 top-1.5 rounded-full bg-white/95 px-2 py-0.5 font-display text-[10px] font-bold text-[#181D18] shadow-2xs">
                        {badge}
                    </span>
                )}

                {/* Veg indicator square */}
                <span className="absolute right-1.5 bottom-1.5 flex h-3.5 w-3.5 items-center justify-center rounded-[3px] border border-[#0E6B33] bg-white">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#0E6B33]" />
                </span>
            </Link>

            {/* Weight + ADD pill row */}
            <div className="mt-1.5 flex items-center justify-between gap-1">
                <span className="text-[11px] font-medium text-[#3F493F] truncate">{unitLabel}</span>

                {qty === 0 ? (
                    <button
                        type="button"
                        onClick={() => {
                            setRippleKey((k) => k + 1);
                            addItem({
                                productId: product.id,
                                variantId: firstVariant?.id,
                                name: product.name,
                                variantName: unitLabel,
                                price,
                                image,
                                quantity: 1,
                            });
                            toast.success(`${product.name} added`);
                        }}
                        className="relative inline-flex h-6 items-center justify-center rounded-full border border-[#C3C8C0] bg-white px-2.5 font-display text-[11px] font-bold text-[#005123] active:scale-[0.92] transition-transform duration-150"
                    >
                        ADD
                    </button>
                ) : (
                    <div className="relative inline-flex h-6 items-center rounded-full bg-[#005123] text-white bmv-qty-pop">
                        {rippleKey > 0 && (
                            <span
                                key={`ripple-${rippleKey}`}
                                aria-hidden="true"
                                className="pointer-events-none absolute inset-0 rounded-full border-2 border-[#0E6B33] bmv-ripple"
                            />
                        )}
                        <button
                            type="button"
                            aria-label="Decrease quantity"
                            onClick={() => updateQuantity(product.id, qty - 1, firstVariant?.id)}
                            className="px-1.5 h-full active:scale-[0.88] transition-transform"
                        >
                            <Minus className="h-3 w-3" />
                        </button>
                        <span key={`qty-${qty}`} className="px-1 text-[11px] font-bold tabular-nums bmv-qty-pop">
                            {qty}
                        </span>
                        <button
                            type="button"
                            aria-label="Increase quantity"
                            onClick={() => {
                                setRippleKey((k) => k + 1);
                                updateQuantity(product.id, qty + 1, firstVariant?.id);
                            }}
                            className="px-1.5 h-full active:scale-[0.88] transition-transform"
                        >
                            <Plus className="h-3 w-3" />
                        </button>
                    </div>
                )}
            </div>

            {/* Price */}
            <div className="mt-0.5 flex items-baseline gap-1">
                <span className="font-display text-[14px] font-bold text-[#181D18] tabular-nums">
                    ₹{price.toFixed(0)}
                </span>
            </div>

            {/* Title */}
            <Link href={`/products/${product.id}`}>
                <h3 className="mt-0.5 min-h-[30px] font-display text-[12px] font-semibold leading-[15px] text-[#181D18] line-clamp-2">
                    {product.name}
                </h3>
            </Link>

            {/* Store Distance */}
            <div className="mt-auto pt-1 flex items-center gap-1 text-[10px] text-[#6F7A6F]">
                <MapPin className="h-2.5 w-2.5 shrink-0" />
                <span className="truncate">{distanceLabel || "Nearby store"}</span>
            </div>
        </article>
    );
}
