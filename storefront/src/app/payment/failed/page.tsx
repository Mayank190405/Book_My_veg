"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { AlertCircle, X, QrCode, Banknote, RotateCcw, Loader2 } from "lucide-react";
import { useCartStore } from "@/store/useCartStore";
import { generatePaymentLink } from "@/lib/clientApi";
import { toast } from "sonner";

function PaymentFailedInner() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const orderId = searchParams.get("order_id");
    const items = useCartStore((s) => s.items);
    const totalAmt = items.reduce((s, i) => s + i.price * i.quantity, 0);

    const [retryMethod, setRetryMethod] = useState<"UPI" | "COD">("UPI");
    const [retrying, setRetrying] = useState(false);

    const handleRetry = async () => {
        if (retryMethod === "COD") {
            router.push("/checkout");
            return;
        }
        if (!orderId) {
            router.push("/checkout");
            return;
        }
        setRetrying(true);
        try {
            const payRes = await generatePaymentLink(orderId);
            if (payRes?.paymentLink) {
                window.location.href = payRes.paymentLink;
                return;
            }
            router.push("/checkout");
        } catch {
            toast.error("Could not retry payment");
            router.push("/checkout");
        } finally {
            setRetrying(false);
        }
    };

    return (
        <div className="min-h-screen bg-[#F6FBF2] text-[#181D18] px-4 py-5 flex flex-col bmv-page-enter">
            <header className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                    <img src="/logo.png" alt="Book My Veg" className="h-7 w-7 rounded-lg object-contain" />
                    <span className="font-display text-[14px] font-bold text-[#181D18]">
                        Payment Status
                    </span>
                </div>
                <Link
                    href="/cart"
                    aria-label="Close"
                    className="flex h-9 w-9 items-center justify-center rounded-full border border-[#D5DCD2] bg-white text-[#181D18]"
                >
                    <X className="h-4 w-4" />
                </Link>
            </header>

            <div className="flex-1 flex flex-col justify-center py-6 space-y-5">
                <div className="text-center space-y-2">
                    <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#FDE8E8] text-[#BA1A1A]">
                        <AlertCircle className="h-8 w-8" />
                    </div>
                    <h1 className="font-display text-[23px] font-extrabold text-[#181D18] tracking-tight">
                        Payment Didn&apos;t Go Through
                    </h1>
                    <p className="text-[12px] text-[#3F493F] max-w-xs mx-auto">
                        If any amount was debited, it auto-refunds within 24 hours.
                    </p>
                </div>

                {/* Saved Basket */}
                <div className="rounded-2xl border border-[#E5EAE1] bg-white p-4 flex items-center justify-between gap-2">
                    <div>
                        <p className="font-display text-[13px] font-bold text-[#181D18]">
                            Your basket is still saved
                        </p>
                        <p className="text-[11px] text-[#3F493F]">
                            {items.length} fresh {items.length === 1 ? "item" : "items"} · Total ₹{totalAmt.toFixed(0)}
                        </p>
                    </div>
                    <span className="rounded-full bg-[#FFF1E0] px-2.5 py-0.5 font-display text-[11px] font-bold text-[#9A4300]">
                        Reserved
                    </span>
                </div>

                {/* Quick Retry Options */}
                <div className="space-y-2.5">
                    <p className="font-display text-[11px] font-bold uppercase tracking-wider text-[#3F493F]">
                        Quick Retry Options
                    </p>

                    <button
                        type="button"
                        onClick={() => setRetryMethod("UPI")}
                        className={`w-full flex items-center justify-between gap-3 rounded-2xl border p-3.5 text-left transition-all ${
                            retryMethod === "UPI"
                                ? "border-[#005123] bg-[#F1FAF2] ring-1 ring-[#005123]"
                                : "border-[#D5DCD2] bg-white"
                        }`}
                    >
                        <div className="flex items-center gap-3">
                            <QrCode className="h-5 w-5 text-[#005123]" />
                            <div>
                                <p className="font-display text-[13px] font-bold text-[#181D18]">
                                    Retry UPI (GPay / PhonePe)
                                </p>
                                <p className="text-[11px] text-[#005123] font-medium">
                                    Recommended · Instant confirmation
                                </p>
                            </div>
                        </div>
                        <span
                            className={`h-4 w-4 rounded-full border-2 flex items-center justify-center ${
                                retryMethod === "UPI" ? "border-[#005123]" : "border-[#C3C8C0]"
                            }`}
                        >
                            {retryMethod === "UPI" && <span className="h-2 w-2 rounded-full bg-[#005123]" />}
                        </span>
                    </button>

                    <button
                        type="button"
                        onClick={() => setRetryMethod("COD")}
                        className={`w-full flex items-center justify-between gap-3 rounded-2xl border p-3.5 text-left transition-all ${
                            retryMethod === "COD"
                                ? "border-[#005123] bg-[#F1FAF2] ring-1 ring-[#005123]"
                                : "border-[#D5DCD2] bg-white"
                        }`}
                    >
                        <div className="flex items-center gap-3">
                            <Banknote className="h-5 w-5 text-[#3F493F]" />
                            <div>
                                <p className="font-display text-[13px] font-bold text-[#181D18]">
                                    Pay Cash / UPI on Delivery
                                </p>
                                <p className="text-[11px] text-[#3F493F]">Pay when produce arrives</p>
                            </div>
                        </div>
                        <span
                            className={`h-4 w-4 rounded-full border-2 flex items-center justify-center ${
                                retryMethod === "COD" ? "border-[#005123]" : "border-[#C3C8C0]"
                            }`}
                        >
                            {retryMethod === "COD" && <span className="h-2 w-2 rounded-full bg-[#005123]" />}
                        </span>
                    </button>
                </div>
            </div>

            <div className="space-y-2.5 pt-2">
                <button
                    type="button"
                    disabled={retrying}
                    onClick={handleRetry}
                    className="flex w-full items-center justify-center gap-2 rounded-full bg-[#005123] py-3.5 font-display text-[14px] font-bold text-white shadow-md disabled:opacity-60 active:scale-[0.98] transition-transform"
                >
                    {retrying ? <Loader2 className="h-4 w-4 animate-spin" /> : <RotateCcw className="h-4 w-4" />}
                    <span>Retry Payment · ₹{totalAmt.toFixed(0)}</span>
                </button>
                <Link
                    href="/cart"
                    className="flex w-full items-center justify-center rounded-full border border-[#D5DCD2] bg-white py-3 font-display text-[13px] font-bold text-[#181D18]"
                >
                    Back to Cart
                </Link>
            </div>
        </div>
    );
}

export default function PaymentFailedPage() {
    return (
        <Suspense fallback={<div className="min-h-screen bg-[#F6FBF2]" />}>
            <PaymentFailedInner />
        </Suspense>
    );
}
