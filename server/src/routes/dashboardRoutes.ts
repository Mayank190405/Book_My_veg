import { Router } from "express";
import { 
    getDashboardStats, 
    openShift, 
    closeShift, 
    getSalesReports,
    getCustomerSalesAndDueReports,
    getCustomerDetailedReport,
    getDailyProductReport,
    triggerFinancialReconciliation,
    recalculateAllCustomerTiers,
    syncCustomerTiersToMbg,
    getMbgContactSyncStatus
} from "../controllers/dashboardController";
import { authenticate, authorize } from "../middleware/auth";

const router = Router();

// Dashboard Analytics (Protected)
router.get("/stats", authenticate, getDashboardStats);
router.get("/reports", authenticate, authorize(["ADMIN", "STORE_ADMIN"]), getSalesReports);
router.get("/daily-product-reports", authenticate, authorize(["ADMIN", "STORE_ADMIN", "MANAGER"]), getDailyProductReport);
router.get("/customer-reports", authenticate, authorize(["ADMIN", "STORE_ADMIN"]), getCustomerSalesAndDueReports);
router.get("/customer-reports/:customerId", authenticate, authorize(["ADMIN", "STORE_ADMIN"]), getCustomerDetailedReport);
router.post("/customer-tiers/recalculate", authenticate, authorize(["ADMIN", "SUPER_ADMIN", "STORE_ADMIN"]), recalculateAllCustomerTiers);
router.post("/customer-tiers/sync-mbg", authenticate, authorize(["ADMIN", "SUPER_ADMIN", "STORE_ADMIN"]), syncCustomerTiersToMbg);
router.get("/customer-tiers/sync-mbg/status", authenticate, authorize(["ADMIN", "SUPER_ADMIN", "STORE_ADMIN"]), getMbgContactSyncStatus);
router.post("/financial-reconciliation", authenticate, authorize(["ADMIN", "SUPER_ADMIN"]), triggerFinancialReconciliation);

// Shift Management (Hub/Staff specific)
router.post("/shift/open", authenticate, openShift);
router.post("/shift/close", authenticate, closeShift);

export default router;

