"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, useMemo, useEffect } from "react";
import {
    ArrowLeft,
    Search,
    Mic,
    X,
    History,
    Leaf,
    Plus,
    Minus,
} from "lucide-react";
import {
    StoreCategory,
    StoreLocation,
    StoreProduct,
    resolveProductPrice,
} from "@/lib/api";
import { useCartStore } from "@/store/useCartStore";
import { useUserStore } from "@/store/useUserStore";
import { toast } from "sonner";

const POPULAR_SEARCHES = [
    "Tomato",
    "Potato",
    "Onion",
    "Spinach",
    "Coriander",
    "Mango",
];

const DEFAULT_RECENT = ["Tomatoes", "Paneer", "Broccoli"];
const RECENT_STORAGE_KEY = "bmv_recent_searches";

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

export default function SearchClient({
    categories,
    products,
    locations = [],
}: {
    categories: StoreCategory[];
    products: StoreProduct[];
    locations?: StoreLocation[];
}) {
    const router = useRouter();
    const searchParams = useSearchParams();
    const initialQ = searchParams.get("q") || "";

    const [query, setQuery] = useState(initialQ);
    const [selectedCatId, setSelectedCatId] = useState<string | null>(null);
    const [recentSearches, setRecentSearches] = useState<string[]>(DEFAULT_RECENT);
    const [mounted, setMounted] = useState(false);

    const { items, addItem, updateQuantity } = useCartStore();
    const hasHydrated = useUserStore((s) => s._hasHydrated);
    const selectedAddress = useUserStore((s) => s.selectedAddress);

    useEffect(() => {
        setMounted(true);
        try {
            const saved = localStorage.getItem(RECENT_STORAGE_KEY);
            if (saved) {
                const parsed = JSON.parse(saved);
                if (Array.isArray(parsed) && parsed.length > 0) {
                    setRecentSearches(parsed);
                }
            }
        } catch {
            // Ignore localStorage parse errors
        }
    }, []);

    const saveRecent = (term: string) => {
        const clean = term.trim();
        if (!clean) return;
        setRecentSearches((prev) => {
            const next = [clean, ...prev.filter((t) => t.toLowerCase() !== clean.toLowerCase())].slice(0, 6);
            try {
                localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(next));
            } catch {
                // Ignore storage errors
            }
            return next;
        });
    };

    const clearRecent = () => {
        setRecentSearches([]);
        try {
            localStorage.removeItem(RECENT_STORAGE_KEY);
        } catch {
            // Ignore storage errors
        }
    };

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

    const results = useMemo(() => {
        const q = query.trim().toLowerCase();
        let list = products;
        if (selectedCatId) {
            list = list.filter((p) => p.categoryId === selectedCatId || p.category?.id === selectedCatId);
        }
        if (q) {
            list = list.filter(
                (p) =>
                    p.name.toLowerCase().includes(q) ||
                    (p.category?.name || "").toLowerCase().includes(q)
            );
        } else if (!selectedCatId) {
            return [];
        }
        return list.slice(0, 24);
    }, [products, query, selectedCatId]);

    const storeLabel = distanceText || activeStore?.name || "Nashik Store";

    return (
        <div className="w-full overflow-x-clip bg-[#F6FBF2] text-[#181D18]">
            {/* Sticky Search Header */}
            <header
                style={{
                    background: "linear-gradient(180deg, #DCFCE0 0%, #EDF8EC 55%, #F6FBF2 100%)",
                }}
                className="sticky top-0 z-30 border-b border-[#E5EAE1] px-4 pt-3.5 pb-3 space-y-3"
            >
                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        saveRecent(query);
                    }}
                    className="flex items-center gap-2.5"
                >
                    <button
                        type="button"
                        onClick={() => router.back()}
                        aria-label="Go back"
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#D5DCD2] bg-white text-[#181D18] shadow-2xs active:scale-[0.94] transition-transform"
                    >
                        <ArrowLeft className="h-4 w-4" />
                    </button>

                    <div className="flex flex-1 items-center gap-2 rounded-full border border-[#005123]/60 bg-white px-3.5 py-2 shadow-2xs">
                        <Search className="h-4 w-4 text-[#005123] shrink-0" />
                        <input
                            type="search"
                            autoFocus
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                            placeholder="Search tomatoes, mango, paneer..."
                            className="w-full border-0 bg-transparent p-0 text-[16px] text-[#181D18] placeholder:text-[#6F7A6F] outline-none"
                        />
                        {query && (
                            <button
                                type="button"
                                onClick={() => setQuery("")}
                                aria-label="Clear search"
                                className="text-[#6F7A6F] hover:text-[#181D18]"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        )}
                        <Mic className="h-4 w-4 text-[#005123] shrink-0" />
                    </div>
                </form>

                {/* Real Category Filter Pills */}
                <div className="-mx-4 px-4 flex items-center gap-2 overflow-x-auto no-scrollbar">
                    {categories.map((cat) => {
                        const isActive = selectedCatId === cat.id;
                        return (
                            <button
                                key={cat.id}
                                type="button"
                                onClick={() => setSelectedCatId(isActive ? null : cat.id)}
                                className={`shrink-0 rounded-full px-3.5 py-1.5 font-display text-[12px] font-semibold transition-colors ${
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
                {/* Recent Searches */}
                {recentSearches.length > 0 && (
                    <section>
                        <div className="mb-2 flex items-center justify-between">
                            <h2 className="font-display text-[14px] font-bold text-[#181D18]">
                                Recent Searches
                            </h2>
                            <button
                                type="button"
                                onClick={clearRecent}
                                className="font-display text-[12px] font-semibold text-[#005123]"
                            >
                                Clear
                            </button>
                        </div>
                        <div className="flex flex-wrap gap-2">
                            {recentSearches.map((term) => (
                                <button
                                    key={term}
                                    type="button"
                                    onClick={() => {
                                        setQuery(term);
                                        saveRecent(term);
                                    }}
                                    className="inline-flex items-center gap-1.5 rounded-full border border-[#D5DCD2] bg-white px-3 py-1.5 text-[12px] font-medium text-[#181D18] active:scale-[0.96] transition-transform"
                                >
                                    <History className="h-3.5 w-3.5 text-[#6F7A6F]" />
                                    <span>{term}</span>
                                </button>
                            ))}
                        </div>
                    </section>
                )}

                {/* Popular in Nashik */}
                <section>
                    <h2 className="mb-2 font-display text-[14px] font-bold text-[#181D18]">
                        Popular in Nashik
                    </h2>
                    <div className="flex flex-wrap gap-2">
                        {POPULAR_SEARCHES.map((term) => (
                            <button
                                key={term}
                                type="button"
                                onClick={() => {
                                    setQuery(term);
                                    saveRecent(term);
                                }}
                                className="rounded-full bg-[#D6FAD7] px-3.5 py-1.5 font-display text-[12px] font-semibold text-[#005123] active:scale-[0.96] transition-transform"
                            >
                                {term}
                            </button>
                        ))}
                    </div>
                </section>

                {/* Search Results List */}
                {(query.trim() || selectedCatId) && (
                    <section>
                        <div className="mb-2.5 flex items-center justify-between">
                            <h2 className="font-display text-[15px] font-bold text-[#181D18]">
                                {query.trim()
                                    ? `Results for "${query.trim()}"`
                                    : categories.find((c) => c.id === selectedCatId)?.name || "Results"}
                            </h2>
                            <span className="text-[12px] font-semibold text-[#005123]">
                                {results.length} {results.length === 1 ? "match" : "matches"}
                            </span>
                        </div>

                        {results.length === 0 ? (
                            <div className="rounded-2xl border border-[#E5EAE1] bg-white p-6 text-center">
                                <p className="font-display text-[13px] font-bold text-[#181D18]">
                                    No matching items found
                                </p>
                                <p className="mt-1 text-[11px] text-[#3F493F]">
                                    Try searching for Tomato, Spinach, Mango, or Paneer.
                                </p>
                            </div>
                        ) : (
                            <div className="overflow-hidden rounded-2xl border border-[#E5EAE1] bg-white divide-y divide-[#E5EAE1]">
                                {results.map((p) => {
                                    const firstVariant = p.variants?.[0];
                                    const price = resolveProductPrice(p, 0);
                                    const unitLabel = firstVariant?.name || p.weightUnit || "1 pack";
                                    const image = p.images?.[0];
                                    const cartEntry = items.find(
                                        (i) => i.productId === p.id && i.variantId === firstVariant?.id
                                    );
                                    const qty = cartEntry?.quantity || 0;

                                    return (
                                        <div
                                            key={p.id}
                                            className="flex items-center gap-3 px-3.5 py-3"
                                        >
                                            <Link
                                                href={`/products/${p.id}`}
                                                className="h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-[#E7F3EA] flex items-center justify-center"
                                            >
                                                {image ? (
                                                    <img
                                                        src={image}
                                                        alt={p.name}
                                                        loading="lazy"
                                                        decoding="async"
                                                        className="h-full w-full object-cover"
                                                    />
                                                ) : (
                                                    <Leaf className="h-5 w-5 text-[#005123]/40" />
                                                )}
                                            </Link>

                                            <Link
                                                href={`/products/${p.id}`}
                                                className="min-w-0 flex-1"
                                            >
                                                <p className="font-display text-[13px] font-bold text-[#181D18] truncate">
                                                    {p.name}
                                                </p>
                                                <p className="text-[11px] text-[#3F493F] truncate">
                                                    {unitLabel} · {storeLabel}
                                                </p>
                                                <p className="mt-0.5 font-display text-[14px] font-bold text-[#181D18] tabular-nums">
                                                    ₹{price.toFixed(0)}
                                                </p>
                                            </Link>

                                            {qty === 0 ? (
                                                <button
                                                    type="button"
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
                                                        saveRecent(p.name);
                                                        toast.success(`${p.name} added`);
                                                    }}
                                                    className="inline-flex h-8 shrink-0 items-center justify-center rounded-full border border-[#C3C8C0] bg-white px-4 font-display text-[12px] font-bold text-[#005123] active:scale-[0.94] transition-transform"
                                                >
                                                    ADD
                                                </button>
                                            ) : (
                                                <div className="inline-flex h-8 shrink-0 items-center rounded-full bg-[#005123] text-white bmv-qty-pop">
                                                    <button
                                                        type="button"
                                                        aria-label="Decrease quantity"
                                                        onClick={() =>
                                                            updateQuantity(p.id, qty - 1, firstVariant?.id)
                                                        }
                                                        className="px-2 h-full"
                                                    >
                                                        <Minus className="h-3.5 w-3.5" />
                                                    </button>
                                                    <span className="px-1.5 text-[12px] font-bold tabular-nums">
                                                        {qty}
                                                    </span>
                                                    <button
                                                        type="button"
                                                        aria-label="Increase quantity"
                                                        onClick={() =>
                                                            updateQuantity(p.id, qty + 1, firstVariant?.id)
                                                        }
                                                        className="px-2 h-full"
                                                    >
                                                        <Plus className="h-3.5 w-3.5" />
                                                    </button>
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </section>
                )}

                {/* Browse Fresh Aisles */}
                <section>
                    <div className="mb-3 flex items-center justify-between">
                        <h2 className="font-display text-[17px] font-bold text-[#181D18]">
                            Browse Fresh Aisles
                        </h2>
                        <Link
                            href="/categories"
                            className="font-display text-[12px] font-semibold text-[#005123]"
                        >
                            See all
                        </Link>
                    </div>
                    <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2.5">
                        {categories.map((cat) => (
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
                            </Link>
                        ))}
                    </div>
                </section>
            </div>
        </div>
    );
}
