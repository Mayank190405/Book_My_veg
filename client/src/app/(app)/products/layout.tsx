import type { Metadata } from "next";

export const metadata: Metadata = {
    title: "All Fresh Vegetables, Fruits & Groceries",
    description:
        "Browse our full catalog of farm-fresh vegetables, leafy greens, exotic produce, seasonal fruits, dairy, and kitchen staples.",
    alternates: { canonical: "/products" },
};

export default function ProductsLayout({ children }: { children: React.ReactNode }) {
    return children;
}
