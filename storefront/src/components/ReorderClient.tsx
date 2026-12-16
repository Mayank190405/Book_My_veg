"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
    Search,
    Mic,
    ChevronDown,
    ChevronRight,
    Store,
    Wallet,
    RotateCcw,
    ShoppingCart,
    Leaf,
    Loader2,
} from "lucide-react";
import {
    StoreCategory,
    StoreLocation,
    StoreProduct,
    resolveProductPrice,
} from "@/lib/api";
import { CustomerOrder, fetchOrders } from "@/lib/clientApi";
import { useCartStore } from "@/store/useCartStore";
import { useUserStore } from "@/store/useUserStore";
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

export default function ReorderClient({
    catalogProducts,
    categories = [],
    locations = [],
}: {
    catalogProducts: StoreProduct[];
    categories?: StoreCategory[];
    locations?: StoreLocation[];
}) {
    const router = useRouter();
    const user = useUserStore((s) => s.user);
    const hasHydrated = useUserStore((s) => s._hasHydrated);
    const selectedAddress = useUserStore((s) => s.selectedAddress);
    const addItem = useCartStore((s) => s.addItem);
    const [mounted, setMounted] = useState(false);

    const [orders, setOrders] = useState<CustomerOrder[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState("");
    const [selectedCatId, setSelectedCatId] = useState<string>("all");

    useEffect(() => {
        setMounted(true);
    }, []);

    useEffect(() => {
        if (!hasHydrated) return;
        if (!user) {
            setLoading(false);
            return;
        }
        fetchOrders()
            .then((res) => {
                const list = Array.isArray(res) ? res : res?.data || res?.orders || [];
                setOrders(list);
            })
            .catch(() => setOrders([]))
            .finally(() => setLoading(false));
    }, [hasHydrated, user]);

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

    // Aggregate frequency of bought products sorted by most frequently bought
    const boughtEntries = useMemo(() => {
        const catalogMap = new Map(catalogProducts.map((p) => [p.id, p]));
        const freqMap = new Map<string, { product: StoreProduct; count: number }>();

        for (const order of orders) {
            for (const item of order.items || []) {
                const existing = freqMap.get(item.productId);
                if (existing) {
                    existing.count += 1;
                    continue;
                }
                const live = catalogMap.get(item.productId);
                const prod: StoreProduct | null = live
                    ? live
                    : item.product
                    ? {
                          id: item.productId,
                          name: item.product.name,
                          images: item.product.images,
                          basePrice: item.price,
                          variants: item.variant
                              ? [{ id: item.variant.id, name: item.variant.name, price: item.price }]
                              : undefined,
                      }
                    : null;
                if (prod) {
                    freqMap.set(item.productId, { product: prod, count: 1 });
                }
            }
        }

        return Array.from(freqMap.values()).sort((a, b) => b.count - a.count);
    }, [orders, catalogProducts]);

    const usualBasket = useMemo(() => boughtEntries.slice(0, 4), [boughtEntries]);
    const usualTotal = useMemo(
        () =>
            usualBasket.reduce(
                (sum, entry) => sum + resolveProductPrice(entry.product, 0),
                0
            ),
        [usualBasket]
    );

    const filteredBought = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return boughtEntries.filter(({ product }) => {
            if (
                selectedCatId !== "all" &&
                product.categoryId !== selectedCatId &&
                product.category?.id !== selectedCatId
            ) {
                return false;
            }
            if (q && !product.name.toLowerCase().includes(q)) {
                return false;
            }
            return true;
        });
    }, [boughtEntries, selectedCatId, searchQuery]);

    const handleAddUsualBasket = () => {
        if (usualBasket.length === 0) return;
        for (const { product } of usualBasket) {
            const firstVariant = product.variants?.[0];
            addItem({
                productId: product.id,
                variantId: firstVariant?.id,
                name: product.name,
                variantName: firstVariant?.name || product.weightUnit || "1 pack",
                price: resolveProductPrice(product, 0),
                image: product.images?.[0],
                quantity: 1,
            });
        }
        toast.success(`Added ${usualBasket.length} essentials to cart`);
    };

    const handleReorderOrder = (order: CustomerOrder) => {
        const items = order.items || [];
        if (items.length === 0) return;
        for (const it of items) {
            addItem({
                productId: it.productId,
                variantId: it.variantId || it.variant?.id,
                name: it.product?.name || "Fresh Produce",
                variantName: it.variant?.name || "1 pack",
                price: Number(it.price || 0),
                image: it.product?.images?.[0],
                quantity: Number(it.quantity || 1),
            });
        }
        toast.success(`Added ${items.length} items to cart`);
        router.push("/cart");
    };

    const userInitial = (mounted && hasHydrated && user?.name?.[0] ? user.name[0] : "M").toUpperCase();
    const storeName = activeStore?.name || "Book My Veg Store";
    const isStoreOpen = activeStore ? activeStore.isOpen !== false : true;
    const addressTag = mounted && hasHydrated && selectedAddress?.type ? selectedAddress.type : "HOME";
    const addressLabel =
        mounted && hasHydrated && selectedAddress?.fullAddress
            ? selectedAddress.fullAddress
            : activeStore?.address || "Set your delivery location";
    const storeLabel = distanceText || storeName;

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

            {/* Sticky Search Bar */}
            <header
                style={{
                    background: "linear-gradient(180deg, #E7FAE8 0%, #F6FBF2 100%)",
                }}
                className="sticky top-0 z-30 border-b border-[#E5EAE1] px-4 pt-2.5 pb-3"
            >
                <div className="flex items-center gap-2.5 rounded-full border border-[#D2D8CF] bg-white px-3.5 py-2.5 shadow-2xs">
                    <Search className="h-4 w-4 text-[#3F493F] shrink-0" />
                    <input
                        type="search"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search items you bought before..."
                        className="w-full border-0 bg-transparent p-0 text-[16px] text-[#181D18] placeholder:text-[#4F5A4F] outline-none"
                    />
                    <span className="h-4 w-px bg-[#E0E5DC] shrink-0" aria-hidden="true" />
                    <Mic className="h-4 w-4 text-[#005123] shrink-0" />
                </div>
            </header>

            <div className="px-4 pt-4 pb-8 space-y-5 bmv-page-enter">
                {/* Order Again Title */}
                <div>
                    <h1 className="font-display text-[22px] leading-[26px] font-extrabold tracking-tight text-[#181D18]">
                        Order Again
                    </h1>
                    <div className="mt-0.5 flex items-center justify-between gap-2">
                        <p className="text-[12px] text-[#3F493F]">
                            One-tap restock from your past fresh harvests
                        </p>
                        <Link
                            href="/orders"
                            className="inline-flex shrink-0 items-center gap-0.5 font-display text-[12px] font-bold text-[#005123]"
                        >
                            <span>All orders</span>
                            <ChevronRight className="h-3.5 w-3.5" />
                        </Link>
                    </div>
                </div>

                {mounted && hasHydrated && !user ? (
                    <div className="rounded-3xl border border-[#E5EAE1] bg-white p-6 text-center space-y-3">
                        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#D6FAD7] text-[#005123]">
                            <RotateCcw className="h-5 w-5" />
                        </div>
                        <h2 className="font-display text-[16px] font-bold text-[#181D18]">
                            Sign in to see your usual basket
                        </h2>
                        <p className="text-[12px] text-[#3F493F]">
                            Your frequently bought produce &amp; recent orders appear here for 1-tap restock.
                        </p>
                        <Link
                            href="/login"
                            className="inline-flex items-center rounded-full bg-[#005123] px-5 py-2.5 font-display text-[12px] font-bold text-white"
                        >
                            Sign in with WhatsApp
                        </Link>
                    </div>
                ) : loading ? (
                    <div className="flex justify-center py-8">
                        <Loader2 className="h-6 w-6 animate-spin text-[#005123]" />
                    </div>
                ) : (
                    <>
                        {/* Your Usual Basket Card */}
                        {usualBasket.length > 0 && (
                            <section className="rounded-3xl border border-[#E5EAE1] bg-white p-4 shadow-2xs space-y-3">
                                <div className="flex items-center justify-between gap-2">
                                    <span className="inline-flex items-center gap-1 rounded-full bg-[#D6FAD7] px-2.5 py-0.5 font-display text-[11px] font-bold text-[#005123]">
                                        <RotateCcw className="h-3 w-3" /> Your Usual Basket
                                    </span>
                                    <span className="font-display text-[18px] font-extrabold text-[#181D18] tabular-nums">
                                        ₹{usualTotal.toFixed(0)}
                                    </span>
                                </div>

                                <div>
                                    <h2 className="font-display text-[16px] font-extrabold text-[#181D18]">
                                        Morning Essentials ({usualBasket.length}{" "}
                                        {usualBasket.length === 1 ? "item" : "items"})
                                    </h2>
                                    <p className="mt-0.5 text-[11px] text-[#3F493F] truncate">
                                        {usualBasket.map((e) => e.product.name).join(", ")}
                                    </p>
                                </div>

                                <div className="flex items-center justify-between gap-2 pt-1">
                                    <div className="flex items-center gap-1.5 overflow-hidden">
                                        {usualBasket.map(({ product }) => (
                                            <div
                                                key={product.id}
                                                className="h-11 w-11 shrink-0 overflow-hidden rounded-xl bg-[#E7F3EA] flex items-center justify-center"
                                            >
                                                {product.images?.[0] ? (
                                                    <img
                                                        src={product.images[0]}
                                                        alt={product.name}
                                                        className="h-full w-full object-cover"
                                                    />
                                                ) : (
                                                    <Leaf className="h-4 w-4 text-[#005123]/40" />
                                                )}
                                            </div>
                                        ))}
                                    </div>

                                    <button
                                        type="button"
                                        onClick={handleAddUsualBasket}
                                        className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#005123] px-4 py-2 font-display text-[12px] font-bold text-white shadow-sm active:scale-95 transition-transform"
                                    >
                                        <ShoppingCart className="h-3.5 w-3.5" />
                                        <span>Add all {usualBasket.length}</span>
                                    </button>
                                </div>
                            </section>
                        )}

                        {/* Category Filter Pills */}
                        {boughtEntries.length > 0 && (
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
                                    All Bought
                                </button>
                                {categories.map((cat) => (
                                    <button
                                        key={cat.id}
                                        type="button"
                                        onClick={() => setSelectedCatId(cat.id)}
                                        className={`shrink-0 rounded-full px-4 py-1.5 font-display text-[12px] font-semibold transition-colors ${
                                            selectedCatId === cat.id
                                                ? "bg-[#005123] text-white"
                                                : "border border-[#D5DCD2] bg-white text-[#181D18]"
                                        }`}
                                    >
                                        {cat.name}
                                    </button>
                                ))}
                            </div>
                        )}

                        {/* Frequently Bought Grid */}
                        {filteredBought.length > 0 && (
                            <section>
                                <div className="mb-3 flex items-center justify-between">
                                    <h2 className="font-display text-[17px] font-bold text-[#181D18]">
                                        Frequently Bought
                                    </h2>
                                    <span className="text-[11px] font-semibold text-[#005123]">
                                        {filteredBought.length} items
                                    </span>
                                </div>
                                <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-x-2.5 gap-y-4">
                                    {filteredBought.map(({ product, count }) => (
                                        <ProductCard
                                            key={product.id}
                                            product={product}
                                            distanceLabel={storeLabel}
                                            badge={`${count}× bought`}
                                        />
                                    ))}
                                </div>
                            </section>
                        )}

                        {/* Recent Orders */}
                        {orders.length > 0 && (
                            <section className="space-y-3">
                                <h2 className="font-display text-[17px] font-bold text-[#181D18]">
                                    Recent Orders
                                </h2>
                                <div className="space-y-2.5">
                                    {orders.slice(0, 4).map((order) => {
                                        const ref =
                                            order.orderNumber ||
                                            `#${order.id.slice(0, 6).toUpperCase()}`;
                                        const dateStr = new Date(order.createdAt).toLocaleDateString(
                                            "en-IN",
                                            { day: "2-digit", month: "short" }
                                        );
                                        const itemList = order.items || [];
                                        const summary = itemList
                                            .slice(0, 3)
                                            .map((i) => i.product?.name || "Produce")
                                            .join(", ");
                                        const extra =
                                            itemList.length > 3
                                                ? ` +${itemList.length - 3} more`
                                                : "";

                                        return (
                                            <div
                                                key={order.id}
                                                className="flex items-center justify-between gap-3 rounded-2xl border border-[#E5EAE1] bg-white p-3.5 shadow-2xs"
                                            >
                                                <Link
                                                    href={`/orders/${order.id}`}
                                                    className="min-w-0 flex-1"
                                                >
                                                    <div className="flex items-center gap-2">
                                                        <span className="font-display text-[11px] font-semibold text-[#6F7A6F]">
                                                            {ref}
                                                        </span>
                                                        <span className="rounded-full bg-[#D6FAD7] px-2 py-0.5 font-display text-[10px] font-bold text-[#005123]">
                                                            {order.status}
                                                        </span>
                                                    </div>
                                                    <p className="mt-1 font-display text-[13px] font-bold text-[#181D18] truncate">
                                                        {summary || "Fresh produce order"}
                                                        {extra}
                                                    </p>
                                                    <p className="mt-0.5 text-[11px] text-[#3F493F]">
                                                        {dateStr} · {itemList.length}{" "}
                                                        {itemList.length === 1 ? "item" : "items"} · ₹
                                                        {Number(order.totalAmount || 0).toFixed(0)}
                                                    </p>
                                                </Link>

                                                <button
                                                    type="button"
                                                    onClick={() => handleReorderOrder(order)}
                                                    className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#005123] px-3.5 py-1.5 font-display text-[11px] font-bold text-[#005123] active:scale-95 transition-transform"
                                                >
                                                    <RotateCcw className="h-3 w-3" />
                                                    <span>Reorder</span>
                                                </button>
                                            </div>
                                        );
                                    })}
                                </div>
                            </section>
                        )}
                    </>
                )}

                {/* Popular Fresh Picks fallback when no bought items */}
                {!loading && boughtEntries.length === 0 && catalogProducts.length > 0 && (
                    <section>
                        <h2 className="mb-3 font-display text-[17px] font-bold text-[#181D18]">
                            Popular Fresh Picks
                        </h2>
                        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-x-2.5 gap-y-4">
                            {catalogProducts.slice(0, 12).map((p) => (
                                <ProductCard key={p.id} product={p} distanceLabel={storeLabel} />
                            ))}
                        </div>
                    </section>
                )}
            </div>
        </div>
    );
}
