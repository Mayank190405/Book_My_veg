import { Request, Response } from "express";
import prisma from "../config/prisma";

function haversineDistanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
    const R = 6371;
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLon = ((lon2 - lon1) * Math.PI) / 180;
    const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos((lat1 * Math.PI) / 180) *
            Math.cos((lat2 * Math.PI) / 180) *
            Math.sin(dLon / 2) *
            Math.sin(dLon / 2);
    return R * (2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

const LOCATION_DELIVERY_SELECT = {
    id: true,
    slug: true,
    name: true,
    latitude: true,
    longitude: true,
    deliveryRadius: true,
    isOpen: true,
    isDeliveryEnabled: true,
    isWebsiteEnabled: true,
    isPickupEnabled: true,
    minOrderValue: true,
    deliveryFee: true,
    freeDeliveryAbove: true,
} as const;

/**
 * GET /api/v1/delivery-charges
 * Returns delivery charge configuration for all stores (or a single store via ?locationId=).
 */
export const getDeliveryChargeConfig = async (req: Request, res: Response) => {
    try {
        const locationId = req.query.locationId ? String(req.query.locationId) : undefined;

        if (locationId) {
            const store = await (prisma.location as any).findUnique({
                where: { id: locationId },
                select: LOCATION_DELIVERY_SELECT,
            });
            if (!store) {
                return res.status(404).json({ message: "Store location not found" });
            }
            return res.status(200).json(store);
        }

        const stores = await (prisma.location as any).findMany({
            orderBy: { name: "asc" },
            select: LOCATION_DELIVERY_SELECT,
        });
        return res.status(200).json(stores);
    } catch (error) {
        console.error("[getDeliveryChargeConfig Error]:", error);
        return res.status(500).json({ message: "Failed to fetch delivery charge config" });
    }
};

/**
 * GET/POST /api/v1/delivery-charges/calculate
 * Calculates exact delivery charge, free-delivery threshold, and deliverability
 * for a given orderAmount, optional locationId or customer latitude/longitude, and deliveryMode.
 */
export const calculateDeliveryCharge = async (req: Request, res: Response) => {
    try {
        const input = req.method === "GET" ? req.query : req.body || {};
        const locationId = input.locationId ? String(input.locationId) : undefined;
        const deliveryMode =
            String(input.deliveryMode || "DELIVERY").toUpperCase() === "PICKUP"
                ? "PICKUP"
                : "DELIVERY";
        const orderAmount = Math.max(0, Number(input.orderAmount ?? input.subtotal ?? 0) || 0);
        const userLat = input.latitude !== undefined && input.latitude !== "" ? Number(input.latitude) : null;
        const userLng = input.longitude !== undefined && input.longitude !== "" ? Number(input.longitude) : null;

        let store: any = null;
        if (locationId) {
            store = await (prisma.location as any).findUnique({
                where: { id: locationId },
                select: LOCATION_DELIVERY_SELECT,
            });
        } else {
            const allStores = await (prisma.location as any).findMany({
                orderBy: { name: "asc" },
                select: LOCATION_DELIVERY_SELECT,
            });
            const webStores = allStores.filter((s: any) => s.isWebsiteEnabled !== false);
            const openWebStores = webStores.filter((s: any) => s.isOpen !== false);
            const candidates = openWebStores.length > 0 ? openWebStores : webStores.length > 0 ? webStores : allStores;

            if (userLat !== null && userLng !== null && !Number.isNaN(userLat) && !Number.isNaN(userLng)) {
                let minKm = Infinity;
                for (const candidate of candidates) {
                    if (candidate.latitude != null && candidate.longitude != null) {
                        const dist = haversineDistanceKm(userLat, userLng, candidate.latitude, candidate.longitude);
                        if (dist < minKm) {
                            minKm = dist;
                            store = candidate;
                        }
                    }
                }
            }
            if (!store) store = candidates[0] || null;
        }

        if (!store) {
            return res.status(404).json({ message: "No store location configured" });
        }

        let distanceKm: number | null = null;
        if (
            userLat !== null &&
            userLng !== null &&
            !Number.isNaN(userLat) &&
            !Number.isNaN(userLng) &&
            store.latitude != null &&
            store.longitude != null
        ) {
            distanceKm = Number(
                haversineDistanceKm(userLat, userLng, store.latitude, store.longitude).toFixed(2)
            );
        }

        const baseDeliveryFee = Number(store.deliveryFee || 0);
        const freeDeliveryAbove = Number(store.freeDeliveryAbove || 0);
        const minOrderValue = Number(store.minOrderValue || 0);
        const deliveryRadius = Number(store.deliveryRadius || 0);

        if (deliveryMode === "PICKUP") {
            const isPickupAllowed = store.isPickupEnabled !== false;
            return res.status(200).json({
                locationId: store.id,
                locationName: store.name,
                deliveryMode,
                distanceKm,
                deliveryRadius,
                isDeliverable: isPickupAllowed,
                isFreeDelivery: true,
                deliveryCharge: 0,
                baseDeliveryFee,
                freeDeliveryAbove,
                amountForFreeDelivery: 0,
                minOrderValue: 0,
                meetsMinOrder: true,
                reason: isPickupAllowed ? null : "Store pickup is currently disabled for this hub",
            });
        }

        const withinRadius =
            distanceKm === null || deliveryRadius <= 0 || distanceKm <= deliveryRadius;
        const isDeliverable = store.isDeliveryEnabled !== false && withinRadius;
        const meetsMinOrder = minOrderValue <= 0 || orderAmount >= minOrderValue;
        const isFreeByThreshold = freeDeliveryAbove > 0 && orderAmount >= freeDeliveryAbove;
        const deliveryCharge = isFreeByThreshold ? 0 : baseDeliveryFee;
        const isFreeDelivery = deliveryCharge === 0;
        const amountForFreeDelivery =
            freeDeliveryAbove > 0 ? Math.max(0, Number((freeDeliveryAbove - orderAmount).toFixed(2))) : 0;

        let reason: string | null = null;
        if (store.isDeliveryEnabled === false) {
            reason = "Home delivery is currently disabled for this store";
        } else if (!withinRadius) {
            reason = `Location is ${distanceKm} km away (outside ${deliveryRadius} km delivery radius)`;
        } else if (!meetsMinOrder) {
            reason = `Minimum order value for delivery is ₹${minOrderValue}`;
        }

        return res.status(200).json({
            locationId: store.id,
            locationName: store.name,
            deliveryMode,
            distanceKm,
            deliveryRadius,
            isDeliverable,
            isFreeDelivery,
            deliveryCharge,
            baseDeliveryFee,
            freeDeliveryAbove,
            amountForFreeDelivery,
            minOrderValue,
            meetsMinOrder,
            reason,
        });
    } catch (error) {
        console.error("[calculateDeliveryCharge Error]:", error);
        return res.status(500).json({ message: "Failed to calculate delivery charge" });
    }
};

/**
 * PATCH /api/v1/delivery-charges/:locationId
 * Admin endpoint to update deliveryFee, freeDeliveryAbove, minOrderValue, deliveryRadius, and toggles.
 */
export const updateDeliveryChargeConfig = async (req: Request, res: Response) => {
    try {
        const locationId = String(req.params.locationId);
        const body = req.body || {};

        const data: Record<string, unknown> = {};
        if ("deliveryFee" in body && body.deliveryFee !== "" && body.deliveryFee !== null) {
            data.deliveryFee = Math.max(0, Number(body.deliveryFee) || 0);
        }
        if ("freeDeliveryAbove" in body && body.freeDeliveryAbove !== "" && body.freeDeliveryAbove !== null) {
            data.freeDeliveryAbove = Math.max(0, Number(body.freeDeliveryAbove) || 0);
        }
        if ("minOrderValue" in body && body.minOrderValue !== "" && body.minOrderValue !== null) {
            data.minOrderValue = Math.max(0, Number(body.minOrderValue) || 0);
        }
        if ("deliveryRadius" in body && body.deliveryRadius !== "" && body.deliveryRadius !== null) {
            data.deliveryRadius = Math.max(0, Number(body.deliveryRadius) || 0);
        }
        if ("isDeliveryEnabled" in body) {
            data.isDeliveryEnabled = Boolean(body.isDeliveryEnabled);
        }
        if ("isPickupEnabled" in body) {
            data.isPickupEnabled = Boolean(body.isPickupEnabled);
        }

        if (Object.keys(data).length === 0) {
            return res.status(400).json({ message: "No valid delivery charge fields provided" });
        }

        const updated = await (prisma.location as any).update({
            where: { id: locationId },
            data,
            select: LOCATION_DELIVERY_SELECT,
        });

        return res.status(200).json(updated);
    } catch (error: any) {
        if (error?.code === "P2025") {
            return res.status(404).json({ message: "Store location not found" });
        }
        console.error("[updateDeliveryChargeConfig Error]:", error);
        return res.status(500).json({ message: "Failed to update delivery charge config" });
    }
};
