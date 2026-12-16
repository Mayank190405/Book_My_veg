"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
    ArrowLeft,
    Package,
    Heart,
    Wallet,
    ShoppingBag,
    LayoutGrid,
    MapPin,
    LogOut,
    ChevronRight,
    User,
    Award,
} from "lucide-react";
import { useUserStore } from "@/store/useUserStore";
import { useWishlistStore } from "@/store/useWishlistStore";
import { useCartStore } from "@/store/useCartStore";
import { logoutUser } from "@/lib/clientApi";
import { toast } from "sonner";

export default function AccountPage() {
    const router = useRouter();
    const user = useUserStore((s) => s.user);
    const hasHydrated = useUserStore((s) => s._hasHydrated);
    const selectedAddress = useUserStore((s) => s.selectedAddress);
    const savedCount = useWishlistStore((s) => s.items.length);
    const cartCount = useCartStore((s) => s.items.reduce((sum, i) => sum + i.quantity, 0));
    const [mounted, setMounted] = useState(false);

    useEffect(() => {
        setMounted(true);
    }, []);

    const isReady = mounted && hasHydrated;
    const initial = (isReady && user?.name?.[0] ? user.name[0] : "M").toUpperCase();

    const handleLogout = async () => {
        await logoutUser();
        toast.success("Signed out");
        router.push("/");
    };

    const menuItems = [
        {
            href: "/orders",
            title: "My Orders",
            subtitle: "Track live orders & reorder",
            Icon: Package,
        },
        {
            href: "/saved",
            title: "Saved Items",
            subtitle: `${isReady ? savedCount : 0} fresh favourites`,
            Icon: Heart,
        },
        {
            href: "/dues",
            title: "Settle Pending Dues",
            subtitle: "Pay pending bills via UPI",
            Icon: Wallet,
        },
        {
            href: "/cart",
            title: "Shopping Cart",
            subtitle: `${isReady ? cartCount : 0} items in basket`,
            Icon: ShoppingBag,
        },
        {
            href: "/categories",
            title: "All Categories",
            subtitle: "Browse fresh vegetables, fruits & dairy",
            Icon: LayoutGrid,
        },
    ];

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
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#D5DCD2] bg-white text-[#181D18] shadow-2xs active:scale-[0.94] transition-transform"
                    >
                        <ArrowLeft className="h-4 w-4" />
                    </button>
                    <div className="min-w-0">
                        <h1 className="font-display text-[19px] leading-[22px] font-extrabold text-[#181D18] truncate">
                            My Account
                        </h1>
                        <p className="text-[11px] font-medium text-[#3F493F]">
                            Book My Veg Nashik
                        </p>
                    </div>
                </div>

                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#005123] font-display text-[14px] font-bold text-white">
                    {initial}
                </div>
            </header>

            <div className="px-4 pt-4 pb-8 space-y-4">
                {!isReady ? (
                    <div className="h-32 rounded-3xl bg-white border border-[#E5EAE1] animate-pulse" />
                ) : !user ? (
                    <div className="rounded-3xl border border-[#E5EAE1] bg-white p-6 text-center space-y-3">
                        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#D6FAD7] text-[#005123]">
                            <User className="h-5 w-5" />
                        </div>
                        <h2 className="font-display text-[17px] font-bold text-[#181D18]">
                            Sign in to your account
                        </h2>
                        <p className="text-[12px] text-[#3F493F]">
                            Access your orders, saved addresses, pending dues, and fast checkout.
                        </p>
                        <Link
                            href="/login"
                            className="inline-flex items-center rounded-full bg-[#005123] px-6 py-2.5 font-display text-[13px] font-bold text-white"
                        >
                            Sign in with WhatsApp
                        </Link>
                    </div>
                ) : (
                    <>
                        {/* Profile Card */}
                        <section className="rounded-3xl bg-gradient-to-br from-[#005123] to-[#0E6B33] p-5 text-white shadow-sm space-y-3">
                            <div className="flex items-center justify-between gap-3">
                                <div className="flex items-center gap-3 min-w-0">
                                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white/15 font-display text-[18px] font-extrabold text-white">
                                        {initial}
                                    </div>
                                    <div className="min-w-0">
                                        <h2 className="font-display text-[18px] font-extrabold leading-tight truncate">
                                            {user.name || "Book My Veg Member"}
                                        </h2>
                                        <p className="text-[12px] text-emerald-100/90 tabular-nums">
                                            {user.phone}
                                        </p>
                                    </div>
                                </div>

                                {user.customerTier && (
                                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white/15 px-2.5 py-1 font-display text-[11px] font-bold text-emerald-50">
                                        <Award className="h-3.5 w-3.5" />
                                        {user.customerTier}
                                    </span>
                                )}
                            </div>

                            {selectedAddress?.fullAddress && (
                                <div className="flex items-start gap-2 rounded-2xl bg-white/10 px-3 py-2 text-[11px] text-emerald-50">
                                    <MapPin className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                                    <span className="line-clamp-2">
                                        {selectedAddress.type || "HOME"} · {selectedAddress.fullAddress}
                                    </span>
                                </div>
                            )}
                        </section>

                        {/* Quick Menu */}
                        <section className="overflow-hidden rounded-2xl border border-[#E5EAE1] bg-white divide-y divide-[#E5EAE1]">
                            {menuItems.map(({ href, title, subtitle, Icon }) => (
                                <Link
                                    key={href}
                                    href={href}
                                    className="flex items-center justify-between gap-3 px-4 py-3.5 hover:bg-[#F6FBF2] active:scale-[0.99] transition-all"
                                >
                                    <div className="flex items-center gap-3 min-w-0">
                                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#D6FAD7] text-[#005123]">
                                            <Icon className="h-4 w-4" />
                                        </div>
                                        <div className="min-w-0">
                                            <p className="font-display text-[13px] font-bold text-[#181D18]">
                                                {title}
                                            </p>
                                            <p className="text-[11px] text-[#3F493F] truncate">
                                                {subtitle}
                                            </p>
                                        </div>
                                    </div>
                                    <ChevronRight className="h-4 w-4 text-[#6F7A6F] shrink-0" />
                                </Link>
                            ))}
                        </section>

                        {/* Sign Out */}
                        <button
                            type="button"
                            onClick={handleLogout}
                            className="w-full flex items-center justify-center gap-2 rounded-full border border-[#F5C2C2] bg-white py-3 font-display text-[13px] font-bold text-[#BA1A1A] active:scale-[0.98] transition-transform"
                        >
                            <LogOut className="h-4 w-4" />
                            <span>Sign out</span>
                        </button>
                    </>
                )}
            </div>
        </div>
    );
}
