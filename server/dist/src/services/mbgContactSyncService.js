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
exports.mbgContactSyncService = void 0;
exports.isTierUpgrade = isTierUpgrade;
const axios_1 = __importDefault(require("axios"));
const prisma_1 = __importDefault(require("../config/prisma"));
const logger_1 = __importDefault(require("../utils/logger"));
const TIER_RANK = {
    REGULAR: 0,
    PREMIUM: 1,
    SILVER: 2,
    GOLDEN: 3,
    DIAMOND: 4
};
function isTierUpgrade(previousTier, nextTier) {
    var _a, _b;
    const prevRank = (_a = TIER_RANK[String(previousTier || "REGULAR").toUpperCase()]) !== null && _a !== void 0 ? _a : 0;
    const nextRank = (_b = TIER_RANK[String(nextTier || "REGULAR").toUpperCase()]) !== null && _b !== void 0 ? _b : 0;
    return nextRank > prevRank;
}
class MbgContactSyncService {
    constructor() {
        this.fieldsInitialized = false;
        this.syncStatus = {
            inProgress: false,
            total: 0,
            synced: 0,
            skipped: 0,
            failed: 0,
            startedAt: null,
            finishedAt: null,
            lastError: null
        };
    }
    static getInstance() {
        if (!MbgContactSyncService.instance) {
            MbgContactSyncService.instance = new MbgContactSyncService();
        }
        return MbgContactSyncService.instance;
    }
    getBaseUrl() {
        return (process.env.MBG_CHATHUB_API_URL || "https://chatbotbe.digitalmbg.com/api").replace(/\/+$/, "");
    }
    getApiKey() {
        return process.env.MBG_CHATHUB_API_KEY || process.env.MBGCARD_API_TOKEN || "";
    }
    isLiveEnabled() {
        if (process.env.MBG_FORCE_LIVE_SYNC === "true")
            return true;
        return process.env.NODE_ENV === "production";
    }
    formatPhoneWithPlus(rawPhone) {
        if (!rawPhone)
            return null;
        const digits = rawPhone.replace(/\D/g, "");
        if (digits.length < 10)
            return null;
        // Skip obvious dummy test numbers like 1111111111 or 0000000000
        if (/^(\d)\1{9,}$/.test(digits.slice(-10)))
            return null;
        if (digits.length === 10)
            return `+91${digits}`;
        if (digits.startsWith("91") && digits.length === 12)
            return `+${digits}`;
        return `+${digits}`;
    }
    getSyncStatus() {
        return Object.assign({}, this.syncStatus);
    }
    /**
     * Ensures customer_tier, avg_order_value, and previous_tier custom fields exist on MBG ChatHub.
     */
    ensureCustomFields() {
        return __awaiter(this, void 0, void 0, function* () {
            var _a, _b;
            if (this.fieldsInitialized)
                return;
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
                    yield axios_1.default.post(`${baseUrl}/custom-fields/upsert_custom_field`, field, {
                        timeout: 8000,
                        headers: {
                            "Content-Type": "application/json",
                            "x-api-key": apiKey
                        }
                    });
                }
                catch (err) {
                    logger_1.default.warn(`[MbgContactSync] Custom field upsert warning (${field.key}): ${((_b = (_a = err.response) === null || _a === void 0 ? void 0 : _a.data) === null || _b === void 0 ? void 0 : _b.message) || err.message}`);
                }
            }
            this.fieldsInitialized = true;
        });
    }
    /**
     * Creates or updates a single customer in MBG ChatHub via POST /contacts,
     * setting customer_tier and avg_order_value custom fields.
     * If isUpgrade is true and MBG_TIER_UPGRADE_FLOW_ID is set, also triggers that flow.
     */
    syncContact(params) {
        return __awaiter(this, void 0, void 0, function* () {
            var _a, _b;
            const senderId = this.formatPhoneWithPlus(params.phone);
            if (!senderId) {
                return { success: false, skipped: true, error: "Invalid or dummy phone number" };
            }
            const apiKey = this.getApiKey();
            if (!this.isLiveEnabled() || !apiKey) {
                logger_1.default.info(`[MbgContactSync] Mock/skipped sync for ${senderId}: tier=${params.customerTier}, avg=${params.averageOrderValue}${params.isUpgrade ? " [UPGRADE]" : ""}`);
                return { success: true, skipped: true };
            }
            yield this.ensureCustomFields();
            const actions = [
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
                yield axios_1.default.post(`${this.getBaseUrl()}/contacts`, payload, {
                    timeout: 10000,
                    headers: {
                        "Content-Type": "application/json",
                        "x-api-key": apiKey
                    }
                });
                return { success: true };
            }
            catch (err) {
                const msg = ((_b = (_a = err.response) === null || _a === void 0 ? void 0 : _a.data) === null || _b === void 0 ? void 0 : _b.message) || err.message;
                logger_1.default.warn(`[MbgContactSync] Failed syncing ${senderId}: ${msg}`);
                return { success: false, error: msg };
            }
        });
    }
    /**
     * Starts a background rate-limited sync of all customers (or a specific tier) to MBG ChatHub.
     */
    startBulkSync(options) {
        return __awaiter(this, void 0, void 0, function* () {
            if (this.syncStatus.inProgress) {
                return { started: false, status: this.getSyncStatus() };
            }
            const tierFilter = (options === null || options === void 0 ? void 0 : options.tier) && options.tier !== "ALL" ? options.tier.toUpperCase() : undefined;
            const users = yield prisma_1.default.user.findMany({
                where: Object.assign({ role: "USER" }, (tierFilter ? { customerTier: tierFilter } : {})),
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
        });
    }
    runBulkSyncLoop(users) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                yield this.ensureCustomFields();
                for (const u of users) {
                    const res = yield this.syncContact({
                        phone: u.phone,
                        name: u.name,
                        customerTier: u.customerTier || "REGULAR",
                        averageOrderValue: Number(u.averageOrderValue || 0)
                    });
                    if (res.skipped) {
                        this.syncStatus.skipped += 1;
                    }
                    else if (res.success) {
                        this.syncStatus.synced += 1;
                    }
                    else {
                        this.syncStatus.failed += 1;
                        this.syncStatus.lastError = res.error || "Unknown error";
                    }
                    // Gentle rate limit pacing (120ms between requests)
                    yield new Promise((resolve) => setTimeout(resolve, 120));
                }
            }
            catch (err) {
                this.syncStatus.lastError = err.message;
                logger_1.default.error("[MbgContactSync] Bulk sync error:", err);
            }
            finally {
                this.syncStatus.inProgress = false;
                this.syncStatus.finishedAt = new Date().toISOString();
                logger_1.default.info(`[MbgContactSync] Bulk sync finished: synced=${this.syncStatus.synced}, skipped=${this.syncStatus.skipped}, failed=${this.syncStatus.failed}`);
            }
        });
    }
}
exports.mbgContactSyncService = MbgContactSyncService.getInstance();
