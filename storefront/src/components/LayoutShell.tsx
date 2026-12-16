"use client";

import { usePathname } from "next/navigation";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import MobileBottomNav from "@/components/MobileBottomNav";

const FULLSCREEN_ROUTES = ["/login", "/auth", "/onboarding", "/admin"];

export default function LayoutShell({ children }: { children: React.ReactNode }) {
    const pathname = usePathname();
    const isFullscreen = FULLSCREEN_ROUTES.some((r) => pathname?.startsWith(r));
    const isProductDetail = pathname?.startsWith("/products/") && pathname !== "/products";
    const isOrderDetail = pathname?.startsWith("/orders/") && pathname !== "/orders";
    const isPaymentPage = pathname?.startsWith("/payment/");
    const hideBottomNav =
        isProductDetail ||
        isOrderDetail ||
        isPaymentPage ||
        pathname === "/cart" ||
        pathname === "/checkout" ||
        pathname === "/dues";
    const isAppShell =
        pathname === "/" ||
        pathname === "/categories" ||
        pathname === "/search" ||
        pathname === "/saved" ||
        pathname === "/cart" ||
        pathname === "/checkout" ||
        pathname === "/orders" ||
        pathname === "/reorder" ||
        pathname === "/dues" ||
        pathname === "/account" ||
        isOrderDetail ||
        isPaymentPage ||
        pathname?.startsWith("/category/") ||
        isProductDetail;

    if (isFullscreen) {
        return <main className="min-h-screen bg-[#F6FBF2]">{children}</main>;
    }

    if (isAppShell) {
        return (
            <div className={`min-h-screen bg-[#F6FBF2] ${hideBottomNav ? "pb-24" : "pb-28"}`}>
                <main className="mx-auto w-full max-w-[430px] sm:max-w-6xl">{children}</main>
                {!hideBottomNav && <MobileBottomNav />}
            </div>
        );
    }

    return (
        <div className="min-h-screen flex flex-col pb-24 sm:pb-0">
            <SiteHeader />
            <main className="flex-1">{children}</main>
            <SiteFooter />
            <div className="sm:hidden">
                <MobileBottomNav />
            </div>
        </div>
    );
}
