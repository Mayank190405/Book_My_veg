import axios from "axios";
import prisma from "../config/prisma";
import logger from "../utils/logger";

const TIER_RANK: Record<string, number> = {
    REGULAR: 0,
    PREMIUM: 1,
    SILVER: 2,
    GOLDEN: 3,
    DIAMOND: 4
};

export function isTierUpgrade(previousTier: string | null | undefined, nextTier: string): boolean {
    const prevRank = TIER_RANK[String(previousTier || "REGULAR").toUpperCase()] ?? 0;
    const nextRank = TIER_RANK[String(nextTier || "REGULAR").toUpperCase()] ?? 0;
    return nextRank > prevRank;
}

export interface MbgSyncStatus {
    inProgress: boolean;
    total: number;
    synced: number;
    skipped: number;
    failed: number;
    startedAt: string | null;
    finishedAt: string | null;
    lastError: string | null;
}

class MbgContactSyncService {
    private static instance: MbgContactSyncService;
    private fieldsInitialized = false;
    private syncStatus: MbgSyncStatus = {
        inProgress: false,
        total: 0,
        synced: 0,
        skipped: 0,
        failed: 0,
        startedAt: null,
        finishedAt: null,
        lastError: null
    };

    public static getInstance(): MbgContactSyncService {
        if (!MbgContactSyncService.instance) {
            MbgContactSyncService.instance = new MbgContactSyncService();
        }
        return MbgContactSyncService.instance;
    }

    private getBaseUrl(): string {
        return (process.env.MBG_CHATHUB_API_URL || "https://chatbotbe.digitalmbg.com/api").replace(/\/+$/, "");
    }

    private getApiKey(): string {
        return process.env.MBG_CHATHUB_API_KEY || process.env.MBGCARD_API_TOKEN || "";
    }

    private isLiveEnabled(): boolean {
        if (process.env.MBG_FORCE_LIVE_SYNC === "true") return true;
        return process.env.NODE_ENV === "production";
    }

    private formatPhoneWithPlus(rawPhone?: string | null): string | null {
        if (!rawPhone) return null;
        const digits = rawPhone.replace(/\D/g, "");
        if (digits.length < 10) return null;
        // Skip obvious dummy test numbers like 1111111111 or 0000000000
        if (/^(\d)\1{9,}$/.test(digits.slice(-10))) return null;

        if (digits.length === 10) return `+91${digits}`;
        if (digits.startsWith("91") && digits.length === 12) return `+${digits}`;
        return `+${digits}`;
    }

    public getSyncStatus(): MbgSyncStatus {
        return { ...this.syncStatus };
    }

    /**
     * Ensures customer_tier, avg_order_value, and previous_tier custom fields exist on MBG ChatHub.
     */
    public async ensureCustomFields(): Promise<void> {
        if (this.fieldsInitialized) return;
        const apiKey = this.getApiKey();
        if (!apiKey || !this.isLiveEnabled()) {
            this.fieldsInitialized = true;
            return;
        }

        const baseUrl = this.getBaseUrl();
        const fields = [
            { key: "customer_tier", label: "Customer Category", type: "text", default_val: "REGULAR" },
            { key: "avg_order_value", label: "Average Order Value", type: "number", default_val: "0" },
            { key: "previous_tier", label: "Previous Category", type: "text", default_val: "REGULAR" }
        ];

        for (const field of fields) {
            try {
                await axios.post(`${baseUrl}/custom-fields/upsert_custom_field`, field, {
                    timeout: 8000,
                    headers: {
                        "Content-Type": "application/json",
                        "x-api-key": apiKey
                    }
                });
            } catch (err: any) {
                logger.warn(`[MbgContactSync] Custom field upsert warning (${field.key}): ${err.response?.data?.message || err.message}`);
            }
        }

        this.fieldsInitialized = true;
    }

    /**
     * Creates or updates a single customer in MBG ChatHub via POST /contacts,
     * setting customer_tier and avg_order_value custom fields.
     * If isUpgrade is true and MBG_TIER_UPGRADE_FLOW_ID is set, also triggers that flow.
     */
    public async syncContact(params: {
        phone?: string | null;
        name?: string | null;
        customerTier: string;
        averageOrderValue: number;
        previousTier?: string;
        isUpgrade?: boolean;
    }): Promise<{ success: boolean; skipped?: boolean; error?: string }> {
        const senderId = this.formatPhoneWithPlus(params.phone);
        if (!senderId) {
            return { success: false, skipped: true, error: "Invalid or dummy phone number" };
        }

        const apiKey = this.getApiKey();
        if (!this.isLiveEnabled() || !apiKey) {
            logger.info(`[MbgContactSync] Mock/skipped sync for ${senderId}: tier=${params.customerTier}, avg=${params.averageOrderValue}${params.isUpgrade ? " [UPGRADE]" : ""}`);
            return { success: true, skipped: true };
        }

        await this.ensureCustomFields();

        const actions: Array<Record<string, any>> = [
            { action: "set_field_value", field_name: "customer_tier", value: String(params.customerTier || "REGULAR") },
            { action: "set_field_value", field_name: "avg_order_value", value: Number(params.averageOrderValue || 0).toFixed(2) }
        ];

        if (params.previousTier) {
            actions.push({ action: "set_field_value", field_name: "previous_tier", value: String(params.previousTier) });
        }

        const upgradeFlowId = process.env.MBG_TIER_UPGRADE_FLOW_ID;
        if (params.isUpgrade && upgradeFlowId) {
            actions.push({ action: "send_flow", flow_id: upgradeFlowId });
        }

        const payload = {
            senderId,
            name: (params.name || "Customer").trim() || "Customer",
            actions
        };

        try {
            await axios.post(`${this.getBaseUrl()}/contacts`, payload, {
                timeout: 10000,
                headers: {
                    "Content-Type": "application/json",
                    "x-api-key": apiKey
                }
            });
            return { success: true };
        } catch (err: any) {
            const msg = err.response?.data?.message || err.message;
            logger.warn(`[MbgContactSync] Failed syncing ${senderId}: ${msg}`);
            return { success: false, error: msg };
        }
    }

    /**
     * Starts a background rate-limited sync of all customers (or a specific tier) to MBG ChatHub.
     */
    public async startBulkSync(options?: { tier?: string }): Promise<{ started: boolean; status: MbgSyncStatus }> {
        if (this.syncStatus.inProgress) {
            return { started: false, status: this.getSyncStatus() };
        }

        const tierFilter = options?.tier && options.tier !== "ALL" ? options.tier.toUpperCase() : undefined;
        const users = await prisma.user.findMany({
            where: {
                role: "USER",
                ...(tierFilter ? { customerTier: tierFilter } : {})
            },
            select: {
                id: true,
                name: true,
                phone: true,
                customerTier: true,
                averageOrderValue: true
            },
            orderBy: { averageOrderValue: "desc" }
        });

        this.syncStatus = {
            inProgress: true,
            total: users.length,
            synced: 0,
            skipped: 0,
            failed: 0,
            startedAt: new Date().toISOString(),
            finishedAt: null,
            lastError: null
        };

        // Run asynchronously in the background so the HTTP request returns immediately
        void this.runBulkSyncLoop(users);

        return { started: true, status: this.getSyncStatus() };
    }

    private async runBulkSyncLoop(
        users: Array<{ id: string; name: string | null; phone: string; customerTier: string; averageOrderValue: any }>
    ): Promise<void> {
        try {
            await this.ensureCustomFields();

            for (const u of users) {
                const res = await this.syncContact({
                    phone: u.phone,
                    name: u.name,
                    customerTier: u.customerTier || "REGULAR",
                    averageOrderValue: Number(u.averageOrderValue || 0)
                });

                if (res.skipped) {
                    this.syncStatus.skipped += 1;
                } else if (res.success) {
                    this.syncStatus.synced += 1;
                } else {
                    this.syncStatus.failed += 1;
                    this.syncStatus.lastError = res.error || "Unknown error";
                }

                // Gentle rate limit pacing (120ms between requests)
                await new Promise((resolve) => setTimeout(resolve, 120));
            }
        } catch (err: any) {
            this.syncStatus.lastError = err.message;
            logger.error("[MbgContactSync] Bulk sync error:", err);
        } finally {
            this.syncStatus.inProgress = false;
            this.syncStatus.finishedAt = new Date().toISOString();
            logger.info(`[MbgContactSync] Bulk sync finished: synced=${this.syncStatus.synced}, skipped=${this.syncStatus.skipped}, failed=${this.syncStatus.failed}`);
        }
    }
}

export const mbgContactSyncService = MbgContactSyncService.getInstance();
