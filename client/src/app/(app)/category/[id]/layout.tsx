import type { Metadata } from "next";

const internalApi = (process.env.INTERNAL_SERVER_URL || "http://localhost:5000").replace(/\/+$/, "");

export async function generateMetadata({
    params,
}: {
    params: Promise<{ id: string }>;
}): Promise<Metadata> {
    const { id } = await params;

    try {
        const res = await fetch(`${internalApi}/api/v1/categories/${id}`, {
            next: { revalidate: 300 },
        });
        if (!res.ok) throw new Error("Not found");
        const category = await res.json();
        const name = category?.name || "Fresh Category";
        const description = `Shop fresh ${name} online at Book My Veg. Delivered in minutes from your nearest store.`;

        return {
            title: `${name} — Fresh Online`,
            description,
            alternates: { canonical: `/category/${id}` },
            openGraph: {
                title: `${name} | Book My Veg`,
                description,
                url: `/category/${id}`,
            },
        };
    } catch {
        return {
            title: "Category",
            description: "Browse fresh vegetables, fruits, and groceries on Book My Veg.",
            alternates: { canonical: `/category/${id}` },
        };
    }
}

export default function CategoryLayout({ children }: { children: React.ReactNode }) {
    return children;
}
