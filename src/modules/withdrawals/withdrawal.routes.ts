import { Router } from "express";
import withdrawalController from "./withdrawal.controller";
import { authenticate } from "../../shared/middleware/auth.middleware";

const router = Router();

router.use(authenticate);

router.post("/", withdrawalController.store);

export default router;