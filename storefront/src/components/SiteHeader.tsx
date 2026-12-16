"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Search, ShoppingCart, Leaf, User, LogOut } from "lucide-react";
import { useCartStore } from "@/store/useCartStore";
import { useUserStore } from "@/store/useUserStore";
import { logoutUser } from "@/lib/clientApi";

export default function SiteHeader() {
    const router = useRouter();
    const [query, setQuery] = useState("");
    const items = useCartStore((s) => s.items);
    const user = useUserStore((s) => s.user);
    const totalCount = items.reduce((sum, i) => sum + i.quantity, 0);
    const totalAmount = items.reduce((sum, i) => sum + i.price * i.quantity, 0);

    const handleSearch = (e: React.FormEvent) => {
        e.preventDefault();
        const trimmed = query.trim();
        router.push(trimmed ? `/products?q=${encodeURIComponent(trimmed)}` : "/products");
    };

    return (
        <header className="sticky top-0 z-40 border-b border-emerald-900/10 bg-[#017649] text-white shadow-sm">
            <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
                <Link href="/" className="flex items-center gap-2.5 shrink-0">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white p-1 overflow-hidden shadow-xs">
                        <img src="/logo.png" alt="Book My Veg" className="h-full w-full object-contain" />
                    </span>
                    <div>
                        <span className="text-lg font-black tracking-tight">Book My Veg</span>
                        <span className="hidden sm:block text-[10px] font-semibold text-emerald-100">
                            Fresh Farm Produce · Nashik
                        </span>
                    </div>
                </Link>

                <form onSubmit={handleSearch} className="hidden md:flex flex-1 max-w-md relative">
                    <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                    <input
                        type="search"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="Search fresh vegetables, fruits, leafy greens..."
                        className="h-10 w-full rounded-xl bg-white pl-10 pr-4 text-sm font-medium text-slate-900 placeholder:text-slate-400 outline-none"
                    />
                </form>

                <nav className="flex items-center gap-4 text-sm font-bold">
                    <Link href="/products" className="hidden sm:inline hover:text-emerald-200">
                        Products
                    </Link>
                    <Link href="/categories" className="hidden sm:inline hover:text-emerald-200">
                        Categories
                    </Link>
                    {user ? (
                        <div className="flex items-center gap-2">
                            <span className="hidden md:inline text-xs font-bold text-emerald-100">
                                {user.name || user.phone}
                            </span>
                            <button
                                type="button"
                                onClick={() => logoutUser()}
                                title="Log out"
                                className="inline-flex items-center gap-1 rounded-xl bg-white/10 px-2.5 py-2 text-xs font-bold hover:bg-white/20"
                            >
                                <LogOut className="h-3.5 w-3.5" />
                            </button>
                        </div>
                    ) : (
                        <Link
                            href="/login"
                            className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-3 py-2 text-xs font-black hover:bg-white/25 transition-colors"
                        >
                            <User className="h-3.5 w-3.5" />
                            <span>Login</span>
                        </Link>
                    )}
                    <Link
                        href="/products"
                        className="inline-flex items-center gap-2 rounded-xl bg-white/15 px-3.5 py-2 text-xs font-black hover:bg-white/25 transition-colors"
                    >
                        <ShoppingCart className="h-4 w-4" />
                        <span>
                            {totalCount} {totalCount === 1 ? "item" : "items"} · ₹{totalAmount.toFixed(0)}
                        </span>
                    </Link>
                </nav>
            </div>
        </header>
    );
}
