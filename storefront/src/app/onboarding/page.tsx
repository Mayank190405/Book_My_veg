import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Leaf } from "lucide-react";

export const metadata: Metadata = {
    title: "Welcome to Book My Veg",
    description: "Fresh vegetables, fruits, pure dairy & exotics from your nearest Nashik store.",
    robots: { index: false, follow: false },
};

const MOSAIC_ROW_1 = [
    { label: "Desi Vine Tomatoes", img: "/images/mosaic_tomatoes.jpg", cover: true },
    { label: "Fresh Seasonal Fruits", img: "/images/cutout_fruits_perfect.png", cover: false },
    { label: "Exotic Broccoli", img: "/images/mosaic_broccoli.jpg", cover: true },
];

const MOSAIC_ROW_2 = [
    { label: "Fresh Coriander", img: "/images/mosaic_coriander.jpg", cover: true },
    { label: "Fresh Dairy", img: "/images/dairy_eggs_banner.png", cover: true },
    { label: "Exotic Avocado", img: "/images/avocado_cutout.jpg", cover: true },
    { label: "Fresh Produce", img: "/images/fresh_produce_banner.png", cover: true },
];

const MOSAIC_ROW_3 = [
    { label: "Harvest Basket", img: "/images/login_basket.png", cover: true },
    { label: "Farm Crate", img: "/images/login_crate.png", cover: true },
    { label: "Fresh Grocery Bag", img: "/images/hero_grocery_bag.jpg", cover: true },
];

export default function OnboardingPage() {
    return (
        <div className="h-dvh w-full overflow-hidden bg-[#F6FBF2] text-[#181D18] flex items-center justify-center">
            <div className="relative h-full sm:h-[844px] sm:max-h-[95dvh] w-full max-w-[390px] bg-[#F6FBF2] flex flex-col justify-between overflow-hidden">
                <header className="relative w-full overflow-hidden pt-3">
                    <div className="absolute top-4 inset-x-4 z-20 flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/95 border border-[#C3C8C0]/70 px-3 py-1.5 font-display text-[12px] font-semibold text-[#181D18] shadow-2xs">
                            <Leaf className="h-3.5 w-3.5 text-[#005123]" />
                            Morning Harvest
                        </span>
                        <Link
                            href="/"
                            className="inline-flex items-center rounded-full bg-white/95 border border-[#C3C8C0]/70 px-3.5 py-1.5 font-display text-[12px] font-semibold text-[#181D18] shadow-2xs"
                        >
                            Skip
                        </Link>
                    </div>

                    <div className="flex flex-col gap-2 px-2">
                        <div className="grid grid-cols-3 gap-2">
                            {MOSAIC_ROW_1.map((item) => (
                                <div key={item.label} className="aspect-square rounded-2xl bg-[#DFF3EC] p-1 overflow-hidden">
                                    <img
                                        src={item.img}
                                        alt={item.label}
                                        className={`h-full w-full rounded-xl ${item.cover ? "object-cover" : "object-contain p-1"}`}
                                    />
                                </div>
                            ))}
                        </div>
                        <div className="grid grid-cols-4 gap-2 -mx-6">
                            {MOSAIC_ROW_2.map((item) => (
                                <div key={item.label} className="aspect-square rounded-2xl bg-[#DFF3EC] p-1 overflow-hidden">
                                    <img
                                        src={item.img}
                                        alt={item.label}
                                        className={`h-full w-full rounded-xl ${item.cover ? "object-cover" : "object-contain p-1"}`}
                                    />
                                </div>
                            ))}
                        </div>
                        <div className="grid grid-cols-3 gap-2 opacity-40">
                            {MOSAIC_ROW_3.map((item) => (
                                <div key={item.label} className="aspect-square rounded-2xl bg-[#DFF3EC] p-1 overflow-hidden">
                                    <img
                                        src={item.img}
                                        alt={item.label}
                                        className={`h-full w-full rounded-xl ${item.cover ? "object-cover" : "object-contain p-1"}`}
                                    />
                                </div>
                            ))}
                        </div>
                    </div>

                    <div className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-[#F6FBF2] via-[#F6FBF2]/95 to-transparent" />
                </header>

                <main className="relative z-10 -mt-12 flex-1 flex flex-col items-center text-center px-5 gap-3">
                    <div className="h-20 w-20 rounded-2xl bg-white border border-[#C3C8C0]/50 shadow-md p-1.5 flex items-center justify-center mb-1 overflow-hidden">
                        <img src="/logo.png" alt="Book My Veg" className="h-full w-full object-contain" />
                    </div>
                    <h1 className="font-display text-[28px] leading-[34px] tracking-[-0.5px] font-bold text-[#181D18]">
                        Fresh produce,
                        <br />
                        zero mandi drama
                    </h1>
                    <p className="text-[14px] leading-[20px] text-[#3F493F] max-w-[300px]">
                        Vegetables, fruits, pure dairy &amp; exotics from your nearest Nashik store.
                    </p>

                    <div className="w-full max-w-[200px] mt-2 space-y-2">
                        <div className="h-1.5 w-full rounded-full bg-[#D6FAD7] overflow-hidden">
                            <div className="h-full w-full rounded-full bg-[#005123]" />
                        </div>
                        <p className="font-display text-[11px] font-semibold text-[#005123]">
                            Finding nearest Book My Veg store...
                        </p>
                    </div>
                </main>

                <footer className="px-4 pb-6 pt-2">
                    <Link
                        href="/login"
                        className="w-full rounded-full bg-[#005123] hover:bg-[#0E6B33] py-3.5 px-4 text-center font-display text-[14px] font-semibold text-white shadow-sm flex items-center justify-center gap-2 transition-all"
                    >
                        <span>Get Started</span>
                        <ArrowRight className="h-4 w-4" />
                    </Link>
                </footer>
            </div>
        </div>
    );
}
