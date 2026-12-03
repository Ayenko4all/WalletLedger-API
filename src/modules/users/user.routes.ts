import { Router } from "express";

import { authenticate } from "../../shared/middleware/auth.middleware";
import {
    editUserProfile,
    showUserProfile,
} from "./user.controller";

const router = Router();

router.use(authenticate);

router.get("/me", showUserProfile);
router.patch("/me", editUserProfile);

export default router;