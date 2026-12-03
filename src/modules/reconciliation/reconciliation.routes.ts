import { Router } from "express";
import reconciliationController from "./reconciliation.controller";
import { authenticate } from "../../shared/middleware/auth.middleware";

const router = Router();

router.post("/", authenticate, reconciliationController.store);

export default router;