"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowLeft, Check, QrCode, ArrowRight, Loader2, CheckCircle2 } from "lucide-react";
import { CustomerOrder, fetchCustomerDues, initiatePayDue } from "@/lib/clientApi";
import { useUserStore } from "@/store/useUserStore";
import { toast } from "sonner";

export default function SettleDuesPage() {
    const router = useRouter();
    const user = useUserStore((s) => s.user);
    const hasHydrated = useUserStore((s) => s._hasHydrated);

    const [dues, setDues] = useState<CustomerOrder[]>([]);
    const [selectedIds, setSelectedIds] = useState<string[]>([]);
    const [loading, setLoading] = useState(true);
    const [paying, setPaying] = useState(false);

    useEffect(() => {
        if (!hasHydrated) return;
        if (!user?.id) {
            setLoading(false);
            return;
        }
        fetchCustomerDues(user.id)
            .then((res) => {
                const list = res?.dues || res?.orders || [];
                setDues(list);
                setSelectedIds(list.map((d) => d.id));
            })
            .catch(() => setDues([]))
            .finally(() => setLoading(false));
    }, [hasHydrated, user?.id]);

    const toggleBill = (id: string) => {
        setSelectedIds((prev) =>
            prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
        );
    };

    const selectedTotal = dues
        .filter((d) => selectedIds.includes(d.id))
        .reduce((s, d) => s + Number(d.totalAmount || 0), 0);

    const handlePayNow = async () => {
        if (!user?.id || selectedIds.length === 0 || selectedTotal <= 0) return;
        setPaying(true);
        try {
            const res = await initiatePayDue({
                customerId: user.id,
                orderIds: selectedIds,
                amount: selectedTotal,
            });
            if (res?.paymentLink) {
                window.location.href = res.paymentLink;
                return;
            }
            toast.success("UPI payment initiated");
        } catch (err: unknown) {
            toast.error(err instanceof Error ? err.message : "Failed to initiate dues payment");
        } finally {
            setPaying(false);
        }
    };

    return (
        <div className="w-full overflow-x-clip bg-[#F6FBF2] text-[#181D18] bmv-page-enter">
            {/* Header */}
            <header className="sticky top-0 z-30 flex items-center justify-between gap-2.5 bg-[#F6FBF2]/95 backdrop-blur-md px-4 py-3.5 border-b border-[#E5EAE1]">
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
                            Settle Pending Dues
                        </h1>
                        <p className="text-[11px] font-medium text-[#3F493F]">Book My Veg Account</p>
                    </div>
                </div>
                <img src="/logo.png" alt="Book My Veg" className="h-8 w-8 rounded-lg object-contain" />
            </header>

            <div className="px-4 pt-4 pb-8 space-y-5">
                {/* Balance Banner Card */}
                <div className="rounded-3xl bg-gradient-to-br from-[#005123] to-[#0E6B33] p-5 text-white shadow-md">
                    <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-100/90">
                            Total Payable Balance
                        </span>
                        <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold">
                            {dues.length} {dues.length === 1 ? "invoice" : "invoices"}
                        </span>
                    </div>
                    <div className="mt-2 flex items-baseline justify-between gap-2">
                        <span className="font-display text-[32px] font-extrabold tabular-nums leading-none">
                            ₹{selectedTotal.toFixed(0)}
                        </span>
                        <span className="font-display text-[13px] font-semibold text-emerald-50 truncate">
                            {user?.name || "Customer"}
                        </span>
                    </div>
                    {user?.phone && (
                        <p className="mt-2 text-[11px] text-emerald-100/85">
                            Linked mobile: {user.phone}
                        </p>
                    )}
                </div>

                {!user ? (
                    <div className="rounded-2xl border border-[#E5EAE1] bg-white p-6 text-center">
                        <p className="font-display text-[14px] font-bold text-[#181D18]">
                            Sign in to view pending dues
                        </p>
                        <Link
                            href="/login"
                            className="mt-3 inline-flex items-center rounded-full bg-[#005123] px-5 py-2 font-display text-[12px] font-bold text-white"
                        >
                            Sign in with WhatsApp
                        </Link>
                    </div>
                ) : loading ? (
                    <div className="flex justify-center py-8">
                        <Loader2 className="h-6 w-6 animate-spin text-[#005123]" />
                    </div>
                ) : dues.length === 0 ? (
                    <div className="rounded-2xl border border-[#E5EAE1] bg-white p-8 text-center">
                        <CheckCircle2 className="mx-auto h-10 w-10 text-[#005123]" />
                        <h2 className="mt-2 font-display text-[15px] font-bold text-[#181D18]">
                            All dues settled!
                        </h2>
                        <p className="mt-1 text-[12px] text-[#3F493F]">
                            You have no pending bills on your account.
                        </p>
                    </div>
                ) : (
                    <>
                        {/* Pending Bills */}
                        <section className="space-y-2.5">
                            <div className="flex items-center justify-between">
                                <h2 className="font-display text-[14px] font-bold text-[#181D18]">
                                    Pending Produce Bills
                                </h2>
                                <span className="text-[11px] font-semibold text-[#005123]">
                                    Select to pay
                                </span>
                            </div>

                            {dues.map((bill) => {
                                const checked = selectedIds.includes(bill.id);
                                const ref = bill.orderNumber || `#${bill.id.slice(0, 6).toUpperCase()}`;
                                const dateStr = new Date(bill.createdAt).toLocaleDateString("en-IN", {
                                    day: "2-digit",
                                    month: "short",
                                });
                                return (
                                    <button
                                        key={bill.id}
                                        type="button"
                                        onClick={() => toggleBill(bill.id)}
                                        className={`w-full flex items-center justify-between gap-3 rounded-2xl border p-3.5 text-left transition-all ${
                                            checked
                                                ? "border-[#005123] bg-white ring-1 ring-[#005123]"
                                                : "border-[#E5EAE1] bg-white/70"
                                        }`}
                                    >
                                        <div className="flex items-center gap-3 min-w-0">
                                            <span
                                                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${
                                                    checked
                                                        ? "bg-[#005123] text-white"
                                                        : "border border-[#C3C8C0] bg-white"
                                                }`}
                                            >
                                                {checked && <Check className="h-3 w-3" strokeWidth={3} />}
                                            </span>
                                            <div className="min-w-0">
                                                <div className="flex items-center gap-2">
                                                    <span className="font-display text-[13px] font-bold text-[#181D18]">
                                                        {ref}
                                                    </span>
                                                    <span className="rounded-full bg-[#FFF1E0] px-2 py-0.5 text-[10px] font-bold text-[#9A4300]">
                                                        Due
                                                    </span>
                                                </div>
                                                <p className="text-[11px] text-[#3F493F] truncate">
                                                    {dateStr} · {bill.items?.length || 1} items
                                                </p>
                                            </div>
                                        </div>
                                        <span className="font-display text-[15px] font-extrabold text-[#181D18] tabular-nums">
                                            ₹{Number(bill.totalAmount || 0).toFixed(0)}
                                        </span>
                                    </button>
                                );
                            })}
                        </section>

                        {/* UPI-only Payment Method */}
                        <section className="space-y-2.5">
                            <h2 className="font-display text-[14px] font-bold text-[#181D18]">
                                Payment Method (UPI Only)
                            </h2>
                            <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#005123] bg-[#F1FAF2] p-3.5 ring-1 ring-[#005123]">
                                <div className="flex items-center gap-3">
                                    <QrCode className="h-5 w-5 text-[#005123]" />
                                    <div>
                                        <p className="font-display text-[13px] font-bold text-[#181D18]">
                                            UPI (GPay, PhonePe, Paytm, BHIM)
                                        </p>
                                        <p className="text-[11px] text-[#005123] font-medium">
                                            Instant confirmation · Zero fee
                                        </p>
                                    </div>
                                </div>
                                <span className="h-4 w-4 rounded-full border-2 border-[#005123] flex items-center justify-center">
                                    <span className="h-2 w-2 rounded-full bg-[#005123]" />
                                </span>
                            </div>
                        </section>
                    </>
                )}
            </div>

            {selectedTotal > 0 && (
                <div
                    className="fixed inset-x-0 bottom-0 z-40 border-t border-[#E5EAE1] bg-white/95 backdrop-blur-md px-4 py-3"
                    style={{ paddingBottom: "max(12px, env(safe-area-inset-bottom))" }}
                >
                    <button
                        type="button"
                        disabled={paying}
                        onClick={handlePayNow}
                        className="mx-auto flex w-full max-w-[430px] sm:max-w-lg items-center justify-between rounded-full bg-[#005123] px-5 py-3.5 text-white shadow-lg disabled:opacity-60 active:scale-[0.98] transition-transform"
                    >
                        <div className="text-left">
                            <p className="font-display text-[18px] font-extrabold leading-none tabular-nums">
                                ₹{selectedTotal.toFixed(0)}
                            </p>
                            <p className="mt-0.5 text-[10px] text-emerald-100/90">
                                {selectedIds.length} {selectedIds.length === 1 ? "invoice" : "invoices"} selected
                            </p>
                        </div>
                        <span className="inline-flex items-center gap-1.5 font-display text-[14px] font-bold">
                            {paying ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                                <>
                                    <span>Pay Now</span>
                                    <ArrowRight className="h-4 w-4" />
                                </>
                            )}
                        </span>
                    </button>
                </div>
            )}
        </div>
    );
}
