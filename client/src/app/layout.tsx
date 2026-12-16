import type { Metadata } from "next";
import { Inter, Outfit } from "next/font/google";
import "./globals.css";
import QueryProvider from "@/providers/QueryProvider";
import SocketProvider from "@/components/providers/SocketProvider";
import ThemeProvider from "@/components/providers/ThemeProvider";
import { Toaster } from "@/components/ui/sonner";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const outfit = Outfit({ subsets: ["latin"], variable: "--font-outfit" });

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://bookmyveg.co.in";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Book My Veg — Fresh Vegetables & Fruits Delivered in Minutes | Nashik",
    template: "%s | Book My Veg",
  },
  description:
    "Order farm-fresh vegetables, leafy greens, exotic produce, fruits, dairy, and daily groceries online in Nashik. Fast doorstep delivery & store pickup at Best Market Value.",
  keywords: [
    "Book My Veg",
    "fresh vegetables online",
    "fresh fruits delivery",
    "online vegetable store Nashik",
    "leafy vegetables",
    "exotic vegetables",
    "farm fresh produce",
    "grocery delivery Nashik",
  ],
  authors: [{ name: "Book My Veg" }],
  creator: "Book My Veg",
  publisher: "Book My Veg",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "en_IN",
    url: siteUrl,
    siteName: "Book My Veg",
    title: "Book My Veg — Fresh Vegetables & Fruits Delivered in Minutes",
    description:
      "Order farm-fresh vegetables, fruits, leafy greens, and daily essentials online with express delivery from your nearest Book My Veg store.",
    images: [
      {
        url: "/images/hero_banner.png",
        width: 1200,
        height: 630,
        alt: "Book My Veg — Fresh Vegetables & Fruits",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Book My Veg — Fresh Vegetables & Fruits Delivered in Minutes",
    description:
      "Farm-fresh vegetables, fruits, leafy greens, and daily essentials delivered to your doorstep.",
    images: ["/images/hero_banner.png"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
  icons: {
    icon: "/logo.png",
    shortcut: "/logo.png",
    apple: "/logo.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "GroceryStore",
        name: "Book My Veg",
        url: siteUrl,
        logo: `${siteUrl}/logo.png`,
        image: `${siteUrl}/images/hero_banner.png`,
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
          target: `${siteUrl}/search?q={search_term_string}`,
          "query-input": "required name=search_term_string",
        },
      },
    ],
  };

  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${inter.variable} ${outfit.variable} font-sans antialiased text-foreground bg-background h-screen overflow-hidden`}>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        <ThemeProvider
          attribute="class"
          defaultTheme="light"
          enableSystem
          disableTransitionOnChange
        >
          <QueryProvider>
            <SocketProvider>
              <div className="flex flex-col h-full overscroll-none">
                {children}
              </div>
              <Toaster position="top-center" richColors />
            </SocketProvider>
          </QueryProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
