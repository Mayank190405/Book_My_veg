import { Router } from "express";
import {
    calculateDeliveryCharge,
    getDeliveryChargeConfig,
    updateDeliveryChargeConfig,
} from "../controllers/deliveryChargeController";
import { authenticate, authorize } from "../middleware/auth";

const router = Router();

router.get("/", getDeliveryChargeConfig);
router.get("/calculate", calculateDeliveryCharge);
router.post("/calculate", calculateDeliveryCharge);
router.patch(
    "/:locationId",
    authenticate,
    authorize(["ADMIN", "SUPER_ADMIN", "STORE_ADMIN"]),
    updateDeliveryChargeConfig
);

export default router;
