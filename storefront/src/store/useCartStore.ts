"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { triggerCartAddFeedback, triggerHaptic } from "@/lib/feedback";

export interface CartItem {
    productId: string;
    variantId?: string;
    name: string;
    variantName?: string;
    price: number;
    image?: string;
    quantity: number;
}

interface CartState {
    items: CartItem[];
    addItem: (item: CartItem) => void;
    updateQuantity: (productId: string, quantity: number, variantId?: string) => void;
    removeItem: (productId: string, variantId?: string) => void;
    clearCart: () => void;
}

export const useCartStore = create<CartState>()(
    persist(
        (set) => ({
            items: [],
            addItem: (item) =>
                set((state) => {
                    const wasEmpty = state.items.length === 0;
                    triggerCartAddFeedback(wasEmpty);
                    const idx = state.items.findIndex(
                        (i) => i.productId === item.productId && i.variantId === item.variantId
                    );
                    if (idx > -1) {
                        const next = [...state.items];
                        next[idx] = { ...next[idx], quantity: next[idx].quantity + item.quantity };
                        return { items: next };
                    }
                    return { items: [...state.items, item] };
                }),
            updateQuantity: (productId, quantity, variantId) =>
                set((state) => {
                    const existing = state.items.find(
                        (i) => i.productId === productId && i.variantId === variantId
                    );
                    if (existing && quantity > existing.quantity) {
                        triggerCartAddFeedback(false);
                    } else if (existing && quantity < existing.quantity) {
                        triggerHaptic(6);
                    }
                    if (quantity <= 0) {
                        return {
                            items: state.items.filter(
                                (i) => !(i.productId === productId && i.variantId === variantId)
                            ),
                        };
                    }
                    return {
                        items: state.items.map((i) =>
                            i.productId === productId && i.variantId === variantId
                                ? { ...i, quantity }
                                : i
                        ),
                    };
                }),
            removeItem: (productId, variantId) =>
                set((state) => ({
                    items: state.items.filter(
                        (i) => !(i.productId === productId && i.variantId === variantId)
                    ),
                })),
            clearCart: () => set({ items: [] }),
        }),
        { name: "bmv_storefront_cart" }
    )
);
