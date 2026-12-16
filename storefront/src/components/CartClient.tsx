"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useMemo, useEffect } from "react";
import {
    ArrowLeft,
    ArrowRight,
    Leaf,
    Minus,
    Plus,
    ShoppingBag,
    Tag,
    Zap,
} from "lucide-react";
import { StoreLocation, StoreProduct } from "@/lib/api";
import { calculateDeliveryCharge, DeliveryChargeQuote } from "@/lib/clientApi";
import { useCartStore } from "@/store/useCartStore";
import { useUserStore } from "@/store/useUserStore";
import RecommendedStrip from "@/components/RecommendedStrip";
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

export default function CartClient({
    locations = [],
    recommendedProducts = [],
}: {
    locations?: StoreLocation[];
    recommendedProducts?: StoreProduct[];
}) {
    const router = useRouter();
    const { items, updateQuantity } = useCartStore();
    const hasHydrated = useUserStore((s) => s._hasHydrated);
    const selectedAddress = useUserStore((s) => s.selectedAddress);
    const [mounted, setMounted] = useState(false);

    const [couponInput, setCouponInput] = useState("");
    const [appliedCoupon, setAppliedCoupon] = useState<string | null>(null);
    const [discount, setDiscount] = useState(0);
    const [deliveryQuote, setDeliveryQuote] = useState<DeliveryChargeQuote | null>(null);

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

    const totalQty = items.reduce((s, i) => s + i.quantity, 0);
    const subtotal = items.reduce((s, i) => s + i.price * i.quantity, 0);

    useEffect(() => {
        if (!mounted || subtotal <= 0) {
            setDeliveryQuote(null);
            return;
        }
        let cancelled = false;
        calculateDeliveryCharge({
            locationId: activeStore?.id,
            latitude: hasHydrated ? selectedAddress?.latitude : undefined,
            longitude: hasHydrated ? selectedAddress?.longitude : undefined,
            orderAmount: subtotal,
            deliveryMode: "DELIVERY",
        })
            .then((q) => {
                if (!cancelled) setDeliveryQuote(q);
            })
            .catch(() => {});
        return () => {
            cancelled = true;
        };
    }, [mounted, hasHydrated, subtotal, activeStore?.id, selectedAddress?.latitude, selectedAddress?.longitude]);

    const fallbackFee = Number(activeStore?.deliveryFee || 0);
    const fallbackFreeAbove = Number(activeStore?.freeDeliveryAbove || 0);
    const fallbackMinOrder = Number(activeStore?.minOrderValue || 0);

    const deliveryCharge = deliveryQuote
        ? deliveryQuote.deliveryCharge
        : fallbackFreeAbove > 0 && subtotal >= fallbackFreeAbove
        ? 0
        : fallbackFee;
    const minOrderValue = deliveryQuote ? deliveryQuote.minOrderValue : fallbackMinOrder;
    const meetsMinOrder = minOrderValue <= 0 || subtotal >= minOrderValue;
    const amountForFreeDelivery = deliveryQuote
        ? deliveryQuote.amountForFreeDelivery
        : fallbackFreeAbove > 0
        ? Math.max(0, fallbackFreeAbove - subtotal)
        : 0;

    const finalTotal = Math.max(0, subtotal - discount + deliveryCharge);
    const storeLabel = distanceText || activeStore?.name || "Nashik Store";

    const handleApplyCoupon = (e: React.FormEvent) => {
        e.preventDefault();
        const code = couponInput.trim().toUpperCase();
        if (!code) return;
        if (code === "FRESH20" && subtotal >= 100) {
            setAppliedCoupon("FRESH20");
            setDiscount(20);
            toast.success("FRESH20 applied (-₹20)");
        } else {
            toast.error("Coupon not applicable");
        }
    };

    return (
        <div className="w-full overflow-x-clip bg-[#F6FBF2] text-[#181D18] bmv-page-enter">
            {/* Sticky Header */}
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
                            Shopping Cart
                        </h1>
                        <p className="text-[11px] font-medium text-[#3F493F] truncate">
                            {totalQty} {totalQty === 1 ? "item" : "items"} · {storeLabel}
                        </p>
                    </div>
                </div>

                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#D6FAD7] px-3 py-1 font-display text-[11px] font-bold text-[#005123]">
                    <Zap className="h-3 w-3" />{" "}
                    {deliveryCharge === 0 ? "Free Delivery" : `Delivery ₹${deliveryCharge}`}
                </span>
            </header>

            <div className="px-4 pt-4 pb-8 space-y-4">
                {items.length === 0 ? (
                    <div className="rounded-3xl border border-[#E5EAE1] bg-white p-8 text-center">
                        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#D6FAD7] text-[#005123]">
                            <ShoppingBag className="h-5 w-5" />
                        </div>
                        <h2 className="mt-3 font-display text-[16px] font-bold text-[#181D18]">
                            Your cart is empty
                        </h2>
                        <p className="mt-1 text-[12px] text-[#3F493F]">
                            Add fresh vegetables, fruits, and dairy to continue.
                        </p>
                        <Link
                            href="/"
                            className="mt-4 inline-flex items-center rounded-full bg-[#005123] px-5 py-2.5 font-display text-[12px] font-bold text-white"
                        >
                            Browse produce
                        </Link>
                    </div>
                ) : (
                    <>
                        {/* Items Card */}
                        <div className="overflow-hidden rounded-2xl border border-[#E5EAE1] bg-white divide-y divide-[#E5EAE1]">
                            {items.map((item) => (
                                <div
                                    key={`${item.productId}-${item.variantId || "def"}`}
                                    className="flex items-center justify-between gap-3 px-3.5 py-3"
                                >
                                    <div className="flex items-center gap-3 min-w-0">
                                        <Link
                                            href={`/products/${item.productId}`}
                                            className="h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-[#E7F3EA] flex items-center justify-center"
                                        >
                                            {item.image ? (
                                                <img
                                                    src={item.image}
                                                    alt={item.name}
                                                    className="h-full w-full object-cover"
                                                />
                                            ) : (
                                                <Leaf className="h-5 w-5 text-[#005123]/40" />
                                            )}
                                        </Link>
                                        <div className="min-w-0">
                                            <p className="font-display text-[13px] font-bold text-[#181D18] truncate">
                                                {item.name}
                                            </p>
                                            <p className="text-[11px] text-[#3F493F]">
                                                {item.variantName || "1 pack"}
                                            </p>
                                            <p className="mt-0.5 font-display text-[13px] font-extrabold text-[#181D18] tabular-nums">
                                                ₹{(item.price * item.quantity).toFixed(0)}
                                            </p>
                                        </div>
                                    </div>

                                    <div className="inline-flex h-7 shrink-0 items-center rounded-full bg-[#005123] text-white">
                                        <button
                                            type="button"
                                            aria-label="Decrease quantity"
                                            onClick={() =>
                                                updateQuantity(
                                                    item.productId,
                                                    item.quantity - 1,
                                                    item.variantId
                                                )
                                            }
                                            className="px-2 h-full"
                                        >
                                            <Minus className="h-3 w-3" />
                                        </button>
                                        <span className="px-1.5 text-[11px] font-bold tabular-nums">
                                            {item.quantity}
                                        </span>
                                        <button
                                            type="button"
                                            aria-label="Increase quantity"
                                            onClick={() =>
                                                updateQuantity(
                                                    item.productId,
                                                    item.quantity + 1,
                                                    item.variantId
                                                )
                                            }
                                            className="px-2 h-full"
                                        >
                                            <Plus className="h-3 w-3" />
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>

                        {/* Recommended Products */}
                        <RecommendedStrip
                            products={recommendedProducts}
                            title="Pair with your basket"
                            distanceLabel={storeLabel}
                        />

                        {/* Apply Coupon */}
                        <form
                            onSubmit={handleApplyCoupon}
                            className="rounded-2xl border border-[#E5EAE1] bg-white p-3.5 space-y-2.5"
                        >
                            <div className="flex items-center justify-between">
                                <span className="inline-flex items-center gap-1.5 font-display text-[13px] font-bold text-[#181D18]">
                                    <Tag className="h-3.5 w-3.5 text-[#005123]" /> Apply Coupon
                                </span>
                                <button
                                    type="button"
                                    onClick={() => setCouponInput("FRESH20")}
                                    className="text-[11px] font-semibold text-[#005123]"
                                >
                                    FRESH20 available
                                </button>
                            </div>
                            <div className="flex items-center gap-2">
                                <input
                                    type="text"
                                    value={couponInput}
                                    onChange={(e) => setCouponInput(e.target.value)}
                                    placeholder="Enter coupon code"
                                    className="flex-1 rounded-xl border border-[#D5DCD2] bg-[#F6FBF2] px-3 py-2 text-[16px] text-[#181D18] placeholder:text-[#6F7A6F] outline-none"
                                />
                                <button
                                    type="submit"
                                    className="rounded-xl bg-[#D6FAD7] px-4 py-2 font-display text-[12px] font-bold text-[#005123] active:scale-95 transition-transform"
                                >
                                    Apply
                                </button>
                            </div>
                            {appliedCoupon && (
                                <p className="text-[11px] font-semibold text-[#005123]">
                                    {appliedCoupon} applied — you saved ₹{discount} on fresh produce!
                                </p>
                            )}
                        </form>

                        {/* Min Order / Free Delivery Threshold Notice */}
                        {!meetsMinOrder && (
                            <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-[12px] font-semibold text-amber-900">
                                Minimum order value for delivery is ₹{minOrderValue}. Add ₹
                                {(minOrderValue - subtotal).toFixed(0)} more to proceed.
                            </div>
                        )}
                        {meetsMinOrder && amountForFreeDelivery > 0 && (
                            <div className="rounded-2xl border border-[#005123]/20 bg-[#D6FAD7]/60 px-4 py-2.5 text-[12px] font-semibold text-[#005123]">
                                Add ₹{amountForFreeDelivery.toFixed(0)} more to unlock FREE delivery!
                            </div>
                        )}

                        {/* Detailed Bill Summary */}
                        <div className="rounded-2xl border border-[#E5EAE1] bg-white p-4 space-y-3">
                            <div className="flex items-center justify-between">
                                <h2 className="font-display text-[14px] font-bold text-[#181D18]">
                                    Bill Summary ({totalQty} {totalQty === 1 ? "item" : "items"})
                                </h2>
                                <span className="text-[11px] font-medium text-[#005123]">
                                    {activeStore?.name || "Nashik Store"}
                                </span>
                            </div>

                            {/* Itemized breakdown */}
                            <div className="space-y-2 border-t border-[#E5EAE1] pt-2.5">
                                {items.map((item) => (
                                    <div
                                        key={`${item.productId}-${item.variantId || "def"}`}
                                        className="flex items-start justify-between gap-3 text-[12px]"
                                    >
                                        <div className="min-w-0 flex-1">
                                            <p className="font-medium text-[#181D18] truncate">
                                                {item.name}
                                            </p>
                                            <p className="text-[11px] text-[#6F7A6F]">
                                                {item.variantName || "1 pack"} × {item.quantity} (₹{item.price.toFixed(0)} each)
                                            </p>
                                        </div>
                                        <span className="shrink-0 font-semibold text-[#181D18] tabular-nums">
                                            ₹{(item.price * item.quantity).toFixed(0)}
                                        </span>
                                    </div>
                                ))}
                            </div>

                            {/* Totals & fees */}
                            <div className="space-y-1.5 border-t border-[#E5EAE1] pt-2.5 text-[12px] text-[#3F493F]">
                                <div className="flex items-center justify-between">
                                    <span>Items subtotal</span>
                                    <span className="font-semibold text-[#181D18] tabular-nums">
                                        ₹{subtotal.toFixed(0)}
                                    </span>
                                </div>
                                <div className="flex items-center justify-between">
                                    <span>Handling &amp; packaging</span>
                                    <span className="font-bold text-[#005123]">FREE</span>
                                </div>
                                {discount > 0 && (
                                    <div className="flex items-center justify-between text-[#005123]">
                                        <span>Coupon discount ({appliedCoupon})</span>
                                        <span className="font-semibold tabular-nums">-₹{discount}</span>
                                    </div>
                                )}
                                <div className="flex items-center justify-between">
                                    <span>Delivery charge</span>
                                    {deliveryCharge === 0 ? (
                                        <span className="font-bold text-[#005123]">FREE</span>
                                    ) : (
                                        <span className="font-semibold text-[#181D18] tabular-nums">
                                            ₹{deliveryCharge.toFixed(0)}
                                        </span>
                                    )}
                                </div>
                            </div>

                            <div className="pt-2.5 border-t border-[#E5EAE1] flex items-center justify-between">
                                <span className="font-display text-[15px] font-extrabold text-[#181D18]">
                                    To Pay
                                </span>
                                <span className="font-display text-[18px] font-extrabold text-[#005123] tabular-nums">
                                    ₹{finalTotal.toFixed(0)}
                                </span>
                            </div>
                        </div>
                    </>
                )}
            </div>

            {/* Fixed Bottom Bar */}
            {items.length > 0 && (
                <div
                    className="fixed inset-x-0 bottom-0 z-40 border-t border-[#E5EAE1] bg-white/95 backdrop-blur-md px-4 py-3"
                    style={{ paddingBottom: "max(12px, env(safe-area-inset-bottom))" }}
                >
                    <Link
                        href={
                            appliedCoupon
                                ? `/checkout?coupon=${encodeURIComponent(appliedCoupon)}`
                                : "/checkout"
                        }
                        className="mx-auto flex max-w-[430px] sm:max-w-lg items-center justify-between rounded-full bg-[#005123] px-5 py-3 text-white shadow-lg active:scale-[0.98] transition-transform"
                    >
                        <div>
                            <p className="font-display text-[18px] font-extrabold leading-none tabular-nums">
                                ₹{finalTotal.toFixed(0)}
                            </p>
                            <p className="mt-0.5 text-[10px] text-emerald-100/90">
                                Total · {totalQty} {totalQty === 1 ? "item" : "items"}
                            </p>
                        </div>
                        <span className="inline-flex items-center gap-1.5 font-display text-[14px] font-bold">
                            <span>Proceed to Checkout</span>
                            <ArrowRight className="h-4 w-4" />
                        </span>
                    </Link>
                </div>
            )}
        </div>
    );
}
