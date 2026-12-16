"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { triggerHaptic } from "@/lib/feedback";

export interface SavedItem {
    productId: string;
    variantId?: string;
    name: string;
    variantName?: string;
    price: number;
    image?: string;
}

interface WishlistState {
    items: SavedItem[];
    toggleItem: (item: SavedItem) => boolean;
    removeItem: (productId: string) => void;
    clearAll: () => void;
}

export const useWishlistStore = create<WishlistState>()(
    persist(
        (set, get) => ({
            items: [],
            toggleItem: (item) => {
                triggerHaptic(10);
                const exists = get().items.some((i) => i.productId === item.productId);
                if (exists) {
                    set({ items: get().items.filter((i) => i.productId !== item.productId) });
                    return false;
                }
                set({ items: [item, ...get().items] });
                return true;
            },
            removeItem: (productId) => {
                triggerHaptic(8);
                set({ items: get().items.filter((i) => i.productId !== productId) });
            },
            clearAll: () => set({ items: [] }),
        }),
        { name: "bmv_storefront_saved" }
    )
);
