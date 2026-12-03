import { Router } from "express";
import { createWithdrawalRequest } from "./withdrawal.controller";
import { authenticate } from "../../shared/middleware/auth.middleware";

const router = Router();

router.use(authenticate);

router.post("/", createWithdrawalRequest);

export default router;