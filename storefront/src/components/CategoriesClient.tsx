"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useMemo, useEffect } from "react";
import {
    Search,
    Mic,
    ChevronDown,
    ChevronRight,
    Store,
    Wallet,
} from "lucide-react";
import { StoreCategory, StoreLocation, StoreProduct } from "@/lib/api";
import { useUserStore } from "@/store/useUserStore";
import ProductCard from "@/components/ProductCard";
import ScrollReveal from "@/components/ScrollReveal";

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

const CATEGORY_PHOTO_MAP: Array<{ match: RegExp; img: string }> = [
    { match: /leaf|herb|green|coriander/i, img: "/images/mosaic_coriander.jpg" },
    { match: /veg/i, img: "/images/fresh_produce_banner.png" },
    { match: /fruit/i, img: "/images/cutout_fruits_perfect.png" },
    { match: /dairy|milk|paneer/i, img: "/images/dairy_eggs_banner.png" },
    { match: /exotic|avocado/i, img: "/images/avocado_cutout.jpg" },
    { match: /grain|pulse/i, img: "/images/cutout_grains_perfect.png" },
    { match: /oil/i, img: "/images/cutout_oil_perfect.png" },
    { match: /dry/i, img: "/images/cutout_dryfruits_v3.png" },
];

function getCategoryPhoto(cat: StoreCategory): string {
    if (cat.imageUrl && cat.imageUrl.startsWith("/")) return cat.imageUrl;
    const found = CATEGORY_PHOTO_MAP.find((m) => m.match.test(cat.name));
    return found ? found.img : "/images/mosaic_tomatoes.jpg";
}

export default function CategoriesClient({
    categories,
    products,
    locations = [],
}: {
    categories: StoreCategory[];
    products: StoreProduct[];
    locations?: StoreLocation[];
}) {
    const router = useRouter();
    const user = useUserStore((s) => s.user);
    const hasHydrated = useUserStore((s) => s._hasHydrated);
    const selectedAddress = useUserStore((s) => s.selectedAddress);
    const [mounted, setMounted] = useState(false);
    const [selectedCatId, setSelectedCatId] = useState<string>("all");
    const [searchQuery, setSearchQuery] = useState("");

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

    const visibleCategories = useMemo(() => {
        if (selectedCatId === "all") return categories;
        return categories.filter((c) => c.id === selectedCatId);
    }, [categories, selectedCatId]);

    const productsByCategory = useMemo(() => {
        const map = new Map<string, StoreProduct[]>();
        for (const p of products) {
            const cid = p.categoryId || p.category?.id;
            if (!cid) continue;
            const list = map.get(cid) || [];
            list.push(p);
            map.set(cid, list);
        }
        return map;
    }, [products]);

    const handleSearch = (e: React.FormEvent) => {
        e.preventDefault();
        const trimmed = searchQuery.trim();
        if (trimmed) {
            router.push(`/search?q=${encodeURIComponent(trimmed)}`);
        } else {
            router.push("/search");
        }
    };

    const userInitial = (mounted && hasHydrated && user?.name?.[0] ? user.name[0] : "M").toUpperCase();
    const storeName = activeStore?.name || "Book My Veg Store";
    const isStoreOpen = activeStore ? activeStore.isOpen !== false : true;
    const addressTag = mounted && hasHydrated && selectedAddress?.type ? selectedAddress.type : "HOME";
    const addressLabel =
        mounted && hasHydrated && selectedAddress?.fullAddress
            ? selectedAddress.fullAddress
            : activeStore?.address || "Set your delivery location";

    return (
        <div className="w-full overflow-x-clip bg-[#F6FBF2] text-[#181D18]">
            {/* Scroll-away Store & Location Header */}
            <div
                style={{
                    background: "linear-gradient(180deg, #DCFCE0 0%, #E7FAE8 100%)",
                }}
                className="px-4 pt-3.5 pb-1"
            >
                <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                        <p className="text-[12px] font-medium text-[#181D18] leading-tight truncate">
                            {storeName}
                        </p>
                        <div className="flex items-center gap-2 mt-0.5">
                            {distanceText ? (
                                <span className="font-display text-[24px] leading-[28px] font-extrabold text-[#181D18] tracking-[-0.02em] tabular-nums">
                                    {distanceText}
                                </span>
                            ) : (
                                <Link
                                    href="/"
                                    className="font-display text-[20px] leading-[28px] font-extrabold text-[#005123] tracking-[-0.02em] underline decoration-[#005123]/40 underline-offset-4"
                                >
                                    Set location
                                </Link>
                            )}
                            <span className="inline-flex items-center gap-1 rounded-full border border-[#D5DCD2] bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#005123] shadow-2xs shrink-0">
                                <Store className="h-3 w-3 text-[#005123]" /> {isStoreOpen ? "Open now" : "Closed"}
                            </span>
                        </div>
                        <Link
                            href="/"
                            className="mt-1 flex max-w-full items-center gap-1 text-left text-[12px] text-[#3F493F]"
                        >
                            <span className="font-display font-bold text-[#181D18] shrink-0">{addressTag}</span>
                            <span className="truncate">- {addressLabel}</span>
                            <ChevronDown className="h-3.5 w-3.5 text-[#181D18] shrink-0" />
                        </Link>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 pt-1.5">
                        <Link
                            href="/dues"
                            className="inline-flex items-center gap-1.5 rounded-full border border-[#D5DCD2] bg-white px-3 py-1.5 text-[12px] font-bold text-[#181D18] tabular-nums shadow-2xs"
                        >
                            <Wallet className="h-3.5 w-3.5 text-[#005123]" /> ₹0
                        </Link>
                        <Link
                            href={mounted && hasHydrated && user ? "/account" : "/login"}
                            aria-label="Account"
                            className="flex h-10 w-10 items-center justify-center rounded-full bg-[#005123] font-display text-[13px] font-bold text-white"
                        >
                            {userInitial}
                        </Link>
                    </div>
                </div>
            </div>

            {/* Sticky Search + Category Filter Pills Bar */}
            <header
                style={{
                    background: "linear-gradient(180deg, #E7FAE8 0%, #F6FBF2 100%)",
                }}
                className="sticky top-0 z-30 border-b border-[#E5EAE1] px-4 pt-2.5 pb-3 space-y-3"
            >
                {/* Search Pill -> opens /search */}
                <Link
                    href="/search"
                    className="flex items-center gap-2.5 rounded-full border border-[#D2D8CF] bg-white px-3.5 py-2.5 shadow-2xs active:scale-[0.99] transition-transform"
                >
                    <Search className="h-4 w-4 text-[#3F493F] shrink-0" />
                    <span className="w-full text-[15px] text-[#4F5A4F] truncate">
                        Search fruits, vegetables, dairy, exotics...
                    </span>
                    <span className="h-4 w-px bg-[#E0E5DC] shrink-0" aria-hidden="true" />
                    <Mic className="h-4 w-4 text-[#005123] shrink-0" />
                </Link>

                {/* Horizontal Filter Pills */}
                <div className="-mx-4 px-4 flex items-center gap-2 overflow-x-auto no-scrollbar">
                    <button
                        type="button"
                        onClick={() => setSelectedCatId("all")}
                        className={`shrink-0 rounded-full px-4 py-1.5 font-display text-[12px] font-semibold transition-colors ${
                            selectedCatId === "all"
                                ? "bg-[#005123] text-white"
                                : "border border-[#D5DCD2] bg-white text-[#181D18]"
                        }`}
                    >
                        All Aisles
                    </button>
                    {categories.map((cat) => {
                        const isActive = selectedCatId === cat.id;
                        return (
                            <button
                                key={cat.id}
                                type="button"
                                onClick={() => setSelectedCatId(cat.id)}
                                className={`shrink-0 rounded-full px-4 py-1.5 font-display text-[12px] font-semibold transition-colors ${
                                    isActive
                                        ? "bg-[#005123] text-white"
                                        : "border border-[#D5DCD2] bg-white text-[#181D18]"
                                }`}
                            >
                                {cat.name}
                            </button>
                        );
                    })}
                </div>
            </header>

            <div className="px-4 pt-4 pb-8 space-y-5 bmv-page-enter">
                {/* Title + Aisles Count */}
                <div className="flex items-baseline justify-between">
                    <h1 className="font-display text-[22px] font-extrabold tracking-tight text-[#181D18]">
                        All Categories
                    </h1>
                    <span className="text-[12px] font-semibold text-[#005123]">
                        {categories.length} aisles
                    </span>
                </div>

                {/* Category Cards Overview (All Aisles) */}
                {selectedCatId === "all" && categories.length > 0 && (
                    <section>
                        <div className="mb-3 flex items-center justify-between">
                            <h2 className="font-display text-[17px] font-bold text-[#181D18]">
                                Browse by Category
                            </h2>
                            <span className="text-[11px] font-medium text-[#3F493F]">Tap to shop</span>
                        </div>
                        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2.5">
                            {categories.map((cat) => {
                                const count = (productsByCategory.get(cat.id) || []).length;
                                return (
                                    <Link
                                        key={cat.id}
                                        href={`/category/${cat.id}`}
                                        className="group flex flex-col items-center text-center active:scale-[0.96] transition-transform duration-150"
                                    >
                                        <div className="aspect-square w-full overflow-hidden rounded-2xl bg-[#DFF3EC] p-1.5 flex items-center justify-center">
                                            <img
                                                src={getCategoryPhoto(cat)}
                                                alt={cat.name}
                                                loading="lazy"
                                                decoding="async"
                                                className="h-full w-full rounded-xl object-cover group-hover:scale-[1.04] transition-transform duration-200"
                                            />
                                        </div>
                                        <span className="mt-1.5 font-display text-[11px] font-semibold leading-[13px] text-[#181D18] line-clamp-2">
                                            {cat.name}
                                        </span>
                                        {count > 0 && (
                                            <span className="mt-0.5 text-[10px] font-medium text-[#005123]">
                                                {count} items
                                            </span>
                                        )}
                                    </Link>
                                );
                            })}
                        </div>
                    </section>
                )}

                {/* Per-Category Product Shelves with Price & ADD */}
                {visibleCategories.map((cat, idx) => {
                    const catProducts = productsByCategory.get(cat.id) || [];
                    if (catProducts.length === 0) return null;
                    const shownProducts = selectedCatId === "all" ? catProducts.slice(0, 6) : catProducts;
                    return (
                        <ScrollReveal key={cat.id} delayMs={Math.min(idx * 40, 120)}>
                            <section className="pt-3 border-t border-[#E5EAE1]/70">
                                <div className="mb-3 flex items-center justify-between">
                                    <div>
                                        <h2 className="font-display text-[22px] leading-[26px] font-extrabold tracking-tight text-[#181D18]">
                                            {cat.name}
                                        </h2>
                                        <p className="mt-0.5 text-[12px] text-[#3F493F]">
                                            {catProducts.length} fresh items available
                                        </p>
                                    </div>
                                    <Link
                                        href={`/category/${cat.id}`}
                                        className="inline-flex items-center gap-0.5 text-[12px] font-semibold text-[#005123]"
                                    >
                                        <span>See all</span>
                                        <ChevronRight className="h-3.5 w-3.5" />
                                    </Link>
                                </div>
                                <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-x-2.5 gap-y-4">
                                    {shownProducts.map((p) => (
                                        <ProductCard
                                            key={p.id}
                                            product={p}
                                            distanceLabel={distanceText || activeStore?.name || "Nearby store"}
                                        />
                                    ))}
                                </div>
                            </section>
                        </ScrollReveal>
                    );
                })}
            </div>
        </div>
    );
}
