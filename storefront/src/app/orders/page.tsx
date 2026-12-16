"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
    ArrowLeft,
    ShoppingCart,
    RotateCcw,
    ArrowRight,
    CheckCircle2,
    Leaf,
    Loader2,
    Package,
} from "lucide-react";
import { CustomerOrder, fetchOrders } from "@/lib/clientApi";
import { useCartStore } from "@/store/useCartStore";
import { useUserStore } from "@/store/useUserStore";
import { toast } from "sonner";

type OrderTab = "all" | "active" | "completed" | "cancelled";

export default function OrdersPage() {
    const router = useRouter();
    const user = useUserStore((s) => s.user);
    const hasHydrated = useUserStore((s) => s._hasHydrated);
    const addItem = useCartStore((s) => s.addItem);

    const [orders, setOrders] = useState<CustomerOrder[]>([]);
    const [loading, setLoading] = useState(true);
    const [tab, setTab] = useState<OrderTab>("all");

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

    const filtered = useMemo(() => {
        return orders.filter((o) => {
            const st = (o.status || "").toUpperCase();
            if (tab === "active") return !["DELIVERED", "CANCELLED", "FAILED"].includes(st);
            if (tab === "completed") return st === "DELIVERED";
            if (tab === "cancelled") return st === "CANCELLED" || st === "FAILED";
            return true;
        });
    }, [orders, tab]);

    const handleReorder = (order: CustomerOrder) => {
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

    return (
        <div className="w-full overflow-x-clip bg-[#F6FBF2] text-[#181D18] bmv-page-enter">
            {/* Sticky Header */}
            <header
                style={{
                    background: "linear-gradient(180deg, #DCFCE0 0%, #EDF8EC 55%, #F6FBF2 100%)",
                }}
                className="sticky top-0 z-30 border-b border-[#E5EAE1] px-4 pt-3.5 pb-3 space-y-3"
            >
                <div className="flex items-center justify-between gap-2.5">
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
                                My Orders
                            </h1>
                            <p className="text-[11px] font-medium text-[#3F493F]">
                                Book My Veg Nashik
                            </p>
                        </div>
                    </div>

                    <Link
                        href="/"
                        className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#D6FAD7] px-3 py-1.5 font-display text-[12px] font-bold text-[#005123]"
                    >
                        <ShoppingCart className="h-3.5 w-3.5" />
                        <span>Shop</span>
                    </Link>
                </div>

                {/* Filter Pills */}
                <div className="-mx-4 px-4 flex items-center gap-2 overflow-x-auto no-scrollbar">
                    {(
                        [
                            { key: "all", label: "All" },
                            { key: "active", label: "Active" },
                            { key: "completed", label: "Completed" },
                            { key: "cancelled", label: "Cancelled" },
                        ] as const
                    ).map(({ key, label }) => (
                        <button
                            key={key}
                            type="button"
                            onClick={() => setTab(key)}
                            className={`shrink-0 rounded-full px-4 py-1.5 font-display text-[12px] font-semibold transition-colors ${
                                tab === key
                                    ? "bg-[#005123] text-white"
                                    : "border border-[#D5DCD2] bg-white text-[#181D18]"
                            }`}
                        >
                            {label}
                        </button>
                    ))}
                </div>
            </header>

            <div className="px-4 pt-4 pb-8 space-y-3">
                {!user ? (
                    <div className="rounded-3xl border border-[#E5EAE1] bg-white p-8 text-center">
                        <Package className="mx-auto h-10 w-10 text-[#005123]" />
                        <h2 className="mt-3 font-display text-[15px] font-bold text-[#181D18]">
                            Sign in to view your orders
                        </h2>
                        <Link
                            href="/login"
                            className="mt-4 inline-flex items-center rounded-full bg-[#005123] px-5 py-2 font-display text-[12px] font-bold text-white"
                        >
                            Sign in with WhatsApp
                        </Link>
                    </div>
                ) : loading ? (
                    <div className="flex justify-center py-10">
                        <Loader2 className="h-6 w-6 animate-spin text-[#005123]" />
                    </div>
                ) : filtered.length === 0 ? (
                    <div className="rounded-3xl border border-[#E5EAE1] bg-white p-8 text-center">
                        <Package className="mx-auto h-10 w-10 text-[#005123]/60" />
                        <h2 className="mt-3 font-display text-[15px] font-bold text-[#181D18]">
                            No orders found
                        </h2>
                        <Link
                            href="/"
                            className="mt-4 inline-flex items-center rounded-full bg-[#005123] px-5 py-2 font-display text-[12px] font-bold text-white"
                        >
                            Start shopping
                        </Link>
                    </div>
                ) : (
                    filtered.map((order) => {
                        const st = (order.status || "").toUpperCase();
                        const isActive = !["DELIVERED", "CANCELLED", "FAILED"].includes(st);
                        const ref =
                            order.orderNumber || `#${order.id.slice(0, 6).toUpperCase()}`;
                        const dateStr = new Date(order.createdAt).toLocaleDateString("en-IN", {
                            day: "2-digit",
                            month: "short",
                            hour: "2-digit",
                            minute: "2-digit",
                        });
                        const items = order.items || [];

                        return (
                            <article
                                key={order.id}
                                className={`rounded-2xl border bg-white p-3.5 space-y-3 shadow-2xs ${
                                    isActive
                                        ? "border-[#005123] ring-1 ring-[#005123]/20"
                                        : "border-[#E5EAE1]"
                                }`}
                            >
                                <div className="flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-1.5 min-w-0">
                                        {isActive ? (
                                            <span className="h-2 w-2 rounded-full bg-[#005123] shrink-0" />
                                        ) : (
                                            <CheckCircle2 className="h-3.5 w-3.5 text-[#005123] shrink-0" />
                                        )}
                                        <span
                                            className={`font-display text-[12px] font-bold truncate ${
                                                isActive ? "text-[#005123]" : "text-[#181D18]"
                                            }`}
                                        >
                                            {order.status} · {dateStr}
                                        </span>
                                    </div>
                                    <span className="text-[11px] font-semibold text-[#6F7A6F] shrink-0">
                                        {ref}
                                    </span>
                                </div>

                                <div className="flex items-center justify-between gap-3">
                                    <div className="flex items-center gap-1.5 overflow-hidden">
                                        {items.slice(0, 3).map((it, i) => (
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
                                    <div className="text-right shrink-0">
                                        <p className="font-display text-[15px] font-extrabold text-[#181D18] tabular-nums">
                                            ₹{Number(order.totalAmount || 0).toFixed(0)}
                                        </p>
                                        <p className="text-[11px] text-[#3F493F]">
                                            {items.length} {items.length === 1 ? "item" : "items"}
                                        </p>
                                    </div>
                                </div>

                                <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#E5EAE1]">
                                    <Link
                                        href={`/orders/${order.id}`}
                                        className="text-[12px] font-semibold text-[#3F493F] hover:text-[#181D18]"
                                    >
                                        View Details
                                    </Link>

                                    {isActive ? (
                                        <Link
                                            href={`/orders/${order.id}`}
                                            className="inline-flex items-center gap-1 rounded-full bg-[#005123] px-3.5 py-1.5 font-display text-[11px] font-bold text-white"
                                        >
                                            <span>Track Order</span>
                                            <ArrowRight className="h-3 w-3" />
                                        </Link>
                                    ) : (
                                        <button
                                            type="button"
                                            onClick={() => handleReorder(order)}
                                            className="inline-flex items-center gap-1 rounded-full border border-[#005123] px-3.5 py-1.5 font-display text-[11px] font-bold text-[#005123] active:scale-95 transition-transform"
                                        >
                                            <RotateCcw className="h-3 w-3" />
                                            <span>Reorder</span>
                                        </button>
                                    )}
                                </div>
                            </article>
                        );
                    })
                )}
            </div>
        </div>
    );
}
