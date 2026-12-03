import { Router } from "express";
import { createWalletTransfer } from "./transfer.controller";
import { authenticate } from "../../shared/middleware/auth.middleware";

const router = Router();

router.use(authenticate);

router.post("/", createWalletTransfer);

export default router;