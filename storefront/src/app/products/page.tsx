import type { Metadata } from "next";
import Link from "next/link";
import { fetchCategoriesSSR, fetchProductsSSR } from "@/lib/api";
import ProductCard from "@/components/ProductCard";

export const metadata: Metadata = {
    title: "All Fresh Vegetables, Fruits & Groceries",
    description:
        "Browse farm-fresh vegetables, leafy greens, exotic produce, seasonal fruits, and kitchen essentials online at Book My Veg.",
    alternates: { canonical: "/products" },
};

export default async function ProductsPage({
    searchParams,
}: {
    searchParams: Promise<{ q?: string; categoryId?: string }>;
}) {
    const { q, categoryId } = await searchParams;
    const [categories, products] = await Promise.all([
        fetchCategoriesSSR(),
        fetchProductsSSR({ search: q, categoryId, limit: 60 }),
    ]);

    return (
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 space-y-6">
            <div>
                <h1 className="text-2xl sm:text-3xl font-black text-slate-900">
                    {q ? `Search results for "${q}"` : "All Fresh Produce"}
                </h1>
                <p className="mt-1 text-sm text-slate-500">
                    {products.length} fresh item{products.length === 1 ? "" : "s"} available
                </p>
            </div>

            <div className="flex flex-wrap gap-2">
                <Link
                    href="/products"
                    className={`rounded-full px-3.5 py-1.5 text-xs font-bold border ${
                        !categoryId ? "bg-emerald-600 text-white border-emerald-600" : "bg-white text-slate-700 border-slate-200"
                    }`}
                >
                    All
                </Link>
                {categories.map((cat) => (
                    <Link
                        key={cat.id}
                        href={`/products?categoryId=${cat.id}`}
                        className={`rounded-full px-3.5 py-1.5 text-xs font-bold border ${
                            categoryId === cat.id
                                ? "bg-emerald-600 text-white border-emerald-600"
                                : "bg-white text-slate-700 border-slate-200 hover:border-emerald-300"
                        }`}
                    >
                        {cat.name}
                    </Link>
                ))}
            </div>

            {products.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
                    No matching products found.
                </div>
            ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3.5">
                    {products.map((p) => (
                        <ProductCard key={p.id} product={p} />
                    ))}
                </div>
            )}
        </div>
    );
}
