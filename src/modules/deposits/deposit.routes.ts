import { Router } from "express";
import { createDepositRequest } from "./deposit.controller";
import { authenticate } from "../../shared/middleware/auth.middleware";

const router = Router();

router.use(authenticate);

router.post("/", createDepositRequest);

export default router;