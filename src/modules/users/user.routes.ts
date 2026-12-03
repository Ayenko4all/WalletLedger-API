import { Router } from "express";

import { authenticate } from "../../shared/middleware/auth.middleware";
import userController from "./user.controller";

const router = Router();

router.use(authenticate);

router.get("/me", userController.show);
router.patch("/me", userController.update);

export default router;