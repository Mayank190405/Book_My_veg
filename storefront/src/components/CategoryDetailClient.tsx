"use client";

import { useRouter } from "next/navigation";
import { useState, useMemo, useEffect } from "react";
import { ArrowLeft, Search, SlidersHorizontal, X } from "lucide-react";
import {
    StoreCategory,
    StoreLocation,
    StoreProduct,
    resolveProductPrice,
} from "@/lib/api";
import { useUserStore } from "@/store/useUserStore";
import ProductCard from "@/components/ProductCard";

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

type SortMode = "popular" | "price_asc" | "price_desc";

export default function CategoryDetailClient({
    category,
    products,
    locations = [],
}: {
    category: StoreCategory | null;
    products: StoreProduct[];
    locations?: StoreLocation[];
}) {
    const router = useRouter();
    const hasHydrated = useUserStore((s) => s._hasHydrated);
    const selectedAddress = useUserStore((s) => s.selectedAddress);
    const [mounted, setMounted] = useState(false);

    const [sortMode, setSortMode] = useState<SortMode>("popular");
    const [inStockOnly, setInStockOnly] = useState(false);
    const [under50, setUnder50] = useState(false);
    const [under100, setUnder100] = useState(false);
    const [searchOpen, setSearchOpen] = useState(false);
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

    const filteredProducts = useMemo(() => {
        let list = [...products];

        if (searchQuery.trim()) {
            const q = searchQuery.trim().toLowerCase();
            list = list.filter((p) => p.name.toLowerCase().includes(q));
        }

        if (inStockOnly) {
            list = list.filter((p) => {
                const inv = p.variants?.[0]?.inventory || p.inventory;
                if (!inv || inv.length === 0) return true;
                return inv.some((i) => Number(i.currentStock) > 0);
            });
        }

        if (under50) {
            list = list.filter((p) => resolveProductPrice(p, 0) <= 50);
        } else if (under100) {
            list = list.filter((p) => resolveProductPrice(p, 0) <= 100);
        }

        if (sortMode === "price_asc") {
            list.sort((a, b) => resolveProductPrice(a, 0) - resolveProductPrice(b, 0));
        } else if (sortMode === "price_desc") {
            list.sort((a, b) => resolveProductPrice(b, 0) - resolveProductPrice(a, 0));
        }

        return list;
    }, [products, searchQuery, inStockOnly, under50, under100, sortMode]);

    const storeName = activeStore?.name || "Book My Veg Store";
    const sortLabel =
        sortMode === "popular"
            ? "Sort: Popular"
            : sortMode === "price_asc"
            ? "Price: Low-High"
            : "Price: High-Low";

    const cycleSort = () => {
        setSortMode((prev) =>
            prev === "popular" ? "price_asc" : prev === "price_asc" ? "price_desc" : "popular"
        );
    };

    return (
        <div className="w-full overflow-x-clip bg-[#F6FBF2] text-[#181D18]">
            {/* Sticky Category Header + Filter Pills */}
            <header
                style={{
                    background: "linear-gradient(180deg, #DCFCE0 0%, #EDF8EC 55%, #F6FBF2 100%)",
                }}
                className="sticky top-0 z-30 border-b border-[#E5EAE1] px-4 pt-3.5 pb-3 space-y-3"
            >
                <div className="flex items-center justify-between gap-2.5">
                    <button
                        type="button"
                        onClick={() => router.back()}
                        aria-label="Go back"
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#D5DCD2] bg-white text-[#181D18] shadow-2xs active:scale-[0.94] transition-transform"
                    >
                        <ArrowLeft className="h-4 w-4" />
                    </button>

                    <div className="min-w-0 flex-1">
                        <h1 className="font-display text-[19px] leading-[22px] font-extrabold text-[#181D18] tracking-tight truncate">
                            {category?.name || "Fresh Category"}
                        </h1>
                        <p className="text-[11px] font-medium text-[#3F493F] truncate">
                            {storeName}
                            {distanceText ? ` · ${distanceText}` : ""}
                        </p>
                    </div>

                    <button
                        type="button"
                        onClick={() => {
                            setSearchOpen((prev) => !prev);
                            if (searchOpen) setSearchQuery("");
                        }}
                        aria-label={searchOpen ? "Close search" : "Search in category"}
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#D5DCD2] bg-white text-[#181D18] shadow-2xs active:scale-[0.94] transition-transform"
                    >
                        {searchOpen ? <X className="h-4 w-4" /> : <Search className="h-4 w-4" />}
                    </button>
                </div>

                {searchOpen && (
                    <div className="flex items-center gap-2 rounded-full border border-[#D2D8CF] bg-white px-3.5 py-2 shadow-2xs">
                        <Search className="h-4 w-4 text-[#3F493F] shrink-0" />
                        <input
                            type="search"
                            autoFocus
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder={`Search in ${category?.name || "category"}...`}
                            className="w-full border-0 bg-transparent p-0 text-[16px] text-[#181D18] placeholder:text-[#6F7A6F] outline-none"
                        />
                    </div>
                )}

                {/* Horizontal Filter Pills */}
                <div className="-mx-4 px-4 flex items-center gap-2 overflow-x-auto no-scrollbar">
                    <button
                        type="button"
                        onClick={cycleSort}
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#005123] px-3.5 py-1.5 font-display text-[12px] font-semibold text-white active:scale-[0.96] transition-transform"
                    >
                        <SlidersHorizontal className="h-3.5 w-3.5" />
                        <span>{sortLabel}</span>
                    </button>

                    <button
                        type="button"
                        onClick={() => setInStockOnly((v) => !v)}
                        className={`shrink-0 rounded-full px-3.5 py-1.5 font-display text-[12px] font-semibold transition-colors ${
                            inStockOnly
                                ? "bg-[#005123] text-white"
                                : "border border-[#D5DCD2] bg-white text-[#181D18]"
                        }`}
                    >
                        In Stock
                    </button>

                    <button
                        type="button"
                        onClick={() => {
                            setUnder50((v) => !v);
                            setUnder100(false);
                        }}
                        className={`shrink-0 rounded-full px-3.5 py-1.5 font-display text-[12px] font-semibold transition-colors ${
                            under50
                                ? "bg-[#005123] text-white"
                                : "border border-[#D5DCD2] bg-white text-[#181D18]"
                        }`}
                    >
                        Under ₹50
                    </button>

                    <button
                        type="button"
                        onClick={() => {
                            setUnder100((v) => !v);
                            setUnder50(false);
                        }}
                        className={`shrink-0 rounded-full px-3.5 py-1.5 font-display text-[12px] font-semibold transition-colors ${
                            under100
                                ? "bg-[#005123] text-white"
                                : "border border-[#D5DCD2] bg-white text-[#181D18]"
                        }`}
                    >
                        Under ₹100
                    </button>
                </div>
            </header>

            <div className="px-4 pt-4 pb-8 bmv-page-enter">
                {filteredProducts.length === 0 ? (
                    <div className="rounded-2xl border border-[#E5EAE1] bg-white p-8 text-center">
                        <p className="font-display text-[14px] font-bold text-[#181D18]">
                            No products match these filters
                        </p>
                        <button
                            type="button"
                            onClick={() => {
                                setInStockOnly(false);
                                setUnder50(false);
                                setUnder100(false);
                                setSearchQuery("");
                            }}
                            className="mt-3 rounded-full bg-[#005123] px-4 py-1.5 font-display text-[12px] font-semibold text-white"
                        >
                            Clear filters
                        </button>
                    </div>
                ) : (
                    <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-x-2.5 gap-y-4">
                        {filteredProducts.map((p) => (
                            <ProductCard
                                key={p.id}
                                product={p}
                                distanceLabel={distanceText || storeName}
                            />
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}
