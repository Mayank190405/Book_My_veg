"use client";

import { useEffect, useState } from "react";
import { X, QrCode, Smartphone, ShieldCheck, Loader2, ArrowRight } from "lucide-react";
import { fetchPaymentStatus, initiateSeamlessUpi } from "@/lib/clientApi";
import { toast } from "sonner";

export default function SeamlessUpiSheet({
    open,
    orderId,
    amount,
    upiUri: initialUpiUri,
    paymentLink,
    isDirectVpa,
    seamlessError,
    onSuccess,
    onClose,
}: {
    open: boolean;
    orderId: string | null;
    amount: number;
    upiUri: string | null;
    paymentLink?: string | null;
    isDirectVpa?: boolean;
    seamlessError?: string | null;
    onSuccess: (orderId: string) => void;
    onClose: () => void;
}) {
    const [upiUri, setUpiUri] = useState<string | null>(initialUpiUri);
    const [tab, setTab] = useState<"qr" | "vpa">("qr");
    const [vpa, setVpa] = useState("");
    const [sendingCollect, setSendingCollect] = useState(false);
    const [collectSent, setCollectSent] = useState(false);

    useEffect(() => {
        setUpiUri(initialUpiUri);
        setCollectSent(false);
    }, [initialUpiUri, orderId]);

    // Poll payment status every 3s while sheet is open
    useEffect(() => {
        if (!open || !orderId) return;
        const interval = setInterval(async () => {
            try {
                const status = await fetchPaymentStatus(orderId);
                if (
                    status?.isPaid ||
                    status?.paymentStatus === "PAID" ||
                    status?.paymentStatus === "SUCCESS"
                ) {
                    clearInterval(interval);
                    onSuccess(orderId);
                }
            } catch {
                // Ignore transient polling errors
            }
        }, 3000);
        return () => clearInterval(interval);
    }, [open, orderId, onSuccess]);

    if (!open || !orderId) return null;

    const handleSendCollect = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!vpa.trim() || !vpa.includes("@")) {
            toast.error("Enter a valid UPI ID (e.g. name@okicici)");
            return;
        }
        setSendingCollect(true);
        try {
            const res = await initiateSeamlessUpi(orderId, {
                mode: "COLLECT",
                upiId: vpa.trim(),
            });
            if (res.seamless) {
                setCollectSent(true);
                toast.success(`UPI request sent to ${vpa.trim()}`);
            } else {
                toast.error(res.message || "Collect mode unavailable right now");
            }
        } catch (err: unknown) {
            toast.error(err instanceof Error ? err.message : "Failed to send UPI request");
        } finally {
            setSendingCollect(false);
        }
    };

    const qrImageUrl = upiUri
        ? `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(upiUri)}`
        : null;

    return (
        <div
            role="dialog"
            aria-modal="true"
            aria-label="Pay via UPI"
            className="fixed inset-0 z-50 flex flex-col justify-end bg-black/55 backdrop-blur-[2px] bmv-fade-in"
            onClick={onClose}
        >
            <div className="mb-3 flex justify-center">
                <button
                    type="button"
                    onClick={onClose}
                    aria-label="Close UPI payment"
                    className="flex h-10 w-10 items-center justify-center rounded-full bg-[#181D18]/90 text-white shadow-lg border border-white/20"
                >
                    <X className="h-4 w-4" />
                </button>
            </div>

            <div
                className="mx-auto w-full max-w-[430px] sm:max-w-lg rounded-t-3xl bg-[#F6FBF2] px-5 pt-5 pb-6 shadow-2xl bmv-sheet-up space-y-4"
                style={{ paddingBottom: "max(24px, env(safe-area-inset-bottom))" }}
                onClick={(e) => e.stopPropagation()}
            >
                <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                        <img src="/logo.png" alt="Book My Veg" className="h-9 w-9 rounded-xl object-contain bg-white p-1 border border-[#E5EAE1]" />
                        <div>
                            <h2 className="font-display text-[17px] font-extrabold text-[#181D18]">
                                Pay ₹{amount.toFixed(0)} via UPI
                            </h2>
                            <p className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#005123]">
                                <ShieldCheck className="h-3.5 w-3.5" /> Book My Veg Verified Checkout
                            </p>
                        </div>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#D6FAD7] px-2.5 py-1 text-[10px] font-bold text-[#005123]">
                        <Loader2 className="h-3 w-3 animate-spin" /> Waiting
                    </span>
                </div>

                {/* Mode Switch */}
                <div className="grid grid-cols-2 gap-2 rounded-full bg-[#E7F3EA] p-1">
                    <button
                        type="button"
                        onClick={() => setTab("qr")}
                        className={`rounded-full py-2 font-display text-[12px] font-bold flex items-center justify-center gap-1.5 transition-all ${
                            tab === "qr" ? "bg-[#005123] text-white shadow-xs" : "text-[#181D18]"
                        }`}
                    >
                        <QrCode className="h-3.5 w-3.5" />
                        <span>Scan QR / App</span>
                    </button>
                    <button
                        type="button"
                        onClick={() => setTab("vpa")}
                        className={`rounded-full py-2 font-display text-[12px] font-bold flex items-center justify-center gap-1.5 transition-all ${
                            tab === "vpa" ? "bg-[#005123] text-white shadow-xs" : "text-[#181D18]"
                        }`}
                    >
                        <Smartphone className="h-3.5 w-3.5" />
                        <span>Enter UPI ID</span>
                    </button>
                </div>

                {tab === "qr" ? (
                    <div className="rounded-2xl border border-[#E5EAE1] bg-white p-4 text-center space-y-3">
                        {qrImageUrl ? (
                            <>
                                <img
                                    src={qrImageUrl}
                                    alt="Scan UPI QR code"
                                    className="mx-auto h-44 w-44 rounded-xl border border-[#E5EAE1] p-2 bg-white"
                                />
                                <p className="text-[11px] text-[#3F493F]">
                                    Scan with GPay, PhonePe, Paytm, or BHIM
                                </p>
                                {upiUri && (
                                    <div className="space-y-2.5 pt-1">
                                        <a
                                            href={upiUri}
                                            className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#005123] py-3 font-display text-[13px] font-bold text-white shadow-sm"
                                        >
                                            <span>Open UPI App</span>
                                            <ArrowRight className="h-4 w-4" />
                                        </a>
                                        <div className="grid grid-cols-4 gap-1.5">
                                            {[
                                                { label: "GPay", scheme: "tez://upi/pay?" },
                                                { label: "PhonePe", scheme: "phonepe://pay?" },
                                                { label: "Paytm", scheme: "paytmmp://pay?" },
                                                { label: "BHIM", scheme: "upi://pay?" },
                                            ].map((app) => {
                                                const query = upiUri.includes("?")
                                                    ? upiUri.split("?")[1]
                                                    : "";
                                                return (
                                                    <a
                                                        key={app.label}
                                                        href={query ? `${app.scheme}${query}` : upiUri}
                                                        className="rounded-xl border border-[#D5DCD2] bg-[#F6FBF2] py-2 text-center font-display text-[11px] font-bold text-[#181D18] hover:border-[#005123]"
                                                    >
                                                        {app.label}
                                                    </a>
                                                );
                                            })}
                                        </div>
                                        {isDirectVpa && (
                                            <p className="text-[11px] text-[#3F493F]">
                                                Direct Merchant UPI — share screenshot or order ID with the store if needed.
                                            </p>
                                        )}
                                        {paymentLink && (
                                            <a
                                                href={paymentLink}
                                                className="inline-flex w-full items-center justify-center rounded-full border border-[#D5DCD2] bg-[#F6FBF2] py-2.5 font-display text-[12px] font-semibold text-[#181D18]"
                                            >
                                                Pay via Easebuzz UPI
                                            </a>
                                        )}
                                    </div>
                                )}
                            </>
                        ) : (
                            <div className="py-4 space-y-3">
                                <p className="text-[12px] text-[#3F493F]">
                                    {seamlessError || "Use the Enter UPI ID tab or Easebuzz UPI below to complete payment."}
                                </p>
                                <div className="flex flex-col gap-2">
                                    {paymentLink && (
                                        <a
                                            href={paymentLink}
                                            className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#005123] py-2.5 font-display text-[13px] font-bold text-white shadow-sm"
                                        >
                                            <span>Pay via Easebuzz UPI</span>
                                            <ArrowRight className="h-4 w-4" />
                                        </a>
                                    )}
                                    <button
                                        type="button"
                                        onClick={() => setTab("vpa")}
                                        className={`inline-flex w-full items-center justify-center gap-2 rounded-full py-2.5 font-display text-[13px] font-bold ${
                                            paymentLink
                                                ? "border border-[#D5DCD2] bg-[#F6FBF2] text-[#181D18]"
                                                : "bg-[#005123] text-white shadow-sm"
                                        }`}
                                    >
                                        <span>Pay with UPI ID</span>
                                        <ArrowRight className="h-4 w-4" />
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                ) : (
                    <form
                        onSubmit={handleSendCollect}
                        className="rounded-2xl border border-[#E5EAE1] bg-white p-4 space-y-3"
                    >
                        <label className="block space-y-1.5">
                            <span className="font-display text-[12px] font-bold text-[#181D18]">
                                Your UPI ID / VPA
                            </span>
                            <input
                                type="text"
                                value={vpa}
                                onChange={(e) => setVpa(e.target.value)}
                                placeholder="e.g. name@okaxis or 98XXXXXXXX@ybl"
                                className="w-full rounded-xl border border-[#D5DCD2] bg-[#F6FBF2] px-3.5 py-2.5 text-[16px] text-[#181D18] placeholder:text-[#6F7A6F] outline-none focus:border-[#005123]"
                            />
                        </label>
                        {collectSent && (
                            <p className="rounded-xl bg-[#D6FAD7] px-3 py-2 text-[11px] font-semibold text-[#005123]">
                                Approve the payment notification in your UPI app. This screen will confirm automatically.
                            </p>
                        )}
                        <button
                            type="submit"
                            disabled={sendingCollect}
                            className="w-full rounded-full bg-[#005123] py-3 font-display text-[13px] font-bold text-white disabled:opacity-60"
                        >
                            {sendingCollect ? "Sending Request..." : `Pay ₹${amount.toFixed(0)}`}
                        </button>
                    </form>
                )}
            </div>
        </div>
    );
}
