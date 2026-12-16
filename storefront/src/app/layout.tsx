import type { Metadata, Viewport } from "next";
import { Instrument_Sans, Alata } from "next/font/google";
import "./globals.css";
import { Toaster } from "sonner";
import LayoutShell from "@/components/LayoutShell";

export const viewport: Viewport = {
    width: "device-width",
    initialScale: 1,
    maximumScale: 1,
    userScalable: false,
    viewportFit: "cover",
};

const instrumentSans = Instrument_Sans({
    subsets: ["latin"],
    weight: ["500", "600", "700"],
    variable: "--font-display",
});

const alata = Alata({
    subsets: ["latin"],
    weight: ["400"],
    variable: "--font-body",
});

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://bookmyveg.co.in";

export const metadata: Metadata = {
    metadataBase: new URL(siteUrl),
    title: {
        default: "Book My Veg — Fresh Vegetables & Fruits Delivered in Minutes | Nashik",
        template: "%s | Book My Veg",
    },
    description:
        "Order farm-fresh vegetables, leafy greens, exotic produce, seasonal fruits, and dairy online in Nashik. Express doorstep delivery and store pickup.",
    keywords: [
        "Book My Veg",
        "fresh vegetables Nashik",
        "online vegetable delivery Nashik",
        "fresh fruits online",
        "leafy vegetables",
        "exotic vegetables",
        "Gangapur Road vegetables",
    ],
    alternates: { canonical: "/" },
    openGraph: {
        type: "website",
        locale: "en_IN",
        url: siteUrl,
        siteName: "Book My Veg",
        title: "Book My Veg — Fresh Vegetables & Fruits Delivered in Minutes",
        description:
            "Farm-fresh vegetables, fruits, leafy greens, and daily essentials delivered to your doorstep.",
        images: [{ url: "/logo.png", alt: "Book My Veg" }],
    },
    icons: {
        icon: "/logo.png",
        shortcut: "/logo.png",
        apple: "/logo.png",
    },
    robots: {
        index: true,
        follow: true,
        googleBot: {
            index: true,
            follow: true,
            "max-image-preview": "large",
            "max-snippet": -1,
        },
    },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
    const jsonLd = {
        "@context": "https://schema.org",
        "@graph": [
            {
                "@type": "GroceryStore",
                name: "Book My Veg",
                url: siteUrl,
                logo: `${siteUrl}/logo.png`,
                priceRange: "₹",
                address: {
                    "@type": "PostalAddress",
                    addressLocality: "Nashik",
                    addressRegion: "MH",
                    addressCountry: "IN",
                },
            },
            {
                "@type": "WebSite",
                name: "Book My Veg",
                url: siteUrl,
                potentialAction: {
                    "@type": "SearchAction",
                    target: `${siteUrl}/products?q={search_term_string}`,
                    "query-input": "required name=search_term_string",
                },
            },
        ],
    };

    return (
        <html lang="en" className={`${instrumentSans.variable} ${alata.variable}`}>
            <body className="min-h-screen bg-[#f8faf8] text-[#181D18] font-body antialiased">
                <script
                    type="application/ld+json"
                    dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
                />
                <LayoutShell>{children}</LayoutShell>
                <Toaster
                    position="top-center"
                    duration={1600}
                    toastOptions={{
                        style: {
                            background: "#005123",
                            color: "#FFFFFF",
                            border: "1px solid rgba(255,255,255,0.22)",
                            borderRadius: "9999px",
                            padding: "8px 16px",
                            fontSize: "12px",
                            fontWeight: 600,
                            width: "fit-content",
                            margin: "0 auto",
                            boxShadow: "0 10px 25px -5px rgba(0, 81, 35, 0.35)",
                        },
                    }}
                />
            </body>
        </html>
    );
}
