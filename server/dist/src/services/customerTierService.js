"use strict";
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.CUSTOMER_TIER_THRESHOLDS = exports.customerTierEvents = void 0;
exports.calculateCustomerTier = calculateCustomerTier;
exports.recalculateCustomerTier = recalculateCustomerTier;
exports.ensureAndBackfillCustomerTiers = ensureAndBackfillCustomerTiers;
const events_1 = require("events");
const prisma_1 = __importDefault(require("../config/prisma"));
const logger_1 = __importDefault(require("../utils/logger"));
const mbgContactSyncService_1 = require("./mbgContactSyncService");
exports.customerTierEvents = new events_1.EventEmitter();
exports.CUSTOMER_TIER_THRESHOLDS = {
    DIAMOND: 999,
    GOLDEN: 799,
    SILVER: 499,
    PREMIUM: 299
};
/**
 * Classifies a customer based on their average order value:
 * - >= 999 -> DIAMOND
 * - >= 799 -> GOLDEN
 * - >= 499 -> SILVER
 * - >= 299 -> PREMIUM
 * - <  299 -> REGULAR
 */
function calculateCustomerTier(averageOrderValue) {
    if (averageOrderValue >= exports.CUSTOMER_TIER_THRESHOLDS.DIAMOND)
        return "DIAMOND";
    if (averageOrderValue >= exports.CUSTOMER_TIER_THRESHOLDS.GOLDEN)
        return "GOLDEN";
    if (averageOrderValue >= exports.CUSTOMER_TIER_THRESHOLDS.SILVER)
        return "SILVER";
    if (averageOrderValue >= exports.CUSTOMER_TIER_THRESHOLDS.PREMIUM)
        return "PREMIUM";
    return "REGULAR";
}
/**
 * Recalculates and persists a single customer's average order value and tier
 * across all non-cancelled, non-failed orders.
 */
function recalculateCustomerTier(userId) {
    return __awaiter(this, void 0, void 0, function* () {
        if (!userId || userId.startsWith("STORE_") || userId === "SYSTEM") {
            return { customerTier: "REGULAR", averageOrderValue: 0, upgraded: false };
        }
        const [existingUser, agg] = yield Promise.all([
            prisma_1.default.user.findUnique({
                where: { id: userId },
                select: { id: true, name: true, phone: true, customerTier: true }
            }),
            prisma_1.default.order.aggregate({
                where: {
                    userId,
                    status: { notIn: ["CANCELLED", "FAILED"] }
                },
                _avg: { totalAmount: true }
            })
        ]);
        const previousTier = ((existingUser === null || existingUser === void 0 ? void 0 : existingUser.customerTier) || "REGULAR");
        const avg = Math.round(Number(agg._avg.totalAmount || 0) * 100) / 100;
        const customerTier = calculateCustomerTier(avg);
        const upgraded = (0, mbgContactSyncService_1.isTierUpgrade)(previousTier, customerTier);
        yield prisma_1.default.user.update({
            where: { id: userId },
            data: {
                averageOrderValue: avg,
                customerTier
            }
        });
        if (upgraded && existingUser) {
            const eventPayload = {
                userId,
                name: existingUser.name || "Customer",
                phone: existingUser.phone,
                previousTier,
                newTier: customerTier,
                averageOrderValue: avg,
                upgradedAt: new Date().toISOString()
            };
            logger_1.default.info(`[CustomerTier] UPGRADE EVENT: ${eventPayload.name} (${eventPayload.phone}) ${previousTier} -> ${customerTier} (Avg: ₹${avg})`);
            exports.customerTierEvents.emit("CUSTOMER_TIER_UPGRADED", eventPayload);
            // Emit real-time admin socket notification if socket server is initialized
            try {
                const { emitToGlobalAdmins } = require("../socket/socketServer");
                emitToGlobalAdmins("CUSTOMER_TIER_UPGRADED", eventPayload);
            }
            catch (_a) {
                // Ignore if socket server is not active (e.g. CLI/tests)
            }
        }
        // Sync to MBG ChatHub whenever tier changes or upgrades
        if (existingUser && (upgraded || previousTier !== customerTier)) {
            mbgContactSyncService_1.mbgContactSyncService.syncContact({
                phone: existingUser.phone,
                name: existingUser.name,
                customerTier,
                averageOrderValue: avg,
                previousTier,
                isUpgrade: upgraded
            }).catch((err) => {
                logger_1.default.warn(`[CustomerTier] MBG sync failed for ${userId}: ${err.message}`);
            });
        }
        return { customerTier, averageOrderValue: avg, upgraded };
    });
}
/**
 * Ensures customerTier & averageOrderValue columns exist in PostgreSQL and
 * backfills all existing/past customers in one SQL pass.
 */
function ensureAndBackfillCustomerTiers() {
    return __awaiter(this, void 0, void 0, function* () {
        try {
            yield prisma_1.default.$executeRawUnsafe(`
            ALTER TABLE "User"
            ADD COLUMN IF NOT EXISTS "customerTier" TEXT NOT NULL DEFAULT 'REGULAR',
            ADD COLUMN IF NOT EXISTS "averageOrderValue" DECIMAL(10, 2) NOT NULL DEFAULT 0;
        `);
            yield prisma_1.default.$executeRawUnsafe(`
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
            logger_1.default.info("✅ Customer tiers (Premium/Silver/Golden/Diamond) synchronized for all customers");
        }
        catch (err) {
            logger_1.default.warn("Customer tier backfill warning: " + err.message);
        }
    });
}
