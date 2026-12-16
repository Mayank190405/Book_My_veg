"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, useMemo, useEffect } from "react";
import {
    ArrowLeft,
    MapPin,
    Zap,
    Clock,
    QrCode,
    Banknote,
    CheckCircle2,
    Loader2,
} from "lucide-react";
import { StoreLocation, StoreProduct } from "@/lib/api";
import {
    calculateDeliveryCharge,
    createOrder,
    DeliveryChargeQuote,
    initiateSeamlessUpi,
} from "@/lib/clientApi";
import { useCartStore } from "@/store/useCartStore";
import { useUserStore } from "@/store/useUserStore";
import RecommendedStrip from "@/components/RecommendedStrip";
import SeamlessUpiSheet from "@/components/SeamlessUpiSheet";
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

export default function CheckoutClient({
    locations = [],
    recommendedProducts = [],
}: {
    locations?: StoreLocation[];
    recommendedProducts?: StoreProduct[];
}) {
    const router = useRouter();
    const searchParams = useSearchParams();
    const couponCode = searchParams.get("coupon") || undefined;

    const { items, clearCart } = useCartStore();
    const user = useUserStore((s) => s.user);
    const hasHydrated = useUserStore((s) => s._hasHydrated);
    const selectedAddress = useUserStore((s) => s.selectedAddress);
    const [mounted, setMounted] = useState(false);

    const [deliveryMode, setDeliveryMode] = useState<"express" | "scheduled">("express");
    const [instructions, setInstructions] = useState("");
    const [paymentMethod, setPaymentMethod] = useState<"ONLINE" | "COD">("ONLINE");
    const [placing, setPlacing] = useState(false);
    const [deliveryQuote, setDeliveryQuote] = useState<DeliveryChargeQuote | null>(null);
    const [seamlessOrder, setSeamlessOrder] = useState<{
        id: string;
        amount: number;
        upiUri: string | null;
    } | null>(null);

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
    const discount = couponCode === "FRESH20" && subtotal >= 100 ? 20 : 0;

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
    const finalTotal = Math.max(0, subtotal - discount + deliveryCharge);

    const storeName = activeStore?.name || "Book My Veg Store";
    const addrType = mounted && hasHydrated && selectedAddress?.type ? selectedAddress.type : "HOME";
    const addrText =
        mounted && hasHydrated && selectedAddress?.fullAddress
            ? selectedAddress.fullAddress
            : "Set delivery address before placing order";

    const handlePlaceOrder = async () => {
        if (items.length === 0) return;
        if (!user) {
            toast.error("Please sign in to place your order");
            router.push("/login");
            return;
        }
        if (!selectedAddress?.fullAddress) {
            toast.error("Please select your delivery address");
            router.push("/");
            return;
        }
        if (!meetsMinOrder) {
            toast.error(`Minimum order value for delivery is ₹${minOrderValue}`);
            return;
        }

        setPlacing(true);
        try {
            const order = await createOrder({
                address: {
                    fullAddress: selectedAddress.fullAddress,
                    type: selectedAddress.type || "HOME",
                    name: user.name || undefined,
                    phone: user.phone,
                },
                paymentMethod,
                items: items.map((i) => ({
                    productId: i.productId,
                    quantity: Number(i.quantity),
                    price: Number(i.price),
                    variantId: i.variantId,
                })),
                totalAmount: finalTotal,
                deliveryCharge,
                deliverySlot: deliveryMode === "scheduled" ? "Morning 7-9 AM" : "Express",
                couponCode,
                locationId: activeStore?.id,
                instructions: instructions.trim() || undefined,
            });

            if (paymentMethod === "ONLINE") {
                const payRes = await initiateSeamlessUpi(order.id, { mode: "INTENT" });
                if (payRes?.seamless) {
                    setSeamlessOrder({
                        id: order.id,
                        amount: finalTotal,
                        upiUri: payRes.upiUri || null,
                    });
                    return;
                }
                if (payRes?.iframe && payRes?.accessKey) {
                    const triggerIframe = () => {
                        const EasebuzzCheckout = (window as unknown as {
                            EasebuzzCheckout?: new (key?: string, env?: string) => {
                                initiatePayment: (opts: {
                                    access_key: string;
                                    show_payment_mode?: string;
                                    onResponse: (res: { status?: string }) => void;
                                }) => void;
                            };
                        }).EasebuzzCheckout;
                        if (EasebuzzCheckout) {
                            const checkout = new EasebuzzCheckout(payRes.key, payRes.env);
                            checkout.initiatePayment({
                                access_key: payRes.accessKey!,
                                show_payment_mode: "UPI",
                                onResponse: (res) => {
                                    if (res.status === "success") {
                                        clearCart();
                                        toast.success("Payment successful! Order confirmed.");
                                        router.push(`/payment/success?order_id=${order.id}`);
                                    } else {
                                        toast.error("Payment cancelled or failed.");
                                        router.push(`/payment/failed?order_id=${order.id}`);
                                    }
                                },
                            });
                        } else {
                            toast.error("Payment gateway failed to load");
                        }
                    };

                    if (!(window as unknown as { EasebuzzCheckout?: unknown }).EasebuzzCheckout) {
                        const script = document.createElement("script");
                        script.src =
                            "https://ebz-static.s3.ap-south-1.amazonaws.com/easecheckout/v2.0.0/easebuzz-checkout-v2.min.js";
                        script.async = true;
                        script.onload = triggerIframe;
                        document.body.appendChild(script);
                    } else {
                        triggerIframe();
                    }
                    return;
                }
                if (payRes?.paymentLink) {
                    window.location.href = payRes.paymentLink;
                    return;
                }
            }

            clearCart();
            toast.success("Order placed successfully!");
            router.push(`/payment/success?order_id=${order.id}&method=cod`);
        } catch (err: unknown) {
            toast.error(err instanceof Error ? err.message : "Failed to place order");
        } finally {
            setPlacing(false);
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
                            Checkout
                        </h1>
                        <p className="text-[11px] font-medium text-[#3F493F] truncate">
                            {storeName}
                            {distanceText ? ` · ${distanceText}` : ""}
                        </p>
                    </div>
                </div>

                <span className="shrink-0 rounded-full bg-[#D6FAD7] px-3 py-1 font-display text-[11px] font-bold text-[#005123]">
                    2 Steps
                </span>
            </header>

            <div className="px-4 pt-4 pb-8 space-y-4">
                {/* 1. Delivery Address */}
                <section className="rounded-2xl border border-[#E5EAE1] bg-white p-4 space-y-3">
                    <div className="flex items-center justify-between">
                        <h2 className="font-display text-[14px] font-bold text-[#181D18]">
                            1. Delivery Address
                        </h2>
                        <Link href="/" className="font-display text-[12px] font-semibold text-[#005123]">
                            Change
                        </Link>
                    </div>

                    <div className="flex items-start gap-2.5 rounded-xl bg-[#F6FBF2] p-3">
                        <MapPin className="h-4 w-4 text-[#005123] shrink-0 mt-0.5" />
                        <div className="min-w-0">
                            <p className="font-display text-[12px] font-bold text-[#181D18]">{addrType}</p>
                            <p className="mt-0.5 text-[12px] text-[#3F493F] leading-snug">{addrText}</p>
                        </div>
                    </div>

                    <div>
                        <p className="mb-1.5 font-display text-[12px] font-semibold text-[#3F493F]">
                            Delivery Mode
                        </p>
                        <div className="grid grid-cols-2 gap-2.5">
                            <button
                                type="button"
                                onClick={() => setDeliveryMode("express")}
                                className={`rounded-xl border px-3 py-2.5 text-left transition-all ${
                                    deliveryMode === "express"
                                        ? "border-[#005123] bg-[#F1FAF2] ring-1 ring-[#005123]"
                                        : "border-[#D5DCD2] bg-white"
                                }`}
                            >
                                <p className="inline-flex items-center gap-1 font-display text-[12px] font-bold text-[#005123]">
                                    <Zap className="h-3.5 w-3.5" /> Express
                                </p>
                                <p className="mt-0.5 text-[11px] text-[#3F493F]">
                                    {distanceText || "Nearest hub"} · Free
                                </p>
                            </button>

                            <button
                                type="button"
                                onClick={() => setDeliveryMode("scheduled")}
                                className={`rounded-xl border px-3 py-2.5 text-left transition-all ${
                                    deliveryMode === "scheduled"
                                        ? "border-[#005123] bg-[#F1FAF2] ring-1 ring-[#005123]"
                                        : "border-[#D5DCD2] bg-white"
                                }`}
                            >
                                <p className="inline-flex items-center gap-1 font-display text-[12px] font-bold text-[#181D18]">
                                    <Clock className="h-3.5 w-3.5" /> Scheduled
                                </p>
                                <p className="mt-0.5 text-[11px] text-[#3F493F]">Morning 7-9 AM</p>
                            </button>
                        </div>
                    </div>

                    <div>
                        <label
                            htmlFor="delivery-instructions"
                            className="block mb-1 font-display text-[12px] font-semibold text-[#3F493F]"
                        >
                            Delivery Instructions
                        </label>
                        <input
                            id="delivery-instructions"
                            type="text"
                            value={instructions}
                            onChange={(e) => setInstructions(e.target.value)}
                            placeholder="e.g., Leave at door, don't ring bell"
                            className="w-full rounded-xl border border-[#D5DCD2] bg-[#F6FBF2] px-3 py-2 text-[16px] text-[#181D18] placeholder:text-[#6F7A6F] outline-none"
                        />
                    </div>
                </section>

                {/* 2. Payment Method */}
                <section className="rounded-2xl border border-[#E5EAE1] bg-white p-4 space-y-2.5">
                    <h2 className="font-display text-[14px] font-bold text-[#181D18]">
                        2. Payment Method
                    </h2>

                    <button
                        type="button"
                        onClick={() => setPaymentMethod("ONLINE")}
                        className={`w-full flex items-center justify-between gap-3 rounded-xl border p-3 text-left transition-all ${
                            paymentMethod === "ONLINE"
                                ? "border-[#005123] bg-[#F1FAF2] ring-1 ring-[#005123]"
                                : "border-[#D5DCD2] bg-white"
                        }`}
                    >
                        <div className="flex items-center gap-3 min-w-0">
                            <QrCode className="h-5 w-5 text-[#005123] shrink-0" />
                            <div className="min-w-0">
                                <p className="font-display text-[13px] font-bold text-[#181D18]">
                                    UPI Payment (Only UPI)
                                </p>
                                <p className="text-[11px] text-[#3F493F]">
                                    GPay, PhonePe, Paytm, BHIM UPI
                                </p>
                            </div>
                        </div>
                        <span
                            className={`h-4 w-4 shrink-0 rounded-full border-2 flex items-center justify-center ${
                                paymentMethod === "ONLINE" ? "border-[#005123]" : "border-[#C3C8C0]"
                            }`}
                        >
                            {paymentMethod === "ONLINE" && (
                                <span className="h-2 w-2 rounded-full bg-[#005123]" />
                            )}
                        </span>
                    </button>

                    <button
                        type="button"
                        onClick={() => setPaymentMethod("COD")}
                        className={`w-full flex items-center justify-between gap-3 rounded-xl border p-3 text-left transition-all ${
                            paymentMethod === "COD"
                                ? "border-[#005123] bg-[#F1FAF2] ring-1 ring-[#005123]"
                                : "border-[#D5DCD2] bg-white"
                        }`}
                    >
                        <div className="flex items-center gap-3 min-w-0">
                            <Banknote className="h-5 w-5 text-[#3F493F] shrink-0" />
                            <div className="min-w-0">
                                <p className="font-display text-[13px] font-bold text-[#181D18]">
                                    Cash on Delivery (COD)
                                </p>
                                <p className="text-[11px] text-[#3F493F]">
                                    Pay via cash or UPI at doorstep
                                </p>
                            </div>
                        </div>
                        <span
                            className={`h-4 w-4 shrink-0 rounded-full border-2 flex items-center justify-center ${
                                paymentMethod === "COD" ? "border-[#005123]" : "border-[#C3C8C0]"
                            }`}
                        >
                            {paymentMethod === "COD" && (
                                <span className="h-2 w-2 rounded-full bg-[#005123]" />
                            )}
                        </span>
                    </button>
                </section>

                {/* Recommended Add-ons */}
                <RecommendedStrip
                    products={recommendedProducts}
                    title="Pair with your basket"
                    distanceLabel={distanceText || storeName}
                />

                {/* Detailed Order Summary */}
                <section className="rounded-2xl border border-[#E5EAE1] bg-white p-4 space-y-3">
                    <div className="flex items-center justify-between">
                        <h2 className="font-display text-[14px] font-bold text-[#181D18]">
                            Order Summary ({totalQty} {totalQty === 1 ? "item" : "items"})
                        </h2>
                        <Link
                            href="/cart"
                            className="font-display text-[12px] font-semibold text-[#005123]"
                        >
                            Edit cart
                        </Link>
                    </div>

                    {/* Itemized list */}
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

                    {/* Charges & Fulfillment Breakdown */}
                    <div className="space-y-1.5 border-t border-[#E5EAE1] pt-2.5 text-[12px] text-[#3F493F]">
                        <div className="flex items-center justify-between">
                            <span>Items subtotal</span>
                            <span className="font-semibold text-[#181D18] tabular-nums">
                                ₹{subtotal.toFixed(0)}
                            </span>
                        </div>
                        {discount > 0 && (
                            <div className="flex items-center justify-between text-[#005123]">
                                <span>Coupon discount ({couponCode})</span>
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
                        <div className="flex items-center justify-between">
                            <span>Delivery mode</span>
                            <span className="font-medium text-[#181D18]">
                                {deliveryMode === "scheduled" ? "Scheduled (7-9 AM)" : "Express"}
                            </span>
                        </div>
                        <div className="flex items-center justify-between">
                            <span>Payment method</span>
                            <span className="font-medium text-[#181D18]">
                                {paymentMethod === "ONLINE" ? "Online UPI (Easebuzz)" : "Cash on Delivery"}
                            </span>
                        </div>
                    </div>

                    {/* Final Total */}
                    <div className="flex items-center justify-between border-t border-[#E5EAE1] pt-2.5">
                        <span className="font-display text-[15px] font-extrabold text-[#181D18]">
                            To Pay
                        </span>
                        <span className="font-display text-[18px] font-extrabold text-[#005123] tabular-nums">
                            ₹{finalTotal.toFixed(0)}
                        </span>
                    </div>
                </section>
            </div>

            {/* Fixed Bottom Bar */}
            <div
                className="fixed inset-x-0 bottom-0 z-40 border-t border-[#E5EAE1] bg-white/95 backdrop-blur-md px-4 py-3"
                style={{ paddingBottom: "max(12px, env(safe-area-inset-bottom))" }}
            >
                <button
                    type="button"
                    disabled={placing || items.length === 0}
                    onClick={handlePlaceOrder}
                    className="mx-auto flex w-full max-w-[430px] sm:max-w-lg items-center justify-between rounded-full bg-[#005123] px-5 py-3.5 text-white shadow-lg disabled:opacity-60 active:scale-[0.98] transition-transform"
                >
                    <span className="font-display text-[19px] font-extrabold tabular-nums">
                        ₹{finalTotal.toFixed(0)}
                    </span>
                    <span className="inline-flex items-center gap-1.5 font-display text-[14px] font-bold">
                        {placing ? (
                            <>
                                <Loader2 className="h-4 w-4 animate-spin" />
                                <span>Placing Order...</span>
                            </>
                        ) : (
                            <>
                                <span>Place Order</span>
                                <CheckCircle2 className="h-4 w-4" />
                            </>
                        )}
                    </span>
                </button>
            </div>

            <SeamlessUpiSheet
                open={Boolean(seamlessOrder)}
                orderId={seamlessOrder?.id || null}
                amount={seamlessOrder?.amount || finalTotal}
                upiUri={seamlessOrder?.upiUri || null}
                onSuccess={(paidOrderId) => {
                    setSeamlessOrder(null);
                    clearCart();
                    toast.success("Payment successful! Order confirmed.");
                    router.push(`/payment/success?order_id=${paidOrderId}`);
                }}
                onClose={() => setSeamlessOrder(null)}
            />
        </div>
    );
}
