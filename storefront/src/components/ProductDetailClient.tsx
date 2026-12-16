"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useMemo, useEffect } from "react";
import {
    ArrowLeft,
    Heart,
    Share2,
    Leaf,
    Plus,
    Minus,
    MapPin,
} from "lucide-react";
import {
    StoreLocation,
    StoreProduct,
    resolveProductPrice,
} from "@/lib/api";
import { useCartStore } from "@/store/useCartStore";
import { useUserStore } from "@/store/useUserStore";
import { useWishlistStore } from "@/store/useWishlistStore";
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

export default function ProductDetailClient({
    product,
    relatedProducts = [],
    locations = [],
}: {
    product: StoreProduct;
    relatedProducts?: StoreProduct[];
    locations?: StoreLocation[];
}) {
    const router = useRouter();
    const images = product.images?.filter(Boolean) || [];
    const [selectedImg, setSelectedImg] = useState(0);
    const [selectedVariantIdx, setSelectedVariantIdx] = useState(0);
    const [imgError, setImgError] = useState(false);
    const [mounted, setMounted] = useState(false);

    const { items, addItem, updateQuantity } = useCartStore();
    const hasHydrated = useUserStore((s) => s._hasHydrated);
    const selectedAddress = useUserStore((s) => s.selectedAddress);
    const savedItems = useWishlistStore((s) => s.items);
    const toggleSaved = useWishlistStore((s) => s.toggleItem);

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

    const activeVariant = product.variants?.[selectedVariantIdx];
    const price = resolveProductPrice(product, selectedVariantIdx);
    const unitLabel = activeVariant?.name || product.weightUnit || "Standard";

    const cartEntry = items.find(
        (i) => i.productId === product.id && i.variantId === activeVariant?.id
    );
    const qty = cartEntry?.quantity || 0;
    const isSaved = mounted && savedItems.some((s) => s.productId === product.id);
    const storeName = activeStore?.name || "Book My Veg Store";

    const handleAdd = () => {
        addItem({
            productId: product.id,
            variantId: activeVariant?.id,
            name: product.name,
            variantName: unitLabel,
            price,
            image: images[0],
            quantity: 1,
        });
        toast.success(`${product.name} added to cart`);
    };

    const handleShare = async () => {
        const shareUrl = typeof window !== "undefined" ? window.location.href : "";
        try {
            if (navigator.share) {
                await navigator.share({
                    title: product.name,
                    text: `Check out ${product.name} on Book My Veg`,
                    url: shareUrl,
                });
            } else if (navigator.clipboard) {
                await navigator.clipboard.writeText(shareUrl);
                toast.success("Product link copied");
            }
        } catch {
            // Ignore cancelled share
        }
    };

    return (
        <div className="w-full overflow-x-clip bg-[#F6FBF2] text-[#181D18] bmv-page-enter">
            {/* Top Navigation Bar */}
            <header className="sticky top-0 z-30 flex items-center justify-between gap-2 bg-[#F6FBF2]/95 backdrop-blur-md px-4 py-3 border-b border-[#E5EAE1]/70">
                <button
                    type="button"
                    onClick={() => router.back()}
                    aria-label="Go back"
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#D5DCD2] bg-white text-[#181D18] shadow-2xs active:scale-[0.94] transition-transform"
                >
                    <ArrowLeft className="h-4 w-4" />
                </button>

                <div className="min-w-0 text-center">
                    <p className="font-display text-[12px] font-bold text-[#005123] truncate">
                        {distanceText || "Fresh from store"}
                    </p>
                    <p className="text-[11px] font-medium text-[#3F493F] truncate">{storeName}</p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                    <button
                        type="button"
                        onClick={() => {
                            const added = toggleSaved({
                                productId: product.id,
                                variantId: activeVariant?.id,
                                name: product.name,
                                variantName: unitLabel,
                                price,
                                image: images[0],
                            });
                            toast.success(added ? "Saved to favourites" : "Removed from saved");
                        }}
                        aria-label="Save item"
                        className="flex h-10 w-10 items-center justify-center rounded-full border border-[#D5DCD2] bg-white text-[#181D18] shadow-2xs active:scale-[0.94] transition-transform"
                    >
                        <Heart
                            className={`h-4 w-4 ${isSaved ? "fill-[#BA1A1A] text-[#BA1A1A]" : "text-[#181D18]"}`}
                        />
                    </button>
                    <button
                        type="button"
                        onClick={handleShare}
                        aria-label="Share product"
                        className="flex h-10 w-10 items-center justify-center rounded-full border border-[#D5DCD2] bg-white text-[#181D18] shadow-2xs active:scale-[0.94] transition-transform"
                    >
                        <Share2 className="h-4 w-4" />
                    </button>
                </div>
            </header>

            <div className="px-4 pt-3 pb-8 space-y-5">
                {/* Hero Image + Thumbnails */}
                <div>
                    <div className="relative aspect-square w-full overflow-hidden rounded-3xl bg-[#EBEFE7] flex items-center justify-center shadow-2xs">
                        {images[selectedImg] && !imgError ? (
                            <img
                                src={images[selectedImg]}
                                alt={product.name}
                                onError={() => setImgError(true)}
                                className="h-full w-full object-cover"
                            />
                        ) : (
                            <Leaf className="h-16 w-16 text-emerald-500/40" />
                        )}

                        {distanceText && (
                            <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-white/92 backdrop-blur-xs px-2.5 py-1 font-display text-[11px] font-bold text-[#005123] shadow-2xs">
                                <MapPin className="h-3 w-3" /> {distanceText}
                            </span>
                        )}

                        <span className="absolute right-3 bottom-3 flex h-5 w-5 items-center justify-center rounded-[4px] border border-[#0E6B33] bg-white">
                            <span className="h-2.5 w-2.5 rounded-full bg-[#0E6B33]" />
                        </span>
                    </div>

                    {images.length > 1 && (
                        <div className="mt-3 flex gap-2.5 overflow-x-auto no-scrollbar pb-1">
                            {images.map((img, i) => (
                                <button
                                    key={`${img}-${i}`}
                                    type="button"
                                    onClick={() => {
                                        setImgError(false);
                                        setSelectedImg(i);
                                    }}
                                    className={`h-16 w-16 shrink-0 overflow-hidden rounded-2xl border-2 bg-[#EBEFE7] transition-all ${
                                        selectedImg === i ? "border-[#005123]" : "border-transparent"
                                    }`}
                                >
                                    <img src={img} alt="" className="h-full w-full object-cover" />
                                </button>
                            ))}
                        </div>
                    )}
                </div>

                {/* Stock Badge + Title + Price */}
                <div>
                    <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center rounded-full bg-[#D6FAD7] px-2.5 py-0.5 font-display text-[11px] font-semibold text-[#005123]">
                            In stock at {storeName}
                        </span>
                        <span className="text-[11px] font-medium text-[#3F493F]">
                            {product.category?.name || "Nashik Farm Direct"}
                        </span>
                    </div>

                    <h1 className="mt-2 font-display text-[22px] leading-[26px] font-extrabold text-[#181D18] tracking-tight">
                        {product.name}
                    </h1>

                    <div className="mt-2 flex items-baseline gap-2">
                        <span className="font-display text-[24px] font-extrabold text-[#181D18] tabular-nums">
                            ₹{price.toFixed(0)}
                        </span>
                    </div>
                    <p className="text-[11px] text-[#6F7A6F]">Inclusive of all taxes</p>
                </div>

                {/* Select Unit */}
                {product.variants && product.variants.length > 0 && (
                    <div>
                        <p className="mb-2 font-display text-[13px] font-bold text-[#181D18]">
                            Select Unit
                        </p>
                        <div className="grid grid-cols-3 gap-2.5">
                            {product.variants.map((v, idx) => {
                                const vPrice = resolveProductPrice(product, idx);
                                const isSelected = selectedVariantIdx === idx;
                                return (
                                    <button
                                        key={v.id}
                                        type="button"
                                        onClick={() => setSelectedVariantIdx(idx)}
                                        className={`rounded-2xl border px-3 py-2.5 text-left transition-all active:scale-[0.97] ${
                                            isSelected
                                                ? "border-[#005123] bg-[#F1FAF2] ring-1 ring-[#005123]"
                                                : "border-[#D5DCD2] bg-white"
                                        }`}
                                    >
                                        <p
                                            className={`font-display text-[12px] font-bold truncate ${
                                                isSelected ? "text-[#005123]" : "text-[#181D18]"
                                            }`}
                                        >
                                            {v.name}
                                        </p>
                                        <p className="mt-0.5 text-[12px] font-semibold text-[#181D18] tabular-nums">
                                            ₹{vPrice.toFixed(0)}
                                        </p>
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                )}

                {/* Harvest & Storage / Description */}
                <div className="rounded-2xl bg-[#ECF2E7] p-4">
                    <h2 className="font-display text-[13px] font-bold text-[#181D18]">
                        Harvest &amp; Storage
                    </h2>
                    <p className="mt-1.5 text-[12px] leading-relaxed text-[#3F493F]">
                        {product.description?.trim() ||
                            `Fresh ${product.name} sourced daily from local Nashik farms. Store in a cool, dry place or refrigerate for lasting freshness.`}
                    </p>
                </div>

                {/* Pair with your basket */}
                {relatedProducts.length > 0 && (
                    <section>
                        <h2 className="mb-3 font-display text-[17px] font-bold text-[#181D18]">
                            Pair with your basket
                        </h2>
                        <div className="grid grid-cols-3 gap-2.5">
                            {relatedProducts.slice(0, 3).map((rp) => {
                                const rPrice = resolveProductPrice(rp, 0);
                                const rUnit = rp.variants?.[0]?.name || rp.weightUnit || "1 pack";
                                const rImg = rp.images?.[0];
                                return (
                                    <Link
                                        key={rp.id}
                                        href={`/products/${rp.id}`}
                                        className="group flex flex-col active:scale-[0.96] transition-transform"
                                    >
                                        <div className="aspect-square w-full overflow-hidden rounded-2xl bg-[#EBEFE7] flex items-center justify-center">
                                            {rImg ? (
                                                <img
                                                    src={rImg}
                                                    alt={rp.name}
                                                    loading="lazy"
                                                    decoding="async"
                                                    className="h-full w-full object-cover group-hover:scale-[1.04] transition-transform duration-200"
                                                />
                                            ) : (
                                                <Leaf className="h-6 w-6 text-emerald-500/40" />
                                            )}
                                        </div>
                                        <p className="mt-1.5 font-display text-[12px] font-bold text-[#181D18] truncate">
                                            {rp.name}
                                        </p>
                                        <p className="text-[11px] font-semibold text-[#005123] tabular-nums">
                                            ₹{rPrice.toFixed(0)} · {rUnit}
                                        </p>
                                    </Link>
                                );
                            })}
                        </div>
                    </section>
                )}
            </div>

            {/* Sticky Bottom Add to Cart Bar */}
            <div
                className="fixed inset-x-0 bottom-0 z-40 border-t border-[#E5EAE1] bg-white/95 backdrop-blur-md px-4 py-3"
                style={{ paddingBottom: "max(12px, env(safe-area-inset-bottom))" }}
            >
                <div className="mx-auto flex max-w-[430px] sm:max-w-6xl items-center justify-between gap-4">
                    <div>
                        <p className="text-[11px] font-medium text-[#3F493F]">Selected price</p>
                        <p className="font-display text-[20px] font-extrabold text-[#181D18] tabular-nums leading-tight">
                            ₹{price.toFixed(0)}
                        </p>
                    </div>

                    {qty === 0 ? (
                        <button
                            type="button"
                            onClick={handleAdd}
                            className="flex-1 max-w-[260px] h-12 rounded-full bg-[#005123] px-6 font-display text-[14px] font-bold text-white shadow-md active:scale-[0.97] transition-transform"
                        >
                            Add to cart
                        </button>
                    ) : (
                        <div className="flex-1 max-w-[260px] h-12 rounded-full bg-[#005123] px-4 text-white flex items-center justify-between shadow-md bmv-qty-pop">
                            <button
                                type="button"
                                aria-label="Decrease quantity"
                                onClick={() =>
                                    updateQuantity(product.id, qty - 1, activeVariant?.id)
                                }
                                className="flex h-8 w-8 items-center justify-center rounded-full bg-white/15"
                            >
                                <Minus className="h-4 w-4" />
                            </button>
                            <span className="font-display text-[15px] font-bold tabular-nums">
                                {qty} in cart
                            </span>
                            <button
                                type="button"
                                aria-label="Increase quantity"
                                onClick={() =>
                                    updateQuantity(product.id, qty + 1, activeVariant?.id)
                                }
                                className="flex h-8 w-8 items-center justify-center rounded-full bg-white/15"
                            >
                                <Plus className="h-4 w-4" />
                            </button>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
