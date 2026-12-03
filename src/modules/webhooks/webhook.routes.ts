import { Router } from "express";
import { handleWebhook } from "./webhook.controller";

const router = Router();

router.post("/", handleWebhook);
router.post("/:provider", handleWebhook);

export default router;