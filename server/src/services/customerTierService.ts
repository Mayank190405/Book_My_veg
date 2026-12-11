import { EventEmitter } from "events";
import prisma from "../config/prisma";
import logger from "../utils/logger";
import { isTierUpgrade, mbgContactSyncService } from "./mbgContactSyncService";

export type CustomerTier = "DIAMOND" | "GOLDEN" | "SILVER" | "PREMIUM" | "REGULAR";

export const customerTierEvents = new EventEmitter();

export interface CustomerTierUpgradedEvent {
    userId: string;
    name: string;
    phone: string;
    previousTier: CustomerTier;
    newTier: CustomerTier;
    averageOrderValue: number;
    upgradedAt: string;
}

export const CUSTOMER_TIER_THRESHOLDS = {
    DIAMOND: 999,
    GOLDEN: 799,
    SILVER: 499,
    PREMIUM: 299
} as const;

/**
 * Classifies a customer based on their average order value:
 * - >= 999 -> DIAMOND
 * - >= 799 -> GOLDEN
 * - >= 499 -> SILVER
 * - >= 299 -> PREMIUM
 * - <  299 -> REGULAR
 */
export function calculateCustomerTier(averageOrderValue: number): CustomerTier {
    if (averageOrderValue >= CUSTOMER_TIER_THRESHOLDS.DIAMOND) return "DIAMOND";
    if (averageOrderValue >= CUSTOMER_TIER_THRESHOLDS.GOLDEN) return "GOLDEN";
    if (averageOrderValue >= CUSTOMER_TIER_THRESHOLDS.SILVER) return "SILVER";
    if (averageOrderValue >= CUSTOMER_TIER_THRESHOLDS.PREMIUM) return "PREMIUM";
    return "REGULAR";
}

/**
 * Recalculates and persists a single customer's average order value and tier
 * across all non-cancelled, non-failed orders.
 */
export async function recalculateCustomerTier(userId: string): Promise<{
    customerTier: CustomerTier;
    averageOrderValue: number;
    upgraded: boolean;
}> {
    if (!userId || userId.startsWith("STORE_") || userId === "SYSTEM") {
        return { customerTier: "REGULAR", averageOrderValue: 0, upgraded: false };
    }

    const [existingUser, agg] = await Promise.all([
        prisma.user.findUnique({
            where: { id: userId },
            select: { id: true, name: true, phone: true, customerTier: true }
        }),
        prisma.order.aggregate({
            where: {
                userId,
                status: { notIn: ["CANCELLED", "FAILED"] }
            },
            _avg: { totalAmount: true }
        })
    ]);

    const previousTier = ((existingUser?.customerTier || "REGULAR") as CustomerTier);
    const avg = Math.round(Number(agg._avg.totalAmount || 0) * 100) / 100;
    const customerTier = calculateCustomerTier(avg);
    const upgraded = isTierUpgrade(previousTier, customerTier);

    await prisma.user.update({
        where: { id: userId },
        data: {
            averageOrderValue: avg,
            customerTier
        }
    });

    if (upgraded && existingUser) {
        const eventPayload: CustomerTierUpgradedEvent = {
            userId,
            name: existingUser.name || "Customer",
            phone: existingUser.phone,
            previousTier,
            newTier: customerTier,
            averageOrderValue: avg,
            upgradedAt: new Date().toISOString()
        };
        logger.info(`[CustomerTier] UPGRADE EVENT: ${eventPayload.name} (${eventPayload.phone}) ${previousTier} -> ${customerTier} (Avg: ₹${avg})`);
        customerTierEvents.emit("CUSTOMER_TIER_UPGRADED", eventPayload);

        // Emit real-time admin socket notification if socket server is initialized
        try {
            const { emitToGlobalAdmins } = require("../socket/socketServer");
            emitToGlobalAdmins("CUSTOMER_TIER_UPGRADED", eventPayload);
        } catch {
            // Ignore if socket server is not active (e.g. CLI/tests)
        }
    }

    // Sync to MBG ChatHub whenever tier changes or upgrades
    if (existingUser && (upgraded || previousTier !== customerTier)) {
        mbgContactSyncService.syncContact({
            phone: existingUser.phone,
            name: existingUser.name,
            customerTier,
            averageOrderValue: avg,
            previousTier,
            isUpgrade: upgraded
        }).catch((err) => {
            logger.warn(`[CustomerTier] MBG sync failed for ${userId}: ${err.message}`);
        });
    }

    return { customerTier, averageOrderValue: avg, upgraded };
}

/**
 * Ensures customerTier & averageOrderValue columns exist in PostgreSQL and
 * backfills all existing/past customers in one SQL pass.
 */
export async function ensureAndBackfillCustomerTiers(): Promise<void> {
    try {
        await prisma.$executeRawUnsafe(`
            ALTER TABLE "User"
            ADD COLUMN IF NOT EXISTS "customerTier" TEXT NOT NULL DEFAULT 'REGULAR',
            ADD COLUMN IF NOT EXISTS "averageOrderValue" DECIMAL(10, 2) NOT NULL DEFAULT 0;
        `);

        await prisma.$executeRawUnsafe(`
            WITH stats AS (
                SELECT
                    "userId",
                    ROUND(COALESCE(AVG("totalAmount"), 0)::numeric, 2) AS avg_order
                FROM "Order"
                WHERE "status" NOT IN ('CANCELLED', 'FAILED')
                GROUP BY "userId"
            )
            UPDATE "User" u
            SET
                "averageOrderValue" = COALESCE(s.avg_order, 0),
                "customerTier" = CASE
                    WHEN COALESCE(s.avg_order, 0) >= 999 THEN 'DIAMOND'
                    WHEN COALESCE(s.avg_order, 0) >= 799 THEN 'GOLDEN'
                    WHEN COALESCE(s.avg_order, 0) >= 499 THEN 'SILVER'
                    WHEN COALESCE(s.avg_order, 0) >= 299 THEN 'PREMIUM'
                    ELSE 'REGULAR'
                END
            FROM (
                SELECT u2.id, st.avg_order
                FROM "User" u2
                LEFT JOIN stats st ON st."userId" = u2.id
            ) s
            WHERE u.id = s.id;
        `);

        logger.info("✅ Customer tiers (Premium/Silver/Golden/Diamond) synchronized for all customers");
    } catch (err: any) {
        logger.warn("Customer tier backfill warning: " + err.message);
    }
}
