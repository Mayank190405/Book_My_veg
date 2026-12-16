"use client";

import { useUserStore } from "@/store/useUserStore";

async function apiRequest<T = any>(path: string, options: RequestInit = {}): Promise<T> {
    const token = useUserStore.getState().token;
    const headers: Record<string, string> = {
        "Content-Type": "application/json",
        ...(options.headers as Record<string, string> | undefined),
    };
    if (token) {
        headers["Authorization"] = `Bearer ${token}`;
    }

    const res = await fetch(`/api/v1${path}`, {
        ...options,
        headers,
        credentials: "include",
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
        throw new Error(data?.message || data?.error || `Request failed (${res.status})`);
    }
    return data as T;
}

export async function sendOtp(phone: string) {
    return apiRequest("/auth/send-otp", {
        method: "POST",
        body: JSON.stringify({ phone }),
    });
}

export async function verifyOtp(phone: string, otp: string) {
    const data = await apiRequest<{
        user?: any;
        accessToken?: string;
        refreshToken?: string;
        isNewUser?: boolean;
    }>("/auth/verify-otp", {
        method: "POST",
        body: JSON.stringify({ phone, otp }),
    });

    const store = useUserStore.getState();
    if (data.user) store.setUser(data.user);
    if (data.accessToken) store.setToken(data.accessToken);
    if (data.refreshToken) store.setRefreshToken(data.refreshToken);
    return data;
}

export async function logoutUser() {
    try {
        await apiRequest("/auth/logout", { method: "POST" });
    } catch {
        // Ignore network errors on logout
    } finally {
        useUserStore.getState().logout();
    }
}

export async function updateProfile(payload: { name?: string; email?: string }) {
    const data = await apiRequest<{ user?: any }>("/users/profile", {
        method: "PUT",
        body: JSON.stringify(payload),
    });
    if (data.user) {
        useUserStore.getState().setUser(data.user);
    }
    return data;
}

export interface CustomerAddress {
    id?: string;
    type?: string;
    fullAddress: string;
    pincode?: string;
    latitude?: number | null;
    longitude?: number | null;
    isDefault?: boolean;
}

export async function fetchAddresses() {
    return apiRequest<CustomerAddress[]>("/addresses");
}

export async function createAddress(payload: {
    type: "HOME" | "WORK" | "OTHER";
    fullAddress: string;
    pincode: string;
    latitude?: number;
    longitude?: number;
    isDefault?: boolean;
}) {
    return apiRequest("/addresses", {
        method: "POST",
        body: JSON.stringify(payload),
    });
}

export async function reverseGeocode(lat: number, lng: number) {
    return apiRequest<{
        place_name?: string;
        context?: Array<{ id: string; text: string }>;
    }>(`/geocoding/reverse?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}`);
}

export interface GeocodingFeature {
    id: string;
    place_name: string;
    main_title: string;
    secondary_text?: string;
    center: [number, number]; // [lng, lat]
    pincode?: string;
}

export async function searchLocations(query: string) {
    return apiRequest<{ features?: GeocodingFeature[] }>(
        `/geocoding/autocomplete?query=${encodeURIComponent(query)}`
    );
}

export async function createOrder(payload: {
    address: {
        fullAddress: string;
        type?: string;
        pincode?: string;
        name?: string;
        phone?: string;
    };
    paymentMethod: "ONLINE" | "COD";
    items: Array<{
        productId: string;
        quantity: number;
        price: number;
        variantId?: string;
    }>;
    totalAmount: number;
    deliveryCharge: number;
    deliverySlot?: string;
    deliveryDate?: string;
    couponCode?: string;
    locationId?: string;
    instructions?: string;
}) {
    return apiRequest<{ id: string; orderNumber?: string }>("/orders", {
        method: "POST",
        body: JSON.stringify(payload),
    });
}

export async function generatePaymentLink(orderId: string) {
    return apiRequest<{
        iframe?: boolean;
        accessKey?: string;
        key?: string;
        env?: string;
        paymentLink?: string;
    }>(`/payments/${orderId}/generate-link`, {
        method: "POST",
        body: JSON.stringify({ show_payment_mode: "UPI" }),
    });
}

export interface CustomerOrderItem {
    id?: string;
    productId: string;
    variantId?: string;
    quantity: number;
    price: number | string;
    product?: { id: string; name: string; images?: string[] };
    variant?: { id: string; name: string };
}

export interface CustomerOrder {
    id: string;
    orderNumber?: string;
    status: string;
    paymentMethod?: string;
    paymentStatus?: string;
    totalAmount: number | string;
    discountAmount?: number | string;
    deliveryCharge?: number | string;
    createdAt: string;
    address?: { fullAddress?: string; type?: string };
    location?: { id: string; name: string; address?: string };
    items?: CustomerOrderItem[];
}

export async function fetchOrders() {
    return apiRequest<{ data?: CustomerOrder[]; orders?: CustomerOrder[] } | CustomerOrder[]>(
        "/orders"
    );
}

export async function fetchOrderById(id: string) {
    return apiRequest<CustomerOrder>(`/orders/${id}`);
}

export async function cancelOrder(id: string, reason = "Cancelled by customer") {
    return apiRequest(`/orders/${id}/cancel`, {
        method: "POST",
        body: JSON.stringify({ remark: reason }),
    });
}

export async function fetchCustomerDues(customerId: string) {
    return apiRequest<{
        orders?: CustomerOrder[];
        dues?: CustomerOrder[];
        totalDue?: number;
    }>(`/orders/customer/${customerId}/dues`);
}

export async function initiatePayDue(payload: {
    customerId?: string;
    orderIds: string[];
    amount: number;
}) {
    return apiRequest<{
        iframe?: boolean;
        accessKey?: string;
        key?: string;
        env?: string;
        paymentLink?: string;
    }>("/pay-due", {
        method: "POST",
        body: JSON.stringify({ ...payload, show_payment_mode: "UPI" }),
    });
}

export async function submitOrderFeedback(payload: {
    orderId: string;
    rating: number;
    tags?: string[];
    tipAmount?: number;
    comment?: string;
}) {
    return apiRequest("/order-feedback", {
        method: "POST",
        body: JSON.stringify(payload),
    });
}

export interface DeliveryChargeConfig {
    id: string;
    slug: string;
    name: string;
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

export async function fetchDeliveryCharges() {
    return apiRequest<DeliveryChargeConfig[]>("/delivery-charges");
}

export async function updateDeliveryCharge(
    locationId: string,
    payload: {
        deliveryFee?: number;
        freeDeliveryAbove?: number;
        minOrderValue?: number;
        deliveryRadius?: number;
        isDeliveryEnabled?: boolean;
        isPickupEnabled?: boolean;
    }
) {
    return apiRequest<DeliveryChargeConfig>(`/delivery-charges/${locationId}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
    });
}

export async function fetchAdminProducts() {
    return apiRequest<{ data?: any[] } | any[]>("/products/admin?limit=500");
}

export async function toggleProductVisibility(productId: string) {
    return apiRequest(`/products/${productId}/toggle`, {
        method: "PATCH",
    });
}

export interface DeliveryChargeQuote {
    locationId: string;
    locationName: string;
    deliveryMode: "DELIVERY" | "PICKUP";
    distanceKm: number | null;
    deliveryRadius: number;
    isDeliverable: boolean;
    isFreeDelivery: boolean;
    deliveryCharge: number;
    baseDeliveryFee: number;
    freeDeliveryAbove: number;
    amountForFreeDelivery: number;
    minOrderValue: number;
    meetsMinOrder: boolean;
    reason: string | null;
}

export async function calculateDeliveryCharge(payload: {
    locationId?: string;
    latitude?: number;
    longitude?: number;
    orderAmount: number;
    deliveryMode?: "DELIVERY" | "PICKUP";
}) {
    return apiRequest<DeliveryChargeQuote>("/delivery-charges/calculate", {
        method: "POST",
        body: JSON.stringify(payload),
    });
}

export interface SeamlessUpiResponse {
    seamless: boolean;
    seamlessError?: string;
    mode?: "INTENT" | "COLLECT";
    txnid?: string;
    accessKey?: string;
    amount?: number;
    upiUri?: string | null;
    qrData?: string | null;
    message?: string;
    iframe?: boolean;
    key?: string;
    env?: string;
    paymentLink?: string;
}

export async function initiateSeamlessUpi(
    orderId: string,
    payload: { mode?: "INTENT" | "COLLECT"; upiId?: string } = { mode: "INTENT" }
) {
    return apiRequest<SeamlessUpiResponse>(`/payments/${orderId}/seamless-upi`, {
        method: "POST",
        body: JSON.stringify(payload),
    });
}

export async function fetchPaymentStatus(orderId: string) {
    return apiRequest<{ isPaid?: boolean; paymentStatus?: string; status?: string }>(
        `/payments/order-status/${orderId}`
    );
}
