"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

export interface StorefrontUser {
    id: string;
    phone: string;
    name?: string | null;
    email?: string | null;
    role?: string;
    customerTier?: string;
}

export interface SelectedLocation {
    type: string;
    fullAddress: string;
    latitude?: number;
    longitude?: number;
}

interface UserState {
    user: StorefrontUser | null;
    token: string | null;
    refreshToken: string | null;
    selectedAddress: SelectedLocation | null;
    _hasHydrated: boolean;
    setHasHydrated: (val: boolean) => void;
    setUser: (user: StorefrontUser | null) => void;
    setToken: (token: string | null) => void;
    setRefreshToken: (token: string | null) => void;
    setSelectedAddress: (addr: SelectedLocation | null) => void;
    logout: () => void;
}

export const useUserStore = create<UserState>()(
    persist(
        (set) => ({
            user: null,
            token: null,
            refreshToken: null,
            selectedAddress: null,
            _hasHydrated: false,
            setHasHydrated: (val) => set({ _hasHydrated: val }),
            setUser: (user) => set({ user }),
            setToken: (token) => set({ token }),
            setRefreshToken: (refreshToken) => set({ refreshToken }),
            setSelectedAddress: (selectedAddress) => set({ selectedAddress }),
            logout: () => set({ user: null, token: null, refreshToken: null, selectedAddress: null }),
        }),
        {
            name: "bmv_storefront_auth",
            onRehydrateStorage: () => (state) => {
                state?.setHasHydrated(true);
            },
        }
    )
);
