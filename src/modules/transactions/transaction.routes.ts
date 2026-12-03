import { Router } from "express";

import { authenticate } from "../../shared/middleware/auth.middleware";
import {
    listUserTransactions,
    showUserTransaction,
} from "./transaction.controller";

const router = Router();

router.use(authenticate);

router.get("/", listUserTransactions);
router.get("/:id", showUserTransaction);

export default router;