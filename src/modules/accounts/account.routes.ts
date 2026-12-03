import { Router } from "express";
import { authenticate } from "../../shared/middleware/auth.middleware";

import {
    createWallet,
    listWallets,
    showWallet,
    showWalletBalance,
} from "./account.controller";

const router = Router();

router.use(authenticate);

router.post("/", createWallet);

router.get("/", listWallets);

router.get("/:id/balance", showWalletBalance);

router.get("/:id", showWallet);

export default router;