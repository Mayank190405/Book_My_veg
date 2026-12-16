"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useEffect, useMemo } from "react";
import { ArrowLeft, ShoppingCart, Trash2, Leaf, Heart } from "lucide-react";
import { StoreLocation, StoreProduct } from "@/lib/api";
import { useCartStore } from "@/store/useCartStore";
import { useUserStore } from "@/store/useUserStore";
import { useWishlistStore } from "@/store/useWishlistStore";
import ProductCard from "@/components/ProductCard";
import { toast } from "sonner";

function haversineDistanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
    const R = 6371;
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLon = ((lon2 - lon1) * Math.PI) / 180;
    const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos((lat1 * Math.PI) / 180) *
            Math.cos((lat2 * Math.PI) / 180) *
            Math.sin(dLon / 2) *
            Math.sin(dLon / 2);
    return R * (2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

export default function SavedClient({
    suggestions = [],
    locations = [],
}: {
    suggestions?: StoreProduct[];
    locations?: StoreLocation[];
}) {
    const router = useRouter();
    const [mounted, setMounted] = useState(false);

    const savedItems = useWishlistStore((s) => s.items);
    const removeSaved = useWishlistStore((s) => s.removeItem);
    const addItem = useCartStore((s) => s.addItem);
    const hasHydrated = useUserStore((s) => s._hasHydrated);
    const selectedAddress = useUserStore((s) => s.selectedAddress);

    useEffect(() => {
        setMounted(true);
    }, []);

    const { activeStore, distanceText } = useMemo(() => {
        const webStores = locations.filter((s) => s.isWebsiteEnabled !== false);
        const openWebStores = webStores.filter((s) => s.isOpen !== false);
        const candidates = openWebStores.length > 0 ? openWebStores : webStores.length > 0 ? webStores : locations;

        const userLat = mounted && hasHydrated ? selectedAddress?.latitude : undefined;
        const userLng = mounted && hasHydrated ? selectedAddress?.longitude : undefined;

        if (userLat != null && userLng != null && candidates.length > 0) {
            let best: StoreLocation | null = null;
            let minKm = Infinity;
            for (const store of candidates) {
                if (store.latitude != null && store.longitude != null) {
                    const km = haversineDistanceKm(userLat, userLng, store.latitude, store.longitude);
                    if (km < minKm) {
                        minKm = km;
                        best = store;
                    }
                }
            }
            if (best && Number.isFinite(minKm)) {
                const formatted =
                    minKm < 1 ? `${Math.max(50, Math.round(minKm * 1000))} m away` : `${minKm.toFixed(1)} km away`;
                return { activeStore: best, distanceText: formatted };
            }
        }

        return {
            activeStore: candidates[0] || null,
            distanceText: null as string | null,
        };
    }, [locations, mounted, hasHydrated, selectedAddress]);

    const visibleSaved = mounted ? savedItems : [];
    const storeLabel = distanceText || activeStore?.name || "Nearby store";

    const handleAddAll = () => {
        if (visibleSaved.length === 0) return;
        for (const item of visibleSaved) {
            addItem({
                productId: item.productId,
                variantId: item.variantId,
                name: item.name,
                variantName: item.variantName,
                price: item.price,
                image: item.image,
                quantity: 1,
            });
        }
        toast.success(`Moved ${visibleSaved.length} items to cart`);
    };

    return (
        <div className="w-full overflow-x-clip bg-[#F6FBF2] text-[#181D18] bmv-page-enter">
            {/* Top Sticky Header */}
            <header
                style={{
                    background: "linear-gradient(180deg, #DCFCE0 0%, #EDF8EC 55%, #F6FBF2 100%)",
                }}
                className="sticky top-0 z-30 border-b border-[#E5EAE1] px-4 py-3.5 flex items-center justify-between gap-2.5"
            >
                <div className="flex items-center gap-2.5 min-w-0">
                    <button
                        type="button"
                        onClick={() => router.back()}
                        aria-label="Go back"
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#D5DCD2] bg-white text-[#181D18] shadow-2xs active:scale-[0.94] transition-transform"
                    >
                        <ArrowLeft className="h-4 w-4" />
                    </button>
                    <div className="min-w-0">
                        <h1 className="font-display text-[19px] leading-[22px] font-extrabold text-[#181D18] truncate">
                            Saved Items
                        </h1>
                        <p className="text-[11px] font-medium text-[#005123]">
                            {visibleSaved.length} fresh {visibleSaved.length === 1 ? "favourite" : "favourites"}
                        </p>
                    </div>
                </div>

                {visibleSaved.length > 0 && (
                    <button
                        type="button"
                        onClick={handleAddAll}
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#005123] px-3.5 py-2 font-display text-[12px] font-bold text-white shadow-2xs active:scale-[0.95] transition-transform"
                    >
                        <ShoppingCart className="h-3.5 w-3.5" />
                        <span>Add all</span>
                    </button>
                )}
            </header>

            <div className="px-4 pt-4 pb-8 space-y-6">
                {visibleSaved.length === 0 ? (
                    <div className="rounded-3xl border border-[#E5EAE1] bg-white p-8 text-center">
                        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#D6FAD7] text-[#005123]">
                            <Heart className="h-5 w-5" />
                        </div>
                        <h2 className="mt-3 font-display text-[16px] font-bold text-[#181D18]">
                            No saved items yet
                        </h2>
                        <p className="mt-1 text-[12px] text-[#3F493F]">
                            Tap the heart icon on any product to save your daily favourites here.
                        </p>
                        <Link
                            href="/"
                            className="mt-4 inline-flex items-center rounded-full bg-[#005123] px-5 py-2 font-display text-[12px] font-bold text-white"
                        >
                            Browse produce
                        </Link>
                    </div>
                ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                        {visibleSaved.map((item) => (
                            <article
                                key={item.productId}
                                className="flex flex-col rounded-2xl border border-[#E5EAE1] bg-white p-2.5 shadow-2xs"
                            >
                                <div className="relative aspect-square w-full overflow-hidden rounded-xl bg-[#EBEFE7]">
                                    <Link href={`/products/${item.productId}`} className="block h-full w-full">
                                        {item.image ? (
                                            <img
                                                src={item.image}
                                                alt={item.name}
                                                loading="lazy"
                                                decoding="async"
                                                className="h-full w-full object-cover"
                                            />
                                        ) : (
                                            <div className="flex h-full w-full items-center justify-center">
                                                <Leaf className="h-7 w-7 text-emerald-500/40" />
                                            </div>
                                        )}
                                    </Link>
                                    <button
                                        type="button"
                                        onClick={() => removeSaved(item.productId)}
                                        aria-label={`Remove ${item.name}`}
                                        className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-white/95 text-[#BA1A1A] shadow-xs active:scale-[0.92] transition-transform"
                                    >
                                        <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                </div>

                                <Link href={`/products/${item.productId}`}>
                                    <h3 className="mt-2 min-h-[32px] font-display text-[13px] font-bold leading-tight text-[#181D18] line-clamp-2">
                                        {item.name}
                                    </h3>
                                </Link>

                                <p className="mt-0.5 text-[11px] text-[#3F493F] truncate">
                                    {item.variantName || "1 pack"} · {storeLabel}
                                </p>

                                <div className="mt-auto pt-2 flex items-center justify-between gap-2">
                                    <span className="font-display text-[14px] font-extrabold text-[#181D18] tabular-nums">
                                        ₹{item.price.toFixed(0)}
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            addItem({
                                                productId: item.productId,
                                                variantId: item.variantId,
                                                name: item.name,
                                                variantName: item.variantName,
                                                price: item.price,
                                                image: item.image,
                                                quantity: 1,
                                            });
                                            toast.success(`${item.name} moved to cart`);
                                        }}
                                        className="rounded-full bg-[#005123] px-3 py-1.5 font-display text-[11px] font-bold text-white active:scale-[0.94] transition-transform"
                                    >
                                        Move to Cart
                                    </button>
                                </div>
                            </article>
                        ))}
                    </div>
                )}

                {/* Add with your favourites */}
                {suggestions.length > 0 && (
                    <section>
                        <h2 className="mb-3 font-display text-[17px] font-bold text-[#181D18]">
                            Add with your favourites
                        </h2>
                        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-x-2.5 gap-y-4">
                            {suggestions.slice(0, 6).map((p) => (
                                <ProductCard
                                    key={p.id}
                                    product={p}
                                    distanceLabel={storeLabel}
                                />
                            ))}
                        </div>
                    </section>
                )}
            </div>
        </div>
    );
}
