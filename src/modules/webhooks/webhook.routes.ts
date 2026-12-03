import { Router } from "express";
import webhookController from "./webhook.controller";

const router = Router();

router.post("/", webhookController.store);
router.post("/:provider", webhookController.store);

export default router;