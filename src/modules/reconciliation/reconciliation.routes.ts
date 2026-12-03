import { Router } from "express";
import { handleReconciliation } from "./reconciliation.controller";
import { authenticate } from "../../shared/middleware/auth.middleware";

const router = Router();

router.post("/", authenticate, handleReconciliation);

export default router;