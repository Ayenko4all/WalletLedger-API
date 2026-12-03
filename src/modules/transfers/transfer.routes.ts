import { Router } from "express";
import transferController from "./transfer.controller";
import { authenticate } from "../../shared/middleware/auth.middleware";

const router = Router();

router.use(authenticate);

router.post("/", transferController.store);

export default router;