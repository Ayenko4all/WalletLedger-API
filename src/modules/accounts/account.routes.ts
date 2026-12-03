import { Router } from "express";
import { authenticate } from "../../shared/middleware/auth.middleware";
import accountController from "./account.controller";

const router = Router();

router.use(authenticate);

router.post("/", accountController.store);

router.get("/", accountController.index);

router.get("/:id/balance", accountController.showBalance);

router.get("/:id", accountController.show);

export default router;