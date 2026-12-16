"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useMemo, useEffect, useRef, useCallback } from "react";
import {
    ArrowLeft,
    Heart,
    Share2,
    Leaf,
    Plus,
    Minus,
    MapPin,
    ChevronLeft,
    ChevronRight,
    Expand,
    X,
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
    const images = useMemo(
        () =>
            (product.images || []).filter(
                (u): u is string => typeof u === "string" && u.trim().length > 0
            ),
        [product.images]
    );
    const [selectedImg, setSelectedImg] = useState(0);
    const [selectedVariantIdx, setSelectedVariantIdx] = useState(0);
    const [failedImgs, setFailedImgs] = useState<Record<number, boolean>>({});
    const [lightboxOpen, setLightboxOpen] = useState(false);
    const [mounted, setMounted] = useState(false);

    const galleryRef = useRef<HTMLDivElement>(null);
    const lightboxGalleryRef = useRef<HTMLDivElement>(null);

    const { items, addItem, updateQuantity } = useCartStore();
    const hasHydrated = useUserStore((s) => s._hasHydrated);
    const selectedAddress = useUserStore((s) => s.selectedAddress);
    const savedItems = useWishlistStore((s) => s.items);
    const toggleSaved = useWishlistStore((s) => s.toggleItem);

    useEffect(() => {
        setMounted(true);
    }, []);

    const scrollToImage = useCallback(
        (index: number) => {
            const clamped = Math.max(0, Math.min(index, images.length - 1));
            setSelectedImg(clamped);
            if (galleryRef.current) {
                galleryRef.current.scrollTo({
                    left: clamped * galleryRef.current.clientWidth,
                    behavior: "smooth",
                });
            }
            if (lightboxOpen && lightboxGalleryRef.current) {
                lightboxGalleryRef.current.scrollTo({
                    left: clamped * lightboxGalleryRef.current.clientWidth,
                    behavior: "smooth",
                });
            }
        },
        [images.length, lightboxOpen]
    );

    const handleGalleryScroll = useCallback(
        (el: HTMLDivElement) => {
            if (!el.clientWidth) return;
            const idx = Math.round(el.scrollLeft / el.clientWidth);
            if (idx >= 0 && idx < images.length && idx !== selectedImg) {
                setSelectedImg(idx);
            }
        },
        [images.length, selectedImg]
    );

    useEffect(() => {
        if (!lightboxOpen) return;
        const prevOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";

        if (lightboxGalleryRef.current) {
            lightboxGalleryRef.current.scrollLeft =
                selectedImg * lightboxGalleryRef.current.clientWidth;
        }

        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Escape") setLightboxOpen(false);
            else if (e.key === "ArrowLeft") scrollToImage(selectedImg - 1);
            else if (e.key === "ArrowRight") scrollToImage(selectedImg + 1);
        };
        window.addEventListener("keydown", onKeyDown);

        return () => {
            document.body.style.overflow = prevOverflow;
            window.removeEventListener("keydown", onKeyDown);
        };
    }, [lightboxOpen, selectedImg, scrollToImage]);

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
                {/* Hero Image Gallery + Thumbnails */}
                <div>
                    <div className="relative aspect-square w-full overflow-hidden rounded-3xl bg-[#EBEFE7] shadow-2xs">
                        {images.length > 0 ? (
                            <div
                                ref={galleryRef}
                                onScroll={(e) => handleGalleryScroll(e.currentTarget)}
                                className="flex h-full w-full snap-x snap-mandatory overflow-x-auto no-scrollbar scroll-smooth"
                            >
                                {images.map((img, i) => (
                                    <div
                                        key={`${img}-${i}`}
                                        onClick={() => setLightboxOpen(true)}
                                        className="relative flex h-full w-full shrink-0 snap-center items-center justify-center cursor-zoom-in"
                                    >
                                        {!failedImgs[i] ? (
                                            <img
                                                src={img}
                                                alt={`${product.name}${images.length > 1 ? ` (${i + 1}/${images.length})` : ""}`}
                                                onError={() =>
                                                    setFailedImgs((prev) => ({ ...prev, [i]: true }))
                                                }
                                                draggable={false}
                                                className="h-full w-full object-cover select-none"
                                            />
                                        ) : (
                                            <Leaf className="h-16 w-16 text-emerald-500/40" />
                                        )}
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <div className="flex h-full w-full items-center justify-center">
                                <Leaf className="h-16 w-16 text-emerald-500/40" />
                            </div>
                        )}

                        {distanceText && (
                            <span className="pointer-events-none absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-white/92 backdrop-blur-xs px-2.5 py-1 font-display text-[11px] font-bold text-[#005123] shadow-2xs">
                                <MapPin className="h-3 w-3" /> {distanceText}
                            </span>
                        )}

                        {/* Photo counter & Expand button */}
                        {images.length > 0 && (
                            <div className="absolute right-3 top-3 flex items-center gap-1.5">
                                {images.length > 1 && (
                                    <span className="pointer-events-none rounded-full bg-black/55 backdrop-blur-xs px-2.5 py-1 font-display text-[11px] font-bold text-white tabular-nums">
                                        {selectedImg + 1} / {images.length}
                                    </span>
                                )}
                                <button
                                    type="button"
                                    onClick={() => setLightboxOpen(true)}
                                    aria-label="View fullscreen photos"
                                    className="flex h-7 w-7 items-center justify-center rounded-full bg-white/90 backdrop-blur-xs text-[#181D18] shadow-2xs active:scale-95 transition-transform"
                                >
                                    <Expand className="h-3.5 w-3.5" />
                                </button>
                            </div>
                        )}

                        {/* Prev / Next arrows for multi-photo */}
                        {images.length > 1 && selectedImg > 0 && (
                            <button
                                type="button"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    scrollToImage(selectedImg - 1);
                                }}
                                aria-label="Previous photo"
                                className="absolute left-2.5 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-full bg-white/88 backdrop-blur-xs text-[#181D18] shadow-sm active:scale-95 transition-transform"
                            >
                                <ChevronLeft className="h-4 w-4" />
                            </button>
                        )}
                        {images.length > 1 && selectedImg < images.length - 1 && (
                            <button
                                type="button"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    scrollToImage(selectedImg + 1);
                                }}
                                aria-label="Next photo"
                                className="absolute right-2.5 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-full bg-white/88 backdrop-blur-xs text-[#181D18] shadow-sm active:scale-95 transition-transform"
                            >
                                <ChevronRight className="h-4 w-4" />
                            </button>
                        )}

                        {/* Dot indicators */}
                        {images.length > 1 && (
                            <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1.5 rounded-full bg-black/35 backdrop-blur-xs px-2.5 py-1">
                                {images.map((_, i) => (
                                    <span
                                        key={i}
                                        className={`h-1.5 rounded-full transition-all ${
                                            selectedImg === i
                                                ? "w-4 bg-white"
                                                : "w-1.5 bg-white/55"
                                        }`}
                                    />
                                ))}
                            </div>
                        )}

                        <span className="pointer-events-none absolute right-3 bottom-3 flex h-5 w-5 items-center justify-center rounded-[4px] border border-[#0E6B33] bg-white">
                            <span className="h-2.5 w-2.5 rounded-full bg-[#0E6B33]" />
                        </span>
                    </div>

                    {images.length > 1 && (
                        <div className="mt-3 flex gap-2.5 overflow-x-auto no-scrollbar pb-1">
                            {images.map((img, i) => (
                                <button
                                    key={`${img}-${i}`}
                                    type="button"
                                    onClick={() => scrollToImage(i)}
                                    aria-label={`View photo ${i + 1}`}
                                    className={`h-16 w-16 shrink-0 overflow-hidden rounded-2xl border-2 bg-[#EBEFE7] transition-all ${
                                        selectedImg === i
                                            ? "border-[#005123] scale-[1.03] shadow-2xs"
                                            : "border-transparent opacity-75 hover:opacity-100"
                                    }`}
                                >
                                    {!failedImgs[i] ? (
                                        <img
                                            src={img}
                                            alt=""
                                            onError={() =>
                                                setFailedImgs((prev) => ({ ...prev, [i]: true }))
                                            }
                                            className="h-full w-full object-cover"
                                        />
                                    ) : (
                                        <div className="flex h-full w-full items-center justify-center">
                                            <Leaf className="h-5 w-5 text-emerald-500/40" />
                                        </div>
                                    )}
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

            {/* Fullscreen Lightbox Gallery */}
            {lightboxOpen && images.length > 0 && (
                <div
                    className="fixed inset-0 z-50 flex flex-col justify-between bg-black/95 text-white bmv-fade-in"
                    onClick={() => setLightboxOpen(false)}
                >
                    <div
                        className="flex items-center justify-between px-4 pt-4 pb-2"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="min-w-0">
                            <p className="truncate font-display text-[14px] font-bold">
                                {product.name}
                            </p>
                            {images.length > 1 && (
                                <p className="text-[11px] text-white/70 tabular-nums">
                                    Photo {selectedImg + 1} of {images.length}
                                </p>
                            )}
                        </div>
                        <button
                            type="button"
                            onClick={() => setLightboxOpen(false)}
                            aria-label="Close photo viewer"
                            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/15 text-white active:scale-95 transition-transform"
                        >
                            <X className="h-5 w-5" />
                        </button>
                    </div>

                    <div
                        className="relative flex-1 flex items-center overflow-hidden"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div
                            ref={lightboxGalleryRef}
                            onScroll={(e) => handleGalleryScroll(e.currentTarget)}
                            className="flex h-full w-full snap-x snap-mandatory overflow-x-auto no-scrollbar scroll-smooth"
                        >
                            {images.map((img, i) => (
                                <div
                                    key={`lb-${img}-${i}`}
                                    className="flex h-full w-full shrink-0 snap-center items-center justify-center p-4"
                                >
                                    {!failedImgs[i] ? (
                                        <img
                                            src={img}
                                            alt={`${product.name} ${i + 1}`}
                                            onError={() =>
                                                setFailedImgs((prev) => ({ ...prev, [i]: true }))
                                            }
                                            draggable={false}
                                            className="max-h-full max-w-full rounded-2xl object-contain select-none"
                                        />
                                    ) : (
                                        <Leaf className="h-16 w-16 text-emerald-500/40" />
                                    )}
                                </div>
                            ))}
                        </div>

                        {images.length > 1 && selectedImg > 0 && (
                            <button
                                type="button"
                                onClick={() => scrollToImage(selectedImg - 1)}
                                aria-label="Previous photo"
                                className="absolute left-3 top-1/2 -translate-y-1/2 flex h-10 w-10 items-center justify-center rounded-full bg-white/18 backdrop-blur-xs text-white hover:bg-white/28 active:scale-95 transition-all"
                            >
                                <ChevronLeft className="h-5 w-5" />
                            </button>
                        )}
                        {images.length > 1 && selectedImg < images.length - 1 && (
                            <button
                                type="button"
                                onClick={() => scrollToImage(selectedImg + 1)}
                                aria-label="Next photo"
                                className="absolute right-3 top-1/2 -translate-y-1/2 flex h-10 w-10 items-center justify-center rounded-full bg-white/18 backdrop-blur-xs text-white hover:bg-white/28 active:scale-95 transition-all"
                            >
                                <ChevronRight className="h-5 w-5" />
                            </button>
                        )}
                    </div>

                    {images.length > 1 && (
                        <div
                            className="flex justify-center gap-2 px-4 pb-6 pt-2 overflow-x-auto no-scrollbar"
                            onClick={(e) => e.stopPropagation()}
                        >
                            {images.map((img, i) => (
                                <button
                                    key={`lb-thumb-${img}-${i}`}
                                    type="button"
                                    onClick={() => scrollToImage(i)}
                                    className={`h-14 w-14 shrink-0 overflow-hidden rounded-xl border-2 transition-all ${
                                        selectedImg === i
                                            ? "border-white scale-105"
                                            : "border-transparent opacity-55 hover:opacity-90"
                                    }`}
                                >
                                    <img src={img} alt="" className="h-full w-full object-cover" />
                                </button>
                            ))}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
