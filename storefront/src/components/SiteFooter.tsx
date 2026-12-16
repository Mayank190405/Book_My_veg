import Link from "next/link";

export default function SiteFooter() {
    return (
        <footer className="border-t border-slate-200 bg-white text-slate-600 mt-16">
            <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:grid-cols-3 sm:px-6">
                <div>
                    <h2 className="text-base font-black text-slate-900">Book My Veg</h2>
                    <p className="mt-2 text-xs leading-relaxed text-slate-500">
                        Farm-fresh vegetables, leafy greens, exotic produce, seasonal fruits, and kitchen essentials delivered across Nashik.
                    </p>
                </div>
                <div>
                    <h3 className="text-xs font-black uppercase tracking-wider text-slate-900">Shop</h3>
                    <ul className="mt-3 space-y-2 text-xs font-medium">
                        <li><Link href="/products" className="hover:text-emerald-700">All Fresh Produce</Link></li>
                        <li><Link href="/categories" className="hover:text-emerald-700">Browse Categories</Link></li>
                    </ul>
                </div>
                <div>
                    <h3 className="text-xs font-black uppercase tracking-wider text-slate-900">Service Areas</h3>
                    <p className="mt-3 text-xs text-slate-500 leading-relaxed">
                        Serene Meadows, Gangapur Road, College Road, Indira Nagar, and nearby Nashik neighborhoods.
                    </p>
                </div>
            </div>
            <div className="border-t border-slate-100 py-4 text-center text-[11px] text-slate-400">
                © {new Date().getFullYear()} Book My Veg. All rights reserved.
            </div>
        </footer>
    );
}
