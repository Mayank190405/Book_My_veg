"use client";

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
    LayoutGrid,
    Globe,
} from "lucide-react";
import api from "@/services/api";
import { toast } from "sonner";

type PortalTab = "delivery" | "catalog" | "routes";

interface DeliveryChargeConfig {
    id: string;
    slug: string;
    name: string;
    deliveryRadius?: number | null;
    isOpen?: boolean;
    isDeliveryEnabled?: boolean;
    isWebsiteEnabled?: boolean;
    isPickupEnabled?: boolean;
    minOrderValue?: number | string | null;
    deliveryFee?: number | string | null;
    freeDeliveryAbove?: number | string | null;
}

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

export default function AdminStorefrontPortalPage() {
    const [activeTab, setActiveTab] = useState<PortalTab>("delivery");
    const [storefrontBaseUrl, setStorefrontBaseUrl] = useState(
        process.env.NEXT_PUBLIC_STOREFRONT_URL || "http://localhost:3001"
    );

    const [stores, setStores] = useState<DeliveryChargeConfig[]>([]);
    const [loadingStores, setLoadingStores] = useState(true);
    const [savingId, setSavingId] = useState<string | null>(null);

    const [products, setProducts] = useState<any[]>([]);
    const [loadingProducts, setLoadingProducts] = useState(false);
    const [productSearch, setProductSearch] = useState("");
    const [visibilityFilter, setVisibilityFilter] = useState<"all" | "visible" | "hidden">("all");
    const [togglingId, setTogglingId] = useState<string | null>(null);

    useEffect(() => {
        api.get("/delivery-charges")
            .then((res) => setStores(Array.isArray(res.data) ? res.data : []))
            .catch(() => {
                api.get("/locations")
                    .then((res) => setStores(Array.isArray(res.data) ? res.data : []))
                    .catch(() => setStores([]));
            })
            .finally(() => setLoadingStores(false));
    }, []);

    useEffect(() => {
        if (activeTab !== "catalog" || products.length > 0) return;
        setLoadingProducts(true);
        api.get("/products/admin?limit=500")
            .then((res) => {
                const list = Array.isArray(res.data) ? res.data : res.data?.data || [];
                setProducts(list);
            })
            .catch(() => setProducts([]))
            .finally(() => setLoadingProducts(false));
    }, [activeTab, products.length]);

    const updateLocalStore = (id: string, patch: Partial<DeliveryChargeConfig>) => {
        setStores((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));
    };

    const handleSaveStore = async (store: DeliveryChargeConfig) => {
        setSavingId(store.id);
        try {
            const res = await api.patch(`/delivery-charges/${store.id}`, {
                deliveryFee: Number(store.deliveryFee || 0),
                freeDeliveryAbove: Number(store.freeDeliveryAbove || 0),
                minOrderValue: Number(store.minOrderValue || 0),
                deliveryRadius: Number(store.deliveryRadius || 0),
                isDeliveryEnabled: store.isDeliveryEnabled !== false,
                isPickupEnabled: store.isPickupEnabled !== false,
            });
            if (res.data) {
                updateLocalStore(store.id, res.data);
            }
            toast.success(`Saved ${store.name} delivery charge settings`);
        } catch (err: any) {
            toast.error(err?.response?.data?.message || "Failed to update delivery charge settings");
        } finally {
            setSavingId(null);
        }
    };

    const handleToggleProduct = async (productId: string) => {
        setTogglingId(productId);
        try {
            await api.patch(`/products/${productId}/toggle`);
            setProducts((prev) =>
                prev.map((p) => (p.id === productId ? { ...p, isActive: !p.isActive } : p))
            );
            toast.success("Product visibility updated");
        } catch (err: any) {
            toast.error(err?.response?.data?.message || "Failed to update visibility");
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

    const normalizedBase = storefrontBaseUrl.replace(/\/+$/, "");

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200">
                        <Globe className="h-5 w-5" />
                    </div>
                    <div>
                        <h1 className="text-xl font-black text-slate-900">Storefront Portal</h1>
                        <p className="text-xs text-slate-500">
                            Manage delivery charges, store hubs, catalog visibility &amp; new storefront routes
                        </p>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <input
                        type="url"
                        value={storefrontBaseUrl}
                        onChange={(e) => setStorefrontBaseUrl(e.target.value)}
                        placeholder="https://shop.bookmyveg.co.in"
                        className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 outline-none focus:border-emerald-600"
                    />
                    <a
                        href={normalizedBase || "/"}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-800 transition-colors"
                    >
                        <span>Open Storefront</span>
                        <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                </div>
            </div>

            {/* Tabs */}
            <div className="flex flex-wrap gap-2">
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
                        className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-colors ${
                            activeTab === key
                                ? "bg-emerald-700 text-white shadow-xs"
                                : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                        }`}
                    >
                        <Icon className="h-4 w-4" />
                        <span>{label}</span>
                    </button>
                ))}
            </div>

            {/* Tab 1: Delivery Charges */}
            {activeTab === "delivery" && (
                <div className="space-y-4">
                    {loadingStores ? (
                        <div className="flex justify-center py-12">
                            <Loader2 className="h-6 w-6 animate-spin text-emerald-700" />
                        </div>
                    ) : (
                        <div className="grid gap-4 md:grid-cols-2">
                            {stores.map((store) => (
                                <div
                                    key={store.id}
                                    className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4"
                                >
                                    <div className="flex items-start justify-between gap-3">
                                        <div className="flex items-center gap-2.5 min-w-0">
                                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                                                <Store className="h-5 w-5" />
                                            </div>
                                            <div className="min-w-0">
                                                <h2 className="text-sm font-bold text-slate-900 truncate">
                                                    {store.name}
                                                </h2>
                                                <p className="text-xs text-slate-500 truncate">
                                                    /{store.slug}
                                                </p>
                                            </div>
                                        </div>
                                        <span
                                            className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                                                store.isWebsiteEnabled !== false
                                                    ? "bg-emerald-50 text-emerald-700"
                                                    : "bg-slate-100 text-slate-600"
                                            }`}
                                        >
                                            {store.isWebsiteEnabled !== false ? "Website Live" : "Website Off"}
                                        </span>
                                    </div>

                                    <div className="grid grid-cols-2 gap-3">
                                        <label className="block space-y-1">
                                            <span className="text-[11px] font-bold uppercase text-slate-500">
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
                                                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-bold text-slate-900 outline-none focus:border-emerald-600"
                                            />
                                        </label>

                                        <label className="block space-y-1">
                                            <span className="text-[11px] font-bold uppercase text-slate-500">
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
                                                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-bold text-slate-900 outline-none focus:border-emerald-600"
                                            />
                                        </label>

                                        <label className="block space-y-1">
                                            <span className="text-[11px] font-bold uppercase text-slate-500">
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
                                                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-bold text-slate-900 outline-none focus:border-emerald-600"
                                            />
                                        </label>

                                        <label className="block space-y-1">
                                            <span className="text-[11px] font-bold uppercase text-slate-500">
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
                                                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-bold text-slate-900 outline-none focus:border-emerald-600"
                                            />
                                        </label>
                                    </div>

                                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
                                        <div className="flex items-center gap-4">
                                            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                                                <input
                                                    type="checkbox"
                                                    checked={store.isDeliveryEnabled !== false}
                                                    onChange={(e) =>
                                                        updateLocalStore(store.id, {
                                                            isDeliveryEnabled: e.target.checked,
                                                        })
                                                    }
                                                    className="h-4 w-4 accent-emerald-700"
                                                />
                                                <span>Delivery</span>
                                            </label>
                                            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                                                <input
                                                    type="checkbox"
                                                    checked={store.isPickupEnabled !== false}
                                                    onChange={(e) =>
                                                        updateLocalStore(store.id, {
                                                            isPickupEnabled: e.target.checked,
                                                        })
                                                    }
                                                    className="h-4 w-4 accent-emerald-700"
                                                />
                                                <span>Pickup</span>
                                            </label>
                                        </div>

                                        <button
                                            type="button"
                                            disabled={savingId === store.id}
                                            onClick={() => handleSaveStore(store)}
                                            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-60 transition-colors"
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
                </div>
            )}

            {/* Tab 2: Catalog Visibility */}
            {activeTab === "catalog" && (
                <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-1 min-w-[240px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2">
                            <Search className="h-4 w-4 text-slate-400" />
                            <input
                                type="search"
                                value={productSearch}
                                onChange={(e) => setProductSearch(e.target.value)}
                                placeholder="Search products..."
                                className="w-full border-0 bg-transparent p-0 text-sm text-slate-900 outline-none"
                            />
                        </div>

                        <div className="flex items-center gap-2">
                            {(["all", "visible", "hidden"] as const).map((f) => (
                                <button
                                    key={f}
                                    type="button"
                                    onClick={() => setVisibilityFilter(f)}
                                    className={`rounded-lg px-3 py-1.5 text-xs font-bold capitalize ${
                                        visibilityFilter === f
                                            ? "bg-emerald-700 text-white"
                                            : "border border-slate-200 bg-white text-slate-700"
                                    }`}
                                >
                                    {f}
                                </button>
                            ))}
                        </div>
                    </div>

                    {loadingProducts ? (
                        <div className="flex justify-center py-12">
                            <Loader2 className="h-6 w-6 animate-spin text-emerald-700" />
                        </div>
                    ) : (
                        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white divide-y divide-slate-100">
                            {filteredProducts.slice(0, 100).map((p) => {
                                const visible = p.isActive !== false;
                                return (
                                    <div
                                        key={p.id}
                                        className="flex items-center justify-between gap-3 px-4 py-3"
                                    >
                                        <div className="flex items-center gap-3 min-w-0">
                                            <div className="h-10 w-10 shrink-0 overflow-hidden rounded-lg bg-slate-100">
                                                {p.images?.[0] && (
                                                    <img
                                                        src={p.images[0]}
                                                        alt={p.name}
                                                        className="h-full w-full object-cover"
                                                    />
                                                )}
                                            </div>
                                            <div className="min-w-0">
                                                <p className="text-sm font-bold text-slate-900 truncate">
                                                    {p.name}
                                                </p>
                                                <p className="text-xs text-slate-500">
                                                    {p.category?.name || "Uncategorized"} ·{" "}
                                                    {p.variants?.length || 0} variants
                                                </p>
                                            </div>
                                        </div>

                                        <button
                                            type="button"
                                            disabled={togglingId === p.id}
                                            onClick={() => handleToggleProduct(p.id)}
                                            className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                                                visible
                                                    ? "bg-emerald-50 text-emerald-700"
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
                </div>
            )}

            {/* Tab 3: Storefront Routes */}
            {activeTab === "routes" && (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {STOREFRONT_ROUTES.map((route) => (
                        <a
                            key={route.path}
                            href={`${normalizedBase}${route.path}`}
                            target="_blank"
                            rel="noreferrer"
                            className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs hover:border-emerald-600 transition-colors"
                        >
                            <div>
                                <p className="text-sm font-bold text-slate-900">{route.title}</p>
                                <p className="mt-0.5 text-xs text-slate-500">{route.desc}</p>
                                <span className="mt-2 inline-block font-mono text-xs font-semibold text-emerald-700">
                                    {route.path}
                                </span>
                            </div>
                            <ExternalLink className="h-4 w-4 text-emerald-700 shrink-0" />
                        </a>
                    ))}
                </div>
            )}
        </div>
    );
}
