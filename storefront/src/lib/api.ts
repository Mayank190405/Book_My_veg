export interface StoreCategory {
    id: string;
    name: string;
    slug?: string;
    imageUrl?: string | null;
    updatedAt?: string;
}

export interface StoreVariant {
    id: string;
    name: string;
    price: number | string;
    weight?: number | string | null;
    weightUnit?: string | null;
    pricing?: Array<{ price: number | string; channel?: string; isActive?: boolean }>;
    inventory?: Array<{ currentStock: number | string; locationId?: string }>;
}

export interface StoreProduct {
    id: string;
    name: string;
    slug?: string;
    description?: string | null;
    categoryId?: string;
    category?: { id?: string; name: string; slug?: string };
    images?: string[];
    basePrice?: number | string | null;
    weightUnit?: string;
    sku?: string | null;
    variants?: StoreVariant[];
    pricing?: Array<{ price: number | string; channel?: string; isActive?: boolean }>;
    inventory?: Array<{ currentStock: number | string; locationId?: string }>;
    updatedAt?: string;
}

export interface StoreLocation {
    id: string;
    slug: string;
    name: string;
    address?: string | null;
    latitude?: number | null;
    longitude?: number | null;
    deliveryRadius?: number | null;
    isOpen?: boolean;
    isDeliveryEnabled?: boolean;
    isWebsiteEnabled?: boolean;
    isPickupEnabled?: boolean;
    minOrderValue?: number | string | null;
    deliveryFee?: number | string | null;
    freeDeliveryAbove?: number | string | null;
}

export function getServerApiBase(): string {
    return (process.env.INTERNAL_SERVER_URL || "https://bookmyveg.co.in").replace(/\/+$/, "") + "/api/v1";
}

export async function fetchLocationsSSR(): Promise<StoreLocation[]> {
    try {
        const res = await fetch(`${getServerApiBase()}/locations`, {
            next: { revalidate: 120 },
        });
        if (!res.ok) return [];
        const data = await res.json();
        return Array.isArray(data) ? data : (data?.data || []);
    } catch {
        return [];
    }
}

export async function fetchCategoriesSSR(): Promise<StoreCategory[]> {
    try {
        const res = await fetch(`${getServerApiBase()}/categories`, {
            next: { revalidate: 300 },
        });
        if (!res.ok) return [];
        const data = await res.json();
        return Array.isArray(data) ? data : (data?.data || []);
    } catch {
        return [];
    }
}

export async function fetchCategorySSR(id: string): Promise<StoreCategory | null> {
    try {
        const res = await fetch(`${getServerApiBase()}/categories/${id}`, {
            next: { revalidate: 300 },
        });
        if (!res.ok) return null;
        return await res.json();
    } catch {
        return null;
    }
}

export async function fetchProductsSSR(params?: {
    categoryId?: string;
    search?: string;
    limit?: number;
}): Promise<StoreProduct[]> {
    try {
        const qs = new URLSearchParams();
        qs.set("limit", String(params?.limit || 40));
        if (params?.categoryId) qs.set("categoryId", params.categoryId);
        if (params?.search) qs.set("search", params.search);

        const res = await fetch(`${getServerApiBase()}/products?${qs.toString()}`, {
            next: { revalidate: 120 },
        });
        if (!res.ok) return [];
        const json = await res.json();
        return Array.isArray(json) ? json : (json?.data || []);
    } catch {
        return [];
    }
}

export async function fetchProductSSR(id: string): Promise<StoreProduct | null> {
    try {
        const res = await fetch(`${getServerApiBase()}/products/${id}`, {
            next: { revalidate: 120 },
        });
        if (!res.ok) return null;
        return await res.json();
    } catch {
        return null;
    }
}

export function resolveProductPrice(product: StoreProduct, variantIdx = 0): number {
    const v = product.variants?.[variantIdx];
    const vWeb = v?.pricing?.find((p) => p.isActive !== false && p.channel === "WEB")?.price;
    const vAny = v?.pricing?.find((p) => p.isActive !== false)?.price;
    const pWeb = product.pricing?.find((p) => p.isActive !== false && p.channel === "WEB")?.price;
    const pAny = product.pricing?.find((p) => p.isActive !== false)?.price;
    return Number(vWeb ?? vAny ?? v?.price ?? pWeb ?? pAny ?? product.basePrice ?? 0);
}
