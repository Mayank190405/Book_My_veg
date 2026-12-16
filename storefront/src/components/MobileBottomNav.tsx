"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import React, { useEffect, useRef, useState } from "react";
import { Home, RotateCcw, LayoutGrid, ShoppingCart, User, ArrowRight } from "lucide-react";
import { useCartStore } from "@/store/useCartStore";
import { useUserStore } from "@/store/useUserStore";
import CartDrawer from "@/components/CartDrawer";

export default function MobileBottomNav() {
    const pathname = usePathname();
    const router = useRouter();
    const items = useCartStore((s) => s.items);
    const user = useUserStore((s) => s.user);
    const hasHydrated = useUserStore((s) => s._hasHydrated);
    const [mounted, setMounted] = useState(false);

    useEffect(() => {
        setMounted(true);
    }, []);
    const totalQty = items.reduce((sum, i) => sum + i.quantity, 0);
    const totalAmt = items.reduce((sum, i) => sum + i.price * i.quantity, 0);

    const [activeVisualIdx, setActiveVisualIdx] = useState<number | null>(null);
    const [isDragging, setIsDragging] = useState(false);
    const [hoverIndex, setHoverIndex] = useState<number | null>(null);
    const [cartOpen, setCartOpen] = useState(false);
    const [cartExpanded, setCartExpanded] = useState(false);
    const prevQtyRef = useRef(0);

    useEffect(() => {
        if (totalQty > prevQtyRef.current) {
            setCartExpanded(true);
            const timer = setTimeout(() => setCartExpanded(false), 2200);
            prevQtyRef.current = totalQty;
            return () => clearTimeout(timer);
        }
        prevQtyRef.current = totalQty;
        if (totalQty === 0) setCartExpanded(false);
    }, [totalQty]);

    const trackRef = useRef<HTMLDivElement | null>(null);
    const lensRef = useRef<HTMLDivElement | null>(null);
    const sheenRef = useRef<HTMLDivElement | null>(null);
    const rafRef = useRef<number | null>(null);

    const dragStartX = useRef<number | null>(null);
    const didSwipeRef = useRef(false);
    const currentIndexFloatRef = useRef<number>(0);

    const accountHref = mounted && hasHydrated && user ? "/account" : "/login";

    const tabs = [
        { href: "/", label: "Home", Icon: Home, active: pathname === "/" },
        { href: "/reorder", label: "Reorder", Icon: RotateCcw, active: pathname === "/reorder" || pathname === "/orders" },
        { href: "/categories", label: "Categories", Icon: LayoutGrid, active: pathname?.startsWith("/categor") },
        { href: accountHref, label: "Account", Icon: User, active: pathname === "/account" || pathname === "/login" },
    ];

    const routeActiveIndex = Math.max(0, tabs.findIndex((t) => t.active));
    const highlightedIndex = activeVisualIdx !== null ? activeVisualIdx : routeActiveIndex;

    // Sync lens position smoothly whenever route changes (and not actively dragging)
    useEffect(() => {
        if (isDragging) return;
        currentIndexFloatRef.current = routeActiveIndex;
        if (lensRef.current) {
            lensRef.current.style.transition = "transform 360ms cubic-bezier(0.16, 1, 0.3, 1)";
            lensRef.current.style.transform = `translate3d(${routeActiveIndex * 100}%, 0, 0)`;
        }
    }, [routeActiveIndex, isDragging]);

    const updateLensGPU = (floatIdx: number, immediate: boolean) => {
        if (!lensRef.current) return;
        lensRef.current.style.transition = immediate
            ? "none"
            : "transform 360ms cubic-bezier(0.16, 1, 0.3, 1)";
        lensRef.current.style.transform = `translate3d(${floatIdx * 100}%, 0, 0)`;
    };

    const getContinuousIndex = (clientX: number): number => {
        const rect = trackRef.current?.getBoundingClientRect();
        if (!rect || rect.width <= 0) return routeActiveIndex;
        const tabWidth = rect.width / tabs.length;
        const relX = clientX - rect.left;
        const raw = (relX - tabWidth / 2) / tabWidth;
        return Math.max(0, Math.min(tabs.length - 1, raw));
    };

    const handlePointerDown = (e: React.PointerEvent<HTMLElement>) => {
        dragStartX.current = e.clientX;
        didSwipeRef.current = false;
    };

    const handlePointerMove = (e: React.PointerEvent<HTMLElement>) => {
        const clientX = e.clientX;
        const navEl = e.currentTarget;
        const pointerId = e.pointerId;
        const trackRect = trackRef.current?.getBoundingClientRect();

        if (rafRef.current) cancelAnimationFrame(rafRef.current);
        rafRef.current = requestAnimationFrame(() => {
            if (sheenRef.current && trackRect) {
                const x = clientX - trackRect.left - 60;
                sheenRef.current.style.opacity = "1";
                sheenRef.current.style.transform = `translate3d(${x}px, 0, 0)`;
            }

            if (dragStartX.current !== null && Math.abs(clientX - dragStartX.current) > 8) {
                if (!didSwipeRef.current) {
                    didSwipeRef.current = true;
                    setIsDragging(true);
                    try {
                        navEl.setPointerCapture(pointerId);
                    } catch {
                        // ignore if synthetic
                    }
                }
                const nextFloat = getContinuousIndex(clientX);
                currentIndexFloatRef.current = nextFloat;
                updateLensGPU(nextFloat, true);

                const rounded = Math.round(nextFloat);
                setActiveVisualIdx((prev) => (prev === rounded ? prev : rounded));
            }
        });
    };

    const handlePointerEnd = (e: React.PointerEvent<HTMLElement>) => {
        if (rafRef.current) cancelAnimationFrame(rafRef.current);
        try {
            if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                e.currentTarget.releasePointerCapture(e.pointerId);
            }
        } catch {
            // ignore
        }

        if (didSwipeRef.current) {
            const targetIdx = Math.round(currentIndexFloatRef.current);
            updateLensGPU(targetIdx, false);
            const target = tabs[targetIdx];
            if (target && targetIdx !== routeActiveIndex) {
                router.push(target.href);
            }
        }

        dragStartX.current = null;
        setIsDragging(false);
        setActiveVisualIdx(null);
        setTimeout(() => {
            didSwipeRef.current = false;
        }, 50);
    };

    return (
        <>
        <div
            className="fixed inset-x-0 z-40 pointer-events-none flex flex-col items-center px-3"
            style={{ bottom: "max(16px, env(safe-area-inset-bottom))" }}
        >
            <div className="w-full max-w-[520px] pointer-events-auto flex flex-col items-center">
                {/* Floating Cart Summary Pill (smoothly compresses after adding) */}
                {totalQty > 0 && (
                    <button
                        type="button"
                        onClick={() => setCartOpen(true)}
                        className={`mb-2.5 w-full overflow-hidden rounded-full bg-[#005123]/92 backdrop-blur-md border border-white/25 text-white shadow-[0_10px_28px_-6px_rgba(0,81,35,0.45)] flex items-center justify-between transition-[max-width,padding] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.97] bmv-cart-pop ${
                            cartExpanded
                                ? "max-w-[520px] px-4 py-2"
                                : "max-w-[178px] px-3.5 py-1.5"
                        }`}
                    >
                        <div className="flex items-center gap-2.5 min-w-0">
                            <div
                                className={`shrink-0 transition-[padding,border-color] duration-400 ${
                                    cartExpanded ? "border-r border-white/20 pr-3" : "pr-0 border-r-0"
                                }`}
                            >
                                <p className="font-display text-[12px] font-semibold leading-tight whitespace-nowrap tabular-nums">
                                    {totalQty} {totalQty === 1 ? "item" : "items"}
                                </p>
                                <p
                                    className={`text-[10px] text-emerald-100/85 whitespace-nowrap overflow-hidden transition-[max-height,opacity] duration-300 ${
                                        cartExpanded ? "max-h-4 opacity-100" : "max-h-0 opacity-0"
                                    }`}
                                >
                                    Items subtotal
                                </p>
                            </div>
                            <span
                                className={`font-display font-bold tabular-nums whitespace-nowrap transition-[font-size] duration-300 ${
                                    cartExpanded ? "text-[16px]" : "text-[13px]"
                                }`}
                            >
                                ₹{totalAmt.toLocaleString("en-IN", { maximumFractionDigits: 0 })}
                            </span>
                        </div>
                        <span
                            className={`inline-flex shrink-0 items-center gap-1 rounded-full font-display text-[12px] font-semibold text-white transition-all duration-300 ${
                                cartExpanded ? "bg-white/15 px-3.5 py-1.5" : "bg-transparent px-0 py-0.5"
                            }`}
                        >
                            <span
                                className={`overflow-hidden whitespace-nowrap transition-[max-width,opacity] duration-400 ${
                                    cartExpanded ? "max-w-[80px] opacity-100" : "max-w-0 opacity-0"
                                }`}
                            >
                                View cart
                            </span>
                            <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                        </span>
                    </button>
                )}

                {/* iOS 26 Liquid Glass Row */}
                <div className="w-full flex items-center gap-2.5">
                    <nav
                        aria-label="Primary navigation"
                        onPointerDown={handlePointerDown}
                        onPointerMove={handlePointerMove}
                        onPointerUp={handlePointerEnd}
                        onPointerCancel={handlePointerEnd}
                        onPointerLeave={() => {
                            setHoverIndex(null);
                            if (sheenRef.current) sheenRef.current.style.opacity = "0";
                        }}
                        style={{
                            touchAction: "pan-y",
                            background:
                                "linear-gradient(180deg, rgba(255, 255, 255, 0.42) 0%, rgba(232, 244, 236, 0.28) 100%)",
                            backdropFilter: "blur(14px) saturate(165%)",
                            WebkitBackdropFilter: "blur(14px) saturate(165%)",
                            transform: "translateZ(0)",
                            willChange: "transform",
                            boxShadow:
                                "inset 0 1.5px 1px rgba(255,255,255,0.88), inset 0 -1px 2px rgba(0,0,0,0.06), 0 12px 30px -8px rgba(0,30,15,0.24)",
                        }}
                        className="relative flex-1 h-[64px] overflow-hidden rounded-full px-1.5 select-none border border-white/65 ring-1 ring-black/[0.06]"
                    >
                        {/* Top Specular Rim */}
                        <div
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-x-5 top-0 h-[1.5px] rounded-full bg-gradient-to-r from-transparent via-white to-transparent opacity-90"
                        />

                        {/* GPU-accelerated Specular Sheen */}
                        <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-full">
                            <div
                                ref={sheenRef}
                                aria-hidden="true"
                                style={{
                                    width: "120px",
                                    height: "100%",
                                    opacity: 0,
                                    willChange: "transform, opacity",
                                    background:
                                        "radial-gradient(60px circle at 50% 50%, rgba(255,255,255,0.55), transparent 72%)",
                                }}
                                className="transition-opacity duration-200"
                            />
                        </div>

                        <div ref={trackRef} className="relative h-full w-full grid grid-cols-4 items-center">
                            {/* Hover Glass Pill */}
                            {hoverIndex !== null && hoverIndex !== highlightedIndex && !isDragging && (
                                <div
                                    aria-hidden="true"
                                    style={{
                                        width: "25%",
                                        transform: `translate3d(${hoverIndex * 100}%, 0, 0)`,
                                        willChange: "transform",
                                    }}
                                    className="pointer-events-none absolute inset-y-1 left-0 px-0.5 transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)]"
                                >
                                    <div
                                        style={{
                                            background: "rgba(255, 255, 255, 0.36)",
                                            boxShadow: "inset 0 1px 1px rgba(255,255,255,0.9)",
                                        }}
                                        className="h-full w-full rounded-full border border-white/75"
                                    />
                                </div>
                            )}

                            {/* 120fps GPU-Driven 3D Water-Droplet Refractive Lens */}
                            <div
                                ref={lensRef}
                                aria-hidden="true"
                                style={{
                                    width: "25%",
                                    transform: `translate3d(${routeActiveIndex * 100}%, 0, 0)`,
                                    willChange: "transform",
                                }}
                                className="pointer-events-none absolute inset-y-1 left-0 px-0.5 z-10"
                            >
                                <div
                                    style={{
                                        background:
                                            "radial-gradient(120% 90% at 50% 10%, rgba(255,255,255,0.68) 0%, rgba(255,255,255,0.20) 55%, rgba(214,250,215,0.48) 100%)",
                                        boxShadow:
                                            "inset 0 2px 3px rgba(255,255,255,0.95), inset 0 -2px 4px rgba(0,81,35,0.22), inset 2px 0 3px rgba(130,220,255,0.35), inset -2px 0 3px rgba(255,255,255,0.55), 0 4px 12px -2px rgba(0,30,15,0.18)",
                                    }}
                                    className={`relative h-full w-full rounded-full border border-white/90 transition-transform duration-150 ${
                                        isDragging ? "scale-[1.03]" : "scale-100"
                                    }`}
                                >
                                    <div className="pointer-events-none absolute inset-x-3 top-1 h-[4px] rounded-full bg-gradient-to-b from-white/90 to-transparent" />
                                    <div className="pointer-events-none absolute inset-x-4 bottom-1 h-[3px] rounded-full bg-gradient-to-t from-white/80 to-transparent" />
                                </div>
                            </div>

                            {tabs.map(({ href, label, Icon }, idx) => {
                                const isHighlighted = idx === highlightedIndex;
                                const isHovered = idx === hoverIndex && !isHighlighted;
                                return (
                                    <Link
                                        key={label}
                                        href={href}
                                        onPointerEnter={() => setHoverIndex(idx)}
                                        onClick={(e) => {
                                            if (didSwipeRef.current) e.preventDefault();
                                        }}
                                        aria-current={idx === routeActiveIndex ? "page" : undefined}
                                        className="relative z-20 flex h-full flex-col items-center justify-center gap-0.5 text-center select-none"
                                    >
                                        <Icon
                                            className={`h-[21px] w-[21px] transition-transform duration-150 ${
                                                isHighlighted
                                                    ? "text-[#005123] scale-[1.06]"
                                                    : isHovered
                                                    ? "text-[#181D18] scale-[1.05]"
                                                    : "text-[#181D18]/75"
                                            }`}
                                            strokeWidth={isHighlighted ? 2.2 : 1.75}
                                        />
                                        <span
                                            className={`font-display text-[11px] leading-none mt-0.5 ${
                                                isHighlighted
                                                    ? "font-semibold text-[#005123]"
                                                    : isHovered
                                                    ? "font-medium text-[#181D18]"
                                                    : "font-medium text-[#181D18]/75"
                                            }`}
                                        >
                                            {label}
                                        </span>
                                    </Link>
                                );
                            })}
                        </div>
                    </nav>

                    {/* Detached Circular Liquid Glass Cart Orb */}
                    <button
                        type="button"
                        onClick={() => setCartOpen(true)}
                        aria-label="Cart"
                        style={{
                            background:
                                "radial-gradient(120% 90% at 50% 10%, rgba(255,255,255,0.55) 0%, rgba(255,255,255,0.32) 100%)",
                            backdropFilter: "blur(14px) saturate(165%)",
                            WebkitBackdropFilter: "blur(14px) saturate(165%)",
                            transform: "translateZ(0)",
                            boxShadow:
                                "inset 0 1.5px 1px rgba(255,255,255,0.9), inset 0 -1px 2px rgba(0,0,0,0.08), 0 12px 28px -8px rgba(0,30,15,0.24)",
                        }}
                        className="relative h-[62px] w-[62px] shrink-0 flex items-center justify-center rounded-full border border-white/75 ring-1 ring-black/[0.06] transition-transform duration-150 hover:scale-105 active:scale-95"
                    >
                        <ShoppingCart className="h-[22px] w-[22px] text-[#005123]" strokeWidth={2} />
                        {totalQty > 0 && (
                            <span
                                key={totalQty}
                                className="absolute -top-1 -right-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#BA1A1A] px-1.5 text-[10px] font-bold text-white tabular-nums shadow-sm border border-white/70 bmv-qty-pop"
                            >
                                {totalQty}
                            </span>
                        )}
                    </button>
                </div>
            </div>
        </div>
        <CartDrawer open={cartOpen} onClose={() => setCartOpen(false)} />
        </>
    );
}
