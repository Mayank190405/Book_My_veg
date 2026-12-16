"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
    Store,
    Truck,
    Package,
    ExternalLink,
    Save,
    Loader2,
    Eye,
    EyeOff,
    Search,
    ShieldAlert,
    LayoutGrid,
} from "lucide-react";
import {
    DeliveryChargeConfig,
    fetchAdminProducts,
    fetchDeliveryCharges,
    toggleProductVisibility,
    updateDeliveryCharge,
} from "@/lib/clientApi";
import { useUserStore } from "@/store/useUserStore";
import { toast } from "sonner";

type PortalTab = "delivery" | "catalog" | "routes";

const STOREFRONT_ROUTES = [
    { path: "/", title: "Home Storefront", desc: "Dynamic store distance, themes & produce grid" },
    { path: "/categories", title: "All Categories", desc: "Aisles overview & per-category product shelves" },
    { path: "/reorder", title: "Reorder Again", desc: "Usual basket & frequently bought items" },
    { path: "/search", title: "Search", desc: "Recent searches, popular tags & live results" },
    { path: "/cart", title: "Shopping Cart", desc: "Itemized bill summary, coupons & add-ons" },
    { path: "/checkout", title: "Checkout", desc: "Delivery mode, UPI-only Easebuzz & COD" },
    { path: "/dues", title: "Settle Pending Dues", desc: "Outstanding produce bills via UPI" },
    { path: "/orders", title: "My Orders", desc: "Live order tracking, cancel & rating" },
    { path: "/saved", title: "Saved Items", desc: "Customer favourites & quick move to cart" },
    { path: "/account", title: "Account", desc: "Profile, tier badge & saved address" },
];

export default function StorefrontAdminPortal() {
    const user = useUserStore((s) => s.user);
    const hasHydrated = useUserStore((s) => s._hasHydrated);

    const [activeTab, setActiveTab] = useState<PortalTab>("delivery");
    const [stores, setStores] = useState<DeliveryChargeConfig[]>([]);
    const [loadingStores, setLoadingStores] = useState(true);
    const [savingId, setSavingId] = useState<string | null>(null);

    const [products, setProducts] = useState<any[]>([]);
    const [loadingProducts, setLoadingProducts] = useState(false);
    const [productSearch, setProductSearch] = useState("");
    const [visibilityFilter, setVisibilityFilter] = useState<"all" | "visible" | "hidden">("all");
    const [togglingId, setTogglingId] = useState<string | null>(null);
    const [adminWarning, setAdminWarning] = useState(false);

    useEffect(() => {
        fetchDeliveryCharges()
            .then((data) => setStores(Array.isArray(data) ? data : []))
            .catch(() => {
                // Fallback to /locations if /delivery-charges not yet deployed on remote server
                fetch("/api/v1/locations")
                    .then((r) => r.json())
                    .then((d) => setStores(Array.isArray(d) ? d : []))
                    .catch(() => setStores([]));
            })
            .finally(() => setLoadingStores(false));
    }, []);

    useEffect(() => {
        if (activeTab !== "catalog" || products.length > 0) return;
        setLoadingProducts(true);
        fetchAdminProducts()
            .then((res) => {
                const list = Array.isArray(res) ? res : res?.data || [];
                setProducts(list);
                setAdminWarning(false);
            })
            .catch(() => {
                setAdminWarning(true);
                fetch("/api/v1/products?limit=200")
                    .then((r) => r.json())
                    .then((d) => setProducts(Array.isArray(d) ? d : d?.data || []))
                    .catch(() => setProducts([]));
            })
            .finally(() => setLoadingProducts(false));
    }, [activeTab, products.length]);

    const updateLocalStore = (id: string, patch: Partial<DeliveryChargeConfig>) => {
        setStores((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));
    };

    const handleSaveStore = async (store: DeliveryChargeConfig) => {
        setSavingId(store.id);
        try {
            const updated = await updateDeliveryCharge(store.id, {
                deliveryFee: Number(store.deliveryFee || 0),
                freeDeliveryAbove: Number(store.freeDeliveryAbove || 0),
                minOrderValue: Number(store.minOrderValue || 0),
                deliveryRadius: Number(store.deliveryRadius || 0),
                isDeliveryEnabled: store.isDeliveryEnabled !== false,
                isPickupEnabled: store.isPickupEnabled !== false,
            });
            updateLocalStore(store.id, updated);
            toast.success(`Saved ${store.name} delivery settings`);
        } catch (err: unknown) {
            toast.error(
                err instanceof Error
                    ? err.message
                    : "Admin sign-in required to update store settings"
            );
        } finally {
            setSavingId(null);
        }
    };

    const handleToggleProduct = async (productId: string) => {
        setTogglingId(productId);
        try {
            await toggleProductVisibility(productId);
            setProducts((prev) =>
                prev.map((p) => (p.id === productId ? { ...p, isActive: !p.isActive } : p))
            );
            toast.success("Product visibility updated");
        } catch (err: unknown) {
            toast.error(
                err instanceof Error
                    ? err.message
                    : "Admin sign-in required to toggle product visibility"
            );
        } finally {
            setTogglingId(null);
        }
    };

    const filteredProducts = useMemo(() => {
        const q = productSearch.trim().toLowerCase();
        return products.filter((p) => {
            const visible = p.isActive !== false;
            if (visibilityFilter === "visible" && !visible) return false;
            if (visibilityFilter === "hidden" && visible) return false;
            if (q && !String(p.name || "").toLowerCase().includes(q)) return false;
            return true;
        });
    }, [products, productSearch, visibilityFilter]);

    return (
        <div className="min-h-screen bg-[#F6FBF2] text-[#181D18]">
            {/* Top Portal Bar */}
            <header className="sticky top-0 z-30 border-b border-[#E5EAE1] bg-white/95 backdrop-blur-md">
                <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
                    <div className="flex items-center gap-3">
                        <img
                            src="/logo.png"
                            alt="Book My Veg"
                            className="h-9 w-9 rounded-xl border border-[#E5EAE1] bg-white p-1 object-contain"
                        />
                        <div>
                            <h1 className="font-display text-[18px] font-extrabold text-[#181D18] leading-tight">
                                Storefront Management Portal
                            </h1>
                            <p className="text-[11px] text-[#3F493F]">
                                Delivery charges, store hubs, catalog visibility &amp; storefront routes
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-2.5">
                        {hasHydrated && user ? (
                            <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-[#D6FAD7] px-3 py-1 font-display text-[11px] font-bold text-[#005123]">
                                {user.name || user.phone} ({user.role || "USER"})
                            </span>
                        ) : (
                            <Link
                                href="/login"
                                className="rounded-full border border-[#005123] px-3.5 py-1.5 font-display text-[12px] font-bold text-[#005123]"
                            >
                                Admin Sign In
                            </Link>
                        )}
                        <Link
                            href="/"
                            target="_blank"
                            className="inline-flex items-center gap-1.5 rounded-full bg-[#005123] px-4 py-1.5 font-display text-[12px] font-bold text-white"
                        >
                            <span>Live Storefront</span>
                            <ExternalLink className="h-3.5 w-3.5" />
                        </Link>
                    </div>
                </div>

                {/* Portal Tabs */}
                <div className="mx-auto flex max-w-6xl gap-2 px-4 pb-3 sm:px-6">
                    {(
                        [
                            { key: "delivery", label: "Store Hubs & Delivery Charges", Icon: Truck },
                            { key: "catalog", label: "Catalog Visibility", Icon: Package },
                            { key: "routes", label: "Storefront Pages", Icon: LayoutGrid },
                        ] as const
                    ).map(({ key, label, Icon }) => (
                        <button
                            key={key}
                            type="button"
                            onClick={() => setActiveTab(key)}
                            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 font-display text-[12px] font-bold transition-colors ${
                                activeTab === key
                                    ? "bg-[#005123] text-white"
                                    : "border border-[#D5DCD2] bg-white text-[#181D18] hover:bg-[#F6FBF2]"
                            }`}
                        >
                            <Icon className="h-3.5 w-3.5" />
                            <span>{label}</span>
                        </button>
                    ))}
                </div>
            </header>

            <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 space-y-6">
                {/* Tab 1: Delivery Charges & Store Hubs */}
                {activeTab === "delivery" && (
                    <section className="space-y-4">
                        <div className="flex items-center justify-between">
                            <div>
                                <h2 className="font-display text-[20px] font-extrabold text-[#181D18]">
                                    Delivery Charge Rules by Store Hub
                                </h2>
                                <p className="text-[12px] text-[#3F493F]">
                                    Configure delivery fees, free-delivery thresholds, minimum order value, and service radius.
                                </p>
                            </div>
                            <span className="rounded-full bg-[#D6FAD7] px-3 py-1 font-display text-[12px] font-bold text-[#005123]">
                                {stores.length} hubs
                            </span>
                        </div>

                        {loadingStores ? (
                            <div className="flex justify-center py-12">
                                <Loader2 className="h-7 w-7 animate-spin text-[#005123]" />
                            </div>
                        ) : (
                            <div className="grid gap-4 md:grid-cols-2">
                                {stores.map((store) => (
                                    <div
                                        key={store.id}
                                        className="rounded-3xl border border-[#E5EAE1] bg-white p-5 shadow-2xs space-y-4"
                                    >
                                        <div className="flex items-start justify-between gap-3">
                                            <div className="flex items-center gap-2.5 min-w-0">
                                                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#D6FAD7] text-[#005123]">
                                                    <Store className="h-5 w-5" />
                                                </div>
                                                <div className="min-w-0">
                                                    <h3 className="font-display text-[15px] font-extrabold text-[#181D18] truncate">
                                                        {store.name}
                                                    </h3>
                                                    <p className="text-[11px] text-[#6F7A6F] truncate">
                                                        /{store.slug}
                                                    </p>
                                                </div>
                                            </div>

                                            <span
                                                className={`shrink-0 rounded-full px-2.5 py-0.5 font-display text-[11px] font-bold ${
                                                    store.isWebsiteEnabled !== false
                                                        ? "bg-[#D6FAD7] text-[#005123]"
                                                        : "bg-slate-100 text-slate-600"
                                                }`}
                                            >
                                                {store.isWebsiteEnabled !== false ? "Website Live" : "Website Off"}
                                            </span>
                                        </div>

                                        <div className="grid grid-cols-2 gap-3">
                                            <label className="block space-y-1">
                                                <span className="text-[11px] font-bold uppercase text-[#3F493F]">
                                                    Delivery Fee (₹)
                                                </span>
                                                <input
                                                    type="number"
                                                    min={0}
                                                    value={store.deliveryFee ?? 0}
                                                    onChange={(e) =>
                                                        updateLocalStore(store.id, {
                                                            deliveryFee: e.target.value,
                                                        })
                                                    }
                                                    className="w-full rounded-xl border border-[#D5DCD2] bg-[#F6FBF2] px-3 py-2 text-[14px] font-bold text-[#181D18] outline-none focus:border-[#005123]"
                                                />
                                            </label>

                                            <label className="block space-y-1">
                                                <span className="text-[11px] font-bold uppercase text-[#3F493F]">
                                                    Free Delivery Above (₹)
                                                </span>
                                                <input
                                                    type="number"
                                                    min={0}
                                                    value={store.freeDeliveryAbove ?? 0}
                                                    onChange={(e) =>
                                                        updateLocalStore(store.id, {
                                                            freeDeliveryAbove: e.target.value,
                                                        })
                                                    }
                                                    className="w-full rounded-xl border border-[#D5DCD2] bg-[#F6FBF2] px-3 py-2 text-[14px] font-bold text-[#181D18] outline-none focus:border-[#005123]"
                                                />
                                            </label>

                                            <label className="block space-y-1">
                                                <span className="text-[11px] font-bold uppercase text-[#3F493F]">
                                                    Min Order Value (₹)
                                                </span>
                                                <input
                                                    type="number"
                                                    min={0}
                                                    value={store.minOrderValue ?? 0}
                                                    onChange={(e) =>
                                                        updateLocalStore(store.id, {
                                                            minOrderValue: e.target.value,
                                                        })
                                                    }
                                                    className="w-full rounded-xl border border-[#D5DCD2] bg-[#F6FBF2] px-3 py-2 text-[14px] font-bold text-[#181D18] outline-none focus:border-[#005123]"
                                                />
                                            </label>

                                            <label className="block space-y-1">
                                                <span className="text-[11px] font-bold uppercase text-[#3F493F]">
                                                    Delivery Radius (km)
                                                </span>
                                                <input
                                                    type="number"
                                                    min={0}
                                                    value={store.deliveryRadius ?? 0}
                                                    onChange={(e) =>
                                                        updateLocalStore(store.id, {
                                                            deliveryRadius: Number(e.target.value),
                                                        })
                                                    }
                                                    className="w-full rounded-xl border border-[#D5DCD2] bg-[#F6FBF2] px-3 py-2 text-[14px] font-bold text-[#181D18] outline-none focus:border-[#005123]"
                                                />
                                            </label>
                                        </div>

                                        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E5EAE1]">
                                            <div className="flex items-center gap-4">
                                                <label className="inline-flex items-center gap-2 text-[12px] font-semibold text-[#181D18] cursor-pointer">
                                                    <input
                                                        type="checkbox"
                                                        checked={store.isDeliveryEnabled !== false}
                                                        onChange={(e) =>
                                                            updateLocalStore(store.id, {
                                                                isDeliveryEnabled: e.target.checked,
                                                            })
                                                        }
                                                        className="h-4 w-4 accent-[#005123]"
                                                    />
                                                    <span>Delivery</span>
                                                </label>
                                                <label className="inline-flex items-center gap-2 text-[12px] font-semibold text-[#181D18] cursor-pointer">
                                                    <input
                                                        type="checkbox"
                                                        checked={store.isPickupEnabled !== false}
                                                        onChange={(e) =>
                                                            updateLocalStore(store.id, {
                                                                isPickupEnabled: e.target.checked,
                                                            })
                                                        }
                                                        className="h-4 w-4 accent-[#005123]"
                                                    />
                                                    <span>Pickup</span>
                                                </label>
                                            </div>

                                            <button
                                                type="button"
                                                disabled={savingId === store.id}
                                                onClick={() => handleSaveStore(store)}
                                                className="inline-flex items-center gap-1.5 rounded-full bg-[#005123] px-4 py-2 font-display text-[12px] font-bold text-white disabled:opacity-60 active:scale-95 transition-transform"
                                            >
                                                {savingId === store.id ? (
                                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                                ) : (
                                                    <Save className="h-3.5 w-3.5" />
                                                )}
                                                <span>Save Settings</span>
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </section>
                )}

                {/* Tab 2: Catalog Visibility */}
                {activeTab === "catalog" && (
                    <section className="space-y-4">
                        {adminWarning && (
                            <div className="flex items-center gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-[12px] text-amber-900">
                                <ShieldAlert className="h-4 w-4 shrink-0" />
                                <span>
                                    Viewing public catalog in read-only mode. Sign in as an Admin or Store Admin to hide/unhide products.
                                </span>
                            </div>
                        )}

                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <div className="flex flex-1 min-w-[240px] items-center gap-2 rounded-full border border-[#D5DCD2] bg-white px-4 py-2">
                                <Search className="h-4 w-4 text-[#3F493F]" />
                                <input
                                    type="search"
                                    value={productSearch}
                                    onChange={(e) => setProductSearch(e.target.value)}
                                    placeholder="Search storefront products..."
                                    className="w-full border-0 bg-transparent p-0 text-[14px] text-[#181D18] outline-none"
                                />
                            </div>

                            <div className="flex items-center gap-2">
                                {(["all", "visible", "hidden"] as const).map((f) => (
                                    <button
                                        key={f}
                                        type="button"
                                        onClick={() => setVisibilityFilter(f)}
                                        className={`rounded-full px-3.5 py-1.5 font-display text-[12px] font-bold capitalize ${
                                            visibilityFilter === f
                                                ? "bg-[#005123] text-white"
                                                : "border border-[#D5DCD2] bg-white text-[#181D18]"
                                        }`}
                                    >
                                        {f}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {loadingProducts ? (
                            <div className="flex justify-center py-12">
                                <Loader2 className="h-7 w-7 animate-spin text-[#005123]" />
                            </div>
                        ) : (
                            <div className="overflow-hidden rounded-2xl border border-[#E5EAE1] bg-white divide-y divide-[#E5EAE1]">
                                {filteredProducts.slice(0, 80).map((p) => {
                                    const visible = p.isActive !== false;
                                    return (
                                        <div
                                            key={p.id}
                                            className="flex items-center justify-between gap-3 px-4 py-3"
                                        >
                                            <div className="flex items-center gap-3 min-w-0">
                                                <div className="h-11 w-11 shrink-0 overflow-hidden rounded-xl bg-[#E7F3EA]">
                                                    {p.images?.[0] && (
                                                        <img
                                                            src={p.images[0]}
                                                            alt={p.name}
                                                            className="h-full w-full object-cover"
                                                        />
                                                    )}
                                                </div>
                                                <div className="min-w-0">
                                                    <p className="font-display text-[13px] font-bold text-[#181D18] truncate">
                                                        {p.name}
                                                    </p>
                                                    <p className="text-[11px] text-[#3F493F]">
                                                        {p.category?.name || "Uncategorized"} ·{" "}
                                                        {p.variants?.length || 0} variants
                                                    </p>
                                                </div>
                                            </div>

                                            <button
                                                type="button"
                                                disabled={togglingId === p.id}
                                                onClick={() => handleToggleProduct(p.id)}
                                                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 font-display text-[11px] font-bold transition-colors ${
                                                    visible
                                                        ? "bg-[#D6FAD7] text-[#005123]"
                                                        : "bg-slate-100 text-slate-600"
                                                }`}
                                            >
                                                {visible ? (
                                                    <>
                                                        <Eye className="h-3.5 w-3.5" />
                                                        <span>Visible</span>
                                                    </>
                                                ) : (
                                                    <>
                                                        <EyeOff className="h-3.5 w-3.5" />
                                                        <span>Hidden</span>
                                                    </>
                                                )}
                                            </button>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </section>
                )}

                {/* Tab 3: Storefront Routes */}
                {activeTab === "routes" && (
                    <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        {STOREFRONT_ROUTES.map((route) => (
                            <Link
                                key={route.path}
                                href={route.path}
                                target="_blank"
                                className="flex items-start justify-between gap-3 rounded-2xl border border-[#E5EAE1] bg-white p-4 shadow-2xs hover:border-[#005123] transition-colors"
                            >
                                <div>
                                    <p className="font-display text-[14px] font-bold text-[#181D18]">
                                        {route.title}
                                    </p>
                                    <p className="mt-0.5 text-[11px] text-[#3F493F]">{route.desc}</p>
                                    <span className="mt-2 inline-block font-mono text-[11px] font-semibold text-[#005123]">
                                        {route.path}
                                    </span>
                                </div>
                                <ExternalLink className="h-4 w-4 text-[#005123] shrink-0" />
                            </Link>
                        ))}
                    </section>
                )}
            </main>
        </div>
    );
}
