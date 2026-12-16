"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
    ArrowLeft,
    Check,
    Bike,
    MapPin,
    Headphones,
    XCircle,
    Star,
    Loader2,
    X,
} from "lucide-react";
import {
    CustomerOrder,
    cancelOrder,
    fetchOrderById,
    submitOrderFeedback,
} from "@/lib/clientApi";
import { toast } from "sonner";

const RATING_TAGS = [
    "Crisp & fresh",
    "Exact weight",
    "Polite rider",
    "Clean packaging",
];

export default function OrderDetailPage() {
    const params = useParams<{ id: string }>();
    const router = useRouter();
    const orderId = params?.id;

    const [order, setOrder] = useState<CustomerOrder | null>(null);
    const [loading, setLoading] = useState(true);
    const [cancelling, setCancelling] = useState(false);

    // Rate Your Harvest modal state
    const [rateOpen, setRateOpen] = useState(false);
    const [rating, setRating] = useState(5);
    const [selectedTags, setSelectedTags] = useState<string[]>(["Crisp & fresh", "Exact weight"]);
    const [tipAmount, setTipAmount] = useState<number>(20);
    const [submittingRate, setSubmittingRate] = useState(false);

    useEffect(() => {
        if (!orderId) return;
        fetchOrderById(orderId)
            .then(setOrder)
            .catch(() => setOrder(null))
            .finally(() => setLoading(false));
    }, [orderId]);

    const handleCancel = async () => {
        if (!orderId) return;
        setCancelling(true);
        try {
            await cancelOrder(orderId);
            toast.success("Order cancelled");
            const updated = await fetchOrderById(orderId);
            setOrder(updated);
        } catch (err: unknown) {
            toast.error(err instanceof Error ? err.message : "Could not cancel order");
        } finally {
            setCancelling(false);
        }
    };

    const toggleTag = (tag: string) => {
        setSelectedTags((prev) =>
            prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
        );
    };

    const handleSubmitRating = async () => {
        if (!orderId) return;
        setSubmittingRate(true);
        try {
            await submitOrderFeedback({
                orderId,
                rating,
                tags: selectedTags,
                tipAmount,
            });
            toast.success("Thank you for rating your harvest!");
            setRateOpen(false);
        } catch {
            toast.error("Failed to submit feedback");
        } finally {
            setSubmittingRate(false);
        }
    };

    if (loading) {
        return (
            <div className="min-h-screen bg-[#F6FBF2] flex items-center justify-center">
                <Loader2 className="h-7 w-7 animate-spin text-[#005123]" />
            </div>
        );
    }

    if (!order) {
        return (
            <div className="min-h-screen bg-[#F6FBF2] p-6 text-center flex flex-col items-center justify-center">
                <p className="font-display text-[16px] font-bold text-[#181D18]">Order not found</p>
                <Link
                    href="/orders"
                    className="mt-4 rounded-full bg-[#005123] px-5 py-2 font-display text-[12px] font-bold text-white"
                >
                    Back to Orders
                </Link>
            </div>
        );
    }

    const st = (order.status || "").toUpperCase();
    const isCancelled = st === "CANCELLED" || st === "FAILED";
    const isDelivered = st === "DELIVERED";
    const isOut = st === "OUT_FOR_DELIVERY" || st === "DISPATCHED" || isDelivered;
    const isPacked = st === "PACKED" || st === "PREPARING" || isOut;

    const ref = order.orderNumber || `#${order.id.slice(0, 8).toUpperCase()}`;
    const items = order.items || [];
    const totalPaid = Number(order.totalAmount || 0);
    const discount = Number(order.discountAmount || 0);

    return (
        <div className="w-full overflow-x-clip bg-[#F6FBF2] text-[#181D18] bmv-page-enter">
            {/* Header */}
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
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#D5DCD2] bg-white text-[#181D18] shadow-2xs"
                    >
                        <ArrowLeft className="h-4 w-4" />
                    </button>
                    <div className="min-w-0">
                        <h1 className="font-display text-[19px] leading-[22px] font-extrabold text-[#181D18] truncate">
                            Order {ref}
                        </h1>
                        <p className="text-[11px] font-semibold text-[#005123] truncate">
                            {order.status} · {order.location?.name || "Book My Veg Hub"}
                        </p>
                    </div>
                </div>

                <span className="shrink-0 rounded-full bg-[#D6FAD7] px-2.5 py-1 font-display text-[11px] font-bold text-[#005123]">
                    {isDelivered ? "Delivered" : isCancelled ? "Cancelled" : "Live"}
                </span>
            </header>

            <div className="px-4 pt-4 pb-8 space-y-4">
                {/* Live Status Timeline */}
                <section className="rounded-2xl border border-[#E5EAE1] bg-white p-4 space-y-3">
                    <div className="flex items-center justify-between">
                        <h2 className="font-display text-[14px] font-bold text-[#181D18]">
                            Live Status
                        </h2>
                        <span className="text-[11px] font-semibold text-[#005123]">
                            {new Date(order.createdAt).toLocaleTimeString("en-IN", {
                                hour: "2-digit",
                                minute: "2-digit",
                            })}
                        </span>
                    </div>

                    <div className="space-y-3">
                        <div className="flex items-start gap-3">
                            <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#005123] text-white">
                                <Check className="h-3 w-3" strokeWidth={3} />
                            </span>
                            <div>
                                <p className="font-display text-[12px] font-bold text-[#181D18]">
                                    Order Placed
                                </p>
                                <p className="text-[11px] text-[#3F493F]">
                                    {order.paymentMethod === "ONLINE" ? "Paid via Easebuzz UPI" : "Cash on Delivery"}
                                </p>
                            </div>
                        </div>

                        <div className="flex items-start gap-3">
                            <span
                                className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${
                                    isPacked ? "bg-[#005123] text-white" : "border border-[#C3C8C0] bg-white"
                                }`}
                            >
                                {isPacked && <Check className="h-3 w-3" strokeWidth={3} />}
                            </span>
                            <div>
                                <p className="font-display text-[12px] font-bold text-[#181D18]">
                                    Freshly Packed at {order.location?.name || "Store Hub"}
                                </p>
                                <p className="text-[11px] text-[#3F493F]">Quality checked</p>
                            </div>
                        </div>

                        <div className="flex items-start gap-3">
                            <span
                                className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${
                                    isOut
                                        ? "border-2 border-[#005123] bg-[#D6FAD7] text-[#005123]"
                                        : "border border-[#C3C8C0] bg-white text-[#6F7A6F]"
                                }`}
                            >
                                <Bike className="h-3 w-3" />
                            </span>
                            <div>
                                <p className="font-display text-[12px] font-bold text-[#005123]">
                                    {isDelivered ? "Delivered" : "Out for Delivery"}
                                </p>
                                <p className="text-[11px] text-[#3F493F]">
                                    {isDelivered ? "Handed over safely" : "On the way from store hub"}
                                </p>
                            </div>
                        </div>

                        {order.address?.fullAddress && (
                            <div className="flex items-start gap-3">
                                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-[#D5DCD2] bg-[#F6FBF2] text-[#3F493F]">
                                    <MapPin className="h-3 w-3" />
                                </span>
                                <div className="min-w-0">
                                    <p className="font-display text-[12px] font-bold text-[#181D18]">
                                        Delivering to {order.address.type || "HOME"}
                                    </p>
                                    <p className="text-[11px] text-[#3F493F] truncate">
                                        {order.address.fullAddress}
                                    </p>
                                </div>
                            </div>
                        )}
                    </div>
                </section>

                {/* Rate Your Harvest CTA */}
                <button
                    type="button"
                    onClick={() => setRateOpen(true)}
                    className="w-full flex items-center justify-between rounded-2xl border border-[#005123]/25 bg-[#D6FAD7]/65 px-4 py-3 text-left active:scale-[0.98] transition-transform"
                >
                    <div className="flex items-center gap-2.5">
                        <Star className="h-5 w-5 fill-[#D97706] text-[#D97706]" />
                        <div>
                            <p className="font-display text-[13px] font-bold text-[#005123]">
                                Rate Your Harvest
                            </p>
                            <p className="text-[11px] text-[#3F493F]">
                                Share produce freshness &amp; tip your delivery partner
                            </p>
                        </div>
                    </div>
                    <span className="font-display text-[12px] font-bold text-[#005123]">Rate →</span>
                </button>

                {/* Itemized Summary */}
                <section className="rounded-2xl border border-[#E5EAE1] bg-white p-4 space-y-2.5">
                    <h2 className="font-display text-[14px] font-bold text-[#181D18]">
                        Items ({items.length})
                    </h2>
                    <div className="space-y-2 border-t border-[#E5EAE1] pt-2.5">
                        {items.map((it, idx) => (
                            <div
                                key={`${it.productId}-${idx}`}
                                className="flex items-center justify-between gap-2 text-[12px]"
                            >
                                <span className="text-[#181D18] truncate">
                                    {it.quantity}× {it.product?.name || "Produce"}{" "}
                                    {it.variant?.name ? `(${it.variant.name})` : ""}
                                </span>
                                <span className="font-semibold text-[#181D18] tabular-nums shrink-0">
                                    ₹{(Number(it.price || 0) * Number(it.quantity || 1)).toFixed(0)}
                                </span>
                            </div>
                        ))}
                    </div>

                    {discount > 0 && (
                        <div className="flex items-center justify-between text-[12px] text-[#005123] pt-1">
                            <span>Coupon discount</span>
                            <span className="font-semibold tabular-nums">-₹{discount.toFixed(0)}</span>
                        </div>
                    )}

                    <div className="flex items-center justify-between border-t border-[#E5EAE1] pt-2.5">
                        <span className="font-display text-[15px] font-extrabold text-[#181D18]">
                            Total Paid
                        </span>
                        <span className="font-display text-[18px] font-extrabold text-[#181D18] tabular-nums">
                            ₹{totalPaid.toFixed(0)}
                        </span>
                    </div>
                </section>

                {/* Need Help / Cancel Order */}
                <div className="grid grid-cols-2 gap-2.5">
                    <Link
                        href="/dues"
                        className="flex items-center justify-center gap-1.5 rounded-full border border-[#D5DCD2] bg-white py-2.5 font-display text-[12px] font-bold text-[#181D18]"
                    >
                        <Headphones className="h-4 w-4 text-[#005123]" />
                        <span>Need Help?</span>
                    </Link>

                    {!isDelivered && !isCancelled && (
                        <button
                            type="button"
                            disabled={cancelling}
                            onClick={handleCancel}
                            className="flex items-center justify-center gap-1.5 rounded-full border border-[#F5C2C2] bg-white py-2.5 font-display text-[12px] font-bold text-[#BA1A1A] disabled:opacity-50"
                        >
                            <XCircle className="h-4 w-4" />
                            <span>{cancelling ? "Cancelling..." : "Cancel Order"}</span>
                        </button>
                    )}
                </div>
            </div>

            {/* Rate Your Harvest Sheet */}
            {rateOpen && (
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-label="Rate Your Harvest"
                    className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 p-0 sm:p-4 bmv-fade-in"
                    onClick={() => setRateOpen(false)}
                >
                    <div
                        className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-[#F6FBF2] p-5 shadow-2xl space-y-4 bmv-sheet-up"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-center justify-between">
                            <div>
                                <h3 className="font-display text-[18px] font-extrabold text-[#181D18]">
                                    Rate Your Harvest
                                </h3>
                                <p className="text-[11px] text-[#005123] font-semibold">Order {ref}</p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setRateOpen(false)}
                                aria-label="Close"
                                className="flex h-8 w-8 items-center justify-center rounded-full border border-[#D5DCD2] bg-white"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>

                        <div className="rounded-2xl border border-[#E5EAE1] bg-white p-4 text-center space-y-3">
                            <p className="font-display text-[14px] font-bold text-[#181D18]">
                                How fresh was your produce?
                            </p>
                            <div className="flex justify-center gap-2">
                                {[1, 2, 3, 4, 5].map((star) => (
                                    <button
                                        key={star}
                                        type="button"
                                        onClick={() => setRating(star)}
                                        aria-label={`${star} stars`}
                                        className="p-1 active:scale-90 transition-transform"
                                    >
                                        <Star
                                            className={`h-7 w-7 ${
                                                star <= rating
                                                    ? "fill-[#D97706] text-[#D97706]"
                                                    : "text-[#D5DCD2]"
                                            }`}
                                        />
                                    </button>
                                ))}
                            </div>
                            <div className="flex flex-wrap justify-center gap-2 pt-1">
                                {RATING_TAGS.map((tag) => {
                                    const active = selectedTags.includes(tag);
                                    return (
                                        <button
                                            key={tag}
                                            type="button"
                                            onClick={() => toggleTag(tag)}
                                            className={`rounded-full px-3 py-1 font-display text-[11px] font-semibold transition-colors ${
                                                active
                                                    ? "bg-[#D6FAD7] text-[#005123]"
                                                    : "border border-[#D5DCD2] bg-white text-[#3F493F]"
                                            }`}
                                        >
                                            {tag}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        <div className="rounded-2xl border border-[#E5EAE1] bg-white p-4 space-y-2.5">
                            <div className="flex items-center justify-between">
                                <span className="font-display text-[13px] font-bold text-[#181D18]">
                                    Tip your delivery partner
                                </span>
                                <span className="text-[11px] text-[#3F493F]">100% goes to rider</span>
                            </div>
                            <div className="grid grid-cols-3 gap-2">
                                {[10, 20, 30].map((amt) => (
                                    <button
                                        key={amt}
                                        type="button"
                                        onClick={() => setTipAmount(amt === tipAmount ? 0 : amt)}
                                        className={`rounded-full py-2 font-display text-[12px] font-bold transition-all ${
                                            tipAmount === amt
                                                ? "border-2 border-[#005123] bg-[#F1FAF2] text-[#005123]"
                                                : "border border-[#D5DCD2] bg-[#F6FBF2] text-[#181D18]"
                                        }`}
                                    >
                                        ₹{amt}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <button
                            type="button"
                            disabled={submittingRate}
                            onClick={handleSubmitRating}
                            className="w-full rounded-full bg-[#005123] py-3.5 font-display text-[14px] font-bold text-white shadow-md disabled:opacity-60"
                        >
                            {submittingRate ? "Submitting..." : "Submit Feedback"}
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}
