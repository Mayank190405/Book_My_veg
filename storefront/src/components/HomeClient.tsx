"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useMemo, useEffect } from "react";
import {
    Search,
    Mic,
    ChevronDown,
    ChevronRight,
    ArrowRight,
    Store,
    ShoppingBag,
    Apple,
    Milk,
    Sprout,
    Leaf,
    Carrot,
    Wallet,
    Navigation,
    MapPin,
    X,
} from "lucide-react";
import { StoreCategory, StoreLocation, StoreProduct } from "@/lib/api";
import { fetchAddresses, GeocodingFeature, reverseGeocode, searchLocations } from "@/lib/clientApi";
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

interface CategoryTheme {
    color: string;
    topGradient: string;
    stickyGradient: string;
}

const DEFAULT_THEME: CategoryTheme = {
    color: "#005123",
    topGradient: "linear-gradient(180deg, #DCFCE0 0%, #E7FAE8 100%)",
    stickyGradient: "linear-gradient(180deg, #E7FAE8 0%, #F6FBF2 100%)",
};

function getCategoryTheme(keyOrName: string): CategoryTheme {
    const n = keyOrName.toLowerCase();
    if (n === "all") return DEFAULT_THEME;
    if (n.includes("fruit")) {
        return {
            color: "#9A4300",
            topGradient: "linear-gradient(180deg, #FFEDD5 0%, #FFF4E6 100%)",
            stickyGradient: "linear-gradient(180deg, #FFF4E6 0%, #F6FBF2 100%)",
        };
    }
    if (n.includes("dairy") || n.includes("milk")) {
        return {
            color: "#0369A1",
            topGradient: "linear-gradient(180deg, #E0F2FE 0%, #EAF6FE 100%)",
            stickyGradient: "linear-gradient(180deg, #EAF6FE 0%, #F6FBF2 100%)",
        };
    }
    if (n.includes("exotic")) {
        return {
            color: "#7E22CE",
            topGradient: "linear-gradient(180deg, #F3E8FF 0%, #F8F1FF 100%)",
            stickyGradient: "linear-gradient(180deg, #F8F1FF 0%, #F6FBF2 100%)",
        };
    }
    if (n.includes("leaf") || n.includes("herb")) {
        return {
            color: "#15803D",
            topGradient: "linear-gradient(180deg, #DCFCE7 0%, #E9FCEE 100%)",
            stickyGradient: "linear-gradient(180deg, #E9FCEE 0%, #F6FBF2 100%)",
        };
    }
    if (n.includes("veg")) {
        return {
            color: "#0B6E3A",
            topGradient: "linear-gradient(180deg, #DCFCE0 0%, #E7FAE8 100%)",
            stickyGradient: "linear-gradient(180deg, #E7FAE8 0%, #F6FBF2 100%)",
        };
    }
    return DEFAULT_THEME;
}

function getCategoryIcon(name: string) {
    const n = name.toLowerCase();
    if (n.includes("leaf") || n.includes("herb")) return Leaf;
    if (n.includes("veg")) return Carrot;
    if (n.includes("fruit")) return Apple;
    if (n.includes("dairy") || n.includes("milk")) return Milk;
    if (n.includes("exotic")) return Sprout;
    return ShoppingBag;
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

export default function HomeClient({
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
    const setSelectedAddress = useUserStore((s) => s.setSelectedAddress);
    const [mounted, setMounted] = useState(false);
    const [locSheetOpen, setLocSheetOpen] = useState(false);
    const [detectingGps, setDetectingGps] = useState(false);
    const [gpsError, setGpsError] = useState<string | null>(null);
    const [locQuery, setLocQuery] = useState("");
    const [locResults, setLocResults] = useState<GeocodingFeature[]>([]);
    const [searchingLoc, setSearchingLoc] = useState(false);
    const [activeTab, setActiveTab] = useState("all");
    const [searchQuery, setSearchQuery] = useState("");

    useEffect(() => {
        setMounted(true);
    }, []);

    // Load saved default address for logged-in user, or silent GPS if permission already granted
    useEffect(() => {
        if (!mounted || !hasHydrated) return;
        if (selectedAddress?.latitude && selectedAddress?.longitude) return;

        let cancelled = false;

        const hydrateLocation = async () => {
            // If an address string is already saved without coordinates, try geocoding it
            if (selectedAddress?.fullAddress && (!selectedAddress.latitude || !selectedAddress.longitude)) {
                try {
                    const geo = await searchLocations(selectedAddress.fullAddress);
                    const feat = geo?.features?.[0];
                    if (!cancelled && feat?.center?.length === 2) {
                        setSelectedAddress({
                            ...selectedAddress,
                            latitude: feat.center[1],
                            longitude: feat.center[0],
                        });
                        return;
                    }
                } catch {
                    // Fall through to GPS if geocoding didn't match custom flat name
                }
            }

            if (user && !selectedAddress?.fullAddress) {
                try {
                    const addrs = await fetchAddresses();
                    if (!cancelled && Array.isArray(addrs) && addrs.length > 0) {
                        const preferred = addrs.find((a) => a.isDefault) || addrs[0];
                        if (preferred?.fullAddress) {
                            let lat = preferred.latitude ?? undefined;
                            let lng = preferred.longitude ?? undefined;
                            if (!lat || !lng) {
                                try {
                                    const geo = await searchLocations(preferred.fullAddress);
                                    const feat = geo?.features?.[0];
                                    if (feat?.center?.length === 2) {
                                        lng = feat.center[0];
                                        lat = feat.center[1];
                                    }
                                } catch {
                                    // Ignore geocode error
                                }
                            }
                            if (!cancelled) {
                                setSelectedAddress({
                                    type: preferred.type || "HOME",
                                    fullAddress: preferred.fullAddress,
                                    latitude: lat,
                                    longitude: lng,
                                });
                            }
                            if (lat && lng) return;
                        }
                    }
                } catch {
                    // Ignore address fetch failures for guest/unauthenticated fallback
                }
            }

            if (typeof navigator !== "undefined" && "geolocation" in navigator && !cancelled) {
                navigator.geolocation.getCurrentPosition(
                    async (pos) => {
                        if (cancelled) return;
                        const { latitude, longitude } = pos.coords;
                        if (selectedAddress?.fullAddress) {
                            setSelectedAddress({
                                ...selectedAddress,
                                latitude,
                                longitude,
                            });
                            return;
                        }
                        let label = "Current Location, Nashik";
                        try {
                            const geo = await reverseGeocode(latitude, longitude);
                            if (geo?.place_name) label = geo.place_name;
                        } catch {
                            // Keep fallback label
                        }
                        if (!cancelled) {
                            setSelectedAddress({
                                type: "CURRENT",
                                fullAddress: label,
                                latitude,
                                longitude,
                            });
                        }
                    },
                    () => {},
                    { enableHighAccuracy: true, timeout: 6000, maximumAge: 60000 }
                );
            }
        };

        hydrateLocation();
        return () => {
            cancelled = true;
        };
    }, [mounted, hasHydrated, user, selectedAddress, setSelectedAddress]);

    const handleDetectGps = () => {
        if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
            setGpsError("GPS is not supported in this browser.");
            return;
        }
        setDetectingGps(true);
        setGpsError(null);
        navigator.geolocation.getCurrentPosition(
            async (pos) => {
                const { latitude, longitude } = pos.coords;
                let label = `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`;
                try {
                    const geo = await reverseGeocode(latitude, longitude);
                    if (geo?.place_name) label = geo.place_name;
                } catch {
                    // Fallback to coordinate string
                }
                setSelectedAddress({
                    type: "CURRENT",
                    fullAddress: label,
                    latitude,
                    longitude,
                });
                setDetectingGps(false);
                setLocSheetOpen(false);
            },
            () => {
                setDetectingGps(false);
                setGpsError("Location access denied. Please allow GPS or log in to pick an address.");
            },
            { enableHighAccuracy: true, timeout: 8000, maximumAge: 0 }
        );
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

    useEffect(() => {
        const q = locQuery.trim();
        if (q.length < 2) {
            setLocResults([]);
            return;
        }
        const timer = setTimeout(async () => {
            setSearchingLoc(true);
            try {
                const res = await searchLocations(q);
                setLocResults(res?.features || []);
            } catch {
                setLocResults([]);
            } finally {
                setSearchingLoc(false);
            }
        }, 250);
        return () => clearTimeout(timer);
    }, [locQuery]);

    const categoryTabs = useMemo(
        () => [
            { key: "all", label: "All", Icon: ShoppingBag, theme: DEFAULT_THEME },
            ...categories.map((cat) => ({
                key: cat.id,
                label: cat.name,
                Icon: getCategoryIcon(cat.name),
                theme: getCategoryTheme(cat.name),
            })),
        ],
        [categories]
    );

    const activeTheme = useMemo(
        () => categoryTabs.find((t) => t.key === activeTab)?.theme || DEFAULT_THEME,
        [categoryTabs, activeTab]
    );

    const filteredProducts = useMemo(() => {
        if (activeTab === "all") return products;
        return products.filter(
            (p) => p.categoryId === activeTab || p.category?.id === activeTab
        );
    }, [products, activeTab]);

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
                style={{ background: activeTheme.topGradient }}
                className="px-4 pt-3.5 pb-1 transition-colors duration-200"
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
                                <button
                                    type="button"
                                    onClick={() => setLocSheetOpen(true)}
                                    className="font-display text-[20px] leading-[28px] font-extrabold text-[#005123] tracking-[-0.02em] underline decoration-[#005123]/40 underline-offset-4"
                                >
                                    Set location
                                </button>
                            )}
                            <span className="inline-flex items-center gap-1 rounded-full border border-[#D5DCD2] bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#005123] shadow-2xs shrink-0">
                                <Store className="h-3 w-3 text-[#005123]" /> {isStoreOpen ? "Open now" : "Closed"}
                            </span>
                        </div>
                        <button
                            type="button"
                            onClick={() => setLocSheetOpen(true)}
                            className="mt-1 flex max-w-full items-center gap-1 text-left text-[12px] text-[#3F493F]"
                        >
                            <span className="font-display font-bold text-[#181D18] shrink-0">{addressTag}</span>
                            <span className="truncate">- {addressLabel}</span>
                            <ChevronDown className="h-3.5 w-3.5 text-[#181D18] shrink-0" />
                        </button>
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

            {/* Sticky Search + Category Tabs Bar */}
            <header
                style={{ background: activeTheme.stickyGradient }}
                className="sticky top-0 z-30 border-b border-[#E5EAE1] px-4 pt-2.5 pb-0 transition-colors duration-200"
            >
                {/* Search Pill -> opens /search */}
                <Link
                    href="/search"
                    className="flex items-center gap-2.5 rounded-full border border-[#D2D8CF] bg-white px-3.5 py-2.5 shadow-2xs active:scale-[0.99] transition-transform"
                >
                    <Search className="h-4 w-4 text-[#3F493F] shrink-0" />
                    <span className="w-full text-[15px] text-[#4F5A4F] truncate">
                        Search &quot;exotic broccoli&quot;...
                    </span>
                    <span className="h-4 w-px bg-[#E0E5DC] shrink-0" aria-hidden="true" />
                    <Mic className="h-4 w-4 text-[#005123] shrink-0" />
                </Link>

                {/* Category Icon Tabs (Actual Categories) */}
                <div
                    style={
                        categoryTabs.length <= 6
                            ? { gridTemplateColumns: `repeat(${categoryTabs.length}, minmax(0, 1fr))` }
                            : undefined
                    }
                    className={`mt-3 text-center ${
                        categoryTabs.length <= 6
                            ? "grid gap-1"
                            : "-mx-4 px-4 flex items-start gap-3 overflow-x-auto no-scrollbar"
                    }`}
                >
                    {categoryTabs.map(({ key, label, Icon, theme }) => {
                        const isActive = activeTab === key;
                        const tabColor = key === "all" && !isActive ? "#3F493F" : theme.color;
                        return (
                            <button
                                key={key}
                                type="button"
                                onClick={() => setActiveTab(key)}
                                style={{ color: tabColor }}
                                className={`relative flex flex-col items-center gap-1 pt-1 pb-2.5 px-1 transition-colors ${
                                    categoryTabs.length > 6 ? "shrink-0 min-w-[60px]" : "min-w-0"
                                }`}
                            >
                                <Icon
                                    className="h-[19px] w-[19px] shrink-0"
                                    strokeWidth={isActive ? 2.3 : 1.85}
                                />
                                <span
                                    className={`font-display text-[10.5px] leading-[12px] ${
                                        isActive ? "font-bold" : "font-medium"
                                    }`}
                                >
                                    {label}
                                </span>
                                {isActive && (
                                    <span
                                        aria-hidden="true"
                                        style={{ backgroundColor: tabColor }}
                                        className="absolute bottom-0 h-[2.5px] w-7 rounded-full"
                                    />
                                )}
                            </button>
                        );
                    })}
                </div>
            </header>

            <div className="px-4 pt-4 space-y-5 bmv-page-enter">
                {/* Hero Banner Card */}
                <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#005123] to-[#0E6B33] p-5 text-white shadow-sm">
                    <div className="relative z-10 max-w-[65%] space-y-2">
                        <span className="inline-block rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-50">
                            Morning Harvest
                        </span>
                        <h1 className="font-display text-[24px] leading-[28px] font-bold tracking-tight">
                            Farm fresh,
                            <br />
                            crisp &amp; green
                        </h1>
                        <p className="text-[11px] text-emerald-100">
                            Fruits, vegetables, dairy &amp; exotics
                        </p>
                        <Link
                            href="/products"
                            className="mt-2 inline-flex items-center rounded-full bg-white px-4 py-1.5 font-display text-[12px] font-bold text-[#005123] active:scale-[0.96] transition-transform duration-150"
                        >
                            Shop now
                        </Link>
                    </div>
                    <img
                        src="/images/mosaic_broccoli.jpg"
                        alt="Fresh produce"
                        className="absolute right-0 top-0 h-full w-[44%] object-cover opacity-85"
                    />
                    <div className="pointer-events-none absolute inset-y-0 right-[28%] w-20 bg-gradient-to-r from-[#08622E] to-transparent" />
                </section>

                {/* Today's Deal Strip */}
                <Link
                    href="/products"
                    className="flex items-center justify-between gap-2 rounded-full bg-[#FFF1E0] px-4 py-2.5 text-[#7A3600] active:scale-[0.98] transition-transform duration-150"
                >
                    <p className="truncate font-display text-[11px] font-semibold">
                        <span className="font-bold text-[#C25A0A]">TODAY&apos;S DEAL:</span> Free delivery &amp; fresh morning harvest
                    </p>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                </Link>

                {/* 4-Column Categories Grid */}
                <ScrollReveal>
                    <section>
                        <div className="flex items-center justify-between mb-3">
                            <h2 className="font-display text-[17px] font-bold text-[#181D18]">
                                Fresh Produce &amp; Dairy
                            </h2>
                            <Link
                                href="/categories"
                                className="inline-flex items-center gap-0.5 font-display text-[12px] font-semibold text-[#005123]"
                            >
                                <span>See all</span>
                                <ChevronRight className="h-3.5 w-3.5" />
                            </Link>
                        </div>
                        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2.5">
                            {categories.slice(0, 8).map((cat) => (
                                <Link
                                    key={cat.id}
                                    href={`/category/${cat.id}`}
                                    className="group flex flex-col items-center text-center active:scale-[0.96] transition-transform duration-150"
                                >
                                    <div className="aspect-square w-full overflow-hidden rounded-2xl bg-[#DFF3EC] p-1.5 flex items-center justify-center">
                                        <img
                                            src={getCategoryPhoto(cat)}
                                            alt={cat.name}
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
                </ScrollReveal>

                {/* 3-Column Product Shelf */}
                <ScrollReveal delayMs={60}>
                    <section>
                        <div className="mb-3">
                            <h2 className="font-display text-[17px] font-bold text-[#181D18]">
                                Fresh harvest &amp; daily staples
                            </h2>
                            <p className="text-[11px] text-[#3F493F]">
                                Handpicked from Nashik farms every morning
                            </p>
                        </div>
                        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-x-2.5 gap-y-4">
                            {filteredProducts.map((p) => (
                                <ProductCard
                                    key={p.id}
                                    product={p}
                                    distanceLabel={distanceText || activeStore?.name || "Nearby store"}
                                />
                            ))}
                        </div>
                    </section>
                </ScrollReveal>
            </div>

            {/* Delivery Location Picker Sheet */}
            {locSheetOpen && (
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-label="Select delivery location"
                    className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 p-0 sm:p-4"
                    onClick={() => setLocSheetOpen(false)}
                >
                    <div
                        className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-[#F6FBF2] p-5 shadow-2xl border border-white/60"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-center justify-between mb-3">
                            <h3 className="font-display text-[17px] font-bold text-[#181D18]">
                                Delivery Location
                            </h3>
                            <button
                                type="button"
                                onClick={() => setLocSheetOpen(false)}
                                aria-label="Close"
                                className="flex h-8 w-8 items-center justify-center rounded-full bg-white border border-[#D5DCD2] text-[#3F493F]"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>

                        <button
                            type="button"
                            onClick={handleDetectGps}
                            disabled={detectingGps}
                            className="w-full flex items-center gap-3 rounded-2xl border border-[#005123]/20 bg-[#D6FAD7]/55 px-4 py-3 text-left transition-colors hover:bg-[#D6FAD7]"
                        >
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#005123] text-white">
                                <Navigation className="h-4 w-4" />
                            </div>
                            <div className="min-w-0 flex-1">
                                <p className="font-display text-[13px] font-bold text-[#005123]">
                                    {detectingGps ? "Detecting exact GPS location..." : "Use current GPS location"}
                                </p>
                                <p className="text-[11px] text-[#3F493F]">
                                    Auto-calculates exact distance to nearest store
                                </p>
                            </div>
                        </button>

                        {gpsError && (
                            <p className="mt-2 text-[11px] font-medium text-red-600">{gpsError}</p>
                        )}

                        {/* Search Nashik Area / Landmark */}
                        <div className="mt-3">
                            <div className="flex items-center gap-2 rounded-2xl border border-[#D5DCD2] bg-white px-3.5 py-2.5">
                                <Search className="h-4 w-4 text-[#3F493F] shrink-0" />
                                <input
                                    type="search"
                                    value={locQuery}
                                    onChange={(e) => setLocQuery(e.target.value)}
                                    placeholder="Search area in Nashik (e.g. Canada Corner)..."
                                    className="w-full border-0 bg-transparent p-0 text-[16px] text-[#181D18] placeholder:text-[#6F7A6F] outline-none"
                                />
                            </div>
                            {searchingLoc && (
                                <p className="mt-1.5 text-[11px] text-[#3F493F]">Searching areas...</p>
                            )}
                            {locResults.length > 0 && (
                                <ul className="mt-2 max-h-44 overflow-y-auto rounded-2xl border border-[#E5EAE1] bg-white divide-y divide-[#E5EAE1]">
                                    {locResults.map((feat) => (
                                        <li key={feat.id}>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    const [lng, lat] = feat.center || [];
                                                    setSelectedAddress({
                                                        type: "HOME",
                                                        fullAddress: feat.place_name || feat.main_title,
                                                        latitude: lat,
                                                        longitude: lng,
                                                    });
                                                    setLocQuery("");
                                                    setLocResults([]);
                                                    setLocSheetOpen(false);
                                                }}
                                                className="w-full px-3.5 py-2.5 text-left hover:bg-[#F6FBF2] transition-colors"
                                            >
                                                <p className="font-display text-[12px] font-bold text-[#181D18] truncate">
                                                    {feat.main_title}
                                                </p>
                                                {feat.secondary_text && (
                                                    <p className="text-[11px] text-[#3F493F] truncate">
                                                        {feat.secondary_text}
                                                    </p>
                                                )}
                                            </button>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </div>

                        {activeStore && (
                            <div className="mt-3 rounded-2xl border border-[#E5EAE1] bg-white px-4 py-3 flex items-start gap-2.5">
                                <MapPin className="h-4 w-4 text-[#005123] shrink-0 mt-0.5" />
                                <div className="min-w-0">
                                    <p className="font-display text-[12px] font-bold text-[#181D18]">
                                        Nearest store: {activeStore.name}{distanceText ? ` (${distanceText})` : ""}
                                    </p>
                                    {activeStore.address && (
                                        <p className="text-[11px] text-[#3F493F] mt-0.5">
                                            {activeStore.address}
                                        </p>
                                    )}
                                </div>
                            </div>
                        )}

                        <Link
                            href={user ? "/login?step=setup" : "/login"}
                            onClick={() => setLocSheetOpen(false)}
                            className="mt-3 flex w-full items-center justify-center rounded-full bg-[#005123] px-4 py-2.5 font-display text-[13px] font-semibold text-white"
                        >
                            {user ? "Manage saved addresses" : "Log in to use saved addresses"}
                        </Link>
                    </div>
                </div>
            )}
        </div>
    );
}
