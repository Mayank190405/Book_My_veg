"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { Check, X, Store, MapPin, MessageCircle, Truck, Leaf } from "lucide-react";
import { CustomerOrder, fetchOrderById } from "@/lib/clientApi";

function PaymentSuccessInner() {
    const searchParams = useSearchParams();
    const orderId = searchParams.get("order_id");
    const method = searchParams.get("method");
    const [order, setOrder] = useState<CustomerOrder | null>(null);

    useEffect(() => {
        if (!orderId) return;
        fetchOrderById(orderId)
            .then(setOrder)
            .catch(() => {});
    }, [orderId]);

    const amount = Number(order?.totalAmount || 0);
    const orderRef = order?.orderNumber || (orderId ? `#${orderId.slice(0, 8).toUpperCase()}` : "#BMV");
    const storeName = order?.location?.name || "Book My Veg Store";
    const items = order?.items || [];

    return (
        <div className="min-h-screen bg-[#F6FBF2] text-[#181D18] px-4 py-5 flex flex-col bmv-page-enter">
            {/* Top Bar */}
            <header className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                    <img src="/logo.png" alt="Book My Veg" className="h-7 w-7 rounded-lg object-contain" />
                    <span className="font-display text-[14px] font-bold text-[#181D18]">
                        Order Confirmed
                    </span>
                </div>
                <Link
                    href="/"
                    aria-label="Close"
                    className="flex h-9 w-9 items-center justify-center rounded-full border border-[#D5DCD2] bg-white text-[#181D18]"
                >
                    <X className="h-4 w-4" />
                </Link>
            </header>

            <div className="flex-1 flex flex-col justify-center py-6 space-y-5">
                {/* Success Check Circle */}
                <div className="text-center space-y-2">
                    <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#D6FAD7]">
                        <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#005123] text-white">
                            <Check className="h-6 w-6" strokeWidth={3} />
                        </div>
                    </div>
                    <h1 className="font-display text-[24px] font-extrabold text-[#181D18] tracking-tight">
                        {method === "cod" ? "Order Placed!" : "Payment Successful!"}
                    </h1>
                    <p className="text-[12px] font-medium text-[#3F493F]">
                        {amount > 0 ? `₹${amount.toFixed(0)} ` : ""}
                        {method === "cod" ? "Cash on Delivery" : "paid via UPI"} · Order {orderRef}
                    </p>
                </div>

                {/* Store & Items Card */}
                <div className="rounded-2xl border border-[#E5EAE1] bg-white p-4 space-y-3 shadow-2xs">
                    <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#D6FAD7] text-[#005123]">
                                <Store className="h-4 w-4" />
                            </div>
                            <div className="min-w-0">
                                <p className="font-display text-[13px] font-bold text-[#181D18] truncate">
                                    {storeName}
                                </p>
                                <p className="text-[11px] text-[#3F493F]">Packing produce</p>
                            </div>
                        </div>
                        <span className="shrink-0 rounded-full bg-[#D6FAD7] px-2.5 py-0.5 font-display text-[11px] font-bold text-[#005123]">
                            {order?.status || "Packing"}
                        </span>
                    </div>

                    {items.length > 0 && (
                        <div className="flex items-center justify-between gap-2 pt-1">
                            <div className="flex items-center gap-1.5 overflow-hidden">
                                {items.slice(0, 4).map((it, i) => (
                                    <div
                                        key={`${it.productId}-${i}`}
                                        className="h-11 w-11 shrink-0 overflow-hidden rounded-xl bg-[#E7F3EA] flex items-center justify-center"
                                    >
                                        {it.product?.images?.[0] ? (
                                            <img
                                                src={it.product.images[0]}
                                                alt={it.product.name}
                                                className="h-full w-full object-cover"
                                            />
                                        ) : (
                                            <Leaf className="h-4 w-4 text-[#005123]/40" />
                                        )}
                                    </div>
                                ))}
                            </div>
                            <span className="text-[12px] font-bold text-[#181D18] shrink-0">
                                {items.length} fresh {items.length === 1 ? "item" : "items"}
                            </span>
                        </div>
                    )}

                    {order?.address?.fullAddress && (
                        <div className="flex items-center gap-2 rounded-xl bg-[#F6FBF2] px-3 py-2 text-[11px] text-[#3F493F]">
                            <MapPin className="h-3.5 w-3.5 text-[#005123] shrink-0" />
                            <span className="truncate">
                                Delivering to {order.address.type || "HOME"} · {order.address.fullAddress}
                            </span>
                        </div>
                    )}
                </div>

                {/* WhatsApp Receipt */}
                <div className="flex items-center justify-between rounded-2xl border border-[#E5EAE1] bg-white px-4 py-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                        <MessageCircle className="h-4 w-4 text-[#005123] shrink-0" />
                        <div className="min-w-0">
                            <p className="font-display text-[12px] font-bold text-[#181D18]">
                                WhatsApp Receipt Sent
                            </p>
                            <p className="text-[11px] text-[#3F493F] truncate">Ref: {orderRef}</p>
                        </div>
                    </div>
                    {orderId && (
                        <Link
                            href={`/orders/${orderId}`}
                            className="font-display text-[12px] font-bold text-[#005123] shrink-0"
                        >
                            View bill
                        </Link>
                    )}
                </div>
            </div>

            {/* Bottom Actions */}
            <div className="space-y-2.5 pt-2">
                <Link
                    href={orderId ? `/orders/${orderId}` : "/orders"}
                    className="flex w-full items-center justify-center gap-2 rounded-full bg-[#005123] py-3.5 font-display text-[14px] font-bold text-white shadow-md active:scale-[0.98] transition-transform"
                >
                    <Truck className="h-4 w-4" />
                    <span>Track Live Order</span>
                </Link>
                <Link
                    href="/"
                    className="flex w-full items-center justify-center rounded-full border border-[#D5DCD2] bg-white py-3 font-display text-[13px] font-bold text-[#181D18] active:scale-[0.98] transition-transform"
                >
                    Continue Shopping
                </Link>
            </div>
        </div>
    );
}

export default function PaymentSuccessPage() {
    return (
        <Suspense fallback={<div className="min-h-screen bg-[#F6FBF2]" />}>
            <PaymentSuccessInner />
        </Suspense>
    );
}
