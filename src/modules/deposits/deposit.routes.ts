import { Router } from "express";
import depositController from "./deposit.controller";
import { authenticate } from "../../shared/middleware/auth.middleware";

const router = Router();

router.use(authenticate);

router.post("/", depositController.store);

export default router;