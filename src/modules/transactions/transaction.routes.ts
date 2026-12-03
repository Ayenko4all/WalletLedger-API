import { Router } from "express";

import { authenticate } from "../../shared/middleware/auth.middleware";
import transactionController from "./transaction.controller";

const router = Router();

router.use(authenticate);

router.get("/", transactionController.index);
router.get("/:id", transactionController.show);

export default router;