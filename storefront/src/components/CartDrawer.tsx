"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { X, Zap, Plus, Minus, Leaf, ArrowRight, ShoppingBag } from "lucide-react";
import { useCartStore } from "@/store/useCartStore";
import { useUserStore } from "@/store/useUserStore";

export default function CartDrawer({
    open,
    onClose,
}: {
    open: boolean;
    onClose: () => void;
}) {
    const router = useRouter();
    const { items, updateQuantity } = useCartStore();
    const user = useUserStore((s) => s.user);
    const [rendered, setRendered] = useState(open);
    const [shown, setShown] = useState(false);

    useEffect(() => {
        if (open) {
            setRendered(true);
            const id = requestAnimationFrame(() => {
                requestAnimationFrame(() => setShown(true));
            });
            return () => cancelAnimationFrame(id);
        }
        setShown(false);
        const timer = setTimeout(() => setRendered(false), 340);
        return () => clearTimeout(timer);
    }, [open]);

    if (!rendered) return null;

    const totalQty = items.reduce((s, i) => s + i.quantity, 0);
    const totalAmt = items.reduce((s, i) => s + i.price * i.quantity, 0);

    const handleProceed = () => {
        onClose();
        router.push("/cart");
    };

    return (
        <div
            role="dialog"
            aria-modal="true"
            aria-label="Shopping cart"
            className={`fixed inset-0 z-50 flex flex-col justify-end bg-black/50 backdrop-blur-[2px] transition-opacity duration-300 ease-out ${
                shown ? "opacity-100" : "opacity-0 pointer-events-none"
            }`}
            onClick={onClose}
        >
            <div
                style={{
                    transform: shown ? "translate3d(0, 0, 0)" : "translate3d(0, 100%, 0)",
                    willChange: "transform",
                }}
                className="transition-transform duration-350 ease-[cubic-bezier(0.22,1,0.36,1)]"
            >
                {/* Floating Close Button */}
                <div className="mb-3 flex justify-center">
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close cart"
                        className="flex h-10 w-10 items-center justify-center rounded-full bg-[#181D18]/90 text-white shadow-lg border border-white/20 active:scale-90 transition-transform"
                    >
                        <X className="h-4 w-4" />
                    </button>
                </div>

                {/* Bottom Sheet */}
                <div
                    className="mx-auto w-full max-w-[430px] sm:max-w-lg rounded-t-3xl bg-[#F6FBF2] px-4 pt-4 pb-5 shadow-2xl max-h-[82vh] flex flex-col"
                    style={{ paddingBottom: "max(20px, env(safe-area-inset-bottom))" }}
                    onClick={(e) => e.stopPropagation()}
                >
                {/* Header */}
                <div className="flex items-center justify-between gap-2 pb-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#D6FAD7] text-[#005123]">
                            <Zap className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                            <h2 className="font-display text-[17px] font-extrabold text-[#181D18] leading-tight">
                                Express Basket
                            </h2>
                            <p className="text-[11px] font-semibold text-[#005123]">
                                Shipment of {totalQty} fresh {totalQty === 1 ? "item" : "items"}
                            </p>
                        </div>
                    </div>

                    <span className="shrink-0 rounded-full bg-[#D6FAD7] px-3 py-1 font-display text-[11px] font-bold text-[#005123]">
                        Free Delivery
                    </span>
                </div>

                {/* Items List */}
                <div className="flex-1 overflow-y-auto no-scrollbar space-y-3">
                    {items.length === 0 ? (
                        <div className="rounded-2xl border border-[#E5EAE1] bg-white p-8 text-center">
                            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#D6FAD7] text-[#005123]">
                                <ShoppingBag className="h-5 w-5" />
                            </div>
                            <p className="mt-3 font-display text-[15px] font-bold text-[#181D18]">
                                Your basket is empty
                            </p>
                            <p className="mt-1 text-[12px] text-[#3F493F]">
                                Add fresh vegetables, fruits, or dairy to get started.
                            </p>
                            <Link
                                href="/"
                                onClick={onClose}
                                className="mt-4 inline-flex items-center rounded-full bg-[#005123] px-5 py-2 font-display text-[12px] font-bold text-white"
                            >
                                Shop fresh produce
                            </Link>
                        </div>
                    ) : (
                        <div className="overflow-hidden rounded-2xl border border-[#E5EAE1] bg-white divide-y divide-[#E5EAE1]">
                            {items.map((item) => {
                                const lineTotal = item.price * item.quantity;
                                return (
                                    <div
                                        key={`${item.productId}-${item.variantId || "def"}`}
                                        className="flex items-center justify-between gap-3 px-3.5 py-3"
                                    >
                                        <div className="flex items-center gap-3 min-w-0">
                                            <Link
                                                href={`/products/${item.productId}`}
                                                onClick={onClose}
                                                className="h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-[#E7F3EA] flex items-center justify-center"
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
                                            </div>
                                        </div>

                                        <div className="flex flex-col items-end shrink-0 gap-1">
                                            <div className="inline-flex h-7 items-center rounded-full bg-[#005123] text-white">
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
                                            <span className="font-display text-[12px] font-bold text-[#181D18] tabular-nums">
                                                ₹{lineTotal.toFixed(0)}
                                            </span>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>

                {/* Bottom Total + Proceed to Pay */}
                {items.length > 0 && (
                    <div className="mt-3 space-y-2.5">
                        <div className="flex items-center justify-between rounded-2xl border border-[#E5EAE1] bg-white px-4 py-2.5">
                            <span className="text-[12px] font-semibold text-[#005123]">
                                Fresh farm harvest · Store pickup or delivery
                            </span>
                            <span className="font-display text-[13px] font-extrabold text-[#181D18] tabular-nums">
                                To Pay ₹{totalAmt.toFixed(0)}
                            </span>
                        </div>

                        <button
                            type="button"
                            onClick={handleProceed}
                            className="w-full rounded-full bg-[#005123] px-5 py-3.5 text-white shadow-lg flex items-center justify-between active:scale-[0.98] transition-transform"
                        >
                            <div className="text-left">
                                <p className="font-display text-[18px] font-extrabold leading-none tabular-nums">
                                    ₹{totalAmt.toFixed(0)}
                                </p>
                                <p className="mt-0.5 text-[10px] text-emerald-100/90">
                                    {totalQty} {totalQty === 1 ? "item" : "items"} · Total
                                </p>
                            </div>
                            <span className="inline-flex items-center gap-1.5 font-display text-[14px] font-bold">
                                <span>Proceed to Pay</span>
                                <ArrowRight className="h-4 w-4" />
                            </span>
                        </button>
                    </div>
                )}
                </div>
            </div>
        </div>
    );
}
