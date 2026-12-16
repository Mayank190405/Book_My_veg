import type { Metadata } from "next";

export const metadata: Metadata = {
    title: "Shop by Category",
    description:
        "Explore fresh vegetables, fruits, leafy greens, exotic produce, dairy, grains, and cold-pressed oils on Book My Veg.",
    alternates: { canonical: "/categories" },
};

export default function CategoriesLayout({ children }: { children: React.ReactNode }) {
    return children;
}
